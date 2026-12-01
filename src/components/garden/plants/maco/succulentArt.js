// Artwork shared by the plant engine and the review boards. Growth is normalized from 0 to 1.
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const stroke = (d, color, width) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const ellipse = (x, y, rx, ry, color) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const group = (transform, contents) => `<g transform="${transform}">${contents}</g>`;
const point = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;
const clamp = (value) => Math.max(0, Math.min(1, value));

const candyColors = ['#AD423E', '#CC5749', '#E67A56', '#EEA45D', '#DCC365'];
const dryCandyColors = ['#845047', '#A56451', '#B77D58', '#C29762', '#BBA66D'];

export function candyLeaf(x, y, tilt, size, shade, wilt) {
  const fill = (wilt ? dryCandyColors : candyColors)[shade];
  const grains = [
    [-2.9, -2.2, .48], [-.5, -4, .41], [2.6, -3.2, .47], [4.1, -.5, .38],
    [.4, -.8, .46], [-3.6, .6, .38], [-1.7, 2.6, .42], [2, 2, .36],
  ];
  return group(`translate(${x} ${y}) rotate(${tilt}) scale(${size})`,
    path('M0 6C-3 5.5-6 2.5-5.8-1.2C-5.5-4.8-3-6.3.2-6.4C3.8-6.5 6.2-4 6.1-.6C6 2.5 3.3 5.2 0 6Z', fill) +
    grains.map(([gx, gy, r]) => ellipse(gx, gy, r, r * .76, wilt ? '#D6B991' : '#F8D8AC')).join(''));
}

// Each cane carries irregular pairs of plump leaves. Outer canes arrive as the crown fills.
const canes = [
  { base: 79, bend: 69, tip: 78, top: 59, start: 0, seed: 2 },
  { base: 80, bend: 90, tip: 106, top: 70, start: 0, seed: 3 },
  { base: 78, bend: 58, tip: 49, top: 83, start: .07, seed: 0 },
  { base: 82, bend: 107, tip: 119, top: 93, start: .20, seed: 1 },
  { base: 77, bend: 60, tip: 65, top: 68, start: .29, seed: 4 },
  { base: 82, bend: 85, tip: 92, top: 49, start: .37, seed: 3 },
  { base: 76, bend: 65, tip: 39, top: 105, start: .47, seed: 2 },
  { base: 82, bend: 99, tip: 97, top: 99, start: .53, seed: 0 },
];

export function sugarCandyBody(growth, wilt) {
  const baseY = 150;
  const bark = '#8B6356';
  let branches = '';
  const leaves = [];
  for (const [index, cane] of canes.entries()) {
    const length = clamp((growth - cane.start + .25) / .69);
    if (!length) continue;

    const outward = Math.sign(cane.tip - 80);
    const endX = cane.base + (cane.tip - cane.base) * length + (wilt ? outward * 5 * length : 0);
    const endY = baseY + (cane.top - baseY + (wilt ? 11 : 0)) * length;
    const controlX = cane.base + (cane.bend - cane.base) * length;
    const controlY = baseY - (baseY - endY) * .64;
    branches += stroke(`M${cane.base} ${baseY} Q${point(controlX, controlY)} ${point(endX, endY)}`, bark, 1.5 + length * 1.8);

    const nodes = Math.ceil(length * (index < 3 ? 5 : 4));
    for (let node = 0; node < nodes; node++) {
      const t = .45 + node * .12;
      const x = (1 - t) ** 2 * cane.base + 2 * (1 - t) * t * controlX + t ** 2 * endX;
      const y = (1 - t) ** 2 * baseY + 2 * (1 - t) * t * controlY + t ** 2 * endY;
      const size = (.72 + .25 * length) * (1 + .09 * Math.sin(index * 3 + node));
      for (const side of [-1, 1]) {
        const shift = side * (3.8 + (node % 2) * 1.5) * size;
        leaves.push({
          y: y + side * (node % 2 ? 1.9 : -1.3),
          x: x + shift,
          size: size * (side === 1 ? 1 : .9),
          tilt: side * (25 + index * 4 + (wilt ? 29 : 0)),
          shade: (cane.seed + node + (side === 1 ? 1 : 0)) % candyColors.length,
        });
      }
    }
    leaves.push({ x: endX, y: endY, size: .55 + .2 * length, tilt: outward * 18, shade: 3 + index % 2 });
  }
  const trunk = path('M71 151C76 148 77 143 77 134Q80 132 83 135C83 142 83 147 89 151Z', bark) +
    path('M79 150Q81 144 80 138C82 140 82 146 85 150Z', '#704C44');

  const foliage = leaves.sort((a, b) => a.y - b.y)
    .map(({ x, y, tilt, size, shade }) => candyLeaf(x, y, tilt, size, shade, wilt)).join('');
  return trunk + branches + foliage;
}

const pearlColors = ['#466B39', '#568144', '#689746', '#7BA853', '#97B964'];
const dryPearlColors = ['#676844', '#777944', '#877F49', '#A18C53', '#AF9D60'];

export function pearl(x, y, tilt, size, shade, wilt) {
  return group(`translate(${x} ${y}) rotate(${tilt}) scale(${size})`,
    path('M0-4.9C3.1-5.1 5.1-2.7 5.1.1C5 3 3 4.8.6 5.1L-.2 5.7C-3.1 4.7-5.3 2.7-5.1-.2C-4.9-2.9-3-4.9 0-4.9Z',
      (wilt ? dryPearlColors : pearlColors)[shade]) +
    path('M-.7-4C-2.8-1.6-2.2 2.9-.4 4.5C-1.5 2-1.5-1.1-.7-4Z', wilt ? '#5B5F3D' : '#416E39'));
}

const pearlPotCenter = 82;
const pearlPotWidthScale = .5;
const fitPearlRoot = (x) => pearlPotCenter + (x - pearlPotCenter) * pearlPotWidthScale;

// Stagger the bends so the strands drape independently around the pot.
const strands = [
  { knots: [[75, 87], [55, 76], [36, 102], [31, 125], [13, 135]], start: .16, seed: 0 },
  { knots: [[87, 86], [108, 76], [122, 95], [130, 112], [145, 119]], start: .28, seed: 1 },
  { knots: [[72, 88], [62, 77], [52, 94], [47, 120], [52, 148], [44, 166], [25, 168]], start: 0, seed: 2 },
  { knots: [[94, 87], [102, 79], [105, 99], [102, 122], [109, 140], [127, 150]], start: .11, seed: 3 },
  { knots: [[80, 89], [75, 79], [64, 104], [72, 129], [66, 155], [68, 177], [49, 191]], start: 0, seed: 4 },
  { knots: [[87, 89], [89, 81], [82, 111], [90, 133], [83, 153], [88, 171], [77, 180]], start: .38, seed: 2 },
];

function vinePoint(strand, t, wilt) {
  const { knots } = strand;
  const last = knots.length - 1;
  const index = Math.min(Math.floor(t * last), last - 1);
  const progress = t * last - index;
  const before = knots[Math.max(0, index - 1)];
  const start = knots[index];
  const end = knots[index + 1];
  const after = knots[Math.min(last, index + 2)];
  // Interpolate the bends with matching tangents at each knot.
  return [0, 1].map((axis) => {
    const u = 1 - progress;
    const controlStart = start[axis] + (end[axis] - before[axis]) / 6;
    const controlEnd = end[axis] - (after[axis] - start[axis]) / 6;
    const droop = wilt ? t * (axis === 1 ? 4.5 : (80 - knots[last][0]) * .035) : 0;
    const position = u ** 3 * start[axis] + 3 * u ** 2 * progress * controlStart +
      3 * u * progress ** 2 * controlEnd + progress ** 3 * end[axis] + droop;
    if (axis === 1) return position;

    // Bring the roots in under the narrow opening, then ease back into the full drape.
    const release = clamp(t / .28);
    const rootWeight = (1 - release) ** 2;
    return position + (fitPearlRoot(position) - position) * rootWeight;
  });
}

const pearlCanopyY = (y) => y + (193 - y) * .18;

export function pearlBody(growth, wilt) {
  const color = wilt ? '#79734B' : '#627D49';
  let vines = '';

  for (const strand of strands) {
    const length = clamp((growth - strand.start + .24) / (1.24 - strand.start));
    if (!length) continue;
    const segments = Array.from({ length: 61 }, (_, index) => {
      const [x, y] = vinePoint(strand, length * index / 60, wilt);
      return point(x, pearlCanopyY(y));
    });
    vines += stroke(`M${segments.join(' L')}`, color, .87);

    for (let node = 0; node <= 15; node++) {
      const progress = node / 15;
      const t = .017 + .95 * progress ** 1.26 + .012 * Math.sin(node * 1.8 + strand.seed);
      if (t > length) break;
      const [x, rawY] = vinePoint(strand, t, wilt);
      const y = pearlCanopyY(rawY);
      const side = Math.sin(node * 2.2 + strand.seed) < 0 ? -1 : 1;
      const radius = (.58 + .30 * clamp((length - t) * 6)) * (1 + .15 * Math.sin(node * 2 + strand.seed));
      const [aheadX, aheadY] = vinePoint(strand, t + .01, wilt);
      const tangent = Math.atan2(pearlCanopyY(aheadY) - y, aheadX - x);
      const sway = Math.sin(node * 2.4 + strand.seed);
      const leafX = x + Math.sin(tangent) * side * (2.8 + sway * 1.3) * radius;
      const leafY = y - Math.cos(tangent) * side * 2.6 * radius + 1.5 * radius;
      vines += stroke(`M${point(x, y)} Q${point(x, y + 1.8)} ${point(leafX, leafY)}`, color, .8);
      vines += pearl(leafX, leafY, -side * 27 + sway * 19, radius * (wilt ? .86 : 1), (node + strand.seed) % pearlColors.length, wilt);
    }
  }

  const crown = [[63, 85], [72, 80], [81, 81], [91, 80], [103, 84], [75, 88], [88, 89],
    [58, 91], [96, 92], [70, 95], [84, 95], [108, 91]];
  const foliage = crown.slice(0, 5 + Math.floor(growth * 7))
    .map(([x, y], index) => pearl(fitPearlRoot(x), pearlCanopyY(y), index * 13 - 40,
      .69 + growth * .22, (index + 1) % pearlColors.length, wilt)).join('');
  return group('translate(-2 0)', vines + foliage);
}
