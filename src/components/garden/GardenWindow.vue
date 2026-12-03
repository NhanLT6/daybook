<script setup lang="ts">
import outdoorsDay from '@/assets/garden/window-outside-day.webp';
import outdoorsNight from '@/assets/garden/window-outside-night.webp';

defineProps<{ open: boolean; dark: boolean }>();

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
</script>

<template>
  <img class="window-view" :src="dark ? outdoorsNight : outdoorsDay" alt="" />
  <slot />
  <div class="garden-window" :class="{ 'garden-window--dark': dark }" aria-hidden="true">
    <div class="window-fixed">
      <span class="window-glass" />
      <span class="window-frame" :style="fixedFrame" />
    </div>
    <div class="window-sash" :class="{ 'window-sash--open': open }">
      <span class="window-glass" />
      <span class="window-frame" :style="sash" />
      <span class="window-handle" :style="handle" />
    </div>
  </div>
</template>

<style scoped>
.garden-window {
  position: absolute;
  left: 6.28%;
  top: 5.21%;
  width: 37.38%;
  height: 49.95%;
  overflow: hidden;
  pointer-events: none;
}

.window-frame,
.window-handle {
  position: absolute;
  background-image: var(--desk-image);
  background-repeat: no-repeat;
}

.window-view {
  position: absolute;
  left: 7.05%;
  top: 6.5%;
  width: 36.6%;
  height: 47.5%;
  object-fit: cover;
  pointer-events: none;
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
  transform: translateX(0);
  transition: transform 460ms cubic-bezier(0.24, 0.72, 0.36, 1);
}

.window-sash--open {
  transform: translateX(-94.7%);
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
  backdrop-filter: blur(2px) saturate(0.8);
  background:
    linear-gradient(132deg, transparent 22%, #eff9ff37 35%, transparent 52%),
    linear-gradient(132deg, #f6fbff42, #e4f0fb28 58%, #eef3eb35);
  box-shadow: inset 0 0 3px #293c4f40;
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
  background:
    linear-gradient(132deg, transparent 22%, #c4d4ef28 35%, transparent 52%),
    linear-gradient(132deg, #aabbd92e, #798aab21 58%, #a0b2ce28);
}

@media (prefers-reduced-motion: reduce) {
  .window-sash {
    transition: none;
  }
}
</style>
