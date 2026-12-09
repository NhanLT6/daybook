<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue';

import { createSeedling, useGarden } from '@/composables/useGarden';

import type { GardenPlant, GardenScene, SpeciesKey } from './gardenScene';
import type { DeskPosition } from './layouts/desk';
import type { DecorKey } from './layouts/deskDecor';
import type { LayoutSlot } from './layouts/kit';

import { useTheme } from 'vuetify';

import { onKeyStroke, useResizeObserver } from '@vueuse/core';

import deskBackground from '@/assets/garden/desk-corner-clear.webp';
import decorSource from '@/assets/garden/desk-corner.webp';

import GardenCurtain from './GardenCurtain.vue';
import GardenDropZones from './GardenDropZones.vue';
import { createGardenScene, MAX_STAGE, paintPlantPreview, SPECIES } from './gardenScene';
import GardenWindow from './GardenWindow.vue';
import { DESK_DAYLIGHT, OUTDOOR_NIGHT } from './layouts/daylight';
import { DESK_SLOT_COUNT, deskDrop, deskLayout, deskPlacement, deskPosition, deskSlots } from './layouts/desk';
import {
  allowsShelf,
  DECOR_KEYS,
  decorOrigin,
  decorStyle,
  DESK_DECOR,
  isWallDecor,
  wallPlacement,
} from './layouts/deskDecor';

const SCENE_HEIGHT = 630;
const ceilingLights = ['17%', '50%', '83%'];

const fullscreen = defineModel<boolean>('fullscreen', { required: true });
const editing = ref(false);
const windowOpen = ref(0);
const { plants, positions, placePots, decor, placeDecor, curtain, plant, clear, water } = useGarden();
const curtainDraw = ref(curtain.value);
const theme = useTheme();

const stage = ref<HTMLDivElement>();
const canvas = ref<HTMLCanvasElement>();
const outlineCanvas = ref<HTMLCanvasElement>();
const draggedPot = ref<number>();
const hoveredPot = ref<number>();
const focusedPot = ref<number>();
const capturedPot = ref<number>();
const stageSize = shallowRef({ width: 0, height: 0 });
const outlinePot = computed(() => draggedPot.value ?? focusedPot.value ?? hoveredPot.value);
const potOffset = (index: number) =>
  index === draggedPot.value ? positionOffset(draft.value?.[index], deskPosition(index, positions.value)) : undefined;
const decorOffset = (key: DecorKey) =>
  positionOffset(decorDraft.value?.key === key ? decorDraft.value.target : undefined, decorPosition(key));
const draggedDecor = ref<DecorKey>();
const dragBlocked = ref(false);
const scene = shallowRef<GardenScene>();
const draft = shallowRef<Record<number, DeskPosition> | null>(null);
const decorDraft = shallowRef<{ key: DecorKey; target: DeskPosition } | null>(null);
const decorPosition = (key: DecorKey) => decor.value[key] ?? (key === 'cat' ? initialCatPosition : decorOrigin(key));
const decorationStyles = computed(() =>
  Object.fromEntries(DECOR_KEYS.map((key) => [key, decorStyle(key, decorPosition(key))])),
);
const displayedDecor = (key: DecorKey) =>
  decorDraft.value?.key === key ? decorDraft.value.target : decorPosition(key);
const decorFootprints = (except?: DecorKey, wall = false) =>
  DECOR_KEYS.filter((key) => key !== except && isWallDecor(key) === wall).map((key) => {
    const { halfWidth, halfDepth } = DESK_DECOR[key];
    return { ...decorPosition(key), halfWidth, halfDepth };
  });
const lampOffset = computed(() => {
  const position = displayedDecor('lamp');
  const home = decorOrigin('lamp');
  return { x: `${(position.x - home.x) * 100}%`, y: `${(position.y - home.y) * 100}%` };
});
const visibleSlots = shallowRef<readonly LayoutSlot[]>([]);
const visibleIndices = Array.from({ length: DESK_SLOT_COUNT }, (_, index) => index);
const occupiedIndices = computed(() => visibleIndices.filter((index) => plants.value[index]));
const freeIndex = computed(() => visibleIndices.find((index) => !plants.value[index]));
const pending = shallowRef<{ index: number; seedling: GardenPlant; position: DeskPosition | null } | null>(null);
const preview = computed(() => (pending.value?.position ? pending.value : null));
const scenePlants = computed(() => {
  if (!preview.value) return plants.value;
  const previewPlants = plants.value.slice();
  previewPlants[preview.value.index] = preview.value.seedling;
  return previewPlants;
});
const plantHovered = ref(false);
const previewSlot = computed(() => visibleSlots.value.find(({ index }) => index === preview.value?.index));
const occupiedSlots = computed(() => visibleSlots.value.filter(({ index }) => plants.value[index]));
// The night tint is an SVG colour matrix; each garden needs its own filter id
const nightFilterId = `garden-night-${useId()}`;

// ── Status line: a short message over the wall that fades on its own ──
const status = ref('');
let statusTimer: ReturnType<typeof setTimeout> | undefined;
const say = (message: string) => {
  status.value = message;
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => (status.value = ''), 2600);
};

const pickerOpen = ref(false);
const replacement = ref<number>();
const speciesList = Object.entries(SPECIES) as [SpeciesKey, (typeof SPECIES)[SpeciesKey]][];

function openPicker(index?: number) {
  replacement.value = index;
  pickerOpen.value = true;
}

function finishPlanting(index: number, seedling: GardenPlant, position?: DeskPosition) {
  if (!plant(index, seedling, position)) return;
  scene.value?.pulse(index);
  say(`${SPECIES[seedling.species].name} planted. Tap the pot to water it.`);
}

function choose(species: SpeciesKey) {
  pickerOpen.value = false;
  const seedling = createSeedling(species);
  if (replacement.value !== undefined) {
    finishPlanting(replacement.value, seedling);
  } else if (freeIndex.value !== undefined) {
    pending.value = { index: freeIndex.value, seedling, position: null };
  }
}

const plantFootprints = () => occupiedIndices.value.map((index) => deskPosition(index, positions.value));
const initialCatPosition = findCatSpot();

function findCatSpot() {
  const home = decorOrigin('cat');
  if (decor.value.cat) return home;
  // Older gardens may already have a pot or decoration at the cat's starting spot.
  const pots = plantFootprints();
  const occupied = [...pots, ...decorFootprints('cat')];
  for (const x of [home.x, 0.13, 0.21, 0.28, 0.79, 0.86, 0.93]) {
    for (const y of [home.y, 0.86, 0.8]) {
      const spot = deskPlacement({ x, y }, occupied, DESK_DECOR.cat, false);
      // Leave the pot artwork and its drag handle clear of the cat's larger silhouette.
      if (
        spot &&
        !pots.some((pot) => Math.abs(x - pot.x) < DESK_DECOR.cat.halfWidth + 0.025 && Math.abs(y - pot.y) < 0.09)
      )
        return spot;
    }
  }
  return home;
}

function placementAt(point: DeskPosition) {
  return deskPlacement(point, [...plantFootprints(), ...decorFootprints()]);
}

function decorationPlacement(key: DecorKey) {
  if (isWallDecor(key)) {
    const occupied = decorFootprints(key, true);
    return (point: DeskPosition) => wallPlacement(key, point, occupied);
  }
  const occupied = [...plantFootprints(), ...decorFootprints(key)];
  return (point: DeskPosition) => deskPlacement(point, occupied, DESK_DECOR[key], allowsShelf(key));
}

function decorPlacement(key: DecorKey, point: DeskPosition) {
  const origin = decorPosition(key);
  // The starting pose is always available, including the authored desk and shelf edges.
  if (Math.hypot(point.x - origin.x, point.y - origin.y) < 0.008) return origin;
  return decorationPlacement(key)(point);
}

const dropGuide = computed(() => {
  const key = draggedDecor.value;
  if (key) return { wall: isWallDecor(key), placement: decorationPlacement(key), swaps: [] };

  const index = draggedPot.value;
  if (index === undefined) return null;
  const decorations = decorFootprints();
  const others = occupiedIndices.value.filter((other) => other !== index);
  const pots = others.map((other) => deskPosition(other, positions.value));
  const occupied = [...pots, ...decorations];
  const swaps = pots.filter((point) => deskDrop(point, index, positions.value, occupiedIndices.value, decorations));
  return { wall: false, placement: (point: DeskPosition) => deskPlacement(point, occupied), swaps };
});

function previewPlacement(point: DeskPosition) {
  if (!pending.value) return;
  const position = placementAt(point);
  const previous = pending.value.position;
  if (position?.x !== previous?.x || position?.y !== previous?.y) pending.value = { ...pending.value, position };
}

function confirmPlacement() {
  const placement = pending.value;
  if (!placement?.position) return;
  const position = placementAt(placement.position);
  if (!position) {
    pending.value = { ...placement, position: null };
    return;
  }
  pending.value = null;
  finishPlanting(placement.index, placement.seedling, position);
}

onKeyStroke('Escape', () => {
  if (pickerOpen.value) pickerOpen.value = false;
  else if (pending.value) pending.value = null;
  else if (editing.value) editing.value = false;
  else fullscreen.value = false;
});

// Previews are painted once per picker open, after the canvases mount
const paintPreview = (el: unknown, species: SpeciesKey) => {
  if (el instanceof HTMLCanvasElement) paintPlantPreview(el, species, 44, false);
};

// Taps water plants outside placement and arrangement mode.
const slotFromEvent = (event: MouseEvent) => {
  if (!scene.value || !canvas.value) return -1;
  const rect = canvas.value.getBoundingClientRect();
  return scene.value.slotAt(event.clientX - rect.left, event.clientY - rect.top, !editing.value);
};

const onClick = (event: MouseEvent) => {
  if (pending.value) {
    const alreadyPreviewed = !!pending.value.position;
    previewPlacement(pointAt(event.clientX, event.clientY));
    // Some browsers send clicks as plain MouseEvents without a pointerType: treat those as a mouse
    if (alreadyPreviewed && (event as Partial<PointerEvent>).pointerType !== 'touch') confirmPlacement();
    return;
  }
  if (editing.value || event.detail > 1 || !scene.value) return;
  const index = slotFromEvent(event);
  const target = plants.value[index];
  if (!target) return;
  const info = SPECIES[target.species];
  const grownMessage = `${info.name} ${info.done ?? 'is fully grown'}. Double-click to plant something new.`;
  // A grown plant has nothing left to grow, and a pour here would overlap the dig of a double-click
  if (target.stage >= MAX_STAGE) {
    say(grownMessage);
    return;
  }
  if (scene.value.isPouring()) return;
  const result = water(index);
  if (result.status !== 'watered') return;
  scene.value.pour(index, result.before);
  if (result.before.stage < MAX_STAGE && result.next.stage === MAX_STAGE) say(grownMessage);
};

const onDoubleClick = (event: MouseEvent) => {
  if (editing.value || pending.value || pickerOpen.value) return;
  const index = slotFromEvent(event);
  const target = index >= 0 ? plants.value[index] : null;
  if (!target || target.stage < MAX_STAGE || !scene.value) return;
  // The trowel digs the grown plant out, then the empty pot asks for a new one
  scene.value.dig(index, () => {
    clear(index);
    if (!editing.value && !pending.value && !pickerOpen.value) openPicker(index);
  });
};

// Both pots and decorations keep the original grab offset while the scene scrolls.
let drag: {
  id: number;
  index: number;
  decor?: DecorKey;
  offset: DeskPosition;
  startX: number;
  startY: number;
  scrollBounds: DOMRect;
  moved: boolean;
} | null = null;
let blankPan: { id: number; x: number; left: number } | null = null;
let pointer: DeskPosition | null = null;
let pointerChanged = false;
let scrollFrame = 0;

function positionOffset(current: DeskPosition | undefined, origin: DeskPosition) {
  if (!current) return undefined;
  const { width, height } = stageSize.value;
  return `translate3d(${(current.x - origin.x) * width}px, ${(current.y - origin.y) * height}px, 0)`;
}

function pointAt(clientX: number, clientY: number): DeskPosition {
  const rect = stage.value!.getBoundingClientRect();
  return { x: (clientX - rect.left) / rect.width, y: (clientY - rect.top) / rect.height };
}

function startDrag(event: PointerEvent) {
  if (!editing.value || drag || blankPan || event.button !== 0 || !scene.value || scene.value.isPouring()) return;
  const target = event.target as HTMLElement;
  const decoration = target.closest<HTMLElement>('[data-decor]')?.dataset.decor as DecorKey | undefined;
  const index = decoration ? -1 : slotFromEvent(event);
  const container = stage.value?.parentElement;
  if (!container) return;
  if (!decoration && !plants.value[index]) {
    if (event.pointerType === 'touch' && container.scrollWidth > container.clientWidth) {
      blankPan = { id: event.pointerId, x: event.clientX, left: container.scrollLeft };
      stage.value?.setPointerCapture(event.pointerId);
    }
    return;
  }
  const point = pointAt(event.clientX, event.clientY);
  const origin = decoration ? decorPosition(decoration) : deskPosition(index, positions.value);
  drag = {
    id: event.pointerId,
    index,
    decor: decoration,
    offset: { x: origin.x - point.x, y: origin.y - point.y },
    startX: event.clientX,
    startY: event.clientY,
    scrollBounds: container.getBoundingClientRect(),
    moved: false,
  };
  stage.value?.setPointerCapture(event.pointerId);
}

function updateDrag(allowSwap = false) {
  if (!drag?.moved || !pointer) return;
  const point = pointAt(pointer.x, pointer.y);
  const destination = { x: point.x + drag.offset.x, y: point.y + drag.offset.y };
  // When the pointer crosses an obstruction, keep the last valid preview in place.
  if (drag.decor) {
    const target = decorPlacement(drag.decor, destination);
    dragBlocked.value = !target;
    const previous = decorDraft.value?.target;
    if (target && (previous?.x !== target.x || previous.y !== target.y)) decorDraft.value = { key: drag.decor, target };
    return;
  }

  const next = deskDrop(destination, drag.index, positions.value, occupiedIndices.value, decorFootprints(), allowSwap);
  dragBlocked.value = !next;
  if (!next) return;
  const last = draft.value?.[drag.index];
  const target = next[drag.index];
  if (last?.x !== target.x || last?.y !== target.y) draft.value = next;
}

function panWhileDragging() {
  const container = stage.value?.parentElement;
  if (!drag?.moved || !pointer || !container) return;
  const rect = drag.scrollBounds;
  const offset = pointer.x < rect.left + 36 ? -8 : pointer.x > rect.right - 36 ? 8 : 0;
  const before = offset ? container.scrollLeft : 0;
  if (offset) container.scrollLeft += offset;
  if (pointerChanged || (offset && container.scrollLeft !== before)) updateDrag();
  pointerChanged = false;
  scrollFrame = requestAnimationFrame(panWhileDragging);
}

function moveDrag(event: PointerEvent, allowSwap = false) {
  if (blankPan?.id === event.pointerId && stage.value?.parentElement) {
    stage.value.parentElement.scrollLeft = blankPan.left + blankPan.x - event.clientX;
    return;
  }
  if (event.pointerType === 'mouse' && !drag) {
    if (pending.value) {
      previewPlacement(pointAt(event.clientX, event.clientY));
    } else {
      const target = event.target as HTMLElement;
      const index = target.closest('[data-decor]') ? -1 : slotFromEvent(event);
      plantHovered.value = index >= 0;
      hoveredPot.value = editing.value && index >= 0 ? index : undefined;
    }
  }
  if (drag?.id !== event.pointerId) return;
  pointer = { x: event.clientX, y: event.clientY };
  pointerChanged = true;
  if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 5) {
    drag.moved = true;
    hoveredPot.value = undefined;
    focusedPot.value = undefined;
    draggedDecor.value = drag.decor;
    draggedPot.value = drag.decor ? undefined : drag.index;
    scrollFrame = requestAnimationFrame(panWhileDragging);
  }
  if (allowSwap) updateDrag(true);
}

function cancelDrag() {
  const id = drag?.id ?? blankPan?.id;
  drag = null;
  blankPan = null;
  pointer = null;
  pointerChanged = false;
  draggedPot.value = undefined;
  draggedDecor.value = undefined;
  dragBlocked.value = false;
  draft.value = null;
  decorDraft.value = null;
  cancelAnimationFrame(scrollFrame);
  if (id !== undefined && stage.value?.hasPointerCapture(id)) stage.value.releasePointerCapture(id);
}

function endDrag(event: PointerEvent) {
  if (blankPan?.id === event.pointerId) cancelDrag();
  if (drag?.id !== event.pointerId) return;
  // Swapping is intentional on release. Passing over a pot leaves it in place.
  moveDrag(event, true);
  if (draft.value) placePots(draft.value);
  if (decorDraft.value) placeDecor(decorDraft.value.key, decorDraft.value.target);
  cancelDrag();
}

const directions: Record<string, DeskPosition> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

function placeWithKeyboard(event: KeyboardEvent) {
  if (!pending.value) return;
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    confirmPlacement();
    return;
  }
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  const origin = pending.value.position;
  if (!origin) {
    for (const index of visibleIndices) {
      previewPlacement(deskPosition(index, positions.value));
      if (pending.value?.position) break;
    }
    return;
  }
  for (let step = 1; step <= 32; step++) {
    const point = { x: origin.x + step * 0.012 * direction.x, y: origin.y + step * 0.022 * direction.y };
    const position = placementAt(point);
    if (!position || (position.x === origin.x && position.y === origin.y)) continue;
    pending.value = { ...pending.value, position };
    break;
  }
}

function moveWithKeyboard(event: KeyboardEvent, index: number) {
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  if (drag || scene.value?.isPouring()) return;
  const origin = deskPosition(index, positions.value);
  for (let step = 1; step <= 24; step++) {
    const point = { x: origin.x + step * 0.012 * direction.x, y: origin.y + step * 0.022 * direction.y };
    const next = deskDrop(point, index, positions.value, occupiedIndices.value, decorFootprints());
    if (!next || (next[index].x === origin.x && next[index].y === origin.y)) continue;
    placePots(next);
    break;
  }
}

function moveDecorWithKeyboard(event: KeyboardEvent, key: DecorKey) {
  const direction = directions[event.key];
  if (!direction) return;
  event.preventDefault();
  if (drag) return;
  const origin = decorPosition(key);
  for (let step = 1; step <= 32; step++) {
    const point = { x: origin.x + step * 0.012 * direction.x, y: origin.y + step * 0.022 * direction.y };
    const position = decorPlacement(key, point);
    if (!position || (position.x === origin.x && position.y === origin.y)) continue;
    placeDecor(key, position);
    break;
  }
}

watch(editing, (active) => {
  cancelDrag();
  hoveredPot.value = undefined;
  focusedPot.value = undefined;
  if (active) say('Drag plants or decorations to move them. Drop a pot on another pot to swap.');
});

const dark = computed(() => theme.current.value.dark);
const outdoorLighting = computed(() => (dark.value ? OUTDOOR_NIGHT : DESK_DAYLIGHT.outdoors));
const lightOverrides = ref<Record<string, boolean>>({});
const isLit = (id: string) => lightOverrides.value[id] ?? dark.value;
const toggleLight = (id: string) => {
  lightOverrides.value[id] = !isLit(id);
};
const litCeiling = computed(() => ceilingLights.filter(isLit));
const deskLit = computed(() => isLit('desk'));
const ceilingLevel = computed(() => litCeiling.value.length / ceilingLights.length);
const nightBrightness = computed(() => 0.32 + 0.11 * ceilingLevel.value + (deskLit.value ? 0.04 : 0));
const nightTint = computed(() => {
  const exposure = 0.72 + (0.28 * nightBrightness.value) / 0.47;
  return `${0.67 * exposure} 0 0 0 0  0 ${0.64 * exposure} 0 0 0  0 0 ${0.6 * exposure} 0 0  0 0 0 1 0`;
});

onMounted(() => {
  if (!canvas.value) return;
  scene.value = createGardenScene(canvas.value, {
    height: SCENE_HEIGHT,
    getHeight: () => stage.value?.clientHeight || SCENE_HEIGHT,
    nightFilterId,
    getPlants: () => scenePlants.value,
    getPreviewIndex: () => preview.value?.index,
    getHiddenPot: () => capturedPot.value,
    onSlotsChanged: (slots) => (visibleSlots.value = slots),
    layout: {
      ...deskLayout,
      slots: (width, height) => {
        if (stageSize.value.width !== width || stageSize.value.height !== height) stageSize.value = { width, height };
        const placement = preview.value;
        const layout = placement?.position
          ? { ...positions.value, [placement.index]: placement.position }
          : positions.value;
        return deskSlots(width, height, layout);
      },
    },
  });
  scene.value.setDark(dark.value);
});

watch(dark, (value) => scene.value?.setDark(value));
watch([positions, preview, occupiedIndices], () => scene.value?.refreshSlots());
watch(
  [outlinePot, positions, stageSize],
  ([index]) => {
    const surface = outlineCanvas.value;
    capturedPot.value = index !== undefined && surface && scene.value?.capturePot(index, surface) ? index : undefined;
  },
  { flush: 'post' },
);
useResizeObserver(stage, () => scene.value?.resize());

onBeforeUnmount(() => {
  cancelDrag();
  scene.value?.destroy();
  clearTimeout(statusTimer);
});
</script>

<template>
  <div
    class="garden"
    :class="{
      'garden--dark': dark,
      'garden--editing': editing,
      'garden--placing': pending,
      'garden--blocked': dragBlocked,
    }"
    :style="{
      '--desk-image': `url(${deskBackground})`,
      '--decor-image': `url(${decorSource})`,
      '--lamp-x': lampOffset.x,
      '--lamp-y': lampOffset.y,
      '--night-brightness': nightBrightness,
      '--ceiling-level': ceilingLevel,
      '--desk-level': deskLit ? 1 : 0,
      '--curtain-transmission': 1 - 0.45 * (curtainDraw / 100),
      '--sun-color': DESK_DAYLIGHT.sunColor,
      '--sun-strength': DESK_DAYLIGHT.sunStrength,
      '--sun-desk-reach': DESK_DAYLIGHT.deskReach,
      '--moon-strength': outdoorLighting.moonlight,
    }"
  >
    <div
      ref="stage"
      class="garden-stage"
      @pointerdown="startDrag"
      @pointerleave="hoveredPot = undefined"
      @pointermove="moveDrag"
      @pointerup="endDrag"
      @pointercancel="cancelDrag"
      @lostpointercapture.self="cancelDrag"
    >
      <GardenWindow
        v-model="windowOpen"
        :dark="dark"
        :lighting="outdoorLighting"
        :disabled="editing || !!pending"
        @tap="onClick"
        @double-tap="onDoubleClick"
      >
        <img :src="deskBackground" alt="" class="garden-backdrop" width="1672" height="941" />
      </GardenWindow>
      <GardenDropZones v-if="dropGuide" v-bind="dropGuide" />
      <span
        v-for="slot in occupiedSlots"
        :key="slot.index"
        v-show="draggedPot !== slot.index"
        class="garden-pot-shadow"
        :style="{
          left: slot.x + 'px',
          top: slot.soilY + slot.pot.height * slot.scale + 'px',
          width: 56 * slot.scale + 'px',
          height: 11 * slot.scale + 'px',
        }"
        aria-hidden="true"
      />

      <!-- Night tint for plants and shelf, used by the scene through ctx.filter -->
      <svg width="0" height="0" class="position-absolute" aria-hidden="true">
        <filter :id="nightFilterId" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" :values="nightTint" />
        </filter>
      </svg>

      <canvas
        ref="canvas"
        class="garden-canvas"
        :class="{ 'garden-canvas--interactive': pending ? preview : plantHovered }"
        @pointerleave="plantHovered = false"
        :role="pending ? 'region' : 'img'"
        :tabindex="pending ? 0 : undefined"
        :aria-label="
          pending
            ? 'Plant placement. Use the arrow keys to preview and Enter to place.'
            : 'Garden. Tap a plant to water it.'
        "
        @keydown="placeWithKeyboard"
        @click="onClick"
        @dblclick="onDoubleClick"
      />

      <div
        v-for="key in DECOR_KEYS"
        :key="key"
        class="garden-decoration"
        :class="{ 'garden-decoration--dragged': draggedDecor === key, 'garden-decoration--wall': isWallDecor(key) }"
        :style="{ ...decorationStyles[key], transform: decorOffset(key) }"
      >
        <div class="garden-decoration-figure" aria-hidden="true">
          <span class="garden-decoration-art" />
        </div>
        <button
          v-if="editing"
          class="garden-decoration-handle"
          type="button"
          :data-decor="key"
          :aria-label="`Move ${DESK_DECOR[key].label}`"
          :title="`Move ${DESK_DECOR[key].label}`"
          @keydown="moveDecorWithKeyboard($event, key)"
        />
      </div>

      <template v-if="!dark">
        <div class="garden-day-shade" aria-hidden="true" />
        <div class="garden-sunlight" aria-hidden="true">
          <span class="garden-sun-patch" />
        </div>
      </template>
      <div v-else class="garden-moonlight" aria-hidden="true">
        <span class="garden-moon-patch" />
      </div>

      <!-- The lifted pot's snapshot spans its whole plant box, mostly empty below the pot: clipped to the stage so
           hovering a pot in Arrange mode never adds a scrollbar -->
      <div class="garden-outline-clip" aria-hidden="true">
        <canvas
          ref="outlineCanvas"
          class="garden-pot-outline"
          :class="{ 'garden-pot-outline--active': capturedPot !== undefined }"
          :style="{
            transform: capturedPot !== undefined ? potOffset(capturedPot) : undefined,
            '--pot-tone': dark ? `url(#${nightFilterId})` : 'brightness(1)',
          }"
          aria-hidden="true"
        />
      </div>

      <div v-if="dark || deskLit" class="garden-lights" aria-hidden="true">
        <span v-if="deskLit" class="garden-desk-bulb" />
      </div>
      <div v-if="litCeiling.length" class="garden-ceiling-spill" aria-hidden="true">
        <span v-for="left in litCeiling" :key="left" class="garden-ceiling-wash" :style="{ left }" />
      </div>
      <GardenCurtain
        v-model="curtainDraw"
        :open="windowOpen > 0"
        :dark="dark"
        :disabled="editing || !!pending"
        @commit="curtain = $event"
        @tap="onClick"
        @double-tap="onDoubleClick"
      />
      <button
        type="button"
        class="garden-desk-switch"
        aria-label="Desk lamp"
        :title="deskLit ? 'Turn off desk lamp' : 'Turn on desk lamp'"
        :aria-pressed="deskLit"
        :disabled="editing || !!pending"
        @click="toggleLight('desk')"
      />
      <div class="garden-ceiling">
        <button
          v-for="(left, index) in ceilingLights"
          :key="left"
          type="button"
          class="garden-downlight"
          :class="{ 'garden-downlight--lit': isLit(left) }"
          :style="{ left }"
          :aria-label="`Ceiling light ${index + 1}`"
          :title="isLit(left) ? 'Turn off ceiling light' : 'Turn on ceiling light'"
          :aria-pressed="isLit(left)"
          :disabled="editing || !!pending"
          @click="toggleLight(left)"
        />
      </div>

      <span
        v-if="previewSlot"
        class="garden-placement-marker"
        :style="{
          left: previewSlot.x + 'px',
          top: previewSlot.soilY + previewSlot.pot.height * previewSlot.scale + 'px',
        }"
        aria-hidden="true"
      />

      <template v-if="editing">
        <button
          v-for="slot in occupiedSlots"
          :key="slot.index"
          type="button"
          class="garden-move-pot"
          :style="{
            left: slot.x + 'px',
            top: slot.soilY + slot.pot.height * slot.scale * 0.52 + 'px',
            transform: potOffset(slot.index),
          }"
          :aria-label="`Move ${SPECIES[plants[slot.index]!.species].name}`"
          title="Drag or use the arrow keys to move"
          @focus="focusedPot = slot.index"
          @blur="focusedPot = undefined"
          @keydown="moveWithKeyboard($event, slot.index)"
        />
      </template>

      <!-- Latest message, over the wall -->
      <Transition name="fade">
        <div v-if="status" class="garden-status text-caption">{{ status }}</div>
      </Transition>
    </div>
  </div>
  <div class="garden-controls">
    <template v-if="pending">
      <VBtn variant="flat" color="primary" :disabled="!preview" @click="confirmPlacement">Place plant</VBtn>
      <VBtn
        class="garden-control glass-acrylic"
        variant="flat"
        icon="mdi-close"
        aria-label="Cancel placement"
        title="Cancel placement"
        @click="pending = null"
      />
    </template>
    <template v-else>
      <VBtn
        class="garden-control glass-acrylic"
        variant="flat"
        icon="mdi-plus"
        aria-label="Add plant"
        title="Add plant"
        :disabled="editing || freeIndex === undefined"
        @click="openPicker()"
      />
      <VBtn
        class="garden-control glass-acrylic"
        variant="flat"
        :icon="editing ? 'mdi-check' : 'mdi-pencil-outline'"
        :aria-label="editing ? 'Done arranging' : 'Arrange plants'"
        :title="editing ? 'Done arranging' : 'Arrange plants'"
        :aria-pressed="editing"
        @click="editing = !editing"
      />
    </template>
    <VBtn
      class="garden-control glass-acrylic"
      variant="flat"
      :icon="fullscreen ? 'mdi-arrow-collapse' : 'mdi-arrow-expand'"
      :aria-label="fullscreen ? 'Exit fullscreen' : 'Fullscreen'"
      :title="fullscreen ? 'Exit fullscreen' : 'Fullscreen'"
      :aria-pressed="fullscreen"
      @click="fullscreen = !fullscreen"
    />
  </div>
  <div v-if="pending" class="garden-placement-hint text-caption" role="status">
    Choose a free spot on a shelf or the desk.
  </div>

  <VDialog v-model="pickerOpen" max-width="420" @after-leave="pending && canvas?.focus()">
    <VCard class="glass-acrylic pa-2" @keydown.esc.stop="pickerOpen = false">
      <VCardTitle>Pick a plant</VCardTitle>
      <div class="picker-grid">
        <button
          v-for="[key, info] in speciesList"
          :key="key"
          type="button"
          class="picker-item text-caption"
          @click="choose(key)"
        >
          <canvas :ref="(el) => paintPreview(el, key)" class="picker-preview" />
          <span>{{ info.name }}</span>
        </button>
      </div>
    </VCard>
  </VDialog>
</template>

<style scoped>
.garden {
  position: relative;
  display: flex;
  height: 100%;
  min-height: 0;
  border-radius: 12px;
  container-type: size;
  isolation: isolate;
  overflow: auto;
  background: rgb(var(--v-theme-surface));
}

.garden::before {
  /* Extend the image's top and bottom rows through any space around the scene. */
  content: '';
  position: absolute;
  inset-block: 0;
  inset-inline-start: 0;
  width: max(100%, 780px);
  border: solid transparent;
  border-width: 1px 0;
  border-image-source: var(--desk-image);
  border-image-slice: 1 0;
  border-image-width: max(0px, calc(50cqh - max(780px, 100cqw) * 0.28125 + 1px)) 0;
  pointer-events: none;
}

.garden-stage {
  --ceiling-top: min(0px, calc(50% - 50cqh));
  --ceiling-depth: clamp(15px, 5cqh, 42px);
  /* The room art covers the panorama, except for the rectangular window opening. */
  --window-cutout: polygon(
    evenodd,
    0 0,
    100% 0,
    100% 100%,
    0 100%,
    0 0,
    7.35% 7.03%,
    43.3% 7.03%,
    43.3% 53.56%,
    7.35% 53.56%,
    7.35% 7.03%
  );
  position: relative;
  flex: none;
  width: max(780px, min(100cqw, 177.7778cqh));
  aspect-ratio: 16 / 9;
  margin: auto;
  overflow-x: clip;
}

.garden-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  clip-path: var(--window-cutout);
  pointer-events: none;
}

.garden--dark::before,
.garden--dark .garden-backdrop {
  filter: brightness(var(--night-brightness)) saturate(0.8) sepia(0.1);
}

.garden--dark {
  background: #28292e;
}

.garden-decoration {
  position: absolute;
  pointer-events: none;
}

.garden-decoration::before {
  content: '';
  position: absolute;
  left: var(--decor-foot-x);
  top: var(--decor-foot-y);
  width: var(--decor-shadow-width);
  height: 8px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  background: radial-gradient(ellipse, #30281e46, transparent 70%);
}

.garden-decoration--wall::before {
  content: none;
}

.garden-decoration--wall .garden-decoration-figure {
  filter: drop-shadow(2px 4px 2px #40322138);
}

.garden-decoration-figure,
.garden-decoration-art,
.garden-pot-outline {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.garden-pot-outline {
  inset: auto;
  display: none;
}

.garden-outline-clip {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.garden-pot-outline--active {
  display: block;
}

.garden-decoration-art {
  background-image: var(--decor-art);
  background-size: var(--decor-size);
  background-position: var(--decor-offset);
  background-repeat: no-repeat;
  clip-path: var(--decor-art-clip);
}

.garden--dark .garden-decoration-art {
  filter: brightness(var(--night-brightness)) saturate(0.8) sepia(0.1);
}

.garden-decoration-handle {
  position: absolute;
  inset: 0;
  cursor: pointer;
  pointer-events: auto;
  touch-action: none;
  clip-path: var(--decor-clip);
}

.garden-decoration:has(.garden-decoration-handle:is(:hover, :focus-visible)) .garden-decoration-figure,
.garden-decoration--dragged .garden-decoration-figure,
.garden-pot-outline--active {
  filter: var(--pot-tone, brightness(1)) drop-shadow(0 0 1px var(--drag-outline, #f5ffe5))
    drop-shadow(0 0 1px var(--drag-outline, #f5ffe5));
}

.garden--blocked .garden-decoration--dragged,
.garden--blocked .garden-pot-outline--active {
  --drag-outline: #ffd28a;
}

.garden-day-shade,
.garden-sunlight,
.garden-moonlight {
  position: absolute;
  inset: 0;
  clip-path: var(--window-cutout);
  pointer-events: none;
}

.garden-day-shade,
.garden-sunlight {
  opacity: calc(var(--sun-strength) * var(--curtain-transmission));
}

.garden-day-shade {
  mix-blend-mode: multiply;
  mask-image: linear-gradient(transparent, #000 13%, #000 95%, transparent);
  background: linear-gradient(112deg, transparent 33%, #c0a17a25 64%, #ba9a791b);
}

.garden-sunlight {
  mix-blend-mode: screen;
  background:
    radial-gradient(ellipse 44% 32% at 19% 49%, color-mix(in srgb, var(--sun-color) 53%, transparent), transparent),
    radial-gradient(ellipse 39% 20% at 25% 86%, color-mix(in srgb, var(--sun-color) 39%, transparent), transparent);
}

.garden-sun-patch {
  position: absolute;
  inset: 0;
  filter: blur(5px);
}

.garden-sun-patch::before,
.garden-sun-patch::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(
    166deg,
    transparent 65%,
    color-mix(in srgb, var(--sun-color) 67%, transparent) 78%,
    color-mix(in srgb, var(--sun-color) 43%, transparent) 91%,
    transparent 96%
  );
}

.garden-sun-patch::before {
  clip-path: polygon(2% 78%, 21% 75%, calc(var(--sun-desk-reach) - 12%) 93%, 6% 94%);
}

.garden-sun-patch::after {
  clip-path: polygon(24% 75%, 36% 74%, calc(var(--sun-desk-reach) + 8%) 88%, calc(var(--sun-desk-reach) - 8%) 92%);
}

.garden-moonlight {
  --moon-color: #a6caff;
  opacity: calc(var(--moon-strength) * var(--curtain-transmission));
  mix-blend-mode: screen;
  background:
    radial-gradient(ellipse 29% 25% at 32% 48%, color-mix(in srgb, var(--moon-color) 32%, transparent), transparent),
    radial-gradient(ellipse 29% 15% at 38% 83%, color-mix(in srgb, var(--moon-color) 23%, transparent), transparent);
}

.garden-moon-patch {
  position: absolute;
  inset: 0;
  filter: blur(9px);
}

.garden-moon-patch::before {
  content: '';
  position: absolute;
  inset: 0;
  clip-path: polygon(22% 75%, 36% 75%, 50% 90%, 35% 92%);
  background: linear-gradient(
    169deg,
    transparent 69%,
    color-mix(in srgb, var(--moon-color) 30%, transparent) 78%,
    color-mix(in srgb, var(--moon-color) 20%, transparent) 85%,
    transparent 94%
  );
}

.garden-lights {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  mix-blend-mode: screen;
}

.garden:not(.garden--dark) .garden-lights::before,
.garden:not(.garden--dark) .garden-ceiling-spill {
  opacity: 0.5;
}

.garden-lights::before {
  content: '';
  position: absolute;
  inset: 0;
  clip-path: var(--window-cutout);
  mask-image: linear-gradient(transparent, #000 9%, #000 91%, transparent);
  background:
    radial-gradient(ellipse 69% 59% at 55% 61%, rgb(182 156 134 / calc(var(--ceiling-level) * 0.3)), transparent),
    radial-gradient(ellipse 49% 17% at 48% 83%, rgb(196 156 118 / calc(var(--ceiling-level) * 0.33)), transparent),
    radial-gradient(
      ellipse 19% 12% at calc(76% + var(--lamp-x)) calc(80% + var(--lamp-y)),
      rgb(255 199 131 / calc(var(--desk-level) * 0.34)),
      transparent
    ),
    radial-gradient(
      ellipse 9% 12% at calc(81% + var(--lamp-x)) calc(69% + var(--lamp-y)),
      rgb(228 173 105 / calc(var(--desk-level) * 0.22)),
      transparent
    );
}

.garden-ceiling-spill {
  position: absolute;
  inset: var(--ceiling-top) 0 0;
  overflow: hidden;
  mix-blend-mode: screen;
  pointer-events: none;
}

.garden-ceiling-wash {
  position: absolute;
  top: var(--ceiling-depth);
  width: 34%;
  height: 70%;
  transform: translateX(-50%);
  mask-image: linear-gradient(transparent, #000 17%);
  background: radial-gradient(ellipse 49% 80% at 50% 18%, #ffce9342, #f3c58a23 35%, transparent 85%);
}

.garden-desk-bulb {
  position: absolute;
  left: calc(81.9% + var(--lamp-x));
  top: calc(59.15% + var(--lamp-y));
  width: 5.65%;
  height: 3.05%;
  transform: rotate(25deg);
  border-radius: 50%;
  background: #f0d5a7;
  box-shadow: 0 0 11px 4px #ffc8735e;
}

.garden-ceiling {
  position: absolute;
  inset-inline: 0;
  top: var(--ceiling-top);
  /* Keep the ceiling shallow and clear of the window frame in short viewports. */
  height: min(var(--ceiling-depth), max(15px, calc(50cqh - 46.5%)));
  background: linear-gradient(#e2dfde, #e7e3e1);
  border-bottom: 1px solid #cfc7c37d;
  box-shadow: 0 4px 9px #5146391c;
  pointer-events: none;
}

.garden-downlight {
  position: absolute;
  top: 50%;
  width: 2.75%;
  aspect-ratio: 7;
  transform: translate(-50%, -50%);
  border: 1px solid #aaa19c;
  border-radius: 50%;
  background: linear-gradient(#aaa19c, #c9c2be);
  box-shadow: inset 0 1px 2px #40383165;
}

.garden--dark .garden-ceiling {
  background: radial-gradient(ellipse 62% 85% at 50% 100%, #a0927a45, transparent), linear-gradient(#4b4643, #645c54);
  border-bottom-color: #423b34;
  box-shadow: 0 4px 10px #27242135;
}

.garden-downlight--lit {
  border-color: #958376;
  background: linear-gradient(#ecd1a4, #f4e3c2);
  box-shadow:
    0 0 3px #ffdc9d9e,
    0 1px 9px #ffd19165,
    0 2px 18px #ffc17a38;
}

.garden-pot-shadow {
  position: absolute;
  background: radial-gradient(ellipse, rgba(43, 40, 33, 0.24), transparent 70%);
  transform: translate(-46%, -50%);
  pointer-events: none;
}

.garden-desk-switch {
  position: absolute;
  left: calc(81.9% + var(--lamp-x));
  top: calc(57.6% + var(--lamp-y));
  width: 6.4%;
  height: max(32px, 5.5%);
  border-radius: 45%;
}

.garden-downlight::before {
  content: '';
  position: absolute;
  inset: -10px -4px;
}

.garden-desk-switch:not(:disabled),
.garden-downlight:not(:disabled) {
  cursor: pointer;
  pointer-events: auto;
}

.garden-desk-switch:disabled,
.garden-downlight:disabled {
  pointer-events: none;
}

.garden-desk-switch:focus-visible,
.garden-downlight:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: 3px;
}

.garden-canvas {
  position: absolute;
  inset: 0;
  display: block;
  cursor: default;
  touch-action: pan-x pan-y;
}

.garden-canvas--interactive {
  cursor: pointer;
}

.garden-placement-marker {
  position: absolute;
  width: 46px;
  height: 12px;
  transform: translate(-50%, -50%);
  border: 2px dashed rgb(var(--v-theme-primary));
  border-radius: 50%;
  pointer-events: none;
}

.garden--editing .garden-canvas {
  touch-action: none;
}

.garden-move-pot {
  position: absolute;
  width: 44px;
  height: 44px;
  translate: -50% -50%;
  opacity: 0;
  pointer-events: none;
}

.garden-controls {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 6px;
}

.garden-control {
  --glass-opacity-light: 0.19;
  --glass-opacity-dark: 0.21;
  --glass-blur: 9px;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  color: rgb(var(--v-theme-on-surface));
}

.garden-controls .garden-control.glass-acrylic {
  border-color: rgba(var(--v-theme-on-surface), 0.19) !important;
  box-shadow:
    inset 0 1px 0 #ffffff24,
    0 2px 8px #15151518;
}

.garden-control :deep(.v-icon) {
  font-size: 18px;
}

@media (pointer: coarse) {
  .garden-control {
    width: 36px;
    height: 36px;
  }
}

.garden-placement-hint {
  position: absolute;
  top: 64px;
  right: 16px;
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(var(--v-theme-surface), 0.9);
  color: rgb(var(--v-theme-on-surface));
  pointer-events: none;
}

.garden-status {
  position: absolute;
  top: 8px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 16px);
  padding: 2px 10px;
  border-radius: 10px;
  background: rgba(var(--v-theme-surface), 0.85);
  color: rgb(var(--v-theme-on-surface));
  text-align: center;
  pointer-events: none;
}

.picker-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 2px;
  max-height: min(55vh, 420px);
  overflow-y: auto;
}

.picker-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 2px;
  border-radius: 8px;
  color: rgb(var(--v-theme-on-surface));
  line-height: 1.2;
  text-align: center;
}

.picker-item:hover,
.picker-item:focus-visible {
  background: rgba(var(--v-theme-on-surface), 0.06);
}

.picker-preview {
  width: 44px;
  height: 44px;
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
