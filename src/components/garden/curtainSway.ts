import { seeded } from './plants/wood';

export const SWAY_COLUMNS = 32;
export const SWAY_NODES = 5;

const STIFFNESS = 30; // pull back toward hanging straight: low, so the cloth swings slowly and lazily
const COUPLING = 55; // how much a point drags the point below it along
const NEIGHBOUR = 55; // how much a strip drags the strips beside it, so movement travels across as a wave
const DAMPING = 7;
const RAIL_KICK = 0.3; // share of the rail's speed change that the cloth leaves behind
const RAIL_DRAG = 0.55; // air resistance while the rail moves
const BREEZE = 220;
const LIMIT = 0.1; // furthest a point may swing, as a share of the cloth width

// Each strip of curtain is a short chain of points hanging from the rail (the first point is pinned). The rail
// speeding up or slowing down kicks the points below it, so the hem lags, overshoots and settles by itself;
// a slow breeze keeps the cloth breathing. Units are cloth-bitmap pixels.
export class CurtainSway {
  private readonly offset = new Float32Array(SWAY_COLUMNS * SWAY_NODES);
  private readonly speed = new Float32Array(SWAY_COLUMNS * SWAY_NODES);
  private readonly push = new Float32Array(SWAY_COLUMNS * SWAY_NODES);
  private readonly stiffness = new Float32Array(SWAY_COLUMNS);
  private readonly phase = new Float32Array(SWAY_COLUMNS);
  private railRate = 0;
  private time = 0;

  constructor(private readonly width: number) {
    const rand = seeded(0.77);
    for (let column = 0; column < SWAY_COLUMNS; column++) {
      this.stiffness[column] = STIFFNESS * (0.85 + 0.3 * rand());
      // The breeze runs across the cloth as a wave rather than moving every strip together.
      this.phase[column] = (column / SWAY_COLUMNS) * 2.4 + 0.5 * rand();
    }
  }

  // `rate` is how fast the rail's width changes, per second, relative to the width. `breeze` is 0..1.
  step(dt: number, rate: number, breeze: number) {
    const rateChange = rate - this.railRate;
    this.railRate = rate;
    const limit = LIMIT * this.width;
    const last = SWAY_COLUMNS - 1;

    for (let column = 0; column < SWAY_COLUMNS; column++) {
      const kick = ((column + 0.5) / SWAY_COLUMNS) * this.width * rateChange * RAIL_KICK;
      const base = column * SWAY_NODES;
      for (let node = 0; node < SWAY_NODES; node++) this.speed[base + node] -= kick * this.lag(node);
    }

    const steps = 2;
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      const t = this.time + s * h;
      // Work out every acceleration from the current positions first, then move: no strip is favoured by order.
      for (let column = 0; column < SWAY_COLUMNS; column++) {
        // How fast this strip's rail point moves, in bitmap pixels per second.
        const railSpeed = ((column + 0.5) / SWAY_COLUMNS) * this.width * this.railRate;
        const gust = 0.6 + 0.4 * Math.sin(t * 0.37 + this.phase[column] * 2);
        const base = column * SWAY_NODES;
        const side = column === 0 ? base : base - SWAY_NODES;
        const other = column === last ? base : base + SWAY_NODES;
        for (let node = 0; node < SWAY_NODES; node++) {
          const index = base + node;
          const x = this.offset[index];
          const above = node === 0 ? 0 : this.offset[index - 1];
          const below = node === SWAY_NODES - 1 ? x : this.offset[index + 1];
          const wind =
            breeze *
            BREEZE *
            gust *
            Math.sin(t * (1.1 + 0.002 * this.stiffness[column]) + this.phase[column] + 0.9 * node);
          this.push[index] =
            -this.stiffness[column] * x +
            COUPLING * (above + below - 2 * x) +
            NEIGHBOUR * (this.offset[side + node] + this.offset[other + node] - 2 * x) -
            DAMPING * this.speed[index] +
            (wind - RAIL_DRAG * railSpeed) * this.lag(node);
        }
      }
      for (let index = 0; index < this.offset.length; index++) {
        this.speed[index] += this.push[index] * h;
        // Soft limit, so a hard yank never tears the cloth.
        this.offset[index] = limit * Math.tanh((this.offset[index] + this.speed[index] * h) / limit);
      }
    }
    this.time += dt;
  }

  // Lower points trail further behind the rail than the ones near it.
  private lag(node: number) {
    return 0.35 + (0.65 * (node + 1)) / SWAY_NODES;
  }

  // Sideways shift of every strip at height `v` (0 rail .. 1 hem), blended smoothly between neighbours.
  sampleRow(v: number, out: Float32Array) {
    const at = Math.max(0, Math.min(1, v)) * SWAY_NODES;
    const upper = Math.min(SWAY_NODES, Math.floor(at)); // 0 is the pinned rail point
    const lower = Math.min(SWAY_NODES, upper + 1);
    const t = at - upper;
    for (let column = 0; column < SWAY_COLUMNS; column++) {
      const base = column * SWAY_NODES;
      const a = upper === 0 ? 0 : this.offset[base + upper - 1];
      const b = this.offset[base + lower - 1];
      const raw = a + (b - a) * t;
      // Neighbouring strips share their movement, so the cloth stays one piece.
      out[column] = raw;
    }
    this.smooth(out);
  }

  private smooth(out: Float32Array) {
    let previous = out[0];
    for (let column = 0; column < SWAY_COLUMNS - 1; column++) {
      const current = out[column];
      out[column] = 0.25 * previous + 0.5 * current + 0.25 * out[column + 1];
      previous = current;
    }
  }
}
