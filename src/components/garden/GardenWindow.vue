<script setup lang="ts">
import { ref } from 'vue';

import type { OutdoorLighting } from './layouts/daylight';

import outdoorView from '@/assets/garden/window-outside.webp';
import skyMask from '@/assets/garden/window-sky-mask.webp';

import { useHorizontalDrag } from './useHorizontalDrag';

const props = defineProps<{ dark: boolean; disabled: boolean; lighting: OutdoorLighting }>();
const open = defineModel<number>({ required: true });
const emit = defineEmits<{ tap: [event: MouseEvent]; doubleTap: [event: MouseEvent] }>();
const movingPane = ref<HTMLDivElement>();
const sashTravel = 0.947;
const { dragging, start, move, finish, cancel, setValue, isTap } = useHorizontalDrag({
  value: () => open.value,
  disabled: () => props.disabled,
  travel: () => -(movingPane.value?.getBoundingClientRect().width ?? 0) * sashTravel,
  update: (value) => (open.value = value),
});

function adjust(event: KeyboardEvent) {
  if (props.disabled || dragging.value) return;
  const positions: Record<string, number> = {
    ArrowLeft: open.value + 10,
    ArrowRight: open.value - 10,
    ArrowUp: open.value + 10,
    ArrowDown: open.value - 10,
    Home: 0,
    End: 100,
  };
  const next = positions[event.key];
  if (next === undefined) return;
  event.preventDefault();
  setValue(next);
}

const imageWidth = 1672;
const imageHeight = 941;

type Crop = readonly [left: number, top: number, width: number, height: number];

// All coordinates refer to the desk illustration, so frames and glazing scale with the scene.
function crop([x, y, width, height]: Crop) {
  return {
    backgroundSize: `${(imageWidth / width) * 100}% ${(imageHeight / height) * 100}%`,
    backgroundPosition: `${(x / (imageWidth - width)) * 100}% ${(y / (imageHeight - height)) * 100}%`,
  };
}

const fixedFrame = crop([105, 49, 309, 470]);
const sash = crop([409, 49, 321, 470]);
const handle = crop([419, 270, 31, 69]);
const blooms = [
  [11, 70, 4.4],
  [15, 76, 3.2],
  [23, 89, 4.5],
  [28, 85, 3.4],
  [60, 95, 3.2],
  [72, 88, 3.5],
  [77, 81, 5.7],
  [80, 86, 4.2],
  [86, 69, 4.6],
  [90, 74, 3.6],
  [94, 82, 5],
] as const;
</script>

<template>
  <div
    class="window-landscape"
    :style="{
      '--outdoor-brightness': lighting.brightness,
      '--outdoor-saturation': lighting.saturation,
      '--outdoor-hue': lighting.hue + 'deg',
      '--outdoor-warm-glow': lighting.warmGlow,
      '--sky-color': lighting.skyColor,
      '--sky-opacity': lighting.skyOpacity,
      '--sky-mask': `url(${skyMask})`,
      '--moonlight': lighting.moonlight,
    }"
    aria-hidden="true"
  >
    <div class="window-garden">
      <img class="window-view" :src="outdoorView" alt="" />
      <span
        v-for="([left, top, size], index) in blooms"
        :key="left"
        class="window-bloom"
        :style="{ left: left + '%', top: top + '%', width: size + '%', rotate: index * 23 + 'deg' }"
      />
    </div>
    <div class="window-sky">
      <span class="window-moon" />
    </div>
  </div>
  <slot />
  <div class="garden-window" :class="{ 'garden-window--dark': dark }" aria-hidden="true">
    <div class="window-fixed">
      <span class="window-glass" />
      <span class="window-frame" :style="fixedFrame" />
    </div>
    <div
      ref="movingPane"
      class="window-sash"
      :class="{ 'window-sash--dragging': dragging }"
      :style="{ transform: `translateX(${-open * sashTravel}%)` }"
    >
      <span class="window-glass" />
      <span class="window-frame" :style="sash" />
      <span class="window-handle" :style="handle" />
    </div>
  </div>
  <div
    class="window-grip"
    :class="{ 'window-grip--dragging': dragging }"
    role="slider"
    aria-label="Sliding window"
    aria-valuemin="0"
    aria-valuemax="100"
    :aria-valuenow="open"
    :aria-valuetext="open === 0 ? 'Closed' : open === 100 ? 'Open' : `${open}% open`"
    :aria-disabled="disabled"
    :tabindex="disabled ? -1 : 0"
    title="Drag left to open the window or right to close it"
    @pointerdown.stop="start"
    @pointermove.stop="move"
    @pointerup.stop="finish"
    @pointercancel.stop="cancel"
    @lostpointercapture="cancel"
    @click="isTap() && emit('tap', $event)"
    @dblclick="isTap() && emit('doubleTap', $event)"
    @keydown="adjust"
  />
</template>

<style scoped>
.garden-window,
.window-grip {
  position: absolute;
  left: 6.28%;
  top: 5.21%;
  width: 37.38%;
}

.garden-window {
  height: 49.95%;
  overflow: hidden;
  pointer-events: none;
}

.window-grip {
  z-index: 1;
  height: 52.5%;
  border-radius: 3px;
  touch-action: none;
  cursor: grab;
}

.window-grip[aria-disabled='true'] {
  pointer-events: none;
}

.window-grip--dragging {
  cursor: grabbing;
}

.window-grip:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}

.window-frame,
.window-handle {
  position: absolute;
  background-image: var(--desk-image);
  background-repeat: no-repeat;
  filter: brightness(1) saturate(1) sepia(0);
  transition: filter 900ms ease-in-out;
}

.window-landscape {
  position: absolute;
  left: 7.05%;
  top: 6.5%;
  width: 36.6%;
  height: 47.5%;
  overflow: hidden;
  pointer-events: none;
  isolation: isolate;
}

.window-garden,
.window-sky {
  position: absolute;
  inset: 0;
}

.window-garden {
  filter: brightness(var(--outdoor-brightness)) saturate(var(--outdoor-saturation)) hue-rotate(var(--outdoor-hue));
  transition: filter 900ms ease-in-out;
}

.window-sky {
  /* The mask and the panorama use the same cover fit to keep sky behind every leaf. */
  mask: var(--sky-mask) center / cover no-repeat;
  opacity: var(--sky-opacity);
  background-color: var(--sky-color);
  background-image: linear-gradient(#020b2ebd, transparent 86%);
  transition:
    opacity 900ms ease-in-out,
    background-color 900ms ease-in-out;
}

.window-sky::before {
  content: '';
  position: absolute;
  inset: 0;
  opacity: var(--moonlight);
  background:
    radial-gradient(circle at 34% 15%, #d8e8ffb8 0.6px, transparent 1px),
    radial-gradient(circle at 45% 32%, #d8e8ff85 0.7px, transparent 1.15px),
    radial-gradient(circle at 56% 12%, #eef4ff9c 0.8px, transparent 1.2px),
    radial-gradient(circle at 76% 27%, #d8e8ffb8 0.65px, transparent 1px),
    radial-gradient(circle at 66% 42%, #d8e8ff8c 0.65px, transparent 1px);
  transition: opacity 900ms ease-in-out;
}

.window-moon {
  position: absolute;
  left: 68%;
  top: 13%;
  width: 4.5%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: linear-gradient(130deg, #ffedba, #e3edff);
  mask-image: radial-gradient(circle at 33% 30%, transparent 54%, #000 56%);
  opacity: var(--moonlight);
  transition: opacity 900ms ease-in-out;
}

.window-view {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.window-landscape::after {
  content: '';
  position: absolute;
  inset: 0;
  opacity: var(--outdoor-warm-glow);
  background: radial-gradient(ellipse at 34% 45%, #fff0bd, transparent 71%);
  mix-blend-mode: screen;
  transition: opacity 900ms ease-in-out;
}

.window-bloom {
  position: absolute;
  aspect-ratio: 1;
  transform: translate(-50%, -50%);
  --petal: #f2b795;
  --pale-petal: #f4c4ad;
  --center: #e7aa69;
  background:
    radial-gradient(circle closest-side, var(--center) 63%, transparent 96%) 50% 49% / 22% 22%,
    radial-gradient(ellipse closest-side, var(--pale-petal) 76%, transparent 98%) 50% 6% / 35% 50%,
    radial-gradient(ellipse closest-side, var(--petal) 76%, transparent 98%) 99% 36% / 49% 34%,
    radial-gradient(ellipse closest-side, var(--pale-petal) 76%, transparent 98%) 89% 94% / 40% 47%,
    radial-gradient(ellipse closest-side, var(--petal) 76%, transparent 98%) 13% 94% / 41% 46%,
    radial-gradient(ellipse closest-side, var(--pale-petal) 76%, transparent 98%) 1% 35% / 50% 35%;
  background-repeat: no-repeat;
  opacity: 0.9;
}

.window-fixed,
.window-sash {
  position: absolute;
  top: 0;
  bottom: 0;
}

.window-fixed {
  left: 0;
  width: 49.44%;
  --glass-left: 5.8%;
  --glass-right: 1.9%;
}

.window-sash {
  left: 48.64%;
  right: 0;
  --glass-left: 7.2%;
  --glass-right: 2.6%;
  transition: transform 240ms ease-out;
}

.window-sash--dragging {
  transition: none;
}

.window-frame {
  inset: 0;
  clip-path: polygon(
    evenodd,
    0 0,
    100% 0,
    100% 100%,
    0 100%,
    0 0,
    var(--glass-left) 3.8%,
    var(--glass-left) 96.6%,
    calc(100% - var(--glass-right)) 96.6%,
    calc(100% - var(--glass-right)) 3.8%,
    var(--glass-left) 3.8%
  );
}

.window-glass {
  position: absolute;
  inset: 3.8% var(--glass-right) 3.4% var(--glass-left);
  backdrop-filter: blur(2px) saturate(0.8) brightness(1);
  box-shadow: inset 0 0 3px #293c4f40;
  transition: backdrop-filter 900ms ease-in-out;
}

.window-glass::before,
.window-glass::after {
  content: '';
  position: absolute;
  inset: 0;
  transition: opacity 900ms ease-in-out;
}

.window-glass::before {
  background:
    linear-gradient(132deg, transparent 22%, #eff9ff37 35%, transparent 52%),
    linear-gradient(132deg, #f6fbff42, #e4f0fb28 58%, #eef3eb35);
}

.window-glass::after {
  background:
    linear-gradient(132deg, transparent 22%, #c4d4ef28 35%, transparent 52%),
    linear-gradient(132deg, #aabbd92e, #798aab21 58%, #a0b2ce28);
  opacity: 0;
}

.window-handle {
  left: 3.12%;
  top: 47.02%;
  width: 9.66%;
  height: 14.68%;
  clip-path: polygon(
    20% 10%,
    37% 4%,
    46% 9%,
    43% 23%,
    75% 23%,
    87% 29%,
    96% 39%,
    96% 93%,
    83% 98%,
    71% 90%,
    71% 45%,
    43% 43%,
    33% 52%,
    16% 49%,
    9% 40%,
    6% 22%
  );
}

.garden-window--dark :is(.window-frame, .window-handle) {
  filter: brightness(var(--night-brightness)) saturate(0.8) sepia(0.1);
}

.garden-window--dark .window-glass {
  backdrop-filter: blur(2px) saturate(0.82) brightness(0.87);
}

.garden-window--dark .window-glass::before {
  opacity: 0;
}

.garden-window--dark .window-glass::after {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .window-sash,
  .window-frame,
  .window-handle,
  .window-glass,
  .window-glass::before,
  .window-glass::after,
  .window-garden,
  .window-sky,
  .window-sky::before,
  .window-moon,
  .window-landscape::after {
    transition: none;
  }
}
</style>
