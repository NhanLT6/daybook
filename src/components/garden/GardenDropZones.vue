<script setup lang="ts">
import { ref, watchEffect } from 'vue';

import type { DeskPosition } from './layouts/desk';

import { SHELVES } from './layouts/desk';

const props = defineProps<{
  placement: (point: DeskPosition) => DeskPosition | null;
  wall: boolean;
  swaps: DeskPosition[];
}>();
const canvas = ref<HTMLCanvasElement>();
const width = 480;
const height = 270;

watchEffect(() => {
  const context = canvas.value?.getContext('2d');
  if (!context) return;
  const placement = props.placement;
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#fff3bd99';
  context.beginPath();

  // Sample anchor positions with the same validation as the drag. Merge adjacent
  // samples so each strip of highlight is opaque and has no seams.
  const paintRow = (y: number, top: number, stripHeight: number) => {
    let start = -1;
    for (let column = 0; column <= width; column++) {
      const x = (column + 0.5) / width;
      const target = column < width ? placement({ x, y }) : null;
      const valid = target?.x === x && target?.y === y;
      if (valid && start < 0) start = column;
      if (!valid && start >= 0) {
        context.rect(start, top, column - start, stripHeight);
        start = -1;
      }
    }
  };

  const start = Math.floor((props.wall ? 0 : 0.75) * height);
  const end = Math.ceil((props.wall ? 0.55 : 0.94) * height);
  for (let row = start; row < end; row++) paintRow((row + 0.5) / height, row, 1);
  if (!props.wall) {
    for (const shelf of SHELVES) paintRow(shelf.y, Math.round(shelf.y * height) - 1, 3);
  }
  context.fill();

  context.strokeStyle = '#fff5c9';
  context.lineWidth = 1.5;
  for (const swap of props.swaps) {
    context.beginPath();
    context.ellipse(swap.x * width, swap.y * height, 11, 3.5, 0, 0, 2 * Math.PI);
    context.stroke();
  }
});
</script>

<template>
  <canvas ref="canvas" class="garden-drop-zones" :width="width" :height="height" aria-hidden="true" />
</template>

<style scoped>
.garden-drop-zones {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  filter: drop-shadow(0 0 2px #fff3b277) drop-shadow(0 0 1px #4d441e65);
}
</style>
