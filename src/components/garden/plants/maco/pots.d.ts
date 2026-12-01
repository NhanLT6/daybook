// Types for pots.js. Each plant has its own pot style; the plant's own `pot` field in the engine
// only says how wide and which shape (kept for the engine's layout).

export type PotShape = 'tapered' | 'cylinder' | 'bowl' | 'low' | 'tuck' | 'rect' | 'oval' | 'ovalFeet' | 'drum' | 'tray' | 'cube' | 'turnedSquare' | 'vase' | 'pearlVase';

/** The pot fields a plant definition carries in the engine. */
export type PotDef = {
  shape: PotShape;
  /** Width of the pot mouth. */
  w: number;
  readonly [field: string]: unknown;
};

export type PotStyle = {
  shape: PotShape;
  w: number;
  /** Height of a low pot relative to its regular profile. */
  heightScale?: number;
  /** Pattern drawn on the body. */
  style: 'plain' | 'pebble' | 'speckle' | 'concrete' | 'dip' | 'zigzag' | 'terracotta' | 'drip' | 'stripe' | 'dots' | 'weave' | 'wave' | 'crackle' | 'cement' | 'brokenGlaze' | 'fluted';
  seed?: number;
  crackle?: [number, number];
  saucer?: boolean;
  woodStand?: boolean;
  /** [start, height] of each stripe, as fractions of the body height. */
  bands?: [number, number][];
  colors: { body: string; shade: string; rim?: string; top?: string; lip?: string; pebbles?: string[]; pattern?: string; patternShade?: string; inner?: string; soil?: string; saucer?: string; panel?: string; panelShade?: string };
};

/** One pot style per plant id. */
export const POT_STYLES: Readonly<Record<string, PotStyle>>;

/** What the pots need to know about a plant. */
export type PottedPlant = {
  id: string;
  /** Draw the pot behind the plant (for plants that spill over the rim, like echeveria). */
  potBehind?: boolean;
};

type CatalogPot = { id: string; name: string; pot: PotStyle };
export type ShopPot = CatalogPot & { price: number };
export const POT_CATALOG: readonly ShopPot[];
export const POT_PREVIEW_BOX: { top: number; width: number; height: number };

export function basicPotId(plantId: string): string;
export const POT_ALIASES: ReadonlyMap<string, string>;
export function canonicalPotId(potId: string): string;
export function potVariantFor(potId: string): PotStyle | undefined;

type Bounds = { x: number; y: number; w: number; h: number };
/** A point in the 160x200 frame (where a finger touched) -> the plant's own drawing coordinates. */
export function framePointToPlant(plantId: string, potId: string | null, x: number, y: number): { x: number; y: number };

export function boundsWithPot(plantId: string, potId: string | null, originalBounds: Bounds): Bounds;

/** The standalone version as shown in the pot catalog. */
export function potPreviewSvg(potId: string, uid: string, plantId?: string): string;

/** Puts a rendered plant body in its pot and wraps both in the 160x200 SVG frame. */
export function plantInPot(def: PottedPlant, body: string, uid: string, potId?: string | null): string;

export type PlantLayers = {
  back: string;
  plant: string;
  front: string;
  order: ('back' | 'plant' | 'front')[];
  /** Where the plant meets the soil, in the 160x200 frame. */
  base: { x: number; y: number };
  /** The visible soil ellipse, in the 160x200 frame, turned `rot` degrees for a tilted mouth. */
  soil: { cx: number; cy: number; rx: number; ry: number; rot?: number };
};

/** The plant in its pot as separate layers, so the plant can move while the pot stays still. */
export function plantLayers(def: PottedPlant, body: string, uid: string, potId?: string | null): PlantLayers;

/** A complete pot version, or the original plant pot for legacy habits. */
export function potFor(plantId: string, potId?: string | null): PotStyle;
