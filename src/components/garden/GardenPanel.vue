<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue';

import { useGarden } from '@/composables/useGarden';

import type { GardenScene, SpeciesKey } from './gardenScene';
import type { LayoutSlot } from './layouts/kit';

import { useTheme } from 'vuetify';

import { useNow, useResizeObserver } from '@vueuse/core';

import deskBackground from '@/assets/garden/desk-corner.webp';

import { createGardenScene, MAX_STAGE, NIGHT_MATRIX, paintPlantPreview, SPECIES } from './gardenScene';
import { deskLayout } from './layouts/desk';

const SCENE_HEIGHT = 630;

const { plants, drops, claimDailyDrop, plant, clear, water } = useGarden();

// The day's free drop: on opening, and at midnight for a page left open overnight
const now = useNow({ interval: 60_000 });
watch(() => now.value.toDateString(), claimDailyDrop, { immediate: true });
const theme = useTheme();

const stage = ref<HTMLDivElement>();
const canvas = ref<HTMLCanvasElement>();
const scene = shallowRef<GardenScene>();
const visibleSlots = shallowRef<readonly LayoutSlot[]>([]);
const emptySlots = computed(() => visibleSlots.value.filter(({ index }) => !plants.value[index]));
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

// ── Plant picker: a small menu at the pot that was tapped ──
const pickerOpen = ref(false);
const pickerSlot = ref(-1);
const pickerTarget = ref<[number, number]>([0, 0]);
const speciesList = Object.entries(SPECIES) as [SpeciesKey, (typeof SPECIES)[SpeciesKey]][];

const openPicker = (index: number) => {
  if (!scene.value || !canvas.value) return;
  const anchor = scene.value.slotAnchor(index);
  const rect = canvas.value.getBoundingClientRect();
  pickerSlot.value = index;
  pickerTarget.value = [rect.left + anchor.x, rect.top + anchor.y];
  pickerOpen.value = true;
};

const choose = (species: SpeciesKey) => {
  plant(pickerSlot.value, species);
  pickerOpen.value = false;
  scene.value?.pulse(pickerSlot.value);
  say(`${SPECIES[species].name} planted. Tap the pot to water it.`);
};

// Previews are painted once per picker open, after the canvases mount
const paintPreview = (el: unknown, species: SpeciesKey) => {
  if (el instanceof HTMLCanvasElement) paintPlantPreview(el, species, 44, false);
};

// ── Taps: empty pot → pick a plant; growing plant → water; grown plant → double-click to replant ──
const slotFromEvent = (event: MouseEvent) => {
  if (!scene.value || !canvas.value) return -1;
  const rect = canvas.value.getBoundingClientRect();
  return scene.value.slotAt(event.clientX - rect.left, event.clientY - rect.top);
};

const onClick = (event: MouseEvent) => {
  const index = slotFromEvent(event);
  if (index < 0 || !scene.value) return;
  const target = plants.value[index];
  if (!target) return;

  const info = SPECIES[target.species];
  const grownMessage = `${info.name} ${info.done ?? 'is fully grown'}.`;
  if (target.stage >= MAX_STAGE) {
    scene.value.pulse(index);
    say(`${grownMessage} Double-click to plant something new.`);
    return;
  }
  if (scene.value.isPouring()) return;

  const result = water(index);
  if (result.status === 'watered-today') {
    say(`${info.name} has already been watered today.`);
    return;
  }
  if (result.status === 'no-water') {
    scene.value.pulse(index);
    say('Out of water. Log something to get another drop.');
    return;
  }
  if (result.status !== 'watered') return;
  scene.value.pour(index, result.before);
  if (result.next.stage === MAX_STAGE) say(grownMessage);
};

const onDoubleClick = (event: MouseEvent) => {
  const index = slotFromEvent(event);
  const target = index >= 0 ? plants.value[index] : null;
  if (!target || target.stage < MAX_STAGE || !scene.value) return;
  // The trowel digs the grown plant out, then the empty pot asks for a new one
  scene.value.dig(index, () => {
    clear(index);
    openPicker(index);
  });
};

// ── Scene lifecycle and theme ──
const sceneTheme = computed(() => ({
  dark: theme.current.value.dark,
  primary: theme.current.value.colors.primary,
  onPrimary: theme.current.value.dark ? theme.current.value.colors.background : '#FFFFFF',
}));

onMounted(() => {
  if (!canvas.value) return;
  scene.value = createGardenScene(canvas.value, {
    height: SCENE_HEIGHT,
    getHeight: () => stage.value?.clientHeight || SCENE_HEIGHT,
    nightFilterId,
    getPlants: () => plants.value,
    getDrops: () => drops.value,
    onSlotsChanged: (slots) => (visibleSlots.value = slots),
    layout: deskLayout,
  });
  scene.value.setTheme(sceneTheme.value);
});

watch(sceneTheme, (value) => scene.value?.setTheme(value));
useResizeObserver(stage, () => scene.value?.resize());

onBeforeUnmount(() => {
  scene.value?.destroy();
  clearTimeout(statusTimer);
});

const ariaLabel = computed(
  () => `Garden. ${drops.value} ${drops.value === 1 ? 'drop' : 'drops'} of water ready. Tap a plant to water it.`,
);
</script>

<template>
  <div
    class="garden"
    :class="{ 'garden--dark': sceneTheme.dark }"
    :style="{ '--desk-image': `url(${deskBackground})` }"
  >
    <div ref="stage" class="garden-stage">
      <img :src="deskBackground" alt="" class="garden-backdrop" width="1672" height="941" />
      <span
        v-for="slot in occupiedSlots"
        :key="slot.index"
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
          <feColorMatrix type="matrix" :values="NIGHT_MATRIX" />
        </filter>
      </svg>

      <canvas
        ref="canvas"
        class="garden-canvas"
        role="img"
        :aria-label="ariaLabel"
        @click="onClick"
        @dblclick="onDoubleClick"
      />

      <!-- Add plant buttons -->
      <button
        v-for="slot in emptySlots"
        :key="slot.index"
        type="button"
        class="garden-empty-slot"
        :style="{ left: slot.x + 'px', top: slot.soilY + 'px' }"
        :aria-label="`Add plant to slot ${slot.index + 1}`"
        @click="openPicker(slot.index)"
      />

      <!-- Latest message, over the wall -->
      <Transition name="fade">
        <div v-if="status" class="garden-status text-caption">{{ status }}</div>
      </Transition>

      <!-- Plant picker, opened at the tapped pot -->
      <VMenu v-model="pickerOpen" :target="pickerTarget" location="top center" offset="8">
        <VCard class="glass-acrylic pa-2" width="288">
          <div class="text-caption text-medium-emphasis px-1 pb-1">Pick a plant</div>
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
      </VMenu>
    </div>
  </div>
</template>

<style scoped>
.garden {
  position: relative;
  display: flex;
  height: 100%;
  min-height: 0;
  border-radius: 12px;
  container-type: size;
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
  position: relative;
  flex: none;
  width: max(780px, min(100cqw, 177.7778cqh));
  aspect-ratio: 16 / 9;
  margin: auto;
}

.garden-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.garden--dark::before,
.garden--dark .garden-backdrop {
  filter: brightness(0.68) saturate(0.8);
}

.garden-pot-shadow {
  position: absolute;
  background: radial-gradient(ellipse, rgba(43, 40, 33, 0.24), transparent 70%);
  transform: translate(-46%, -50%);
  pointer-events: none;
}

.garden-canvas {
  position: absolute;
  inset: 0;
  display: block;
  cursor: pointer;
  touch-action: pan-x pan-y;
}

.garden-empty-slot {
  position: absolute;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-surface), 0.38);
  cursor: pointer;
}

.garden-empty-slot:hover,
.garden-empty-slot:focus-visible {
  background: rgba(var(--v-theme-surface), 0.7);
}

.garden-empty-slot::before,
.garden-empty-slot::after {
  content: '';
  grid-area: 1 / 1;
  width: 16px;
  height: 2px;
  border-radius: 1px;
  background: currentColor;
}

.garden-empty-slot::after {
  transform: rotate(90deg);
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
