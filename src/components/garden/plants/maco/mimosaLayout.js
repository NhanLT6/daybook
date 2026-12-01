// The approved collar, branches and widths are shared by the study and the live plant.
const primary = '#976557';
const secondary = '#8A6858';
const rear = '#7B6758';

const basalFork = [73, 147];
const leftFork = [57, 130];
const upperFork = [88, 137];
const upperY = [83, 118];
const rightFork = [107, 137.5];
const outerFork = [127.5, 134.5];

// Every lateral starts at a coordinate shared with its supporting stem.
const main = {
  id: 'main',
  days: [0, 0.5, 1.6, 3.8, 5.7, 8, 10.7, 12.6, 14.7, 16.8, 18.1, 20.2],
  color: primary,
  nodes: [[72, 151], basalFork, [80, 140.5], upperFork, [96, 135.9], rightFork,
    [117, 134.3], outerFork, [138, 132.9], [145.5, 134], [152.5, 134.2], [158, 131.6]],
  widths: [3.7, 3.3, 2.85, 2.55, 2.1, 1.9, 1.5, 1.25, 0.92, 0.72, 0.46, 0.16],
};
const leftAxis = {
  id: 'leftAxis',
  days: [3.6, 4.8, 6.4, 8.5, 10.6, 13.2, 17.4],
  color: primary,
  nodes: [basalFork, [67.5, 139], leftFork, [49.5, 125.3], [44.5, 116.5], [39, 111.8], [35.5, 104]],
  widths: [2.35, 1.95, 1.73, 1.35, 1.03, 0.62, 0.14],
};
const upright = {
  id: 'upright',
  days: [4.3, 5.9, 8.4, 10.7, 13.5, 18.1],
  color: secondary,
  nodes: [upperFork, [85.3, 128.9], upperY, [83.6, 110.2], [80.7, 100.2], [82, 90.5]],
  widths: [1.75, 1.45, 1.15, 0.89, 0.62, 0.13],
};
const leftLateral = {
  id: 'leftLateral',
  days: [7.4, 8.9, 10.5, 12.8, 15.3, 17.8],
  color: secondary,
  nodes: [leftFork, [48.4, 128], [41.3, 123.4], [33, 121.2], [27.5, 116.6], [23, 114.5]],
  widths: [1.31, 1.03, 0.82, 0.62, 0.39, 0.12],
};
const rearLateral = {
  id: 'rearLateral',
  days: [9.2, 10.9, 13.2, 15.7, 18.5],
  color: rear,
  nodes: [upperY, [91, 113.7], [95.2, 107.2], [103, 102.6], [107, 98.2]],
  widths: [1.1, 0.9, 0.69, 0.49, 0.12],
};
const rightLateral = {
  id: 'rightLateral',
  days: [9.2, 11.1, 13, 15.2, 18.3],
  color: secondary,
  nodes: [rightFork, [112, 130.2], [113.7, 122.4], [120.8, 115.2], [123, 109.4]],
  widths: [1.38, 1.1, 0.86, 0.59, 0.12],
};
const outerLateral = {
  id: 'outerLateral',
  days: [13.5, 14.8, 16.7, 19.1],
  color: secondary,
  nodes: [outerFork, [131.5, 128.6], [137.2, 124.9], [139.5, 118.8]],
  widths: [0.82, 0.65, 0.41, 0.11],
};

// Leaf sites are positions on the approved stem: node index, bearing, pinnae, size and earliest day.
// A fractional index locates a small node between two points in the stem outline.
const stemLeaves = [
  [main, [
    [1.65, -18, 4, 0.69, 2.5],
    [2.12, 38, 2, 0.74, 4],
    [2.43, -73, 4, 0.81, 6.8],
    [3.35, 29, 4, 0.88, 6.2],
    [4.15, -58, 4, 0.86, 7.5],
    [5.65, -28, 2, 0.88, 10.9],
    [6.25, 40, 4, 0.82, 12.6],
    [7.05, -44, 4, 0.74, 13.8],
    [7.9, -14, 2, 0.67, 15.4],
    [8.62, -62, 2, 0.66, 17.2, 0],
    [9.3, 36, 4, 0.6, 17.75, 0],
    [10.05, -24, 2, 0.58, 18.5, 0],
  ]],
  [leftAxis, [
    [0.85, -62, 4, 0.77, 5.4],
    [1.5, 12, 2, 0.8, 6.8],
    [2.44, 58, 4, 0.91, 10.2],
    [2.8, 30, 4, 0.95, 9.1],
    [3.42, -61, 4, 0.94, 11.1],
    [4.28, 34, 4, 0.95, 13.4],
    [3.75, 52, 4, 0.9, 14.6],
    [5.2, -32, 2, 0.79, 15.1],
    [5.72, 15, 2, 0.78, 17],
  ]],
  [upright, [
    [0.72, -56, 4, 0.9, 6.5],
    [1.48, 64, 4, 0.88, 8.4],
    [2.07, -66, 4, 0.95, 9.6],
    [2.45, -38, 4, 0.9, 12.4],
    [3.44, -62, 4, 0.92, 13.2],
    [4.1, 30, 4, 0.87, 15.6],
    [4.62, -22, 2, 0.8, 17.3],
  ]],
  [leftLateral, [
    [0.72, -52, 2, 0.8, 9.4],
    [1.52, -82, 4, 0.87, 11],
    [3.08, -113, 2, 0.84, 14.3, 0],
    [3.81, -44, 4, 0.86, 15.9],
    [4.52, -28, 2, 0.74, 17.2],
  ]],
  [rearLateral, [
    [0.74, 54, 4, 0.8, 11.4],
    [1.55, -32, 4, 0.89, 13.3],
    [2.94, 24, 2, 0.86, 16.1],
    [3.6, -16, 2, 0.76, 18],
  ]],
  [rightLateral, [
    [0.65, 67, 4, 0.84, 11.6],
    [1.45, -41, 4, 0.86, 13.3],
    [2.76, -21, 2, 0.88, 16.6],
    [3.54, 19, 2, 0.79, 18],
  ]],
  [outerLateral, [
    [0.8, -24, 4, 0.66, 15.2],
    [1.9, 10, 2, 0.6, 17.8],
    [2.6, -18, 2, 0.5, 18.5],
  ]],
];


const between = (from, to, fraction) =>
  from.map((value, axis) => value + (to[axis] - value) * fraction);

export function mimosaPointAt(stem, at) {
  const index = Math.min(Math.floor(at), stem.nodes.length - 2);
  return between(stem.nodes[index], stem.nodes[index + 1], at - index);
}

function dayAtNode(stem, at) {
  const index = Math.min(Math.floor(at), stem.days.length - 2);
  return stem.days[index] + (stem.days[index + 1] - stem.days[index]) * (at - index);
}

export function mimosaStemProgress(stem, growth) {
  const next = stem.days.findIndex((day) => day > growth);
  if (next === 0) return 0;
  if (next < 0) return stem.days.length - 1;

  const previousDay = stem.days[next - 1];
  return next - 1 + (growth - previousDay) / (stem.days[next] - previousDay);
}

const point = (p) => p.map((value) => value.toFixed(2)).join(' ');

export function mimosaStemPath(stem, progress) {
  const lastNode = Math.floor(progress);
  const nodes = stem.nodes.slice(0, lastNode + 1);
  if (progress > lastNode) nodes.push(mimosaPointAt(stem, progress));

  // A growing tip is thin, then fills out continuously behind the newest node.
  const tipWidth = stem.widths.at(-1);
  const widths = nodes.map((_, index) => tipWidth
    + (stem.widths[index] - tipWidth) * Math.max(0, Math.min(1, progress - index)));
  const sides = [-1, 1].map((side) => nodes.map(([x, y], index) => {
    const before = nodes[Math.max(0, index - 1)];
    const after = nodes[Math.min(nodes.length - 1, index + 1)];
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const radius = side * widths[index] / (2 * Math.hypot(dx, dy));
    return [x - dy * radius, y + dx * radius];
  }));
  const outline = [...sides[0], ...sides[1].reverse()];
  const corners = outline.map((node, index) => {
    const previous = outline[(index + outline.length - 1) % outline.length];
    const next = outline[(index + 1) % outline.length];
    return { enter: between(node, previous, 0.12), node, exit: between(node, next, 0.12) };
  });

  return `M${point(corners[0].enter)}` + corners.map(({ enter, node, exit }) =>
    `L${point(enter)}Q${point(node)} ${point(exit)}`).join('') + 'Z';
}


// ---------- prickles and bark ----------
// Width and direction of a stem at a fractional node index.
function stemFrame(stem, at) {
  const index = Math.min(Math.floor(at), stem.nodes.length - 2);
  const fraction = at - index;
  const [from, to] = [stem.nodes[index], stem.nodes[index + 1]];
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const tangent = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
  const width = stem.widths[index] + (stem.widths[index + 1] - stem.widths[index]) * fraction;
  return { point: between(from, to, fraction), tangent, normal: [-tangent[1], tangent[0]], width };
}

const offset = (origin, tangent, normal, along, across) =>
  [origin[0] + tangent[0] * along + normal[0] * across, origin[1] + tangent[1] * along + normal[1] * across];

// A small hooked prickle on one side of the stem, curving back toward the base.
function pricklePath(stem, at, side) {
  const { point: origin, tangent, normal, width } = stemFrame(stem, at);
  const size = 0.75 + 0.3 * width;
  const edge = side * (width / 2 - 0.15);
  const n = [normal[0] * side, normal[1] * side];
  const baseBack = offset(origin, tangent, normal, -0.55 * size, edge);
  const baseFront = offset(origin, tangent, normal, 0.45 * size, edge);
  const tip = offset(origin, tangent, n, -0.75 * size, (width / 2 + 1.35 * size) * 1);
  const bend = offset(origin, tangent, n, 0.15 * size, width / 2 + 0.8 * size);
  const inner = offset(origin, tangent, n, -0.35 * size, width / 2 + 0.45 * size);
  return `M${point(baseBack)}Q${point(inner)} ${point(tip)}Q${point(bend)} ${point(baseFront)}Z`;
}

// Prickles every so often along a stem, alternating sides, stopping short of the soft tip.
function stemPricklesOf(stem, every, firstAt, lastAt) {
  const prickles = [];
  for (let at = firstAt, k = 0; at <= lastAt; at += every, k++) {
    prickles.push([stem, at, pricklePath(stem, at, k % 2 ? 1 : -1)]);
  }
  return prickles;
}

const stemPrickles = [
  ...stemPricklesOf(main, 0.62, 1.45, 10.2),
  ...stemPricklesOf(leftAxis, 0.7, 0.75, 4.9),
  ...stemPricklesOf(upright, 0.75, 0.6, 3.9),
  ...stemPricklesOf(leftLateral, 0.85, 0.7, 3.4),
  ...stemPricklesOf(rearLateral, 0.85, 0.7, 2.9),
  ...stemPricklesOf(rightLateral, 0.85, 0.6, 2.9),
];

// A thin lens-shaped streak lying along the stem.
function streakPath(stem, at, across, length, thickness) {
  const { point: origin, tangent, normal, width } = stemFrame(stem, at);
  const centre = offset(origin, tangent, normal, 0, across * width);
  const back = offset(centre, tangent, normal, -length / 2, 0);
  const front = offset(centre, tangent, normal, length / 2, 0);
  const upper = offset(centre, tangent, normal, 0, thickness);
  const lower = offset(centre, tangent, normal, 0, -thickness);
  return `M${point(back)}Q${point(upper)} ${point(front)}Q${point(lower)} ${point(back)}Z`;
}

// Bark streaks are densest at the collar and thin out up the stem, ending well before the tip.
function barkOf(stem, untilAt, count) {
  const dark = [], light = [];
  for (let k = 0; k < count; k++) {
    const fade = k / count;
    // Start inside the collar so no streak pokes past the cut end of the stem.
    const at = 0.45 + untilAt * Math.pow(fade, 1.4);
    const { width } = stemFrame(stem, at);
    const across = [-0.22, 0.18, -0.05, 0.25, -0.28, 0.08][k % 6];
    const length = (1.2 + 1.3 * (1 - fade)) * (0.7 + 0.12 * width);
    const thickness = Math.max(0.14, width * 0.12 * (1 - 0.5 * fade));
    (k % 3 === 2 ? light : dark).push([at, streakPath(stem, at, across, length, thickness)]);
  }
  return { stem, dark, light };
}

const stemBark = [barkOf(main, 4, 20), barkOf(leftAxis, 2.2, 9), barkOf(upright, 1.4, 5)];

export const mimosaCreepingLayout = {
  stems: [rearLateral, upright, leftLateral, leftAxis, rightLateral, outerLateral, main],
  leaves: stemLeaves.flatMap(([stem, sites]) => sites.map(([at, bearing, n, size, day, wiltLean]) => ({
    stem, at, bearing, n, size, t: Math.max(dayAtNode(stem, at) + 0.15, day),
    wiltLean: wiltLean ?? Math.sign(bearing) * 54,
  }))).sort((first, second) => first.t - second.t),
  prickles: stemPrickles,
  bark: stemBark,
  flowerEvery: 0.72,
  flowers: [
    { stem: upright, at: 4.18, bearing: -19 },
    { stem: leftAxis, at: 5.18, bearing: -24 },
    { stem: rearLateral, at: 3.32, bearing: 24 },
    { stem: rightLateral, at: 2.68, bearing: -5 },
    { stem: main, at: 9.05, bearing: -14 },
    { stem: upright, at: 1.9, bearing: -48 },
  ],
};
