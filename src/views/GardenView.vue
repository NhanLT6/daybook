<script setup lang="ts">
import { onBeforeUnmount } from 'vue';

import { useGarden } from '@/composables/useGarden';
import { useGardenFocus } from '@/composables/useGardenFocus';

import GardenPanel from '@/components/garden/GardenPanel.vue';

import { onKeyStroke } from '@vueuse/core';

import { useSettingsStore } from '@/stores/settings';

const settings = useSettingsStore();
const { drops } = useGarden();
const { gardenFocus } = useGardenFocus();
onKeyStroke('Escape', () => {
  gardenFocus.value = false;
});
onBeforeUnmount(() => {
  gardenFocus.value = false;
});
</script>

<template>
  <section
    v-if="settings.showGarden"
    class="garden-page"
    :class="{ 'garden-page--focus': gardenFocus }"
    aria-label="Garden"
  >
    <div class="garden-world">
      <GardenPanel />
      <div class="garden-controls">
        <div
          class="garden-drop-count"
          role="status"
          :aria-label="`${drops} ${drops === 1 ? 'drop' : 'drops'} of water ready`"
        >
          <VIcon icon="mdi-water" size="18" aria-hidden="true" />
          <span>{{ drops }}</span>
        </div>
        <VBtn
          class="garden-fullscreen"
          variant="flat"
          :icon="gardenFocus ? 'mdi-arrow-collapse' : 'mdi-arrow-expand'"
          :aria-label="gardenFocus ? 'Exit fullscreen' : 'Fullscreen'"
          :title="gardenFocus ? 'Exit fullscreen' : 'Fullscreen'"
          :aria-pressed="gardenFocus"
          @click="gardenFocus = !gardenFocus"
        />
      </div>
    </div>
  </section>
  <section v-else class="garden-disabled">
    <p class="text-medium-emphasis">Enable Garden in Settings.</p>
    <VBtn to="/setting" color="primary" variant="tonal">Go to Settings</VBtn>
  </section>
</template>

<style scoped>
.garden-page {
  flex: 1 0 auto;
  height: calc(100dvh - var(--v-layout-top, 0px));
  min-height: 0;
  padding: 8px;
}
.garden-world {
  position: relative;
  height: 100%;
  border-radius: 12px;
  overflow: hidden;
}
.garden-page--focus {
  height: 100dvh;
  padding: 0;
}
.garden-page--focus .garden-world,
.garden-page--focus :deep(.garden) {
  border-radius: 0;
}
.garden-controls {
  position: absolute;
  top: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}
.garden-drop-count {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 40px;
  padding: 0 12px;
  border-radius: 20px;
  color: rgb(var(--v-theme-on-surface));
  background: rgba(var(--v-theme-surface), 0.92);
  font-weight: 600;
}
.garden-drop-count .v-icon {
  color: rgb(var(--v-theme-primary));
}
.garden-fullscreen {
  pointer-events: auto;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: rgba(var(--v-theme-surface), 0.85);
  color: rgb(var(--v-theme-on-surface));
}
.garden-disabled {
  margin: auto;
  padding: 24px;
  text-align: center;
  display: grid;
  justify-items: center;
  gap: 16px;
}
</style>
