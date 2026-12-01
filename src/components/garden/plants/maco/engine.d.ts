// Types for engine.js. The engine is plain data plus a renderer; each plant kind reads its own
// fields from the definition, so the definition type stays loose apart from what the app uses.
import type { PlantLayers, PotDef } from './pots';

/** Plant ids in the engine. Only these are drawn in the app. */
export type EnginePlantId =
  | 'mimosa'
  | 'snake'
  | 'pilea'
  | 'ball'
  | 'column'
  | 'strelitzia'
  | 'eucalyptus'
  | 'aloe'
  | 'echeveria'
  | 'rose'
  | 'jasmine'
  | 'lotus'
  | 'oxalis'
  | 'adenium'
  | 'stephania'
  | 'triangularis'
  | 'christia'
  | 'mai'
  | 'peach'
  | 'indian-oak'
  | 'pine'
  | 'jewel'
  | 'pitcher'
  | 'sugar-candy'
  | 'string-of-pearls'
  | 'nasturtium'
  | 'venus-flytrap';

export type PlantDef = {
  id: EnginePlantId;
  /** Working name from the design board, not UI copy (see src/domain/plants.ts). */
  name: string;
  kind: string;
  pot: PotDef;
  potBehind?: boolean;
  readonly [field: string]: unknown;
};

export type PlantState = {
  /** Engine days of growth. Below startOf(def) the engine shows the starting seedling. */
  growth?: number;
  /** 0 (healthy) .. 1 (fully wilted). */
  wilt?: number;
  /** 0 (open) .. 1 (folded) for Mimosa leaflets. The plant stays hydrated. */
  leafClosure?: number;
  /** Mimosa leaves folded by a touch, in the plant's own drawing coordinates (see framePointToPlant). */
  touches?: readonly LeafTouch[];
  /** Unique prefix for clip path ids, so several plants can share one screen. */
  uid?: string;
  /** The id of a complete pot version. */
  pot?: string | null;
};

/** A touch on a Mimosa: leaves within `radius` (plus a soft edge) fold by `amount` (0..1). */
export type LeafTouch = { x: number; y: number; radius: number; amount: number };

export type Milestones = {
  /** Engine days until every leaf is out and full size. */
  full: number;
  /** Engine days until the last reward (flower, pup) is done. */
  extra: number;
};

export const PLANT_DEFS: Readonly<Record<EnginePlantId, PlantDef>>;

/** The SVG for one plant in its pot, in a 160x200 viewBox. */
export function renderPlant(def: PlantDef, state?: PlantState): string;

/** Raw SVG elements for the plant, with the soil centre at (80, 150). */
export function renderPlantBody(def: PlantDef, state?: PlantState): string;

export function milestones(def: PlantDef): Milestones;

/** Engine growth shown on day one (a small seedling instead of an empty pot). */
export function startOf(def: PlantDef): number;

/** The plant and its pot as separate layers, so the plant can move while the pot stays still. */
export function renderPlantLayers(def: PlantDef, state?: PlantState): PlantLayers;
