import type { PlantKey } from '..';
import type { PlantAppearance } from '../../growth';
import type { PlantLayers } from './pots';

import { engineGrowthFor } from '../../growth';
import { isMacoPlant, MACO_PLANTS } from './catalog';

// Maco's illustrated finishes, paired with each species and shared by the picker and scene.
const plantPots: Readonly<Record<PlantKey, string>> = {
  mimosa: 'studio-mimosa',
  luoiho: 'studio-snake',
  pilea: 'studio-pilea',
  xuongrong: 'studio-ball',
  column: 'studio-column',
  hacam: 'studio-strelitzia',
  eucalyptus: 'studio-eucalyptus',
  aloe: 'studio-aloe',
  senda: 'studio-echeveria',
  rose: 'starter-plant-rose',
  jasmine: 'studio-jasmine',
  lotus: 'studio-lotus',
  oxalis: 'studio-oxalis',
  suthai: 'studio-adenium',
  'sugar-candy': 'studio-sugar-candy',
  'string-of-pearls': 'studio-string-of-pearls',
  stephania: 'studio-stephania',
  triangularis: 'studio-triangularis',
  christia: 'studio-christia',
  mai: 'studio-mai',
  peach: 'studio-peach',
  'indian-oak': 'studio-indian-oak',
  pine: 'studio-pine',
  jewel: 'studio-jewel',
  napam: 'charcoal',
  'venus-flytrap': 'studio-jewel',
  nasturtium: 'wood-stand-terracotta',
  trauba: 'celadon',
  cachua: 'starter-clay',
  duongxi: 'studio-jasmine',
  cuc: 'sand',
  senvienlua: 'studio-sugar-candy',
  lanhodiep: 'studio-strelitzia',
  hongmon: 'blush',
  monstera: 'starter-stone',
  hoagiay: 'studio-indian-oak',
  dayenthao: 'studio-echeveria',
  moison: 'studio-oxalis',
  bocongan: 'sunset',
  tocien: 'porcelain',
};

const hangingPots: Partial<Record<PlantKey, string>> = {
  'string-of-pearls': 'studio-oxalis',
  nasturtium: 'studio-aloe',
};

type PotArt = {
  back: HTMLImageElement;
  front: HTMLImageElement;
  soil: PlantLayers['soil'];
  footY: number;
  width: number;
};

export type GardenArt = PotArt & { plant?: HTMLImageElement; potBehindPlant: boolean };

async function decodeSvg(document: Document, svg: string) {
  const image = document.createElement('img');
  const sizedSvg = svg.replace('<svg ', '<svg width="320" height="400" ');
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sizedSvg)}`;
  await image.decode();
  return image;
}

// Measure the pot including feet and saucers, once per finish.
function potBounds(document: Document, front: HTMLImageElement) {
  const bitmap = document.createElement('canvas');
  bitmap.width = 160;
  bitmap.height = 200;
  const context = bitmap.getContext('2d')!;
  context.drawImage(front, 0, 0, 160, 200);
  const pixels = context.getImageData(0, 0, 160, 200).data;
  let left = 160;
  let right = 0;
  let footY = 0;
  for (let i = 3; i < pixels.length; i += 4) {
    if (pixels[i] < 128) continue;
    const pixel = (i - 3) / 4;
    const x = pixel % 160;
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    footY = Math.floor(pixel / 160) + 1;
  }
  return { width: right - left, footY };
}

const potCache = new Map<string, Promise<PotArt>>();
function loadPot(document: Document, potId: string): Promise<PotArt> {
  const cached = potCache.get(potId);
  if (cached) return cached;
  const request = import('./pots.js').then(async ({ plantLayers }) => {
    const layers = plantLayers({ id: 'pilea' }, '', 'pot', potId);
    const [back, front] = await Promise.all([decodeSvg(document, layers.back), decodeSvg(document, layers.front)]);
    return { back, front, soil: layers.soil, ...potBounds(document, front) };
  });
  potCache.set(potId, request);
  void request.catch(() => potCache.delete(potId));
  return request;
}

export async function loadGardenArt(
  document: Document,
  species: PlantKey,
  { stage, growthDays, wilt }: PlantAppearance,
  seed: number,
  hanging: boolean,
): Promise<GardenArt> {
  const potId = (hanging && hangingPots[species]) || plantPots[species];
  const potRequest = loadPot(document, potId);
  if (species === 'hoagiay') {
    const [pot, { bougainvilleaBody }] = await Promise.all([potRequest, import('./bougainvilleaArt')]);
    const body = bougainvilleaBody(stage, seed);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200"><g transform="translate(${pot.soil.cx} ${pot.soil.cy + 0.75})">${body}</g></svg>`;
    return { ...pot, plant: await decodeSvg(document, svg), potBehindPlant: false };
  }
  if (!isMacoPlant(species)) return { ...(await potRequest), potBehindPlant: false };

  const [pot, { PLANT_DEFS, renderPlantLayers }] = await Promise.all([potRequest, import('./engine.js')]);
  const growth = engineGrowthFor(species, growthDays);
  const layers = renderPlantLayers(PLANT_DEFS[MACO_PLANTS[species].engineId], { growth, wilt, pot: potId, uid: 'pot' });
  const [plant, front] = await Promise.all([decodeSvg(document, layers.plant), decodeSvg(document, layers.front)]);
  return { ...pot, plant, front, potBehindPlant: layers.order[1] === 'front' };
}
