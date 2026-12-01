import type { EnginePlantId, Milestones } from './engine';

// Snapshot of startOf() and milestones() for PLANT_DEFS, checked against the renderer in growth.test.ts.
// Keeping it here lets the garden rules run without loading the SVG engine before a plant is drawn.
export const PLANT_TIMING: Readonly<Record<EnginePlantId, Milestones & { start: number }>> = {
  'venus-flytrap': { start: 0, full: 21, extra: 21 },
  'sugar-candy': { start: 1.9, full: 21, extra: 21 },
  'string-of-pearls': { start: 1.9, full: 21, extra: 21 },
  nasturtium: { start: 2, full: 21, extra: 21 },
  jewel: { start: 1.6, full: 10, extra: 15.5 },
  pitcher: { start: 2.2, full: 10, extra: 14.3 },
  pine: { start: 0, full: 10, extra: 16 },
  'indian-oak': { start: 0, full: 10, extra: 18 },
  mai: { start: 0, full: 10, extra: 11 },
  peach: { start: 0, full: 10, extra: 11 },
  christia: { start: 1.2, full: 21, extra: 27 },
  stephania: { start: 1.6, full: 17.84, extra: 22.64 },
  triangularis: { start: 1.4, full: 19.75, extra: 25.95 },
  adenium: { start: 2.2, full: 22.5, extra: 30.1 },
  oxalis: { start: 1.5, full: 20.8, extra: 28 },
  jasmine: { start: 3.5, full: 14.6999837901519, extra: 22.3499837901519 },
  lotus: { start: 0, full: 11, extra: 19 },
  echeveria: { start: 0, full: 15.1, extra: 27.1 },
  aloe: { start: 0, full: 15.8, extra: 25.8 },
  eucalyptus: { start: 2.5, full: 16.86, extra: 25.86 },
  rose: { start: 3.3, full: 14.934272628283473, extra: 23.534272628283475 },
  mimosa: { start: 3.5, full: 21, extra: 26.32 },
  snake: { start: 0, full: 18, extra: 24 },
  pilea: { start: 0, full: 16, extra: 23 },
  ball: { start: 0, full: 14, extra: 20 },
  column: { start: 0, full: 21, extra: 21 },
  strelitzia: { start: 0, full: 16, extra: 22 },
};
