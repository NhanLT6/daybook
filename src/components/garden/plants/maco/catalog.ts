import type { EnginePlantId } from './engine';

// The keys of plants already in Daybook are kept for saved gardens.
export const MACO_PLANTS = {
  mimosa: { engineId: 'mimosa', name: 'Mimosa (sensitive plant)', flowering: true },
  luoiho: { engineId: 'snake', name: 'Snake plant' },
  pilea: { engineId: 'pilea', name: 'Pilea' },
  xuongrong: { engineId: 'ball', name: 'Prickly pear cactus', flowering: true },
  column: { engineId: 'column', name: 'Mexican cactus' },
  hacam: { engineId: 'strelitzia', name: 'Bird of paradise', flowering: true },
  eucalyptus: { engineId: 'eucalyptus', name: 'Silver dollar eucalyptus' },
  aloe: { engineId: 'aloe', name: 'Aloe vera' },
  senda: { engineId: 'echeveria', name: 'Echeveria', flowering: true },
  rose: { engineId: 'rose', name: 'Rose', flowering: true },
  jasmine: { engineId: 'jasmine', name: 'Jasmine', flowering: true },
  lotus: { engineId: 'lotus', name: 'Lotus', flowering: true },
  oxalis: { engineId: 'oxalis', name: 'Oxalis', flowering: true },
  suthai: { engineId: 'adenium', name: 'Desert rose', flowering: true },
  'sugar-candy': { engineId: 'sugar-candy', name: 'Sugar Candy' },
  'string-of-pearls': { engineId: 'string-of-pearls', name: 'String of Pearls', trails: true },
  stephania: { engineId: 'stephania', name: 'Stephania' },
  triangularis: { engineId: 'triangularis', name: 'Purple shamrock', flowering: true },
  christia: { engineId: 'christia', name: 'Swallowtail plant' },
  mai: { engineId: 'mai', name: 'Mai blossom', flowering: true },
  peach: { engineId: 'peach', name: 'Peach blossom', flowering: true },
  'indian-oak': { engineId: 'indian-oak', name: 'Indian oak', flowering: true },
  pine: { engineId: 'pine', name: 'Pine forest' },
  jewel: { engineId: 'jewel', name: 'Jewel orchid', flowering: true },
  napam: { engineId: 'pitcher', name: 'Pitcher plant' },
  'venus-flytrap': { engineId: 'venus-flytrap', name: 'Venus flytrap' },
  nasturtium: { engineId: 'nasturtium', name: 'Nasturtium', flowering: true, trails: true },
} as const satisfies Record<string, { engineId: EnginePlantId; name: string; flowering?: boolean; trails?: boolean }>;

export type MacoPlantKey = keyof typeof MACO_PLANTS;

export const isMacoPlant = (key: string): key is MacoPlantKey => Object.prototype.hasOwnProperty.call(MACO_PLANTS, key);
