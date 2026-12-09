<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { CLOTH_HEIGHT, CLOTH_WIDTH, paintCloth, warpCloth } from './curtainCloth';
import { CurtainSway } from './curtainSway';

// `panel` is the drawn width in % of the rail; it only feeds the physics (how fast the rail moves).
const props = defineProps<{ draw: number; panel: number; dark: boolean; breeze: number }>();

const canvas = ref<HTMLCanvasElement>();
const cloth = new ImageData(CLOTH_WIDTH, CLOTH_HEIGHT);
const swung = new ImageData(CLOTH_WIDTH, CLOTH_HEIGHT);
const sway = new CurtainSway(CLOTH_WIDTH);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let frame = 0;
let lastTime = 0;
let lastPanel = props.panel;
let rate = 0;
let stale = true;
let busyUntil = 0;
// Idle cloth only breathes in the breeze, which needs half the frames; touched cloth gets all of them.
const IDLE_FRAME_MS = 33;
const SETTLE_MS = 2500;

// The cloth is repainted at most once per frame, however many drag events arrive; the swing is applied on top.
function tick(now: number) {
  frame = 0;
  const context = canvas.value?.getContext('2d');
  if (!context) return;
  if (stale) busyUntil = now + SETTLE_MS;
  if (now > busyUntil && lastTime && now - lastTime < IDLE_FRAME_MS - 2) {
    frame = requestAnimationFrame(tick);
    return;
  }
  const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
  lastTime = now;

  if (stale) {
    paintCloth(cloth, props.draw, props.dark);
    stale = false;
  }

  if (reduceMotion.matches) {
    context.putImageData(cloth, 0, 0);
    lastTime = 0;
    return;
  }

  const instant = Math.log(props.panel / lastPanel) / dt;
  lastPanel = props.panel;
  rate += (instant - rate) * (1 - Math.exp(-dt / 0.08));
  sway.step(dt, rate, props.breeze);
  warpCloth(cloth, swung, sway);
  context.putImageData(swung, 0, 0);
  frame = requestAnimationFrame(tick);
}

function kick() {
  if (!frame) frame = requestAnimationFrame(tick);
}

watch(
  () => [props.draw, props.dark],
  () => {
    stale = true;
    kick();
  },
);
watch(() => reduceMotion.matches, kick);
onMounted(kick);
onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <canvas ref="canvas" :width="CLOTH_WIDTH" :height="CLOTH_HEIGHT" aria-hidden="true" />
</template>
