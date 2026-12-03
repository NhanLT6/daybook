// A small, trained bougainvillea with two grafted colours. The artwork uses the same
// flat, layered SVG shapes as the illustrated Maco plants. Its origin is the pot's soil.
const GREENS = ['#344f34', '#466641', '#53794a', '#6e8a55', '#91a968'];
const PINK = ['#bc5b82', '#e98fae', '#f3b1c3', '#ffd4dc'];
const CREAM = ['#cfc3a6', '#e9ddc4', '#f7edd8', '#fff8ed'];

const path = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;
const line = (d: string, stroke: string, width: number) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round"/>`;
const group = (transform: string, art: string) => `<g transform="${transform}">${art}</g>`;

function variation(seed: number, index: number) {
  const mixed = Math.imul((seed | 0) ^ (index + 1), 0x45d9f3b);
  return ((Math.imul(mixed ^ (mixed >>> 16), 0x45d9f3b) >>> 8) & 65535) / 65536;
}

interface Spray {
  branch: string;
  width: number;
  leaves: [x: number, y: number, angle: number][];
  blooms: [x: number, y: number, pink?: boolean][];
  stage: number;
}

// The sprays join into a broad crown, with open air between the branching wood and the soil.
const SPRAYS: Spray[] = [
  {
    branch: 'M-10 -46 Q-30 -50 -43 -61 Q-54 -64 -66 -57 M-40 -60 Q-53 -73 -54 -78',
    width: 2.2,
    stage: 2,
    leaves: [
      [-44, -58, -89],
      [-60, -58, -65],
      [-34, -52, -142],
    ],
    blooms: [
      [-65, -58, true],
      [-54, -65],
      [-45, -68, true],
      [-33, -63],
      [-56, -76, true],
      [-42, -77],
      [-62, -49],
      [-48, -52, true],
      [-33, -54, true],
    ],
  },
  {
    branch: 'M-7 -49 Q-19 -65 -17 -87 M-17 -73 Q-27 -83 -32 -84 M-17 -72 Q-10 -80 0 -88',
    width: 2.4,
    stage: 2,
    leaves: [
      [-18, -68, -72],
      [-12, -78, 38],
      [-28, -75, -59],
    ],
    blooms: [
      [-30, -82, true],
      [-20, -87],
      [-7, -84, true],
      [3, -87],
      [-19, -76, true],
      [-6, -74],
      [-30, -70],
      [-2, -64, true],
    ],
  },
  {
    branch: 'M-7 -51 Q8 -68 28 -74 Q38 -78 47 -73 M22 -71 Q25 -84 35 -87 M35 -74 Q51 -67 61 -65',
    width: 2.3,
    stage: 3,
    leaves: [
      [19, -66, 67],
      [29, -76, 40],
      [55, -66, 78],
    ],
    blooms: [
      [15, -76],
      [25, -83, true],
      [39, -85],
      [51, -76, true],
      [58, -67],
      [32, -72, true],
      [46, -67],
      [64, -58, true],
    ],
  },
  {
    branch: 'M-10 -46 Q8 -54 22 -51 Q43 -53 62 -46 M15 -53 Q20 -63 28 -64 M43 -52 Q55 -56 59 -61',
    width: 2,
    stage: 3,
    leaves: [
      [9, -49, 132],
      [35, -49, 147],
      [56, -46, 104],
    ],
    blooms: [
      [6, -60],
      [19, -63, true],
      [29, -60],
      [41, -59, true],
      [52, -54],
      [63, -45, true],
      [32, -49],
      [16, -48],
    ],
  },
  {
    branch: 'M-10 -43 Q-25 -47 -38 -43 Q-53 -43 -64 -48 M-38 -43 Q-46 -38 -55 -39 M-26 -44 Q-31 -53 -40 -55',
    width: 2.1,
    stage: 3,
    leaves: [
      [-24, -43, -146],
      [-39, -42, 148],
      [-55, -44, -121],
    ],
    blooms: [
      [-22, -48],
      [-36, -52, true],
      [-43, -44],
      [-54, -47, true],
      [-62, -45],
      [-54, -39],
      [-31, -41, true],
    ],
  },
];

const TRUNK =
  path(
    'M-17 2 Q-7 -2 -6 -11 C-4 -20 1 -25 -5 -32 C-12 -40 -19 -43 -18 -53 Q-17 -58 -12 -62 Q-12 -54 -9 -48 C-5 -40 4 -37 6 -29 C9 -20 1 -13 4 -7 Q8 -2 17 2 Q3 0 -3 3Z',
    '#604638',
  ) +
  path(
    'M-12 1 Q-7 -4 -5 -12 C-3 -20 2 -25 -3 -32 Q-10 -41 -14 -47 Q-15 -52 -13 -55 Q-12 -48 -7 -43 C-4 -40 3 -36 3 -30 C5 -23 -1 -13 0 -10 Q1 -4 10 0 Q2 -1 -2 1Z',
    '#947358',
  ) +
  line('M-9 -2 Q-5 -5 -4 -12 M2 -17 Q6 -26 2 -31 M-5 -37 Q-12 -42 -14 -47 M4 -7 Q6 -4 11 -2', '#ac896a', 1.15) +
  line('M-14 0 Q-10 -4 -7 -4 M-3 -5 l2 -5 M0 -25 Q3 -30 0 -33', '#4d382d', 0.9);

const leafShape = 'M0 1 C-6 -1 -8 -8 -5 -13 Q-3 -16 0 -19 Q2 -15 5 -12 C8 -8 6 -2 0 1Z';

function leaf(x: number, y: number, angle: number, size: number, tone: number) {
  return group(
    `translate(${x} ${y}) rotate(${angle}) scale(${size})`,
    path(leafShape, GREENS[tone]) +
      path('M0 0 C-5 -4 -6 -10 0 -17 C-1 -10 -1 -5 0 0Z', GREENS[Math.min(tone + 1, 4)]) +
      line('M0 0 Q-1 -7 0 -15', '#a8ba79', 0.48),
  );
}

// Three broad, pointed papery bracts around the tiny ivory flowers, not a single solid blossom.
function bloom(x: number, y: number, angle: number, size: number, pink: boolean) {
  const palette = pink ? PINK : CREAM;
  const bracts = [-109, 8, 123]
    .map((turn, index) =>
      group(
        `rotate(${turn})`,
        path(
          'M0 1 C-4 0 -9 -3 -10 -9 Q-9 -14 -4 -15 Q-2 -16 0 -18 Q2 -16 5 -15 C12 -12 11 -7 7 -3 Q4 0 0 1Z',
          palette[index],
        ) +
          path('M0 0 Q-7 -3 -8 -9 Q-6 -13 0 -16 Q-3 -9 0 0Z', palette[index + 1]) +
          line('M0 0 Q-1 -7 0 -14 M0 -4 l4 -4 M-1 -6 l-4 -3', pink ? '#f8d0da' : '#c8b99d', 0.46),
      ),
    )
    .join('');
  return group(
    `translate(${x} ${y}) rotate(${angle}) scale(${size})`,
    bracts +
      path('M-3 -1 Q-2 -4 0 -3 Q1 -1 3 -2 Q5 0 3 2 Q1 3 0 1 Q-2 3 -4 1Z', '#fff5d8') +
      path('M-1 -1 Q1 -2 2 0 Q0 2 -1 -1Z', '#c89b59'),
  );
}

export function bougainvilleaBody(stage: number, seed: number) {
  if (stage < 1) {
    return (
      line('M7 0 v-19', '#a58b6e', 2) + path('M3 -25 h9 v9 H3Z', '#eee1c8') + line('M5 -22 h5 m-5 3 h3', '#ad997a', 0.8)
    );
  }
  if (stage === 1) {
    return (
      line('M0 1 C4 -12 -1 -18 4 -31', '#746b46', 2.4) +
      leaf(3, -17, -63, 0.6, 1) +
      leaf(4, -22, 55, 0.54, 2) +
      leaf(4, -29, -8, 0.47, 3)
    );
  }

  const scale = stage === 2 ? 0.66 : stage === 3 ? 0.84 : 1;
  const sprays = SPRAYS.filter((spray) => spray.stage <= stage);
  const branches = sprays.map(({ branch, width }) => line(branch, '#6e6743', width)).join('');
  const foliage = sprays
    .map(({ leaves }, index) =>
      leaves
        .map(([x, y, angle], i) => {
          const wobble = variation(seed, index * 31 + i);
          return leaf(x, y, angle + (wobble - 0.5) * 26, 0.47 + wobble * 0.23, 1 + (i % 3));
        })
        .join(''),
    )
    .join('');

  // Draw the bracts after every leaf so the continuous flowering crown stays in front.
  const flowers =
    stage >= 3
      ? sprays
          .flatMap(({ blooms }, index) =>
            blooms
              .slice(0, stage === 3 ? Math.ceil(blooms.length / 2) : blooms.length)
              .map(([x, y, pink], i) => ({ x, y, pink: pink ?? false, wobble: variation(seed, index * 31 + i + 10) })),
          )
          .sort((a, b) => a.y - b.y)
          .map(({ x, y, pink, wobble }) =>
            bloom(x + (wobble - 0.5) * 5, y, (wobble - 0.5) * 94, 0.43 + wobble * 0.21, pink),
          )
          .join('')
      : '';

  const direction = seed % 2 === 0 ? -scale : scale;
  return group(`scale(${direction} ${scale})`, TRUNK + branches + foliage + flowers);
}
