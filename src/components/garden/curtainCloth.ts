import type { CurtainSway } from './curtainSway';

import { SWAY_COLUMNS } from './curtainSway';
import { seeded } from './plants/wood';

// Size of the cloth bitmap. The canvas is stretched over the panel, so this is a density, not a layout size.
export const CLOTH_WIDTH = 320;
export const CLOTH_HEIGHT = 350;

const tau = 2 * Math.PI;
// Spread over the whole window the cloth shows about 8 folds; bunched up it piles into fewer, fatter ones.
const OPEN_FOLDS = 8.5;
const BUNCHED_FOLDS = 5.2;
// Light comes from the window side, slightly from the left and above, in the cloth's cross-section.
const LIGHT_X = -0.55;
const LIGHT_Y = 0.8;

const rand = seeded(0.41);
// Every fold gets its own depth, and the spacing wanders. Fixed seed: the curtain looks the same on every visit.
const foldDepth = Array.from({ length: 16 }, () => 0.55 + 0.45 * rand());
const wander = [1.3, 2.9, 5.3].map((frequency, index) => ({
  frequency,
  offset: rand(),
  size: [0.2, 0.11, 0.055][index],
}));

function smoothstep(start: number, end: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

interface Fold {
  height: number; // -1 (valley) .. 1 (crest), the cloth's depth profile
  slope: number; // how steeply the cloth runs here, already scaled by the fold's depth
}

const fold: Fold = { height: 0, slope: 0 };

// Cloth depth across the width. The pleat spacing wanders and every fold has its own depth, as on real curtains. Writes into `fold` to avoid allocating per pixel.
function sampleFold(u: number, v: number, gather: number) {
  const folds = mix(OPEN_FOLDS, BUNCHED_FOLDS, gather);
  let warped = u * folds;
  let warpedRate = folds;
  for (let i = 0; i < wander.length; i++) {
    const { frequency, offset, size } = wander[i];
    const angle = tau * (frequency * u + offset);
    warped += size * Math.sin(angle);
    warpedRate += size * tau * frequency * Math.cos(angle);
  }
  // Fold lines hang straight down (gravity): where a fold sits depends on the width, not on the height. Only a
  // very slight fan-out toward the hem, and a lean when the cloth is bunched, so nothing curls like a spring.
  const fan = Math.sin(Math.PI * v);
  const bendAngle = tau * u * 1.45 + 1;
  const cycles = warped + 0.03 * fan * Math.sin(bendAngle) + gather * v * (0.1 - 0.16 * u);
  const rate = warpedRate + 0.03 * fan * tau * 1.45 * Math.cos(bendAngle) - 0.16 * gather * v;

  const index = Math.floor(cycles);
  const along = cycles - index;
  const depth =
    mix(foldDepth[((index % 16) + 16) % 16], foldDepth[(((index + 1) % 16) + 16) % 16], smoothstep(0, 1, along)) *
    (0.72 + 0.28 * smoothstep(0, 0.3, v)) *
    (1 - 0.3 * smoothstep(0.92, 0.99, v));

  // A fold is not a plain sine: a broad rounded crest, a tighter valley.
  const angle = tau * cycles;
  const profile = Math.cos(angle) + 0.1 * Math.cos(2 * angle + 0.7);
  const profileRate = -tau * (Math.sin(angle) + 0.2 * Math.sin(2 * angle + 0.7));
  fold.height = (profile / 1.1) * depth;
  fold.slope = 0.13 * depth * profileRate * (rate / folds);
}

// The folds are smooth, so their lighting is worked out on a coarse grid and interpolated per pixel.
const GRID_X = 3;
const GRID_Y = 5;
const gridColumns = Math.ceil(CLOTH_WIDTH / GRID_X) + 2;
const gridRows = Math.ceil(CLOTH_HEIGHT / GRID_Y) + 2;
const gridLight = new Float32Array(gridColumns * gridRows);
const gridOpacity = new Float32Array(gridColumns * gridRows);
const gridCrest = new Float32Array(gridColumns * gridRows);

// Left and right edge of the cloth at height v (as a share of the width). The fabric keeps its full width at
// the rail; lower down it bows, then draws together asymmetrically as there is less room between the folds.
const edges = { left: 0, right: 0 };
function sampleEdges(v: number, gather: number) {
  const roundHem = smoothstep(0.94, 0.99, v);
  edges.left = 0.016 + 0.005 * gather * Math.sin(v * tau - 0.5) + 0.019 * roundHem;
  edges.right =
    0.993 -
    0.005 * Math.sin(Math.PI * v) -
    gather * (0.16 * smoothstep(0.19, 0.82, v) - 0.045 * smoothstep(0.67, 0.96, v)) -
    (0.009 + 0.014 * gather) * roundHem;
}

// Paints the cloth into `image` (RGBA). `draw` is 0 (gathered at the left) .. 100 (covering the window).
export function paintCloth(image: ImageData, draw: number, dark: boolean) {
  const { width, height, data } = image;
  const gather = 1 - draw / 100;
  // At night the sheer is matte: a dim highlight and a compressed light range, so the crests do not read as
  // narrow glossy streaks against the dark window.
  const shade = dark ? [98, 92, 86] : [186, 165, 138];
  const highlight = dark ? [150, 141, 127] : [255, 249, 233];
  const lightScale = dark ? 0.55 : 1;
  const lightFloor = dark ? 0.25 : 0;
  const foldOpacity = dark ? 0.7 : 1;

  for (let row = 0; row < gridRows; row++) {
    const v = (row * GRID_Y + 0.5) / height;
    sampleEdges(v, gather);
    const span = edges.right - edges.left;
    for (let column = 0; column < gridColumns; column++) {
      const u = ((column * GRID_X + 0.5) / width - edges.left) / span;
      sampleFold(Math.max(0, Math.min(1, u)), v, gather);
      const { height: crest, slope } = fold;

      // A steep fold is seen edge-on through several layers, so it is thicker and more opaque than flat cloth.
      const thickness = Math.sqrt(1 + slope * slope);
      const facing = (-slope * LIGHT_X + LIGHT_Y) / thickness;
      const hollow = smoothstep(0.1, -0.85, crest);
      const at = row * gridColumns + column;
      gridLight[at] = Math.max(0, Math.min(1, 0.2 + 0.78 * facing)) * (1 - 0.16 * hollow);
      gridOpacity[at] = 0.55 * (1 - Math.exp(-2.2 * (thickness - 1)));
      gridCrest[at] = crest;
    }
  }

  for (let y = 0; y < height; y++) {
    const v = (y + 0.5) / height;
    sampleEdges(v, gather);
    const { left, right } = edges;
    const span = right - left;
    const header = 1 - smoothstep(0.01, 0.1, v);
    const rowOpacity = 0.3 + 0.17 * gather + 0.12 * header;
    const nearHem = v > 0.93;

    const fy = y / GRID_Y;
    const j = Math.floor(fy);
    const ty = fy - j;
    const upper = j * gridColumns;
    const lower = upper + gridColumns;

    // Only this stretch of the row holds cloth; the rest is transparent.
    const first = Math.max(0, Math.floor(left * width) - 2);
    const last = Math.min(width - 1, Math.ceil(right * width) + 2);
    let r = 0;
    let g = 0;
    let b = 0;
    const rowStart = (y * width + first) * 4;
    for (let x = first; x <= last; x++) {
      const fx = x / GRID_X;
      const i = Math.floor(fx);
      const tx = fx - i;
      const a = upper + i;
      const c = lower + i;
      const top = 1 - ty;
      const wa = (1 - tx) * top;
      const wb = tx * top;
      const wc = (1 - tx) * ty;
      const wd = tx * ty;
      const light =
        lightFloor +
        lightScale * (gridLight[a] * wa + gridLight[a + 1] * wb + gridLight[c] * wc + gridLight[c + 1] * wd);
      const folded = gridOpacity[a] * wa + gridOpacity[a + 1] * wb + gridOpacity[c] * wc + gridOpacity[c + 1] * wd;

      const uRaw = ((x + 0.5) / width - left) / span;
      let edge = Math.min(uRaw, 1 - uRaw) * span * width;
      let seam = 0;
      if (nearHem) {
        const crest = gridCrest[a] * wa + gridCrest[a + 1] * wb + gridCrest[c] * wc + gridCrest[c + 1] * wd;
        // The hem follows the folds instead of ending at a horizontal cutoff.
        const t = Math.abs(2 * uRaw - 1);
        const hem =
          0.979 +
          (0.004 + 0.004 * gather) * crest +
          (0.009 + 0.004 * gather) * Math.sin(tau * uRaw * 1.35 - 0.7) -
          0.013 * t * t * t * t * t;
        edge = Math.min(edge, (hem - v) * height);
        seam = smoothstep(hem - 0.009, hem - 0.002, v);
      }
      const coverage = Math.min(1, Math.max(0, (edge + 1.4) / 2.8));
      const opacity = rowOpacity + folded * foldOpacity + 0.05 * seam;

      r = shade[0] + (highlight[0] - shade[0]) * light;
      g = shade[1] + (highlight[1] - shade[1]) * light;
      b = shade[2] + (highlight[2] - shade[2]) * light;
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = 255 * Math.min(1, opacity) * coverage;
    }

    // Transparent pixels beside the cloth keep the edge colour, so the swing can blend across the edge
    // without a dark fringe.
    const firstRed = data[rowStart];
    const firstGreen = data[rowStart + 1];
    const firstBlue = data[rowStart + 2];
    for (let x = 0; x < first; x++) {
      const index = (y * width + x) * 4;
      data[index] = firstRed;
      data[index + 1] = firstGreen;
      data[index + 2] = firstBlue;
      data[index + 3] = 0;
    }
    for (let x = last + 1; x < width; x++) {
      const index = (y * width + x) * 4;
      data[index] = r;
      data[index + 1] = g;
      data[index + 2] = b;
      data[index + 3] = 0;
    }
  }
}

const rowShift = new Float32Array(SWAY_COLUMNS);
// Which two strips each pixel column sits between, and how far along: the same for every row.
const stripFirst = new Uint8Array(CLOTH_WIDTH);
const stripT = new Float32Array(CLOTH_WIDTH);
for (let x = 0; x < CLOTH_WIDTH; x++) {
  const strip = Math.max(0, Math.min(SWAY_COLUMNS - 1, ((x + 0.5) * SWAY_COLUMNS) / CLOTH_WIDTH - 0.5));
  stripFirst[x] = Math.min(SWAY_COLUMNS - 2, Math.floor(strip));
  stripT[x] = strip - stripFirst[x];
}

// Copies `source` into `target`, each pixel pulled sideways by the swing: every strip of cloth moves on its own,
// pinned at the rail, so the hem trails behind and the folds do not swing in lockstep.
export function warpCloth(source: ImageData, target: ImageData, sway: CurtainSway) {
  const { width, height, data: from } = source;
  const to = target.data;
  const limit = width - 1.001;

  for (let y = 0; y < height; y++) {
    sway.sampleRow((y + 0.5) / height, rowShift);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const strip = stripFirst[x];
      const shift = rowShift[strip] + (rowShift[strip + 1] - rowShift[strip]) * stripT[x];

      let at = x - shift;
      at = at < 0 ? 0 : at > limit ? limit : at;
      const base = at | 0;
      const t = at - base;
      const a = (row + base) * 4;
      const out = (row + x) * 4;
      to[out] = from[a] + (from[a + 4] - from[a]) * t;
      to[out + 1] = from[a + 1] + (from[a + 5] - from[a + 1]) * t;
      to[out + 2] = from[a + 2] + (from[a + 6] - from[a + 2]) * t;
      to[out + 3] = from[a + 3] + (from[a + 7] - from[a + 3]) * t;
    }
  }
}
