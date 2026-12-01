import type { Ctx } from '../kit';
import type { MacoPlantKey } from './catalog';

import { engineGrowthFor } from '../../growth';
import { MACO_PLANTS } from './catalog';

// Decode once per appearance and let the existing scene animate the resulting bitmap.
export async function loadMacoPlant(
  document: Document,
  species: MacoPlantKey,
  growthDays: number,
  wilt: number,
): Promise<HTMLImageElement> {
  const { PLANT_DEFS, renderPlantBody } = await import('./engine.js');
  const growth = engineGrowthFor(species, growthDays);
  const body = renderPlantBody(PLANT_DEFS[MACO_PLANTS[species].engineId], { growth, wilt });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" viewBox="-20 0 200 300">${body}</svg>`;
  const image = document.createElement('img');
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  return image;
}

export function drawMacoPlant(context: Ctx, image: HTMLImageElement) {
  // Keep the widest Maco plants within a shelf slot and align their roots to the soil.
  const scale = 0.65;
  context.drawImage(image, -100 * scale, -150 * scale, 200 * scale, 300 * scale);
}
