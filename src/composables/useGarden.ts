import { computed } from 'vue';

import { newSeed, SLOT_COUNT } from '@/components/garden/gardenScene';
import { gardenDay, waterPlant } from '@/components/garden/growth';
import { isMacoPlant } from '@/components/garden/plants/maco/catalog';

import type { GardenPlant, SpeciesKey } from '@/components/garden/gardenScene';
import type { DeskPosition } from '@/components/garden/layouts/desk';
import type { DecorKey } from '@/components/garden/layouts/deskDecor';

import { useStorage } from '@vueuse/core';

import { storageKeys } from '@/common/storageKeys';

interface GardenState {
  plants: (GardenPlant | null)[];
  positions: Record<number, DeskPosition>;
  decor: Partial<Record<DecorKey, DeskPosition>>;
  curtain?: number;
}

// One shared store for the garden page, backed by local storage.
const state = useStorage<GardenState>(
  storageKeys.garden,
  { plants: Array(SLOT_COUNT).fill(null), positions: {}, decor: {} },
  localStorage,
  { mergeDefaults: true },
);

// Gardens saved before the hanging stand have 9 slots: give them the new empty ones
while (state.value.plants.length < SLOT_COUNT) state.value.plants.push(null);

export function useGarden() {
  const plants = computed(() => state.value.plants);
  const positions = computed(() => state.value.positions);
  const decor = computed(() => state.value.decor ?? {});
  const curtain = computed({
    get: () => {
      const value = state.value.curtain;
      return typeof value === 'number' && Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
    },
    set: (value: number) => (state.value.curtain = value),
  });
  const placeDecor = (key: DecorKey, position: DeskPosition) => {
    state.value.decor = { ...decor.value, [key]: position };
  };
  const placePots = (positions: Record<number, DeskPosition>) => {
    state.value.positions = positions;
  };

  const plant = (index: number, plant: GardenPlant, position?: DeskPosition) => {
    if (state.value.plants[index]) return false;
    const plants = state.value.plants.slice();
    plants[index] = plant;
    state.value = {
      ...state.value,
      plants,
      positions: position ? { ...state.value.positions, [index]: position } : state.value.positions,
    };
    return true;
  };

  const clear = (index: number) => {
    state.value.plants[index] = null;
  };

  const water = (index: number) => {
    const result = waterPlant(state.value.plants[index], gardenDay());
    if (result.status === 'watered') state.value.plants[index] = result.next;
    return result;
  };

  return { plants, positions, placePots, decor, placeDecor, curtain, plant, clear, water };
}

// Keep the same seed for the placement preview and the planted seedling.
export function createSeedling(species: SpeciesKey): GardenPlant {
  const seedling: GardenPlant = { species, stage: 1, seed: newSeed() };
  if (isMacoPlant(species)) seedling.care = { growthDays: 0, wateredOn: gardenDay(), wilt: 0 };
  return seedling;
}
