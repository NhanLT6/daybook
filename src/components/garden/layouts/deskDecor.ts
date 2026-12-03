import type { DeskPosition } from './desk';

const IMAGE_WIDTH = 1672;
const IMAGE_HEIGHT = 941;

type Pixel = readonly [number, number];
interface Decoration {
  label: string;
  foot: Pixel;
  crop: readonly [left: number, top: number, width: number, height: number];
  outline: readonly Pixel[];
  halfWidth: number;
  halfDepth: number;
}

export const DESK_DECOR = {
  bookStack: {
    label: 'Stack of books',
    foot: [1330, 269],
    crop: [1265, 218, 130, 54],
    outline: [
      [1274, 221],
      [1380, 221],
      [1388, 226],
      [1389, 244],
      [1394, 247],
      [1393, 268],
      [1268, 270],
      [1267, 246],
      [1276, 241],
    ],
    halfWidth: 0.04,
    halfDepth: 0.013,
  },
  arch: {
    label: 'Ceramic arch',
    foot: [1445, 269],
    crop: [1408, 207, 75, 66],
    outline: [
      [1410, 266],
      [1412, 238],
      [1421, 221],
      [1434, 212],
      [1446, 209],
      [1462, 214],
      [1471, 222],
      [1478, 240],
      [1479, 268],
      [1454, 269],
      [1453, 244],
      [1450, 237],
      [1444, 235],
      [1439, 239],
      [1437, 250],
      [1437, 268],
    ],
    halfWidth: 0.023,
    halfDepth: 0.012,
  },
  uprightBooks: {
    label: 'Upright books',
    foot: [1100, 430],
    crop: [1067, 324, 67, 109],
    outline: [
      [1070, 330],
      [1079, 326],
      [1104, 326],
      [1108, 334],
      [1128, 335],
      [1131, 339],
      [1131, 428],
      [1127, 431],
      [1072, 431],
      [1069, 428],
    ],
    halfWidth: 0.021,
    halfDepth: 0.012,
  },
  jar: {
    label: 'Ceramic jar',
    foot: [1182, 430],
    crop: [1143, 369, 80, 64],
    outline: [
      [1176, 376],
      [1181, 372],
      [1188, 373],
      [1189, 380],
      [1204, 383],
      [1214, 389],
      [1220, 401],
      [1220, 415],
      [1214, 422],
      [1205, 429],
      [1158, 431],
      [1148, 424],
      [1144, 414],
      [1145, 401],
      [1154, 389],
      [1166, 383],
      [1179, 380],
    ],
    halfWidth: 0.024,
    halfDepth: 0.012,
  },
  notebook: {
    label: 'Notebook',
    foot: [455, 822],
    crop: [391, 766, 131, 67],
    outline: [
      [436, 768],
      [515, 768],
      [519, 773],
      [515, 790],
      [492, 821],
      [487, 825],
      [415, 825],
      [410, 831],
      [402, 831],
      [402, 825],
      [395, 823],
      [393, 812],
      [398, 804],
    ],
    halfWidth: 0.039,
    halfDepth: 0.025,
  },
  lamp: {
    label: 'Desk lamp',
    foot: [1498, 762],
    crop: [1368, 479, 204, 289],
    outline: [
      [1369, 548],
      [1379, 532],
      [1396, 518],
      [1422, 508],
      [1433, 488],
      [1447, 482],
      [1461, 481],
      [1471, 487],
      [1476, 504],
      [1470, 512],
      [1481, 514],
      [1488, 523],
      [1550, 563],
      [1559, 563],
      [1568, 569],
      [1570, 582],
      [1564, 590],
      [1555, 591],
      [1512, 701],
      [1515, 709],
      [1511, 719],
      [1506, 721],
      [1506, 725],
      [1538, 727],
      [1556, 735],
      [1560, 744],
      [1557, 754],
      [1549, 759],
      [1530, 764],
      [1497, 766],
      [1457, 764],
      [1442, 759],
      [1436, 752],
      [1435, 741],
      [1440, 733],
      [1458, 728],
      [1487, 725],
      [1487, 719],
      [1484, 710],
      [1486, 702],
      [1495, 695],
      [1542, 588],
      [1541, 578],
      [1478, 536],
      [1469, 536],
      [1464, 529],
      [1468, 548],
      [1468, 570],
      [1462, 591],
      [1455, 597],
      [1440, 597],
      [1421, 592],
      [1401, 582],
      [1381, 569],
      [1371, 558],
    ],
    halfWidth: 0.038,
    halfDepth: 0.022,
  },
} as const satisfies Record<string, Decoration>;

export type DecorKey = keyof typeof DESK_DECOR;
export const DECOR_KEYS = Object.keys(DESK_DECOR) as DecorKey[];

export function decorOrigin(key: DecorKey): DeskPosition {
  const [x, y] = DESK_DECOR[key].foot;
  return { x: x / IMAGE_WIDTH, y: y / IMAGE_HEIGHT };
}

export function decorStyle(key: DecorKey, position: DeskPosition) {
  const [left, top, width, height] = DESK_DECOR[key].crop;
  const origin = decorOrigin(key);
  const polygon = DESK_DECOR[key].outline
    .map(([x, y]) => `${((x - left) / width) * 100}% ${((y - top) / height) * 100}%`)
    .join(', ');
  return {
    left: `${(position.x - origin.x + left / IMAGE_WIDTH) * 100}%`,
    top: `${(position.y - origin.y + top / IMAGE_HEIGHT) * 100}%`,
    width: `${(width / IMAGE_WIDTH) * 100}%`,
    height: `${(height / IMAGE_HEIGHT) * 100}%`,
    '--decor-clip': `polygon(${polygon})`,
    '--decor-foot-x': `${((DESK_DECOR[key].foot[0] - left) / width) * 100}%`,
    '--decor-foot-y': `${((DESK_DECOR[key].foot[1] - top) / height) * 100}%`,
    '--decor-shadow-width': `${((DESK_DECOR[key].halfWidth * 2 * IMAGE_WIDTH) / width) * 100}%`,
    '--decor-size': `${(IMAGE_WIDTH / width) * 100}% ${(IMAGE_HEIGHT / height) * 100}%`,
    '--decor-offset': `${(left / (IMAGE_WIDTH - width)) * 100}% ${(top / (IMAGE_HEIGHT - height)) * 100}%`,
  };
}
