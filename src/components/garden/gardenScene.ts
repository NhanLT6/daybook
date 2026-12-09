// Garden scene, ported from the Talksum garden mock: pots, plants and insects all painted with Canvas 2D.
// Game rules (drops, which plant grows) live in useGarden.ts and the scene only reads that state. Everything the
// scene paints comes from its own folder, one file each: plants, pots, creatures, tools (watering can, trowel)
// and layouts. A layout decides where the pots stand and paints the scenery behind them (the shelf is one), so
// another arrangement is a new file under ./layouts, not a change here.
import type { Actor, Ctx, GardenWorld, Goal, Spot, Spots } from './creatures/kit';
import type { GardenPlant, PlantAppearance } from './growth';
import type { DayPart } from './layouts/daylight';
import type { GardenLayout, LayoutSlot } from './layouts/kit';
import type { PlantKey } from './plants';
import type { GardenArt } from './plants/maco/paint';

import { CREATURES } from './creatures';
import { between, clamp, TAU } from './creatures/kit';
import { finalGrowthDays, gardenDay, MAX_STAGE, plantAppearance } from './growth';
import { DAYLIGHT, dayPartAt } from './layouts/daylight';
import { HANGING_SLOTS } from './layouts/kit';
import { isCanvasPlant, PLANTS } from './plants';
import { isMacoPlant } from './plants/maco/catalog';
import { loadGardenArt } from './plants/maco/paint';
import { paintPlant } from './plants/paint';
import { paintShovelShape } from './tools/shovel';
import { paintWateringCan } from './tools/wateringCan';

// Single visitors (bee, butterfly, ladybird, moth) on screen at once, unless the layout says otherwise
const MAX_VISITORS = 1;

export { newSeed } from './plants/paint';
export { MAX_STAGE, type GardenPlant } from './growth';

// Plant names and painters, one file per plant
export const SPECIES = PLANTS;
export type SpeciesKey = PlantKey;

// Plant slots kept in the garden state; a layout shows some or all of them
export const SLOT_COUNT = 11;

// ── Scene ───────────────────────────────────────────────────────────────────────

interface Layer {
  canvas: HTMLCanvasElement;
  context: Ctx;
}

export interface GardenSceneOptions {
  height: number;
  getHeight?: () => number;
  nightFilterId: string;
  getPlants: () => (GardenPlant | null)[];
  getPreviewIndex?: () => number | undefined;
  getHiddenPot?: () => number | undefined;
  onSlotsChanged?: (slots: readonly LayoutSlot[]) => void;
  // Where the pots stand and how the scene is lit
  layout: GardenLayout;
}

export interface GardenScene {
  resize: () => void;
  refreshSlots: () => void;
  setDark: (dark: boolean) => void;
  slotAt: (x: number, y: number, allowNearby?: boolean) => number;
  capturePot: (index: number, canvas: HTMLCanvasElement) => boolean;
  slotAnchor: (index: number) => { x: number; y: number };
  pulse: (index: number) => void;
  pour: (index: number, before: PlantAppearance) => void;
  isPouring: () => boolean;
  dig: (index: number, onDone: () => void) => void;
  destroy: () => void;
}

// Plant bitmaps span 130 plant pixels above the soil and the rest below it, room for hanging vines
// Room below the soil for long vines hanging from the stand
const PLANT_BITMAP_HEIGHT = 400;
const PLANT_ART_SCALE = 0.66;

type PlantVisual = { key: string; plantKey: string; bitmap: HTMLCanvasElement; art?: GardenArt };
type PaintedPlant = {
  bitmap: HTMLCanvasElement;
  x: number;
  y: number;
  angle: number;
  scale: number;
  direction: number;
};

export function createGardenScene(canvas: HTMLCanvasElement, options: GardenSceneOptions): GardenScene {
  const ctx = canvas.getContext('2d')!;
  const { layout } = options;
  let width = 0;
  let height = options.height;
  // Recomputed on resize: the layout's slots in paint order, and the same slots by plant index
  let slots: LayoutSlot[] = [];
  const slotByIndex = new Map<number, LayoutSlot>();
  const roomForPot = new Map<number, number>();
  let dark = false;
  let backdrop: HTMLCanvasElement | null = null;
  let foreground: Layer | null = null;
  let frameId = 0;
  const drops: { x: number; y: number; vy: number; delay: number; groundY: number }[] = [];
  const sparkles: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  const ripples: { x: number; y: number; life: number }[] = [];
  // Pours run on the clock, not frame count, so a slow frame rate never leaves the can stuck mid-pour
  const POUR_MS = 1400;
  const pours: { toX: number; toY: number; start: number }[] = [];
  const pulses = new Map<number, number>();
  const plantBitmaps = new Map<number, PlantVisual>();
  const paintedPlants = new Map<number, PaintedPlant>();
  // While a pour plays, the plant keeps its previous shape and wilt until the water lands.
  const shownOverride = new Map<number, PlantAppearance>();
  let today = gardenDay();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const state = {
    get plants() {
      return options.getPlants();
    },
  };

  // Each creature in its own file (./creatures); the scene only runs the ones that fit the theme
  const freshActors = () =>
    CREATURES.map((creature) => Array.from({ length: creature.count }, (_, slot) => creature.create(slot)));
  let actors: Actor[][] = freshActors();
  let lastCreatureTime = 0;

  const pixelRatio = () => window.devicePixelRatio || 1;
  const shownStage = (index: number) => shownOverride.get(index)?.stage ?? state.plants[index]?.stage ?? 0;

  function layer(): Layer {
    const ratio = pixelRatio();
    const surface = document.createElement('canvas');
    surface.width = width * ratio;
    surface.height = height * ratio;
    const context = surface.getContext('2d')!;
    context.scale(ratio, ratio);
    return { canvas: surface, context };
  }

  function resize() {
    const ratio = pixelRatio();
    height = options.getHeight?.() ?? options.height;
    tintMask = null;
    width = canvas.parentElement?.clientWidth ?? 0;
    if (!width) return;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    refreshSlots();
    plantBitmaps.clear();
    foreground = null;
    buildBackdrop();
  }

  function refreshSlots() {
    if (!width) return;
    slots = layout.slots(width, height);
    slotByIndex.clear();
    roomForPot.clear();
    const can = layout.canHome?.(width, height);
    for (const slot of slots) {
      slotByIndex.set(slot.index, slot);
      const surface = slotSurface(slot);
      let clearance = can && Math.abs(surface - can.y) < 12 ? Math.abs(can.x - slot.x) : Infinity;
      for (const neighbor of slots) {
        if (
          neighbor.index === slot.index ||
          (options.getPreviewIndex &&
            (!state.plants[neighbor.index] || neighbor.index === options.getPreviewIndex())) ||
          Math.abs(slotSurface(neighbor) - surface) > 1
        )
          continue;
        clearance = Math.min(clearance, Math.abs(neighbor.x - slot.x));
      }
      roomForPot.set(slot.index, Math.round(clearance * 0.88));
    }
    options.onSlotsChanged?.(slots);
    paintedPlants.clear();
  }

  // Only plant indices the layout places exist in this scene
  const slotOf = (index: number) => slotByIndex.get(index)!;
  const plantScaleOf = (index: number) => slotOf(index).plantScale ?? slotOf(index).scale;
  const slotSurface = (slot: LayoutSlot) => slot.soilY + slot.pot.height * slot.scale;
  const potScale = (slot: LayoutSlot, art: GardenArt) =>
    HANGING_SLOTS.includes(slot.index)
      ? (slot.pot.width * slot.pot.top * slot.scale) / (art.soil.rx * 2 + 6)
      : Math.min(plantScaleOf(slot.index) * PLANT_ART_SCALE, (roomForPot.get(slot.index) ?? Infinity) / art.width);

  // Keep illustrated feet on the shelf and hanging rims at their rope ends.
  function soilYOf(slot: LayoutSlot, art = plantBitmaps.get(slot.index)?.art) {
    if (!art || HANGING_SLOTS.includes(slot.index)) return slot.soilY;
    return slotSurface(slot) - (art.footY - art.soil.cy) * potScale(slot, art);
  }

  function paintPotLayer(c: Ctx, image: HTMLImageElement, slot: LayoutSlot, art: GardenArt) {
    const scale = potScale(slot, art);
    c.save();
    c.translate(slot.x, soilYOf(slot, art));
    c.scale(scale, scale);
    drawTrimmed(c, image, -art.soil.cx, -art.soil.cy, 160, 200);
    c.restore();
  }

  // Daybook foliage follows the room light. Maco artwork keeps its illustrated orientation.
  const roomDirection = layout.lightFromRight ? -1 : 1;
  const plantDirection = (art?: GardenArt) => (art?.plant ? 1 : roomDirection);

  let lightMap: HTMLCanvasElement | null = null;
  let glowMap: HTMLCanvasElement | null = null;

  // The layout's scenery is the only fixed layer: painted once per size and theme, then copied every frame
  function buildBackdrop() {
    if (layout.paintBackdrop) {
      const surface = layer();
      layout.paintBackdrop(surface.context, width, height, dark, light());
      if (dark) nightTint(surface.context);
      backdrop = surface.canvas;
    } else backdrop = null;
    if (layout.paintLight) {
      const map = layer();
      layout.paintLight(map.context, width, height, dark, light());
      lightMap = map.canvas;
    } else lightMap = null;
    if (layout.paintGlow && dark) {
      const glow = layer();
      layout.paintGlow(glow.context, width, height, dark);
      glowMap = glow.canvas;
    } else glowMap = null;
  }

  function plantVisual(index: number): PlantVisual {
    const plant = state.plants[index]!;
    const { stage, growthDays, wilt } = shownOverride.get(index) ?? plantAppearance(plant, today);
    const roundedWilt = Math.round(wilt * 20) / 20;
    const plantKey = `${plant.species}-${plant.seed}`;
    const slot = slotOf(index);
    const key = `${plantKey}-${stage}-${growthDays}-${roundedWilt}-${dark ? 'night' : dayPart}-${slot.hangRoom}-${plantScaleOf(index)}-${roomForPot.get(index)}`;
    const cached = plantBitmaps.get(index);
    if (cached?.key === key) return cached;
    // Painted at the size it is shown, so a plant scaled up in a large layout stays sharp
    const ratio = pixelRatio() * Math.max(1, plantScaleOf(index));
    const bitmap = document.createElement('canvas');
    bitmap.width = 200 * ratio;
    bitmap.height = PLANT_BITMAP_HEIGHT * ratio;
    const c = bitmap.getContext('2d')!;
    c.scale(ratio, ratio);
    c.translate(100, 130);
    const entry: PlantVisual = { key, plantKey, bitmap };
    if (cached?.plantKey === plantKey) {
      entry.bitmap = cached.bitmap;
      entry.art = cached.art;
    }
    plantBitmaps.set(index, entry);
    if (isCanvasPlant(plant.species)) paintPlant(c, plant.species, stage, plant.seed, slot.hangRoom);
    const rim = light()?.rim;
    void loadGardenArt(
      canvas.ownerDocument,
      plant.species,
      { stage, growthDays, wilt: roundedWilt },
      plant.seed,
      HANGING_SLOTS.includes(index),
    )
      .then((art) => {
        if (plantBitmaps.get(index) !== entry) return;
        if (art.plant) {
          const scale = potScale(slot, art) / plantScaleOf(index);
          c.drawImage(art.plant, -art.soil.cx * scale, -art.soil.cy * scale, 160 * scale, 200 * scale);
        }
        if (rim) rimLight(bitmap, ratio, rim);
        entry.bitmap = bitmap;
        entry.art = art;
      })
      .catch((error: unknown) => console.warn('Could not render garden plant', plant.species, error));
    return entry;
  }

  // Depth from light: a warm rim along the edges that face the light (upper left in the plant's own drawing,
  // which is mirrored when the light is on the right). The rim is the plant minus itself nudged away from the light.
  function rimLight(bitmap: HTMLCanvasElement, ratio: number, color: string) {
    const rim = document.createElement('canvas');
    rim.width = bitmap.width;
    rim.height = bitmap.height;
    const r = rim.getContext('2d')!;
    const nudge = 0.7 * ratio;
    r.drawImage(bitmap, 0, 0);
    r.globalCompositeOperation = 'destination-out';
    r.drawImage(bitmap, nudge, nudge);
    r.globalCompositeOperation = 'source-in';
    r.fillStyle = color;
    r.fillRect(0, 0, rim.width, rim.height);
    const c = bitmap.getContext('2d')!;
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(rim, 0, 0);
    c.restore();
  }

  // A plant's shadow on the wall: its silhouette, soft and warm grey, cached per bitmap
  const shadowBitmaps = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
  function shadowOf(bitmap: HTMLCanvasElement) {
    const cached = shadowBitmaps.get(bitmap);
    if (cached) return cached;
    const shadow = document.createElement('canvas');
    shadow.width = bitmap.width;
    shadow.height = bitmap.height;
    const s = shadow.getContext('2d')!;
    s.filter = `blur(${bitmap.width / 160}px)`;
    s.drawImage(bitmap, 0, 0);
    s.filter = 'none';
    s.globalCompositeOperation = 'source-in';
    s.fillStyle = 'rgb(96,72,48)';
    s.fillRect(0, 0, shadow.width, shadow.height);
    shadowBitmaps.set(bitmap, shadow);
    return shadow;
  }

  // Dust in the sunbeam: specks drifting slowly down and sideways, twinkling as they turn in the light
  const motes = Array.from({ length: 46 }, () => ({
    across: Math.random(),
    along: Math.random(),
    speed: 0.006 + Math.random() * 0.012,
    wobble: Math.random() * Math.PI * 2,
    size: 0.8 + Math.random() * 1.4,
  }));
  function paintDust(time: number, delta: number) {
    const sun = light()?.sun;
    const shaft = sun && layout.lightShaft?.(width, height, sun.slant);
    if (!shaft) return;
    const lerp = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
    ctx.save();
    for (const mote of motes) {
      mote.along += mote.speed * delta;
      if (mote.along > 1) {
        mote.along = 0;
        mote.across = Math.random();
      }
      const across = mote.across + Math.sin(time * 0.4 + mote.wobble) * 0.02;
      const top = lerp(shaft.top[0], shaft.top[1], across),
        bottom = lerp(shaft.bottom[0], shaft.bottom[1], across);
      const p = lerp(top, bottom, mote.along);
      // Brightest near the window, fading out toward the floor; each speck glints now and then
      const glint = 0.5 + 0.5 * Math.sin(time * 1.7 + mote.wobble * 3);
      ctx.fillStyle = `rgba(255,247,222,${(1 - mote.along) * (0.25 + glint * 0.5)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, mote.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  let lastDustTime = 0;

  // The part of the day follows the clock: checked once a minute, and the room is repainted when it changes
  let dayPart: DayPart = dayPartAt(new Date());
  let lastClockCheck = 0;
  const light = () => (dark || !layout.paintBackdrop ? null : DAYLIGHT[dayPart]);
  function followClock(now: number) {
    if (now - lastClockCheck < 60000) return;
    lastClockCheck = now;
    today = gardenDay();
    const part = dayPartAt(new Date());
    if (part === dayPart) return;
    dayPart = part;
    buildBackdrop();
  }

  function frame(now: number) {
    frameId = requestAnimationFrame(frame);
    if (!width || !height) return;
    const time = now / 1000;
    // Set every frame, not once on resize: a 2D canvas whose GPU context is lost comes back blank with a reset
    // transform, which drew the whole scene shrunk toward the top left (by 1 / devicePixelRatio)
    const ratio = pixelRatio();
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (backdrop) ctx.drawImage(backdrop, 0, 0, width, height);
    // Only night needs a separate layer, to tint what it holds in one filtered copy. By day paint straight on.
    let c = ctx;
    if (dark) {
      if (!foreground || foreground.canvas.width !== canvas.width) foreground = layer();
      c = foreground.context;
      c.clearRect(0, 0, width, height);
    }
    layout.paintBehind?.(c, width, height, time, dark ? 0.35 : (light()?.sun?.strength ?? 0));

    // Plant shadows on the wall first, behind every pot and plant; they sway with their plant
    // By day they fall away from the courtyard's light; at night away from the nearest ceiling lamp
    const cast = layout.castShadow,
      shadow = light()?.shadow ?? (dark && layout.nightShadow ? { alpha: 0.3, length: 1 } : null);
    if ((cast || dark) && shadow) {
      c.save();
      c.globalAlpha = shadow.alpha;
      for (const slot of slots) {
        const { index, x } = slot;
        if (!state.plants[index] || index === options.getPreviewIndex?.()) continue;
        const { art, bitmap } = plantVisual(index);
        if (!art) continue;
        const offset = dark && layout.nightShadow ? layout.nightShadow(x, width, height) : cast!;
        const lift = digLift(index, now);
        c.save();
        c.translate(x + lift.x, soilYOf(slot, art) + 0.5 - lift.y);
        c.rotate(lift.tilt + Math.sin(time * 1.1 + index) * 0.03);
        const direction = plantDirection(art);
        c.scale(plantScaleOf(index) * direction, plantScaleOf(index));
        c.drawImage(
          shadowOf(bitmap),
          -100 + offset.x * shadow.length * roomDirection * direction,
          -130 + offset.y * shadow.length,
          200,
          PLANT_BITMAP_HEIGHT,
        );
        c.restore();
      }
      c.restore();
    }

    paintedPlants.clear();
    const hiddenPot = options.getHiddenPot?.();
    for (const slot of slots) {
      const { index, x } = slot;
      if (!state.plants[index]) {
        plantBitmaps.delete(index);
        continue;
      }
      const { art, bitmap } = plantVisual(index);
      if (!art) continue;

      const pulse = pulses.get(index) || 0;
      const grow = 1 + Math.sin(pulse * Math.PI) * 0.12;
      const lift = digLift(index, now);
      const painted = {
        bitmap,
        x: x + lift.x,
        y: soilYOf(slot, art) + 0.5 - lift.y,
        angle: lift.tilt + Math.sin(time * 1.1 + index) * 0.03,
        scale: plantScaleOf(index) * grow,
        direction: plantDirection(art),
      };
      paintedPlants.set(index, painted);
      if (index !== hiddenPot) {
        const preview = index === options.getPreviewIndex?.();
        c.save();
        if (preview) c.globalAlpha = 0.67;
        paintPotLayer(c, art.back, slot, art);
        if (art.potBehindPlant) paintPotLayer(c, art.front, slot, art);
        if (!preview) paintCreatures(c, time, index);
        paintFoliage(c, painted, lift.alpha);
        if (!art.potBehindPlant) paintPotLayer(c, art.front, slot, art);
        c.restore();
      }
      if (pulse > 0) pulses.set(index, Math.max(0, pulse - 0.025));
    }

    if (pours[0] && now - pours[0].start >= POUR_MS) pours.shift();
    paintCan(c, now);
    paintShovel(c, now);
    updateCreatures(time);
    paintCreatures(c, time);
    if (c !== ctx) {
      ctx.save();
      ctx.filter = `url(#${options.nightFilterId})`;
      ctx.drawImage(c.canvas, 0, 0, width, height);
      ctx.restore();
    }
    const sun = !dark && light()?.sun;
    if (sun && layout.paintShade) layout.paintShade(ctx, width, height, time, sun.strength);
    // Light and shade over room and plants alike, then the part of the day's colour
    if (lightMap) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(lightMap, 0, 0, width, height);
      ctx.restore();
    }
    const grade = light()?.grade;
    if (grade) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = grade;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    // After sunset a lamp somewhere above the plants warms them, the room further off stays cool
    const lamp = light()?.lamp;
    if (lamp) {
      const glow = ctx.createRadialGradient(width * 0.32, -height * 0.1, 0, width * 0.32, -height * 0.1, height * 1.1);
      glow.addColorStop(0, `rgba(${lamp},.32)`);
      glow.addColorStop(1, `rgba(${lamp},0)`);
      ctx.save();
      ctx.globalCompositeOperation = 'soft-light';
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    // Lamps lit at night add their warm light on top
    if (glowMap) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(glowMap, 0, 0, width, height);
      ctx.restore();
    }
    followClock(now);
    paintDust(time, Math.min(0.1, time - (lastDustTime || time)));
    lastDustTime = time;
    paintCreatureLight(time);
    paintWater();
  }

  // Night: tint only what is already painted, so lamps and windows can stay bright.
  let tintMask: Layer | null = null;
  function nightTint(c: Ctx) {
    if (!tintMask || tintMask.canvas.width !== c.canvas.width) tintMask = layer();
    const copy = tintMask.context;
    copy.clearRect(0, 0, width, height);
    copy.drawImage(c.canvas, 0, 0, width, height);
    c.save();
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    c.filter = `url(#${options.nightFilterId})`;
    c.drawImage(tintMask.canvas, 0, 0);
    c.restore();
  }

  // Landing places read from the plant's own pixels: upper leaf edges, flowers, and covered spots under leaves.
  const plantSpotCache = new WeakMap<HTMLCanvasElement, Spots>();
  function plantSpots(index: number): Spots {
    const plant = state.plants[index];
    const empty: Spots = { tops: [], flowers: [], inside: [], seeds: [] };
    if (!plant || shownStage(index) < 2) return empty;
    const { bitmap, art } = plantVisual(index);
    if (!art) return empty;
    const cachedSpots = plantSpotCache.get(bitmap);
    if (cachedSpots) return cachedSpots;

    const ratio = bitmap.width / 200,
      data = bitmap.getContext('2d')!.getImageData(0, 0, bitmap.width, bitmap.height).data;
    const pixel = (u: number, v: number) => {
      const px = Math.round(u * ratio),
        py = Math.round(v * ratio);
      if (px < 0 || py < 0 || px >= bitmap.width || py >= bitmap.height) return [0, 0, 0, 0];
      const offset = (py * bitmap.width + px) * 4;
      return [data[offset], data[offset + 1], data[offset + 2], data[offset + 3]];
    };
    const isFlower = ([red, green, blue]: number[]) => {
      const high = Math.max(red, green, blue),
        low = Math.min(red, green, blue);
      if (high - low < 60 || (high - low) / high < 0.4) return false;
      const hue =
        high === red
          ? (((green - blue) / (high - low) + 6) % 6) * 60
          : high === green
            ? ((blue - red) / (high - low) + 2) * 60
            : ((red - green) / (high - low) + 4) * 60;
      return hue < 52 || hue > 280;
    };

    // Only flowering species offer nectar; tomato reds and orange petioles are not flowers.
    const blooms = !!PLANTS[plant.species].flowering;
    // Seed fluff is thin and pale, so it is read before the solid-pixel test
    const drifts = !!PLANTS[plant.species].drifts;
    const isFluff = ([red, green, blue, alpha]: number[]) =>
      alpha > 90 && Math.min(red, green, blue) > 215 && Math.max(red, green, blue) - Math.min(red, green, blue) < 30;
    const spots: Spots = { tops: [], flowers: [], inside: [], seeds: [] };
    for (let v = 4; v < 128; v += 1.5) {
      for (let u = 10; u < 190; u += 1.5) {
        const here = pixel(u, v);
        const spot = { dx: u - 100, dy: v - 130 };
        if (drifts && isFluff(here)) {
          spots.seeds.push(spot);
          continue;
        }
        if (here[3] < 200) continue;
        if (blooms && isFlower(here)) spots.flowers.push(spot);
        else if (pixel(u, v - 2.5)[3] < 40) spots.tops.push(spot);
        else if (
          v < 122 &&
          [
            [-4, 0],
            [4, 0],
            [0, -4],
            [0, 4],
            [-3, -3],
            [3, -3],
          ].every(([du, dv]) => pixel(u + du, v + dv)[3] > 230)
        )
          spots.inside.push(spot);
      }
    }
    plantSpotCache.set(bitmap, spots);
    return spots;
  }

  // Only plants this layout shows: creatures never fly to a pot that is off screen
  function plantedIndices() {
    return slots
      .map((slot) => slot.index)
      .filter((index) => state.plants[index] && shownStage(index) >= 2 && plantBitmaps.get(index)?.art);
  }
  function flowerSlots() {
    return plantedIndices().filter((index) => plantSpots(index).flowers.length > 2);
  }
  function seedSlots() {
    return plantedIndices().filter((index) => plantSpots(index).seeds.length > 4);
  }

  // A perch moves with its plant's sway, so a landed insect rides the leaf.
  function spotWorld(index: number, spot: Spot, time: number) {
    const slot = slotOf(index);
    const { x } = slot;
    const art = plantBitmaps.get(index)?.art;
    // Rim spots are in pot pixels, every other spot in plant pixels
    const scale = spot.rim && art ? potScale(slot, art) : plantScaleOf(index);
    const sway = spot.rim ? 0 : Math.sin(time * 1.1 + index) * 0.03;
    const direction = spot.rim ? 1 : plantDirection(art);
    const along = spot.dx * scale * direction,
      down = spot.dy * scale;
    return {
      x: x + along * Math.cos(sway) - down * Math.sin(sway),
      y: soilYOf(slot, art) + 0.5 + along * Math.sin(sway) + down * Math.cos(sway),
      scale,
    };
  }
  function rimSpot(index: number): Spot {
    const soil = plantBitmaps.get(index)?.art?.soil;
    return { dx: between(-0.64, 0.64) * (soil?.rx ?? slotOf(index).pot.width / 2), dy: 1.2, rim: true };
  }
  function airPoint(): Goal {
    return { x: between(0.12, 0.88) * width, y: between(0.08, 0.5) * height };
  }
  function exitPoint(): Goal {
    return { x: Math.random() < 0.5 ? -40 : width + 40, y: between(0.05, 0.55) * height };
  }
  const world: GardenWorld = {
    get width() {
      return width;
    },
    get height() {
      return height;
    },
    plantSpots,
    plantedIndices,
    flowerSlots,
    seedSlots,
    spotWorld,
    rimSpot,
    potWidth: (index) => slotOf(index).pot.width,
    airPoint,
    exitPoint,
    onScreen: (name) => {
      const index = CREATURES.findIndex((creature) => creature.name === name);
      return index < 0 ? 0 : actors[index].filter((actor) => actor.mode !== 'away').length;
    },
    visitorsOut,
    stageHeld,
  };

  // Run every creature that belongs to the current theme
  function eachActive(visit: (creature: (typeof CREATURES)[number], actor: Actor) => void) {
    CREATURES.forEach((creature, index) => {
      if (creature.night !== undefined && creature.night !== dark) return;
      actors[index].forEach((actor) => visit(creature, actor));
    });
  }

  // A single visitor is an animal that comes alone: not drifting seeds, and not a group that claims the stage
  const isSingle = (creature: (typeof CREATURES)[number]) => creature.visitor !== false && !creature.claimsStage;

  function visitorsOut() {
    let out = 0;
    eachActive((creature, actor) => {
      if (isSingle(creature) && actor.mode !== 'away') out++;
    });
    return out;
  }

  function stageHeld() {
    return CREATURES.some(
      (creature) => (creature.night === undefined || creature.night === dark) && creature.claimsStage?.(),
    );
  }

  function updateCreatures(time: number) {
    const dt = Math.min(0.05, time - lastCreatureTime || 0.016);
    lastCreatureTime = time;
    // Only one single visitor is out at a time (a layout may allow more). A group such as the fireflies shows
    // many at once, and while it is out the singles stay away until it has gone.
    const cap = layout.maxVisitors ?? MAX_VISITORS;
    let out = visitorsOut();
    eachActive((creature, actor) => {
      const single = isSingle(creature);
      if (single && actor.mode === 'away' && (out >= cap || stageHeld())) return;
      const wasAway = actor.mode === 'away';
      creature.update(actor, world, dt, time);
      if (single && wasAway && actor.mode !== 'away') out++;
    });
  }

  // With behindIndex, paints only the creatures tucked behind that plant; without, everything in front
  function paintCreatures(c: Ctx, time: number, behindIndex: number | null = null) {
    eachActive((creature, actor) => {
      if (actor.mode === 'away') return;
      if ((creature.behindSlot?.(actor) ?? null) === behindIndex) creature.paint(c, actor, time);
    });
  }

  function paintCreatureLight(time: number) {
    eachActive((creature, actor) => {
      if (actor.mode !== 'away') creature.paintLight?.(ctx, actor, time);
    });
  }

  const canScale = () => (layout.canScale ?? 1) * (layout.toolScale?.(width, height) ?? 1);
  const canHome = () => layout.canHome?.(width, height);

  function paintCan(c: Ctx, now: number) {
    const pouring = pours[0];
    // A layout without a resting place for the can (the desk) only shows it while it pours: it comes in from
    // just above and right of the plant, fading in, and fades out on the way back
    const resting = canHome();
    const home = resting ?? (pouring && { x: pouring.toX + 60 * canScale(), y: pouring.toY - 40 * canScale() });
    if (!home) return;
    if (!pouring) {
      c.save();
      c.translate(home.x, home.y);
      c.scale(canScale(), canScale());
      paintWateringCan(c, 0, 0);
      c.restore();
      return;
    }

    const progress = Math.min(1, (now - pouring.start) / POUR_MS);
    const ease = (value: number) => value * value * (3 - 2 * value);
    let x = pouring.toX,
      y = pouring.toY,
      tilt = 0,
      alpha = 1;
    if (progress < 0.25) {
      const move = ease(progress / 0.25);
      if (!resting) alpha = move;
      x = home.x + (pouring.toX - home.x) * move;
      y = home.y + (pouring.toY - home.y) * move - Math.sin(move * Math.PI) * 24;
    } else if (progress < 0.7) {
      tilt = Math.min(1, (progress - 0.25) / 0.08) * 0.7;
    } else {
      const back = ease((progress - 0.7) / 0.3);
      tilt = Math.max(0, 1 - back * 3) * 0.7;
      if (!resting) alpha = 1 - back;
      x = pouring.toX + (home.x - pouring.toX) * back;
      y = pouring.toY + (home.y - pouring.toY) * back - Math.sin(back * Math.PI) * 24;
    }
    c.save();
    c.globalAlpha *= alpha;
    c.translate(x, y);
    c.rotate(-tilt);
    c.scale(canScale(), canScale());
    paintWateringCan(c, 0, 0, false);
    c.restore();
  }

  function paintWater() {
    for (let index = drops.length - 1; index >= 0; index--) {
      const drop = drops[index];
      if (drop.delay > 0) {
        drop.delay--;
        continue;
      }
      drop.vy += 0.35;
      drop.y += drop.vy;
      ctx.fillStyle = 'rgba(120,190,230,.95)';
      ctx.beginPath();
      ctx.ellipse(drop.x, drop.y, 1.8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      if (drop.y >= drop.groundY) {
        ripples.push({ x: drop.x, y: drop.groundY, life: 1 });
        drops.splice(index, 1);
      }
    }
    for (let index = ripples.length - 1; index >= 0; index--) {
      const ripple = ripples[index];
      ctx.strokeStyle = `rgba(150,205,235,${ripple.life})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(ripple.x, ripple.y, 8 * (1.4 - ripple.life), 2 * (1.4 - ripple.life), 0, 0, Math.PI * 2);
      ctx.stroke();
      ripple.life -= 0.05;
      if (ripple.life <= 0) ripples.splice(index, 1);
    }
    for (let index = sparkles.length - 1; index >= 0; index--) {
      const spark = sparkles[index];
      spark.x += spark.vx;
      spark.y += spark.vy;
      spark.life -= 0.02;
      ctx.globalAlpha = Math.max(0, spark.life);
      ctx.fillStyle = '#FFE7A3';
      ctx.beginPath();
      ctx.arc(spark.x, spark.y, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      if (spark.life <= 0) sparkles.splice(index, 1);
    }
  }

  // The painted part of a finished picture (plant bitmap or pot artwork), plus a pixel of margin for smoothing.
  // A plant's 200×400 box and a pot's 160×200 box are mostly empty, and blitting those empty pixels every frame
  // was most of the frame's cost.
  type Bounds = { x: number; y: number; width: number; height: number };
  const paintedBounds = new WeakMap<HTMLCanvasElement | HTMLImageElement, Bounds>();
  function boundsOf(image: HTMLCanvasElement | HTMLImageElement): Bounds {
    const cached = paintedBounds.get(image);
    if (cached) return cached;

    let source = image as HTMLCanvasElement;
    if (image instanceof HTMLImageElement) {
      source = document.createElement('canvas');
      source.width = image.naturalWidth;
      source.height = image.naturalHeight;
      source.getContext('2d')!.drawImage(image, 0, 0);
    }
    const { width: w, height: h } = source;
    const data = source.getContext('2d')!.getImageData(0, 0, w, h).data;
    let left = w,
      right = -1,
      top = h,
      bottom = -1;
    for (let row = 0; row < h; row++) {
      const offset = row * w * 4 + 3;
      for (let column = 0; column < w; column++) {
        if (!data[offset + column * 4]) continue;
        left = Math.min(left, column);
        right = Math.max(right, column);
        top = Math.min(top, row);
        bottom = row;
      }
    }
    const x = Math.max(0, left - 1),
      y = Math.max(0, top - 1);
    const bounds =
      right < 0
        ? { x: 0, y: 0, width: 0, height: 0 }
        : { x, y, width: Math.min(w, right + 2) - x, height: Math.min(h, bottom + 2) - y };
    paintedBounds.set(image, bounds);
    return bounds;
  }

  // Same picture as drawImage(image, x, y, width, height), but only its painted part is copied
  function drawTrimmed(
    c: Ctx,
    image: HTMLCanvasElement | HTMLImageElement,
    x: number,
    y: number,
    width: number,
    height: number,
  ) {
    const box = boundsOf(image);
    if (!box.width) return;
    const sx = width / (image instanceof HTMLImageElement ? image.naturalWidth : image.width),
      sy = height / (image instanceof HTMLImageElement ? image.naturalHeight : image.height);
    c.drawImage(
      image,
      box.x,
      box.y,
      box.width,
      box.height,
      x + box.x * sx,
      y + box.y * sy,
      box.width * sx,
      box.height * sy,
    );
  }

  function paintFoliage(c: Ctx, painted: PaintedPlant, alpha = 1) {
    c.save();
    c.globalAlpha *= alpha;
    c.translate(painted.x, painted.y);
    c.rotate(painted.angle);
    c.scale(painted.scale * painted.direction, painted.scale);
    drawTrimmed(c, painted.bitmap, -100, -130, 200, PLANT_BITMAP_HEIGHT);
    c.restore();
  }

  // Render only the grabbed pot's bounds once. Pointer moves translate this canvas as a single layer.
  function capturePot(index: number, image: HTMLCanvasElement) {
    const slot = slotByIndex.get(index);
    if (!slot || !state.plants[index]) return false;
    const { art, bitmap } = plantVisual(index);
    if (!art) return false;
    const painted = paintedPlants.get(index) ?? {
      bitmap,
      x: slot.x,
      y: soilYOf(slot, art),
      angle: 0,
      scale: plantScaleOf(index),
      direction: plantDirection(art),
    };
    const ratio = pixelRatio();
    const pot = potScale(slot, art);
    const half = Math.ceil(Math.max(112 * painted.scale, art.width * pot));
    const left = Math.floor(painted.x - half);
    const top = Math.floor(painted.y - 140 * painted.scale);
    const imageWidth = half * 2 + 2;
    const imageHeight = Math.ceil(Math.max(PLANT_BITMAP_HEIGHT * painted.scale, 200 * pot) + 24);
    image.width = Math.ceil(imageWidth * ratio);
    image.height = Math.ceil(imageHeight * ratio);
    Object.assign(image.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${imageWidth}px`,
      height: `${imageHeight}px`,
    });
    const c = image.getContext('2d')!;
    c.setTransform(ratio, 0, 0, ratio, -left * ratio, -top * ratio);
    paintPotLayer(c, art.back, slot, art);
    if (art.potBehindPlant) paintPotLayer(c, art.front, slot, art);
    paintFoliage(c, painted);
    if (!art.potBehindPlant) paintPotLayer(c, art.front, slot, art);
    return true;
  }

  const foliageAlpha = new WeakMap<HTMLCanvasElement, Uint8Array>();

  function hitsFoliage(plant: PaintedPlant, x: number, y: number) {
    const { bitmap, angle, scale, direction } = plant;
    const dx = x - plant.x;
    const dy = y - plant.y;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    // Undo the draw transform, then read a few pixels around the tap for thin stems and leaf edges.
    const ratio = bitmap.width / 200;
    const px = (100 + ((dx * cos + dy * sin) * direction) / scale) * ratio;
    const py = (130 + (dy * cos - dx * sin) / scale) * (bitmap.height / PLANT_BITMAP_HEIGHT);
    const radius = (5 * ratio) / scale;
    const left = Math.max(0, Math.floor(px - radius));
    const top = Math.max(0, Math.floor(py - radius));
    const right = Math.min(bitmap.width, Math.ceil(px + radius));
    const bottom = Math.min(bitmap.height, Math.ceil(py + radius));
    if (left >= right || top >= bottom) return false;

    let alpha = foliageAlpha.get(bitmap);
    if (!alpha) {
      const data = bitmap.getContext('2d')!.getImageData(0, 0, bitmap.width, bitmap.height).data;
      alpha = new Uint8Array(bitmap.width * bitmap.height);
      for (let i = 0; i < alpha.length; i++) alpha[i] = data[i * 4 + 3];
      foliageAlpha.set(bitmap, alpha);
    }
    for (let row = top; row < bottom; row++) {
      const offset = row * bitmap.width;
      for (let column = left; column < right; column++) {
        if (alpha[offset + column] >= 96) return true;
      }
    }
    return false;
  }

  function slotAt(x: number, y: number, allowNearby = true) {
    let found = -1;
    let best = 40;
    // Start with the plants painted in front, so overlapping foliage or pots pick the visible plant.
    for (let position = slots.length - 1; position >= 0; position--) {
      const slot = slots[position];
      const { index } = slot;
      if (!state.plants[index]) continue;
      const art = plantBitmaps.get(index)?.art;
      const soilY = soilYOf(slot, art);
      const scale = art ? potScale(slot, art) : 0;
      const potDepth = art ? (art.footY - art.soil.cy) * scale : 0;
      if (art && Math.abs(x - slot.x) <= (art.width * scale) / 2 && y >= soilY && y <= soilY + potDepth) return index;

      const painted = paintedPlants.get(index);
      if (painted && hitsFoliage(painted, x, y)) return index;
      if (!allowNearby) continue;

      const potCenter = soilY + potDepth / 2;
      const distance = Math.hypot(x - slot.x, (y - potCenter) * (40 / Math.max(40, potDepth / 2)));
      if (distance < best) {
        best = distance;
        found = index;
      }
    }
    return found;
  }

  function pour(index: number, before: PlantAppearance) {
    const plant = state.plants[index];
    if (!plant) return;
    shownOverride.set(index, before);
    const slot = slotOf(index);
    const { x, scale } = slot;
    const soilY = soilYOf(slot);
    // Tilted 0.7 rad, the spout tip sits 29px left and 5px above the can's base (times its scale).
    const spoutY = soilY - 40 * scale - 5 * canScale();
    pours.push({ toX: x + 29 * canScale(), toY: spoutY + 5 * canScale(), start: performance.now() });
    for (let count = 0; count < 12; count++) {
      drops.push({
        x: x + (Math.random() - 0.5) * 5,
        y: spoutY,
        vy: 0.5,
        delay: 30 + count * 2,
        groundY: soilY + Math.random() * 2,
      });
    }
    const timer = setTimeout(() => {
      timers.delete(timer);
      shownOverride.delete(index);
      pulses.set(index, 1);
      if (before.stage < MAX_STAGE && state.plants[index]?.stage === MAX_STAGE) {
        for (let count = 0; count < 16; count++)
          sparkles.push({ x, y: soilY - 30, vx: (Math.random() - 0.5) * 2.4, vy: (Math.random() - 0.8) * 2, life: 1 });
      }
    }, 950);
    timers.add(timer);
  }

  // ── Shovel: a double-click on a grown plant digs it out of its pot ──
  const DIG_MS = 1400;
  const digs = new Map<number, { start: number; onDone: () => void }>();
  const clods: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
  const easeInOut = (value: number) => value * value * (3 - 2 * value);

  function dig(index: number, onDone: () => void) {
    if (!state.plants[index] || digs.has(index)) return;
    digs.set(index, { start: performance.now(), onDone });
  }

  // How far the plant has come out of the soil: it rises once the shovel levers up, then fades away
  function digLift(index: number, now: number) {
    const job = digs.get(index);
    if (!job) return { x: 0, y: 0, tilt: 0, alpha: 1 };
    const progress = clamp((now - job.start) / DIG_MS, 0, 1);
    const out = easeInOut(clamp((progress - 0.5) / 0.5, 0, 1));
    return { x: out * 10, y: out * 46, tilt: out * 0.25, alpha: 1 - clamp((progress - 0.75) / 0.25, 0, 1) };
  }

  function paintShovel(c: Ctx, now: number) {
    for (const [index, job] of digs) {
      const progress = (now - job.start) / DIG_MS;
      if (progress >= 1) {
        digs.delete(index);
        job.onDone();
        continue;
      }
      const slot = slotOf(index);
      const { x, scale } = slot;
      const soilY = soilYOf(slot);
      // Swoops in from the upper right, pushes into the soil, then levers the plant up and leaves
      const tipX = x + 12 * scale;
      const tipY = soilY + 4 * scale;
      let px = tipX;
      let py = tipY;
      let angle = 0.5;
      let alpha = 1;
      if (progress < 0.3) {
        const move = easeInOut(progress / 0.3);
        px = tipX + (1 - move) * 60;
        py = tipY - (1 - move) * 70 - 8;
        angle = 0.5 + (1 - move) * 0.4;
      } else if (progress < 0.5) {
        py = tipY - 8 + easeInOut((progress - 0.3) / 0.2) * 8;
        if (Math.random() < 0.5) {
          clods.push({ x: tipX + between(-6, 6), y: soilY, vx: between(-0.9, 0.9), vy: between(-2.4, -1.2), life: 1 });
        }
      } else {
        const lever = easeInOut((progress - 0.5) / 0.5);
        angle = 0.5 - lever * 0.7;
        py = tipY - lever * 40;
        px = tipX + lever * 18;
        alpha = 1 - clamp((progress - 0.8) / 0.2, 0, 1);
      }
      c.save();
      c.globalAlpha = alpha;
      c.translate(px, py);
      c.rotate(angle);
      c.scale(scale, scale);
      paintShovelShape(c);
      c.restore();
    }

    // Bits of soil thrown up by the blade
    for (let index = clods.length - 1; index >= 0; index--) {
      const clod = clods[index];
      clod.vy += 0.18;
      clod.x += clod.vx;
      clod.y += clod.vy;
      clod.life -= 0.03;
      c.globalAlpha = Math.max(0, clod.life);
      c.fillStyle = '#4A3528';
      c.beginPath();
      c.arc(clod.x, clod.y, 1.3, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
      if (clod.life <= 0) clods.splice(index, 1);
    }
  }

  resize();
  // After a lost context comes back, every canvas the scene cached (plant bitmaps, layers) may be blank: paint
  // them all again, as after a resize
  canvas.addEventListener('contextrestored', resize);
  frameId = requestAnimationFrame(frame);

  return {
    resize,
    refreshSlots,
    setDark(nextDark) {
      // Day and night creatures start over when the theme flips
      if (nextDark !== dark) {
        CREATURES.forEach((creature) => creature.reset?.());
        actors = freshActors();
      }
      dark = nextDark;
      plantBitmaps.clear();
      if (width) buildBackdrop();
    },
    slotAt,
    capturePot,
    slotAnchor(index) {
      const slot = slotOf(index);
      return { x: slot.x, y: soilYOf(slot) };
    },
    pulse(index) {
      pulses.set(index, 0.5);
    },
    pour,
    isPouring: () => pours.length > 0 || digs.size > 0,
    dig,
    destroy() {
      cancelAnimationFrame(frameId);
      canvas.removeEventListener('contextrestored', resize);
      timers.forEach(clearTimeout);
      plantBitmaps.clear();
      paintedPlants.clear();
    },
  };
}

// Small preview of a grown plant in its pot, for the plant picker
export function paintPlantPreview(target: HTMLCanvasElement, species: SpeciesKey, size: number, hanging: boolean) {
  const ratio = window.devicePixelRatio || 1;
  target.width = size * ratio;
  target.height = size * ratio;
  const c = target.getContext('2d')!;
  const growthDays = isMacoPlant(species) ? finalGrowthDays(species) : 0;
  void loadGardenArt(target.ownerDocument, species, { stage: MAX_STAGE, growthDays, wilt: 0 }, 110, hanging)
    .then((art) => {
      c.setTransform(
        (ratio * size) / 200,
        0,
        0,
        (ratio * size) / 200,
        size * ratio * 0.1,
        ((198 - art.footY) * size * ratio) / 200,
      );
      c.drawImage(art.back, 0, 0, 160, 200);
      if (art.potBehindPlant) c.drawImage(art.front, 0, 0, 160, 200);
      if (art.plant) c.drawImage(art.plant, 0, 0, 160, 200);
      else if (isCanvasPlant(species)) {
        c.save();
        c.translate(art.soil.cx, art.soil.cy);
        paintPlant(c, species, MAX_STAGE, 110, 45);
        c.restore();
      }
      if (!art.potBehindPlant) c.drawImage(art.front, 0, 0, 160, 200);
    })
    .catch((error: unknown) => console.warn('Could not render garden preview', species, error));
}
