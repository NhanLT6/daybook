<script setup lang="ts">
import { computed, ref } from 'vue';

import GardenCurtainFabric from './GardenCurtainFabric.vue';
import { useHorizontalDrag } from './useHorizontalDrag';

const props = defineProps<{ open: boolean; dark: boolean; disabled: boolean }>();
const draw = defineModel<number>({ required: true });
const emit = defineEmits<{ commit: [value: number]; tap: [event: MouseEvent]; doubleTap: [event: MouseEvent] }>();

const rod = ref<HTMLDivElement>();
const foldedWidth = 30;
const travel = 100 - foldedWidth;
const panelWidth = computed(() => foldedWidth + (draw.value / 100) * travel);
// The fabric's own physics (lag, overshoot, breeze) lives in GardenCurtainFabric; here we only drag the rail.
const { dragging, start, move, finish, cancel, setValue, isTap } = useHorizontalDrag({
  value: () => draw.value,
  disabled: () => props.disabled,
  travel: () => ((rod.value?.getBoundingClientRect().width ?? 0) * travel) / 100,
  update: (value) => (draw.value = value),
  onRelease: (value) => emit('commit', value),
});

function adjust(event: KeyboardEvent) {
  if (props.disabled || dragging.value) return;
  const positions: Record<string, number> = {
    ArrowRight: draw.value + 10,
    ArrowLeft: draw.value - 10,
    ArrowUp: draw.value + 10,
    ArrowDown: draw.value - 10,
    Home: 0,
    End: 100,
  };
  const next = positions[event.key];
  if (next === undefined) return;
  event.preventDefault();
  emit('commit', setValue(next));
}
</script>

<template>
  <div
    ref="rod"
    class="curtain"
    :class="{ 'curtain--open': open, 'curtain--dark': dark, 'curtain--dragging': dragging }"
    :style="{ '--panel-width': panelWidth + '%', '--gather': 1 - draw / 100 }"
  >
    <div class="curtain-drape" aria-hidden="true">
      <GardenCurtainFabric
        class="curtain-fabric"
        :draw="draw"
        :panel="panelWidth"
        :dark="dark"
        :breeze="open ? 1 : 0.35"
      />
    </div>
    <div
      class="curtain-grip"
      role="slider"
      aria-label="Curtain"
      aria-valuemin="0"
      aria-valuemax="100"
      :aria-valuenow="draw"
      :aria-valuetext="draw === 0 ? 'Open' : draw === 100 ? 'Closed' : `${draw}% closed`"
      :aria-disabled="disabled"
      :tabindex="disabled ? -1 : 0"
      title="Drag the fabric or the rail to open or close the curtain"
      @pointerdown.stop="start"
      @pointermove.stop="move"
      @pointerup.stop="finish"
      @pointercancel.stop="cancel"
      @lostpointercapture="cancel"
      @click="isTap() && emit('tap', $event)"
      @dblclick="isTap() && emit('doubleTap', $event)"
      @keydown="adjust"
    />
  </div>
</template>

<style scoped>
.curtain {
  position: absolute;
  z-index: 2;
  top: 3.35%;
  left: 2.8%;
  width: 43.5%;
  height: 52%;
  pointer-events: none;
}

.curtain::before {
  content: '';
  position: absolute;
  z-index: 1;
  top: -0.28%;
  left: -1%;
  width: 102%;
  height: 0.9%;
  border-radius: 4px;
  background: linear-gradient(#e1d9c9, #afa08a);
  box-shadow: 0 1px 3px #42352135;
}

.curtain-drape {
  position: absolute;
  inset-block: 0;
  left: 0;
  width: var(--panel-width);
}

.curtain-fabric {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}

.curtain-grip {
  position: absolute;
  inset: -2% 0 0;
  clip-path: polygon(
    0 0,
    100% 0,
    100% 7%,
    var(--panel-width) 7%,
    var(--panel-width) 34%,
    calc(var(--panel-width) * (1 - 0.16 * var(--gather))) 100%,
    0 100%
  );
  pointer-events: auto;
  touch-action: none;
  cursor: grab;
}

.curtain-grip[aria-disabled='true'] {
  pointer-events: none;
}

.curtain-grip:focus-visible {
  outline: 2px solid rgb(var(--v-theme-primary));
  outline-offset: -2px;
}

.curtain--dragging .curtain-grip {
  cursor: grabbing;
}

.curtain--dark::before {
  filter: brightness(calc(var(--night-brightness) * 1.3)) saturate(0.65);
}
</style>
