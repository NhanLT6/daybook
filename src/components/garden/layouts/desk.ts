import type { GardenLayout } from './kit';

import { POTS } from '../pots';

// The fixed positions match the top surfaces in desk-corner.webp, from back to front.
// Values are horizontal position, height of the pot's foot, and scale at a 630px scene height.
const SPOTS = [
  [0.714, 0.285, 1.11],
  [0.924, 0.285, 1.22],
  [0.784, 0.455, 0.81],
  [0.9, 0.456, 0.76],
  [0.101, 0.812, 1.61],
  [0.227, 0.817, 1.31],
  [0.788, 0.821, 1.37],
  [0.157, 0.905, 1.16],
  [0.94, 0.902, 1.31],
];

export const deskLayout: GardenLayout = {
  slots(width, height) {
    const pot = POTS.terracotta;
    return SPOTS.map(([x, foot, size], index) => {
      const scale = (size * height) / 630;
      return {
        index,
        x: x * width,
        soilY: foot * height - pot.height * scale,
        scale,
        pot,
        hangRoom: index === 7 ? 62 : pot.height,
      };
    });
  },
};
