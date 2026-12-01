// Maco plant engine: plant definitions are plain data, renderPlant() turns one into an SVG string.
// Frame 160x200. Soil line at y=150, pot from y=145 to 197 (pots live in ./pots.js).
// state: { growth: days of progress (engine days), wilt: 0..1, uid: unique id prefix }
//
// Ported from the approved design engine (plants.js, Nov 18 2026). Kept as plain JS, close to
// the source, so later drawing rounds can be synced in with a small diff. Types: ./engine.d.ts.
// Left out of the app: monstera, bougainvillea and bonsai (not approved yet), and the pot code.

/* eslint-disable @typescript-eslint/no-unused-vars -- keep unused drawing helpers in sync with Maco */
import { mimosaCreepingLayout, mimosaPointAt, mimosaStemPath, mimosaStemProgress } from './mimosaLayout.js';
import { NASTURTIUM_FULL_DAYS, nasturtiumBody } from './nasturtiumArt.js';
import { OVER_POT, POT_STYLES, plantInPot, plantLayers } from './pots.js';
import { pearlBody, sugarCandyBody } from './succulentArt.js';
import { venusFlytrapBody } from './venusFlytrapArt.js';

const OX = 80, OY = 150;
const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rad = (d) => (d * Math.PI) / 180;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hexToRgb(c) {
  c = c.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16));
}
function mix(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// Wilting: colors drift toward a dry khaki-grey.
const DRY = '#A6A27F';
const wiltColor = (c, w) => (w > 0 ? mix(c, DRY, w * 0.5) : c);

function rot([x, y], deg) {
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const P = (p) => `${r1(p[0])} ${r1(p[1])}`;

// Smooth curve through points (Catmull-Rom -> cubic Bezier).
function smooth(pts, closed = false) {
  const n = pts.length;
  const get = (i) => (closed ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${P(pts[0])}`;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${P(c1)} ${P(c2)} ${P(p2)}`;
  }
  return d + (closed ? ' Z' : '');
}

// Size of leaf i at a given growth: appears at i*every days, reaches full size `grow` days later.
// Growth is continuous, so every single drop makes the newest leaves a little bigger.
function leafSize(g, i, every, grow) {
  const appear = i * every;
  if (g < appear) return 0;
  return clamp(0.42 + (0.58 * (g - appear)) / grow);
}
const fullAt = (count, every, grow) => (count - 1) * every + grow;

// ---------- snake plant ----------
function snakeLeaf(slot, s, wilt, c, seed, uid, i) {
  const r = rng(seed);
  const L = slot.len * (0.35 + 0.65 * s);
  const W = slot.w * (0.65 + 0.35 * s);
  const lean = slot.a + Math.sign(slot.a || 1) * wilt * 16;
  const bend = slot.bend + Math.sign(slot.a || 1) * wilt * 0.12;
  const ph = r() * 6, ph2 = r() * 6, waves = 1.2 + r() * 0.8;
  const n = 18, left = [], right = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const y = -L * t;
    const cx = bend * L * t * t + Math.sin(t * Math.PI * 2 * waves + ph) * 1.1 * clamp((W - 9) / 5);
    let prof;
    if (t < 0.1) prof = 0.72 + 2.8 * t;
    else if (t < 0.72) prof = 1 + 0.07 * Math.sin(t * 9 + ph2);
    else prof = Math.pow((1 - t) / 0.28, 0.8) * (1 + 0.07 * Math.sin(0.72 * 9 + ph2));
    const w = (W / 2) * prof;
    left.push([cx - w, y]);
    right.push([cx + w, y]);
  }
  const outline = smooth([...right, ...left.slice(0, -1).reverse()], true);
  const inner = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    const shrink = clamp(1 - 1.6 / (W / 2));
    const mx = (left[k][0] + right[k][0]) / 2, hw = ((right[k][0] - left[k][0]) / 2) * shrink;
    inner.push([mx, left[k][1], hw]);
  }
  const innerPath = smooth([...inner.map((q) => [q[0] + q[2], q[1]]), ...inner.slice(0, -1).reverse().map((q) => [q[0] - q[2], q[1]])], true);
  // Irregular wavy cross bands, clipped to the leaf.
  const clip = `${uid}s${i}`;
  let bands = '';
  let y = -L * 0.05;
  while (y > -L * 0.95) {
    const th = 1 + r() * 2.4;
    const tilt = (r() - 0.5) * 3;
    const amp = 0.6 + r() * 1.2, fr = 0.5 + r() * 0.5, pp = r() * 6;
    const xs = [-W, -W / 2, 0, W / 2, W + 8];
    const topE = xs.map((x) => [x, y + tilt * (x / W) + Math.sin(x * fr + pp) * amp]);
    const botE = xs.map((x) => [x, y + th + tilt * (x / W) + Math.sin(x * fr + pp + 1.3) * amp * 0.8]).reverse();
    const col = r() < 0.72 ? c.band : c.bandLight;
    bands += `<path d="${smooth(topE)} L${P(botE[0])} ${smooth(botE).slice(1).replace(/^[^C]*/, '')} Z" fill="${wiltColor(col, wilt)}"/>`;
    y -= (5 + r() * 8) * (0.7 + 0.3 * s);
  }
  const base = wiltColor(c.leaf[i % c.leaf.length], wilt);
  return `<g transform="translate(${r1(OX + slot.x)} ${OY}) rotate(${r1(lean)})">
<defs><clipPath id="${clip}"><path d="${innerPath}"/></clipPath></defs>
<path d="${outline}" fill="${wiltColor(c.edge, wilt)}"/>
<path d="${innerPath}" fill="${base}"/>
<g clip-path="url(#${clip})">${bands}</g>
</g>`;
}

function renderSnake(def, st) {
  const { growth: g, wilt, uid } = st;
  let out = '';
  const extras = [];
  const full = fullAt(def.leaves.length, def.every, def.grow);
  // Pup: a small new plant at the pot edge once the main plant is full.
  if (g > full + 2) {
    const s = clamp((g - full - 2) / 4);
    def.pup.forEach((slot, k) => extras.push(snakeLeaf({ ...slot, len: slot.len * (0.5 + 0.5 * s) }, 0.6, wilt, def.colors, 900 + k, uid, 50 + k)));
  }
  def.leaves.forEach((slot, i) => {
    const s = leafSize(g, i, def.every, def.grow);
    if (s > 0) out += snakeLeaf(slot, s, wilt, def.colors, 17 + i * 31, uid, i);
  });
  return out + extras.join('');
}

// ---------- pilea ----------
// Pilea leaf: a soft oval, a hint of a point at the tip and a shallow dip at the base (slightly heart-like).
function pileaLeafPath(rx, ry, cy) {
  const pts = [];
  for (let k = 0; k < 24; k++) {
    const th = (k / 24) * Math.PI * 2, c = Math.cos(th);
    const rr = 1 + 0.08 * Math.pow(Math.max(0, c), 6) - 0.13 * Math.pow(Math.max(0, -c), 7);
    pts.push([Math.sin(th) * rx * rr, cy - c * ry * rr]);
  }
  return smooth(pts, true);
}
function pileaPlant(def, g, wilt, x0, maxLeaves, scale, seedBase) {
  const c = def.colors;
  const count = Math.min(maxLeaves, Math.floor(g / def.every) + 1);
  const H = (14 + 4.8 * (count - 1) + 4 * clamp((g % def.every) / def.every)) * scale;
  const top = [OX + x0 + 2 * scale, OY - H];
  const stemPt = (h) => [OX + x0 + 2 * scale * (h / H) * (h / H), OY - h];
  const back = [], front = [];
  for (let i = 0; i < count; i++) {
    const s = leafSize(g, i, def.every, def.grow);
    const phi = rad(i * 137.5 + seedBase);
    const lateral = Math.sin(phi), depth = Math.cos(phi);
    const rel = count > 1 ? (count - 1 - i) / (count - 1) : 0; // 1 = oldest
    const attachH = Math.max(6 * scale, H - (count - 1 - i) * 4.8 * scale);
    const at = stemPt(attachH);
    let ang = lateral * (22 + 68 * rel) + wilt * Math.sign(lateral || 1) * 35;
    const pl = def.pl * scale * (0.45 + 0.55 * s) * (0.55 + 0.45 * Math.abs(lateral)) * (0.7 + 0.3 * rel);
    const end = add(at, rot([0, -pl], ang));
    const ctrl = add(at, rot([0, -pl * 0.6], ang * 0.6));
    const R = def.r * scale * (0.4 + 0.6 * s);
    const col = wiltColor(c.leaf[i % c.leaf.length], wilt);
    const ry = R * (0.92 + 0.12 * Math.abs(lateral));
    const svg = `<path d="M${P(at)} Q${P(ctrl)} ${P(end)}" stroke="${wiltColor(c.stem, wilt)}" stroke-width="${r1((0.6 + 0.5 * rel + 0.03 * count) * scale + 0.3)}" fill="none" stroke-linecap="round"/>
<g transform="translate(${P(end)}) rotate(${r1(ang * 0.8)})"><path d="${pileaLeafPath(R * 0.9, ry, -R * 0.55)}" fill="${col}"/>
<circle cx="0" cy="${r1(-R * 0.4)}" r="${r1(Math.max(0.7, R * 0.11))}" fill="${wiltColor(c.dot, wilt)}"/></g>`;
    (depth < -0.3 ? back : front).push(svg);
  }
  const stem = `<path d="M${OX + x0} ${OY} Q${P([OX + x0, OY - H * 0.6])} ${P(top)}" stroke="${wiltColor(c.stem, wilt)}" stroke-width="${r1((1.3 + 0.16 * count) * scale)}" fill="none" stroke-linecap="round"/>`;
  return back.join('') + stem + front.join('');
}
function renderPilea(def, st) {
  // Shoots come up from the roots right next to the main stem, so the plant fills out into one bush.
  // Shoots with back: true are drawn behind the main plant, the others in front of it.
  const shoot = (p) => {
    const pg = st.growth - p.after;
    return pg > 0 ? pileaPlant(def, pg, st.wilt, p.x, p.leaves, p.scale, p.seed) : '';
  };
  return def.shoots.filter((p) => p.back).map(shoot).join('') +
    pileaPlant(def, st.growth, st.wilt, 0, def.n, 1, 0) +
    def.shoots.filter((p) => !p.back).map(shoot).join('');
}

// ---------- mimosa (cây mắc cỡ) ----------
// Sample the curves of the main stem and its laterals.
function mimosaStemPts(def, si, wilt) {
  const st = def.stems[si];
  let o, a0, w0;
  if (st.from !== undefined) {
    const par = mimosaStemPts(def, st.from, wilt);
    const at = stemAt(par, st.at);
    o = at.pt; a0 = at.ang + st.a; w0 = 0;
  } else { o = [OX + st.x, OY]; a0 = st.a; }
  const pts = [o], angs = [a0];
  let p = o, ang = a0;
  const curl = st.curl * (1 + wilt * 0.6); // a thirsty bush droops more
  for (let k = 0; k < st.len + 12; k++) {
    ang += st.curl2 !== undefined ? curl + (st.curl2 - st.curl) * Math.min(1, k / st.len) : curl;
    p = add(p, rot([0, -1], ang));
    pts.push(p); angs.push(ang);
  }
  return { pts, angs, len: st.len };
}
function stemAt(sp, h) {
  const i = clamp(h, 0, sp.pts.length - 1.001);
  const k = Math.floor(i), f = i - k;
  const a = sp.pts[k], b = sp.pts[k + 1];
  return { pt: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], ang: sp.angs[k] + (sp.angs[k + 1] - sp.angs[k]) * f };
}
// Tapered stem as one filled shape: wide at the base, a fine rounded tip.
function taperedStem(sp, L, wBase, stepSize = 6) {
  const n = Math.max(4, Math.round(L / stepSize));
  const left = [], right = [];
  for (let k = 0; k <= n; k++) {
    const h = (L * k) / n;
    const { pt, ang } = stemAt(sp, h);
    // max(0, ..): (L * n) / n can land a hair above L, and a negative base gives NaN (fix not in plants.js yet).
    const w = 0.28 + (wBase - 0.28) * Math.pow(Math.max(0, 1 - h / L), 0.85);
    const nr = rot([w / 2, 0], ang);
    left.push([pt[0] - nr[0], pt[1] - nr[1]]);
    right.push([pt[0] + nr[0], pt[1] + nr[1]]);
  }
  const tip = stemAt(sp, L + 0.6).pt;
  return smooth([...left, tip, ...right.reverse()], true);
}
// Rounded oblong leaflet: both ends get sideways control points, so the tip is round, not pointed.
function leafletPath(bp, ld, len, w) {
  const nr = [-ld[1] * w, ld[0] * w];
  const lt = add(bp, [ld[0] * len, ld[1] * len]);
  const c = (p, sn, kn, kl) => P([p[0] + sn * nr[0] * kn + ld[0] * len * kl, p[1] + sn * nr[1] * kn + ld[1] * len * kl]);
  return `M${P(bp)} C${c(bp, 1, 0.9, 0.12)} ${c(lt, 1, 1.15, -0.04)} ${P(lt)} C${c(lt, -1, 1.15, -0.04)} ${c(bp, -1, 0.9, 0.12)} ${P(bp)}Z`;
}
function mimosaLeaf(def, leaf, pt, s, { close, dry }, index) {
  const c = def.colors;
  // Only wilting lowers the petiole; folding at night or on a touch just closes the leaflets.
  const pa = leaf.bearing + dry * leaf.wiltLean;
  const pl = 9.5 * (0.5 + 0.5 * s) * leaf.size;
  const pe = add(pt, rot([0, -pl], pa));
  const n = leaf.n;
  // The pinnae radiate in pairs from the petiole tip, with a shorter outer pair.
  const pinnae = n === 4
    ? [{ angle: -108, length: 0.75 }, { angle: -30, length: 1.12 },
      { angle: 24, length: 1.03 }, { angle: 97, length: 0.82 }]
    : [{ angle: -27, length: 1 }, { angle: 32, length: 0.93 }];
  const variation = (index % 5 - 2) * 3;
  const pinL = (n === 4 ? 14 : 16) * leaf.size * (0.45 + 0.55 * s);
  const g = (0.5 + 0.5 * s) * leaf.size;
  // Each compound leaf has its own pair of tones (upper/lower leaflet rows); the newest leaves are the lightest.
  const pal = s < 0.85 ? c.leaves[3] : c.leaves[index % 3];
  let a = '', b = '', rib = `M${P(pt)} L${P(pe)}`;
  for (const pinna of pinnae) {
    const da = pa + (pinna.angle + variation) * (1 - 0.9 * close);
    const length = pinL * pinna.length;
    const dir = rot([0, -1], da);
    const tip = add(pe, [dir[0] * length * 0.96, dir[1] * length * 0.96]);
    rib += ` M${P(pe)} L${P(tip)}`;
    const m = 10;
    for (let k = 0; k < m; k++) {
      const t = 0.1 + (k / (m - 1)) * 0.88;
      const bp = add(pe, [dir[0] * length * t, dir[1] * length * t]);
      // Biggest leaflets in the lower middle, getting smaller toward the tip so the pinna ends round.
      const size = t < 0.35 ? 0.72 + 0.28 * (t / 0.35) : 1 - 0.38 * Math.pow((t - 0.35) / 0.63, 1.3);
      const len = 4.1 * g * size;
      const w = 0.82 * g * (0.75 + 0.25 * size) * (1 - close * 0.5);
      const open = t > 0.7 ? 66 - 40 * Math.pow((t - 0.7) / 0.28, 1.5) : 66;
      for (const sd of [1, -1]) {
        const la = da + sd * (open - close * (open - 8));
        const path = leafletPath(bp, rot([0, -1], la), len, w);
        if (sd === 1) a += path; else b += path;
      }
    }
  }
  return `<path d="${rib}" stroke="${wiltColor(c.rib, dry)}" stroke-width="${r1(0.55 * leaf.size)}" fill="none" stroke-linecap="round"/>
<path d="${a}" fill="${wiltColor(pal[0], dry)}"/><path d="${b}" fill="${wiltColor(pal[1], dry)}"/>`;
}
function mimosaFlower(def, { stem, at, bearing }, stage) {
  const c = def.colors;
  const pt = mimosaPointAt(stem, at);
  const end = add(pt, rot([0, -10], bearing));
  const elbow = add(pt, rot([0, -6], bearing - Math.sign(bearing) * 10));
  let out = `<path d="M${P(pt)} Q${P(elbow)} ${P(end)}" stroke="${c.stem}" stroke-width="0.8" fill="none" stroke-linecap="round"/>`;
  if (stage === 0) {
    out += `<circle cx="${r1(end[0])}" cy="${r1(end[1])}" r="2.6" fill="${c.bud}"/><circle cx="${r1(end[0] - 0.7)}" cy="${r1(end[1] - 0.8)}" r="1.1" fill="${c.flower}"/>`;
    return out;
  }
  const R = stage === 1 ? 4.2 : 7.2;
  const nF = stage === 1 ? 26 : 52;
  const r = rng(Math.round(pt[0] * 7 + pt[1]));
  let fil = '', tips = '';
  for (let k = 0; k < nF; k++) {
    const a = (k / nF) * 360 + r() * 8;
    const rr = R * (0.8 + r() * 0.2);
    const d = rot([0, -1], a);
    const p1 = add(end, [d[0] * rr, d[1] * rr]);
    const p0 = add(end, [d[0] * rr * 0.86, d[1] * rr * 0.86]);
    fil += `M${P(end)} L${P(p1)}`;
    tips += `M${P(p0)} L${P(p1)}`;
  }
  out += `<path d="${fil}" stroke="${c.flower}" stroke-width="0.4" stroke-linecap="round"/>
<path d="${tips}" stroke="${c.tip}" stroke-width="0.75" stroke-linecap="round"/>
<circle cx="${r1(end[0])}" cy="${r1(end[1])}" r="${stage === 1 ? 1.6 : 2.2}" fill="${c.core}"/>`;
  return out;
}

function renderMimosa(def, st) {
  const dry = st.wilt * 0.8;
  const folding = { dry, close: Math.max(dry, st.leafClosure) };
  const progress = Object.fromEntries(def.stems.map((stem) =>
    [stem.id, mimosaStemProgress(stem, st.growth)]));

  // Draw each approved stem as its own tapered shape. Side stems start inside the parent.
  let out = def.stems.map((stem) => {
    const reach = progress[stem.id];
    if (reach <= 0.001) return '';
    return `<path d="${mimosaStemPath(stem, reach)}" fill="${wiltColor(stem.color, dry)}"/>`;
  }).join('');

  // Bark streaks appear only on the part of a stem that has grown.
  const barkMarks = (tone) => def.bark.flatMap(({ stem, ...marks }) => marks[tone]
    .filter(([at]) => progress[stem.id] > at + 0.4).map(([, path]) => path)).join('');
  const darkBark = barkMarks('dark'), lightBark = barkMarks('light');
  if (darkBark) out += `<path d="${darkBark}" fill="${wiltColor(def.colors.bark, dry)}"/>`;
  if (lightBark) out += `<path d="${lightBark}" fill="${wiltColor(def.colors.barkLight, dry)}"/>`;

  const prickles = def.prickles
    .filter(([stem, at]) => progress[stem.id] > at + 0.2)
    .map(([, , path]) => path).join('');
  if (prickles) out += `<path d="${prickles}" fill="${wiltColor(def.colors.prickle, dry)}"/>`;

  def.leaves.forEach((leaf, index) => {
    if (st.growth < leaf.t || progress[leaf.stem.id] < leaf.at) return;
    const size = clamp(0.42 + 0.58 * (st.growth - leaf.t) / def.grow);
    const pt = mimosaPointAt(leaf.stem, leaf.at);
    const touched = touchClosure(leaf, pt, st.touches);
    const leafFolding = touched > 0
      ? { dry, close: Math.max(folding.close, touched) }
      : folding;
    out += mimosaLeaf(def, leaf, pt, size, leafFolding, index);
  });

  const full = mimosaFull(def);
  def.flowers.forEach((flower, index) => {
    const age = st.growth - full - index * def.flowerEvery;
    if (age >= 0) out += mimosaFlower(def, flower, age < 1 ? 0 : age < 2 ? 1 : 2);
  });
  return out;
}
// How far a touch folds one leaf. A touch spreads outward as `radius` grows, so the leaves nearest
// the finger fold first and their neighbours follow, then all of them reopen as `amount` falls.
const TOUCH_EDGE = 10;
function touchClosure(leaf, pt, touches) {
  if (!touches?.length) return 0;
  // Measure from the middle of the compound leaf, not from where it joins the stem.
  const reach = 9.5 * leaf.size;
  const centre = add(pt, rot([0, -reach], leaf.bearing));
  let closure = 0;
  for (const { x, y, radius, amount } of touches) {
    const distance = Math.hypot(centre[0] - x, centre[1] - y);
    closure = Math.max(closure, amount * clamp((radius + TOUCH_EDGE - distance) / TOUCH_EDGE));
  }
  return closure;
}
const mimosaFull = (def) => Math.max(...def.leaves.map((l) => l.t)) + def.grow;

// ---------- shared helpers for the new plants ----------
const pathAt = (d, x, y, ang, fill) => `<path d="${d}" transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})" fill="${fill}"/>`;
// Oval leaf with a soft point, base at the origin, pointing up.
const ovateLeaf = (L, W) => `M0 0 C${r1(W * 0.55)} ${r1(-L * 0.1)} ${r1(W * 0.6)} ${r1(-L * 0.58)} 0 ${r1(-L)} C${r1(-W * 0.6)} ${r1(-L * 0.58)} ${r1(-W * 0.55)} ${r1(-L * 0.1)} 0 0Z`;
// Leaves timed along stems (for stem plants): one entry per node, appear day = t0 + h * rate.
function stemNodes(stems, gap, start, pairs) {
  const list = [];
  stems.forEach((s, si) => {
    let k = 0;
    for (let h = s.from !== undefined ? start * 0.6 : start; h < s.len - 2; h += gap) {
      list.push({ stem: si, h, k, side: k % 2 ? 1 : -1, t: s.t0 + h * s.rate, reward: !!s.reward, pair: pairs });
      k++;
    }
  });
  return list;
}
function stemLengths(def, vis, tipExtra) {
  return def.stems.map((stm, si) => {
    let L = 0;
    def.nodes.forEach((nd, i) => { if (nd.stem === si && vis[i] > 0) L = Math.max(L, nd.h + tipExtra * (0.4 + 0.6 * vis[i])); });
    return Math.min(L, stm.len + 6);
  });
}
const nodeSize = (def, g, nd) => (g < nd.t ? 0 : clamp(0.42 + (0.58 * (g - nd.t)) / def.grow));
const stemFull = (def) => Math.max(...def.nodes.filter((n) => !n.reward).map((n) => n.t)) + def.grow;
const stemAllGrown = (def) => Math.max(...def.nodes.map((n) => n.t)) + def.grow;

// ---------- echeveria (sen đá) ----------
// Spoon-shaped leaf: narrow base, widest near the top, short soft point.
const spoonLeaf = (L, W) => `M0 0 C${r1(W * 0.28)} ${r1(-L * 0.08)} ${r1(W * 0.56)} ${r1(-L * 0.4)} ${r1(W * 0.5)} ${r1(-L * 0.64)} C${r1(W * 0.44)} ${r1(-L * 0.8)} ${r1(W * 0.14)} ${r1(-L * 0.88)} 0 ${r1(-L)} C${r1(-W * 0.14)} ${r1(-L * 0.88)} ${r1(-W * 0.44)} ${r1(-L * 0.8)} ${r1(-W * 0.5)} ${r1(-L * 0.64)} C${r1(-W * 0.56)} ${r1(-L * 0.4)} ${r1(-W * 0.28)} ${r1(-L * 0.08)} 0 0Z`;
// A rosette seen from slightly above: leaves on a 137.5° spiral, young ones upright in the
// centre, old ones opening flat and turning from mint to dusty lavender.
// Succulents start with a few small leaves, grow in size first, and only then add leaves.
function succulentGrowth(def, g, maxN) {
  const start = Math.min(def.startN, maxN);
  const added = g < def.addStart ? 0 : Math.floor((g - def.addStart) / def.every) + 1;
  const count = Math.min(maxN, start + added);
  const size = (i) => (i < start ? 1 : leafSize(g - def.addStart, i - start, def.every, def.grow));
  const scale = 0.4 + 0.6 * clamp(g / def.scaleDays);
  return { count, size, scale };
}
const succulentFull = (def) => Math.max(def.scaleDays, def.addStart + (def.n - def.startN - 1) * def.every + def.grow);
function rosette(def, cx, cy, g, scale0, wilt, seed, maxN) {
  const c = def.colors;
  const sg = succulentGrowth(def, g, maxN);
  const count = sg.count, scale = scale0 * sg.scale;
  const items = [];
  for (let i = 0; i < count; i++) {
    const s = sg.size(i);
    const a = count > 1 ? ((count - 1 - i) / (count - 1)) * Math.min(1, (count + 4) / maxN) : 0;
    const phi = rad(i * 137.5 + seed);
    const el = rad(80 - 58 * Math.pow(a, 0.8) - wilt * 10);
    const L = def.L * scale * (0.35 + 0.65 * s) * (0.5 + 0.5 * a);
    const W = def.W * scale * (0.45 + 0.55 * s) * (0.62 + 0.38 * a);
    const r0 = 1.2 * a * scale;
    const b3 = [Math.cos(phi) * r0, 0, Math.sin(phi) * r0];
    const d3 = [Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi)];
    const t3 = add3(b3, d3, L), m3 = add3(b3, d3, L * 0.5);
    const B = projP(b3).p, T = projP(t3).p;
    let dx = T[0] - B[0], dy = T[1] - B[1];
    const lp = Math.hypot(dx, dy) || 0.01;
    const Lp = Math.max(L * 0.42, lp); // never edge-on
    const ang = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const pal = c.leaves;
    const idx = Math.min(pal.length - 1, Math.floor(a * pal.length * 0.999));
    // Neighbouring leaves alternate lighter and deeper so the rosette never reads as one colour.
    const col = wiltColor(i % 3 === 0 ? mix(pal[idx], '#ffffff', 0.22) : i % 3 === 1 ? pal[idx] : mix(pal[idx], '#2E5A55', 0.14), wilt);
    items.push({ depth: projP(m3).depth, svg: pathAt(spoonLeaf(Lp, W), cx + B[0], cy + B[1], ang, col) });
  }
  items.sort((p, q) => p.depth - q.depth);
  return items.map((it) => it.svg).join('');
}
// Rosettes are seen a little more from above than the other plants, so the spiral reads.
const RPITCH = rad(34);
function projP(v) {
  return { p: [v[0], -(v[1] * Math.cos(RPITCH) - v[2] * Math.sin(RPITCH))], depth: v[2] * Math.cos(RPITCH) + v[1] * Math.sin(RPITCH) };
}
const add3 = (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k];
function echeveriaStalk(def, t, wilt) {
  const c = def.colors;
  const grow = clamp(t / 2.5);
  if (grow <= 0) return '';
  const base = [OX + 10, OY - 8];
  const pts = [base, [OX + 18, OY - 10 - 30 * grow], [OX + 28, OY - 10 - 50 * grow], [OX + 40, OY - 10 - 50 * grow + 6 * grow]];
  let out = `<path d="${smooth(pts)}" stroke="${wiltColor(c.stalk, wilt)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  // Little bracts along the stalk, then coral bells hanging from the arching tip.
  const bells = Math.round(1 + 4 * clamp((t - 1) / 3));
  for (let k = 0; k < bells; k++) {
    const q = 0.5 + k * 0.13;
    const i = Math.min(2, Math.floor(q * 3)), f = q * 3 - i;
    const p = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f];
    const open = clamp(t - 1.5 - k * 0.5);
    const L = 4.2, W = 2.6 + 1.2 * open;
    out += pathAt(`M-0.6 0 L0.6 0 C${r1(W * 0.55)} ${r1(L * 0.2)} ${r1(W * 0.6)} ${r1(L * 0.75)} ${r1(W * 0.42)} ${r1(L)} L${r1(-W * 0.42)} ${r1(L)} C${r1(-W * 0.6)} ${r1(L * 0.75)} ${r1(-W * 0.55)} ${r1(L * 0.2)} -0.6 0Z`, p[0], p[1] + 0.5, 0, wiltColor(c.bell, wilt));
    if (open > 0.3) out += pathAt(`M${r1(-W * 0.42)} ${r1(L)} L${r1(W * 0.42)} ${r1(L)} L${r1(W * 0.3)} ${r1(L + 1.3)} L${r1(-W * 0.3)} ${r1(L + 1.3)}Z`, p[0], p[1] + 0.5, 0, c.bellTip);
  }
  return out;
}
function renderEcheveria(def, st) {
  const g = st.growth;
  const full = succulentFull(def);
  let out = '';
  // Reward 1: an arching stalk of coral bells. Reward 2: baby rosettes ("hen and chicks").
  out += echeveriaStalk(def, g - full - def.flowerAfter, st.wilt);
  def.pups.forEach((p, k) => {
    const pg = g - full - p.after;
    if (pg > 0) out += rosette(def, OX + p.x, OY - 2, Math.min(pg, 6), p.scale, st.wilt, 40 + k * 70, 9);
  });
  out += rosette(def, OX, OY - 3, g, 1, st.wilt, 0, def.n);
  return out;
}

// ---------- aloe (nha đam) ----------
function aloeLeaf(def, i, count, s, wilt, cx, cy, scale) {
  const c = def.colors, n = def.n;
  const r = rng(31 + i * 13);
  const a = count > 1 ? ((count - 1 - i) / (count - 1)) * Math.min(1, (count + 2) / n) : 0;
  const phi = rad(i * 137.5 + 15);
  const tilt0 = 7 + 46 * Math.pow(a, 1.1) + wilt * 16 + (r() - 0.5) * 6;
  // Leaves near the core curve inward over the centre; only the old outer leaves bow outward.
  const bend = -24 + 58 * a + wilt * 14;
  const L = def.L * scale * (0.4 + 0.6 * s) * (0.78 + 0.22 * a);
  const W = def.W * scale * (0.5 + 0.5 * s);
  const N = 10, mid = [];
  let p3 = [Math.cos(phi) * 2.5 * scale, 0, Math.sin(phi) * 2.5 * scale];
  let depth = 0;
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    mid.push(proj3(p3).p);
    if (k === N / 2) depth = proj3(p3).depth;
    const tilt = tilt0 + bend * t * t;
    p3 = add3(p3, dir3(tilt, phi), L / N);
  }
  const left = [], right = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N;
    const q = mid[Math.min(N, k + 1)], o = mid[Math.max(0, k - 1)];
    let tx = q[0] - o[0], ty = q[1] - o[1];
    const tl = Math.hypot(tx, ty) || 1;
    tx /= tl; ty /= tl;
    const w = (W / 2) * (t < 0.1 ? 0.82 + 1.8 * t : Math.pow((1 - t) / 0.9, 0.95));
    left.push([cx + mid[k][0] - ty * w, cy + mid[k][1] + tx * w]);
    right.push([cx + mid[k][0] + ty * w, cy + mid[k][1] - tx * w]);
  }
  const tip = [cx + mid[N][0], cy + mid[N][1]];
  const outline = smooth([...left.slice(0, N), tip, ...right.slice(0, N).reverse()], true);
  const pal = c.leaves;
  const col = wiltColor(pal[(i * 3) % pal.length], wilt);
  // Small pale teeth along both edges, and a few pale flecks (fixed solid colours).
  let teeth = '', dots = '';
  for (let k = 2; k < N - 1; k++) {
    for (const [side, sg] of [[left, -1], [right, 1]]) {
      const p = side[k], q = side[k + 1];
      const ex = q[0] - p[0], ey = q[1] - p[1];
      const nx = -ey * sg, ny = ex * sg;
      const nl = Math.hypot(nx, ny) || 1;
      const b1 = [p[0] + ex * 0.2, p[1] + ey * 0.2], b2 = [p[0] + ex * 0.6, p[1] + ey * 0.6];
      const tp = [p[0] + ex * 0.75 + (nx / nl) * 1.3 * scale, p[1] + ey * 0.75 + (ny / nl) * 1.3 * scale];
      teeth += `M${P(b1)} L${P(tp)} L${P(b2)}Z`;
    }
  }
  if (a > 0.15) {
    for (let k = 0; k < 7; k++) {
      const t = 0.15 + r() * 0.6, kk = Math.floor(t * N);
      const lr = r() * 2 - 1;
      const m = [cx + mid[kk][0], cy + mid[kk][1]];
      const w = (W / 2) * Math.pow((1 - t) / 0.9, 0.95) * 0.7 * lr;
      const q = mid[Math.min(N, kk + 1)];
      const ang = (Math.atan2(q[0] - mid[kk][0], -(q[1] - mid[kk][1])) * 180) / Math.PI;
      const pp = add(m, rot([w, 0], ang));
      dots += `<ellipse cx="${r1(pp[0])}" cy="${r1(pp[1])}" rx="${r1(1.1 * scale)}" ry="${r1(0.55 * scale)}" transform="rotate(${r1(ang)} ${r1(pp[0])} ${r1(pp[1])})" fill="${wiltColor(c.fleck, wilt)}"/>`;
    }
  }
  return { depth, svg: `<path d="${teeth}" fill="${wiltColor(c.tooth, wilt)}"/><path d="${outline}" fill="${col}"/>${dots}` };
}
function aloePlant(def, g, wilt, cx, scale0, maxN) {
  const sg = succulentGrowth(def, g, maxN);
  const items = [];
  for (let i = 0; i < sg.count; i++) {
    const s = sg.size(i);
    if (s > 0) items.push(aloeLeaf(def, i, sg.count, s, wilt, cx, OY, scale0 * sg.scale));
  }
  items.sort((p, q) => p.depth - q.depth);
  return items.map((it) => it.svg).join('');
}
function aloeSpike(def, t, wilt) {
  const c = def.colors;
  const grow = clamp(t / 3);
  if (grow <= 0) return '';
  const H = 104 * grow;
  const x0 = OX - 2, top = [x0 + 6, OY - 10 - H];
  let out = `<path d="M${x0} ${OY - 8} Q${x0 + 1} ${r1(OY - 10 - H * 0.6)} ${P(top)}" stroke="${wiltColor(c.spike, wilt)}" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  // Raceme of hanging tubular flowers, buds at the top.
  const nF = Math.round(3 + 11 * clamp((t - 1) / 3));
  for (let k = 0; k < nF; k++) {
    const q = k / 14;
    const y = top[1] + 4 + (1 - q) * 30 * grow;
    const x = top[0] - 0.4 * (1 - q) * 4;
    const sd = k % 2 ? 1 : -1;
    const open = clamp(t - 1.5 - (nF - k) * 0.12);
    const L = 6.5 + 2 * open;
    const ang = sd * (24 + 22 * (1 - q));
    out += pathAt(`M-1.1 0 L1.1 0 L1.4 ${r1(L * 0.85)} Q0 ${r1(L * 1.05)} -1.4 ${r1(L * 0.85)}Z`, x, y, ang, wiltColor(k > nF - 4 ? c.bud : c.flower, wilt));
  }
  return out;
}
function renderAloe(def, st) {
  const g = st.growth;
  const full = succulentFull(def);
  let out = '';
  def.pups.forEach((p, k) => {
    const pg = g - full - p.after;
    if (pg > 0) out += aloePlant(def, Math.min(pg, 8), st.wilt, OX + p.x, p.scale, 5);
  });
  out += aloePlant(def, g, st.wilt, OX, 1, def.n);
  return out;
}

// ---------- silver dollar eucalyptus (bạch đàn lá tròn) ----------
// Round, silvery leaves in opposite pairs; every other pair is turned toward us, so it reads narrower.
const roundLeaf = (R) => pileaLeafPath(R * 0.96, R, -R * 0.93);
function renderEucalyptus(def, st) {
  const g = st.growth, c = def.colors;
  const sps = def.stems.map((_, si) => mimosaStemPts(def, si, st.wilt * 0.4));
  const vis = def.nodes.map((nd) => nodeSize(def, g, nd));
  const Ls = stemLengths(def, vis, 6);
  let stems = '', leaves = [];
  def.stems.forEach((stm, si) => {
    const L = Ls[si];
    if (L <= 0) return;
    const grown = clamp(L / stm.len);
    stems += taperedStem(sps[si], L, stm.from !== undefined ? 1.1 + 0.5 * grown : 1.6 + 1.6 * grown);
  });
  def.nodes.forEach((nd, i) => {
    const s = vis[i];
    if (s <= 0) return;
    const sp = sps[nd.stem], stm = def.stems[nd.stem];
    const { pt, ang } = stemAt(sp, nd.h);
    const near = nd.h / stm.len; // leaves get smaller toward the tip
    const R = def.R * (0.4 + 0.6 * s) * (1 - 0.42 * near) * (stm.from !== undefined ? 0.85 : 1);
    const turned = nd.k % 2 === 1;
    const droop = st.wilt * 25;
    for (const sd of [-1, 1]) {
      const la = ang + sd * (turned ? 38 : 72 + droop);
      const tone = c.leaves[(i * 2 + (sd > 0 ? 1 : 0) + nd.stem) % c.leaves.length];
      const col = wiltColor(s < 0.8 ? c.young : tone, st.wilt);
      const d = turned ? pileaLeafPath(R * 0.62, R, -R * 0.93) : roundLeaf(R);
      leaves.push({ z: turned && sd > 0 ? 1 : 0, svg: pathAt(d, pt[0], pt[1], la, col) +
        (R > 4 && !turned ? `<path d="M0 -1 L0 ${r1(-R * 1.25)}" transform="translate(${r1(pt[0])} ${r1(pt[1])}) rotate(${r1(la)})" stroke="${wiltColor(c.vein, st.wilt)}" stroke-width="0.45" stroke-linecap="round"/>` : '') });
    }
  });
  const back = leaves.filter((l) => l.z === 0).map((l) => l.svg).join('');
  const front = leaves.filter((l) => l.z === 1).map((l) => l.svg).join('');
  return back + `<path d="${stems}" fill="${wiltColor(c.stem, st.wilt)}"/>` + front;
}

// ---------- rose (hoa hồng) ----------
function roseLeaf(def, pt, ang, side, s, wilt, i) {
  const c = def.colors;
  const pa = ang + side * (48 + wilt * 30);
  const pl = 13 * (0.5 + 0.5 * s);
  const dir = rot([0, -1], pa);
  const end = add(pt, [dir[0] * pl, dir[1] * pl]);
  const young = s < 0.75;
  const col = wiltColor(young ? c.young : c.leaves[i % c.leaves.length], wilt);
  const L = 9 * (0.45 + 0.55 * s), W = 5.8 * (0.45 + 0.55 * s);
  let out = `<path d="M${P(pt)} L${P(end)}" stroke="${wiltColor(c.stem, wilt)}" stroke-width="0.7" stroke-linecap="round"/>`;
  // Five leaflets: two pairs along the petiole and one at the tip.
  for (const [t, off, k] of [[0.35, 62, 0.8], [0.7, 54, 0.9]]) {
    const p = add(pt, [dir[0] * pl * t, dir[1] * pl * t]);
    for (const sd of [-1, 1]) out += pathAt(ovateLeaf(L * k, W * k), p[0], p[1], pa + sd * off, col);
  }
  out += pathAt(ovateLeaf(L, W), end[0], end[1], pa, col);
  return out;
}
function roseFlower(def, x, y, ang, size, stage, wilt) {
  const c = def.colors;
  const s = size;
  const w = (col) => wiltColor(col, wilt * 0.8);
  let g = '';
  if (stage === 0) {
    g = `<path d="M0 0 C${r1(s * 0.32)} ${r1(-s * 0.2)} ${r1(s * 0.28)} ${r1(-s * 0.7)} 0 ${r1(-s * 0.95)} C${r1(-s * 0.28)} ${r1(-s * 0.7)} ${r1(-s * 0.32)} ${r1(-s * 0.2)} 0 0Z" fill="${w(c.petal)}"/>`;
    g += [-1, 1].map((sd) => `<path d="M0 0 C${r1(sd * s * 0.3)} ${r1(-s * 0.1)} ${r1(sd * s * 0.36)} ${r1(-s * 0.45)} ${r1(sd * s * 0.2)} ${r1(-s * 0.7)} C${r1(sd * s * 0.16)} ${r1(-s * 0.4)} ${r1(sd * s * 0.08)} ${r1(-s * 0.15)} 0 0Z" fill="${c.sepal}"/>`).join('');
  } else {
    const k = stage === 1 ? 0.78 : 1;
    const R = s * 0.55 * k;
    const cy = -R * 0.95;
    // Back ring of petals (darkest), the cup of front petals (lightest), and the curled centre.
    if (stage === 2) for (const a of [-70, -25, 25, 70]) g += pathAt(`M0 0 C${r1(R * 0.75)} ${r1(-R * 0.2)} ${r1(R * 0.7)} ${r1(-R * 1.05)} 0 ${r1(-R * 1.08)} C${r1(-R * 0.7)} ${r1(-R * 1.05)} ${r1(-R * 0.75)} ${r1(-R * 0.2)} 0 0Z`, 0, cy + R * 0.25, a, w(c.back));
    g += `<ellipse cx="0" cy="${r1(cy - R * 0.1)}" rx="${r1(R * 0.82)}" ry="${r1(R * 0.62)}" fill="${w(c.back)}"/>`;
    g += `<ellipse cx="0" cy="${r1(cy - R * 0.18)}" rx="${r1(R * 0.56)}" ry="${r1(R * 0.36)}" fill="${w(c.petal)}"/>`;
    g += `<path d="M${r1(-R * 0.3)} ${r1(cy - R * 0.2)} C${r1(-R * 0.2)} ${r1(cy - R * 0.45)} ${r1(R * 0.3)} ${r1(cy - R * 0.42)} ${r1(R * 0.26)} ${r1(cy - R * 0.16)} C${r1(R * 0.2)} ${r1(cy - R * 0.02)} ${r1(-R * 0.1)} ${r1(cy - R * 0.04)} ${r1(-R * 0.04)} ${r1(cy - R * 0.22)}" stroke="${w(c.swirl)}" stroke-width="${r1(R * 0.1)}" fill="none" stroke-linecap="round"/>`;
    // The front cup: two overlapping petals wrapping the bloom.
    g += `<path d="M${r1(-R * 0.95)} ${r1(cy - R * 0.1)} C${r1(-R * 0.9)} ${r1(cy + R * 0.7)} ${r1(R * 0.2)} ${r1(cy + R * 0.95)} ${r1(R * 0.35)} ${r1(cy + R * 0.55)} C${r1(R * 0.05)} ${r1(cy + R * 0.25)} ${r1(-R * 0.4)} ${r1(cy + R * 0.05)} ${r1(-R * 0.95)} ${r1(cy - R * 0.1)}Z" fill="${w(c.light)}"/>`;
    g += `<path d="M${r1(R * 0.95)} ${r1(cy - R * 0.1)} C${r1(R * 0.9)} ${r1(cy + R * 0.7)} ${r1(-R * 0.1)} ${r1(cy + R * 0.92)} ${r1(-R * 0.3)} ${r1(cy + R * 0.62)} C${r1(R * 0.0)} ${r1(cy + R * 0.32)} ${r1(R * 0.45)} ${r1(cy + R * 0.02)} ${r1(R * 0.95)} ${r1(cy - R * 0.1)}Z" fill="${w(c.petal)}"/>`;
    g += [-1, 1].map((sd) => `<path d="M0 0 C${r1(sd * R * 0.5)} ${r1(R * 0.05)} ${r1(sd * R * 0.75)} ${r1(-R * 0.15)} ${r1(sd * R * 0.9)} ${r1(-R * 0.05)} C${r1(sd * R * 0.6)} ${r1(-R * 0.35)} ${r1(sd * R * 0.3)} ${r1(-R * 0.3)} 0 0Z" fill="${c.sepal}"/>`).join('');
  }
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})">${g}</g>`;
}
function renderRose(def, st) {
  const g = st.growth, c = def.colors;
  const sps = def.stems.map((_, si) => mimosaStemPts(def, si, st.wilt));
  const vis = def.nodes.map((nd) => nodeSize(def, g, nd));
  const Ls = stemLengths(def, vis, 7);
  let stems = '', thorns = '', leaves = '';
  def.stems.forEach((stm, si) => {
    const L = Ls[si];
    if (L <= 0) return;
    const grown = clamp(L / stm.len);
    stems += taperedStem(sps[si], L, (stm.wk || 1) * (stm.from !== undefined ? 1.2 + 0.4 * grown : 1.8 + 1.4 * grown));
    let sd = 1;
    for (let h = 8; h < L - 8; h += 7.5) {
      const { pt, ang } = stemAt(sps[si], h);
      const b = add(pt, rot([0.7 * sd, 0], ang));
      thorns += `M${P(add(b, rot([0, -0.9], ang)))} L${P(add(b, rot([sd * 1.8, -1.6], ang)))} L${P(add(b, rot([0, 0.9], ang)))}Z`;
      sd = -sd;
    }
  });
  def.nodes.forEach((nd, i) => {
    if (vis[i] <= 0) return;
    const { pt, ang } = stemAt(sps[nd.stem], nd.h);
    leaves += roseLeaf(def, pt, ang, nd.side, vis[i], st.wilt, i);
  });
  let flowers = '';
  const full = stemFull(def);
  def.flowers.forEach((fl, j) => {
    const sg = bloomStage((g - full - j * def.flowerEvery) / 1.2);
    if (sg < 0 || Ls[fl.stem] <= 0) return;
    const L = Ls[fl.stem];
    const { pt, ang } = stemAt(sps[fl.stem], L - 1);
    flowers += roseFlower(def, pt[0], pt[1], ang * 0.5, fl.size, sg, st.wilt);
  });
  return `<path d="${stems}" fill="${wiltColor(c.stem, st.wilt)}"/><path d="${thorns}" fill="${wiltColor(c.thorn, st.wilt)}"/>` + leaves + flowers;
}

// ---------- jasmine (hoa lài) ----------
function jasmineFlower(def, x, y, ang, size, stage, wilt) {
  const c = def.colors, s = size;
  if (stage === 0) {
    return pathAt(`M0 0 C${r1(s * 0.22)} ${r1(-s * 0.2)} ${r1(s * 0.2)} ${r1(-s * 0.7)} 0 ${r1(-s * 0.9)} C${r1(-s * 0.2)} ${r1(-s * 0.7)} ${r1(-s * 0.22)} ${r1(-s * 0.2)} 0 0Z`, x, y, ang, wiltColor(c.bud, wilt)) +
      pathAt(`M0 0.6 C${r1(s * 0.2)} 0 ${r1(s * 0.24)} ${r1(-s * 0.18)} 0 ${r1(-s * 0.26)} C${r1(-s * 0.24)} ${r1(-s * 0.18)} ${r1(-s * 0.2)} 0 0 0.6Z`, x, y, ang, c.calyx);
  }
  const k = stage === 1 ? 0.7 : 1;
  const petal = (L, W) => `M0 0 C${r1(W * 0.6)} ${r1(-L * 0.15)} ${r1(W * 0.62)} ${r1(-L * 0.85)} 0 ${r1(-L)} C${r1(-W * 0.62)} ${r1(-L * 0.85)} ${r1(-W * 0.6)} ${r1(-L * 0.15)} 0 0Z`;
  let g = '';
  // Two rings of soft round petals: the back ring a shade deeper so the white flower reads on a light wall.
  for (let q = 0; q < 6; q++) g += pathAt(petal(s * 0.55 * k, s * 0.42 * k), x, y, ang + q * 60 + 30, wiltColor(c.back, wilt));
  for (let q = 0; q < 6; q++) g += pathAt(petal(s * 0.48 * k, s * 0.38 * k), x, y, ang + q * 60, wiltColor(c.petal, wilt));
  g += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(s * 0.1)}" fill="${c.center}"/>`;
  return g;
}
function renderJasmine(def, st) {
  const g = st.growth, c = def.colors;
  const sps = def.stems.map((_, si) => mimosaStemPts(def, si, st.wilt));
  const vis = def.nodes.map((nd) => nodeSize(def, g, nd));
  const Ls = stemLengths(def, vis, 6);
  let stems = '', leaves = '';
  def.stems.forEach((stm, si) => {
    const L = Ls[si];
    if (L > 0) stems += taperedStem(sps[si], L, (stm.wk || 1) * (stm.from !== undefined ? 1 + 0.4 * clamp(L / stm.len) : 1.5 + 1.2 * clamp(L / stm.len)));
  });
  def.nodes.forEach((nd, i) => {
    const s = vis[i];
    if (s <= 0) return;
    const { pt, ang } = stemAt(sps[nd.stem], nd.h);
    const L = def.leafL * (0.4 + 0.6 * s), W = def.leafW * (0.4 + 0.6 * s);
    for (const sd of [-1, 1]) {
      const col = wiltColor(s < 0.8 ? c.young : c.leaves[(i + (sd > 0 ? 1 : 0)) % c.leaves.length], st.wilt);
      const la = ang + nd.angleOffset + sd * (52 + (nd.k % 2) * 10 + st.wilt * 30);
      const base = add(pt, rot([0, -1.6], la));
      leaves += `<path d="M${P(pt)} L${P(base)}" stroke="${wiltColor(c.stem, st.wilt)}" stroke-width="0.6"/>` + pathAt(ovateLeaf(L, W), base[0], base[1], la, col) +
        (s > 0.6 ? `<path d="M0 -0.5 L0 ${r1(-L * 0.8)}" transform="translate(${r1(base[0])} ${r1(base[1])}) rotate(${r1(la)})" stroke="${wiltColor(c.vein, st.wilt)}" stroke-width="0.4" stroke-linecap="round"/>` : '');
    }
  });
  // Flowers are scattered through the bush in the leaf axils; each cluster opens one flower, then its buds.
  let flowers = '';
  const full = stemFull(def);
  def.flowers.forEach((fl, j) => {
    const L = Ls[fl.stem];
    if (L <= 0 || fl.h > L) return;
    const { pt, ang } = stemAt(sps[fl.stem], Math.min(L, fl.h) - 0.5);
    for (let q = 0; q < fl.n; q++) {
      const sg = bloomStage((g - full - j * def.flowerEvery - q * 1.1) / 1.2);
      if (sg < 0) continue;
      const fa = ang + fl.side * 40 + (q - (fl.n - 1) / 2) * 34;
      const p = add(pt, rot([0, -(4 + q * 1.5)], fa));
      const size = q === 0 ? fl.size : fl.size * 0.75;
      flowers += `<path d="M${P(pt)} L${P(p)}" stroke="${wiltColor(c.stem, st.wilt)}" stroke-width="0.6"/>` + jasmineFlower(def, p[0], p[1], fa, size, sg, st.wilt);
    }
  });
  return `<path d="${stems}" fill="${wiltColor(c.stem, st.wilt)}"/>` + leaves + flowers;
}

// ---------- lotus on land (sen) ----------
function lotusLeaf(def, x, y, R, tilt, col, wilt, rolled, ryk = 0.36, index = 0) {
  const c = def.colors;
  if (rolled) {
    // A young leaf still rolled up like a scroll.
    // Two flat blocks: the rolled blade and the inner edge of the scroll a shade lighter.
    return pathAt(`M0 0 C${r1(R * 0.34)} ${r1(-R * 0.25)} ${r1(R * 0.3)} ${r1(-R * 1.05)} ${r1(R * 0.06)} ${r1(-R * 1.45)} C${r1(-R * 0.16)} ${r1(-R * 1.05)} ${r1(-R * 0.3)} ${r1(-R * 0.25)} 0 0Z`, x, y, tilt, wiltColor(c.young, wilt)) +
      pathAt(`M${r1(R * 0.02)} ${r1(-R * 0.2)} C${r1(R * 0.14)} ${r1(-R * 0.5)} ${r1(R * 0.14)} ${r1(-R * 1.0)} ${r1(R * 0.06)} ${r1(-R * 1.4)} C${r1(R * 0.02)} ${r1(-R * 1.0)} ${r1(-R * 0.02)} ${r1(-R * 0.5)} ${r1(R * 0.02)} ${r1(-R * 0.2)}Z`, x, y, tilt, wiltColor(c.vein, wilt));
  }
  const ry = R * (ryk + wilt * 0.12);
  const [lean, sag, phase] = [
    [0.14, 0.29, 0.3], [0, 0, 0], [-0.10, 0.12, 2.1], [0.06, 0.16, 3.3],
    [-0.16, 0.35, 4.5], [0.03, 0.11, 1.6], [0, 0, 0],
    [0.12, 0.17, 5.6], [0, 0, 0], [0, 0, 0], [-0.08, 0.25, 2.7],
  ][index] ?? [0, 0, 0];

  // Each outline has a few deliberately placed crests and dips, with the rest of its edge quiet.
  const rimFolds = [
    [[0.62, 0.063, 0.43], [1.38, -0.045, 0.39], [2.43, 0.062, 0.47]],
    [],
    [[0.76, 0.064, 0.5], [1.68, -0.053, 0.46], [2.57, 0.045, 0.51]],
    [[3.99, 0.049, 0.52], [5.2, -0.036, 0.42], [5.96, 0.046, 0.43]],
    [[0.25, 0.059, 0.48], [1.02, -0.05, 0.35], [1.77, 0.059, 0.53]],
    [[1.87, 0.048, 0.51], [2.75, -0.034, 0.5]],
    [],
    [[4.1, 0.042, 0.52], [5.15, -0.045, 0.45]],
    [], [],
    [[0.54, 0.054, 0.49], [1.4, -0.048, 0.38], [2.29, 0.069, 0.54]],
  ][index] ?? [];
  const surfacePoint = (angle, distance = 1) => {
    const x = Math.cos(angle);
    const y = Math.sin(angle);
    let fold = 0;
    for (const [where, height, width] of rimFolds) {
      const delta = Math.acos(clamp(Math.cos(angle - where), -1, 1));
      if (delta < width) fold += height * (1 + Math.cos(delta * Math.PI / width)) * 0.5;
    }
    const contour = 1 + 0.031 * Math.sin(angle * 3 + phase) + fold;
    const rimLift = fold * 0.9;
    const offset = distance * distance;
    return [
      R * (x * contour * distance + lean * y * offset),
      ry * (y * contour * distance + (rimLift + sag * x * x) * offset + y * x * lean * offset),
    ];
  };
  const hub = [R * 0.045 * Math.sin(phase), ry * (ryk > 0.5 ? -0.14 : 0.06)];
  const points = Array.from({ length: 28 }, (_, i) => surfacePoint(i * Math.PI * 2 / 28));
  const veinColor = mix(col, wiltColor(c.vein, wilt), 0.38);
  const veins = [0.09, 0.91, 1.76, 2.85, 3.63, 4.41, 5.16, 5.91].map((angle, i) => {
    const direction = angle + phase * 0.16;
    const control = surfacePoint(direction + 0.14 * Math.sin(i + phase), 0.46);
    const end = surfacePoint(direction, 0.81 + 0.09 * Math.sin(i * 2.35 + phase));
    const thickness = ry * (0.028 + 0.014 * (i % 3));
    return `M${P(hub)}Q${P([control[0], control[1] + thickness])} ${P(end)}Q${P([control[0], control[1] - thickness])} ${P(hub)}Z`;
  }).join('');
  // A narrow glimpse of the underside on the broad, shallow leaves facing the viewer.
  let edge = '';
  if ([0, 4, 10].includes(index)) {
    const front = points.slice(0, 15);
    const underside = front.map(([px, py], i) => [px, py + R * 0.042 * Math.sin(i * Math.PI / 14)]);
    const overlap = front.map(([px, py], i) => [px, py - R * 0.03 * Math.sin(i * Math.PI / 14)]);
    const undersideColor = mix(col, wiltColor('#365C36', wilt), 0.3);
    edge = `<path d="${smooth([...overlap, ...underside.reverse()], true)}" fill="${undersideColor}"/>`;
  }
  return `<g transform="translate(${P([x, y])}) rotate(${r1(tilt)})">${edge}<path d="${smooth(points, true)}" fill="${col}"/><path d="${veins}" fill="${veinColor}"/></g>`;
}

function lotusFlower(def, x, y, size, stage, wilt, seed = 1) {
  const c = def.colors, s = size;
  const jr = rng(seed), jit = () => (jr() - 0.5) * 10;
  const w = (col) => wiltColor(col, wilt * 0.7);
  const petal = (L, W) => `M0 0 C${r1(W * 0.62)} ${r1(-L * 0.2)} ${r1(W * 0.55)} ${r1(-L * 0.75)} 0 ${r1(-L)} C${r1(-W * 0.55)} ${r1(-L * 0.75)} ${r1(-W * 0.62)} ${r1(-L * 0.2)} 0 0Z`;
  if (stage === 0) {
    return pathAt(petal(s * 0.95, s * 0.62), x, y, 0, w(c.back)) + pathAt(petal(s * 0.9, s * 0.5), x, y, 6, w(c.petal)) +
      pathAt(`M0 0 C${r1(s * 0.3)} 0 ${r1(s * 0.32)} ${r1(-s * 0.22)} ${r1(s * 0.2)} ${r1(-s * 0.3)} L${r1(-s * 0.2)} ${r1(-s * 0.3)} C${r1(-s * 0.32)} ${r1(-s * 0.22)} ${r1(-s * 0.3)} 0 0 0Z`, x, y + 1, 0, c.sepal);
  }
  if (stage === 3) {
    // Seed pod after the petals fall: a flat-topped cone with seed holes.
    let d = `<path d="M${r1(x - s * 0.12)} ${r1(y)} L${r1(x - s * 0.42)} ${r1(y - s * 0.42)} Q${r1(x)} ${r1(y - s * 0.52)} ${r1(x + s * 0.42)} ${r1(y - s * 0.42)} L${r1(x + s * 0.12)} ${r1(y)}Z" fill="${w(c.pod)}"/>`;
    d += `<ellipse cx="${r1(x)}" cy="${r1(y - s * 0.44)}" rx="${r1(s * 0.42)}" ry="${r1(s * 0.1)}" fill="${w(c.podTop)}"/>`;
    for (const dx of [-0.24, 0, 0.24]) d += `<circle cx="${r1(x + dx * s)}" cy="${r1(y - s * 0.44)}" r="${r1(s * 0.04)}" fill="${c.seed}"/>`;
    return d;
  }
  const spread = stage === 1 ? 0.66 : 1;
  const back = '#D87C9B', mid = '#E693AE', inner = '#F3B6C8';
  const near = '#FBD4DF', lower = '#F5B4C7';
  const blade = (length, width, turn) =>
    'M0 0C'+P([-width*.60,-length*.10])+' '+P([-width*.72,-length*.64])+' '+P([turn,-length])
    +'C'+P([width*.70+turn*.22,-length*.68])+' '+P([width*.61,-length*.11])+' 0 0Z';
  const draw = ([baseX,baseY,length,width,turn,angle,color]) =>
    pathAt(blade(length*s,width*s,turn*s),x+baseX*s*spread,y+baseY*s,angle*spread+jit()*.18,w(color));
  const farPetals = [
    [-.14,-.03,.78,.43,-.04,-67,back], [.13,-.02,.81,.45,.08,68,back],
    [-.10,-.08,.90,.47,-.03,-47,mid], [.10,-.07,.88,.51,.06,47,'#DF86A6'],
    [-.09,-.13,.86,.48,-.05,-24,back], [.02,-.14,.92,.46,.035,5,mid],
    [.12,-.11,.81,.44,.07,31,'#F5C3D2'],
    [-.11,-.035,.74,.51,-.08,-57,inner], [.11,-.02,.68,.49,.055,62,'#E597B1'],
  ];
  let art = farPetals.map(draw).join('');
  if (stage === 2) {
    const centerY = y - s * .37;
    art += '<ellipse cx="'+r1(x+s*.035)+'" cy="'+r1(centerY+s*.055)+'" rx="'+r1(s*.225)+'" ry="'+r1(s*.086)+'" fill="'+w(c.stamen)+'"/>';
    art += '<ellipse cx="'+r1(x+s*.035)+'" cy="'+r1(centerY)+'" rx="'+r1(s*.145)+'" ry="'+r1(s*.06)+'" fill="'+w(c.pod)+'"/>';
  }
  const frontPetals = stage === 1 ? [
    [-.09,.005,.75,.53,-.045,-32,near], [.095,.025,.66,.51,.038,37,'#F0ACC3'],
    [.03,.052,.49,.45,-.035,1,inner],
  ] : [
    [-.125,.03,.59,.51,-.054,-47,near], [.11,.048,.52,.47,.035,49,'#F0ACC3'],
    [.025,.08,.38,.40,.021,13,'#F7C5D5'],
  ];
  return art + frontPetals.map(draw).join('');
}
function renderLotus(def, st) {
  const g = st.growth, c = def.colors;
  const items = [];
  // The rhizome spreads under the whole pot, so each stalk rises nearly straight from its own spot.
  const stalk = (x, lean, h, wdt, bow) => {
    const base = [OX + x, OY + 1], top = [OX + x + lean, OY - h];
    const mid = [base[0] + lean * 0.35 + bow, OY - h * 0.55];
    return { top, svg: `<path d="M${P(base)} Q${P(mid)} ${P(top)}" stroke="${wiltColor(c.stalk, st.wilt)}" stroke-width="${wdt}" fill="none" stroke-linecap="round"/>` };
  };
  def.leaves.forEach((lf, i) => {
    const s = g < lf.t ? 0 : clamp(0.3 + (0.7 * (g - lf.t)) / def.grow);
    if (s <= 0) return;
    const droop = st.wilt * 0.18;
    const sk = stalk(lf.x, lf.lean * (1 + st.wilt), lf.h * (0.5 + 0.5 * s) * (1 - droop), 1.3, lf.bow || 0);
    const spread = [0.52, 0.16, 0.47, 0.27, 0.52, 0.16, 0.14, 0.18, 0, 0, 0.38][i];
    const R = lf.R * (0.45 + 0.55 * s) * (1 + spread * clamp((g - 1.2) / 8.8));
    const col = wiltColor(c.leaves[i % c.leaves.length], st.wilt);
    const tilt = lf.tilt + st.wilt * Math.sign(lf.tilt || 1) * 16;
    let leaf;
    if (s < 0.62 || lf.kind === 'rolled') leaf = lotusLeaf(def, sk.top[0], sk.top[1] + 1, lf.R * (0.7 + 0.3 * s), lf.lean * 1.5, col, st.wilt, true);
    else if (lf.kind === 'cup') leaf = lotusCup(def, sk.top[0], sk.top[1], R, tilt, i, st.wilt);
    else leaf = lotusLeaf(def, sk.top[0], sk.top[1], R, tilt, col, st.wilt, false, lf.ry, i);
    items.push({ z: lf.z, svg: sk.svg + leaf });
  });
  const full = Math.max(...def.leaves.filter((l) => l.kind !== 'rolled').map((l) => l.t)) + def.grow;
  def.flowers.forEach((fl, j) => {
    const t = g - full - fl.after;
    if (t < 0) return;
    let stage = fl.pod ? 3 : t < 1.2 ? 0 : t < 2.4 ? 1 : 2;
    if (fl.maxStage !== undefined) stage = Math.min(stage, fl.maxStage);
    const rise = clamp(0.6 + t / 3);
    const sk = stalk(fl.x, fl.lean, fl.h * rise, 1.5, fl.bow || 0);
    items.push({ z: fl.z, svg: sk.svg + `<g transform="rotate(${r1(fl.lean * 1.4)} ${r1(sk.top[0])} ${r1(sk.top[1])})">${lotusFlower(def, sk.top[0], sk.top[1], fl.size, stage, st.wilt, 5 + j * 11)}</g>` });
  });
  items.sort((a, b) => a.z - b.z);
  return items.map((it) => it.svg).join('');
}
// A cupped leaf seen from the side: the deeper underside below, the lighter upper surface inside the rim.
function lotusCup(def, x, y, R, tilt, i, wilt) {
  const c = def.colors;
  const top = wiltColor(c.leaves[(i + 1) % c.leaves.length], wilt);
  const under = mix(top, wiltColor('#365C36', wilt), 0.32);
  const vein = mix(top, wiltColor(c.vein, wilt), 0.39);
  const rise = i === 1 ? 0.03 : -0.07;
  const p = (x,y) => P([R*x,R*y]);
  const left = p(-1,-.40), right = p(.99,-.49+rise);
  const underside = 'M'+left+'C'+p(-.80,-.26)+' '+p(-.46,-.13)+' '+p(-.11,-.115)
    +'C'+p(.28,-.095)+' '+p(.76,-.23)+' '+right+'Z';
  const face = 'M'+left+'C'+p(-.80,-.60)+' '+p(-.62,-.65)+' '+p(-.37,-.61)
    +'C'+p(-.19,-.57)+' '+p(-.17,-.69)+' '+p(-.04,-.69)+'C'+p(.07,-.69)+' '+p(.15,-.62)+' '+p(.23,-.68+rise)
    +'C'+p(.53,-.74+rise)+' '+p(.82,-.62+rise)+' '+right
    +'C'+p(.81,-.35)+' '+p(.46,-.25)+' '+p(.23,-.24)
    +'C'+p(-.06,-.22)+' '+p(-.20,-.15)+' '+p(-.46,-.20)
    +'C'+p(-.70,-.23)+' '+p(-.91,-.31)+' '+left+'Z';
  const hub = p(.02,-.32);
  const veins = [[-.77,-.43],[-.49,-.55],[-.17,-.57],[.23,-.62+rise],[.54,-.59+rise],[.78,-.51+rise]]
    .map(([vx,vy], index) => 'M'+hub+'Q'+p(vx*.55,vy*.53-.09+(index%2)*.04)+' '+p(vx,vy)).join('');
  const base = add([x,y], rot([0,R*.115],tilt));
  return '<g transform="translate('+P(base)+') rotate('+r1(tilt)+')"><path d="'+underside+'" fill="'+under+'"/>'
    +'<path d="'+face+'" fill="'+top+'"/><path d="'+veins+'" fill="none" stroke="'+vein+'" stroke-width=".31" stroke-linecap="round"/></g>';
}

// ---------- shrub branching rule (rose, jasmine) ----------
// Real shrubs are not fans of evenly spaced stems. Canes come up from an uneven crown, have
// different ages (older = longer, thicker, leaning further), and lean independently of where
// they start, so they cross and overlap. Side branches come at irregular intervals, mostly in
// the upper part, alternating sides with skips; some bend back across the bush.
function shrubStems(sp) {
  const r = rng(sp.seed);
  const stems = [];
  for (let i = 0; i < sp.canes; i++) {
    const age = 1 - i / sp.canes; // the first canes are the oldest
    const x = (r() * 2 - 1) * sp.spread;
    const a = (r() * 2 - 1) * sp.lean * (0.35 + 0.65 * age);
    const len = sp.len * (0.5 + 0.5 * age) * (0.88 + r() * 0.24);
    const outward = Math.sign(a || (r() - 0.5));
    const curl = outward * (0.08 + r() * sp.arch) * (r() < 0.25 ? -0.7 : 1);
    stems.push({ x, a, curl, curl2: curl + (r() - 0.5) * sp.wiggle, len, wk: 0.7 + 0.5 * age, t0: i * sp.stagger + r() * 0.8, rate: sp.rate });
  }
  const nBase = stems.length;
  for (let si = 0; si < nBase; si++) {
    const p = stems[si];
    let h = p.len * (0.28 + r() * 0.2);
    let side = r() < 0.5 ? -1 : 1;
    while (h < p.len * 0.82 && stems.length < sp.maxStems) {
      if (r() < sp.branchChance) {
        const back = r() < 0.3 ? -1 : 1; // some laterals bend back across the bush
        stems.push({ from: si, at: h, a: side * (24 + r() * 36), curl: side * back * (0.15 + r() * 0.4), len: (p.len - h) * (0.4 + r() * 0.4), wk: 0.75, t0: p.t0 + h * p.rate + 1 + r() * 2, rate: sp.rate * 1.1 });
        side = -side;
      } else if (r() < 0.4) side = -side;
      h += sp.gap * (0.6 + r() * 0.9);
    }
  }
  return stems;
}

// ---------- definitions (data) ----------
const euStems = [
  { x: 0, a: 2, curl: 0.04, len: 106, t0: 0, rate: 0.13 },
  { x: 6, a: 16, curl: 0.2, len: 70, t0: 2, rate: 0.14 },
  { from: 0, at: 44, a: -40, curl: -0.3, len: 40, t0: 8, rate: 0.15 },
  { from: 0, at: 64, a: 38, curl: 0.3, len: 32, t0: 11, rate: 0.15 },
  { from: 1, at: 34, a: 34, curl: 0.25, len: 26, t0: 18, rate: 0.15, reward: true },
  { from: 0, at: 26, a: -46, curl: -0.35, len: 28, t0: 20, rate: 0.15, reward: true },
];
// Shape the main canes first, then turn the laterals into the gaps between them.
const roseStemLayout = [
  { x: -2.5, a: -22, curl: 0.16, curl2: 0.23 },
  { x: 2.8, a: 12, curl: 0.24, curl2: 0.12 },
  { x: 5.2, a: 30, curl: 0.45, curl2: 0.35 },
  { x: 8.5, a: -14, curl: -0.04, curl2: 0.07 },
  { x: -8.5, a: -35, curl: -0.33, curl2: -0.25 },
  { x: 0.7, a: 19, curl: 0.28, curl2: 0.2 },
  { a: -35, curl: -0.28 },
  { a: -45, curl: 0.2 },
  { a: 38, curl: 0.18 },
  { a: -30, curl: -0.18 },
  { a: 32, curl: 0.18 },
];
const roseStems = shrubStems({
  seed: 12, canes: 6, spread: 10, lean: 60, len: 92, arch: 0.55, wiggle: 0.4,
  stagger: 1.1, rate: 0.12, gap: 18, branchChance: 0.5, maxStems: 11,
}).map((stem, index) => ({ ...stem, ...roseStemLayout[index] }));

// Stagger the leaf positions without changing when they emerge.
const roseLeafOffsets = [
  [1, -2, 2, 0, -1, 2, 0], [2, 1, -2, 3, 1, 0], [-1, 2, 0, -2, 0],
  [2, -1, 1, -1, 0], [1, -2, 3, 0], [2, -2, 0], [1, 0], [2, 0], [-1, 0], [2, 0], [0],
];
const roseReversedLeafSides = new Set([1, 2, 4, 7, 10]);
const roseNodes = stemNodes(roseStems, 13, 12, false).map((node) => ({
  ...node,
  h: node.h + roseLeafOffsets[node.stem][node.k],
  side: roseReversedLeafSides.has(node.stem) ? -node.side : node.side,
}));

// Jasmine flowers sit in small clusters in the leaf axils all through the bush, plus some at the tips.
function jasmineFlowers(stems) {
  const r = rng(91), list = [];
  stems.forEach((st, si) => {
    for (let h = st.len * 0.35; h < st.len - 4; h += 10 + r() * 14) if (r() < 0.32) list.push({ stem: si, h, side: r() < 0.5 ? -1 : 1, n: 1 + Math.floor(r() * 1.7), size: 10 + r() * 3, order: r() });
    if (r() < 0.4) list.push({ stem: si, h: st.len, side: 0, n: 2, size: 12, order: r() });
  });
  return list.sort((p, q) => p.order - q.order);
}
// Lift the left and middle canes while leaving a lower branch spreading on the right.
const jasmineStemLayout = [
  { x: -4, a: -45, curl: 0.18, curl2: 0.25 },
  { x: 1, a: -10, curl: -0.09, curl2: 0.04 },
  { x: 5, a: 39, curl: 0.23, curl2: 0.14 },
  { x: -2, a: 22, curl: 0.1, curl2: 0.18 },
  { x: -8, a: -36, curl: -0.13, curl2: -0.04 },
  { x: 6, a: 7, curl: 0.19, curl2: 0.28 },
  { x: 0, a: -7, curl: 0.23, curl2: 0.19 },
  { a: -27, curl: -0.2 }, { a: 48, curl: 0.27 }, { a: 38, curl: 0.12 },
  { a: -43, curl: -0.35 }, { a: 38, curl: -0.32 }, { a: -46, curl: 0.21 },
  { a: -29, curl: 0.16 }, { a: 35, curl: -0.42 },
];
const jasStems = shrubStems({
  seed: 16, canes: 7, spread: 10, lean: 62, len: 86, arch: 0.55, wiggle: 0.5,
  stagger: 0.8, rate: 0.13, gap: 14, branchChance: 0.55, maxStems: 15,
}).map((stem, index) => ({ ...stem, ...jasmineStemLayout[index] }));

const jasmineLeafTwists = [-9, 7, 11, -6, 4, -12, 8];
const jasmineNodes = stemNodes(jasStems, 10.5, 11, true).map((node, index) => ({
  ...node,
  angleOffset: jasmineLeafTwists[(index + node.stem) % jasmineLeafTwists.length],
}));
const ADENIUM = {
  id: 'adenium', name: 'Desert rose (sứ Thái)', kind: 'adenium', seed: 33, pot: { shape: 'low', w: 92 },
  caudex: { h: 36, w: 54, lean: 2 },
  roots: [[-1, 11, 3.2, 5], [1, 13, 3.4, 6], [-0.5, 7, 2.6, 3], [0.55, 8, 2.8, 3.5], [0.1, 5, 2.2, 2]],
  branchGrow: 3, leavesPerTip: 11, leafEvery: 0.55, leafGrow: 2.5, leafL: 15, leafW: 7.4,
  branches: [
    { x: -2, a: -6, curl: 0.12, len: 36, w: 11, t0: 0 },
    { x: -6, a: -40, curl: 0.35, len: 26, w: 9, t0: 2.5 },
    { x: 6, a: 36, curl: -0.3, len: 30, w: 9, t0: 4.5 },
    { from: 0, at: 0.62, a: -32, curl: 0.4, len: 18, w: 5, t0: 7.5 },
    { from: 0, at: 0.72, a: 30, curl: -0.3, len: 16, w: 4.6, t0: 9.5 },
    { from: 1, at: 0.7, a: -22, curl: 0.5, len: 14, w: 4, t0: 11.5 },
    { from: 2, at: 0.62, a: 26, curl: -0.45, len: 16, w: 4.2, t0: 13 },
    { from: 2, at: 0.85, a: -26, curl: 0.2, len: 12, w: 3.6, t0: 14.5 },
  ],
  flowerEvery: 1,
  flowers: [
    { branch: 0, size: 11, tilt: 8 }, { branch: 2, size: 10.5, tilt: 22 }, { branch: 3, size: 10, tilt: -18 },
    { branch: 6, size: 9.5, tilt: 26 }, { branch: 1, size: 10, tilt: -24 }, { branch: 4, size: 9.5, tilt: 14 },
  ],
  colors: {
    bark: '#AD9A83', barkShade: '#A18E78', barkLight: '#B9A58D', root: '#9B8770', rootDeep: '#85735E', wrinkle: '#82715F', lenticel: '#B8A58F',
    leaves: ['#346A3C', '#407A45', '#508C4F', '#629F5A', '#79B167'], young: '#94C376', vein: '#E3EDC9',
    petal: '#E2508A', petalDeep: '#CF3C78', star: '#F7BFD3', throat: '#FFF6F2', veins: '#C2426F', eye: '#E9C46A', bud: '#C93A73', calyx: '#5E8F4E',
  },
};
const STEPHANIA = {
  id: 'stephania', name: 'Stephania (bình vôi)', kind: 'stephania', seed: 41, pot: { shape: 'low', w: 92 },
  // Tuber size, cork patches [x, y in units of the radius, size] and cracks [x, y, length].
  tuber: {
    w: 64, h: 36,
    patches: [[-0.5, -0.05, 1.1], [0.1, -0.5, 0.9], [-0.15, 0.4, 1], [0.32, 0.1, 0.8]],
    cracks: [[-0.6, -0.3, 0.3], [-0.25, 0.1, 0.35], [0.05, 0.55, 0.3], [-0.78, 0.2, 0.22], [0.3, -0.15, 0.22]],
  },
  gap: 8.5, petiole: 16, leafR: 9, leafGrowPx: 20,
  // Vines: start offset on the crown, start angle, segments [length, curl deg per px], width,
  // which way it leans (side), where leaves start, start day and days per px of growth.
  // The main vine cascades to the left; the shorter ones balance it to the right and up.
  stems: [
    { x: -1, a: 8, segs: [[7, -0.6], [16, -4.4], [22, -0.6], [36, -1.25]], w: 2.6, side: -1, leafFrom: 14, t0: 0, rate: 0.17 },
    { x: 2, a: 18, segs: [[8, 0.6], [14, 2.4], [18, 0.7]], w: 1.9, side: 1, leafFrom: 12, t0: 6, rate: 0.2 },
    { x: 0, a: -4, segs: [[10, 0.2], [12, -1.2]], w: 1.5, side: -1, leafFrom: 10, t0: 11, rate: 0.22 },
  ],
  berryEvery: 0.9,
  berries: [
    { stem: 0, h: 44, side: -1, n: 5 }, { stem: 0, h: 68, side: -1, n: 4 }, { stem: 1, h: 26, side: 1, n: 5 },
  ],
  colors: {
    bark: '#8E7A66', barkShade: '#796754', cork: '#9C8A75', corkDeep: '#82705C', crack: '#665646', lenticel: '#B2A28D',
    stem: '#93AD74', petiole: '#A2B884',
    leaves: ['#3F7746', '#4C874E', '#5C9A57', '#6FAC62', '#86BE70'], young: '#A2CF82', vein: '#E3EDC9',
    flower: '#E8DFA0', berryYoung: '#E9B44C', berry: '#E2632F', berryDeep: '#CC4E24',
  },
};
const TRIANGULARIS = {
  id: 'triangularis', name: 'Purple shamrock (Oxalis triangularis)', kind: 'triangularis', seed: 52, pot: { shape: 'low', w: 76 },
  n: 16, every: 1.05, grow: 4, leafR: 13, leafW: 1.5, petiole: 50, spread: 12,
  flowers: [
    { after: 0, x: -4, lean: -14, h: 76, size: 6, bow: -3, cluster: [[-4, -1, -30, 0.9], [3, -3, 20, 1], [0, -6, 0, 0.85]] },
    { after: 1.6, x: 5, lean: 16, h: 82, size: 6, bow: 3, cluster: [[-3, -3, -18, 1], [4, -1, 32, 0.9]] },
    { after: 3.2, x: 1, lean: 2, h: 88, size: 5.6, cluster: [[-3, -2, -24, 0.95], [3, -3, 22, 1], [0, -6, 0, 0.8]] },
  ],
  colors: {
    leaves: ['#4E2238', '#5E2A45', '#6F3452', '#80405F', '#924E6D'],
    petiole: ['#A8654A', '#B87557'],
    petals: ['#F6E3EC', '#EDD0DF'], bud: '#E7BCD2', throat: '#F4EBB0', veins: '#C98DB0', eye: '#C9D57A',
  },
};
const CHRISTIA = {
  id: 'christia', name: 'Swallowtail plant (Christia obcordata)', kind: 'christia', pot: { shape: 'low', w: 70 },
  every: 1.5, grow: 3, gap: 9.2, leafL: 15, leafW: 0.7, petiole: 6, stripes: 5, stripeGap: 0.17, stripeW: 0.04,
  sprayL: 16, sprayN: 6, flowerSize: 2.7,
  // Stems [x, leaves, scale, day it starts, lean at the top, spiral seed, bloom delay].
  stems: [{ x: 0, n: 13, scale: 1, after: 0, lean: 3, seed: 10, bloom: 0 }],
  colors: {
    leaves: ['#5C8A38', '#6C9A40', '#7DAA4A', '#90BA56', '#A4C964'],
    stripe: ['#5A3E2A', '#6B4A31'],
    stem: '#7F9A55',
    petals: ['#D2BEE6', '#A98CCB'], bud: '#9DB66A',
  },
};
const MAI = {
  id: 'mai', name: 'Mai blossom bonsai', kind: 'mai', seed: 61, pot: { shape: 'rect', w: 96 },
  trunk: {
    x: -2, w: 17, lift: 5, flare: 7, twist: 21, strandDrift: 0.06,
    // Roots [side and start offset, reach px, width, arch height, in front]: they leave the trunk's
    // flared foot, arch above the soil and dive in at the tips.
    roots: [[-1, 31, 8.4, 1.5], [1, 27, 7.8, 1], [-0.45, 16, 7, 0.5], [0.3, 9, 6.6, -1, 1]],
    // Grain bands [phase, tone, width share, from, to, lateral offset] follow the trunk.
    strands: [[0.8, 'barkLight', 0.27, 0.02, 0.68, -0.22], [2.4, 'barkShade', 0.23, 0.09, 0.87, 0.21]],
    creases: [[0.025, 0.62, 4.1]],
  },
  matureAt: 10, branchGrow: 1.5, padGrow: 3, padStart: 0.45, budStart: 3.4, leafL: 7.5, leafW: 0.4, sprayL: 11, budAt: 1.2, bloomAt: 2, spurGap: 7, flowerSize: 4.8, flowerBatch: 12, flowerShare: 0.78, lateBuds: 0.14,
  // Petal fall after the full bloom (engine growth: 7.4 is about day 15, 10.5 about day 22).
  drop: { from: 7.4, to: 10.5, share: 0.5, stay: 1.5, fall: 0.12, max: 90, petals: 2, spread: 42 },
  // Tết decorations (times in growth since the buds start): hung [kind, branch, place along it,
  // cord length, ...], and ingots on the soil [x from the trunk, size, time].
  deco: {
    hang: [
      { kind: 'crackers', branch: 10, t: 0.78, drop: 2.6, n: 8, size: 4.4, at: 1 },
      { kind: 'couplet', branch: 11, t: 0.78, drop: 2.4, len: 16, at: 1.8 },
      { kind: 'coins', branch: 8, t: 0.73, drop: 2.1, n: 3, at: 2.6 },
    ],
    ingots: [[-24, 1, 0.3], [21, 0.9, 1.4], [30, 0.75, 2.2]],
  },
  // Branch 0 is the trunk: segments [length px, curl deg per px]; negative curl turns left.
  branches: [
    // Trunk: an S-curve, leaning a little right before turning back over the base.
    { a: -16, segs: [[14, 2.6], [12, -0.2], [16, -3], [14, 1.6], [10, 1.2]], w: 17, tip: 3, t0: 0 },
    // Main branches: tiers getting shorter upward; tips rise so the crown gathers into one dome.
    // The two lowest reach out past the crown, with bare ends and small sprigs for decorations.
    { from: 0, at: 0.52, a: -62, segs: [[16, 0], [16, 0.5], [8, 0.9], [10, -3.4], [12, -0.6]], bare: 22, w: 6, tip: 1.3, t0: 0, sprays: 9 },
    { from: 0, at: 0.6, a: 74, segs: [[18, 0], [14, -0.3], [10, 3], [12, 0.6]], bare: 22, w: 5.4, tip: 1.3, t0: 0, sprays: 8 },
    { from: 0, at: 0.74, a: -50, segs: [[18, -0.2], [10, 0.5]], w: 4.4, tip: 1.2, t0: 0, sprays: 7 },
    { from: 0, at: 0.84, a: 56, segs: [[18, 0.2], [6, -0.4]], w: 4, tip: 1.2, t0: 0, sprays: 7 },
    { from: 0, at: 0.97, a: -18, segs: [[14, 0.3]], w: 3.4, tip: 1.1, t0: 0, sprays: 7 },
    { from: 0, at: 0.9, a: 22, segs: [[14, 0.2]], w: 3, tip: 1, t0: 0, sprays: 5 },
    // Secondary branches.
    { from: 1, at: 0.45, a: 46, segs: [[10, 1.2]], w: 2.6, tip: 1, t0: 0, sprays: 5 },
    { from: 2, at: 0.5, a: -44, segs: [[9, -1]], w: 2.4, tip: 1, t0: 0.5, sprays: 4 },
    { from: 1, at: 0.7, a: 30, segs: [[8, 0.4]], w: 2.2, tip: 1, t0: 1, sprays: 4 },
    { from: 2, at: 0.84, a: 30, segs: [[8, -0.8]], w: 2.1, tip: 1.05, t0: 0 },
    { from: 1, at: 0.86, a: -33, segs: [[8, 0.8]], w: 2.1, tip: 1.05, t0: 0 },
  ],
  colors: {
    bark: '#6E6155', barkShade: '#5C5046', barkLight: '#857A6D', barkDeep: '#4E443C', crease: '#43392F', twig: '#6E5A48',
    leaves: ['#2F6B3A', '#3B7B44', '#4A8B4E', '#5C9C59'], young: '#93643F', stalk: '#7E7044', copper: '#B4583A',
    petals: ['#D38C08', '#E3A20C', '#EFB515', '#F7C626', '#FBD650'], centre: '#EE9A1C', stamen: '#C9771A', bud: '#8FAE45', sepal: '#9A4A2C',
    red: '#C8262C', redDeep: '#A81E26', cord: '#B7222B', gold: '#E2AE2E', goldDeep: '#C8901A', goldLight: '#F4CD55', hole: '#8E5E12',
  },
};
// Higher leaf positions for the crown, above the lower forks of the visible wood.
const indianOakCrownBranches = [
  { a: -3, segs: [[8, 0.6], [14, 1.65], [18, -2.55]], w: 22, tip: 10, t0: 0 },
  { from: 0, at: 0.82, a: -57.1, segs: [[18, 0.6], [16, 0.5]], w: 7, tip: 1.6, t0: 0, rosettes: 5 },
  { from: 0, at: 0.9, a: -20.5, segs: [[20, 0.35], [14, 0.3]], w: 6.2, tip: 1.5, t0: 0, rosettes: 5 },
  { from: 0, at: 0.97, a: 11.3, segs: [[22, 0.15], [14, 0]], w: 5.8, tip: 1.4, t0: 0, rosettes: 5 },
  { from: 0, at: 0.97, a: 37.3, segs: [[22, -0.15], [12, 0]], w: 5.6, tip: 1.4, t0: 0, rosettes: 5 },
  { from: 0, at: 0.9, a: 55.5, segs: [[20, -0.35], [14, -0.3]], w: 6.2, tip: 1.5, t0: 0, rosettes: 5 },
  { from: 0, at: 0.82, a: 76.9, segs: [[18, -0.6], [16, -0.5]], w: 7, tip: 1.6, t0: 0, rosettes: 5 },
  { from: 1, at: 0.5, a: -40, segs: [[13, 0.3]], w: 2.8, tip: 1, t0: 0, rosettes: 3 },
  { from: 2, at: 0.55, a: 35, segs: [[10, 0]], w: 2.4, tip: 1, t0: 0, rosettes: 3 },
  { from: 3, at: 0.5, a: -30, segs: [[9, 0]], w: 2.4, tip: 1, t0: 0, rosettes: 3 },
  { from: 4, at: 0.5, a: 30, segs: [[9, 0]], w: 2.4, tip: 1, t0: 0, rosettes: 3 },
  { from: 5, at: 0.55, a: -35, segs: [[10, 0]], w: 2.4, tip: 1, t0: 0, rosettes: 3 },
  { from: 6, at: 0.5, a: 40, segs: [[13, -0.3]], w: 2.8, tip: 1, t0: 0, rosettes: 3 },
];

const INDIAN_OAK = {
  id: 'indian-oak', name: 'Indian oak bonsai', kind: 'indian-oak', seed: 73, pot: { shape: 'oval', w: 100 },
  trunk: {
    x: -1, w: 22, lift: 4, flare: 9, twist: 11,
    roots: [[-1, 34, 9, 1.2], [1, 31, 8.6, 1], [-0.4, 17, 7.4, 0.4], [0.35, 10, 7, -1, 1]],
    strands: [], creases: [],
    // Ribs [place across the trunk -0.5..0.5, tone, width share, from, to]: the trunk reads as a few
    // fused, muscle-like stems, lit from the left, instead of one block.
    ribs: [[-0.36, 'barkLight', 0.12, 0, 0.86], [-0.2, 'barkLight', 0.07, 0.18, 0.7], [-0.45, 'barkShade', 0.05, 0.04, 0.42],
      [-0.04, 'barkLight', 0.08, 0.06, 0.62], [0.06, 'barkShade', 0.05, 0.3, 0.82], [0.17, 'barkDeep', 0.035, 0.1, 0.55],
      [0.28, 'barkShade', 0.13, 0.02, 0.97], [0.41, 'barkDeep', 0.05, 0.12, 0.66], [-0.27, 'barkShade', 0.03, 0.5, 0.8],
      [-0.12, 'barkShade', 0.04, 0.72, 1], [0.1, 'barkLight', 0.06, 0.76, 1], [-0.34, 'barkLight', 0.08, 0.8, 1]],
  },
  // Ribs on the main branches [place across, + = upper side; tone; width share; from; to].
  branchRibs: [[0.26, 'barkLight', 0.22, 0, 0.62], [-0.3, 'barkShade', 0.2, 0, 0.72], [0.02, 'barkDeep', 0.07, 0.08, 0.42], [0.4, 'barkLight', 0.08, 0.2, 0.5]],
  matureAt: 10, branchGrow: 1, padGrow: 10, padStart: 0.35,
  leafL: 11, leafW: 0.46, twigL: 5, rosetteN: 7, yellowShare: 0.12,
  // Flower strings [place across the crown 0..1, length, start after full, sideways sway]; they repeat
  // every cycle.
  cycle: 8, stringGrow: 1, flowerGap: 2.6, openGap: 0.1, flowerLife: 1.6, puff: 4.2, groundStay: 1.6, groundMax: 40,
  strings: [
    { u: 0.08, len: 30, after: 0.0, sway: -2 }, { u: 0.62, len: 24, after: 0.45, sway: 2 }, { u: 0.3, len: 32, after: 0.9, sway: 1 },
    { u: 0.9, len: 22, after: 1.35, sway: -1 }, { u: 0.45, len: 28, after: 1.8, sway: -2 }, { u: 0.18, len: 26, after: 2.25, sway: 2 },
    { u: 0.78, len: 30, after: 2.7, sway: 1 }, { u: 0.38, len: 34, after: 3.15, sway: -1 }, { u: 0.97, len: 22, after: 3.6, sway: -2 },
    { u: 0.55, len: 28, after: 4.05, sway: 2 }, { u: 0.02, len: 24, after: 4.5, sway: 1 }, { u: 0.7, len: 30, after: 4.95, sway: -1 },
    { u: 0.24, len: 26, after: 5.4, sway: -2 }, { u: 0.85, len: 28, after: 5.85, sway: 2 },
  ],
  crownBranches: indianOakCrownBranches,
  branches: [
    { ...indianOakCrownBranches[0], a: -1, segs: [[16, 0.14], [24, -0.055]] },
    { ...indianOakCrownBranches[1], at: 0.69, a: -71, segs: [[21, 0.78], [16, 0.63]], w: 8 },
    { ...indianOakCrownBranches[2], at: 0.87, a: -38, segs: [[19, 0.3], [14, 0.25]] },
    { ...indianOakCrownBranches[3], at: 0.98, a: -13, segs: [[23, 0.19], [15, 0.02]] },
    { ...indianOakCrownBranches[4], at: 0.93, a: 13, segs: [[19, -0.17], [11, -0.06]] },
    { ...indianOakCrownBranches[5], at: 0.79, a: 38, segs: [[20, -0.2], [12, -0.26]] },
    { ...indianOakCrownBranches[6], at: 0.53, a: 68, segs: [[22, -0.64], [18, -0.86]], w: 9.2 },
    ...indianOakCrownBranches.slice(7),
  ],
  colors: {
    bark: '#7B7266', barkShade: '#70685D', barkLight: '#867D71', barkDeep: '#655D53', crease: '#4E463D', twig: '#6E6253',
    leaves: ['#2C6434', '#397640', '#48884B', '#5C9B56'], young: '#8FBF60', yellow: ['#B3B04A', '#C9BC55'],
    flowers: ['#B81F30', '#D02C40', '#E2475A'], heart: '#F4B6BE', calyx: '#8E8A52', bud: '#B07A64', stalk: '#7A3434',
  },
};
const PINE = {
  id: 'pine', name: 'Pine forest', kind: 'pine', seed: 41, pot: { shape: 'tray', w: 128 },
  trunk: { x: 0, lift: 4 },
  matureAt: 10, padStart: 0.55, padDensity: 4, needleL: 5, cycle: 6, candleLife: 3, candleL: 3.4, cones: 4, coneEvery: 1.4, coneSize: 0.72,
  // A small forest planting: trees of different heights on one slab, tallest near the middle and
  // in front, smaller ones toward the edges and the back. Each tree is [x from the centre, depth
  // (0 front .. 1 back), height, trunk width, lean, appears at (growth units)]; later trees come
  // up as saplings while the habit grows.
  trees: [
    { x: -9, z: 0.15, h: 122, w: 6.2, lean: 0, t0: 0 },
    { x: 7, z: 0.35, h: 104, w: 5, lean: 1, t0: 0 },
    { x: -27, z: 0.25, h: 88, w: 4.4, lean: -1.5, t0: 0 },
    { x: 26, z: 0.1, h: 78, w: 4, lean: 2, t0: 2.5 },
    { x: -3, z: 1, h: 84, w: 3.2, lean: 0.5, t0: 4 },
    { x: -45, z: 0.6, h: 62, w: 3.2, lean: -3, t0: 5.5 },
    { x: 44, z: 0.5, h: 58, w: 3, lean: 3, t0: 7 },
    { x: 16, z: 0.85, h: 66, w: 2.8, lean: 1, t0: 8.5 },
  ],
  colors: {
    // `bark` is the fissures' colour; the trunks are drawn in the plate tones, an olive grey-brown.
    bark: '#5C5944', twig: '#66634C', plateLight: '#8A8670', plate: '#7A775F', plateShade: '#6B6852', plateDeep: '#5E5B47',
    needleTones: ['#244F38', '#30613F', '#3F754A', '#558B57', '#6E9F62'], candle: '#D3DCA2',
    cone: '#8A5A33', coneLight: '#A87444', coneDeep: '#734A2A', coneShade: '#4E3420',
  },
};
const PEACH = {
  ...MAI,
  id: 'peach',
  name: 'Peach blossom bonsai',
  pot: { shape: 'ovalFeet', w: 96 },
  seed: 84,
  trunk: {
    x: -9, w: 13, lift: 4, flare: 4, twist: 24,
    roots: [[-1, 17, 5.4, -2], [1, 20, 5.8, -2], [0.3, 7, 4.6, -2.5, 1]],
    rootEnd: -1.8, rootTip: 0.75,
    strands: [[0.7, 'barkLight', 0.22, 0, 0.57], [4.4, 'barkShade', 0.23, 0.04, 0.76]],
    creases: [[0.07, 0.55, 3.6]],
    lenticels: [[0.23, -1.7, 1.7], [0.37, 1.35, 1.4], [0.53, -1.2, 1.2]],
  },
  branches: [
    // The trunk leans right, with two long ascending leaders splitting low.
    { a: 26, segs: [[18, -0.7], [19, 1.1], [20, -1.4], [15, -0.55]], w: 13, tip: 2.4, t0: 0, sprays: 5 },
    { from: 0, at: 0.34, a: -79, segs: [[17, 0.1], [18, 1.5], [22, -0.15]], w: 7, tip: 1.5, t0: 0, sprays: 7 },
    { from: 0, at: 0.53, a: 44, segs: [[13, -0.8], [21, -1.25], [14, -0.2]], w: 5.6, tip: 1.3, t0: 0, sprays: 6 },
    { from: 1, at: 0.6, a: -39, segs: [[13, 0.6], [13, 1.2]], w: 3.4, tip: 1, t0: 0.3, sprays: 4 },
    { from: 1, at: 0.63, a: 54, segs: [[14, -0.7], [16, 0.8]], w: 3.5, tip: 1, t0: 0, sprays: 4 },
    { from: 0, at: 0.73, a: -42, segs: [[17, 0.5], [14, 0.65]], w: 4.3, tip: 1.2, t0: 0.4, sprays: 5 },
    { from: 2, at: 0.62, a: 33, segs: [[11, -0.5], [12, -0.8]], w: 2.7, tip: 1, t0: 0.6, sprays: 4 },
    { from: 0, at: 0.94, a: 9, segs: [[19, -0.25]], w: 2.8, tip: 1, t0: 0.4, sprays: 5 },
  ],
  leafL: 11.8, leafW: 0.26, sprayL: 13, flowerStalk: 0.1,
  // Keep each bloom's petals and stamens together when blossoms overlap.
  flowerForm: 'doublePeach', flowerSize: 4.6, flowerShare: 0.61, lateBuds: 0.14, flowerBatch: 1,
  drop: { ...MAI.drop, spread: 34 },
  deco: {
    hang: [
      { kind: 'envelope', branch: 3, t: 0.68, drop: 5.3, len: 9, at: 3.65 },
      { kind: 'envelope', branch: 4, t: 0.58, drop: 5, len: 8, at: 3.75 },
      { kind: 'envelope', branch: 6, t: 0.77, drop: 5.4, len: 8.5, at: 3.75 },
    ],
    ingots: [],
  },
  colors: {
    ...MAI.colors,
    bark: '#75554B', barkShade: '#63453F', barkLight: '#8E6B61', barkDeep: '#543B36', crease: '#503832', twig: '#82594D', lenticel: '#806056',
    leaves: ['#39604A', '#497653', '#5C885B', '#779965'], young: '#849D5B', copper: '#A86753',
    petals: ['#BB4770', '#CF5B82', '#E4769C', '#ED8FB0', '#F5AECA'],
    innerPetal: '#C85581', centre: '#F9D29C', bud: '#D35C88', sepal: '#88444F',
  },
};

// Jewel orchid (lan lá gấm, Ludisia discolor): two creeping shoots of dark velvet leaves with
// rose-pink veins, then spikes of small white flowers. Coordinates are absolute in the frame.
const JEWEL = {
  id: 'jewel', name: 'Jewel orchid (lan lá gấm)', kind: 'jewel', pot: { shape: 'cube', w: 86 },
  matureAt: 10, grow: 2, bloomGrow: 2.4,
  // [blade x, y, angle, length, width/length, node x, node y, appears at]. The first leaf rests on the pot's rim.
  leaves: [
    [66, 145, 106, 44, 0.91, 69, 146, 0],
    [84, 140, -27, 35, 0.91, 85, 141, 0],
    [67, 136, -72, 39, 0.91, 68, 136, 0.2],
    [85, 127, 58, 45, 0.91, 87, 128, 0.6],
    [72, 127, -46, 45, 0.88, 71, 126, 2.6],
    [87, 122, 25, 38, 0.89, 88, 121, 4.4],
    [76, 115, 5, 42, 0.91, 75, 115, 6.4],
  ],
  // Each shoot roots at [x, y] and carries these leaves, bottom to top.
  shoots: [[[74, 155], [0, 2, 4, 6]], [[83, 155], [1, 3, 5]]],
  // Flower spikes from a leaf node, after the plant is full: curve controls, tip, florets [x, y, size, angle], top buds.
  spikes: [
    { node: 3, at: 0, c1: [93, 111], c2: [104, 78], tip: [101, 37], axis: 101.5, width: 1.75, stalk: '#A27977',
      florets: [[100, 45, 0.77, -48], [105, 49, 0.94, 33], [98, 54, 0.91, -58], [105, 60, 1, 32], [98, 64, 1.02, -49], [103, 70, 0.95, 38], [96, 76, 0.96, -46]],
      buds: [[100.6, 36, 1.45, 2.65, '#CABDAA'], [99.2, 40, 1.5, 2.35, '#C7A5AB']] },
    { node: 4, at: 1.4, c1: [60, 108], c2: [57, 85], tip: [59, 63], axis: 59, width: 1.45, stalk: '#9A7977',
      florets: [[56, 71, 0.7, -42], [61, 75, 0.77, 36], [56, 80, 0.79, -42], [61, 85, 0.79, 42], [57, 90, 0.84, -40]],
      buds: [[59, 63, 1.25, 2.2, '#C7B5A6']] },
  ],
  colors: {
    leaves: ['#442E40', '#473A45', '#573947', '#503E4B', '#644751', '#433E48', '#4D3543'],
    dry: ['#6D5C52', '#7A6A53', '#837057', '#8C785F', '#918267'],
    ribs: ['#E2B1A8', '#C08A87'], dryRibs: ['#C2A989', '#AC947C'],
    stem: '#825367', dryStem: '#876A58', pedicel: '#8E736C',
    petal: '#FBF3DE', dryPetal: '#DDD2BB', sepal: '#D9C6BD', lip: '#D3A54F', bud: '#CABDAA',
  },
};

// Pitcher plant (nắp ấm, Nepenthes mirabilis): a vine trailing over a raised pot, its leaf tips
// running into tendrils that end in lidded pitchers. Coordinates are absolute in the frame.
const PITCHER = {
  id: 'pitcher', name: 'Pitcher plant (nắp ấm)', kind: 'pitcher', pot: { shape: 'turnedSquare', w: 54 }, potBehind: true,
  matureAt: 10, grow: 2,
  // [x, y, angle, young leaf length, appears at]. The first three sit on the rooted crown.
  nodes: [
    [73, 91, -58, 45, 0], [85, 90, 51, 39, 0], [95, 92, -22, 48, 0],
    [98, 93, 26, 42, 0.6], [102, 97, -12, 32, 1.9],
    [107, 99, 54, 34, 3.3], [115, 110, -39, 20, 5.6], [118, 125, 62, 25, 7.8],
  ],
  matureLengths: [62, 54, 68, 71, 50, 52, 29, 40],
  // One pitcher grows with the seedling. Two more open after the crown fills out.
  traps: [
    { node: 0, at: 0, grow: 7, x: 19, y: 94, angle: -5, initialSize: 0.61, size: 1.52, body: '#AA525D', shade: '#783746' },
    { node: 5, at: 10.3, grow: 2.5, x: 151, y: 90, angle: 6, initialSize: 0.43, size: 1.24, body: '#B76A66', shade: '#894953' },
    { node: 7, at: 11.8, grow: 2.5, x: 124, y: 134, angle: 3, initialSize: 0.39, size: 1.11, body: '#9D565D', shade: '#793E4A', slender: true },
  ],
  side: {
    leaves: [[68, 81, -63, 55, 3.1], [58, 66, -33, 62, 5.1], [58, 52, 39, 63, 6.3], [65, 38, -10, 66, 7.8]],
    path: ['M76 93Q71 87 68 81', 'Q61 72 58 66', 'Q55 59 58 52', 'Q59 44 65 38'],
  },
  colors: {
    leaves: ['#396749', '#4A7951', '#5C8D5A', '#6A9561', '#83A96B'],
    dry: ['#747B50', '#858957', '#91935E', '#9F9E64', '#837A51'],
    stem: '#618057', dryStem: '#8C805B', midrib: '#A0B383', dryMidrib: '#A8A778', vein: '#85A575', dryVein: '#A19B71',
    tendril: '#7E8B58', dryTendril: '#9A815A',
    trapDry: '#9B6A50', trapDryShade: '#7E513E', collar: '#D08472', dryCollar: '#BF9470', lid: '#B88B69', dryLid: '#A88760',
    lidVein: '#D5A27A', mouth: '#603643', spots: '#C98E81', drySpots: '#B08766',
  },
};

export const PLANT_DEFS = {
  'venus-flytrap': { id: 'venus-flytrap', name: 'Venus flytrap', kind: 'venus-flytrap', pot: { shape: 'cube', w: 86 } },
  'sugar-candy': { id: 'sugar-candy', name: 'Sugar Candy', kind: 'sugar-candy', pot: { shape: 'low', w: 92 } },
  'string-of-pearls': { id: 'string-of-pearls', name: 'String of Pearls', kind: 'string-of-pearls', pot: { shape: 'pearlVase', w: 32 }, potBehind: true },
  nasturtium: { id: 'nasturtium', name: 'Nasturtium', kind: 'nasturtium', pot: POT_STYLES.nasturtium },
  jewel: JEWEL,
  pitcher: PITCHER,
  pine: PINE,
  'indian-oak': INDIAN_OAK,
  mai: MAI,
  peach: PEACH,
  christia: CHRISTIA,
  stephania: STEPHANIA,
  triangularis: TRIANGULARIS,
  adenium: ADENIUM,
  oxalis: {
    id: 'oxalis', name: 'Oxalis', kind: 'oxalis', pot: { shape: 'low', w: 64 }, seed: 21,
    n: 22, every: 0.8, grow: 4, leafR: 11.5, petiole: 46,
    caudex: { h: 50, w: 26, lean: 4, knobs: [[0.18, -0.5, 1.1], [0.3, 0.55, 0.9], [0.5, -0.45, 0.85], [0.62, 0.5, 0.95], [0.82, -0.3, 0.8], [0.9, 0.45, 0.7]] },
    flowerEvery: 1.4,
    flowers: [
      { after: 0, x: -3, lean: -18, h: 82, size: 8, bow: -3 },
      { after: 1.4, x: 3, lean: 16, h: 88, size: 8.4, bow: 2 },
      { after: 2.8, x: 0, lean: -5, h: 94, size: 7.6 },
      { after: 4.2, x: 4, lean: 28, h: 74, size: 7.4, bow: 4 },
    ],
    colors: {
      leaves: ['#5C9A4C', '#71AB5A', '#86BB69', '#9CCB7B', '#B5DA93'],
      petiole: ['#8E5452', '#A06460'], crease: '#2B201C', crease2: '#3D6B34',
      caudex: '#4A3A33', caudexLight: '#5D4A40', caudexDark: '#382B26',
      petals: ['#E68AC6', '#D873B6'], bud: '#C9619F', throat: '#F2E7A6', veins: '#A9488A', eye: '#C9D57A',
    },
  },
  jasmine: {
    id: 'jasmine', name: 'Arabian jasmine (hoa lài)', kind: 'jasmine', grow: 2.5, flowerEvery: 0.35, leafL: 12, leafW: 7,
    stems: jasStems, nodes: jasmineNodes,
    flowers: jasmineFlowers(jasStems),
    colors: { leaves: ['#3D7A47', '#4C8C50', '#5C9C5C'], young: '#86B86C', vein: '#6FA36A', stem: '#6B8A4E', petal: '#FCF9EF', back: '#E6E0CC', center: '#D9CF86', bud: '#F6ECE6', calyx: '#6FA05A' },
    pot: { shape: 'tapered', w: 56, body: '#E8DCCB', shade: '#CDBCA6' },
  },
  lotus: {
    id: 'lotus', name: 'Lotus (sen)', kind: 'lotus', grow: 3,
    leaves: [
      { x: -30, lean: -5, h: 46, R: 15, kind: 'open', tilt: -10, ry: 0.34, z: 3, t: 0 },
      { x: 6, lean: 3, h: 74, R: 18, kind: 'cup', tilt: 4, z: 1, t: 0.8 },
      { x: 26, lean: 6, h: 36, R: 13, kind: 'open', tilt: 24, ry: 0.62, z: 4, t: 1.8 },
      { x: -12, lean: -3, h: 90, R: 16, kind: 'open', tilt: -18, ry: 0.42, z: 0, t: 3, bow: -3 },
      { x: 38, lean: 5, h: 60, R: 14, kind: 'open', tilt: 12, ry: 0.3, z: 2, t: 4.2 },
      { x: -40, lean: -6, h: 22, R: 11, kind: 'open', tilt: -30, ry: 0.68, z: 5, t: 5.4 },
      { x: 16, lean: -4, h: 98, R: 13, kind: 'cup', tilt: -8, z: 0.5, t: 6.6, bow: 2 },
      { x: -22, lean: 2, h: 66, R: 12, kind: 'open', tilt: 22, ry: 0.5, z: 2.5, t: 8 },
      { x: 32, lean: -2, h: 82, R: 11, kind: 'rolled', z: 1.5, t: 9.5 },
      { x: 10, lean: -0.5, h: 30, R: 10, kind: 'rolled', z: 4.5, t: 10.5 },
      { x: 2, lean: 2, h: 56, R: 16, kind: 'open', tilt: -4, ry: 0.4, z: 3.5, t: 2.4, bow: 1 },
    ],
    flowers: [
      { x: -4, lean: -5, h: 114, size: 22, after: 0, z: 0.8, bow: 2 },
      { x: 22, lean: 7, h: 100, size: 16, after: 1.2, maxStage: 1, z: 1.2 },
      { x: -30, lean: -4, h: 92, size: 12, after: 2.4, maxStage: 0, z: 1.8 },
      { x: 40, lean: 3, h: 68, size: 10, after: 3.6, maxStage: 0, z: 3.5 },
      { x: -18, lean: 4, h: 80, size: 15, after: 5, pod: true, z: 2.2 },
    ],
    colors: { leaves: ['#367A55', '#4D8150', '#62915B', '#2D6747'], under: '#93B97F', young: '#9CC77E', vein: '#A8CD8E', stalk: '#7C9E62', back: '#E27FA3', petal: '#F0A2BD', light: '#F8C6D6', sepal: '#7CA562', pod: '#D9D46C', stamen: '#F2C14E', podTop: '#A9BC62', seed: '#6E8A45' },
    pot: { shape: 'low', w: 112, body: '#DCE3E6', shade: '#B9C6CC' },
  },
  echeveria: {
    id: 'echeveria', name: 'Echeveria (sen đá)', kind: 'echeveria', startN: 7, addStart: 3, scaleDays: 9, every: 0.6, grow: 2.5, n: 24, L: 46, W: 20, flowerAfter: 1, potBehind: true,
    pups: [ { x: -33, after: 4, scale: 0.4 }, { x: 34, after: 6, scale: 0.34 } ],
    colors: { leaves: ['#DDEFE0', '#B9DBC7', '#94C3B1', '#74A99D', '#5F8F8E'], stalk: '#B99A8C', bell: '#F08C6E', bellTip: '#F7CE73' },
    pot: { shape: 'low', w: 100, body: '#E9E4DA', shade: '#D0C6B6' },
  },
  aloe: {
    id: 'aloe', name: 'Aloe vera (nha đam)', kind: 'aloe', startN: 4, addStart: 4, scaleDays: 9, every: 2.2, grow: 3, n: 9, L: 88, W: 19,
    pups: [ { x: -25, after: 1, scale: 0.36 }, { x: 26, after: 4, scale: 0.3 } ],
    colors: { leaves: ['#7FA98A', '#6E9A7C', '#8DB596', '#5F8C70'], tooth: '#D9E2BE', fleck: '#C7DCC3', spike: '#8E9E6E', flower: '#F2B544', bud: '#E9C977' },
    pot: { shape: 'low', w: 96, body: '#D6A07A', shade: '#BC8460' },
  },
  eucalyptus: {
    id: 'eucalyptus', name: 'Silver dollar eucalyptus', kind: 'eucalyptus', grow: 2.5, R: 7.2,
    stems: euStems, nodes: stemNodes(euStems, 8.5, 9, true),
    colors: { leaves: ['#A3C1BB', '#8AACA6', '#B8D0CA', '#7C9F99', '#97B7B1'], young: '#C6DCD5', vein: '#C3D7D1', stem: '#B08780' },
    pot: { shape: 'cylinder', w: 50, body: '#E4E7E5', shade: '#C9CFCC' },
  },
  rose: {
    id: 'rose', name: 'Rose', kind: 'rose', grow: 2.5, flowerEvery: 1.2,
    stems: roseStems, nodes: roseNodes,
    flowers: roseStems.map((st, i) => ({ i, st })).filter((o) => o.st.from === undefined || o.st.len > 24).sort((p, q) => p.st.t0 - q.st.t0).slice(0, 6).map((o, k) => ({ stem: o.i, size: 22 - k * 1.2 })),
    colors: { leaves: ['#3F7B47', '#4F8D51', '#356C3D'], young: '#9C5B4B', stem: '#5F7A45', thorn: '#9A5A4A', back: '#BE3B4E', petal: '#DD5567', light: '#F08089', swirl: '#9A2B3E', sepal: '#4F8D51' },
    pot: { shape: 'tapered', w: 56, body: '#D6A07A', shade: '#BC8460' },
  },
  mimosa: {
    id: 'mimosa', name: 'Mimosa (mắc cỡ)', kind: 'mimosa', grow: 2.5,
    ...mimosaCreepingLayout,
    colors: { leaf: '#74A85E', leaf2: '#5F9450', leaves: [['#5E9A4E', '#4E8842'], ['#7DB262', '#6A9F53'], ['#4A7F3F', '#3D6E35'], ['#93C474', '#80B263']], rib: '#7E8F5A', stem: '#A3685C', prickle: '#D7A898', bark: '#76493F', barkLight: '#B98476', flower: '#EE9CC0', tip: '#FBD4E4', core: '#DB7AA2', bud: '#B9C98D' },
    pot: { shape: 'low', w: 96, light: '#EBE4D9', body: '#E2DBCF', shade: '#CDC4B5' },
  },
  snake: {
    id: 'snake', name: 'Snake plant', kind: 'snake', every: 2, grow: 4,
    leaves: [
      { x: -3, a: -9, len: 100, w: 15, bend: 0.065 },
      { x: 5, a: 12, len: 88, w: 14, bend: 0.065 },
      { x: -10, a: -16, len: 80, w: 13.5, bend: -0.075 },
      { x: 3, a: 1, len: 114, w: 15, bend: -0.035 },
      { x: 12, a: 26, len: 70, w: 12.5, bend: 0.095 },
      { x: -14, a: -24, len: 64, w: 12, bend: -0.1 },
      { x: -6, a: -5, len: 94, w: 14, bend: -0.055 },
      { x: 9, a: 10, len: 78, w: 12.5, bend: -0.08 },
    ],
    pup: [ { x: -21, a: -14, len: 34, w: 9, bend: -0.06 }, { x: -17, a: 3, len: 27, w: 8.5, bend: 0.05 } ],
    colors: { leaf: ['#2F6B4C', '#356F50', '#2B6447'], band: '#214F38', bandLight: '#5A9670', edge: '#CBCB8C' },
    pot: { shape: 'cylinder', w: 54, light: '#F7F5F0', body: '#ECE8DF', shade: '#D4CDBF' },
  },
  pilea: {
    id: 'pilea', name: 'Pilea', kind: 'pilea', every: 1, grow: 3, n: 14, pl: 34, r: 9,
    shoots: [ { x: -9, scale: 0.84, after: 5, leaves: 8, seed: 60, back: true }, { x: 10, scale: 0.74, after: 9, leaves: 7, seed: 150, back: true }, { x: 3, scale: 0.6, after: 15, leaves: 5, seed: 230 } ],
    colors: { leaf: ['#4F9461', '#72B079', '#3F8253', '#88C08A', '#5EA06B'], light: '#BFE0B8', dot: '#A7D2A3', stem: '#7DA56C' },
    pot: { shape: 'tapered', w: 52, light: '#E8B996', body: '#D6A07A', shade: '#BC8460' },
  },
  ball: {
    id: 'ball', name: 'Prickly pear cactus', kind: 'prickly-pear', fullDays: 14, flowerAfter: 1,
    pads: [
      { parent: null, at: [0, 0], angle: -5, width: 1.06, height: 0.90, start: 0, grow: 7, color: '#326F50' },
      { parent: 0, at: [4, -39], angle: 6, width: 0.95, height: 0.90, start: 2, grow: 8, color: '#78AF68' },
      { parent: 0, at: [-13, -31], angle: -29, width: 0.83, height: 0.83, start: 4, grow: 7, color: '#47875D' },
      { parent: 1, at: [-2, -41], angle: -10, width: 0.72, height: 0.55, start: 8, grow: 6, color: '#98C276', bloom: 0 },
      { parent: 2, at: [-6, -38], angle: -14, width: 0.61, height: 0.48, start: 9, grow: 5, color: '#80A965', bloom: 2, fruitAfter: 4 },
      { parent: 1, at: [14, -17], angle: 43, width: 0.78, height: 0.69, start: 10, grow: 4, color: '#397A54' },
      { parent: 0, at: [-6, -14], angle: -61, width: 0.59, height: 0.58, start: 5, grow: 6, color: '#6DA365' },
      { parent: 5, at: [0, -39], angle: -3, width: 0.48, height: 0.47, start: 11, grow: 3, color: '#A0C47C', bloom: 4, maxBloomStage: 1 },
      { parent: 0, at: [7, -16], angle: 28, width: 0.62, height: 0.72, start: 7, grow: 7, color: '#91B979' },
      { parent: 2, at: [9, -39], angle: 8, width: 0.47, height: 0.58, start: 9, grow: 5, color: '#5A9565' },
      { parent: 1, at: [9, -36], angle: 19, width: 0.48, height: 0.56, start: 10, grow: 4, color: '#659E62' },
    ],
    colors: { areole: '#D6DA9D', spine: '#F0E5BE',
      bloom: { outer: '#BA403C', middle: '#DF5D53', inner: '#F18274', front: '#DB5047', tip: '#F5A093', filament: '#F3B486', pollen: '#FFF0A5', style: '#FFF2BF', stigma: '#78964A', base: '#699751', baseAreole: '#A7BA73' } },
    pot: { shape: 'bowl', w: 60, light: '#E6E3DC', body: '#D6D2CA', shade: '#BDB8AE' },
  },
  column: {
    id: 'column', name: 'Mexican cactus', kind: 'column', fullDays: 21,
    // Paint the crown from back to front so the stems overlap at their shared base.
    stems: [
      { base: -3, depth: -3, spread: -15, height: 79, width: 14, start: 4, grow: 14, body: '#326947' },
      { base: 3, depth: -2, spread: 20, height: 68, width: 13, start: 6, grow: 12, body: '#397850' },
      { base: -5, depth: 0, spread: -26, height: 53, width: 12, start: 9, grow: 10, body: '#47865A' },
      { base: 5, depth: 0, spread: 30, height: 42, width: 11, start: 12, grow: 9, body: '#559462' },
      { base: 0, depth: 0, spread: 0, height: 96, width: 17, start: 0, grow: 21, body: '#47865A', main: true },
      { base: -3, depth: 2, spread: -6, height: 47, width: 12, start: 8, grow: 11, body: '#559462' },
      { base: 4, depth: 2, spread: 10, height: 57, width: 13, start: 5, grow: 12, body: '#559462' },
      { base: 1, depth: 3, spread: 2, height: 29, width: 10, start: 14, grow: 7, body: '#6AA470' },
    ],
    colors: {
      areole: '#CEBB97', spine: '#9E9076', base: '#3F7050', soilSide: '#4E5D45',
    },
    pot: { shape: 'cube', w: 80 },
  },
  strelitzia: {
    id: 'strelitzia', name: 'Bird of paradise', kind: 'strelitzia', every: 2, grow: 4, flowerEvery: 3,
    leaves: [
      { x: -1, a: -3, pl: 38, L: 32, W: 15, tilt: -6 },
      { x: 2, a: 12, pl: 44, L: 34, W: 16, tilt: 10 },
      { x: -3, a: -16, pl: 40, L: 31, W: 15, tilt: -14 },
      { x: 1, a: 4, pl: 62, L: 36, W: 17, tilt: 4 },
      { x: 3, a: 24, pl: 36, L: 30, W: 14, tilt: 22 },
      { x: -4, a: -28, pl: 32, L: 29, W: 14, tilt: -24 },
      { x: 0, a: -8, pl: 66, L: 34, W: 16, tilt: -10 },
    ],
    flowers: [ { x: 4, dx: 14, h: 74, dir: 1, rot: -10 }, { x: -3, dx: -18, h: 58, dir: -1, rot: -6 } ],
    colors: { leaf: ['#3E7A62', '#47846A', '#38705A'], rib: '#8FB8A2', stem: '#5E8F72', beak: '#4F7F5E', beakTop: '#8E4A5E', petal: '#F28C38', petal2: '#F7A54B', tongue: '#4A63B5' },
    pot: { shape: 'cylinder', w: 54, light: '#5A605D', body: '#4A4F4C', shade: '#3B3F3D' },
  },
};

const bloomStage = (t) => (t < 0 ? -1 : t < 1 ? 0 : t < 2 ? 1 : 2);

// ---------- prickly pear cactus ----------
// Each flattened stem widens toward a rounded crown, then narrows to a short joint.
const CACTUS_PAD = 'M-4 2 C-7 0 -5 -7 -10 -13 C-17 -22 -21 -30 -18 -40 C-16 -48 -10 -52 -1 -52 C8 -53 16 -49 19 -41 C23 -30 17 -20 11 -13 C6 -7 5 -1 4 2 C2 4 -2 4 -4 2Z';
const PAD_AREOLES = [[-5, -44], [6, -41], [-10, -34], [1, -31], [10, -29], [-5, -23], [4, -18], [-1, -11]];
const PAD_EDGE_SPINES = 'M-18 -35 l-2.2 -1.6 M-17 -26 l-2.1 -0.6 M-12 -17 l-2 -0.2 M-12 -48 l-1.5 -1.7 M4 -52 l0.6 -2.2 M17 -44 l2 -1.6 M20 -34 l2.2 -0.6 M17 -24 l2.2 0.1';

function pricklyPearBloom(x, y, angle, size, stage, colors) {
  const opening = [0.29, 0.59, 1][stage];
  // Offset and alternate the tips so neighboring petals stay individually visible.
  const petal = 'M0 1 C-2.6 -1.2 -3.9 -5.1 -3.1 -8.5 C-2.5 -11 -0.7 -12.4 0.6 -14.1 C0.9 -14.4 1.1 -14.4 1.2 -13.9 C1.5 -12.1 3.3 -11.2 3.7 -9 C4.4 -5.6 2.8 -1.4 0 1Z';
  const layer = (angles, length, width, baseY, colors) => angles.map((angle, index) => {
    const baseX = r1(Math.sin(rad(angle)) * 2.3 * opening);
    const lean = r1(angle * opening);
    const height = r1(length + (index % 3 - 1) * 0.1);
    const fill = colors[index % colors.length];
    return `<path d="${petal}" transform="translate(${baseX} ${baseY}) rotate(${lean}) scale(${width} ${height})" fill="${fill}"/>`;
  }).join('');
  const far = layer([-89, -72, -53, -36, -18, 1, 20, 35, 54, 73, 87], 1.1, 0.89, 0, [colors.outer, colors.middle]);
  const middle = layer([-79, -61, -41, -21, -2, 17, 37, 58, 78], 0.89, 0.84, 0, [colors.middle, colors.inner]);
  const inner = layer([-65, -43, -22, 4, 29, 53, 67], 0.68, 0.76, 0, [colors.inner, colors.tip]);
  const stamens = [[-6, -4], [-5, -6], [-3, -5], [-3, -8], [-1, -6], [1, -7], [3, -8], [3, -5], [5, -6], [6, -4]];
  const center = stage === 0 ? '' : stamens.map(([x, y]) => {
    const tip = r1(x * opening);
    return `<path d="M${r1(tip * 0.4)} -0.5 Q${tip} -2 ${tip} ${y}" fill="none" stroke="${colors.filament}" stroke-width="0.55"/><ellipse cx="${tip}" cy="${y}" rx="0.66" ry="0.94" fill="${colors.pollen}"/>`;
  }).join('') + `<path d="M0 -1 Q0.7 -6 0 -9.6" stroke="${colors.style}" stroke-width="1.15" fill="none"/>
<path d="M0 -9.4 C-1.5 -9.4 -2.1 -10.2 -2 -10.8 C-1.9 -11.4 -0.7 -10.6 -0.4 -10.2 C-0.5 -11.5 0.5 -11.8 0.6 -10.6 C1.1 -11.1 2 -11.4 2 -10.7 C2.1 -10 1 -9.3 0 -9.4Z" fill="${colors.stigma}"/>`;
  const nearAngles = stage === 0 ? [-21, -10, 6, 18] : [-109, -92, -75, -55, 54, 72, 88, 106];
  const near = layer(nearAngles, stage === 0 ? 0.84 : 0.59, 0.83, 0.5, [colors.middle, colors.front, colors.tip]);
  const low = layer([-86, -68, -47, -22, 19, 39, 63, 86], 0.41, 0.76, 1.2, [colors.front, colors.tip]);

  // The fleshy flower base is a small, areole-speckled receptacle seated on the pad.
  const sepals = `<path d="M-1 -8 C-3.5 -7 -7 -8.6 -8.1 -11.7 C-5.8 -10.3 -2.9 -11.4 -1 -8Z M0.2 -8.3 C2.7 -11.4 6 -10 8.3 -12 C7.6 -8.3 3.3 -7.3 0.2 -8.3Z" fill="${colors.base}"/>`;
  const receptacle = `<path d="M-2.1 1.8 C-3.6 0.3 -5.6 -3.1 -5.9 -7.4 C-7 -8.6 -5.7 -10.4 -4.1 -10.2 C-3.5 -11.1 -2.1 -11.3 -1.1 -10.7 C0.5 -11.5 1.6 -11.2 2.6 -10.7 C4.8 -11.3 6.3 -10 5.9 -8.4 C6.1 -4.3 4.1 -0.6 2.1 1.6 C1 2.7 -0.9 2.7 -2.1 1.8Z" fill="${colors.base}"/>
<g fill="${colors.baseAreole}"><ellipse cx="-3.4" cy="-6.4" rx="0.66" ry="0.52"/><ellipse cx="0.7" cy="-7.7" rx="0.62" ry="0.51"/><ellipse cx="3.4" cy="-5.3" rx="0.62" ry="0.49"/><ellipse cx="-0.7" cy="-3.5" rx="0.64" ry="0.54"/><ellipse cx="1.1" cy="-0.9" rx="0.56" ry="0.44"/></g>`;
  return `<g transform="translate(${P([x, y])}) rotate(${r1(angle)}) scale(${size})">${receptacle}${sepals}<g transform="translate(0 -10)">${far}${middle}${inner}${center}${near}${low}</g></g>`;
}

function pricklyPearFruit(x, y, angle, progress, wilt) {
  const skin = wiltColor(mix('#7F9C55', '#BB4D66', progress), wilt);
  const scar = wiltColor(mix('#526F48', '#823D50', progress), wilt);
  const spots = wiltColor(mix('#BBCA83', '#E89688', progress), wilt);
  const size = r1(0.72 + progress * 0.38);
  return `<g transform="translate(${P([x, y])}) rotate(${r1(angle)}) scale(${size})">
<path d="M-2 1 C-4.5 -1 -7 -6 -7.2 -10.5 C-7.5 -14.4 -4.8 -16.5 -0.5 -16.7 C4 -16.8 7.5 -14.9 7.4 -10.9 C7.2 -6.4 4.7 -1.2 2 1 C0.9 2 -0.8 2 -2 1Z" fill="${skin}"/>
<ellipse cx="0.2" cy="-15.3" rx="3.6" ry="1.35" fill="${scar}"/>
<path d="M-4.4 -11.6a.7 .55 0 1 0 1.4 0a.7 .55 0 1 0-1.4 0 M1.6 -11.9a.7 .55 0 1 0 1.4 0a.7 .55 0 1 0-1.4 0 M-1.3 -7.5a.7 .55 0 1 0 1.4 0a.7 .55 0 1 0-1.4 0 M3.5 -7.2a.7 .55 0 1 0 1.4 0a.7 .55 0 1 0-1.4 0 M-2.7 -3.7a.7 .55 0 1 0 1.4 0a.7 .55 0 1 0-1.4 0 M1 -2.6a.7 .55 0 1 0 1.4 0a.7 .55 0 1 0-1.4 0" fill="${spots}"/>
</g>`;
}

function renderPricklyPear(def, { growth, wilt }) {
  const placements = [];
  let body = '', flowers = '';
  const areoles = PAD_AREOLES.map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="0.95" ry="0.68"/>`).join('');
  const flowerGrowth = growth - def.fullDays - def.flowerAfter;

  for (const pad of def.pads) {
    const progress = clamp((growth - pad.start) / pad.grow);
    if (pad.parent !== null && progress === 0) {
      placements.push(null);
      continue;
    }

    const size = pad.parent === null ? 0.3 + 0.7 * progress : progress ** 0.8;
    const angle = pad.angle + Math.sign(pad.angle) * wilt * 8;
    const width = pad.width * size * (1 - wilt * 0.12);
    const height = pad.height * size;
    const parent = placements[pad.parent];
    const offset = parent ? rot([pad.at[0] * parent.width, pad.at[1] * parent.height], parent.angle) : [0, 0];
    const origin = parent ? [parent.origin[0] + offset[0], parent.origin[1] + offset[1]] : [OX, OY + 1];
    placements.push({ origin, angle, width, height });

    body += `<g transform="translate(${P(origin)}) rotate(${r1(angle)}) scale(${width.toFixed(4)} ${height.toFixed(4)})">
<path d="${CACTUS_PAD}" fill="${wiltColor(pad.color, wilt)}"/>
<g fill="${wiltColor(def.colors.areole, wilt)}">${areoles}</g>
<path d="${PAD_EDGE_SPINES}" fill="none" stroke="${wiltColor(def.colors.spine, wilt)}" stroke-width="0.72" stroke-linecap="round"/>
</g>`;

    if (pad.bloom !== undefined) {
      const timeSinceBloom = flowerGrowth - pad.bloom;
      const stage = Math.min(bloomStage(timeSinceBloom), pad.maxBloomStage ?? 2);
      if (stage < 0) continue;
      const [x, y] = rot([2 * width, -54 * height], angle);
      const flowerSize = pad.bloom === 0 ? 1.08 : 0.82;
      if (pad.fruitAfter !== undefined && timeSinceBloom >= pad.fruitAfter) {
        const ripeness = clamp((timeSinceBloom - pad.fruitAfter) / 3);
        flowers += pricklyPearFruit(origin[0] + x, origin[1] + y, angle * 0.65, ripeness, wilt);
        continue;
      }
      flowers += pricklyPearBloom(origin[0] + x, origin[1] + y, angle * 0.25, flowerSize, stage, def.colors.bloom);
    }
  }

  return body + flowers;
}

// ---------- Mexican fencepost cactus ----------
// Three flat faces converge at the crown, with areoles along the raised rib.
function tube(center, w, c, wilt) {
  const n = center.length;
  const nrm = center.map((p, i) => {
    const a = center[Math.max(0, i - 1)], b = center[Math.min(n - 1, i + 1)];
    const d = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(d[0], d[1]) || 1;
    return [-d[1] / l, d[0] / l];
  });
  const last = center[n - 1], ln = nrm[n - 1];
  const tip = [ln[1], -ln[0]]; // travel direction at the tip
  const h = w / 2;
  const taper = center.map(([x, y], index) => {
    const distance = Math.hypot(x - center[0][0], y - center[0][1]);
    const progress = Math.max(index / (n - 1), clamp(distance / w));
    return 1 - 0.62 * (1 - progress) ** 2;
  });
  const left = center.map((p, i) => [p[0] + nrm[i][0] * h * taper[i], p[1] + nrm[i][1] * h * taper[i]]);
  const right = center.map((p, i) => [p[0] - nrm[i][0] * h * taper[i], p[1] - nrm[i][1] * h * taper[i]]);
  const k = 0.552 * h;
  const L = left[n - 1], Rr = right[n - 1], T = [last[0] + tip[0] * h, last[1] + tip[1] * h];
  const nearCap = `C${P([L[0] + tip[0] * k, L[1] + tip[1] * k])} ${P([T[0] + ln[0] * k, T[1] + ln[1] * k])} ${P(T)}`;
  const farCap = `C${P([T[0] - ln[0] * k, T[1] - ln[1] * k])} ${P([Rr[0] + tip[0] * k, Rr[1] + tip[1] * k])} ${P(Rr)}`;
  const rightRev = right.slice().reverse();
  const farEdge = smooth(rightRev).replace(/^M[^C]*/, '');
  const shape = `${smooth(left)} ${nearCap} ${farCap} ${farEdge} Z`;
  const crease = (widthFraction) => center.map(([x, y], index) => {
    const offset = w * widthFraction * taper[index] * Math.min(1, (n - 1 - index) / 2);
    return [x + nrm[index][0] * offset, y + nrm[index][1] * offset];
  });
  const ridge = crease(0.14);
  const farFace = (points) => `${smooth([...points.slice(0, -1), T])} ${farCap} ${farEdge} Z`;
  const centerFace = farFace(ridge);
  const sideFace = farFace(crease(-0.24));
  let areoles = '';
  let ribSpines = '';
  let edge = '';
  const spineLength = Math.min(2.7, w * 0.19);
  for (let i = 1; i < n; i += 1) {
    const areole = ridge[i];
    areoles += `M${P(areole)}v${r1(-w * 0.048)}`;
    ribSpines += `M${P(areole)}l${r1(-spineLength * 0.46)} ${r1(-spineLength * 0.47)}m${r1(spineLength * 0.46)} ${r1(spineLength * 0.47)}l${r1(spineLength * 0.54)} ${r1(-spineLength * 0.31)}`;

    for (const sd of [1, -1]) {
      const q = sd > 0 ? left[i] : right[i];
      const d = [nrm[i][0] * sd, nrm[i][1] * sd];
      edge += `M${P(q)} l${r1((d[0] * 0.9 + tip[0] * 0.32) * spineLength)} ${r1((d[1] * 0.9 + tip[1] * 0.32) * spineLength)}`;
    }
  }
  for (const a of [-54, -11, 36]) {
    const d = rot(tip, a);
    const q = [last[0] + d[0] * h, last[1] + d[1] * h];
    edge += `M${P(q)} l${r1(d[0] * spineLength)} ${r1(d[1] * spineLength)}`;
  }
  const spine = wiltColor(c.spine, wilt);
  const centerColor = wiltColor(mix(c.body, '#A2B983', 0.24), wilt);
  const shade = wiltColor(mix(c.body, '#203F32', 0.42), wilt);
  return `<path d="${edge}" stroke="${spine}" stroke-width="${r1(Math.min(0.72, w * 0.068))}" fill="none" stroke-linecap="round"/>
<path d="${shape}" fill="${wiltColor(c.body, wilt)}"/>
<path d="${centerFace}" fill="${centerColor}"/>
<path d="${sideFace}" fill="${shade}"/>
<path d="${ribSpines}" stroke="${spine}" stroke-width="${r1(w * 0.035)}" fill="none" stroke-linecap="round"/>
<path d="${areoles}" stroke="${wiltColor(c.areole, wilt)}" stroke-width="${r1(w * 0.066)}" fill="none" stroke-linecap="round"/>`;
}
function renderColumn(def, { growth, wilt }) {
  const crownStart = 8;
  const crownProgress = clamp((growth - crownStart) / (def.fullDays - crownStart));
  const soilY = OY + 13;
  const matureCrownY = OY + 3;
  // The seedling reaches below the rim before a shared trunk starts to appear.
  const crownY = soilY + (matureCrownY - soilY) * crownProgress;
  const base = crownProgress === 0 ? '' : `<g transform="translate(${OX} ${soilY}) scale(${crownProgress})">
    <path d="M-9 -12 C-3 -11 1 -15 9 -12 Q6 -7 6 0 H-6 Q-6 -7 -9 -12Z"
    fill="${wiltColor(def.colors.base, wilt)}"/>
    <path d="M-6 0 Q-6 -7 -9 -12 C-3 -9 -2 -6 6 -2 V0Z"
    fill="${wiltColor(def.colors.soilSide, wilt)}"/>
  </g>`;
  let body = '';

  for (const stem of def.stems) {
    const progress = clamp((growth - stem.start) / stem.grow);
    if (progress === 0 && !stem.main) continue;

    const size = progress ** 0.85;
    const originalBaseY = OY + 4 + stem.depth;
    const baseY = crownY + stem.depth * 0.35;
    const height = stem.main
      ? 14 + (stem.height - 14) * progress - (originalBaseY - baseY)
      : (stem.height - (originalBaseY - baseY)) * size;
    const width = stem.main ? 9 + (stem.width - 9) * progress : stem.width * size;
    if (width < 0.35) continue;

    const baseX = OX + stem.base * 0.45;
    const spread = stem.spread * size;
    const steps = Math.max(3, Math.ceil(height / 6));

    // Shoots curve away from the crown near the soil and then grow nearly upright.
    const center = Array.from({ length: steps + 1 }, (_, step) => {
      const t = step / steps;
      return [baseX + stem.base * 0.55 * t + spread * (1 - (1 - t) ** 4), baseY - height * t];
    });
    body += tube(center, width, { ...def.colors, body: stem.body }, wilt);
  }
  return base + body;
}


// ---------- bird of paradise (thiên điểu) ----------
const PITCH = rad(20);
// Project a 3D point (x right, y up, z toward the viewer) seen from slightly above.
function proj3(v) {
  return { p: [v[0], -(v[1] * Math.cos(PITCH) - v[2] * Math.sin(PITCH))], depth: v[2] * Math.cos(PITCH) + v[1] * Math.sin(PITCH) };
}
const dir3 = (tiltDeg, phi) => { const t = rad(tiltDeg); return [Math.sin(t) * Math.cos(phi), Math.cos(t), Math.sin(t) * Math.sin(phi)]; };
function strelitziaBlade(L, W) {
  // Oblong paddle: rounded base on the petiole, long straight-ish sides, soft point.
  return `M0 0 C${r1(W * 0.42)} ${r1(-L * 0.02)} ${r1(W * 0.52)} ${r1(-L * 0.2)} ${r1(W * 0.51)} ${r1(-L * 0.45)} C${r1(W * 0.5)} ${r1(-L * 0.72)} ${r1(W * 0.3)} ${r1(-L * 0.93)} 0 ${r1(-L)} C${r1(-W * 0.28)} ${r1(-L * 0.92)} ${r1(-W * 0.49)} ${r1(-L * 0.72)} ${r1(-W * 0.5)} ${r1(-L * 0.45)} C${r1(-W * 0.51)} ${r1(-L * 0.2)} ${r1(-W * 0.4)} ${r1(-L * 0.02)} 0 0Z`;
}
// Layout follows the garden-game rules: leaves on a 137.5° spiral placed in 3D and projected,
// young leaves upright in the centre, older ones fanning out, the oldest bending down at the pulvinus.
function strelitziaLeaf(def, i, count, s, wilt, uid) {
  const c = def.colors, slot = def.leaves[i], n = def.leaves.length;
  const r = rng(77 + i * 19);
  const age = count > 1 ? (count - 1 - i) / (count - 1) : 0;
  const a = age * Math.min(1, (count + 1) / n);
  const phi = rad(i * 137.5 + 25);
  const tilt = 9 + 46 * Math.pow(a, 1.15) + wilt * 20 + (r() - 0.5) * 6;
  const hang = (a > 0.62 ? ((a - 0.62) / 0.38) * 40 : 0) + wilt * 25;
  const pl = slot.pl * (0.45 + 0.55 * s) * (1 - 0.28 * a);
  let cur = [Math.cos(phi) * 3.2, 0, Math.sin(phi) * 3.2];
  const stalk = [cur];
  for (let k = 1; k <= 8; k++) {
    const d = dir3(tilt * (0.3 + 0.7 * (k / 8)), phi);
    cur = [cur[0] + (d[0] * pl) / 8, cur[1] + (d[1] * pl) / 8, cur[2] + (d[2] * pl) / 8];
    stalk.push(cur);
  }
  const sp = stalk.map((v) => { const q = proj3(v).p; return [OX + q[0], OY + q[1]]; });
  // Blade continues the stalk with a small bend, more for hanging leaves.
  const bd = proj3(dir3(tilt + 8 + hang, phi)).p;
  const fl = Math.hypot(bd[0], bd[1]);
  const fore = clamp(fl, 0.78, 1);
  const ang = (Math.atan2(bd[0], -bd[1]) * 180) / Math.PI;
  const L = slot.L * 1.15 * (0.4 + 0.6 * s) * fore;
  const W = slot.W * 1.1 * (0.45 + 0.55 * s) * (0.88 + 0.12 * fore);
  const depth = proj3(cur).depth;
  const dn = clamp((depth + 14) / 28);
  const baseCol = c.leaf[i % c.leaf.length];
  const col = wiltColor(mix(mix(baseCol, '#1C362E', (1 - dn) * 0.28), '#A7CDB8', dn * 0.14), wilt);
  const shade = wiltColor(mix(col, '#14302A', 0.16), wilt);
  const rim = wiltColor(mix(col, '#E4F2E8', 0.35), wilt);
  // Tapered stalk with a small pulvinus under the blade.
  const wB = 1.4 + 0.5 * s, wT = 0.75 + 0.3 * s;
  const left = [], right = [];
  sp.forEach((p, k) => {
    const a2 = sp[Math.max(0, k - 1)], b2 = sp[Math.min(sp.length - 1, k + 1)];
    const d = [b2[0] - a2[0], b2[1] - a2[1]], l = Math.hypot(d[0], d[1]) || 1;
    const nn = [-d[1] / l, d[0] / l], w = wB + (wT - wB) * (k / (sp.length - 1));
    left.push([p[0] + nn[0] * w, p[1] + nn[1] * w]);
    right.push([p[0] - nn[0] * w, p[1] - nn[1] * w]);
  });
  const rr = right.slice().reverse();
  const stalkD = `${smooth(left)} L${P(rr[0])} ${smooth(rr).replace(/^M[^C]*/, '')}Z`;
  const top = sp[sp.length - 1];
  const stalkCol = wiltColor(mix(c.stem, '#1C362E', (1 - dn) * 0.18), wilt);
  const blade = strelitziaBlade(L, W);
  const cp = `${uid}sl${i}`;
  let veins = '';
  for (let k = 1; k <= 8; k++) {
    for (const sd of [1, -1]) {
      const u = k / 9.5 + (sd > 0 ? 0 : 0.03);
      const va = rad(78 - 40 * u);
      const p0 = [0, -u * L];
      const reach = W * 0.5;
      const p1 = [sd * reach, p0[1] - Math.cos(va) * reach * 1.2 - 0.04 * L];
      const cq = [sd * reach * 0.55, p0[1] - Math.cos(va) * reach * 0.35];
      veins += `M${P(p0)} Q${P(cq)} ${P(p1)}`;
    }
  }
  const svg = `<path d="${stalkD}" fill="${stalkCol}"/>
<g transform="translate(${P(top)}) rotate(${r1(ang)})">
<ellipse cx="0" cy="-0.6" rx="${r1(wT * 1.5)}" ry="2" fill="${stalkCol}"/>
<defs><clipPath id="${cp}"><path d="${blade}"/></clipPath></defs>
<path d="${blade}" fill="${col}"/>
<g clip-path="url(#${cp})">
<path d="${veins}" stroke="${wiltColor(c.rib, wilt)}" stroke-width="0.3" fill="none" opacity="0.18"/>
<path d="M-0.65 0 Q0.25 ${r1(-L * 0.5)} 0 ${r1(-L * 0.96)} Q0.55 ${r1(-L * 0.5)} 0.65 0Z" fill="${wiltColor(c.rib, wilt)}"/></g>
</g>`;
  return { depth, svg };
}
function strelitziaFlower(fl, stage, c, uid, j) {
  const base = [OX + fl.x, OY];
  const top = add(base, [fl.dx, -fl.h]);
  const ctrl = [base[0] + fl.dx * 0.15, OY - fl.h * 0.62];
  let out = `<path d="M${P(base)} Q${P(ctrl)} ${P(top)}" stroke="${c.stem}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
  const tr = `translate(${P(top)}) scale(${fl.dir * 1.2} 1.2) rotate(${fl.rot || -8})`;
  // Beak (spathe): a slim boat, curving up at the stem end, green blushing to wine along the top.
  const beak = `M-1.5 1.2 C1 -1.2 6 -2.6 12 -2.6 C16.5 -2.6 20.5 -1.6 23.5 -0.6 C20 1.2 14 2.6 8 3 C4 3.2 0.6 3 -1 2.4 C-2 2 -2.1 1.6 -1.5 1.2Z`;
  let petals = '';
  if (stage === 0) {
    petals = `<path d="M5 -1.6 C9 -2.4 13 -2.4 16 -1.8 C13 -1.4 9 -1.2 5.4 -0.8Z" fill="${c.petal}"/>`;
  } else {
    // Orange sepals: slender, slightly curved lances fanning up and back from the beak.
    const list = stage === 1 ? [[7.5, 104, 9]] : [[5, 128, 14.5], [7, 112, 15.5], [9, 96, 13.5]];
    list.forEach(([x, th, len], k) => {
      const b = [x, -1.6];
      const d = [Math.cos(rad(th)), -Math.sin(rad(th))], n = [-d[1], d[0]];
      const tp = [b[0] + d[0] * len - n[0] * 1.2, b[1] + d[1] * len - n[1] * 1.2];
      const a1 = [b[0] + d[0] * len * 0.3 + n[0] * 1.7, b[1] + d[1] * len * 0.3 + n[1] * 1.7];
      const a2 = [b[0] + d[0] * len * 0.75 + n[0] * 1.0, b[1] + d[1] * len * 0.75 + n[1] * 1.0];
      const b1 = [b[0] + d[0] * len * 0.75 - n[0] * 0.6, b[1] + d[1] * len * 0.75 - n[1] * 0.6];
      const b2 = [b[0] + d[0] * len * 0.3 - n[0] * 1.1, b[1] + d[1] * len * 0.3 - n[1] * 1.1];
      petals += `<path d="M${P([b[0] - n[0] * 0.9, b[1] - n[1] * 0.9])} C${P(b2)} ${P(b1)} ${P(tp)} C${P(a2)} ${P(a1)} ${P([b[0] + n[0] * 0.9, b[1] + n[1] * 0.9])}Z" fill="${k === 1 ? c.petal2 : c.petal}"/>`;
    });
    // Blue "tongue": a slim arrow pointing forward and up.
    if (stage === 2) petals += `<path d="M8.5 -1.2 C11 -3.6 14.5 -6.6 19.5 -9.2 C18.6 -8 18.4 -7.4 18.8 -6.6 C15.5 -5 12 -2.8 10 -0.6Z" fill="${c.tongue}"/>`;
  }
  // Beak in two flat blocks: green body, a wine band along the top edge.
  const beakTop = `M-1.5 1.2 C1 -1.2 6 -2.6 12 -2.6 C16.5 -2.6 20.5 -1.6 23.5 -0.6 C19 -0.9 15 -0.9 11 -0.5 C6 0 2 0.6 -1.5 1.2Z`;
  out += `<g transform="${tr}">${petals}<path d="${beak}" fill="${c.beak}"/><path d="${beakTop}" fill="${c.beakTop}"/></g>`;
  return out;
}
function renderStrelitzia(def, st) {
  const n = def.leaves.length;
  const count = Math.min(n, Math.floor(st.growth / def.every) + 1);
  const leaves = [];
  for (let i = 0; i < count; i++) {
    const s = leafSize(st.growth, i, def.every, def.grow);
    if (s > 0) leaves.push(strelitziaLeaf(def, i, count, s, st.wilt, st.uid));
  }
  leaves.sort((a, b) => a.depth - b.depth);
  let flowers = '';
  const full = fullAt(n, def.every, def.grow);
  def.flowers.forEach((fl, j) => {
    const sg = st.growth - full - j * def.flowerEvery;
    if (sg >= 0) flowers += strelitziaFlower(fl, sg < 1.5 ? 0 : sg < 3 ? 1 : 2, def.colors, st.uid, j);
  });
  // Flowers stand among the leaves: behind the nearest ones, in front of the far ones.
  return leaves.filter((l) => l.depth < 2).map((l) => l.svg).join('') + flowers + leaves.filter((l) => l.depth >= 2).map((l) => l.svg).join('');
}

// ---------- oxalis (cỏ ba lá) on a caudex ----------
// A gnarled, swollen woody base (caudex) in a small bowl. Thin wine petioles rise from its crown,
// each ending in three heart-shaped leaflets held out like small umbrellas. Pink-violet flowers
// on long thin stalks rise above the leaves. When wilting, the leaflets fold down (as oxalis
// does at night) and the petioles sag.
const OX_PITCH = rad(20);
// Leaflet: narrow at the leaf centre, wide at the tip with a soft notch (obcordate).
const obcordate = (L, W) => `M0 0 C${r1(W * 0.22)} ${r1(L * 0.12)} ${r1(W * 0.62)} ${r1(L * 0.5)} ${r1(W * 0.52)} ${r1(L * 0.82)} C${r1(W * 0.44)} ${r1(L * 1.02)} ${r1(W * 0.13)} ${r1(L * 1.03)} 0 ${r1(L * 0.87)} C${r1(-W * 0.13)} ${r1(L * 1.03)} ${r1(-W * 0.44)} ${r1(L * 1.02)} ${r1(-W * 0.52)} ${r1(L * 0.82)} C${r1(-W * 0.62)} ${r1(L * 0.5)} ${r1(-W * 0.22)} ${r1(L * 0.12)} 0 0Z`;
function oxalisCaudex(def, g, full, wilt) {
  const c = def.colors, r = rng(def.seed + 7);
  const k = clamp(g / full);
  const H = def.caudex.h * (0.62 + 0.38 * k), Wb = def.caudex.w * (0.8 + 0.2 * k);
  // Outline: knobbly sides from a wide foot up to a lumpy crown; widths in units of Wb/2.
  const prof = [[0, 1.08], [0.12, 0.92], [0.26, 0.74], [0.4, 0.82], [0.52, 0.66], [0.66, 0.72], [0.8, 0.62], [0.92, 0.7], [1, 0.5]];
  const left = [], right = [];
  for (const [t, w] of prof) {
    const y = OY + 2 - H * t, lean = def.caudex.lean * t * t;
    left.push([OX + lean - (Wb / 2) * w * (0.9 + r() * 0.2), y]);
    right.push([OX + lean + (Wb / 2) * w * (0.9 + r() * 0.2), y]);
  }
  const crown = [OX + def.caudex.lean, OY + 2 - H - 2.5];
  const outline = smooth([...left, crown, ...right.reverse()], true);
  let svg = `<path d="${outline}" fill="${c.caudex}"/>`;
  // Knobs: a few lumps in a lighter and a deeper tone, each one flat colour.
  const knobs = def.caudex.knobs;
  knobs.forEach(([t, side, s], i) => {
    const y = OY + 2 - H * t, x = OX + def.caudex.lean * t * t + side * (Wb / 2) * 0.55;
    const rx = (Wb / 2) * 0.42 * s, ry = rx * 0.62;
    const col = i % 2 ? c.caudexDark : c.caudexLight;
    svg += `<path d="${smooth([[x - rx, y], [x - rx * 0.4, y - ry], [x + rx * 0.5, y - ry * 0.9], [x + rx, y - ry * 0.1], [x + rx * 0.4, y + ry * 0.8], [x - rx * 0.5, y + ry * 0.7]], true)}" fill="${col}"/>`;
  });
  // A few long bark creases following the twist of the trunk.
  let d = '';
  for (let q = 0; q < 3; q++) {
    const t0 = 0.12 + q * 0.26, side = q % 2 ? 1 : -1;
    const p0 = [OX + def.caudex.lean * t0 * t0 + side * Wb * 0.12, OY + 2 - H * t0];
    const p1 = [p0[0] - side * 2.5, p0[1] - H * 0.09], p2 = [p0[0] + side * 0.5, p0[1] - H * 0.17];
    d += `M${P(p0)} Q${P(p1)} ${P(p2)}`;
  }
  svg += `<path d="${d}" stroke="${c.crease}" stroke-width="0.8" fill="none" stroke-linecap="round"/>`;
  return { svg, top: [crown[0], crown[1] + 2.5], H, Wb };
}
function oxalisLeaf(def, x, y, R, fy, tilt, col, fold, wilt) {
  const c = def.colors;
  // Folding: leaflets narrow along their crease and swing down toward the petiole.
  const W = R * 1.18 * (1 - 0.55 * fold), L = R * (1 - 0.12 * fold);
  const angs = [180 - 2, 180 + 118, 180 - 122].map((a) => a + (180 - a) * 0.9 * fold * (a === 178 ? 0 : 1));
  const crease = mix(col, c.crease2, 0.28);
  let leaflets = '';
  // Draw the far (upper) leaflet first, then the two near ones.
  for (const a of [angs[0], angs[1], angs[2]]) {
    const lf = obcordate(L, W);
    leaflets += `<path d="${lf}" transform="rotate(${r1(a)})" fill="${col}"/><path d="M0 1 L0 ${r1(L * 0.8)}" transform="rotate(${r1(a)})" stroke="${crease}" stroke-width="0.6" stroke-linecap="round"/>`;
  }
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(tilt)}) scale(1 ${r1(fy * 100) / 100})">${leaflets}</g>`;
}
function oxalisFlower(def, x, y, size, stage, ang, wilt) {
  const c = def.colors, s = size * (1 - 0.15 * wilt);
  if (stage === 0) {
    // Slender bud, twisted shut.
    return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})"><path d="M0 1 C${r1(s * 0.32)} ${r1(-s * 0.3)} ${r1(s * 0.18)} ${r1(-s * 0.95)} 0 ${r1(-s * 1.1)} C${r1(-s * 0.18)} ${r1(-s * 0.95)} ${r1(-s * 0.32)} ${r1(-s * 0.3)} 0 1Z" fill="${wiltColor(c.bud, wilt)}"/><path d="M0 0.5 L0 ${r1(-s * 0.9)}" stroke="${wiltColor(c.petals[1], wilt)}" stroke-width="0.6"/></g>`;
  }
  const petal = (L, W) => `M0 0 C${r1(W * 0.3)} ${r1(-L * 0.2)} ${r1(W * 0.62)} ${r1(-L * 0.62)} ${r1(W * 0.42)} ${r1(-L * 0.92)} C${r1(W * 0.25)} ${r1(-L * 1.06)} ${r1(-W * 0.25)} ${r1(-L * 1.06)} ${r1(-W * 0.42)} ${r1(-L * 0.92)} C${r1(-W * 0.62)} ${r1(-L * 0.62)} ${r1(-W * 0.3)} ${r1(-L * 0.2)} 0 0Z`;
  let out = '';
  if (stage === 1) {
    // Half open: a funnel of three visible petals.
    for (const [a, k] of [[-26, 1], [26, 1], [0, 0]]) out += `<path d="${petal(s * 1.05, s * 0.62)}" transform="rotate(${a})" fill="${wiltColor(c.petals[k], wilt)}"/>`;
    return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})">${out}</g>`;
  }
  // Open: five petals, seen a little from the side, with a pale throat and fine dark lines.
  for (let k = 0; k < 5; k++) out += `<path d="${petal(s, s * 0.78)}" transform="rotate(${k * 72 + 36})" fill="${wiltColor(c.petals[k % 2], wilt)}"/>`;
  let lines = '';
  for (let k = 0; k < 5; k++) { const a = rad(k * 72 + 36 - 90); lines += `M${r1(Math.cos(a) * s * 0.18)} ${r1(Math.sin(a) * s * 0.18)} L${r1(Math.cos(a) * s * 0.42)} ${r1(Math.sin(a) * s * 0.42)}`; }
  out += `<circle r="${r1(s * 0.28)}" fill="${c.throat}"/><path d="${lines}" stroke="${c.veins}" stroke-width="0.5" stroke-linecap="round"/><circle r="${r1(s * 0.09)}" fill="${c.eye}"/>`;
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)}) scale(1 0.78)">${out}</g>`;
}
function renderOxalis(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const full = fullAt(def.n, def.every, def.grow);
  const cx = oxalisCaudex(def, g, full, w);
  const r = rng(def.seed);
  const far = [], near = [];
  const vis = [];
  for (let i = 0; i < def.n; i++) {
    const rr = [r(), r(), r(), r(), r()];
    const s = leafSize(g, i, def.every, def.grow);
    if (s > 0) vis.push({ i, s, rr });
  }
  const nv = vis.length;
  vis.forEach(({ i, s, rr }, k) => {
    const age = nv > 1 ? (nv - 1 - k) / (nv - 1) : 0; // 0 = newest, 1 = oldest
    const th = rad(i * 137.5 + def.seed * 13);
    const phi = rad(8 + 56 * age + rr[0] * 12 + w * 18);
    const len = (def.petiole * (0.75 + 0.35 * rr[1])) * (0.55 + 0.45 * s) * (1 + 0.15 * age);
    const base = [cx.top[0] + (rr[2] - 0.5) * cx.Wb * 0.55, cx.top[1] + rr[3] * 3];
    const X = Math.sin(phi) * Math.cos(th), Y = Math.cos(phi), Z = Math.sin(phi) * Math.sin(th);
    const tip = [base[0] + X * len * 1.15, base[1] - (Y * Math.cos(OX_PITCH) - Z * Math.sin(OX_PITCH)) * len + w * 10 * age];
    const mid = [base[0] + X * len * 0.45, base[1] - len * 0.62 * (Y * 0.9 + 0.1)];
    const col = wiltColor(c.leaves[Math.min(c.leaves.length - 1, Math.floor((1 - age) * (c.leaves.length - 0.01)) - (i % 3 === 1 ? 1 : 0) < 0 ? 0 : Math.floor((1 - age) * (c.leaves.length - 0.01)) - (i % 3 === 1 ? 1 : 0))], w);
    const R = def.leafR * (0.5 + 0.5 * s) * (0.9 + 0.2 * rr[4]);
    const fy = 0.62 + 0.24 * rr[4] - 0.1 * Math.max(0, Z);
    const tilt = X * 26 * age + (rr[0] - 0.5) * 14;
    const svg = `<path d="M${P(base)} Q${P(mid)} ${P(tip)}" stroke="${wiltColor(c.petiole[i % 2], w)}" stroke-width="${r1(0.75 + 0.35 * s)}" fill="none" stroke-linecap="round"/>` +
      oxalisLeaf(def, tip[0], tip[1], R, fy, tilt, col, clamp(w * 1.2) * (0.6 + 0.4 * age), w);
    (Z < -0.15 ? far : near).push({ z: Z, svg });
  });
  far.sort((a, b) => a.z - b.z);
  near.sort((a, b) => a.z - b.z);
  let fl = '';
  def.flowers.forEach((f, j) => {
    const t = g - full - f.after;
    if (t < 0) return;
    const stage = t < 1.4 ? 0 : t < 2.6 ? 1 : 2;
    const h = f.h * clamp(0.55 + t / 3) * (1 - 0.25 * w);
    const base = [cx.top[0] + f.x, cx.top[1] + 1];
    const top = [base[0] + f.lean * (1 + w * 1.5), base[1] - h + w * 8];
    const mid = [base[0] + f.lean * 0.2 + (f.bow || 0), base[1] - h * 0.55];
    const ang = f.lean * 0.9 + w * f.lean;
    fl += `<path d="M${P(base)} Q${P(mid)} ${P(top)}" stroke="${wiltColor(c.petiole[1], w)}" stroke-width="0.8" fill="none" stroke-linecap="round"/>` +
      oxalisFlower(def, top[0], top[1], f.size * (stage === 2 ? 1 : 0.85), stage, ang, w);
  });
  return far.map((x) => x.svg).join('') + cx.svg + fl + near.map((x) => x.svg).join('');
}

// ---------- desert rose (sứ Thái, Adenium obesum) ----------
// A miniature bonsai: a swollen caudex with a few exposed roots on the soil splits into short,
// thick, smooth branches. Each branch tip carries a small spiral rosette of spoon-shaped glossy
// leaves; the rest of the branch stays bare, as on a real desert rose. Rewards are pink trumpet
// flowers at the tips. A solid shaded flank runs along the swollen base and the branches.
function adeniumBranchPts(def, bi, k) {
  const b = def.branches[bi];
  let o, a0;
  if (b.from === undefined) {
    const cx = adeniumCaudexTop(def, k);
    o = [cx[0] + b.x * (0.55 + 0.45 * k), cx[1] + 5 + Math.abs(b.x) * 0.25];
    a0 = b.a;
  } else {
    const par = adeniumBranchPts(def, b.from, k);
    const at = stemAt(par, par.len * b.at);
    o = at.pt; a0 = at.ang + b.a;
  }
  const len = b.len * (0.6 + 0.4 * k);
  const pts = [o], angs = [a0];
  let p = o, ang = a0;
  for (let q = 0; q < len + 8; q++) {
    ang += b.curl;
    p = add(p, rot([0, -1], ang));
    pts.push(p); angs.push(ang);
  }
  return { pts, angs, len };
}
const adeniumCaudexTop = (def, k) => [OX + def.caudex.lean * k, OY - def.caudex.h * (0.35 + 0.65 * k)];
// Bulbous trunk: wide shoulders just above the soil, a waist, then the crown where branches start.
// The outline is a little lopsided and lumpy, never a clean bottle.
function adeniumCaudex(def, k, c, w) {
  const H = def.caudex.h * (0.35 + 0.65 * k), Wb = def.caudex.w * (0.4 + 0.6 * k);
  const top = adeniumCaudexTop(def, k);
  const r = rng(def.seed + 5);
  const prof = [[0, 0.9], [0.08, 1], [0.2, 1.04], [0.32, 0.98], [0.46, 0.84], [0.6, 0.66], [0.74, 0.52], [0.88, 0.47], [1, 0.45]];
  const at = (t, side, kw = 1) => [OX + def.caudex.lean * k * t * t + side * (Wb / 2) * kw, OY + 1 - H * t];
  const left = prof.map(([t, wv]) => at(t, -1, wv * (0.98 + r() * 0.04))), right = prof.map(([t, wv]) => at(t, 1, wv * (0.98 + r() * 0.04)));
  const outline = smooth([...left, [top[0] - Wb * 0.12, top[1] - 1.5], [top[0] + Wb * 0.1, top[1] - 1], ...right.reverse()], true);
  const col = (key) => wiltColor(c[key], w * 0.4);

  // Root flares arch out of the bulb and dive back into the soil.
  let roots = '';
  def.roots.forEach(([dx, len, wd, rise], i) => {
    const s = 0.4 + 0.6 * k, sg = Math.sign(dx);
    const x0 = OX + dx * Wb * 0.42, y0 = OY - rise * s;
    const x1 = OX + dx * Wb * 0.5 + sg * len * s, y1 = OY + 2.5;
    const t = wd * s;
    const top1 = [x0 + (x1 - x0) * 0.45, y0 - t * 0.3], top2 = [x1 - sg * 2, y1 - t * 0.9];
    const d = `M${P([x0 - sg * t, y0 - t * 0.8])} C${P(top1)} ${P(top2)} ${P([x1, y1])} C${P([x1 - sg * 3, y1 + 0.6])} ${P([x0 + (x1 - x0) * 0.4, OY + 1.5])} ${P([x0 - sg * t * 0.5, OY + 2])}Z`;
    roots += `<path d="${d}" fill="${col(i % 2 ? 'root' : 'rootDeep')}"/>`;
  });

  // The front face curves into the shaded flank as the trunk widens toward the soil.
  const point = (height, offset) => P(at(height, offset));
  const frontFace = smooth([
    ...left, [top[0] - Wb * 0.12, top[1] - 1.5],
    at(1, 0.13), at(0.84, 0.16), at(0.67, 0.21),
    at(0.48, 0.25), at(0.3, 0.36), at(0.13, 0.52), at(0, 0.49),
  ], true);
  const litLobe = `M${point(0, -0.71)} C${point(0.23, -0.77)} ${point(0.46, -0.42)} ${point(0.64, -0.25)} C${point(0.75, -0.14)} ${point(0.61, -0.13)} ${point(0.44, -0.22)} C${point(0.27, -0.31)} ${point(0.12, -0.39)} ${point(0, -0.45)}Z`;

  return roots + `<path d="${outline}" fill="${col('barkShade')}"/>` +
    `<path d="${frontFace}" fill="${col('bark')}"/>` +
    `<path d="${litLobe}" fill="${col('barkLight')}"/>`;
}
// Woody branch: thick base, only a little thinner at the tip, which ends round (never cut flat).
function adeniumBranch(sp, L, w0, w1, shadeSide = 0, shadeAtBase = 0.12) {
  const n = Math.max(4, Math.round(L / 4));
  const left = [], right = [], faceEdge = [];
  for (let q = 0; q <= n; q++) {
    const h = (L * q) / n;
    const { pt, ang } = stemAt(sp, h);
    const wd = w1 + (w0 - w1) * Math.pow(Math.max(0, 1 - h / L), 1.3);
    const nr = rot([wd / 2, 0], ang);
    left.push([pt[0] - nr[0], pt[1] - nr[1]]);
    right.push([pt[0] + nr[0], pt[1] + nr[1]]);
    if (shadeSide) {
      // Round off the shadow where the front-facing branches merge into the bulb.
      const progress = q / n;
      const faceShare = 0.35 + (shadeAtBase - 0.35) * (1 - progress) ** 2 - 0.22 * Math.sin(Math.PI * progress);
      const faceWidth = shadeSide * wd * faceShare;
      faceEdge.push(add(pt, rot([faceWidth, 0], ang)));
    }
  }
  const tip = stemAt(sp, L + w1 * 0.45).pt;
  // A rounded foot where the branch joins its parent, so the fork is soft, not a wedge.
  const base = stemAt(sp, 0);
  const face = shadeSide ? smooth([...(shadeSide > 0 ? left : right), tip, ...faceEdge.reverse()], true) : '';
  const body = smooth([...left, tip, ...right.reverse()], true);
  const foot = `M${P([base.pt[0] - w0 * 0.62, base.pt[1]])} a${r1(w0 * 0.62)} ${r1(w0 * 0.62)} 0 1 0 ${r1(w0 * 1.24)} 0 a${r1(w0 * 0.62)} ${r1(w0 * 0.62)} 0 1 0 ${r1(-w0 * 1.24)} 0Z`;
  return [body, foot, face];
}
// Adenium flower: five broad petals in a slight pinwheel, a pale star around a white throat.
function adeniumFlower(def, x, y, ang, size, stage, w) {
  const c = def.colors, s = size * (1 - 0.12 * w);
  const col = (k) => wiltColor(c[k], w * 0.7);
  const petal = (L, W) => `M0 0 C${r1(W * 0.34)} ${r1(-L * 0.18)} ${r1(W * 0.62)} ${r1(-L * 0.56)} ${r1(W * 0.5)} ${r1(-L * 0.86)} C${r1(W * 0.4)} ${r1(-L * 1.04)} ${r1(-W * 0.36)} ${r1(-L * 1.06)} ${r1(-W * 0.5)} ${r1(-L * 0.84)} C${r1(-W * 0.6)} ${r1(-L * 0.6)} ${r1(-W * 0.3)} ${r1(-L * 0.16)} 0 0Z`;
  const g = (inner, sy = 1) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)})${sy !== 1 ? ` scale(1 ${sy})` : ''}">${inner}</g>`;
  if (stage === 0) {
    // Slender bud, twisted shut, on a short green calyx.
    return g(`<path d="M0 0 C${r1(s * 0.26)} ${r1(-s * 0.3)} ${r1(s * 0.2)} ${r1(-s * 0.95)} ${r1(s * 0.04)} ${r1(-s * 1.15)} C${r1(-s * 0.16)} ${r1(-s * 0.95)} ${r1(-s * 0.26)} ${r1(-s * 0.3)} 0 0Z" fill="${col('bud')}"/><path d="M${r1(-s * 0.08)} ${r1(-s * 0.2)} Q${r1(s * 0.14)} ${r1(-s * 0.6)} ${r1(-s * 0.02)} ${r1(-s * 1)}" stroke="${col('petal')}" stroke-width="0.6" fill="none"/><path d="M0 1 C${r1(s * 0.2)} 0 ${r1(s * 0.2)} ${r1(-s * 0.18)} 0 ${r1(-s * 0.26)} C${r1(-s * 0.2)} ${r1(-s * 0.18)} ${r1(-s * 0.2)} 0 0 1Z" fill="${c.calyx}"/>`);
  }
  if (stage === 1) {
    // Half open, seen from the side: a pale tube flaring into a cup of three pink petals.
    const tube = `M${r1(-s * 0.12)} 0 C${r1(-s * 0.14)} ${r1(-s * 0.3)} ${r1(-s * 0.2)} ${r1(-s * 0.5)} ${r1(-s * 0.3)} ${r1(-s * 0.62)} L${r1(s * 0.3)} ${r1(-s * 0.62)} C${r1(s * 0.2)} ${r1(-s * 0.5)} ${r1(s * 0.14)} ${r1(-s * 0.3)} ${r1(s * 0.12)} 0Z`;
    let out = `<path d="${tube}" fill="${col('star')}"/>`;
    for (const [a, k] of [[-40, 'petal'], [40, 'petal'], [0, 'petalDeep']]) out += `<path d="${petal(s * 0.62, s * 0.55)}" transform="translate(0 ${r1(-s * 0.55)}) rotate(${a})" fill="${col(k)}"/>`;
    return g(out + `<path d="M0 1 C${r1(s * 0.2)} 0 ${r1(s * 0.2)} ${r1(-s * 0.16)} 0 ${r1(-s * 0.22)} C${r1(-s * 0.2)} ${r1(-s * 0.16)} ${r1(-s * 0.2)} 0 0 1Z" fill="${c.calyx}"/>`);
  }
  // Open: seen a little from the front, so the face is squashed slightly.
  let out = '';
  for (let q = 0; q < 5; q++) out += `<path d="${petal(s, s * 0.86)}" transform="rotate(${q * 72 + 10}) translate(${r1(s * 0.1)} 0)" fill="${col(q % 2 ? 'petalDeep' : 'petal')}"/>`;
  for (let q = 0; q < 5; q++) out += `<path d="${petal(s * 0.48, s * 0.42)}" transform="rotate(${q * 72 + 10})" fill="${col('star')}"/>`;
  let lines = '';
  for (let q = 0; q < 5; q++) { const a = rad(q * 72 + 10 - 90); lines += `M${r1(Math.cos(a) * s * 0.14)} ${r1(Math.sin(a) * s * 0.14)} L${r1(Math.cos(a) * s * 0.36)} ${r1(Math.sin(a) * s * 0.36)}`; }
  out += `<circle r="${r1(s * 0.2)}" fill="${c.throat}"/><path d="${lines}" stroke="${c.veins}" stroke-width="0.55" stroke-linecap="round"/><circle r="${r1(s * 0.07)}" fill="${c.eye}"/>`;
  return g(out, 0.84);
}
// Obovate leaf: narrow wedge base, widest about two thirds up, a round tip with a tiny soft point.
const adeniumLeaf = (L, W) => `M0 0 C${r1(W * 0.18)} ${r1(-L * 0.12)} ${r1(W * 0.5)} ${r1(-L * 0.42)} ${r1(W * 0.5)} ${r1(-L * 0.7)} C${r1(W * 0.5)} ${r1(-L * 0.88)} ${r1(W * 0.2)} ${r1(-L * 0.97)} 0 ${r1(-L)} C${r1(-W * 0.2)} ${r1(-L * 0.97)} ${r1(-W * 0.5)} ${r1(-L * 0.88)} ${r1(-W * 0.5)} ${r1(-L * 0.7)} C${r1(-W * 0.5)} ${r1(-L * 0.42)} ${r1(-W * 0.18)} ${r1(-L * 0.12)} 0 0Z`;
function renderAdenium(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const full = adeniumFull(def);
  const k = clamp(g / full);
  const caudex = adeniumCaudex(def, k, c, w);

  // Branches grow out over a few days each; the first trunks are there from day one.
  const vis = def.branches.map((b) => clamp((g - b.t0) / def.branchGrow));
  const sps = def.branches.map((_, bi) => adeniumBranchPts(def, bi, k));
  let wood = '';
  const marks = { scar: '', dot: '' };
  const barkPath = (d, tone) => `<path d="${d}" fill="${wiltColor(tone, w * 0.4)}"/>`;
  def.branches.forEach((b, bi) => {
    if (vis[bi] <= 0) return;
    const L = sps[bi].len * (0.25 + 0.75 * vis[bi]);
    const wk = (0.45 + 0.55 * k) * (0.6 + 0.4 * vis[bi]);
    const isTrunk = b.from === undefined;
    const wBase = b.w * wk;
    const wTip = Math.max(1.6, b.w * 0.42 * wk);
    const shadeSide = rot([1, 0], sps[bi].angs[0])[1] < -0.2 ? -1 : 1;
    const shadeAtBase = isTrunk && b.x <= 0 ? 0.5 : 0.12;
    const [body, foot, face] = adeniumBranch(sps[bi], L, wBase, wTip, shadeSide, shadeAtBase);
    if (!isTrunk) wood += barkPath(foot, c.barkShade);
    wood += barkPath(body, c.barkShade) + barkPath(face, c.bark);
    sps[bi].shown = L;

    const wAt = (h) => wTip + (wBase - wTip) * Math.pow(Math.max(0, 1 - h / L), 1.3);

    // Bark marks: leaf scars in short rings below the rosette, a few pale lenticels further down,
    // and a crease where a side branch leaves its parent.
    for (let q = 1; q <= 2 && L > 8; q++) {
      const h = L - 2 - q * 2.2;
      if (h < 3) break;
      const { pt, ang } = stemAt(sps[bi], h);
      const hw = wAt(h) / 2 * (q % 2 ? 0.75 : 0.55);
      const a = add(pt, rot([-hw, 0], ang)), z = add(pt, rot([hw * 0.9, 0], ang)), m = add(pt, rot([0, 0.9], ang));
      marks.scar += `M${P(a)} Q${P(m)} ${P(z)}`;
    }
    for (let h = L * 0.25; bi !== 0 && h < L * 0.6; h += 9 + (bi % 3) * 3) {
      const { pt, ang } = stemAt(sps[bi], h);
      const side = (Math.round(h) % 2 ? 1 : -1) * wAt(h) * 0.22;
      const p = add(pt, rot([side, 0], ang));
      marks.dot += `M${P(p)} l${P(rot([1.1, 0], ang))}`;
    }
    if (b.from !== undefined) {
      const { pt, ang } = stemAt(sps[bi], 0.5);
      const sd = b.a > 0 ? -1 : 1;
      const p0 = add(pt, rot([sd * b.w * wk * 0.5, -0.5], ang)), p1 = add(pt, rot([sd * b.w * wk * 0.2, 2.8], ang));
      marks.scar += `M${P(p0)} Q${P(add(pt, rot([sd * b.w * wk * 0.5, 1.8], ang)))} ${P(p1)}`;
    }
  });

  // Leaf rosettes at the branch tips: a 137.5° spiral, young leaves upright in the middle,
  // old ones opening outward and down. A thirsty plant drops its oldest leaves first.
  const back = [], front = [];
  def.branches.forEach((b, bi) => {
    if (vis[bi] <= 0 || b.bare) return;
    const { pt, ang } = stemAt(sps[bi], sps[bi].shown);
    const r = rng(def.seed + bi * 31);
    const ages = [];
    for (let j = 0; j < def.leavesPerTip; j++) {
      const s = clamp(0.35 + (0.65 * (g - b.t0 - j * def.leafEvery)) / def.leafGrow);
      if (g - b.t0 - j * def.leafEvery >= 0) ages.push({ j, s, rr: [r(), r(), r()] });
      else { r(); r(); r(); }
    }
    const n = ages.length, drop = Math.floor(n * clamp((w - 0.45) / 0.55) * 0.5);
    ages.forEach(({ j, s, rr }, q) => {
      const age = n > 1 ? (n - 1 - q) / (n - 1) : 0; // 0 = newest
      if (q < drop) return;
      const th = rad(j * 137.5 + bi * 50);
      const spread = 12 + 62 * age + rr[0] * 10 + w * 30 * (0.4 + age);
      const la = ang * 0.45 + Math.cos(th) * spread;
      const depth = Math.sin(th);
      const L = def.leafL * (0.45 + 0.55 * s) * (0.9 + 0.2 * rr[1]) * (1 - 0.12 * Math.max(0, -depth));
      const W = def.leafW * (0.45 + 0.55 * s) * (0.9 + 0.2 * rr[2]);
      const base = add(pt, rot([0, 1.2 * age], ang));
      // Tone: newest lightest, far (back) leaves a step darker; neighbours alternate.
      const tone = Math.max(0, Math.min(c.leaves.length - 1, Math.round((1 - age) * (c.leaves.length - 1)) - (depth < -0.3 ? 1 : 0) - (j % 3 === 1 ? 1 : 0)));
      const col = wiltColor(s < 0.6 ? c.young : c.leaves[tone], w);
      // Veins are only a little lighter than their own leaf, so they read as glossy folds, not drawn lines.
      const vc = mix(col, wiltColor(c.vein, w), 0.3);
      // Side veins fade more than the midrib, as on a real leaf.
      const vs = mix(col, wiltColor(c.vein, w), 0.14);
      let vd = '', vside = '';
      if (L > 7) {
        vd = `M0 -1 Q${r1(W * 0.05)} ${r1(-L * 0.45)} 0 ${r1(-L * 0.84)}`;
        for (const f of [0.36, 0.58]) for (const sd of [-1, 1]) vside += `M0 ${r1(-L * f)} Q${r1(sd * W * 0.2)} ${r1(-L * (f + 0.06))} ${r1(sd * W * 0.36)} ${r1(-L * (f + 0.15))}`;
      }
      const svg = pathAt(adeniumLeaf(L, W), base[0], base[1], la, col) +
        (vd ? `<path d="${vd}" transform="translate(${r1(base[0])} ${r1(base[1])}) rotate(${r1(la)})" stroke="${vc}" stroke-width="0.4" fill="none" stroke-linecap="round"/><path d="${vside}" transform="translate(${r1(base[0])} ${r1(base[1])}) rotate(${r1(la)})" stroke="${vs}" stroke-width="0.32" fill="none" stroke-linecap="round"/>` : '');
      (depth < -0.2 ? back : front).push({ z: depth, svg });
    });
  });
  back.sort((p, q) => p.z - q.z);
  front.sort((p, q) => p.z - q.z);

  // Flowers open one tip at a time after the plant is fully leafed.
  let fl = '';
  def.flowers.forEach((f, j) => {
    const t = g - full - j * def.flowerEvery;
    if (t < 0 || vis[f.branch] <= 0) return;
    const stage = t < 1.2 ? 0 : t < 2.4 ? 1 : 2;
    const { pt, ang } = stemAt(sps[f.branch], sps[f.branch].shown);
    const fa = ang * 0.6 + f.tilt + w * f.tilt;
    const p = add(pt, rot([0, -(stage === 2 ? f.size * 0.55 : 2)], fa));
    fl += adeniumFlower(def, p[0], p[1], stage === 2 ? f.tilt * 0.4 : fa, f.size * (stage === 2 ? 1 : 0.8), stage, w);
  });

  return back.map((l) => l.svg).join('') + caudex + wood +
    `<path d="${marks.scar}" stroke="${wiltColor(c.wrinkle, w * 0.4)}" stroke-width="0.55" fill="none" stroke-linecap="round"/>` +
    `<path d="${marks.dot}" stroke="${wiltColor(c.lenticel, w * 0.4)}" stroke-width="0.6" stroke-linecap="round"/>` +
    front.map((l) => l.svg).join('') + fl;
}
const adeniumFull = (def) => Math.max(...def.branches.map((b) => b.t0)) + Math.max(def.branchGrow, (def.leavesPerTip - 1) * def.leafEvery + def.leafGrow);


// ---------- bình vôi (Stephania) ----------
// Grown the way people keep it: a bun-shaped corky tuber with a small raised crown, and a few
// vines in cascade style ("dáng thác đổ"). The main vine rises a little, turns to one side, then
// reaches out and droops; shorter vines balance it. Round shield-shaped leaves stand up on long
// petioles above the vine, facing the viewer. The tuber follows the desert rose's shape-block
// rules. Rewards are small umbels of pale flowers that turn into orange-red berries.
function stephaniaTuber(def, k, c, w) {
  const R = def.tuber.w / 2 * (0.42 + 0.58 * k), H = def.tuber.h * (0.42 + 0.58 * k);
  const r = rng(def.seed + 3);
  const cy = OY + 2 - H / 2; // centre, used by the shade and patches
  // Bun shape: flat on the soil, full rounded sides, a domed top.
  const base = OY + 2;
  // The crown knob is part of the same outline, rising out of the dome with soft hollow shoulders.
  const nx = OX + R * 0.08, nw = R * 0.17 + 2, nh = H * 0.16 + 1.5;
  const ku = (nx - OX) / R;
  const pts = [[-0.94, 0], [-1, 0.24], [-0.92, 0.6], [-0.66, 0.88], [-0.34, 0.985], [ku - 0.24, 1.01], [ku - 0.1, 1 + nh / H * 0.75], [ku + 0.02, 1 + nh / H], [ku + 0.12, 1 + nh / H * 0.7], [ku + 0.26, 1.005], [0.56, 0.92], [0.9, 0.6], [1, 0.24], [0.94, 0]].map(([u, v]) => [OX + u * R, base - v * H]);
  pts.push([OX, base + 2]);
  const outline = smooth(pts, true);
  const col = (key) => wiltColor(c[key], w * 0.4);

  // One crisp shade crescent down the right side, following the bun.
  const sh = [[0.5, 0.92], [0.7, 0.83], [0.92, 0.58], [1, 0.24], [0.94, 0], [0.66, 0], [0.75, 0.3], [0.7, 0.58], [0.58, 0.8]].map(([u, v]) => [OX + u * R, base - v * H]);

  // Cork patches: irregular flat blobs in two close tones, like the tuber's rough skin.
  let patches = '';
  def.tuber.patches.forEach(([u, v, s], i) => {
    const x = OX + u * R, y = cy + v * (H / 2), rx = R * 0.2 * s, ry = rx * 0.55;
    const blob = smooth([[x - rx, y + ry * 0.1], [x - rx * 0.5, y - ry], [x + rx * 0.35, y - ry * 0.85], [x + rx, y - ry * 0.05], [x + rx * 0.45, y + ry * 0.9], [x - rx * 0.4, y + ry * 0.8]], true);
    patches += `<path d="${blob}" fill="${col(i % 2 ? 'corkDeep' : 'cork')}"/>`;
  });

  // Short cracks that follow the round surface, and a few pale lenticels.
  let cracks = '', dots = '';
  def.tuber.cracks.forEach(([u, v, len]) => {
    const x = OX + u * R, y = cy + v * (H / 2);
    const sag = (1 - u * u) * 1.2;
    cracks += `M${P([x, y])} Q${P([x + len * R * 0.5, y + sag])} ${P([x + len * R, y + 0.3])}`;
  });
  for (let q = 0; q < 7; q++) {
    const th = rad(-120 + r() * 170), rr = 0.35 + r() * 0.5;
    const p0 = [OX + Math.sin(th) * R * rr, cy - Math.cos(th) * (H / 2) * rr];
    dots += `M${P(p0)} l${r1(0.9 + r() * 0.6)} 0`;
  }
  // The crown is rougher: small knobs from old stems and short cracks running down from it.
  let knobs = '', crownCracks = '';
  [[-1.3, 1.2, 1.1], [1.2, 1.1, 0.9], [-0.3, 2.1, 0.8], [0.7, 2.5, 1], [-2.1, 2.6, 0.7], [1.9, 2.7, 0.75]].forEach(([dx, dy, s], i) => {
    const x = nx + dx * nw, y = base - H + dy * 2.2 * (0.5 + 0.5 * k), rx = 1.7 * s * (0.6 + 0.4 * k), ry = rx * 0.7;
    knobs += `<path d="${smooth([[x - rx, y], [x - rx * 0.3, y - ry], [x + rx * 0.6, y - ry * 0.8], [x + rx, y + ry * 0.1], [x + rx * 0.2, y + ry], [x - rx * 0.7, y + ry * 0.7]], true)}" fill="${col(i % 2 ? 'corkDeep' : 'cork')}"/>`;
  });
  for (const [dx, out, drop] of [[-0.9, -3.2, 2.6], [0.85, 3, 2.2], [0.1, 1.2, 4]]) {
    const x0 = nx + dx * nw, y0 = base - H + 1.4;
    crownCracks += `M${P([x0, y0])} Q${P([x0 + out * 0.6, y0 + drop * 0.2])} ${P([x0 + out, y0 + drop])}`;
  }
  return {
    svg: `<path d="${outline}" fill="${col('bark')}"/><path d="${smooth(sh, true)}" fill="${col('barkShade')}"/>${patches}${knobs}` +
      `<path d="${cracks}${crownCracks}" stroke="${col('crack')}" stroke-width="0.6" fill="none" stroke-linecap="round"/>` +
      `<path d="${dots}" stroke="${col('lenticel')}" stroke-width="0.6" stroke-linecap="round"/>`,
    top: [nx, base - H - nh + 1.5], R, H,
    crease: `<path d="M${P([nx - nw * 0.9, base - H * 0.98])} Q${P([nx - nw * 0.2, base - H + 1.6])} ${P([nx + nw * 0.5, base - H * 0.99])}" stroke="${col('crack')}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`,
  };
}
// A vine is a list of segments [length, curl in degrees per px], so it can rise, turn and droop.
function stephaniaStemPts(def, si, top, wilt) {
  const st = def.stems[si];
  const o = [top[0] + st.x, top[1]];
  const pts = [o], angs = [st.a];
  let p = o, ang = st.a, len = 0;
  for (const [n, curl] of [...st.segs, [12, 0]]) {
    for (let q = 0; q < n; q++) {
      // A thirsty vine droops further toward the soil.
      ang += curl + wilt * 0.35 * Math.sign(st.side) * clamp(len / 30);
      p = add(p, rot([0, -1], ang));
      pts.push(p); angs.push(ang);
      len++;
    }
  }
  return { pts, angs, len: st.segs.reduce((a2, sg) => a2 + sg[0], 0) };
}
// Round leaf with a soft tip; the petiole joins inside the blade (peltate), so veins radiate.
function stephaniaLeaf(def, x, y, ang, R, fy, col, w) {
  const c = def.colors;
  const cy = -R * 0.62;
  const blade = pileaLeafPath(R * 0.98, R, cy);
  const vc = mix(col, wiltColor(c.vein, w), 0.3), vs = mix(col, wiltColor(c.vein, w), 0.14);
  let main = `M0 ${r1(cy + R * 0.3)} L0 ${r1(cy - R * 0.9)}`, side = '';
  for (const a of [-115, -62, 62, 115]) {
    const e = rot([0, -R * 0.82], a);
    side += `M0 ${r1(cy + R * 0.3)} Q${r1(e[0] * 0.45)} ${r1(cy + R * 0.3 + e[1] * 0.55)} ${r1(e[0])} ${r1(cy + R * 0.3 + e[1])}`;
  }
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(ang)}) scale(1 ${r1(fy * 100) / 100})"><path d="${blade}" fill="${col}"/>` +
    `<path d="${main}" stroke="${vc}" stroke-width="0.45" fill="none" stroke-linecap="round"/><path d="${side}" stroke="${vs}" stroke-width="0.35" fill="none" stroke-linecap="round"/></g>`;
}
function renderStephania(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const full = stephaniaFull(def);
  const k = clamp(g / full);
  const tb = stephaniaTuber(def, k, c, w);

  // Vines grow continuously from their start day; leaves appear behind the growing tip.
  const sps = def.stems.map((_, si) => stephaniaStemPts(def, si, tb.top, w));
  const Ls = def.stems.map((s, si) => clamp((g - s.t0) / (sps[si].len * s.rate)) * sps[si].len);
  let stems = '';
  def.stems.forEach((s, si) => {
    if (Ls[si] > 0.5) stems += taperedStem(sps[si], Ls[si], s.w * (0.55 + 0.45 * clamp(Ls[si] / sps[si].len)));
  });

  // Leaves grow all around the vine on a 137.5° spiral, reaching up toward the light. A leaf on the
  // near side sits over the vine and hides part of it; one on the far side sits behind it.
  const back = [], leaves = [];
  def.stems.forEach((s, si) => {
    const L = Ls[si], total = sps[si].len;
    let j = 0;
    const lr = rng(def.seed + si * 17);
    for (let h = s.leafFrom; h < L - 2; h += def.gap) {
      const s0 = clamp(0.5 + (0.5 * (L - h)) / def.leafGrowPx);
      const { pt, ang } = stemAt(sps[si], h);
      const near = h / total; // 0 at the crown, 1 at the tip
      const rr = [lr(), lr(), lr()];
      const phi = rad(j * 137.5 + si * 50 + rr[0] * 24);
      const lateral = Math.cos(phi), depth = Math.sin(phi);

      // Petiole direction: around the vine (its normal in the picture, plus toward or away from
      // the viewer) mixed with up. Thirsty leaves hang down.
      const N = rot([0, -1], ang + 90);
      const up = 0.5 + 0.25 * rr[1] - w * 1.1;
      const dir = [N[0] * lateral * 0.85, N[1] * lateral * 0.85 - up];
      const dz = depth * 0.85;
      const flat = Math.hypot(dir[0], dir[1]);
      const shown = flat / Math.hypot(flat, dz); // a leaf pointing at the viewer looks short
      const pa = Math.atan2(dir[0], -dir[1]) * 180 / Math.PI;
      const pl = def.petiole * (0.5 + 0.5 * s0) * (1.1 - 0.4 * near) * (0.35 + 0.65 * shown);
      const mid = add(pt, rot([0, -pl * 0.5], pa - 10 * lateral));
      const end = add(pt, rot([0, -pl], pa));
      const R = def.leafR * (0.4 + 0.6 * s0) * (1.05 - 0.35 * near) * (j % 3 === 2 ? 0.86 : 1);

      // Tone: older leaves (near the crown) deeper, the newest lightest, far ones a step darker.
      const tone = Math.max(0, Math.min(c.leaves.length - 1, Math.round(near * (c.leaves.length - 1)) + (j % 3 === 1 ? -1 : 0) - (depth < -0.3 ? 1 : 0)));
      const col = wiltColor(s0 < 0.6 ? c.young : c.leaves[tone], w);
      // Leaves facing the viewer look round; ones turned sideways look narrower.
      const fy = 0.58 + 0.3 * Math.abs(depth) + 0.12 * rr[2] - w * 0.2;
      const svg = `<path d="M${P(pt)} Q${P(mid)} ${P(end)}" stroke="${wiltColor(c.petiole, w)}" stroke-width="${r1(0.55 + 0.35 * s0)}" fill="none" stroke-linecap="round"/>` +
        stephaniaLeaf(def, end[0], end[1], pa * 0.7 + (rr[2] - 0.5) * 36, R, fy, col, w);
      (depth < -0.2 ? back : leaves).push({ z: depth, svg });
      j++;
    }
    // A tiny folded leaf at each growing tip.
    if (L > 3) {
      const { pt, ang } = stemAt(sps[si], L);
      leaves.push({ z: 9, svg: pathAt(ovateLeaf(3.4, 2.4), pt[0], pt[1], ang, wiltColor(c.young, w)) });
    }
  });
  back.sort((p, q) => p.z - q.z);
  leaves.sort((p, q) => p.z - q.z);

  // Rewards: umbels of tiny pale flowers in the leaf axils that ripen into orange-red berries.
  let fl = '';
  def.berries.forEach((b, j) => {
    const t = g - full - j * def.berryEvery;
    if (t < 0 || Ls[b.stem] < b.h + 2) return;
    const { pt, ang } = stemAt(sps[b.stem], b.h);
    const ripe = clamp((t - 1.2) / 1.5);
    const stalkEnd = add(pt, rot([0, 5], ang + b.side * 50));
    fl += `<path d="M${P(pt)} L${P(stalkEnd)}" stroke="${wiltColor(c.petiole, w)}" stroke-width="0.5"/>`;
    for (let q = 0; q < b.n; q++) {
      const a = ang + b.side * 50 + 180 + (q - (b.n - 1) / 2) * 26;
      const p = add(stalkEnd, rot([0, -2.6 - (q % 2) * 0.9], a));
      fl += `<path d="M${P(stalkEnd)} L${P(p)}" stroke="${wiltColor(c.petiole, w)}" stroke-width="0.35"/>` +
        `<circle cx="${r1(p[0])}" cy="${r1(p[1])}" r="${r1(ripe > 0 ? 0.9 + 0.6 * ripe : 0.75)}" fill="${wiltColor(ripe <= 0 ? c.flower : ripe < 0.6 ? c.berryYoung : (q % 2 ? c.berryDeep : c.berry), w * 0.7)}"/>`;
    }
  });

  return tb.svg + back.map((l) => l.svg).join('') + `<path d="${stems}" fill="${wiltColor(c.stem, w)}"/>` + tb.crease + leaves.map((l) => l.svg).join('') + fl;
}
const stephaniaFull = (def) => Math.max(...def.stems.map((s) => s.t0 + s.segs.reduce((a, sg) => a + sg[0], 0) * s.rate)) + def.leafGrowPx * 0.1;

// ---------- purple shamrock (Oxalis triangularis, cây bướm đêm) ----------
// A clump of thin petioles rising from small bulbs in the soil, each holding three triangular
// purple leaflets. The leaflets are drawn a little more like butterfly wings than the real plant:
// the two front ones larger and swept out to the sides, each folded along its midrib so its two
// halves show two tones. Pale pink flowers on thin stalks rise above the leaves. At wilt the
// leaflets fold down, as the real plant does at night.
// Leaflet half (s = 1 right, -1 left): a narrow point at the leaf centre widening to a softly
// rounded outer corner; the outer edge runs back in to a shallow notch at the midrib.
const triHalf = (L, W, s) => `M0 0 C${r1(s * W * 0.12)} ${r1(L * 0.2)} ${r1(s * W * 0.34)} ${r1(L * 0.58)} ${r1(s * W * 0.43)} ${r1(L * 0.84)} C${r1(s * W * 0.5)} ${r1(L * 0.98)} ${r1(s * W * 0.4)} ${r1(L * 1.04)} ${r1(s * W * 0.28)} ${r1(L * 1.01)} C${r1(s * W * 0.16)} ${r1(L * 0.98)} ${r1(s * W * 0.06)} ${r1(L * 0.93)} 0 ${r1(L * 0.87)}Z`;
function triLeaf(def, x, y, R, fy, tilt, cols, fold) {
  let out = '';
  for (const a0 of [180, 300, 60]) {
    // Folding (wilt) closes each leaflet along its midrib and swings it down.
    const a = a0 + (180 - a0) * 0.85 * fold;
    const L = R * (1 - 0.1 * fold), W = R * def.leafW * (1 - 0.6 * fold);
    // Each leaflet is folded a little along its midrib, so its two halves catch the light differently.
    out += `<g transform="rotate(${r1(a)})"><path d="${triHalf(L, W, -1)}" fill="${cols[0]}"/><path d="${triHalf(L, W, 1)}" fill="${cols[1]}"/></g>`;
  }
  return `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(tilt)}) scale(1 ${r1(fy * 100) / 100})">${out}</g>`;
}
function renderTriangularis(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const full = fullAt(def.n, def.every, def.grow);
  const r = rng(def.seed);

  const vis = [];
  for (let i = 0; i < def.n; i++) {
    const rr = [r(), r(), r(), r(), r(), r()];
    const s = leafSize(g, i, def.every, def.grow);
    if (s > 0) vis.push({ i, s, rr });
  }

  // Leaves: a loose 3D spiral; young leaves stand up in the middle, old ones lean out.
  // Stalks go under every leaf, so the leaves hide most of them.
  const nv = vis.length, items = [];
  let stalks = '';
  vis.forEach(({ i, s, rr }, k) => {
    const age = nv > 1 ? (nv - 1 - k) / (nv - 1) : 0;
    const th = rad(i * 137.5 + def.seed * 11);
    const phi = rad(6 + 62 * age + rr[0] * 12 + w * 22);
    const len = def.petiole * (0.7 + 0.45 * rr[1]) * (0.5 + 0.5 * s) * (1 + 0.15 * age);
    const base = [OX + (rr[2] - 0.5) * def.spread + Math.cos(th) * 3, OY + 1 + rr[3] * 2];
    const X = Math.sin(phi) * Math.cos(th), Y = Math.cos(phi), Z = Math.sin(phi) * Math.sin(th);
    let tip = [base[0] + X * len * 1.05, base[1] - (Y * Math.cos(OX_PITCH) - Z * Math.sin(OX_PITCH)) * len + w * 14 * (0.4 + age)];
    const R = def.leafR * (0.5 + 0.5 * s) * (0.9 + 0.2 * rr[4]);
    // Over the pot, a leaf must stay above the rim; only leaves out past the pot's sides may hang lower.
    if (Math.abs(tip[0] - OX) < def.pot.w / 2 + 2 + R * 0.9) tip = [tip[0], Math.min(tip[1], OY - 4 - R * 0.85)];
    // Stalks always rise first, then arch out, so low leaves hang over the rim instead of growing out of the pot wall.
    const mid = [base[0] + X * len * 0.4, Math.min(base[1] - len * (0.62 + 0.25 * age), tip[1] - 6)];

    // Three close purples from old/far (deep) to young (light); each leaf has a light and a deep half.
    const tone = Math.max(0, Math.min(c.leaves.length - 2, Math.floor((1 - age) * (c.leaves.length - 1.01)) - (i % 3 === 1 ? 1 : 0)));
    const lightLeft = i % 2 === 0;
    const cols = [wiltColor(c.leaves[lightLeft ? tone + 1 : tone], w), wiltColor(c.leaves[lightLeft ? tone : tone + 1], w)];
    const fy = 0.78 + 0.22 * rr[5];
    const tilt = X * 40 * (0.3 + age) + (rr[5] - 0.5) * 60;
    const fold = clamp(w * 1.25) * (0.6 + 0.4 * age);
    stalks += `<path d="M${P(base)} Q${P(mid)} ${P(tip)}" stroke="${wiltColor(c.petiole[i % 2], w)}" stroke-width="${r1(0.7 + 0.35 * s)}" fill="none" stroke-linecap="round"/>`;
    items.push({ z: Z, svg: triLeaf(def, tip[0], tip[1], R, fy, tilt, cols, fold) });
  });
  items.sort((a, b) => a.z - b.z);

  // Flowers: small clusters of pale pink trumpets on stalks above the leaves.
  let fl = '';
  def.flowers.forEach((f) => {
    const t = g - full - f.after;
    if (t < 0) return;
    const stage = t < 1.4 ? 0 : t < 2.6 ? 1 : 2;
    const h = f.h * clamp(0.55 + t / 3) * (1 - 0.25 * w);
    const base = [OX + f.x, OY + 1];
    const top = [base[0] + f.lean * (1 + w * 1.5), base[1] - h + w * 8];
    const mid = [base[0] + f.lean * 0.25 + (f.bow || 0), base[1] - h * 0.55];
    fl += `<path d="M${P(base)} Q${P(mid)} ${P(top)}" stroke="${wiltColor(c.petiole[1], w)}" stroke-width="0.8" fill="none" stroke-linecap="round"/>`;
    for (const [dx, dy, da, ds] of f.cluster) {
      const p = [top[0] + dx, top[1] + dy];
      fl += `<path d="M${P(top)} L${P(p)}" stroke="${wiltColor(c.petiole[1], w)}" stroke-width="0.6" stroke-linecap="round"/>` +
        oxalisFlower(def, p[0], p[1], f.size * ds * (stage === 2 ? 1 : 0.85), stage, f.lean * 0.6 + da, w);
    }
  });
  return stalks + fl + items.map((x) => x.svg).join('');
}
const triFull = (def) => fullAt(def.n, def.every, def.grow);

// ---------- swallowtail plant (Christia obcordata, cây sọc bướm) ----------
// A thin upright stem like pilea, with leaves set one by one around each stem on a 3D spiral.
// Each leaf is a swallowtail: narrow at the stalk, widening to two rounded wing tips with a shallow
// notch between them, folded a little along the midrib so its two halves show two greens.
// Dark chevron stripes run from the midrib out to the edge, in two fixed colours.
// Reward: short sprays of tiny lilac pea flowers at the stem tips.

// Wing half (s = 1 right, -1 left), base at the origin, pointing up.
const chrHalf = (L, W, s) => {
  const x = (f) => r1(s * W * f), y = (f) => r1(-L * f);
  return `M0 0 C${x(0.16)} ${y(0.12)} ${x(0.5)} ${y(0.44)} ${x(0.8)} ${y(0.8)} C${x(0.98)} ${y(0.98)} ${x(1.0)} ${y(1.12)} ${x(0.84)} ${y(1.13)} C${x(0.64)} ${y(1.14)} ${x(0.32)} ${y(0.96)} 0 ${y(0.9)}Z`;
};
function chrLeaf(def, at, ang, L, fx, cols, stripes, uid) {
  const W = L * def.leafW * fx;
  let out = '';
  [-1, 1].forEach((s, k) => {
    const id = `${uid}${k}`, half = chrHalf(L, W, s);
    // Stripes follow the side veins: from the midrib up and out to the edge.
    let d = '';
    for (let j = 0; j < def.stripes; j++) {
      const y0 = -L * (0.2 + j * def.stripeGap);
      d += `M${r1(-s * 1)} ${r1(y0)} L${r1(s * W * 1.3)} ${r1(y0 - L * 0.62)} `;
    }
    out += `<defs><clipPath id="${id}"><path d="${half}"/></clipPath></defs><path d="${half}" fill="${cols[k]}"/>` +
      `<path d="${d}" clip-path="url(#${id})" stroke="${stripes[k]}" stroke-width="${r1(L * def.stripeW)}" stroke-linecap="round" fill="none"/>`;
  });
  return `<g transform="translate(${P(at)}) rotate(${r1(ang)})">${out}</g>`;
}

function chrStem(def, sd, g, w, uid) {
  const c = def.colors;
  const count = Math.min(sd.n, Math.floor(g / def.every) + 1);
  const gap = def.gap * sd.scale;
  const H = (12 + gap * (count - 1) + gap * clamp((g % def.every) / def.every)) * sd.scale;
  const x0 = OX + sd.x;
  const stemPt = (h) => [x0 + sd.lean * (h / H) * (h / H) + Math.sin(h * 0.06 + sd.seed) * 1.4 * (h / H), OY + 2 - h];

  // The stem is a filled shape that tapers to a soft tip just above the newest leaf.
  const w0 = (1.1 + 0.11 * count) * sd.scale, pts = [];
  for (let k = 0; k <= 10; k++) pts.push([stemPt(H * k / 10), w0 * (1 - 0.72 * k / 10)]);
  const left = pts.map(([p, ww]) => [p[0] - ww / 2, p[1]]), right = pts.map(([p, ww]) => [p[0] + ww / 2, p[1]]).reverse();
  const stem = `<path d="${smooth(left)} L${P(right[0])} ${smooth(right).slice(1).replace(/^[^C]*/, '')} Z" fill="${wiltColor(c.stem, w)}"/>`;

  const back = [], front = [];
  for (let i = 0; i < count; i++) {
    const s = leafSize(g, i, def.every, def.grow);
    const phi = rad(i * 137.5 + sd.seed);
    const lateral = Math.sin(phi), depth = Math.cos(phi);
    const rel = count > 1 ? (count - 1 - i) / (count - 1) : 0; // 1 = oldest
    const at = stemPt(Math.max(5, H - (count - 1 - i) * gap - 3));
    const side = Math.sign(lateral) || 1;
    // Young leaves stand up near the tip; older ones lean out and, when wilting, droop.
    const ang = side * (18 + 34 * Math.abs(lateral) + 26 * rel) + side * w * 50;
    const pl = def.petiole * sd.scale * (0.5 + 0.5 * s) * (0.6 + 0.4 * rel);
    const end = add(at, rot([0, -pl], ang * 0.9));
    const L = def.leafL * sd.scale * (0.45 + 0.55 * s);
    // Leaves turned toward or away from us look narrower.
    const fx = (0.62 + 0.38 * Math.abs(lateral)) * (1 - 0.35 * w);
    const tone = Math.max(0, Math.min(c.leaves.length - 2, Math.round((1 - rel) * (c.leaves.length - 2)) - (depth < -0.3 ? 1 : 0)));
    const up = side > 0;
    const cols = [wiltColor(c.leaves[up ? tone : tone + 1], w), wiltColor(c.leaves[up ? tone + 1 : tone], w)];
    const str = [wiltColor(c.stripe[up ? 0 : 1], w), wiltColor(c.stripe[up ? 1 : 0], w)];
    const svg = `<path d="M${P(at)} L${P(end)}" stroke="${wiltColor(c.stem, w)}" stroke-width="${r1(0.55 + 0.25 * s)}" stroke-linecap="round"/>` +
      chrLeaf(def, end, ang, L, fx, cols, str, `${uid}c${sd.seed}l${i}`);
    (depth < -0.3 ? back : front).push(svg);
  }

  // Flowers: a short spray of tiny pea flowers that rises from the stem tip.
  let fl = '';
  const ft = g + sd.after - chrFull(def) - sd.bloom;
  if (ft > 0 && count === sd.n) {
    const top = stemPt(H);
    const len = def.sprayL * sd.scale * clamp(0.4 + ft / 3);
    const tip = [top[0] + sd.lean * 0.3 + w * 6, top[1] - len + w * 6];
    fl += `<path d="M${P(top)} Q${P([top[0], top[1] - len * 0.6])} ${P(tip)}" stroke="${wiltColor(c.stem, w)}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`;
    for (let k = 0; k < def.sprayN; k++) {
      const f = 0.25 + 0.75 * (k / (def.sprayN - 1));
      const p = [top[0] + (tip[0] - top[0]) * f, top[1] + (tip[1] - top[1]) * f];
      const sd2 = k % 2 ? 1 : -1;
      const q = add(p, [sd2 * 2.2, -0.6]);
      const open = ft > 0.6 + (def.sprayN - k) * 0.35; // the lowest flowers open first
      const sz = def.flowerSize * sd.scale * (open ? 1 : 0.6);
      fl += `<path d="M${P(p)} L${P(q)}" stroke="${wiltColor(c.stem, w)}" stroke-width="0.45"/>`;
      fl += open
        ? `<g transform="translate(${P(q)}) rotate(${sd2 * 35})"><ellipse cx="0" cy="${r1(-sz * 0.45)}" rx="${r1(sz * 0.55)}" ry="${r1(sz * 0.5)}" fill="${wiltColor(c.petals[0], w)}"/><ellipse cx="${r1(sd2 * sz * 0.2)}" cy="${r1(-sz * 0.12)}" rx="${r1(sz * 0.3)}" ry="${r1(sz * 0.24)}" fill="${wiltColor(c.petals[1], w)}"/></g>`
        : `<ellipse cx="${r1(q[0])}" cy="${r1(q[1] - sz * 0.3)}" rx="${r1(sz * 0.32)}" ry="${r1(sz * 0.45)}" fill="${wiltColor(c.bud, w)}"/>`;
    }
  }
  return back.join('') + stem + front.join('') + fl;
}
function renderChristia(def, st) {
  // One stem today; side stems (back: true sits behind) can be added in the def.
  const stem = (sd) => (st.growth > sd.after ? chrStem(def, sd, st.growth - sd.after, st.wilt, st.uid) : '');
  return def.stems.filter((s) => s.back).map(stem).join('') + def.stems.filter((s) => !s.back).map(stem).join('');
}
const chrFull = (def) => Math.max(...def.stems.map((s) => s.after + fullAt(s.n, def.every, def.grow)));

// ---------- mai vàng (Ochna integerrima) bonsai, informal upright ----------
// A twisted S-shaped trunk, whose flared foot splits into roots arching just above the soil,
// carries a domed crown.
// Simple toothed leaves alternate along short twigs. The reward is the Tết bloom: green buds take
// the leaves' places (growers strip the leaves so the tree flowers), then open into five-petal yellow
// flowers that cover the whole crown while keeping its pads; some buds wait for the next flush.
function maiPath(o, a0, segs, k) {
  const pts = [o], angs = [a0];
  let p = o, ang = a0;
  for (const [n, curl] of [...segs, [10, 0]]) {
    for (let q = 0; q < n * k; q++) {
      ang += curl / k;
      p = add(p, rot([0, -1], ang));
      pts.push(p); angs.push(ang);
    }
  }
  return { pts, angs, len: segs.reduce((s, sg) => s + sg[0], 0) * k };
}
function maiBranchPts(def, bi, k, cache) {
  if (cache[bi]) return cache[bi];
  const b = def.branches[bi];
  let o, a0;
  if (b.from === undefined) {
    o = [OX + def.trunk.x + (b.x || 0), OY - def.trunk.lift + 2];
    a0 = b.a;
  } else {
    const par = maiBranchPts(def, b.from, k, cache);
    const at = stemAt(par, par.len * b.at);
    o = at.pt; a0 = at.ang + b.a;
  }
  return (cache[bi] = maiPath(o, a0, b.segs, b.from === undefined || b.from === 0 ? 1 : 0.75 + 0.25 * k));
}
// A curve as a stem path (points every ~1px with their angles), for roots.
function curveSp(p0, p1, p2) {
  const n = Math.max(4, Math.round(Math.hypot(p2[0] - p0[0], p2[1] - p0[1])));
  const pts = [], angs = [];
  for (let q = 0; q <= n; q++) {
    const t = q / n, u = 1 - t;
    pts.push([u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1]]);
    const d = [2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]), 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1])];
    angs.push((Math.atan2(d[0], -d[1]) * 180) / Math.PI);
  }
  return { pts, angs, len: n };
}
// Collects flat shapes by colour, so a crown of hundreds of leaves and flowers stays a few SVG paths.
function maiPaint() {
  const m = new Map();
  return { add: (col, d) => m.set(col, (m.get(col) || '') + d), svg: (attr = 'fill') => [...m].map(([col, d]) => (attr === 'fill' ? `<path d="${d}" fill="${col}"/>` : `<path d="${d}" stroke="${col}" stroke-width="${attr}" fill="none" stroke-linecap="round"/>`)).join('') };
}
// Roots: thick roots grow out of the trunk's flared foot, arch a little above the soil (with gaps
// under them) and dive in at their tips. Same bark colour as the trunk, so they join it seamlessly;
// only their undersides take the shade tone.
function maiRoots(def, c, x0, yb, front) {
  let svg = '', shade = '';
  const W = def.trunk.w;
  def.trunk.roots.forEach(([dx, reach, w, arch, isFront]) => {
    if (!!isFront !== front) return;
    const s = Math.sign(dx) || 1, p0 = [x0 + dx * W * 0.34, yb - 3];
    const p2 = [x0 + dx * W * 0.34 + s * reach, OY + (def.trunk.rootEnd ?? 1.5)], p1 = [p0[0] + s * reach * 0.55, yb - arch];
    const sp = curveSp(p0, p1, p2);
    svg += maiLimb(sp, sp.len, w, def.trunk.rootTip ?? 1.6, c.bark, 0.1);
    // Underside shade: a narrower band along the lower edge, from where the root leaves the trunk.
    const k0 = Math.round(sp.len * 0.3), k1 = Math.round(sp.len * 0.8);
    const low = { pts: sp.pts.slice(k0, k1).map((p, q) => { const nr = rot([s, 0], sp.angs[k0 + q]); return add(p, [nr[0] * w * 0.22, nr[1] * w * 0.22]); }), angs: sp.angs.slice(k0, k1), len: k1 - k0 - 1 };
    shade += maiLimb(low, low.len, w * 0.4, w * 0.15, c.barkShade, 0);
  });
  return svg + shade;
}
// A limb with a gently uneven width (old wood swells and pinches), a rounded tip and a soft foot.
function maiLimb(sp, L, w0, w1, col, wob = 0, flare = 0) {
  if (!wob && !flare) {
    const [body, foot] = adeniumBranch(sp, L, w0, w1);
    return `<path d="${body}" fill="${col}"/><path d="${foot}" fill="${col}"/>`;
  }
  const n = Math.max(6, Math.round(L / 3));
  const left = [], right = [];
  for (let q = 0; q <= n; q++) {
    const h = (L * q) / n, { pt, ang } = stemAt(sp, h);
    const base = w1 + (w0 - w1) * Math.pow(Math.max(0, 1 - h / L), 1.15) + flare * Math.exp(-h / 6);
    const wl = base * (1 + wob * Math.sin(h / 7 + 1)), wr = base * (1 + wob * Math.sin(h / 9 + 3));
    const nr = rot([1, 0], ang);
    left.push([pt[0] - nr[0] * wl / 2, pt[1] - nr[1] * wl / 2]);
    right.push([pt[0] + nr[0] * wr / 2, pt[1] + nr[1] * wr / 2]);
  }
  const tip = stemAt(sp, L + w1 * 0.45).pt;
  return `<path d="${smooth([...left, tip, ...right.reverse()], true)}" fill="${col}"/>`;
}
// Mai leaf: one simple blade, widest a little past the middle, wedge base, pointed tip and a finely
// toothed edge on its outer part. Returned in place (absolute coordinates) so leaves can share paths.
function maiLeafD(p0, ang, L, W) {
  const n = 10, side = [];
  for (let q = 1; q < n; q++) {
    const t = q / n;
    const tooth = t > 0.3 && t < 0.92 && q % 2 ? 1.12 : 1;
    side.push([(W / 2) * Math.sin(Math.PI * Math.pow(t, 1.2)) * tooth, -L * t]);
  }
  const pts = [[0, 0], ...side, [0, -L], ...side.reverse().map(([x, y]) => [-x, y])];
  return 'M' + pts.map((p) => P(add(p0, rot(p, ang)))).join('L') + 'Z';
}
// Peach leaf: long and slightly curved, with a finely toothed edge.
function peachLeafD(base, angle, length, width) {
  const p = (x, y) => P(add(base, rot([x * width, -y * length], angle)));
  return `M${p(0, 0)}C${p(-0.35, 0.07)} ${p(-0.65, 0.24)} ${p(-0.53, 0.36)}
    Q${p(-0.61, 0.43)} ${p(-0.46, 0.46)}Q${p(-0.49, 0.54)} ${p(-0.34, 0.56)}
    Q${p(-0.36, 0.63)} ${p(-0.22, 0.66)}C${p(-0.16, 0.79)} ${p(0.13, 0.92)} ${p(0.26, 1)}
    C${p(0.30, 0.93)} ${p(0.28, 0.83)} ${p(0.36, 0.72)}Q${p(0.43, 0.65)} ${p(0.35, 0.61)}
    Q${p(0.46, 0.56)} ${p(0.37, 0.51)}Q${p(0.50, 0.45)} ${p(0.41, 0.40)}
    C${p(0.43, 0.28)} ${p(0.26, 0.10)} ${p(0, 0)}Z`;
}

// Double peach blossoms have a broad outer whorl and shorter, darker inner petals.
function peachFlower(c, pt, size, stage, ang, w, paint, tone) {
  const s = size * (1 - 0.2 * w);
  const budPoint = (x, y) => P(add(pt, rot([x * s, y * s], ang)));
  const whorl = (count, angle, length, width, color) => {
    let d = '';
    for (let i = 0; i < count; i++) {
      const a = angle + i * 360 / count;
      const p = (x, y) => P(add(pt, rot([x * s * width, y * s * length], a)));
      d += `M${p(0, 0)}C${p(-0.44, -0.38)} ${p(-0.39, -0.92)} ${p(-0.07, -0.96)}C${p(0.22, -1.06)} ${p(0.48, -0.53)} ${p(0, 0)}Z`;
    }
    paint.add(wiltColor(color, w), d);
  };
  if (stage === 0) {
    paint.add(wiltColor(c.bud, w), `M${budPoint(0, 0.07)}C${budPoint(-0.31, -0.02)} ${budPoint(-0.36, -0.51)} ${budPoint(-0.13, -0.62)}C${budPoint(0.13, -0.78)} ${budPoint(0.43, -0.48)} ${budPoint(0.30, -0.23)}Q${budPoint(0.23, 0.01)} ${budPoint(0, 0.07)}Z`);
    paint.add(wiltColor(c.sepal, w), `M${budPoint(0, 0.10)}Q${budPoint(-0.24, 0.04)} ${budPoint(-0.27, -0.24)}Q${budPoint(-0.06, -0.19)} ${budPoint(0, -0.10)}Q${budPoint(0.12, -0.28)} ${budPoint(0.31, -0.30)}Q${budPoint(0.28, 0.07)} ${budPoint(0, 0.10)}Z`);
    return;
  }
  if (stage === 1) {
    whorl(3, ang - 53, 0.75, 0.8, tone);
    whorl(2, ang - 20, 0.51, 0.58, c.innerPetal);
    paint.add(wiltColor(c.sepal, w), `M${budPoint(-0.23, -0.13)}Q${budPoint(0, 0.01)} ${budPoint(0.24, -0.14)}Q${budPoint(0.19, 0.11)} ${budPoint(0, 0.12)}Q${budPoint(-0.19, 0.11)} ${budPoint(-0.23, -0.13)}Z`);
    return;
  }
  whorl(5, ang, 1, 1, tone);
  whorl(5, ang + 37, 0.62, 0.65, c.innerPetal);
  let stamens = maiDisc(pt, s * 0.085);
  for (let i = 0; i < 6; i++) {
    const tip = add(pt, rot([0, -s * (i % 2 ? 0.23 : 0.18)], ang + i * 60));
    stamens += maiDisc(tip, s * 0.052);
  }
  paint.add(wiltColor(c.centre, w), stamens);
}

// Flower: five round yellow petals in two close tones, an orange centre and stamen dots.
// Drawn into shared paint buckets: buds are green, half-open ones a yellow ball in a red-brown cup.
function maiFlower(def, pt, size, stage, ang, w, paint, tone) {
  if (def.flowerForm === 'doublePeach') return peachFlower(def.colors, pt, size, stage, ang, w, paint, tone);
  const c = def.colors, s = size * (1 - 0.2 * w), [x, y] = pt;
  const dot = (cx, cy, rr) => `M${r1(cx - rr)} ${r1(cy)}a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(rr * 2)} 0a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-rr * 2)} 0Z`;
  if (stage === 0) return paint.add(wiltColor(c.bud, w), `M${r1(x - s * 0.25)} ${r1(y)}a${r1(s * 0.25)} ${r1(s * 0.3)} 0 1 0 ${r1(s * 0.5)} 0a${r1(s * 0.25)} ${r1(s * 0.3)} 0 1 0 ${r1(-s * 0.5)} 0Z`);
  if (stage === 1) {
    paint.add(wiltColor(tone, w), dot(x, y, s * 0.42));
    return paint.add(wiltColor(c.sepal, w), `M${r1(x - s * 0.4)} ${r1(y + s * 0.1)}Q${r1(x)} ${r1(y + s * 0.6)} ${r1(x + s * 0.4)} ${r1(y + s * 0.1)}Z`);
  }
  // Open flower: five oval petals in one path (each flower takes one of two close yellows, deeper
  // when it sits behind the wood) and an orange centre.
  let d = '';
  for (let q = 0; q < 5; q++) {
    const a = q * 72 + ang, dir = rot([0, -1], a);
    const b0 = [x + dir[0] * s * 0.05, y + dir[1] * s * 0.05], tp = [x + dir[0] * s * 0.9, y + dir[1] * s * 0.9];
    d += `M${P(b0)}A${r1(s * 0.3)} ${r1(s * 0.43)} ${r1(a)} 0 1 ${P(tp)}A${r1(s * 0.3)} ${r1(s * 0.43)} ${r1(a)} 0 1 ${P(b0)}Z`;
  }
  paint.add(wiltColor(tone, w), d);
  paint.add(wiltColor(c.centre, w), dot(x, y, s * 0.2));
}
// Trunk and branches in one bark colour, twisting light and shade strands on the trunk and a few
// creases. Shared by the woody bonsai plants (mai, Indian oak).
function maiWood(def, sps, g) {
  const c = def.colors;
  let wood = '';
  def.branches.forEach((b, bi) => {
    // The tree comes already grown: branches with t0 0 are there from day one.
    const grow = b.t0 <= 0 ? 1 : clamp((g - b.t0) / def.branchGrow);
    if (grow <= 0) return;
    const sp = sps[bi], L = sp.len * grow;
    const wk = b.from === undefined ? 1 : 0.75 + 0.25 * grow;
    wood += maiLimb(sp, L, b.w * wk, Math.max(1.1, b.tip * wk), c.bark, b.from === undefined ? 0.14 : b.w > 5 ? 0.08 : 0, b.from === undefined ? def.trunk.flare : 0);
  });
  // Taper the light and shade bands as they follow the trunk.
  const trunk = sps[0], tw = def.branches[0];
  for (const [phase, tone, wk, from, to, lateral = 0] of def.trunk.strands) {
    const left = [], right = [], n = 16;
    for (let q = 0; q <= n; q++) {
      const h = trunk.len * (from + (to - from) * (q / n)), { pt, ang } = stemAt(trunk, h);
      const wd = tw.tip + (tw.w - tw.tip) * Math.pow(Math.max(0, 1 - h / trunk.len), 1.15);
      const drift = Math.sin(phase + h / def.trunk.twist) * (def.trunk.strandDrift ?? 0.3);
      const off = wd * (lateral + drift), half = wd * wk * Math.sin((Math.PI * q) / n) * 0.5;
      const nr = rot([1, 0], ang);
      left.push(add(pt, [nr[0] * (off - half), nr[1] * (off - half)]));
      right.push(add(pt, [nr[0] * (off + half), nr[1] * (off + half)]));
    }
    wood += `<path d="${smooth([...left, ...right.reverse()], true)}" fill="${c[tone]}"/>`;
  }
  let crease = '';
  for (const [at, side, len] of def.trunk.creases) {
    const p = stemAt(trunk, trunk.len * at), n = rot([1, 0], p.ang), t = rot([0, -1], p.ang);
    const wd = def.branches[0].w * (1 - at * 0.8) * 0.5 * side;
    const a = add(p.pt, [n[0] * wd, n[1] * wd]), b2 = add(a, [t[0] * len - n[0] * wd * 0.3, t[1] * len - n[1] * wd * 0.3]);
    crease += `M${P(a)} Q${P(add(a, [t[0] * len * 0.5, t[1] * len * 0.5]))} ${P(b2)}`;
  }
  wood += `<path d="${crease}" stroke="${c.crease}" stroke-width="0.6" fill="none" stroke-linecap="round"/>`;
  if (def.trunk.lenticels?.length) {
    let marks = '';
    for (const [at, offset, length] of def.trunk.lenticels) {
      const { pt, ang } = stemAt(trunk, trunk.len * at);
      const point = (x, y) => P(add(pt, rot([x + offset, y], ang)));
      marks += `M${point(-length / 2, 0)}Q${point(0, -0.3)} ${point(length / 2, -0.15)}`;
    }
    wood += `<path d="${marks}" stroke="${c.lenticel || c.barkLight}" stroke-width="0.52" fill="none" stroke-linecap="round"/>`;
  }
  return wood;
}
// Tết decorations, hung on the mai while it flowers: a string of firecrackers, a mini couplet
// and a string of coins hang on red cords from bare branch ends, and gold ingots sit on
// the soil. They come one by one through the bloom. Flat blocks like the plant, never wilting.
function maiCapsule(p0, p1, wd) {
  const d = [p1[0] - p0[0], p1[1] - p0[1]], l = Math.hypot(d[0], d[1]) || 1, n = [(-d[1] / l) * wd / 2, (d[0] / l) * wd / 2], rr = r1(wd / 2);
  return `M${P(add(p0, n))}L${P(add(p1, n))}A${rr} ${rr} 0 0 1 ${P([p1[0] - n[0], p1[1] - n[1]])}L${P([p0[0] - n[0], p0[1] - n[1]])}A${rr} ${rr} 0 0 1 ${P(add(p0, n))}Z`;
}
const maiDisc = ([x, y], r) => `M${r1(x - r)} ${r1(y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
const maiDiamond = ([x, y], s) => `M${r1(x)} ${r1(y - s)}L${r1(x + s)} ${r1(y)}L${r1(x)} ${r1(y + s)}L${r1(x - s)} ${r1(y)}Z`;
function maiTassel(paint, c, [x, y]) {
  paint.add(c.gold, maiCapsule([x - 0.8, y + 0.5], [x + 0.8, y + 0.5], 1.3));
  paint.add(c.red, `M${r1(x - 0.6)} ${r1(y + 1)}L${r1(x + 0.6)} ${r1(y + 1)}L${r1(x + 1.4)} ${r1(y + 5.6)}Q${r1(x)} ${r1(y + 6.4)} ${r1(x - 1.4)} ${r1(y + 5.6)}Z`);
}
const MAI_DECO = {
  envelope(paint, c, [x, y], it, top) {
    const p = (dx, dy) => P([x + dx, y + dy]);
    paint.add(c.red, `M${p(-3.5, 0)}H${r1(x + 3.5)}v${it.len - 0.7}q0 0.7 -0.7 0.7h-5.6q-0.7 0 -0.7 -0.7Z`);
    top.add(c.redDeep, `M${p(-3.5, 0)}H${r1(x + 3.5)}Q${p(2.5, 2.7)} ${p(0, 3.1)}Q${p(-2.5, 2.7)} ${p(-3.5, 0)}Z`);
    top.add(c.gold, maiDiamond([x, y + it.len * 0.57], 1.05));
  },
  // Each paper cylinder hangs from its capped end on the same vertical braid.
  crackers(paint, c, [x, y], it, top) {
    const end = y + 3 + it.n * 2.15;
    paint.add(c.cord, `M${P([x - 0.35, y])}h0.7V${r1(end + 1)}h-0.7Z`);
    for (let i = it.n - 1; i >= 0; i--) {
      const cy = y + 3 + i * 2.15, side = i % 2 ? 1 : -1;
      const base = [x, cy], angle = side * (i % 3 === 0 ? 53 : 46);
      const p = (dx, dy) => P(add(base, rot([dx, dy], -angle)));
      paint.add(side < 0 ? c.redDeep : c.red, `M${p(-0.86, 0.65)} L${p(-0.86, it.size - 0.36)}
        Q${p(0, it.size + 0.25)} ${p(0.86, it.size - 0.36)} L${p(0.86, 0.65)} Q${p(0, 0.1)} ${p(-0.86, 0.65)}Z`);
      top.add(c.gold, `M${p(-0.78, 0.56)} Q${p(0, 0.15)} ${p(0.78, 0.56)} L${p(0.78, 1.05)}
        Q${p(0, 0.68)} ${p(-0.78, 1.05)}Z`);
    }
    top.add(c.gold, maiDisc([x, y + 1], 0.95));
    maiTassel(paint, c, [x, end]);
  },
  // One red strip under a little gold rod, with gold diamonds where the words go.
  couplet(paint, c, [x, y], it, top) {
    paint.add(c.red, maiDiamond([x, y - 1.2], 1.4));
    paint.add(c.goldDeep, maiCapsule([x - 3.4, y], [x + 3.4, y], 1.2));
    paint.add(c.red, `M${r1(x - 2.3)} ${r1(y + 0.5)}h4.6v${it.len}q0 0.7 -0.7 0.7h-3.2q-0.7 0 -0.7 -0.7Z`);
    for (let q = 0; q < 3; q++) top.add(c.gold, maiDiamond([x, y + 0.5 + it.len * (q + 0.62) / 3.4], 1.5));
    maiTassel(paint, c, [x, y + 1.2 + it.len]);
  },
  // Round coins with square holes, threaded on the cord.
  coins(paint, c, [x, y], it, top) {
    paint.add(c.red, maiDiamond([x, y + 1], 1.6));
    for (let q = 0; q < it.n; q++) {
      const p = [x, y + 5 + q * 5.6];
      paint.add(q % 2 ? c.goldDeep : c.gold, maiDisc(p, 2.6));
      top.add(c.hole, `M${r1(p[0] - 0.75)} ${r1(p[1] - 0.75)}h1.5v1.5h-1.5Z`);
    }
    maiTassel(paint, c, [x, y + 2.4 + it.n * 5.6]);
  },
};
// A gold ingot: a boat with curled-up ends and a dome in the middle.
function maiIngot(paint, c, [x, y], s) {
  const p = (dx, dy) => `${r1(x + dx * s)} ${r1(y + dy * s)}`;
  paint.add(c.goldDeep, `M${p(-5.6, -3.4)}Q${p(0, -5.4)} ${p(5.6, -3.4)}Q${p(0, -2.4)} ${p(-5.6, -3.4)}Z`);
  paint.add(c.goldLight, maiDisc([x, y - 2.6 * s], 2.5 * s));
  paint.add(c.gold, `M${p(-5.6, -3.4)}Q${p(-4.2, 0.4)} ${p(-2.4, 0.6)}L${p(2.4, 0.6)}Q${p(4.2, 0.4)} ${p(5.6, -3.4)}Q${p(0, -1.2)} ${p(-5.6, -3.4)}Z`);
}
function maiDecor(def, sps, tb) {
  const c = def.colors, cords = maiPaint(), hung = maiPaint(), marks = maiPaint(), ingots = maiPaint();
  for (const it of def.deco.hang) {
    if (tb < it.at) continue;
    const sp = sps[it.branch], { pt, ang } = stemAt(sp, sp.len * it.t);
    const wrap = (x, y) => add(pt, rot([x, y], ang));
    const knot = wrap(0.85, 0.12), at = [knot[0], knot[1] + it.drop];
    cords.add(c.cord, `M${P(wrap(-0.7, -0.35))}Q${P(wrap(0.1, -0.9))} ${P(knot)}L${P(at)}`);
    MAI_DECO[it.kind](hung, c, at, it, marks);
  }
  for (const [dx, s, at] of def.deco.ingots) if (tb >= at) maiIngot(ingots, c, [OX + def.trunk.x + dx, OY - 3.6], s);
  return { hung: cords.svg('0.45') + hung.svg() + marks.svg(), ingots: ingots.svg() };
}
function renderMai(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const full = maiFull(def);
  const k = clamp(g / full);
  const r = rng(def.seed);
  const cache = {};

  // Wood: trunk and branches in one bark colour, with a few creases on the trunk.
  const sps = def.branches.map((_, bi) => maiBranchPts(def, bi, k, cache));
  const wood = maiWood(def, sps, g);

  // Sprays: short twigs off the outer part of each branch. Leaves sit one by one, alternating, and
  // crowd toward the twig's tip. Once the tree is full, buds appear where the leaves are and the
  // leaves drop as they come (a few bronze young ones stay), so the bloom keeps the crown's pads.
  // Mai is a seasonal plant: it flowers early (buds about a week in) and keeps its flowers for
  // more than half of the 21 days, because for this plant the flowers matter more than the leaves.
  const tb = g - def.budStart;
  const peach = def.flowerForm === 'doublePeach';
  const leafDrop = peach ? clamp((tb + 0.75) / 0.95) : clamp(tb / def.budAt) * 0.94;
  const leafPath = peach ? peachLeafD : maiLeafD;
  const leafBack = maiPaint(), leafFront = maiPaint(), twigs = maiPaint(), stalks = maiPaint();
  const spots = []; // one flower each: [stalk base, flower point, depth]
  def.branches.forEach((b, bi) => {
    const sp = sps[bi];
    // A few clusters on the upper trunk, so flowers also hang over the wood.
    if (bi === 0) {
      for (let h = sp.len * 0.55; h < sp.len; h += def.spurGap) {
        const at = stemAt(sp, h), side = r() < 0.5 ? -1 : 1, nr = rot([side, 0], at.ang), wd = b.w * (1 - h / sp.len) * 0.5;
        const base = add(at.pt, [nr[0] * wd, nr[1] * wd]);
        for (let j = 0; j < 2; j++) spots.push([base, add(base, rot([0, -4.5], at.ang + side * (50 + j * 50))), r() - 0.1]);
      }
    }
    if (!b.sprays) return;
    const grow = clamp(def.padStart + (1 - def.padStart) * (g - b.t0) / def.padGrow);
    const n = Math.round(b.sprays * grow);
    for (let q = 0; q < b.sprays; q++) {
      const rr = [r(), r(), r(), r(), r(), r(), r(), r()];
      if (q >= n) continue;
      const at = stemAt(sp, (sp.len - (b.bare || 0)) * (0.3 + 0.72 * Math.sqrt(rr[0])));
      // Twigs grow up and out; one that would point down is turned to the branch's upper side.
      let side = q % 2 ? -1 : 1;
      const down = (a) => { const n = ((a % 360) + 360) % 360; return n > 135 && n < 225; };
      if (down(at.ang + side * 50)) side = -side;
      const ta = at.ang + side * (30 + rr[2] * 40) + w * side * 30;
      const TL = def.sprayL * (0.75 + 0.45 * rr[3]) * (0.7 + 0.3 * grow);
      const tip = add(at.pt, rot([0, -TL], ta));
      twigs.add(wiltColor(c.twig, w), `M${P(at.pt)}L${P(tip)}`);
      const z = rr[6] - 0.5, back = z < -0.2;
      const tone = back ? 0 : 1 + Math.floor(rr[7] * (c.leaves.length - 1));
      const count = 4 + Math.floor(rr[4] * 3);
      for (let j = 0; j < count; j++) {
        const last = j === count - 1;
        const t = last ? 1 : 0.35 + 0.65 * Math.pow(j / (count - 1), 0.7);
        const p0 = add(at.pt, rot([0, -TL * t], ta));
        // About 45 degrees off the twig, sagging a little; the tip leaf carries on the twig's line.
        const sd = j % 2 ? -1 : 1, la = last ? ta : ta + sd * (40 + 14 * rr[(j + 2) % 8] + w * 40);
        const sag = (((la % 360) + 360) % 360 < 180 ? 1 : -1) * 10;
        const L = def.leafL * (0.75 + 0.25 * t) * (0.85 + 0.3 * rr[5]) * (last ? 0.8 : 1), W = L * def.leafW;
        // Each leaf spot gets a flower stalk, so the bloom fills the same pads the leaves did.
        if (!last || rr[3] < 0.5) spots.push([p0, add(p0, rot([0, -L * (def.flowerStalk ?? 0.55)], la + sag)), z]);
        const young = last && rr[1] < (peach ? 0.09 : 0.22);
        if (!young && rr[(j % 7) + 1] < leafDrop) continue;
        const col = young ? (tb > 0 || rr[2] < 0.3 ? c.copper : c.young) : c.leaves[tone];
        (back ? leafBack : leafFront).add(wiltColor(col, w), leafPath(p0, la + sag, L, W));
      }
    }
  });

  // Buds come in quickly after the leaves are full, then open in waves; a share stays green for
  // the next flush, since mai blooms several times in a row.
  const fls = [], fallen = [];
  if (tb > 0) {
    const r2 = rng(def.seed + 7), r3 = rng(def.seed + 11);
    spots.forEach(([base, pt, z]) => {
      const fr = [r2(), r2(), r2(), r2(), r2()];
      const dr = [r3(), r3(), r3(), r3(), r3()];
      if (fr[3] > def.flowerShare || tb < fr[0] * def.budAt || (w > 0.5 && fr[0] > 0.5)) return;
      const open = tb - def.budAt - fr[0] * def.bloomAt;
      const stage = fr[1] < def.lateBuds || open < 0 ? 0 : open < 0.8 ? 1 : 2;
      const fp = add(pt, [0, w * 3]);
      // After the full bloom each watering lets a few open flowers go: their petals fall onto the
      // soil under the tree and stay a while; only the most recent ones are kept, so the ground
      // stays covered without the count growing. By the end the tree keeps about 60% of its flowers.
      const dropAt = def.drop.from + dr[0] * (def.drop.to - def.drop.from);
      if (stage === 2 && dr[1] < def.drop.share && g > dropAt) {
        fallen.push({ age: g - dropAt, from: fp, dr, tone: c.petals[Math.floor(dr[2] * c.petals.length)] });
        return;
      }
      stalks.add(wiltColor(c.stalk, w), `M${P(base)}L${P(fp)}`);
      // Like the leaves, flowers take one of several close yellows: deeper toward the back, lighter
      // in front, so neighbouring flowers stand apart instead of merging into one yellow patch.
      const tones = c.petals, ti = Math.max(0, Math.min(tones.length - 1, Math.floor((z + 0.5) * (tones.length - 1) + (fr[4] - 0.5) * 2.2 + 0.5)));
      const angle = peach && stage < 2 ? Math.atan2(pt[0] - base[0], base[1] - pt[1]) * 180 / Math.PI : fr[2] * 72;
      fls.push({ z: z + fr[3] * 0.1, draw: (paint) => maiFlower(def, fp, def.flowerSize * (0.82 + 0.3 * fr[4]), stage, angle, w, paint, tones[ti]) });
    });
  }
  const yb = OY - def.trunk.lift, x0 = OX + def.trunk.x;
  // Back to front in small batches: flowers in one batch share paths, and since a batch is spread
  // over the whole crown its flowers rarely overlap, so the order still reads right with few paths.
  fls.sort((a, b2) => a.z - b2.z);
  const batches = (list) => {
    let out = '';
    for (let q = 0; q < list.length; q += def.flowerBatch) {
      const paint = maiPaint();
      list.slice(q, q + def.flowerBatch).forEach((f) => f.draw(paint));
      out += paint.svg();
    }
    return out;
  };
  const flBack = batches(fls.filter((f) => f.z < -0.25)), flFront = batches(fls.filter((f) => f.z >= -0.25));
  // Fallen petals: a carpet over the soil around the roots (newest first, capped), and the ones
  // that left the tree just now still on their way down.
  const ground = maiPaint(), falling = maiPaint();
  const petal = (paint, p, s, a, col) => {
    const d = rot([0, -1], a), b0 = add(p, [-d[0] * s * 0.45, -d[1] * s * 0.45 * 0.5]), tp = add(p, [d[0] * s * 0.45, d[1] * s * 0.45 * 0.5]);
    paint.add(wiltColor(col, w), `M${P(b0)}A${r1(s * 0.26)} ${r1(s * 0.42)} ${r1(a)} 0 1 ${P(tp)}A${r1(s * 0.26)} ${r1(s * 0.42)} ${r1(a)} 0 1 ${P(b0)}Z`);
  };
  fallen.sort((a, b2) => a.age - b2.age);
  let onGround = 0;
  for (const f of fallen) {
    if (f.age > def.drop.stay || onGround >= def.drop.max) break;
    // Most petals land near the trunk, fewer toward the pot's ends.
    const u = f.dr[3] * 2 - 1, gx = OX + def.trunk.x + Math.sign(u) * Math.pow(Math.abs(u), 1.4) * def.drop.spread;
    const land = [gx, OY - 4.6 + f.dr[4] * 3];
    for (let k = 0; k < def.drop.petals; k++) {
      const jx = (((k * 7 + 3) % 5) - 2) * 1.6, jy = (((k * 3 + 1) % 3) - 1) * 0.7;
      if (f.age < def.drop.fall) {
        // Still falling: drifting down from where the flower was.
        const t = f.age / def.drop.fall, p = [f.from[0] + (land[0] - f.from[0]) * t + Math.sin(t * 6 + k) * 3 + jx * 2, f.from[1] + (land[1] - f.from[1]) * t + jy * 3];
        petal(falling, p, def.flowerSize * 0.9, f.dr[2] * 360 + k * 70 + t * 200, f.tone);
      } else {
        petal(ground, [land[0] + jx, land[1] + jy], def.flowerSize, f.dr[2] * 180 + k * 62, f.tone);
        onGround++;
      }
    }
  }
  const deco = tb > 0 ? maiDecor(def, sps, tb) : { hung: '', ingots: '' };
  return leafBack.svg() + flBack + maiRoots(def, c, x0, yb, false) + wood + maiRoots(def, c, x0, yb, true) + ground.svg() + deco.ingots +
    twigs.svg('0.7') + leafFront.svg() + stalks.svg('0.45') + flFront + deco.hung + falling.svg();
}
// Engine growth at 21 growth days (fully grown); the bloom comes well before that.
const maiFull = (def) => def.matureAt;

// ---------- Indian oak (Barringtonia acutangula) bonsai, round crown ----------
// A short, thick trunk fans out into branches that end in rosettes of obovate leaves, forming a
// round crown; a few old leaves turn yellow. The reward: long strings of small red flowers hang
// from the crown and open from the top down; spent flowers drop and carpet the soil under the
// tree (only the newest are kept). Strings come in waves, so the tree keeps flowering in cycles.
// The wood, roots and shared paint buckets come from the mai block.

// Obovate leaf, widest near the tip, with a soft point.
function lvLeafD(p0, ang, L, W) {
  const n = 9, side = [];
  for (let q = 1; q < n; q++) {
    const t = q / n;
    side.push([(W / 2) * Math.sin(Math.PI * Math.pow(t, 1.5)), -L * t]);
  }
  const pts = [[0, 0], ...side, [0, -L], ...side.reverse().map(([x, y]) => [-x, y])];
  return 'M' + pts.map((p) => P(add(p0, rot(p, ang)))).join('L') + 'Z';
}
// Flower: a brush of long red stamens fanning out from a small calyx, paler at its heart, as the
// real flowers look when they hang from the string. `dir` is where the brush points.
function lvFlower(paints, c, p, dir, s, tone, w) {
  const n = 13, spread = 140;
  let fan = '', heart = '';
  for (let q = 0; q < n; q++) {
    const a = dir + (q / (n - 1) - 0.5) * spread, L = s * (0.75 + 0.3 * (((q * 7) % 5) / 4)) * (1 - 0.18 * Math.abs(q / (n - 1) - 0.5) * 2);
    const tip = add(p, rot([0, -L], a)), sd = rot([0.32, 0], a);
    fan += `M${P(add(p, sd))}L${P(tip)}L${P([p[0] - sd[0], p[1] - sd[1]])}Z`;
    if (q % 2) { const t2 = add(p, rot([0, -L * 0.38], a)); heart += `M${P(add(p, rot([0.42, 0], a)))}L${P(t2)}L${P(add(p, rot([-0.42, 0], a)))}Z`; }
  }
  paints.fan.add(wiltColor(tone, w), fan);
  paints.heart.add(wiltColor(c.heart, w), heart);
  paints.calyx.add(wiltColor(c.calyx, w), `M${r1(p[0] - 0.75)} ${r1(p[1])}a0.75 0.75 0 1 0 1.5 0a0.75 0.75 0 1 0 -1.5 0Z`);
}
function renderIndianOak(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const full = def.matureAt, k = clamp(g / full);
  const r = rng(def.seed), cache = {};
  const sps = def.branches.map((_, bi) => maiBranchPts(def, bi, k, cache));
  const crownDef = { ...def, branches: def.crownBranches };
  const crownCache = {};
  const crownPaths = def.crownBranches.map((_, bi) => maiBranchPts(crownDef, bi, k, crownCache));
  let wood = maiWood(def, sps, g);
  // A rib: a soft, uneven ridge along a limb at a fixed place across it, tapering at both ends.
  const rib = (sp, b, flare, u, tone, wk, from, to) => {
    const left = [], right = [], n = 16;
    for (let q = 0; q <= n; q++) {
      const h = sp.len * (from + (to - from) * (q / n)), { pt, ang } = stemAt(sp, h);
      const wd = b.tip + (b.w - b.tip) * Math.pow(Math.max(0, 1 - h / sp.len), 1.15) + flare * Math.exp(-h / 6);
      const off = (u + 0.05 * Math.sin(h / def.trunk.twist + u * 4) + 0.025 * Math.sin(h / 3.1 + u * 11)) * wd;
      const half = wd * wk * Math.pow(Math.sin((Math.PI * q) / n), 0.9) * (0.8 + 0.2 * Math.sin(h / 4.3 + u * 7)) * 0.5;
      const nr = rot([1, 0], ang);
      left.push(add(pt, [nr[0] * (off - half), nr[1] * (off - half)]));
      right.push(add(pt, [nr[0] * (off + half), nr[1] * (off + half)]));
    }
    wood += `<path d="${smooth([...left, ...right.reverse()], true)}" fill="${c[tone]}"/>`;
  };
  for (const [u, tone, wk, from, to] of def.trunk.ribs) rib(sps[0], def.branches[0], def.trunk.flare, u, tone, wk, from, to);
  // The ribs carry on into the main branches from where they leave the trunk, so the fork reads as
  // one piece of wood: lit on each branch's upper side, shaded underneath.
  def.branches.forEach((b, bi) => {
    if (b.from !== 0 || b.w < 5) return;
    const top = rot([1, 0], stemAt(sps[bi], 0).ang)[1] < 0 ? 1 : -1;
    for (const [u, tone, wk, from, to] of def.branchRibs) rib(sps[bi], b, 0, u * top, tone, wk, from, to);
  });

  // Rosettes: a short twig off the branch, then a fan of leaves around its tip. Back leaves are
  // drawn behind the wood. Leaves fill in over the 21 days; some old ones turn yellow.
  const leafBack = maiPaint(), leafFront = maiPaint(), twigs = maiPaint();
  const tips = [];
  const grow = clamp(def.padStart + (1 - def.padStart) * g / def.padGrow);
  def.branches.forEach((b, bi) => {
    if (!b.rosettes) return;
    const sp = sps[bi];
    for (let q = 0; q < b.rosettes; q++) {
      const rr = [r(), r(), r(), r(), r(), r(), r(), r()];
      const along = q === b.rosettes - 1 ? 1 : 0.4 + 0.55 * (q / (b.rosettes - 1)) + rr[0] * 0.08;
      const at = stemAt(sp, sp.len * along);
      const crownPath = crownPaths[bi];
      const crown = stemAt(crownPath, crownPath.len * along);
      const up = ((at.ang % 360) + 360) % 360 > 180 ? 1 : -1; // turn toward the sky
      const ta = at.ang + (crown.ang - at.ang) * 0.75 + up * (10 + rr[1] * 30);
      const crownBase = at.pt.map((coordinate, axis) => coordinate + (crown.pt[axis] - coordinate) * 0.75);
      const tip = add(crownBase, rot([0, -def.twigL * (0.6 + 0.4 * rr[2])], ta));
      twigs.add(wiltColor(c.twig, w), `M${P(at.pt)}L${P(tip)}`);
      tips.push({ pt: tip, z: rr[3] - 0.5 });
      const n = Math.round(def.rosetteN * (0.5 + 0.5 * grow) + rr[4] * 2);
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n, la = ta + (t - 0.5) * 230 + (rr[(j + 5) % 8] - 0.5) * 18 + w * (t - 0.5) * 60;
        const back = j % 3 === 1 || rr[3] < 0.25;
        // Leaves pointing down hang a little; side leaves are shortened by the view.
        const L = def.leafL * (0.55 + 0.45 * grow) * (0.8 + 0.3 * rr[(j + 2) % 8]) * (1 - 0.25 * Math.abs(t - 0.5));
        const old = Math.abs(t - 0.5) > 0.36, yellow = old && rr[(j + 3) % 8] < def.yellowShare * 2.5;
        const tone = back ? 0 : 1 + Math.floor(rr[(j + 1) % 8] * (c.leaves.length - 1));
        const col = yellow ? c.yellow[j % c.yellow.length] : j === Math.floor(n / 2) && rr[6] < 0.4 ? c.young : c.leaves[tone];
        (back ? leafBack : leafFront).add(wiltColor(col, w), lvLeafD(tip, la, L, L * def.leafW));
      }
    }
  });

  // Flower strings: each hangs from a rosette, grows for a while, then opens from the top down;
  // each flower lives a short time, then falls. Strings come in waves every `cycle`.
  const strings = maiPaint(), buds = maiPaint(), ground = { fan: maiPaint(), heart: maiPaint(), calyx: maiPaint() };
  const fl = { fan: maiPaint(), heart: maiPaint(), calyx: maiPaint() };
  const fallen = [];
  // Strings hang from the lower half of the rosettes, spread across the crown, so they fall below it.
  const low = tips.slice().sort((a, b) => b.pt[1] - a.pt[1]).slice(0, Math.ceil(tips.length / 2));
  const xs = low.map((t) => t.pt[0]), x0c = Math.min(...xs), x1c = Math.max(...xs);
  const hangAt = (u) => low.reduce((best, t) => (Math.abs(t.pt[0] - (x0c + u * (x1c - x0c))) < Math.abs(best.pt[0] - (x0c + u * (x1c - x0c))) ? t : best));
  if (g > full) {
    const r2 = rng(def.seed + 5);
    def.strings.forEach((f, si) => {
      const fr = [r2(), r2(), r2()];
      const since = g - full - f.after;
      if (since < 0) return;
      const t = since % def.cycle;
      const from = hangAt(f.u).pt;
      const len = f.len * clamp(t / def.stringGrow) * (1 - 0.15 * w);
      // A string that has dropped all its flowers is gone.
      const n = Math.floor(f.len / def.flowerGap);
      if (t > def.stringGrow + n * def.openGap + def.flowerLife) return;
      const pt = (h) => [from[0] + Math.sin(h / 9 + fr[0] * 6) * 1.6 * (h / f.len) + f.sway * (h / f.len) * (h / f.len), from[1] + h];
      const pts = [];
      for (let h = 0; h <= len; h += 2) pts.push(pt(h));
      if (pts.length > 1) strings.add(wiltColor(c.stalk, w), 'M' + pts.map(P).join('L'));
      for (let j = 0; j < n; j++) {
        const h = 3 + j * def.flowerGap;
        if (h > len) break;
        // Each flower sits on a short stalk, alternating sides, and its brush hangs down and out.
        const side = j % 2 ? 1 : -1, base = pt(h), p = add(base, [side * 1.6, 1]);
        strings.add(wiltColor(c.stalk, w), `M${P(base)}L${P(p)}`);
        const opened = t - def.stringGrow - j * def.openGap;
        if (opened > def.flowerLife) {
          fallen.push({ age: opened - def.flowerLife, x: p[0], seed: si * 31 + j, tone: c.flowers[(si + j) % c.flowers.length] });
          continue;
        }
        if (opened < 0) { buds.add(wiltColor(c.bud, w), `M${r1(p[0] - 0.7)} ${r1(p[1])}a0.7 0.9 0 1 0 1.4 0a0.7 0.9 0 1 0 -1.4 0Z`); continue; }
        // Just opened: a short brush that grows to full length.
        const s = def.puff * (0.85 + 0.3 * ((si * 7 + j * 3) % 5) / 4) * (0.55 + 0.45 * clamp(opened / 0.3));
        lvFlower(fl, c, p, 180 - side * 32, s, c.flowers[(si + j) % c.flowers.length], w);
      }
    });
  }
  // The red carpet: fallen flowers lie flat on the soil under the crown, newest first, capped.
  fallen.sort((a, b) => a.age - b.age);
  let laid = 0;
  for (const f of fallen) {
    if (f.age > def.groundStay || laid >= def.groundMax) break;
    const rr = rng(f.seed + 1);
    const x = OX + def.trunk.x + (f.x - OX) * 0.8 + (rr() - 0.5) * 10, y = OY - 4.4 + rr() * 3;
    // Lying on the soil: the brush points sideways, flattened by the view.
    lvFlower(ground, c, [x, y], rr() < 0.5 ? 70 + rr() * 40 : 250 - rr() * 40, def.puff * 0.9, f.tone, w);
    laid++;
  }

  const yb = OY - def.trunk.lift, x0 = OX + def.trunk.x;
  const layer = (q) => q.fan.svg() + q.heart.svg() + q.calyx.svg();
  return leafBack.svg() + maiRoots(def, c, x0, yb, false) + wood + maiRoots(def, c, x0, yb, true) + layer(ground) +
    twigs.svg('0.8') + leafFront.svg() + strings.svg('0.45') + buds.svg() + layer(fl);
}

// ---------- pine forest ----------
// A small forest planting on a wide cement slab: slender pines of different heights, tallest near
// the middle, smaller ones toward the edges and the back (a step darker). Each tree is bare below
// and wears tiers of needle pads above, built from overlapping needle brushes. Saplings come up
// while the habit grows; after 21 days pale candles rise in flushes and cones hang under the pads.
// Moss covers the soil. The limbs and paint buckets come from the mai block.

// A fascicle of three or four tapered needles fanning out from a shared sheath.
function pineCluster([x, y], a, L, r) {
  const n = 4 + Math.floor(r() * 3), tips = [];
  for (let q = 0; q < n; q++) {
    const t = q / (n - 1) - 0.5, stray = q === 0 && r() < 0.5 ? -14 : q === n - 1 && r() < 0.5 ? 14 : 0;
    tips.push({ a: a + t * 85 + stray + (r() - 0.5) * 8, len: L * (1 - 0.45 * Math.abs(t)) * (0.8 + 0.4 * r()) });
  }
  tips.sort((p, q) => p.a - q.a);
  // Needles start together and separate as they fan out from the sheath.
  const sample = tips.length === 6 ? [0, 2, 3, 5] : [0, Math.floor(tips.length / 2), tips.length - 1];
  return sample.map((index) => {
    const tip = tips[index];
    const angle = rad(tip.a);
    const forward = [Math.sin(angle), -Math.cos(angle)];
    const side = [Math.cos(angle), Math.sin(angle)];
    const curl = (tip.a - a) * tip.len * 0.0017;
    const halfWidth = Math.min(0.33, tip.len * 0.073);
    const at = (along, across) => [
      x + forward[0] * tip.len * along + side[0] * across,
      y + forward[1] * tip.len * along + side[1] * across,
    ];
    return [at(0, -halfWidth * 0.42), at(0.52, -halfWidth), at(1, curl),
      at(0.47, halfWidth * 0.78), at(0, halfWidth * 0.42)];
  });
}
// Closed outlines in whole fifths of a unit, in relative steps, each starting from where the last
// one started (rounded as it goes, so it never drifts): much shorter text than absolute decimals,
// which matters for pads of hundreds of brushes. Draw them inside FIFTHS, a group scaled back down.
const FIFTHS = '<g transform="scale(0.2)">';
function relPen() {
  let sx = null, sy = null;
  const num = (v, first) => (first || v < 0 ? '' : ' ') + v;
  return (pts) => {
    const t = (v) => Math.round(v * 5);
    let cx = t(pts[0][0]), cy = t(pts[0][1]);
    let d = sx === null ? `M${cx} ${cy}l` : `m${num(cx - sx, true)}${num(cy - sy)}l`;
    sx = cx; sy = cy;
    for (let q = 1; q < pts.length; q++) {
      const nx = t(pts[q][0]), ny = t(pts[q][1]);
      d += num(nx - cx, q === 1) + num(ny - cy);
      cx = nx; cy = ny;
    }
    return d + 'z';
  };
}
// A needle pad: many overlapping clusters, back to front, so the mass comes from the needles
// themselves. Tones follow depth and height: dark at the back and under the rim, light on the
// front and top.
function pinePad(c, [cx, cy], rx, ry, L, w, r, paint, along = [], density = 2.8) {
  const tones = c.needleTones, items = [];
  const count = Math.round(rx * density);
  for (let i = 0; i < count; i++) {
    const layer = i < count * 0.3 ? 0 : i < count * 0.72 ? 1 : 2;
    if (layer === 0 && i % 2) { r(); continue; } // the back layer hides behind the others; half is enough
    const reach = [0.55, 0.8, 0.95][layer];
    const ang0 = r() * Math.PI * 2, rr = Math.sqrt(r()) * reach;
    let nu = Math.sin(ang0) * rr, nv = -Math.cos(ang0) * rr;
    if (layer === 2 && nv > 0.2 && r() < 0.6) nv = -nv * 0.6; // front clusters favour the upper rim
    const ox = cx + nu * rx + (r() - 0.5) * 2, oy = cy + nv * ry * 0.75 + (r() - 0.5) * 1.5;
    // Shoots point out and up on top; on the lower rim they reach sideways and droop.
    const a = nv < 0.25 ? nu * 58 + (r() - 0.5) * 22 : Math.sign(nu || 1) * (68 + 28 * nv) + (r() - 0.5) * 16;
    const len = L * (nv < 0 ? 0.82 : 0.95) * (0.8 + 0.35 * r()) * (layer === 0 ? 0.85 : 1);
    const t = 0.6 * (layer / 2) + 0.4 * (0.5 - nv / 2) + (r() - 0.5) * 0.35;
    const tone = nv > 0.55 ? 1 : Math.max(0, Math.min(tones.length - 1, Math.round(t * (tones.length - 1))));
    items.push({ layer, oy, tone, d: () => pineCluster([ox, oy], a + w * Math.sign(nu || 1) * 35, len, r) });
  }
  // Clusters along the branch's last stretch, above and below it, so the branch disappears into
  // the needles instead of running under the pad.
  for (const [pt, dir] of along) {
    const side = Math.sign(Math.sin(rad(dir))) || 1;
    items.push({ layer: 1, oy: pt[1] - 1, tone: 2, d: () => pineCluster([pt[0], pt[1] - 0.5], side * (25 + r() * 30), L * (0.75 + 0.3 * r()), r) });
    items.push({ layer: 2, oy: pt[1] + 1, tone: 1, d: () => pineCluster([pt[0], pt[1] + 0.5], side * (95 + r() * 30), L * (0.65 + 0.3 * r()), r) });
  }
  // Within a layer, darker brushes go first: lighter ones lie on top, and each tone stays one path.
  items.sort((p, q) => p.layer - q.layer || p.tone - q.tone || p.oy - q.oy);
  // Paint in order, starting a new shared path whenever the tone changes, so overlaps stay right.
  let out = '', cur = null, d = '', pen = relPen();
  for (const it of items) {
    if (it.tone !== cur && d) { out += `<path d="${d}" fill="${wiltColor(tones[cur], w)}"/>`; d = ''; pen = relPen(); }
    cur = it.tone;
    for (const needle of it.d()) d += pen(needle);
  }
  if (d) out += `<path d="${d}" fill="${wiltColor(tones[cur], w)}"/>`;
  paint.push(FIFTHS + out + '</g>');
  return items;
}
// A cone, tip down: overlapping scales like roof tiles, each a rounded tongue pointing to the tip,
// in staggered rows that narrow toward the tip; rows nearer the stalk lie on top. The dark core
// shows as thin gaps between the scales. A short stalk on top.
function pineCone(c, [x,y], s, tilt) {
  const stem = '<path d="M-.30 1.05Q-.20 -.45 -.48 -1.48H.02Q.35 -.40 .29 1.03Z" fill="'+c.coneDeep+'"/>';
  const core = '<path d="M-.34 .08C-1.48 .18 -2.60 1.09 -2.76 2.54C-3.03 4.53 -1.82 7.45 -.28 8.85Q.04 9.18 .40 8.72C1.86 7.44 3.20 4.81 2.89 2.73C2.63 1.12 1.33 -.09 -.34 .08Z" fill="'+c.coneShade+'"/>';
  // Wider lower scales then narrower scales near the apex, offset across the cone face.
  const scales = [
    [.04,7.33,.76,1.10,-6,c.coneDeep],
    [-.83,5.97,.95,1.40,-18,c.cone], [.77,6.22,.91,1.23,18,c.coneDeep],
    [-1.41,4.69,.89,1.47,-22,c.coneDeep], [.01,4.80,1.11,1.55,-3,c.coneLight], [1.34,4.53,.94,1.48,22,c.cone],
    [-2.04,3.11,.76,1.43,-24,c.cone], [-.76,3.26,1.05,1.62,-9,c.coneLight], [.92,3.16,1.05,1.65,10,c.cone], [2.15,3.12,.65,1.30,22,c.coneDeep],
    [-1.37,1.84,.93,1.47,-16,c.cone], [.10,1.82,1.03,1.60,5,c.coneLight], [1.65,1.62,.74,1.35,18,c.cone],
    [-.73,.72,.85,1.30,-11,c.coneLight], [.69,.66,.87,1.33,10,c.cone],
  ];
  const faces = scales.map(([sx, sy, w, h, angle, fill]) => {
    const path='M'+P([-w*.69,-h*.28])+'Q'+P([0,-h*.52])+' '+P([w*.70,-h*.29])
      +'C'+P([w*.92,h*.05])+' '+P([w*.94,h*.47])+' '+P([w*.69,h*.69])
      +'Q'+P([w*.04,h*1.04])+' '+P([-w*.56,h*.72])
      +'C'+P([-w*.88,h*.52])+' '+P([-w*.97,h*.15])+' '+P([-w*.69,-h*.28])+'Z';
    return pathAt(path, sx, sy, angle, fill);
  }).join('');
  return '<g transform="translate('+P([x,y])+') rotate('+r1(tilt)+') scale('+s+')">'+stem+core+faces+'</g>';
}
// Older bark breaks into irregular plates near the base, with smoother wood above.
function pineBark(sp, b, c, paint, flare) {
  const r = rng(Math.round(b.w * 31 + sp.len));
  const wdAt = (h) => b.tip + (b.w - b.tip) * Math.pow(Math.max(0, 1 - h / sp.len), 1.15) + flare * Math.exp(-h / 6);
  const at = (h, u) => { const { pt, ang } = stemAt(sp, h), nr = rot([1, 0], ang), off = u * wdAt(h); return add(pt, [nr[0] * off, nr[1] * off]); };
  const strip = (u0, u1, from, to, tone) => {
    const left = [], right = [];
    for (let q = 0; q <= 8; q++) { const h = sp.len * (from + (to - from) * q / 8); left.push(at(h, u0)); right.push(at(h, u1)); }
    paint.add(tone, smooth([...left, ...right.reverse()], true));
  };
  strip(-0.5, -0.18, 0, 0.92, c.plateLight);
  strip(0.22, 0.5, 0, 0.95, c.plateShade);
  const height = sp.len * 0.58;
  const tones = [
    mix(c.plateLight, c.plate, 0.14),
    mix(c.plateShade, c.bark, 0.29),
    mix(c.plateDeep, '#3F3B2E', 0.22),
    mix(c.plate, c.bark, 0.32),
  ];
  const fissure = mix(c.bark, '#3F3B2E', 0.24);
  // Stagger the two sides so the marks do not read as continuous vertical lines.
  for (const side of [-1, 1]) {
    let h = .8 + r() * 3.8;
    while (h < height) {
      const length = (3.4 + r() * 5.5) * (1 - .45 * h / height);
      const center = side * (.15 + r() * .18);
      const width = .13 + r() * .10;
      const bias = (r() - .5) * .12;
      const edge = (position, shift) => at(h + length * position, clamp(center + shift, -.46, .46));
      const corners = [
        edge(0, -width*.35), edge(.19, width*.48), edge(.61, width*.45+bias),
        edge(1, width*.01+bias), edge(.76, -width*.54+bias), edge(.26, -width*.48),
      ];
      const tone = tones[(side < 0 ? [0, 1, 3] : [1, 2, 3])[Math.floor(r()*3)]];
      paint.add(tone, 'M' + corners.map(P).join('L') + 'Z');
      if (h < height * .62 && r() < .45) {
        const split = [edge(.28,width*.48), edge(.40,width*.82), edge(.63,width*.68), edge(.44,width*.58)];
        paint.add(fissure, 'M' + split.map(P).join('L') + 'Z');
      }
      h += length + 2.5 + r() * 4;
    }
  }
}
// One pine of the forest: a slender trunk, bare below and wearing tiers of needle pads above,
// alternating sides and shrinking toward an apex pad. Built from the tree's own seed.
function pineTree(def, t, ti, s) {
  const r = rng(def.seed + ti * 17), h = t.h * s;
  const o = [OX + def.trunk.x + t.x, OY - def.trunk.lift + 2 - t.z * 2.6];
  const curls = [0, 0, 0, 0].map(() => (r() - 0.5) * 0.1);
  const trunk = maiPath(o, t.lean, curls.map((cu) => [t.h / 4, cu]), s);
  const size = 0.55 + 0.45 * (t.h / 122), tiers = Math.round(3 + t.h / 26);
  const limbs = [];
  let side = r() < 0.5 ? -1 : 1;
  for (let q = 0; q < tiers; q++) {
    const f = 0.32 + 0.58 * (q / (tiers - 1)) + (r() - 0.5) * 0.04, at = stemAt(trunk, h * f);
    const reach = (5 + 9 * (1 - f)) * size * (0.85 + 0.3 * r());
    const sp = maiPath(at.pt, at.ang + side * (66 + r() * 16), [[reach, side * 0.9]], s);
    const rx = (9.5 + 8 * (1 - f)) * size * (0.9 + 0.2 * r());
    limbs.push({ sp, w: Math.max(1.2, t.w * 0.42 * (1 - f * 0.5)), rx, ry: rx * 0.66, dx: side * rx * 0.25, back: q % 3 === 1, side });
    side = -side;
  }
  // The apex: the trunk's end disappears inside a small round top pad.
  limbs.push({ sp: null, rx: 8 * size, ry: 8 * size * 0.66, dx: 0, apex: true });
  return { trunk, limbs, r };
}
function renderPine(def, st) {
  const g = st.growth, w = st.wilt, full = def.matureAt, k = clamp(g / full);
  const grow = def.padStart + (1 - def.padStart) * k;
  const since = g - full, flush = since > 0 ? since % def.cycle : -1;
  const coneN = since > 0 ? Math.min(def.cones, Math.floor(since / def.coneEvery) + 1) : 0;
  const coneBranches = [[2, 2], [0, 2], [6, 3], [3, 5]].slice(0, coneN);
  const order = def.trees.map((t, ti) => [t, ti]).filter(([t]) => g >= t.t0).sort((a, b) => b[0].z - a[0].z);
  let out = '';
  for (const [t, ti] of order) {
    // Trees in the back are a step darker, so the forest has depth without any blur or fade.
    const c0 = def.colors, deep = t.z > 0.55;
    const c = deep ? { ...c0, plateLight: c0.plate, plate: c0.plateShade, plateShade: c0.plateDeep, needleTones: [c0.needleTones[0], ...c0.needleTones.slice(0, -1)] } : c0;
    const s = (0.72 + 0.28 * k) * (t.t0 > 0 ? 0.55 + 0.45 * clamp((g - t.t0) / 3) : 1);
    const { trunk, limbs, r } = pineTree(def, t, ti, s);
    const back = [], front = [], bark = maiPaint(), twigs = maiPaint(), candles = maiPaint(), cones = [];
    let trunkSvg = maiLimb(trunk, trunk.len, t.w * (0.8 + 0.2 * s), 0.9, c.plate, 0.05, 1.6);
    pineBark(trunk, { w: t.w, tip: 0.9 }, c, bark, 1.6);
    const top = stemAt(trunk, trunk.len).pt;
    limbs.forEach((lb, li) => {
      const tip = lb.apex ? top : stemAt(lb.sp, lb.sp.len).pt;
      if (!lb.apex) trunkSvg += maiLimb(lb.sp, lb.sp.len, lb.w, 0.7, c.plate);
      const rx = lb.rx * grow, ry = lb.ry * grow;
      const ctr = [tip[0] + lb.dx, tip[1] - ry * (lb.apex ? 0.45 : 0.3) + w * 2.5];
      if (!lb.back) for (const u of [-0.5, 0, 0.5]) twigs.add(c.twig, `M${P(tip)}Q${P([tip[0] + u * rx * 0.35, tip[1] - ry * 0.15])} ${P([ctr[0] + u * rx * 0.9, ctr[1]])}`);
      const along = [];
      if (!lb.apex) for (let h = Math.max(lb.sp.len * 0.55, lb.sp.len - rx * 0.7); h <= lb.sp.len; h += 2.4) { const at = stemAt(lb.sp, h); along.push([at.pt, at.ang]); }
      pinePad(c, ctr, rx, ry, def.needleL * (0.75 + 0.25 * grow) * (0.8 + 0.2 * s), w, r, lb.back ? back : front, along, def.padDensity * (deep ? 0.7 : 1));
      if (flush >= 0 && flush < def.candleLife && w < 0.5) {
        const n = Math.max(1, Math.round(rx / 5));
        for (let q = 0; q < n; q++) {
          const x = ctr[0] + ((q + 0.5) / n - 0.5) * rx * 1.1, y = ctr[1] - ry * 0.4;
          const cl = def.candleL * clamp(flush / 1.2) * (0.7 + 0.5 * r());
          if (cl > 0.5) candles.add(c.candle, maiCapsule([x, y], [x + (x - ctr[0]) * 0.08, y - cl], 0.9));
        }
      }
      // The cones ripen on separate exposed branches instead of clustering at the same height.
      if (coneBranches.some(([tree, branch]) => tree === ti && branch === li)) {
        cones.push(pineCone(c, [ctr[0] + lb.side * rx * 0.28, ctr[1] + ry * 0.55], def.coneSize, -lb.side * 14));
      }
    });
    out += back.join('') + trunkSvg + bark.svg() + twigs.svg('0.7') + cones.join('') + front.join('') + candles.svg();
  }
  return out;
}

// ---------- jewel orchid & pitcher plant ----------
// Front-to-back order for leaves on a 137.5° spiral, each blade drawn face-on.
function spiralDepth(i, seed, lean) {
  const az = rad(seed + i * 137.5), tilt = rad(lean), pitch = rad(20);
  return Math.cos(az) * Math.sin(tilt) * Math.cos(pitch) + Math.cos(tilt) * Math.sin(pitch);
}

const flatPath = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const strokePath = (d, c, w) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const placed = (x, y, a, sx, sy, s) => `<g transform="translate(${r1(x)} ${r1(y)}) rotate(${r1(a)}) scale(${+sx.toFixed(3)} ${+sy.toFixed(3)})">${s}</g>`;

function jewelLeaf(x, y, a, l, wd, fill, ribs) {
  return placed(x, y, a, wd, l,
    flatPath('M0 0C-13 -2 -23 -11 -25 -23C-28 -37 -18 -48 -9 -56C-5 -60 -1 -65 3 -65C7 -62 12 -56 17 -50C27 -39 28 -26 22 -15C17 -5 8 -2 0 0Z', fill) +
    strokePath('M0 -3C1 -19 0 -43 3 -62', ribs[0], 1.95) +
    strokePath('M-1 -4C-13 -14 -19 -29 -12 -43Q-6 -54 2 -60M1 -4C14 -13 20 -26 16 -42Q11 -54 4 -60M-3 -6C-20 -16 -24 -28 -19 -39Q-13 -50 -7 -54M4 -6C20 -12 24 -24 22 -35Q20 -45 15 -49', ribs[1], 1.18));
}

function jewelFloret(def, x, y, s, a, w) {
  const c = def.colors;
  return placed(x, y, a, s, s,
    flatPath('M0 0C-3 -1 -3.8 -4 -1.8 -5.7C-0.5 -6.8 1.6 -6.5 2.1 -5.1C4.6 -5.7 5.8 -3.1 4.4 -1.4C3.5 -0.2 2.5 0.1 1.1 0.2Z', c.sepal) +
    flatPath('M0 -1C-2 -4 -0.7 -5.1 1 -5C3 -5 3.8 -2.5 2.6 -1C4 -0.3 4.7 1 4.1 2.2C3.1 3.8 1.9 3.2 1.4 1.6C0.8 3.5 -1.3 3.6 -2.1 2.2C-3 0.8 -1.7 -0.7 0 -1Z', mix(c.petal, c.dryPetal, w)) +
    `<ellipse cx="1.1" cy="-1.5" rx="0.7" ry="1.15" fill="${c.lip}"/>`);
}

// A spike rises from its node over bloomGrow, and its florets open from the bottom up.
function jewelSpike(def, sp, node, t, w) {
  const e = clamp(t / def.bloomGrow);
  if (e <= 0) return '';
  const lift = 9 * w, [nx, ny] = node;
  const tipY = sp.tip[1] + lift;
  const top = [nx + (sp.tip[0] - nx) * e, ny + (tipY - ny) * e];
  const c1 = [nx + (sp.c1[0] - nx) * e, ny + (sp.c1[1] - ny) * e], c2 = [nx + (sp.c2[0] - nx) * e, ny + (sp.c2[1] - ny) * e];
  let s = strokePath(`M${P(node)}C${P(c1)} ${P(c2)} ${P(top)}`, sp.stalk, sp.width);

  // Florets in order from the bottom; each opens once the spike has passed it.
  const n = sp.florets.length;
  const order = [...sp.florets].sort((a, b) => b[1] - a[1]);
  const open = clamp((t - def.bloomGrow * 0.5) / def.bloomGrow) * n;
  order.forEach(([x, y, size, a], q) => {
    const fy = y + lift, reach = (ny - fy) / (ny - tipY);
    if (reach > e) return;
    const x0 = x < sp.axis ? sp.axis - 0.5 : sp.axis + 0.5;
    s += strokePath(`M${r1(x0)} ${r1(fy + 4)}L${r1(x)} ${r1(fy)}`, def.colors.pedicel, 0.6);
    const k = clamp(open - q);
    s += k > 0 ? jewelFloret(def, x, fy, size * (0.55 + 0.45 * k), a, w) : `<ellipse cx="${r1(x)}" cy="${r1(fy)}" rx="1.2" ry="2" fill="${def.colors.bud}"/>`;
  });
  if (e >= 1) for (const [x, y, rx, ry, col] of sp.buds) s += `<ellipse cx="${x}" cy="${r1(y + lift)}" rx="${rx}" ry="${ry}" fill="${col}"/>`;
  return s;
}

function renderJewel(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const k = clamp(g / def.matureAt), scale = 0.67 + 0.33 * k;
  const at = ([x, y]) => [77 + (x - 77) * scale, 155 + (y - 155) * scale];
  const stem = mix(c.stem, c.dryStem, w), ribs = c.ribs.map((r, i) => mix(r, c.dryRibs[i], w));

  // Each shoot grows leaf by leaf: a new node starts close to the one below it and climbs into place.
  const nodes = [], shoots = [];
  for (const [root, ids] of def.shoots) {
    let prev = at(root), d = `M${P(prev)}`;
    for (const i of ids) {
      const leaf = def.leaves[i], e = clamp((g - leaf[7]) / def.grow);
      if (g < leaf[7]) break;
      const target = at([leaf[5], leaf[6]]), f = 0.3 + 0.7 * e;
      const next = [prev[0] + (target[0] - prev[0]) * f, prev[1] + (target[1] - prev[1]) * f];
      const midY = (prev[1] + next[1]) / 2;
      d += `C${r1(prev[0])} ${r1(midY)} ${r1(next[0])} ${r1(midY)} ${P(next)}`;
      nodes[i] = { at: next, e, shift: [next[0] - target[0], next[1] - target[1]] };
      prev = next;
    }
    shoots.push(strokePath(d, stem, 2.55));
  }

  // Petioles under the blades; blades sorted on the spiral so near leaves cover far ones.
  let petioles = '', rim = '';
  const blades = [];
  def.leaves.forEach(([x, y, angle, size, aspect], i) => {
    const nd = nodes[i];
    if (!nd) return;
    const tilt = angle + Math.sign(angle) * 8 * w, a = rad(tilt);
    const len = size * scale * (0.35 + 0.65 * nd.e);
    const dx = Math.sin(a) * len, dy = -Math.cos(a) * len;
    const bx = 77 + (x - 77) * scale + nd.shift[0], by = 153 + (y - 153) * scale + nd.shift[1] + 3 * w;
    const tx = bx + dx * 0.22, ty = by + dy * 0.22;
    petioles += strokePath(`M${P(nd.at)}Q${r1(bx + dx * 0.055)} ${r1(by + dy * 0.12)} ${r1(tx)} ${r1(ty)}`, stem, 1.65);
    const bs = len / 65;
    const blade = jewelLeaf(tx, ty, tilt, bs, bs * aspect, mix(c.leaves[i % c.leaves.length], c.dry[i % c.dry.length], w), ribs);
    if (i === 0) rim = blade;
    else blades.push({ z: spiralDepth(i, 57, Math.abs(angle)), svg: blade });
  });
  const foliage = blades.sort((a, b) => a.z - b.z).map((b) => b.svg).join('');

  // After the plant is full, flower spikes rise from two upper nodes.
  let spikes = '';
  for (const sp of def.spikes) if (nodes[sp.node]) spikes += jewelSpike(def, sp, nodes[sp.node].at, g - def.matureAt - sp.at, w);

  return shoots.join('') + petioles + spikes + foliage + OVER_POT + rim;
}

function nepPitcher(def, x, y, size, angle, trap, wilt) {
  const colors = def.colors;
  const body = mix(trap.body, colors.trapDry, wilt);
  const shade = mix(trap.shade, colors.trapDryShade, wilt);
  const lid = mix(colors.lid, colors.dryLid, wilt);
  const collar = mix(colors.collar, colors.dryCollar, wilt);
  const shape = trap.slender
    ? 'M-10 1C-11 11 -10 20 -11 27C-12 36 -7 41 0 41C8 41 13 35 12 27C11 18 10 9 10 1Z'
    : 'M-11 1C-10 9 -7 14 -10 20C-14 26 -16 31 -12 37C-8 44 5 44 11 39C17 34 16 27 12 20C8 13 9 8 11 1Z';
  const shadedSide = trap.slender
    ? 'M4 3C5 14 8 26 7 32C7 37 4 40 0 41C8 41 13 35 12 27C11 18 10 9 10 1Z'
    : 'M5 3C3 12 5 18 8 24C12 32 9 40 1 43C14 42 18 32 12 20C8 13 9 8 11 1Z';
  return placed(x, y, angle, size, size,
    flatPath(shape, body) +
    flatPath(shadedSide, shade) +
    strokePath('M-7 7C-6 13 -10 23 -10 30', mix(colors.spots, colors.drySpots, wilt), 0.9) +
    strokePath('M-7 1Q-9 -5 -8 -10', shade, 1.55) +
    flatPath('M-9 -7C-13 -7 -17 -10 -17 -13C-16 -17 -9 -18 -3 -16C3 -14 5 -10 2 -8C0 -6 -5 -6 -9 -7Z', lid) +
    strokePath('M-13 -13Q-7 -13 -3 -9', colors.lidVein, 0.7) +
    '<ellipse cx="0" cy="1" rx="11.4" ry="5.05" fill="' + collar + '"/>' +
    '<ellipse cx="0.4" cy="0.8" rx="8.8" ry="3.3" fill="' + colors.mouth + '"/>'
  );
}

// The blade narrows into a winged petiole at the stem and runs out into the tendril at its tip.
function nepLeaf(def, bx, by, a, len, width, fill, w) {
  const c = def.colors;
  return placed(bx, by, a, width * 0.88, len / 70,
    flatPath('M-1 1C-2 -5 -3 -12 -4 -17C-8 -28 -10 -40 -9 -50C-8 -59 -4 -65 1 -69C2 -70 3 -70 3.1 -69C4 -64 8 -57 9 -48C12 -36 9 -24 6 -17C4 -11 3 -4 1 1Z', fill) +
    strokePath('M0 -1C1 -16 1 -31 1 -48Q1 -61 3 -68', mix(c.midrib, c.dryMidrib, w), 1.12) +
    strokePath('M0 -14C-4 -22 -6 -32 -6 -43Q-6 -52 -4 -58M1 -14C6 -22 8 -33 7 -44Q7 -51 6 -55M1 -29Q4 -33 7 -39M0 -37Q-4 -40 -6 -45', mix(c.vein, c.dryVein, w), 0.77));
}

function renderPitcher(def, st) {
  const g = st.growth, w = st.wilt, c = def.colors;
  const firstGrowth = startOf(def);
  const crownGrowth = clamp((g - firstGrowth) / (def.matureAt - firstGrowth));
  const k = clamp(g / def.matureAt), scale = 0.72 + 0.28 * k;
  const stem = mix(c.stem, c.dryStem, w), leafCol = (i) => mix(c.leaves[i % c.leaves.length], c.dry[i % c.dry.length], w);
  const rooted = strokePath('M79 94Q76 93 73 91Q82 87 85 90Q90 91 95 92', stem, 2.65);

  // The vine climbs out over the rim and down: each new node starts near the last and moves into place.
  let stemPath = 'M95 92', prev = [95, 92];
  const parts = [];
  def.nodes.forEach(([x, y, tilt, len, t0], i) => {
    if (g < t0) return;
    const e = clamp((g - t0) / def.grow);
    let bx = x, by = y + Math.max(0, i - 2) * 0.6 * w;
    if (i >= 3) {
      const f = 0.3 + 0.7 * e;
      bx = prev[0] + (bx - prev[0]) * f; by = prev[1] + (by - prev[1]) * f;
      stemPath += `C${r1((prev[0] + bx) / 2)} ${r1(prev[1])} ${r1(bx)} ${r1(by - 5)} ${r1(bx)} ${r1(by)}`;
      prev = [bx, by];
    }
    const angle = tilt + Math.sign(tilt) * 9 * w, a = rad(angle);
    const targetLength = def.matureLengths[i];
    const length = (len + (targetLength - len) * crownGrowth) * scale * (0.4 + 0.6 * e);
    const width = length / 44;
    let svg = nepLeaf(def, bx, by, angle, length, width, leafCol(i), w);

    // A pitcher hangs from this leaf's tendril once the leaf is full grown.
    const trap = def.traps.find((tp) => tp.node === i);
    if (trap && e >= 1 && g >= trap.at) {
      const dx = Math.sin(a) * length, dy = -Math.cos(a) * length;
      const tipX = bx + (dx * 69) / 70 + Math.cos(a) * 3 * width * 0.88, tipY = by + (dy * 69) / 70 + Math.sin(a) * 3 * width * 0.88;
      const side = trap.x < OX ? -1 : 1;
      const px = trap.x - side * 8 * (1 - k), py = trap.y + 4 * w;
      const size = trap.initialSize + (trap.size - trap.initialSize) * clamp((g - Math.max(firstGrowth, trap.at)) / trap.grow);
      const ta = rad(trap.angle), base = 41;
      const endX = px + size * (Math.cos(ta) - Math.sin(ta) * base), endY = py + size * (Math.sin(ta) + Math.cos(ta) * base);
      const elbowX = endX + side * (trap.slender ? 7 : 9), elbowY = endY - 9;
      svg += strokePath(`M${r1(tipX)} ${r1(tipY)}C${r1(tipX + dx * 0.25)} ${r1(tipY + 6)} ${r1(elbowX)} ${r1(elbowY - 14)} ${r1(elbowX)} ${r1(elbowY)}Q${r1(elbowX)} ${r1(endY + 3)} ${r1(endX)} ${r1(endY)}`, mix(c.tendril, c.dryTendril, w), 1.17) +
        nepPitcher(def, px, py, size, trap.angle, trap, w);
    }
    parts.push({ z: spiralDepth(i, 295, Math.abs(tilt)), svg });
  });
  const foliage = parts.sort((p, q) => p.z - q.z).map((p) => p.svg).join('');

  // The upward side shoot extends one segment each time a leaf opens.
  let sidePath = '', sideLeaves = '';
  def.side.leaves.forEach(([x, y, angle, len, t0], i) => {
    if (g < t0) return;
    const e = clamp((g - t0) / def.grow), length = len * (0.4 + 0.6 * e);
    sidePath += def.side.path[i];
    sideLeaves += nepLeaf(def, x, y, angle + Math.sign(angle) * 9 * w, length, length / 44, leafCol(i), w);
  });
  const side = sidePath ? strokePath(sidePath, stem, 1.85) + sideLeaves : '';

  return rooted + side + strokePath(stemPath, stem, 2.55) + foliage;
}

const RENDER = { jewel: renderJewel, pitcher: renderPitcher, pine: renderPine, 'indian-oak': renderIndianOak, mai: renderMai, christia: renderChristia, triangularis: renderTriangularis, stephania: renderStephania, adenium: renderAdenium, oxalis: renderOxalis, jasmine: renderJasmine, lotus: renderLotus, echeveria: renderEcheveria, aloe: renderAloe, eucalyptus: renderEucalyptus, rose: renderRose, 'prickly-pear': renderPricklyPear, column: renderColumn, strelitzia: renderStrelitzia, snake: renderSnake, pilea: renderPilea, mimosa: renderMimosa };
const SUCCULENT_GROWTH_DAYS = 21;
RENDER['sugar-candy'] = (_, { growth, wilt }) => sugarCandyBody(Math.min(1, growth / SUCCULENT_GROWTH_DAYS), wilt >= .35);
RENDER['string-of-pearls'] = (_, { growth, wilt }) => pearlBody(Math.min(1, growth / SUCCULENT_GROWTH_DAYS), wilt >= .35);
RENDER['venus-flytrap'] = (_, { growth, wilt }) => venusFlytrapBody(growth, wilt);
RENDER.nasturtium = (_, { growth, wilt }) => nasturtiumBody(growth, wilt);

/** When the plant is fully grown (days), and when its last extra (flower/pup) is done. */
export function milestones(def) {
  if (def.kind === 'nasturtium') return { full: NASTURTIUM_FULL_DAYS, extra: NASTURTIUM_FULL_DAYS };
  if (def.kind === 'venus-flytrap') return { full: 21, extra: 21 };
  if (def.kind === 'sugar-candy' || def.kind === 'string-of-pearls') {
    return { full: SUCCULENT_GROWTH_DAYS, extra: SUCCULENT_GROWTH_DAYS };
  }
  if (def.kind === 'indian-oak') return { full: def.matureAt, extra: def.matureAt + def.cycle };
  if (def.kind === 'pine') return { full: def.matureAt, extra: def.matureAt + def.cycle };
  if (def.kind === 'jewel') return { full: def.matureAt, extra: def.matureAt + Math.max(...def.spikes.map((s) => s.at)) + def.bloomGrow * 1.5 + 0.5 };
  if (def.kind === 'pitcher') return { full: def.matureAt, extra: Math.max(...def.traps.map((t) => t.at + t.grow), ...def.side.leaves.map((l) => l[4] + def.grow)) };
  if (def.kind === 'mai') { const full = maiFull(def); return { full, extra: Math.max(full + 1, def.budStart + def.budAt + def.bloomAt + 1) }; }
  if (def.kind === 'christia') { const full = chrFull(def); return { full, extra: full + 6 }; }
  if (def.kind === 'triangularis') { const full = triFull(def); return { full, extra: full + def.flowers[def.flowers.length - 1].after + 3 }; }
  if (def.kind === 'stephania') { const full = stephaniaFull(def); return { full, extra: full + (def.berries.length - 1) * def.berryEvery + 3 }; }
  if (def.kind === 'adenium') { const full = adeniumFull(def); return { full, extra: full + (def.flowers.length - 1) * def.flowerEvery + 2.6 }; }
  if (def.kind === 'oxalis') { const full = fullAt(def.n, def.every, def.grow); return { full, extra: full + def.flowers[def.flowers.length - 1].after + 3 }; }
  if (def.kind === 'echeveria' || def.kind === 'aloe') {
    const full = succulentFull(def);
    return { full, extra: full + Math.max(...def.pups.map((p) => p.after + 6), (def.flowerAfter || 0) + 4) };
  }
  if (def.kind === 'jasmine') { const full = stemFull(def); return { full, extra: full + (def.flowers.length - 1) * def.flowerEvery + 4.5 }; }
  if (def.kind === 'lotus') { const full = Math.max(...def.leaves.filter((l) => l.kind !== 'rolled').map((l) => l.t)) + def.grow; return { full, extra: full + 8 }; }
  if (def.kind === 'eucalyptus') return { full: stemFull(def), extra: stemAllGrown(def) };
  if (def.kind === 'rose') {
    const full = stemFull(def);
    return { full, extra: full + (def.flowers.length - 1) * def.flowerEvery + 2.6 };
  }
  if (def.kind === 'prickly-pear') return { full: def.fullDays, extra: def.fullDays + def.flowerAfter + 5 };
  if (def.kind === 'column') return { full: def.fullDays, extra: def.fullDays };
  if (def.kind === 'strelitzia') {
    const full = fullAt(def.leaves.length, def.every, def.grow);
    return { full, extra: full + (def.flowers.length - 1) * def.flowerEvery + 3 };
  }
  if (def.kind === 'mimosa') {
    const full = mimosaFull(def);
    return { full, extra: full + def.flowers.length * def.flowerEvery + 1 };
  }
  const n = def.kind === 'pilea' ? def.n : def.leaves.length;
  const full = fullAt(n, def.every, def.grow);
  const extra = def.kind === 'mimosa' ? full + def.flowers.length * def.flowerEvery + 1 : def.kind === 'pilea' ? full + 7 : def.kind === 'snake' ? full + 6 : full;
  return { full, extra };
}

// Day one should already show a small seedling: stem plants start a little way into their growth.
const START = { nasturtium: 2, 'sugar-candy': 1.9, 'string-of-pearls': 1.9, jewel: 1.6, pitcher: 2.2, pine: 0, 'indian-oak': 0, mai: 0, christia: 1.2, triangularis: 1.4, stephania: 1.6, adenium: 2.2, oxalis: 1.5, mimosa: 3.5, eucalyptus: 2.5, rose: 3.3, jasmine: 3.5 };
export const startOf = (def) => START[def.id] || 0;
export function renderPlant(def, { growth = 0, wilt = 0, leafClosure = 0, touches = [], uid = 'p', pot = null } = {}) {
  return plantInPot(def, renderPlantBody(def, { growth, wilt, leafClosure, touches, uid, pot }), uid, pot);
}

/** Like renderPlant, but the pot and the plant come as separate layers (see pots.js). */
export function renderPlantLayers(def, { growth = 0, wilt = 0, leafClosure = 0, touches = [], uid = 'p', pot = null } = {}) {
  return plantLayers(def, renderPlantBody(def, { growth, wilt, leafClosure, touches, uid, pot }), uid, pot);
}

/** The plant alone, anchored at (80, 150), for Daybook's existing shelf pots. */
export function renderPlantBody(def, { growth = 0, wilt = 0, leafClosure = 0, touches = [], uid = 'p', pot = null } = {}) {
  growth = Math.max(growth, startOf(def));
  return RENDER[def.kind](def, { growth, wilt: clamp(wilt), leafClosure: clamp(leafClosure), touches, uid, pot });
}
