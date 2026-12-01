import { computed } from 'vue';

import { newSeed, SLOT_COUNT } from '@/components/garden/gardenScene';
import { gardenDay, waterPlant } from '@/components/garden/growth';
import { isMacoPlant } from '@/components/garden/plants/maco/catalog';

import type { GardenPlant, SpeciesKey } from '@/components/garden/gardenScene';

import { useStorage } from '@vueuse/core';

import { storageKeys } from '@/common/storageKeys';

// Each new log item gives one drop. The can holds at most 5, and at most 5 come in per day, so logging extra
// entries never buys extra drops. A day that starts before any log
// gets one free drop (part of the day's 5), so a morning visit can water before the evening's logging.
export const DROP_CAP = 5;
const DAILY_DROPS = 5;

interface GardenState {
  plants: (GardenPlant | null)[];
  drops: number;
  earnedToday: number;
  earnedDay: string; // the day earnedToday counts for
}

// One shared store for the garden page and the places that earn drops
const state = useStorage<GardenState>(
  storageKeys.garden,
  { plants: Array(SLOT_COUNT).fill(null), drops: 0, earnedToday: 0, earnedDay: '' },
  localStorage,
  { mergeDefaults: true },
);

// Gardens saved before the hanging stand have 9 slots: give them the new empty ones
while (state.value.plants.length < SLOT_COUNT) state.value.plants.push(null);

export function useGarden() {
  const plants = computed(() => state.value.plants);
  const drops = computed(() => state.value.drops);

  // Starts the day's count on the first drop of a new day. Returns whether a new day began
  const startDay = () => {
    const today = gardenDay();
    if (state.value.earnedDay === today) return false;
    state.value.earnedDay = today;
    state.value.earnedToday = 0;
    return true;
  };

  // New logs (form, bulk form or chat) earn drops; a CSV import does not
  const earnDrops = (count: number) => {
    startDay();
    const earned = Math.max(0, Math.min(count, DAILY_DROPS - state.value.earnedToday, DROP_CAP - state.value.drops));
    state.value.drops += earned;
    state.value.earnedToday += earned;
  };

  // The garden opening on a day nothing has been logged yet gives that day's free drop
  const claimDailyDrop = () => {
    if (startDay()) earnDrops(1);
  };

  // A new plant starts as a seedling (stage 1): stage 0 is bare soil, which made planting look like nothing happened
  const plant = (index: number, species: SpeciesKey) => {
    const planted: GardenPlant = { species, stage: 1, seed: newSeed() };
    if (isMacoPlant(species)) planted.care = { growthDays: 0, wateredOn: gardenDay(), wilt: 0 };
    state.value.plants[index] = planted;
  };

  const clear = (index: number) => {
    state.value.plants[index] = null;
  };

  const water = (index: number) => {
    const result = waterPlant(state.value.plants[index], state.value.drops, gardenDay());
    if (result.status === 'watered') {
      state.value.plants[index] = result.next;
      state.value.drops -= 1;
    }
    return result;
  };

  return { plants, drops, earnDrops, claimDailyDrop, plant, clear, water };
}
