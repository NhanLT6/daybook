// The approved nasturtium artwork is shared by the app and the review board.
import { OVER_POT } from './pots.js';

export const NASTURTIUM_FULL_DAYS = 21;

const path = (d, color) => `<path d="${d}" fill="${color}"/>`;
const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
const ellipse = (x, y, rx, ry, color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;
const group = (transform, art) => `<g transform="${transform}">${art}</g>`;

const greens = ['#37664A', '#467B55', '#568D5D', '#70A368', '#8AB577'];
const dryGreens = ['#6E714A', '#7E7D4D', '#8C8B55', '#9A965C', '#AAA268'];

// Each leaf has its own node, blade centre, tilt and scale.
const crown = [
  { node: [73, 140], center: [51, 107], angle: -24, size: 1.02, tone: 1, at: 0 },
  { node: [79, 135], center: [97, 96], angle: 20, size: .96, tone: 0, at: 0 },
  { node: [77, 134], center: [67, 103], angle: -14, size: .87, tone: 3, at: 3 },
  { node: [64, 133], center: [31, 108], angle: -34, size: .86, tone: 2, at: 6 },
  { node: [51, 130], center: [46, 120], angle: -24, size: .75, tone: 4, at: 9 },
  { node: [70, 141], center: [64, 129], angle: 8, size: 1.02, tone: 2, at: 9 },
  { node: [94, 137], center: [112, 116], angle: 32, size: .85, tone: 3, at: 12 },
];

const runner = [
  { node: [114, 145], center: [127, 133], angle: 19, size: .98, tone: 1, at: 13 },
  { node: [130, 153], center: [139, 151], angle: 44, size: .88, tone: 2, at: 15 },
  { node: [134, 168], center: [113, 169], angle: -31, size: .89, tone: 0, at: 17 },
  { node: [139, 179], center: [142, 183], angle: 65, size: .77, tone: 3, at: 19 },
  { node: [134, 195], center: [119, 197], angle: -37, size: .80, tone: 2, at: 20 },
  { node: [137, 212], center: [142, 211], angle: 46, size: .68, tone: 3, at: 21 },
  { node: [132, 226], center: [124, 228], angle: -36, size: .61, tone: 4, at: 21 },
];

const sideShoot = [
  { node: [146, 183], center: [150, 177], angle: 21, size: .48, tone: 3, at: 20 },
  { node: [150, 195], center: [149, 201], angle: 57, size: .43, tone: 4, at: 21 },
];

function blade(x, y, angle, size, dry, tone) {
  const veins = dry ? ['#999362', '#A9A06E', '#BAB07D', '#C2B880', '#CDC187']
    : ['#628D65', '#76A474', '#85AD79', '#9ABD85', '#B6CE91'];
  return group(`translate(${x} ${y}) rotate(${angle}) scale(${size} ${size * .83})`,
    path('M-19 -2 C-20 -9 -15 -15 -9 -17 C-3 -20 5 -19 11 -16 C17 -14 20 -9 19 -4 C22 2 18 8 14 12 C10 17 3 18 -3 16 C-10 19 -16 13 -17 8 C-21 5 -21 1 -19 -2Z',
      (dry ? dryGreens : greens)[tone]) +
    line('M0 2 Q-2 -7 -4 -17 M0 2 Q4 -7 10 -15 M0 2 Q9 -3 17 -5 M0 2 Q10 4 15 10 M0 2 Q5 7 6 15 M0 2 Q-4 7 -7 15 M0 2 Q-8 7 -15 8 M0 2 Q-11 0 -18 -3 M0 2 Q-8 -6 -13 -12', veins[tone], .85) +
    ellipse(0, 2, 1.45, 1.35, veins[tone]));
}

const flowerLooks = [
  { colors: ['#EF7431', '#F38237', '#EA692E'], throat: '#C54B29', spread: [[-3, .93], [2, 1], [-2, 1.06], [4, .96], [1, .98]], tilt: .94 },
  { colors: ['#F5A437', '#F8AE42', '#F19A31'], throat: '#D76828', spread: [[3, 1.03], [-2, .93], [2, .98], [-3, 1.04], [0, .95]], tilt: .84 },
  { colors: ['#EA5D30', '#F06834', '#E5522C'], throat: '#BC3D27', spread: [[-2, 1.05], [1, .99], [4, .95], [-2, 1.02], [1, .97]], tilt: .98 },
];

function flower(x, y, size, angle, look, dry) {
  const { colors, throat, spread, tilt } = look;
  const petals = spread.map(([offset, length], index) =>
    group(`rotate(${index * 72 + offset}) translate(0 -1.2) scale(.84 ${length})`,
      path('M0 1 C-3 0 -8 -6 -9.5 -11 C-11 -16 -8 -20 -3 -21 C3 -22 9 -20 10 -16 C12 -11 6 -4 2 0 Q1 1 0 1Z',
        (dry ? ['#BE753E', '#CA8647', '#B96C3E'] : colors)[index % colors.length]) +
      path('M-2 .5 C-3 -1 -5 -3 -4 -5 C-3 -6 -2 -5 -1 -6 C1 -7 2 -4 3 -4 C4 -3 2 -1 1 .5Z', dry ? '#994E32' : throat))
  ).join('');

  return group(`translate(${x} ${y}) rotate(${angle}) scale(${size} ${size * tilt})`,
    petals + ellipse(0, 0, 4, 3.7, dry ? '#D09B59' : '#F6A73C') +
    ellipse(-1.4, -1.1, 1.1, 1.2, '#FFD16D') +
    ellipse(1.3, -.5, 1, 1.1, '#F4BD58') + ellipse(.3, 1.6, .9, 1, '#FFD16D'));
}

export function nasturtiumBody(growth, wilt) {
  const day = Math.min(growth, NASTURTIUM_FULL_DAYS);
  const dry = wilt >= .35;
  const stem = dry ? '#8C8056' : '#658B55';
  const scale = day <= 12 ? .58 + (day - 2) * .028 : .86 + (day - 12) * (.14 / 9);
  const spread = (x, y) => [80 + (x - 80) * scale, 150 + (y - 150) * scale];

  function leaves(shoot) {
    const visible = shoot.filter(({ at }) => day >= at);
    const parts = visible.map(({ node, center, angle, size, tone, at }) => {
      const [nodeX, nodeY] = spread(...node);
      const [x, y] = spread(...center);
      const droop = dry ? Math.max(4, (150 - y) * .19) : 0;
      const lean = dry ? Math.sign(x - 80) * Math.min(5, (160 - x) * .18) : 0;
      const opening = Math.min(1, .53 + (day - at) * .12);
      return {
        stalk: line(`M${nodeX} ${nodeY} Q${nodeX + (x - nodeX) * .56} ${nodeY - 9} ${x + lean} ${y + droop}`, stem, 1.7),
        blade: blade(x + lean, y + droop, angle + lean * 2, size * scale * opening, dry, tone),
      };
    });
    return parts.map(({ stalk }) => stalk).join('') + parts.map(({ blade }) => blade).join('');
  }

  const bloomDrop = dry ? 7 : 0;
  const blooms = day >= 20 ? [
    { x: 47, y: 87 + bloomDrop, size: .72, angle: -15, from: 'M64 133 C54 120 51 104' },
    { x: 132, y: 113 + bloomDrop, size: .66, angle: 21, from: 'M109 142 C125 137 128 125' },
    { x: 91, y: 83 + bloomDrop, size: 1, angle: 10, from: 'M77 134 C83 116 94 99' },
  ] : [];
  const flowerStalks = blooms.map(({ x, y, from }) => line(`${from} ${x} ${y}`, stem, 1.9)).join('');
  const upright = group(`translate(80 150) scale(${scale}) translate(-80 -150)`,
    line('M73 153 C71 143 76 138 77 134 C71 135 69 134 64 133 C58 132 55 130 51 130 M85 154 C83 145 88 138 94 137', stem, 2.6));

  // Like the pitcher plant, the runner curves out of the crown before crossing the rim.
  const runnerSegments = [
    'C102 137 109 141 114 145',
    'C121 149 127 147 130 153',
    'C134 159 131 165 134 168',
    'C136 172 138 175 139 179',
    'C141 185 134 189 134 195',
    'C133 202 137 207 137 212',
    'C138 218 136 224 132 226',
  ];
  const trailPath = runnerSegments.filter((_, index) => day >= runner[index].at).join(' ');
  const trail = trailPath
    ? group(`translate(80 150) scale(${scale}) translate(-80 -150)`, line(`M94 137 ${trailPath}`, stem, 3.1)) + leaves(runner)
    : '';
  const offshoot = day >= 20
    ? line(day >= 21 ? 'M139 179 Q144 179 146 183 Q153 188 150 195' : 'M139 179 Q144 179 146 183', stem, 1.25) +
      leaves(sideShoot)
    : '';
  const flowers = blooms.map(({ x, y, size, angle }, index) =>
    flower(x, y, size, angle, flowerLooks[index], dry)).join('');
  return group('translate(0 -39)', upright + flowerStalks + leaves(crown)) + OVER_POT +
    group('translate(0 -39)', offshoot + trail + flowers);
}
