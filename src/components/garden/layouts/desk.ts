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

export const DESK_SLOT_COUNT = SPOTS.length;

export interface DeskPosition {
  x: number;
  y: number;
}

export function deskPosition(index: number, positions: Record<number, DeskPosition>): DeskPosition {
  const [x, y] = SPOTS[index];
  const saved = positions[index];
  return saved && Number.isFinite(saved.x) && Number.isFinite(saved.y) ? saved : { x, y };
}

// Coordinates are fractions of the illustration. Shelf lanes follow the plank tops
// and stop short of the books and ornaments. Desk obstacles describe their footprints.
export const SHELVES = [
  {
    y: 0.285,
    spans: [[0.687, 0.96]],
  },
  {
    y: 0.456,
    spans: [[0.607, 0.928]],
  },
];
const DESK_OBSTACLES = [
  [0.288, 0.325, 0.755, 0.81], // pen holder
  [0.339, 0.379, 0.748, 0.81], // left speaker
  [0.444, 0.528, 0.769, 0.81], // monitor stand
  [0.581, 0.74, 0.753, 0.817], // right speaker and laptop
  [0.31, 0.663, 0.817, 0.909], // desk mat
  [0.659, 0.75, 0.822, 0.882], // tray
];

export interface DeskSize {
  halfWidth: number;
  halfDepth: number;
}

export type DeskFootprint = DeskPosition & DeskSize;

const POT_SIZE: DeskSize = { halfWidth: 0.0225, halfDepth: 0.024 };

function snapToSurface(point: DeskPosition, size: DeskSize, shelfAllowed: boolean): DeskPosition | null {
  const { x, y } = point;
  const shelf = shelfAllowed && SHELVES.find((shelf) => Math.abs(shelf.y - y) < 0.055);
  if (shelf) {
    const span = shelf.spans.find(([left, right]) => x >= left - 0.025 && x <= right + 0.025);
    if (!span) return null;
    const inset = Math.max(0, size.halfWidth - 0.012);
    return { x: Math.max(span[0] + inset, Math.min(span[1] - inset, x)), y: shelf.y };
  }
  const margin = Math.max(0.035, size.halfWidth + 0.01);
  if (x < margin || x > 1 - margin || y < 0.778 || y > 0.916) return null;
  const { halfWidth, halfDepth } = size;
  if (
    DESK_OBSTACLES.some(
      ([left, right, back, front]) =>
        x > left - halfWidth && x < right + halfWidth && y > back - halfDepth && y < front + halfDepth,
    )
  )
    return null;
  return point;
}

function overlaps(point: DeskPosition, size: DeskSize, object: DeskPosition & Partial<DeskSize>) {
  return (
    Math.abs(point.x - object.x) < size.halfWidth + (object.halfWidth ?? POT_SIZE.halfWidth) &&
    Math.abs(point.y - object.y) < size.halfDepth + (object.halfDepth ?? POT_SIZE.halfDepth)
  );
}

export function deskPlacement(
  point: DeskPosition,
  occupied: (DeskPosition & Partial<DeskSize>)[],
  size = POT_SIZE,
  shelfAllowed = true,
): DeskPosition | null {
  const destination = snapToSurface(point, size, shelfAllowed);
  return destination && !occupied.some((object) => overlaps(destination, size, object)) ? destination : null;
}

export function deskDrop(
  point: DeskPosition,
  index: number,
  positions: Record<number, DeskPosition>,
  occupied: number[],
  decor: DeskFootprint[],
  allowSwap = true,
): Record<number, DeskPosition> | null {
  const origin = deskPosition(index, positions);
  const others = occupied
    .filter((other) => other !== index)
    .map((other) => ({ index: other, ...deskPosition(other, positions) }));
  const target = allowSwap && others.find(({ x, y }) => Math.abs(x - point.x) < 0.021 && Math.abs(y - point.y) < 0.027);
  if (target && !decor.some((object) => overlaps(target, POT_SIZE, object) || overlaps(origin, POT_SIZE, object)))
    return { ...positions, [index]: { x: target.x, y: target.y }, [target.index]: origin };

  const destination = deskPlacement(point, [...others, ...decor]);
  return destination ? { ...positions, [index]: destination } : null;
}

export const deskLayout: GardenLayout = {
  slots: (width, height) => deskSlots(width, height, {}),
  // No resting place for the can on the desk: it only appears while it pours, sized with the scene
  canScale: 1.3,
  toolScale: (_width, height) => height / 630,
};

export function deskSlots(width: number, height: number, positions: Record<number, DeskPosition>) {
  const pot = POTS.terracotta;
  return SPOTS.map((_, index) => {
    const { x, y: foot } = deskPosition(index, positions);
    const original = SPOTS.find(([spotX, spotY]) => spotX === x && spotY === foot);
    const size = original?.[2] ?? (foot < 0.35 ? 1.11 : foot < 0.55 ? 0.81 : 1.12 + (foot - 0.778) * 2);
    const scale = (size * height) / 630;
    return {
      index,
      x: x * width,
      soilY: foot * height - pot.height * scale,
      scale,
      pot,
      hangRoom: foot < 0.55 || foot >= 0.895 ? 62 : pot.height,
    };
  }).sort((a, b) => a.soilY + pot.height * a.scale - (b.soilY + pot.height * b.scale));
}
