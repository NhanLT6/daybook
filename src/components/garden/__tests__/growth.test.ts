import type { GardenPlant } from '../growth';

import { describe, expect, it } from 'vitest';

import { engineGrowthFor, finalGrowthDays, MATURE_DAYS, plantAppearance, waterPlant } from '../growth';
import { MACO_PLANTS } from '../plants/maco/catalog';
import { milestones, PLANT_DEFS, startOf } from '../plants/maco/engine.js';

describe('Maco plants in Daybook', () => {
  it('uses Maco milestones for foliage and final growth for every species', () => {
    for (const species of Object.keys(MACO_PLANTS) as (keyof typeof MACO_PLANTS)[]) {
      const definition = PLANT_DEFS[MACO_PLANTS[species].engineId];
      const { full, extra } = milestones(definition);
      expect(engineGrowthFor(species, 0)).toBeCloseTo(startOf(definition));
      expect(engineGrowthFor(species, MATURE_DAYS)).toBeCloseTo(full);
      expect(engineGrowthFor(species, finalGrowthDays(species))).toBeCloseTo(extra);
    }
  });

  it('preserves existing plants and does not backdate wilting', () => {
    const plant: GardenPlant = { species: 'napam', stage: 4, seed: 17 };
    expect(plantAppearance(plant, '2026-12-01')).toEqual({ stage: 4, growthDays: finalGrowthDays('napam'), wilt: 0 });
    expect(waterPlant(plant, '2026-12-01')).toMatchObject({ status: 'watered', next: plant });
    expect(plantAppearance({ ...plant, stage: 2 }, '2026-12-01')).toMatchObject({ growthDays: 10, wilt: 0 });
  });

  it('allows repeat watering on the same day and recovers from wilting', () => {
    const plant: GardenPlant = {
      species: 'luoiho',
      stage: 1,
      seed: 31,
      care: { growthDays: 7, wateredOn: '2026-11-29', wilt: 0 },
    };
    const first = waterPlant(plant, '2026-11-29');
    expect(first).toMatchObject({ status: 'watered', next: { care: { growthDays: 8 } } });
    if (first.status === 'watered') {
      expect(waterPlant(first.next, '2026-11-29')).toMatchObject({
        status: 'watered',
        next: { care: { growthDays: 9, wateredOn: '2026-11-29' } },
      });
    }
    expect(plantAppearance(plant, '2026-12-01').wilt).toBe(0);
    expect(plantAppearance(plant, '2026-12-05').wilt).toBeCloseTo(0.8);
    const result = waterPlant(plant, '2026-12-05');
    expect(result.status).toBe('watered');
    if (result.status !== 'watered') return;
    expect(result.next.care?.growthDays).toBe(8);
    expect(result.next.care?.wilt).toBeCloseTo(0.2);
  });

  it.each(['bocongan', 'hoagiay'] as const)('keeps the four stages and saved seed for %s', (species) => {
    const plant: GardenPlant = { species, stage: 3, seed: 17 };
    expect(waterPlant(plant, '2026-12-01')).toMatchObject({
      status: 'watered',
      next: { species, stage: 4, seed: 17 },
    });
  });
});
