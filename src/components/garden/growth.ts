import type { PlantKey } from './plants';
import type { MacoPlantKey } from './plants/maco/catalog';

import { isMacoPlant, MACO_PLANTS } from './plants/maco/catalog';
import { PLANT_TIMING } from './plants/maco/timing';

export const MAX_STAGE = 4;
export const MATURE_DAYS = 21;
const WILT_PER_MISSED_DAY = 0.2;
const WILT_RECOVERY = 0.6;
const DAY_MS = 86_400_000;

export interface GardenPlant {
  species: PlantKey;
  stage: number;
  seed: number;
  care?: { growthDays: number; wateredOn: string; wilt: number };
}

export interface PlantAppearance {
  stage: number;
  growthDays: number;
  wilt: number;
}

export function gardenDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const plantTiming = (species: MacoPlantKey) => PLANT_TIMING[MACO_PLANTS[species].engineId];

// Same conversion as Maco: full leaves at 21 days, then each species' own rewards.
export function engineGrowthFor(species: MacoPlantKey, growthDays: number): number {
  const { start, full, extra } = plantTiming(species);
  return Math.min(extra, start + (Math.max(0, growthDays) * (full - start)) / MATURE_DAYS);
}

export function finalGrowthDays(species: MacoPlantKey): number {
  const { start, full, extra } = plantTiming(species);
  return Math.ceil((MATURE_DAYS * (extra - start)) / (full - start) - 1e-9);
}

export function plantAppearance(plant: GardenPlant, today: string): PlantAppearance {
  const { species, stage, care } = plant;
  if (!isMacoPlant(species)) return { stage, growthDays: 0, wilt: 0 };

  // Existing plants keep their progress. No missed days are inferred from older saves.
  const growthDays =
    care?.growthDays ?? (stage >= MAX_STAGE ? finalGrowthDays(species) : Math.floor((MATURE_DAYS * stage) / MAX_STAGE));
  if (!care || stage >= MAX_STAGE) return { stage, growthDays, wilt: 0 };

  const elapsedDays = (Date.parse(today) - Date.parse(care.wateredOn)) / DAY_MS;
  // Today and the first missed day are free, as in Maco's daily-habit rules.
  const wilt = Math.min(1, care.wilt + Math.max(0, elapsedDays - 2) * WILT_PER_MISSED_DAY);
  return { stage, growthDays, wilt };
}

export type WaterResult =
  | { status: 'empty' | 'no-water' | 'watered-today' | 'grown' }
  | { status: 'watered'; before: PlantAppearance; next: GardenPlant };

export function waterPlant(plant: GardenPlant | null | undefined, drops: number, today: string): WaterResult {
  if (!plant) return { status: 'empty' };
  if (plant.stage >= MAX_STAGE) return { status: 'grown' };
  if (plant.care && plant.care.growthDays > 0 && plant.care.wateredOn >= today) return { status: 'watered-today' };
  if (drops <= 0) return { status: 'no-water' };

  const before = plantAppearance(plant, today);
  if (!isMacoPlant(plant.species)) return { status: 'watered', before, next: { ...plant, stage: plant.stage + 1 } };

  const finalDay = finalGrowthDays(plant.species);
  const growthDays = Math.min(finalDay, before.growthDays + 1);
  const growingStage = Math.min(MAX_STAGE - 1, Math.ceil((growthDays * (MAX_STAGE - 1)) / MATURE_DAYS));
  const stage = growthDays >= finalDay ? MAX_STAGE : Math.max(growingStage, plant.stage);
  const care = { growthDays, wateredOn: today, wilt: Math.max(0, before.wilt - WILT_RECOVERY) };
  return { status: 'watered', before, next: { ...plant, stage, care } };
}
