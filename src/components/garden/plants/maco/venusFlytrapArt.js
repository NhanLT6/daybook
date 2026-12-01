const LEAF_COLORS = ['#597535', '#748F3D', '#8DA742', '#A6BA51'];
const WILTED_LEAF_COLORS = ['#73673A', '#8B7844', '#9D894B', '#AD9B59'];
const path = (shape, color) => `<path d="${shape}" fill="${color}"/>`;
const group = (transform, art) => `<g transform="${transform}">${art}</g>`;
const clamp = (value) => Math.max(0, Math.min(1, value));
const point = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;

// Each trap sits on a separate flattened leaf stalk. Back leaves are painted first.
const shoots = [
  { root: 82, x: 96, y: 80, tilt: 20, size: .76, bend: 9, width: 12, color: 0, start: 2, closed: true },
  { root: 77, x: 57, y: 89, tilt: -25, size: .94, bend: 14, width: 14, color: 1, start: 0 },
  { root: 75, x: 39, y: 123, tilt: -44, size: .62, bend: -7, width: 10, color: 0, start: 6 },
  { root: 84, x: 117, y: 112, tilt: 35, size: .85, bend: -10, width: 13, color: 2, start: 0 },
  { root: 86, x: 104, y: 140, tilt: 48, size: .50, bend: -6, width: 8, color: 1, start: 10 },
  { root: 80, x: 74, y: 122, tilt: -15, size: .58, bend: 6, width: 9, color: 3, start: 0, frontLean: -8 },
];

const fringe = [
  [-10.9, -8.5, -4.8, -.8], [-13.6, -11.3, -5.6, -1.5], [-15.6, -14.2, -5.8, -2.2],
  [-16.7, -17.3, -5.7, -3.1], [-17.0, -20.5, -5.1, -3.9], [-15.8, -23.7, -4.2, -4.8],
  [-13.9, -26.1, -3.3, -5.6], [-11.2, -28.0, -2.1, -6.1], [-8.2, -29.4, -.7, -6.6],
  [-5.1, -29.7, .9, -6.4], [-2.5, -29, 1.5, -6.0], [.1, -27.3, 2.8, -5.0],
];

function trapLobe(green, coral, teethColor) {
  const lobe = path('M0 2C-6-1-16-8-17-17C-19-25-12-30-5-30C2-29 4-23 3-18C3-9 2-3 0 2Z', green);
  const inside = path('M0-1C-7-4-14-10-15-18C-16-24-11-28-5-28C1-27 2-22 2-17C2-11 1-5 0-1Z', coral);
  const teeth = fringe.map(([x, y, dx, dy]) => {
    const baseX = x + (-7 - x) * .19;
    const baseY = y + (-19 - y) * .19;
    return path(
      `M${point(baseX - .9, baseY + .7)}Q${point(x + dx * .8, y + dy * .22)} ${point(x + dx, y + dy)}
       Q${point(x + dx * .5, y + dy * .76)} ${point(baseX + .9, baseY - .3)}Z`,
      teethColor,
    );
  }).join('');
  return lobe + inside + teeth;
}

function trap(green, wilted, closed) {
  const teethColor = wilted ? '#BAA768' : '#CADB83';
  if (closed) {
    const back = path('M0 1C-15-4-15-25 1-34C8-22 9-10 0 1Z', green);
    const seam = path('M0 0C-3-12-2-24 1-34C5-23 4-10 0 0Z', wilted ? '#935E49' : '#A84F46');
    const front = path('M0 1C1-10 3-22 1-34C17-29 17-9 0 1Z', wilted ? '#9D894B' : '#8DA742');
    const teeth = Array.from({ length: 14 }, (_, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const y = -5 - index * 1.9;
      return path(`M${point(2 + side * 3.5, y)}Q${point(1, y - 4)} ${point(2 - side * 3.3, y - 3.4)}Q${point(1, y - 2.6)} ${point(2 + side * 3.5, y + 1.2)}Z`, teethColor);
    }).join('');
    return back + seam + front + teeth;
  }

  const back = trapLobe(green, wilted ? '#A87357' : '#C96F60', teethColor);
  const front = trapLobe(green, wilted ? '#B48565' : '#DF8672', teethColor);
  return group('rotate(-12)', back) + group('rotate(29) scale(-.86 .73)', front);
}

function leafStalk(shoot, tipX, tipY, progress, palette) {
  const dx = tipX - shoot.root;
  const dy = 151 - tipY;
  const length = Math.hypot(dx, dy);
  const rotation = Math.atan2(dx, dy) * 180 / Math.PI;
  const bend = shoot.bend * progress;
  const width = shoot.width * progress;
  const blade = path(
    `M-1 0C${point(bend - width * .22, -length * .24)} ${point(bend - width, -length * .38)} ${point(bend - width * .75, -length * .57)}C${point(bend - width * .48, -length * .79)} ${point(-width * .45, -length * .86)} ${point(-1.1, -length)}Q0 ${(-length - .8).toFixed(2)} ${point(1.1, -length)}C${point(width * .52, -length * .89)} ${point(bend + width * .88, -length * .81)} ${point(bend + width * .79, -length * .6)}C${point(bend + width * .68, -length * .39)} ${point(bend + width * .25, -length * .21)} 1.5 0Z`,
    palette[shoot.color],
  );
  const vein = path(
    `M0-2C${point(bend * .42, -length * .28)} ${point(bend * 1.15 - .7, -length * .53)} ${point(bend * .73, -length * .68)}Q${point(bend * .37, -length * .83)} ${point(0, -length + 1)}Q${point(bend * .36 + 1, -length * .84)} ${point(bend * .73 + 1, -length * .68)}C${point(bend * 1.15 + .7, -length * .53)} ${point(bend * .42 + .4, -length * .28)} 0-2Z`,
    palette[Math.min(3, shoot.color + 1)],
  );
  return group(`translate(${shoot.root} 151) rotate(${rotation.toFixed(2)})`, blade + vein);
}

export function venusFlytrapBody(growth, wilt = 0) {
  const wilted = wilt >= .35;
  const palette = wilted ? WILTED_LEAF_COLORS : LEAF_COLORS;

  return shoots.map((shoot) => {
    const progress = clamp((growth - shoot.start + (shoot.start === 0 ? 4 : 0)) / 11);
    if (!progress) return '';

    // The small front leaf leans away from the overlapping stalks by day 7.
    const frontLean = (shoot.frontLean ?? 0) * clamp((growth - 4) / 3);
    const tipX = shoot.root + (shoot.x - shoot.root + frontLean) * progress;
    const tipY = 150 - (150 - shoot.y) * progress + wilt * 9 * progress;
    const green = palette[shoot.color];
    const stalk = leafStalk(shoot, tipX, tipY, progress, palette);
    const tilt = shoot.tilt + frontLean + Math.sign(shoot.tilt) * wilt * 18;
    const size = (shoot.size * (.28 + progress * .72) * progress).toFixed(3);
    return stalk + group(`translate(${point(tipX, tipY)}) rotate(${tilt}) scale(${size})`, trap(green, wilted, shoot.closed));
  }).join('');
}
