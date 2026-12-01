// Pots for the plant engine, kept apart from the plants so they can be restyled on their own.
// Seen slightly from above: the rim is an ellipse, so the soil shows behind the plant and the
// front lip sits in front of the stems. potParts() returns { back, front }: back is drawn before
// the plant, front after it. Still flat blocks: body, rim, one crisp shaded side, and a simple
// fixed-colour pattern (speckles, bands, weave, drips, waves) that gives each pot its character.
// Ported from the design board (pots.js, v18, Nov 18 2026). Kept as plain JS, like engine.js,
// so later design rounds sync with a small diff. Types: ./pots.d.ts.

import { PINE_MOSS } from './pineMoss.js';

const OX = 80;
const POT_RY = 3.6, LIP = 5.5;
// The nắp ấm vine is drawn around this root before it is fitted to a pot.
const PITCHER_ROOT_Y = 94;
/** Low, wide pots sit the plant lower in the frame. */
const LOW_DY = 14;
const LOW_POT_RIM_Y = 161;
const LOW_POT_BOTTOM = 195;
/** Some plants sit a little deeper in the soil (the prickly pear base meets the soil). */
const SINK = { ball: 4 };

function lowPotRimShift(pot) {
  const paintedHeight = LOW_POT_BOTTOM - LOW_POT_RIM_Y + 2 * POT_RY;
  return paintedHeight * (1 - (pot.heightScale ?? 1));
}

// How far the plant sits down into its pot, by pot shape.
function potSink(pot) {
  if (pot.shape === 'low' && !pot.woodStand) {
    const rimShift = lowPotRimShift(pot);
    // Move the roots with the lowered rim, then lift them slightly into view.
    return rimShift > 0 ? LOW_DY + rimShift - 1.5 : LOW_DY;
  }
  return pot.shape === 'rect' || pot.shape === 'oval' || pot.shape === 'ovalFeet' ? 10
    : pot.shape === 'drum' ? 8 : pot.shape === 'tray' ? 13 : pot.shape === 'tuck' ? 11 : 0;
}

const r1 = (v) => Math.round(v * 10) / 10;
const P = (p) => `${r1(p[0])} ${r1(p[1])}`;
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

function potGeom(p) {
  const low = p.shape === 'low';
  const tuck = p.shape === 'tuck', rect = p.shape === 'rect', oval = p.shape === 'oval', drum = p.shape === 'drum', tray = p.shape === 'tray';
  const ovalFeet = p.shape === 'ovalFeet';
  if (low && p.woodStand) return {
    cy: 112, bottom: 197, rx: 48, baseY: 111,
    soil: { cx: 79, cy: 112, rx: 43, ry: 7 },
  };
  // Pots drawn whole from their own outlines (see shapedPot): only their soil and plant base matter here.
  if (p.shape === 'turnedSquare') return {
    cy: 132, bottom: 197, rx: p.w / 2, baseY: 132,
    soil: { cx: OX, cy: 133, rx: 18, ry: 5, rot: 14 },
  };
  if (p.shape === 'cube') {
    const widthScale = p.w / 86;
    return { cube: true, cy: 150, bottom: 186, rx: 40 * widthScale, top: 158, baseY: 155, widthScale };
  }
  if (p.shape === 'vase') return { vase: true, cy: 97, bottom: 193, rx: 20, top: 106, baseY: 94, soil: { cx: 78, cy: 96, rx: 19, ry: 3, rot: -24 } };
  if (p.shape === 'pearlVase') return {
    pearlVase: true, cy: 105.3, bottom: 193, rx: 16, top: 114.3, baseY: 106.5,
    soil: { cx: OX, cy: 105, rx: 14.4, ry: 4.35 },
  };
  const cy = p.woodStand ? 123 : tray ? 160 : rect || oval || ovalFeet ? 157 : drum ? 155
    : tuck ? 158 : low ? LOW_POT_RIM_Y + lowPotRimShift(p) : 147;
  const bottom = p.woodStand ? 161 : tray ? 171.5 : ovalFeet ? 177 : rect ? 180 : oval ? 179
    : drum ? 183 : tuck ? 196 : low ? LOW_POT_BOTTOM : p.saucer ? 192 : 197;
  // A tucked pot's mouth is narrower than its body.
  const rx = (tuck ? p.w * 0.38 : p.w / 2) + 2;
  return { low, tuck, rect, oval, ovalFeet, drum, tray, cy, bottom, rx, top: cy + LIP, baseY: p.woodStand ? cy + 1 : undefined };
}
// Everything horizontal on a pot is part of an ellipse seen from slightly above, so the bottom,
// the saucer and every band curve down in the middle, matching the rim.
const sagAt = (p, g, y) => g.tray ? 0 : POT_RY * (0.75 + 0.25 * (y - g.cy) / (g.bottom - g.cy));
const curveY = (p, g, x, y) => y + sagAt(p, g, y) * (1 - Math.pow((x - OX) / (p.w / 2 + 2), 2));
function potBody(p, g) {
  const wT = p.w / 2, y1 = g.top - 1, b = g.bottom;
  const sag = sagAt(p, g, b);
  if (g.rect) {
    // Rectangular bonsai pot: straight sides that tuck in a little toward the foot.
    // Two low feet are part of the same outline, so they grow out of the body instead of being stuck on.
    const y = g.cy + LIP, h = wT - 2, f = 3.2;
    return `M${P([OX - h, y])} L${P([OX + h, y])} L${P([OX + h - 1.6, b + f - 1.2])} Q${P([OX + h - 1.8, b + f])} ${P([OX + h - 3.4, b + f])} L${P([OX + h - 10, b + f])} C${P([OX + h - 12.5, b + f])} ${P([OX + h - 13, b])} ${P([OX + h - 16, b])} L${P([OX - h + 16, b])} C${P([OX - h + 13, b])} ${P([OX - h + 12.5, b + f])} ${P([OX - h + 10, b + f])} L${P([OX - h + 3.4, b + f])} Q${P([OX - h + 1.8, b + f])} ${P([OX - h + 1.6, b + f - 1.2])} Z`;
  }
  if (g.tuck) {
    // Low and round-bellied: from the narrow mouth a soft shoulder rolls out to straight sides
    // and a rounded foot. The top edge follows the front lip, which covers it.
    const m = g.rx, c0 = g.cy, sh = c0 + 13;
    return `M${P([OX - m, c0])} C${P([OX - m - 5, c0 + 0.6])} ${P([OX - wT, c0 + 4])} ${P([OX - wT, sh])} L${P([OX - wT, b - 9])} C${P([OX - wT, b - 2])} ${P([OX - wT + 4, b + 1])} ${P([OX - wT + 12, b + 1.5])} Q${P([OX, b + sag * 1.3])} ${P([OX + wT - 12, b + 1.5])} C${P([OX + wT - 4, b + 1])} ${P([OX + wT, b - 2])} ${P([OX + wT, b - 9])} L${P([OX + wT, sh])} C${P([OX + wT, c0 + 4])} ${P([OX + m + 5, c0 + 0.6])} ${P([OX + m, c0])} A${r1(m)} ${POT_RY} 0 0 1 ${P([OX - m, c0])} Z`;
  }
  if (g.ovalFeet) {
    // Low celadon oval: straight walls rounding into a narrower base; potParts adds its two feet.
    const foot = wT * 0.72;
    return `M${P([OX - wT, y1])}H${r1(OX + wT)} C${P([OX + wT, b - 6])} ${P([OX + foot + 7, b - 1])} ${P([OX + foot, b])} Q${P([OX, b + sag * 1.7])} ${P([OX - foot, b])} C${P([OX - foot - 7, b - 1])} ${P([OX - wT, b - 6])} ${P([OX - wT, y1])}Z`;
  }
  if (g.drum) {
    // Drum pot: a barrel that swells gently between a rim and a foot band, on three short feet.
    const y = y1, f = 3.4, inB = wT - 3;
    return `M${P([OX - wT, y])} L${P([OX + wT, y])} C${P([OX + wT + 3, y + 8])} ${P([OX + wT + 2.4, b - 9])} ${P([OX + inB, b])} Q${P([OX + inB - 0.4, b + f])} ${P([OX + inB - 3, b + f])} L${P([OX + inB - 7, b + f])} Q${P([OX + inB - 8.5, b + f])} ${P([OX + inB - 9, b + 1.4])} Q${P([OX + 8, b + sag * 0.75])} ${P([OX + 4.2, b + sag * 0.95])} L${P([OX + 3.6, b + sag * 0.95 + f])} L${P([OX - 3.6, b + sag * 0.95 + f])} L${P([OX - 4.2, b + sag * 0.95])} Q${P([OX - 8, b + sag * 0.75])} ${P([OX - inB + 9, b + 1.4])} Q${P([OX - inB + 8.5, b + f])} ${P([OX - inB + 7, b + f])} L${P([OX - inB + 3, b + f])} Q${P([OX - inB + 0.4, b + f])} ${P([OX - inB, b])} C${P([OX - wT - 2.4, b - 9])} ${P([OX - wT - 3, y + 8])} ${P([OX - wT, y])} Z`;
  }
  if (g.tray) {
    // Cast cement slab: a flat front face with softly rounded bottom corners, on a recessed plinth.
    const L = OX - wT, R = OX + wT, y = g.cy + 2, f = 2.6, k = 2.2, pi = 6;
    return `M${P([L, y])} H${r1(R)} V${r1(b - k)} Q${P([R, b])} ${P([R - k, b])} H${r1(R - pi)} V${r1(b + f - 0.8)} Q${P([R - pi, b + f])} ${P([R - pi - 0.8, b + f])} H${r1(L + pi + 0.8)} Q${P([L + pi, b + f])} ${P([L + pi, b + f - 0.8])} V${r1(b)} H${r1(L + k)} Q${P([L, b])} ${P([L, b - k])} Z`;
  }
  if (g.oval) {
    // Oval bonsai pot: a shallow belly that swells a little under the rolled lip, then curves in to
    // a foot ring standing on two small feet.
    const y = y1, f = 3.6;
    const side = (s) => `C${P([OX + s * (wT + 2.2), y + 7])} ${P([OX + s * (wT - 3), b - 0.5])} ${P([OX + s * (wT - 13), b])}`;
    return `M${P([OX - wT, y])} L${P([OX + wT, y])} ${side(1)} Q${P([OX + wT - 13.4, b + f])} ${P([OX + wT - 16, b + f])} L${P([OX + wT - 21, b + f])} Q${P([OX + wT - 23, b + f])} ${P([OX + wT - 23.2, b + 1])} Q${P([OX, b + sag * 1.1])} ${P([OX - wT + 23.2, b + 1])} Q${P([OX - wT + 23, b + f])} ${P([OX - wT + 21, b + f])} L${P([OX - wT + 16, b + f])} Q${P([OX - wT + 13.4, b + f])} ${P([OX - wT + 13, b])} C${P([OX - wT + 3, b - 0.5])} ${P([OX - wT - 2.2, y + 7])} ${P([OX - wT, y])} Z`;
  }
  if (g.low) return `M${P([OX - wT, y1])} L${P([OX + wT, y1])} C${P([OX + wT - 1, b - 9])} ${P([OX + wT - 8, b])} ${P([OX + wT - 17, b])} Q${P([OX, b + sag * 2])} ${P([OX - wT + 17, b])} C${P([OX - wT + 8, b])} ${P([OX - wT + 1, b - 9])} ${P([OX - wT, y1])} Z`;
  if (p.shape === 'bowl') return `M${P([OX - wT, y1])} L${P([OX + wT, y1])} C${P([OX + wT, b - 7])} ${P([OX + wT * 0.55, b + sag])} ${P([OX, b + sag])} C${P([OX - wT * 0.55, b + sag])} ${P([OX - wT, b - 7])} ${P([OX - wT, y1])} Z`;
  const wB = p.shape === 'cylinder' ? wT - 1 : wT - 8;
  const sB = sag * (wB / wT);
  return `M${P([OX - wT, y1])} L${P([OX + wT, y1])} L${P([OX + wB, b - 4])} Q${P([OX + wB - 0.3, b])} ${P([OX + wB - 4, b + sB * 0.3])} Q${P([OX, b + sB * 1.9])} ${P([OX - wB + 4, b + sB * 0.3])} Q${P([OX - wB + 0.3, b])} ${P([OX - wB, b - 4])} Z`;
}
// A horizontal band that follows the pot's curve.
function curvedBand(p, g, y, h) {
  const L = OX - p.w / 2 - 2, R = OX + p.w / 2 + 2;
  const s1 = sagAt(p, g, y), s2 = sagAt(p, g, y + h);
  return `M${r1(L)} ${r1(y)} Q${OX} ${r1(y + s1 * 2)} ${r1(R)} ${r1(y)} V${r1(y + h)} Q${OX} ${r1(y + h + s2 * 2)} ${r1(L)} ${r1(y + h)}Z`;
}
const halfEllipse = (cx, cy, rx, ry, dy = 0) => `A${r1(rx)} ${r1(ry)} 0 0 0 ${r1(cx + rx)} ${r1(cy + dy)}`;
function potPattern(p, g, cl, shaded = false) {
  const c = shaded ? { ...p.colors, pattern: p.colors.patternShade || (p.colors.pattern ? mix(p.colors.pattern, '#1E2A26', 0.16) : undefined) } : p.colors, wT = p.w / 2, out = [];
  const r = rng(p.seed || 3);
  const h = g.bottom - g.top;
  if (p.style === 'speckle') {
    let d = '';
    for (let k = 0; k < 46; k++) {
      const x = OX - wT + r() * p.w, y = curveY(p, g, x, g.top + 2 + r() * (h - 3)), rr = 0.45 + r() * 0.5;
      d += `M${r1(x - rr)} ${r1(y)} a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(rr * 2)} 0 a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-rr * 2)} 0Z`;
    }
    out.push(`<path d="${d}" fill="${c.pattern}"/>`);
  } else if (p.style === 'stripe') {
    for (const [f, t] of p.bands) out.push(`<path d="${curvedBand(p, g, g.top + h * f, h * t)}" fill="${c.pattern}"/>`);
  } else if (p.style === 'dip') {
    // Two-tone dipped pot: the lower part dipped in a second glaze, with a gently tilted edge.
    const y = g.top + h * 0.42;
    out.push(`<path d="M${OX - wT - 2} ${r1(y + 1)} Q${OX} ${r1(y + sagAt(p, g, y) * 2 + 1)} ${OX + wT + 2} ${r1(y - 0.5)} V${g.bottom + 8} H${OX - wT - 2}Z" fill="${c.pattern}"/>`);
  } else if (p.style === 'drip') {
    // A glaze band at the top that runs down in soft drips.
    let d = `M${OX - wT - 2} ${g.top - 2} H${OX + wT + 2} V${r1(g.top + 6)}`;
    const n = 7;
    for (let k = n; k >= 0; k--) {
      const x = OX - wT - 2 + ((p.w + 4) * k) / n;
      const dep = 6 + (k % 3 === 1 ? 9 : k % 3 === 2 ? 4 : 1) + r() * 3;
      const base = curveY(p, g, x, g.top + 6) - 0;
      d += ` Q${r1(x + 2)} ${r1(base + dep - 3)} ${r1(x)} ${r1(base)}`;
    }
    out.push(`<path d="${d}Z" fill="${c.pattern}"/>`);
  } else if (p.style === 'weave') {
    let d = '';
    const rows = Math.floor(h / 5.2);
    for (let q = 0; q < rows; q++) {
      const y = g.top + 3 + q * 5.2;
      for (let x = OX - wT - 4 + (q % 2) * 4; x < OX + wT + 2; x += 8) d += `M${r1(x)} ${r1(curveY(p, g, x, y))} L${r1(x + 4.6)} ${r1(curveY(p, g, x + 4.6, y))}`;
    }
    out.push(`<path d="${d}" stroke="${c.pattern}" stroke-width="2.1" stroke-linecap="round"/>`);
  } else if (p.style === 'zigzag') {
    const y = g.top + h * 0.34;
    let d = `M${OX - wT - 2} ${r1(y)}`;
    for (let x = OX - wT - 2, k = 0; x <= OX + wT + 3; x += 5, k++) d += ` L${r1(x)} ${r1(curveY(p, g, x, y + (k % 2 ? 4 : 0)))}`;
    out.push(`<path d="${d}" stroke="${c.pattern}" stroke-width="2" fill="none" stroke-linejoin="round"/>`);
    out.push(`<path d="${curvedBand(p, g, y + 8, 1.6)}" fill="${c.pattern}"/>`);
  } else if (p.style === 'wave') {
    // Blue-and-white ceramic: a wave line between two thin bands.
    const y = g.top + h * 0.3;
    let d = '';
    for (let x = OX - wT - 2, k = 0; x <= OX + wT + 2; x += 1.25, k++) d += `${k ? 'L' : 'M'}${r1(x)} ${r1(curveY(p, g, x, y + Math.sin((k / 8) * Math.PI * 2) * 1.7))}`;
    out.push(`<path d="${curvedBand(p, g, y - 6, 1.4)}" fill="${c.pattern}"/>`, `<path d="${d}" stroke="${c.pattern}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`, `<path d="${curvedBand(p, g, y + 5, 1.4)}" fill="${c.pattern}"/>`);
  } else if (p.style === 'dots') {
    let d = '';
    for (let q = 0; q < 3; q++) for (let x = OX - wT + 4 + (q % 2) * 5; x < OX + wT - 2; x += 10) {
      const y = curveY(p, g, x, g.top + 4 + q * 7.5);
      d += `M${r1(x - 1.2)} ${r1(y)} a1.2 1.2 0 1 0 2.4 0 a1.2 1.2 0 1 0 -2.4 0Z`;
    }
    out.push(`<path d="${d}" fill="${c.pattern}"/>`);
  } else if (p.style === 'studs') {
    // Drum pot: a row of round studs under the rim and another above the foot, each on a thin band.
    let d = '';
    for (const [yy, n] of [[g.top + 2.6, 13], [g.bottom - 3.6, 11]]) {
      out.push(`<path d="${curvedBand(p, g, yy - 0.5, 1)}" fill="${c.pattern}"/>`);
      for (let q = 0; q < n; q++) {
        const x = OX - wT + 4 + ((p.w - 8) * (q + 0.5)) / n, y = curveY(p, g, x, yy);
        d += `M${r1(x - 1.05)} ${r1(y)} a1.05 1.05 0 1 0 2.1 0 a1.05 1.05 0 1 0 -2.1 0Z`;
      }
    }
    out.push(`<path d="${d}" fill="${c.stud || c.pattern}"/>`);
  } else if (p.style === 'crackle') {
    // Celadon crackle glaze: a few fine pale crazing lines.
    // A pot can ask for a finer, denser net (`crackle`: [lines, width]), where cracks fork.
    const [lines, cw] = p.crackle || [7, 0.6];
    let d = '';
    for (let k = 0; k < lines; k++) {
      // A fine net spreads its cracks evenly over the body (staggered columns and rows).
      const sx = p.crackle ? (k + 0.2 + r() * 0.6) / lines : r(), sy = p.crackle ? ((k % 3) + 0.15 + r() * 0.7) / 3 : r();
      let x = OX - wT + 4 + sx * (p.w - 8), y = g.top + 3 + sy * (h - 9);
      d += `M${r1(x)} ${r1(y)}`;
      const forks = [];
      for (let q = 0; q < 3; q++) {
        const nx = x + (r() - 0.5) * 9, ny = y + 1.5 + r() * 3.5;
        d += ` Q${r1((x + nx) / 2 + 1)} ${r1((y + ny) / 2)} ${r1(nx)} ${r1(ny)}`;
        if (p.crackle) forks.push([nx, ny]);
        x = nx; y = ny;
      }
      for (const [fx, fy] of forks) if (r() < 0.6) { const ex = fx + (r() < 0.5 ? -1 : 1) * (2 + r() * 3.5), ey = fy + (r() - 0.3) * 3; d += `M${r1(fx)} ${r1(fy)} Q${r1((fx + ex) / 2)} ${r1((fy + ey) / 2 - 0.6)} ${r1(ex)} ${r1(ey)}`; }
    }
    out.push(`<path d="${d}" stroke="${c.pattern}" stroke-width="${cw}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  } else if (p.style === 'cement') {
    // Cast cement: fine dark pores and a few pale grains of sand, and the plinth in shadow.
    let pores = '', grains = '';
    for (let k = 0; k < 55; k++) {
      const x = OX - wT + 2 + r() * (p.w - 4), y = curveY(p, g, x, g.top + 1 + r() * (h - 2)), rr = 0.16 + r() * 0.22;
      pores += `M${r1(x - rr)} ${r1(y)} a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(rr * 2)} 0 a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-rr * 2)} 0Z`;
    }
    for (let k = 0; k < 22; k++) {
      const x = OX - wT + 2 + r() * (p.w - 4), y = curveY(p, g, x, g.top + 1 + r() * (h - 2)), rr = 0.2 + r() * 0.2;
      grains += `M${r1(x - rr)} ${r1(y)} a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(rr * 2)} 0 a${r1(rr)} ${r1(rr)} 0 1 0 ${r1(-rr * 2)} 0Z`;
    }
    out.push(`<path d="${pores}" fill="${c.pattern}"/>`, `<path d="${grains}" fill="${shaded ? c.shade : c.fleck}"/>`);
    out.push(`<path d="${curvedBand(p, g, g.bottom + 0.6, 8)}" fill="${shaded ? mix(c.plinth, '#1E2A26', 0.12) : c.plinth}"/>`);
  } else if (p.style === 'concrete') {
    let d = '';
    for (let k = 0; k < 9; k++) { const x = OX - wT + 3 + r() * (p.w - 6), y = curveY(p, g, x, g.top + 4 + r() * (h - 8)); d += `M${r1(x - 0.6)} ${r1(y)} a0.6 0.6 0 1 0 1.2 0 a0.6 0.6 0 1 0 -1.2 0Z`; }
    out.push(`<path d="${d}" fill="${c.pattern}"/>`);
  }
  return out.join('');
}
// ---------- pots drawn from their own outlines ----------
// A wide, squarish ceramic pot seen a little from above, for the jewel orchid: an angled mouth,
// soft corners, a pale glaze with flat pebble spots.
const CUBE = {
  rim: 'M38 145Q40 143 46 143H107Q112 143 115 146L122 154Q124 158 118 159H40Q35 158 35 155Z',
  soil: 'M42 147Q43 146 48 146H107Q110 146 111 149L115 153Q117 155 112 155H44Q40 155 41 152Z',
  body: 'M36 154Q80 159 122 154L120 179Q120 184 115 185Q80 189 43 185Q39 184 39 179Z',
  shade: 'M108 158H122L120 179Q120 184 115 185L104 186Q108 181 108 176Z',
  lip: 'M36 154Q80 159 122 154L121.5 159Q80 164 36.6 159Z',
  pebbles: [
    'M43 176Q42 173 46 171Q50 169 53 172Q55 176 51 178Q46 179 43 176Z M57 181Q56 179 59 178Q63 176 65 178Q67 181 64 183Q59 184 57 181Z M72 173Q71 170 75 168Q80 167 82 171Q81 175 77 176Q74 176 72 173Z M94 180Q93 177 97 176Q102 175 104 179Q103 182 99 183Q95 184 94 180Z',
    'M51 165Q53 162 56 164Q59 167 56 169Q52 169 51 165Z M66 166Q66 164 69 164Q72 164 72 166Q71 168 68 168Z M84 181Q81 178 85 176Q89 174 91 178Q93 181 89 182Q86 183 84 181Z',
    'M110 174Q108 171 112 169Q116 168 117 171Q118 174 114 176Q111 176 110 174Z M111 181Q111 179 114 179Q117 179 116 181Q114 183 111 181Z',
    'M43 174Q46 170 50 171Q52 172 51 173Q46 173 44 176Z M57 180Q60 178 63 178Q64 180 62 180L58 182Z M72 172Q75 168 79 169L80 171Q76 171 73 174Z M94 179Q97 176 101 177L102 179Q98 179 95 181Z',
    'M49 176Q52 175 53 172Q55 176 51 178Q48 180 45 177Z M78 175Q80 174 82 171Q83 174 80 175Z M99 181Q102 180 104 179Q103 183 98 183Z',
    'M43 165Q44 164 46 165Q47 166 45 167Q43 167 43 165Z M61 171Q61 169 63 169Q65 170 64 172Q62 173 61 171Z M70 181Q71 179 73 180Q75 181 72 183Q70 183 70 181Z M101 167Q103 166 105 167Q106 169 103 170Q101 170 101 167Z M115 164Q116 163 118 164Q118 165 116 166Q115 166 115 164Z',
    'M110 173Q112 169 115 170L116 171Q112 172 111 174Z',
  ],
};

const SHALLOW_CUBE_OPENING = {
  rim: 'M36 154L38 152Q40 149 46 149H107Q112 149 115 151L122 154Q80 159 36 154Z',
  soil: 'M42 153Q43 151 48 151H107Q112 151 115 153Q116 154 112 154Q79 156 45 154Q41 154 42 153Z',
  // The near rim follows the curved soil edge and extends into the front lip beneath it.
  frontRim: 'M36 154L42 153Q41 154 45 154Q79 156 112 154Q116 154 115 153L122 154L121.5 159Q80 164 36.6 159Z',
};

// A slender vase with an angled mouth.
const VASE = {
  narrow: 'translate(80 0) scale(0.87 1) translate(-80 0)',
  rim: 'M49 101C59 86 98 69 130 61C124 78 107 91 87 101C70 110 55 111 50 107Q48 105 49 101Z',
  inner: 'M52 101C64 88 98 73 125 65C118 80 101 91 85 99C69 108 54 110 52 105Q51 103 52 101Z',
  soil: 'M55 104C65 94 86 86 103 84C97 90 91 95 84 99C69 108 56 108 55 104Z',
  body: 'M49 104C54 114 77 106 93 96C107 88 122 75 130 61C113 91 103 107 102 125C101 145 112 160 111 173C110 186 98 193 82 193C64 193 48 188 47 174C46 158 55 141 56 126Q57 113 49 104Z',
  shade: 'M100 92Q121 77 130 61C113 91 103 107 102 125C101 145 112 160 111 173C110 186 98 193 82 193C94 189 99 180 99 169C99 150 94 140 94 127Q93 109 100 92Z',
  top: 'M49 104C55 111 73 106 90 97C105 89 120 76 130 61C124 78 107 93 92 100C73 111 56 115 50 107Z',
};

const pearlPotCenter = 82;
const point = (x, y) => `${x.toFixed(2)} ${y.toFixed(2)}`;
const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const ellipse = (x, y, rx, ry, color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${color}"/>`;

function turnedSquareParts(colors) {
  // The front corner sits off-centre, giving the left and right faces different widths.
  const back = [
    path('M54 132Q54 130 57 129L73 122Q76 121 79 122L105 130Q108 131 107 133L90 144Q87 146 84 145L56 135Q54 134 54 132Z', colors.rim),
    path('M59 131L74 125Q76 124 79 125L102 132L88 141Q86 142 83 141L60 134Q57 133 59 131Z', colors.inner),
    path('M61 133L76 127L101 133L88 141Q86 142 83 141Z', '#6E5444'),
  ].join('');
  const front = [
    path('M55 133L87 144V197Q85 197 82 196L59 187Q56 186 56 182Z', colors.body),
    path('M87 144L106 133L104 182Q104 186 101 188L90 196Q88 197 87 197Z', colors.shade),
    path('M54 132Q55 134 58 135L84 144Q87 145 90 143L107 132L106.8 136Q106.7 137 105 138L90 148Q87 150 84 149L57 139Q54 138 54 136Z', colors.rim),
  ].join('');
  return { back, front };
}

// Broken throwing marks follow the bow of the rim, with shorter fragments on the shaded side.
const glazeRows = [
  [98, [[60, 69], [74, 87], [92, 101], [104, 108]]],
  [103, [[64, 78], [82, 88], [94, 103]]],
  [109, [[60, 66], [72, 84], [89, 94], [99, 105]]],
  [116, [[62, 73], [77, 87], [94, 103]]],
  [122, [[61, 67], [71, 82], [88, 99], [103, 106]]],
  [129, [[58, 70], [74, 90], [96, 105], [108, 110]]],
  [134, [[57, 63], [67, 80], [84, 92], [97, 106]]],
  [141, [[56, 67], [72, 87], [93, 101], [105, 110]]],
  [147, [[58, 72], [78, 83], [89, 101], [105, 108]]],
  [154, [[61, 68], [74, 88], [93, 105]]],
  [161, [[62, 77], [82, 90], [95, 104]]],
  [168, [[63, 72], [78, 89], [95, 104]]],
  [175, [[61, 69], [74, 86], [92, 99], [104, 108]]],
  [181, [[60, 72], [77, 92], [97, 108]]],
];

function pearlPotGlaze() {
  const tones = ['#505155', '#45464A', '#56575B'];
  const shadeTones = ['#38393D', '#343539', '#3C3D41'];
  return glazeRows.flatMap(([y, segments], row) => segments.map(([left, right], index) => {
    const middle = (left + right) / 2;
    const curveY = (x) => y + 4 * (1 - ((x - pearlPotCenter) / 32) ** 2);
    const top = curveY(middle);
    const thickness = [.8, 1.05, .64][(row + index * 2) % 3];
    const mark = `M${point(left, curveY(left))} Q${point(middle, top + .65)} ${point(right, curveY(right))}
      Q${point(middle + 1, top + thickness + .65)} ${point(left, curveY(left))}Z`;
    const palette = left >= 101 ? shadeTones : tones;
    return path(mark, palette[(row * 2 + index) % palette.length]);
  })).join('');
}

function pearlPotParts(potStyle) {
  const { body, shade, rim, lip, inner } = potStyle.colors;
  const right = 'C114 97 108 104 108 115C108 124 114 131 114 140C114 150 108 157 108 166C108 173 114 178 114 185C114 190 101 193 82 193';
  const shape = `M114 86${right}C63 193 50 190 50 185C50 178 56 173 56 166C56 157 50 150 50 140C50 131 56 124 56 115C56 104 50 97 50 86A32 8 0 0 0 114 86Z`;
  const side = `M103 92.04A32 8 0 0 0 114 86${right}C94 191 102 189 102 184C101 178 98 174 98 166C98 157 104 150 104 140C104 130 98 124 98 115C98 105 102 99 103 92.04Z`;
  const glaze = potStyle.style === 'brokenGlaze' ? pearlPotGlaze() : '';
  // The body meets the opening at its widest points. The front lip starts on the exact rim arc.
  const back = ellipse(82, 86, 32, 8, rim) + ellipse(82, 85.6, 28.8, 5.3, inner);
  const front = path(shape, body) + path(side, shade) + glaze +
    path('M50 86A32 8 0 0 0 114 86C113 93 99 97 82 97C65 97 51 93 50 86Z', lip);
  const wrap = (body) => `<g transform="translate(80 193) scale(.5 .82) translate(-82 -193)">${body}</g>`;
  return { back: wrap(back), front: wrap(front) };
}

// A shop glaze on one of these pots draws its own pattern, clipped to the body.
function glaze(p, g, cl, body, shade) {
  const c = p.colors;
  return `<clipPath id="${cl}"><path d="${body}"/></clipPath><clipPath id="${cl}s"><path d="${shade}"/></clipPath>
<path d="${body}" fill="${c.body}"/><g clip-path="url(#${cl})">${potPattern(p, g, cl)}<g clip-path="url(#${cl}s)"><path d="${shade}" fill="${c.shade}"/>${potPattern(p, g, cl, true)}</g></g>`;
}

function shapedPot(p, g, cl) {
  const c = p.colors, rim = c.rim || mix(c.body, c.shade, 0.5);
  const path = (d, fill) => `<path d="${d}" fill="${fill}"/>`;

  if (g.cube) {
    const opening = p.shallowRim ? SHALLOW_CUBE_OPENING : CUBE;
    const back = path(opening.rim, rim) + path(opening.soil, c.soil || '#63544D');
    const frontRim = p.shallowRim ? path(SHALLOW_CUBE_OPENING.frontRim, rim) : '';
    let front;
    if (p.style === 'pebble') {
      front = path(CUBE.body, c.body) + path(CUBE.shade, c.shade) + path(CUBE.lip, c.lip || mix(c.body, c.shade, 0.6));
      front += CUBE.pebbles.map((d, i) => path(d, c.pebbles[i])).join('');
    } else {
      front = glaze(p, g, cl, CUBE.body, CUBE.shade) + path(CUBE.lip, c.lip || mix(c.body, c.shade, 0.6));
    }
    const fitWidth = (part) => g.widthScale === 1
      ? part
      : `<g transform="translate(${OX} 0) scale(${g.widthScale} 1) translate(${-OX} 0)">${part}</g>`;
    return { back: fitWidth(back), front: fitWidth(frontRim + front) };
  }

  // The vase is drawn a little narrower than its outline.
  const wrap = (s) => `<g transform="${VASE.narrow}">${s}</g>`;
  const back = wrap(path(VASE.rim, rim) + path(VASE.inner, c.inner || c.shade) + path(VASE.soil, c.soil || '#685D50'));
  const body = p.style === 'plain' ? path(VASE.body, c.body) + path(VASE.shade, c.shade) : glaze(p, g, cl, VASE.body, VASE.shade);
  return { back, front: wrap(body + path(VASE.top, c.top || mix(c.body, '#FFFFFF', 0.25))) };
}

function raisedLowPot({ colors, style }) {
  const ellipse = (cx, cy, rx, ry, fill) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const fluted = style === 'fluted';
  const grain = fluted
    ? path('M57.5 162Q57.8 169 54 183Q54.5 174 57.5 162Z M55 184Q55 191 53.3 194Q53.5 189 55 184Z', '#A77853') +
      path('M101.5 161Q104.8 174 104.5 182Q103 174 101.5 161Z M106 183Q108 190 107.3 194Q106 191 106 183Z', '#8E6245')
    : '';
  // Each front leg grows out of the curved brace. The rear leg meets it from behind.
  const stand = `<g transform="translate(80 0) scale(1.28 1) translate(-80 0)">` +
    path('M76 144H84V186Q84 188 82 188H78Q76 188 76 186Z', '#946647') +
    path('M55 142Q80 151 105 142L110 195Q110 197 108 197H103Q101 197 101 195L97 157Q80 163 63 157L59 195Q59 197 57 197H52Q50 197 50 195Z', '#A87751') +
    path('M55 142Q59 143.5 65 145L59 195Q59 197 57 197H52Q50 197 50 195Z', '#C3946A') +
    path('M95 145Q101 143.5 105 142L110 195Q110 197 108 197H103Q101 197 101 195Z', '#AD7D55') +
    grain + '</g>';
  const potBack = ellipse(79, 151, 48, 10, colors.inner) +
    ellipse(79, 151, 43, 7, colors.soil || '#6E5444');
  const ribs = fluted ? [
    [38, 161, 46, 178], [48, 164, 54, 181], [59, 166, 63, 183],
    [71, 167, 72, 184], [83, 167, 82, 184], [95, 166, 91, 183],
    [106, 164, 101, 182], [117, 161, 109, 179],
  ].map(([x, y, footX, footY]) => {
    const shadow = x > 100;
    return path(`M${x} ${y} Q${x} ${footY - 6} ${footX} ${footY} Q${footX + 2} ${footY + 1} ${footX + 4} ${footY} Q${x + 4} ${footY - 7} ${x + 5} ${y}Z`,
      shadow ? colors.patternShade : colors.pattern);
  }).join('') : '';
  const footBand = fluted
    ? path('M42 180 C54 186 104 186 117 180 Q115 184 109 185 C95 189 60 189 47 185 Q44 184 42 180Z', '#955A41')
    : '';
  const potFront =
    path('M31 151 C31 164 35 177 42 182 C53 190 104 190 117 182 C123 177 127 164 127 151 C119 164 39 164 31 151Z', colors.body) +
    path('M111 159 C118 157 124 154 127 151 C127 164 123 177 117 182 C112 185 103 187 96 187 C104 182 108 172 111 159Z', colors.shade) +
    ribs + footBand +
    path('M31 151 C35 157 53 161 79 161 C104 161 123 157 127 151 L126 157 C118 164 100 167 79 167 C57 167 39 164 32 157Z', colors.rim);

  return { back: `<g transform="translate(0 -39)">${potBack}</g>`,
    front: stand + `<g transform="translate(0 -39)">${potFront}</g>` };
}

function potParts(def, uid) {
  if (def.pot.shape === 'low' && def.pot.woodStand) return raisedLowPot(def.pot);
  const p = def.pot, c = p.colors, g = potGeom(p);
  const cl = `${uid}pot`;
  if (g.cube || g.vase) return shapedPot(p, g, cl);
  if (g.pearlVase) return pearlPotParts(p);
  if (p.shape === 'turnedSquare') return turnedSquareParts(c);
  const rim = c.rim || mix(c.body, c.shade, 0.5);
  // Back: the rim's far half, the inner wall, and the soil.
  if (g.tray) {
    // Seen from a little above: the top of the walls is a flat rounded-rectangle ring, lit from
    // above, with the far inner wall showing as a strip above the soil. Its near edge goes in front
    // of the plant so the trunks sit down in the soil.
    const hw = p.w / 2, L = OX - hw, R = OX + hw, cy = g.cy, top = c.top || rim;
    const rr = (x0, y0, x1, y1, rx, ry, fill) => `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(x1 - x0)}" height="${r1(y1 - y0)}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
    const back = rr(L, cy - 4, R, cy + 2.4, 2.2, 1.2, top) + rr(L + 3, cy - 2.9, R - 3, cy + 1, 1.2, 0.6, c.inner || c.shade) + rr(L + 3.3, cy - 1.7, R - 3.3, cy + 1, 1, 0.5, c.soil || '#6E5444');
    const body = potBody(p, g), gf = { ...g, top: cy + 2 };
    const shadeD = `M${r1(R - 3.2)} ${r1(cy + 1)} H${r1(R + 2)} V${r1(g.bottom + 6)} H${r1(R - 3.2)}Z`;
    let front = `<clipPath id="${cl}"><path d="${body}"/></clipPath><clipPath id="${cl}s"><path d="${shadeD}"/></clipPath>
<path d="${body}" fill="${c.body}"/><g clip-path="url(#${cl})">${potPattern(p, gf, cl)}<g clip-path="url(#${cl}s)"><path d="${shadeD}" fill="${c.shade}"/>${potPattern(p, gf, cl, true)}</g></g>`;
    front += `<path d="M${r1(L)} ${r1(cy + 1)} H${r1(R)} V${r1(cy + 2)} H${r1(L)}Z" fill="${top}"/>`;
    return { back, front };
  }
  if (g.rect) {
    const rr = (x0, y0, x1, y1, rad, fill) => `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(x1 - x0)}" height="${r1(y1 - y0)}" rx="${rad}" fill="${fill}"/>`;
    const hw = p.w / 2;
    // Seen from a little above: the opening is a thin rounded rectangle.
    const back = rr(OX - hw, g.cy - 3.4, OX + hw, g.cy + 3, 1.6, rim) + rr(OX - hw + 2.4, g.cy - 2.2, OX + hw - 2.4, g.cy + 2.6, 1.2, c.inner || c.shade) + rr(OX - hw + 3.4, g.cy - 1.4, OX + hw - 3.4, g.cy + 2.6, 1, c.soil || '#6E5444');
    const body = potBody(p, g), y0 = g.cy + LIP;
    const sx = OX + p.w * 0.26;
    const shadeD = `M${r1(sx)} ${r1(y0 - 1)} C${r1(sx + 3)} ${r1(y0 + 8)} ${r1(sx + 2)} ${r1(g.bottom - 6)} ${r1(sx - 1)} ${g.bottom + 5} H${OX + p.w} V${r1(y0 - 1)}Z`;
    // A light stylised touch: a recessed front panel with cut corners and a lip.
    const px = hw - 9, py0 = y0 + 3.2, py1 = g.bottom - 3.4, cc = 2.2;
    const panel = `M${r1(OX - px + cc)} ${r1(py0)} H${r1(OX + px - cc)} L${r1(OX + px)} ${r1(py0 + cc)} V${r1(py1 - cc)} L${r1(OX + px - cc)} ${r1(py1)} H${r1(OX - px + cc)} L${r1(OX - px)} ${r1(py1 - cc)} V${r1(py0 + cc)}Z`;
    // The plain pot shows its panel; a shop glaze shows its pattern instead. On the shaded right
    // side both repeat in deeper tones.
    const plain = p.style === 'plain';
    const deco = plain ? `<path d="${panel}" fill="${c.panel || c.shade}"/>` : potPattern(p, g, cl);
    const decoShade = plain ? `<path d="${panel}" fill="${c.panelShade || mix(c.panel || c.shade, '#1E2A26', 0.12)}"/>` : potPattern(p, g, cl, true);
    let front = `<clipPath id="${cl}"><path d="${body}"/></clipPath><clipPath id="${cl}s"><path d="${shadeD}"/></clipPath>
<path d="${body}" fill="${c.body}"/><g clip-path="url(#${cl})">${deco}<g clip-path="url(#${cl}s)"><path d="${shadeD}" fill="${c.shade}"/>${decoShade}</g></g>`;
    // Lip: a band a touch wider than the body, covering the front edge of the soil.
    front += rr(OX - hw - 1.2, g.cy + 1.4, OX + hw + 1.2, y0 + 0.6, 1.4, rim);
    return { back, front };
  }
  const back = `<ellipse cx="${OX}" cy="${g.cy}" rx="${r1(g.rx)}" ry="${POT_RY}" fill="${rim}"/>
<ellipse cx="${OX}" cy="${r1(g.cy + 0.2)}" rx="${r1(g.rx - 2.4)}" ry="${r1(POT_RY - 1.1)}" fill="${c.inner || c.shade}"/>
<ellipse cx="${OX}" cy="${r1(g.cy + 0.9)}" rx="${r1(g.rx - 3.4)}" ry="${r1(POT_RY - 1.5)}" fill="${c.soil || '#6E5444'}"/>`;
  const body = potBody(p, g);
  // One crisp shaded side on the right, like the flat reference sheets.
  const sx = OX + p.w * 0.2, st = g.tuck ? g.cy - 4 : g.top - 2;
  const shadeD = `M${r1(sx)} ${st} C${r1(sx + p.w * 0.1)} ${r1(g.top + (g.bottom - g.top) * 0.4)} ${r1(sx + p.w * 0.06)} ${r1(g.bottom - 4)} ${r1(sx - p.w * 0.02)} ${g.bottom + 2} H${OX + p.w} V${st}Z`;
  const stand = p.woodStand ? [
    path('M77 157H83L85 186Q85 188 83 188H80Q78 188 78 186Z', '#946647'),
    path('M56 158Q80 166 104 158V167Q80 174 56 167Z', '#A87751'),
    path('M55 160L64 162L59 195Q59 197 57 197H52Q50 197 50 195Z', '#C3946A'),
    path('M96 162L105 160L110 195Q110 197 108 197H103Q101 197 101 195Z', '#AD7D55'),
  ].join('') : '';
  let front = stand;
  if (g.ovalFeet) {
    for (const side of [-1, 1]) {
      const x = OX + side * p.w * 0.27, y = g.bottom - 1;
      front += `<path d="M${P([x - 8, y])}h16l-2 5q-1 1.5 -3 1.5h-6q-2 0 -3 -1.5Z" fill="${side < 0 ? rim : c.shade}"/>`;
    }
  }
  if (p.saucer) {
    // Saucer: a shallow dish, its top an ellipse like the rim.
    const sw = p.w * 0.45, sy = g.bottom - 1, sr = POT_RY * 0.9, sag = sagAt(p, g, g.bottom);
    front += `<path d="M${r1(OX - sw)} ${r1(sy)} A${r1(sw)} ${r1(sr)} 0 0 1 ${r1(OX + sw)} ${r1(sy)} Q${r1(OX + sw - 0.4)} ${r1(sy + 3.6)} ${r1(OX + sw - 4)} ${r1(sy + 4.2)} Q${OX} ${r1(sy + 4.2 + sag * 2.2)} ${r1(OX - sw + 4)} ${r1(sy + 4.2)} Q${r1(OX - sw + 0.4)} ${r1(sy + 3.6)} ${r1(OX - sw)} ${r1(sy)}Z" fill="${c.saucer || rim}"/>`;
  }
  // The shaded side repeats the pattern in deeper tones, so bands and dips continue around the pot.
  front += `<clipPath id="${cl}"><path d="${body}"/></clipPath><clipPath id="${cl}s"><path d="${shadeD}"/></clipPath><path d="${body}" fill="${c.body}"/>
<g clip-path="url(#${cl})">${potPattern(p, g, cl)}<g clip-path="url(#${cl}s)"><path d="${shadeD}" fill="${c.shade}"/>${potPattern(p, g, cl, true)}</g></g>`;
  // Front lip: the near half of the rim, thick enough to hide where stems meet the soil.
  front += `<path d="M${r1(OX - g.rx)} ${g.cy} ${halfEllipse(OX, g.cy, g.rx, POT_RY)} V${r1(g.cy + LIP)} A${r1(g.rx)} ${POT_RY} 0 0 1 ${r1(OX - g.rx)} ${r1(g.cy + LIP)}Z" fill="${rim}"/>`;
  return { back, front };
}

// Each plant gets its own pot: shape, size, style and flat colours.
const BASIC_POT_COLORS = {
  body: '#E2DBCF', shade: '#CDC4B5', rim: '#D6CDBF', inner: '#BAB0A0',
  top: '#EBE4D9', lip: '#DDD4C6', saucer: '#CFC5B6',
  panel: '#E2DBCF', panelShade: '#CDC4B5',
};

const OAT_SPECKLED_BOWL = { shape: 'bowl', w: 60, style: 'speckle', seed: 4, colors: { body: '#EEE7D8', shade: '#DED4C1', rim: '#E3DACA', pattern: '#B8A993', inner: '#CFC4AF' } };

export const POT_STYLES = {
  'venus-flytrap': { shape: 'cube', w: 86, style: 'plain', colors: BASIC_POT_COLORS },
  mimosa: { shape: 'low', w: 96, heightScale: 2 / 3, style: 'plain', colors: BASIC_POT_COLORS },
  snake: { shape: 'cylinder', w: 54, style: 'concrete', seed: 9, colors: { body: '#C9C6BF', shade: '#B4B0A8', rim: '#BDB9B1', pattern: '#A39F97', inner: '#A6A29A' } },
  pilea: { shape: 'tapered', w: 54, style: 'dip', colors: { body: '#F4F1EA', shade: '#E2DCD0', rim: '#EAE5DB', pattern: '#D39B72', inner: '#D8D1C3' } },
  ball: { shape: 'bowl', w: 60, style: 'zigzag', colors: { body: '#EADCC6', shade: '#D9C8AE', rim: '#E0D1B9', pattern: '#C98A5E', inner: '#CBB99D' } },
  column: { shape: 'cube', w: 80, shallowRim: true, style: 'plain', colors: BASIC_POT_COLORS },
  strelitzia: { shape: 'cylinder', w: 56, style: 'drip', seed: 6, colors: { body: '#3F5B5A', shade: '#344C4B', rim: '#E8E1D2', pattern: '#E8E1D2', inner: '#2E4241' } },
  eucalyptus: { shape: 'cylinder', w: 50, style: 'stripe', bands: [[0.62, 0.1], [0.78, 0.05]], colors: { body: '#F2F3F1', shade: '#E1E4E1', rim: '#E8EAE7', pattern: '#9FB7B2', inner: '#D3D8D4' } },
  aloe: { shape: 'low', w: 96, style: 'terracotta', colors: { body: '#D39B72', shade: '#C0855C', rim: '#C78D64', inner: '#A86F4C' } },
  echeveria: { shape: 'low', w: 100, style: 'dots', colors: { body: '#ECE4DF', shade: '#DDD2CB', rim: '#E3DAD4', pattern: '#CDB7AE', inner: '#D1C4BC' } },
  rose: { shape: 'tapered', w: 58, style: 'terracotta', saucer: true, colors: { body: '#CF9168', shade: '#BB7C55', rim: '#C3865D', inner: '#A46A47', saucer: '#BA7D57' } },
  oxalis: { shape: 'low', w: 60, style: 'crackle', seed: 5, colors: { body: '#A7D2BE', shade: '#93C0AB', rim: '#9CC8B3', pattern: '#B6DBC9', inner: '#86B19D' } },
  jasmine: { shape: 'tapered', w: 58, style: 'weave', colors: { body: '#D9BE93', shade: '#C9AC7F', rim: '#C7A97B', pattern: '#BB9C6E', inner: '#A98E64' } },
  triangularis: { shape: 'low', w: 78, style: 'stripe', bands: [[0.22, 0.1]], colors: { body: '#E9E6DF', shade: '#D6D2C9', rim: '#DFDBD3', pattern: '#B9B2C4', inner: '#C7C2B8' } },
  // Mai: a low ivory porcelain rectangle with a recessed panel.
  // Indian oak: a shallow oval bonsai pot in a deep moss glaze with fine crackle.
  'indian-oak': { shape: 'oval', w: 100, style: 'crackle', crackle: [22, 0.42], seed: 8, colors: { body: '#4F6758', shade: '#445A4C', rim: '#4A6153', pattern: '#62806D', inner: '#3A4C41' } },
  // Pine forest: a wide, low cast-cement slab, squared with softly rounded corners, on a recessed plinth.
  pine: { shape: 'tray', w: 128, style: 'cement', seed: 17, colors: { body: '#ADADA7', shade: '#9C9C96', rim: '#A5A59F', top: '#BCBCB6', pattern: '#9C9C96', fleck: '#B8B8B2', plinth: '#8D8D87', inner: '#85857F' } },
  // Jewel orchid: a squarish pale ceramic pot with flat pebble spots.
  jewel: { shape: 'cube', w: 86, style: 'pebble', seed: 19, colors: { body: '#F2F3EF', shade: '#DDE4E0', rim: '#D6DDDA', lip: '#E5EAE6', soil: '#63544D', pattern: '#CDDCD6', pebbles: ['#CDDCD6', '#DBE4DE', '#BDCEC8', '#E7EFEB', '#B8CCC3', '#CEDAD4', '#D6E1DB'] } },
  pitcher: { shape: 'turnedSquare', w: 54, style: 'plain', colors: BASIC_POT_COLORS },
  mai: { shape: 'rect', w: 96, style: 'plain', colors: { body: '#EFE9DC', shade: '#DED6C6', rim: '#E7E0D2', panel: '#E5DECF', panelShade: '#D4CBBA', inner: '#CFC6B4' } },
  peach: { shape: 'ovalFeet', w: 96, style: 'stripe', bands: [[0.74, 0.12]], colors: { body: '#ABC1B5', shade: '#8CA89D', rim: '#99B2A6', pattern: '#819E92', patternShade: '#708F82', inner: '#799689' } },
  christia: { shape: 'low', w: 66, style: 'speckle', seed: 21, colors: { body: '#9A7A64', shade: '#85664F', rim: '#8F705A', pattern: '#7A5D48', inner: '#6B5140' } },
  stephania: { shape: 'low', w: 96, style: 'speckle', seed: 13, colors: { body: '#E4DCCB', shade: '#D2C8B4', rim: '#D9D0BD', pattern: '#B3A68F', inner: '#C4B9A3' } },
  // Desert rose: a shallow slate-blue bonsai pot.
  adenium: { shape: 'low', w: 92, style: 'stripe', bands: [[0.2, 0.08]], colors: { body: '#4D6A8A', shade: '#405A77', rim: '#46617F', pattern: '#6C88A6', inner: '#3A516B' } },
  'sugar-candy': { shape: 'low', w: 92, style: 'plain', colors: { body: '#C38A6F', shade: '#A76E58', rim: '#B67B61', inner: '#865642' } },
  'string-of-pearls': { shape: 'pearlVase', w: 32, style: 'brokenGlaze', colors: { body: '#393B3E', shade: '#242528', rim: '#505155', lip: '#404246', inner: '#554A42' } },
  nasturtium: { shape: 'low', w: 96, woodStand: true, style: 'plain', colors: BASIC_POT_COLORS },
  lotus: { shape: 'low', w: 112, style: 'wave', colors: { body: '#E6ECF1', shade: '#D6DEE6', rim: '#DCE4EB', pattern: '#5F80A8', inner: '#C3CFDA' } },
};

// Versions in the same family share dimensions. Each version owns its complete finish.
const taperedPot = { shape: 'tapered', w: 62 };
const bowlPot = { shape: 'bowl', w: 72 };
const cylinderPot = { shape: 'cylinder', w: 66 };

export const basicPotId = (plantId) => `basic-${plantId}`;

function basicPot({ shape, w, saucer, woodStand, shallowRim, heightScale }) {
  return { shape, w, saucer, woodStand, shallowRim, heightScale, style: 'plain', colors: BASIC_POT_COLORS };
}

const SIMPLE_POT_PRICE = 35;
const STANDARD_POT_PRICE = 40;
const DETAILED_POT_PRICE = 50;

// The finish is listed separately from the neutral starter made from the same pot dimensions.
const PLANT_POT_EDITIONS = [
  ['mimosa', 'Oat speckled bowl', STANDARD_POT_PRICE, OAT_SPECKLED_BOWL],
  ['snake', 'Concrete cylinder', STANDARD_POT_PRICE],
  ['pilea', 'Clay dip planter', STANDARD_POT_PRICE],
  ['jasmine', 'Woven planter', STANDARD_POT_PRICE],
  ['ball', 'Zigzag bowl', STANDARD_POT_PRICE],
  ['column', 'Terracotta planter with saucer', SIMPLE_POT_PRICE, {
    shape: 'tapered', w: 56, style: 'terracotta', saucer: true,
    colors: { body: '#D39B72', shade: '#C0855C', rim: '#C78D64', inner: '#A86F4C', saucer: '#BF8560' },
  }],
  ['strelitzia', 'Teal drip cylinder', DETAILED_POT_PRICE],
  ['eucalyptus', 'Green striped cylinder', STANDARD_POT_PRICE],
  ['aloe', 'Low terracotta pot', SIMPLE_POT_PRICE],
  ['echeveria', 'Blush dotted dish', STANDARD_POT_PRICE],
  ['oxalis', 'Pale green crackle dish', DETAILED_POT_PRICE],
  ['triangularis', 'Pale purple striped dish', STANDARD_POT_PRICE],
  ['indian-oak', 'Deep green crackle oval', DETAILED_POT_PRICE],
  ['pine', 'Cast cement tray', DETAILED_POT_PRICE],
  ['jewel', 'Pebble ceramic cube', DETAILED_POT_PRICE],
  ['mai', 'Rectangular ivory porcelain pot', DETAILED_POT_PRICE],
  ['peach', 'Celadon oval with feet', DETAILED_POT_PRICE],
  ['christia', 'Umber speckled dish', STANDARD_POT_PRICE],
  ['stephania', 'Sand speckled dish', STANDARD_POT_PRICE],
  ['adenium', 'Slate blue shallow dish', STANDARD_POT_PRICE],
  ['sugar-candy', 'Apricot ceramic dish', SIMPLE_POT_PRICE],
  ['string-of-pearls', 'Black ceramic double-waist vase', DETAILED_POT_PRICE],
  ['lotus', 'Indigo wave dish', DETAILED_POT_PRICE],
];

export const POT_CATALOG = [
  ...PLANT_POT_EDITIONS.map(([plantId, name, price, pot = POT_STYLES[plantId]]) => ({
    id: `studio-${plantId}`, name, price, pot,
  })),
  {
    id: 'wood-stand-cylinder', name: 'Cream cylinder on wooden stand', price: STANDARD_POT_PRICE,
    pot: { ...cylinderPot, w: 60, woodStand: true, style: 'plain', colors: BASIC_POT_COLORS },
  },
  {
    id: 'wood-stand-terracotta', name: 'Fluted terracotta on wooden stand', price: DETAILED_POT_PRICE,
    pot: {
      ...POT_STYLES.nasturtium, style: 'fluted',
      colors: { body: '#C98E70', shade: '#AC7157', rim: '#A86C50', inner: '#93664D', soil: '#655347', pattern: '#B57759', patternShade: '#9A6049' },
    },
  },
  {
    id: 'porcelain', name: 'Blue porcelain bowl', price: DETAILED_POT_PRICE,
    pot: {
      ...bowlPot, style: 'wave',
      colors: { body: '#F1EEE7', shade: '#DFDACF', rim: '#E7E2D8', pattern: '#4F73A3', inner: '#CFC8BA' },
    },
  },
  {
    id: 'celadon', name: 'Celadon bowl', price: DETAILED_POT_PRICE,
    pot: {
      ...bowlPot, style: 'crackle', seed: 7,
      colors: { body: '#B7D5C4', shade: '#A2C3B1', rim: '#ACCCBA', pattern: '#CDE4D7', inner: '#91B3A0' },
    },
  },
  {
    id: 'sand', name: 'Sand striped planter', price: STANDARD_POT_PRICE,
    pot: {
      ...taperedPot, style: 'stripe', bands: [[0.28, 0.12], [0.52, 0.12]],
      colors: { body: '#EADDC6', shade: '#D9CAAF', rim: '#E0D2B9', pattern: '#BE9468', inner: '#C9B89B' },
    },
  },
  {
    id: 'sunset', name: 'Sunset dipped planter', price: STANDARD_POT_PRICE,
    pot: {
      ...taperedPot, style: 'dip',
      colors: { body: '#F4EFE6', shade: '#E3DBCD', rim: '#EBE4D8', pattern: '#E08D68', inner: '#D7CEBF' },
    },
  },
  {
    id: 'blush', name: 'Blush ceramic cylinder', price: STANDARD_POT_PRICE,
    pot: {
      ...cylinderPot, style: 'dots',
      colors: { body: '#F1DCD5', shade: '#E2C8BF', rim: '#E8D1C9', pattern: '#D2A093', inner: '#D3B7AD' },
    },
  },
  {
    id: 'charcoal', name: 'Charcoal stoneware cylinder', price: STANDARD_POT_PRICE,
    pot: {
      ...cylinderPot, style: 'speckle', seed: 11,
      colors: { body: '#4C514E', shade: '#3E4240', rim: '#454A47', pattern: '#7A807C', inner: '#353937' },
    },
  },
  {
    id: 'rimmed', name: 'Terracotta rim pot', price: DETAILED_POT_PRICE,
    pot: {
      shape: 'tuck', w: 92, style: 'plain',
      colors: { body: '#F0ECE4', shade: '#DFD9CE', rim: '#C27552', inner: '#A35E40' },
    },
  },
];

const LEGACY_STARTER_POTS = [
  {
    id: 'starter-clay', name: 'Clay planter',
    pot: {
      ...taperedPot, style: 'terracotta',
      colors: { body: '#D39B72', shade: '#C0855C', rim: '#C78D64', inner: '#A86F4C' },
    },
  },
  {
    id: 'starter-cream', name: 'Cream ceramic bowl',
    pot: {
      ...bowlPot, style: 'plain',
      colors: { body: '#EEE7D8', shade: '#DED4C1', rim: '#E3DACA', inner: '#CFC4AF' },
    },
  },
  {
    id: 'starter-stone', name: 'Stone cylinder',
    pot: {
      ...cylinderPot, style: 'concrete', seed: 9,
      colors: { body: '#C9C6BF', shade: '#B4B0A8', rim: '#BDB9B1', pattern: '#A39F97', inner: '#A6A29A' },
    },
  },
];

const potsById = new Map([
  ...POT_CATALOG.map(({ id, pot }) => [id, pot]),
  ...LEGACY_STARTER_POTS.map(({ id, pot }) => [id, pot]),
  ...Object.entries(POT_STYLES).map(([id, pot]) => [`starter-plant-${id}`, pot]),
  ...Object.entries(POT_STYLES).map(([id, pot]) => [basicPotId(id), basicPot(pot)]),
]);

export const POT_ALIASES = new Map([
  ['basic-sundew', 'basic-venus-flytrap'],
  ['studio-rose', 'studio-column'],
  ['studio-pitcher', 'basic-pitcher'],
  // Indian oak was saved under its Vietnamese name until Nov 23.
  ['locvung', 'indian-oak'],
  ['basic-locvung', 'basic-indian-oak'],
]);

export const canonicalPotId = (potId) => POT_ALIASES.get(potId) ?? potId;

export function potVariantFor(potId) {
  return potsById.get(canonicalPotId(potId));
}

export function potFor(plantId, potId) {
  const fallback = plantId === 'sugar-candy' || plantId === 'string-of-pearls'
    ? potVariantFor(basicPotId(plantId))
    : POT_STYLES[plantId];
  return potVariantFor(potId) ?? fallback;
}

export const POT_PREVIEW_BOX = { top: 55, width: 160, height: 145 };

/** Catalog art uses the same pot parts as the full plant and the live layers. */
export function potPreviewSvg(potId, uid, plantId) {
  const pot = potVariantFor(potId) ?? POT_STYLES[plantId];
  if (!pot) return '';
  const { back, front } = potParts({ pot }, uid);
  const { top, width, height } = POT_PREVIEW_BOX;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} ${width} ${height}">${back}${front}</svg>`;
}

function plantPlacement(plantId, pot) {
  const g = potGeom(pot);
  const initialPot = POT_STYLES[plantId];
  const initialGeometry = potGeom(initialPot);
  const rootY = plantId === 'pitcher' ? PITCHER_ROOT_Y : initialGeometry.baseY ?? 150;
  const sink = SINK[plantId] || 0;
  const setback = plantId === 'column' && g.cube ? 5 : 0;
  const baseY = (g.baseY ?? 150) + potSink(pot) + sink - setback;

  // Tall pots leave less room over the rim, trailing plants need space below it,
  // and the pine forest needs enough room for its trunks across the mouth.
  const hasRaisedOpening = g.vase || g.pearlVase || pot.woodStand || pot.shape === 'turnedSquare';
  const aboveSoil = hasRaisedOpening ? baseY / rootY : 1;
  const trailing = plantId === 'pitcher' || plantId === 'string-of-pearls' || plantId === 'nasturtium';
  // The square planter uses the same vine scale as the wooden stand in the approved drawing.
  const trailingSpaceY = plantId === 'pitcher' && pot.shape === 'turnedSquare' ? baseY - 8 : baseY;
  const belowSoil = trailing ? (200 - trailingSpaceY) / (200 - rootY) : 1;
  const acrossSoil = plantId === 'pine' ? g.rx / initialGeometry.rx : 1;
  const scale = Math.min(1, aboveSoil, belowSoil, acrossSoil);
  const offsetY = baseY - rootY * scale;
  const transform = scale === 1
    ? offsetY && `translate(0 ${offsetY})`
    : `translate(${OX} ${baseY}) scale(${scale}) translate(${-OX} ${-rootY})`;
  const place = (body) => (transform && body ? `<g transform="${transform}">${body}</g>` : body);

  return { g, baseY, scale, offsetY, place };
}

/** A point in the 160x200 frame (where a finger touched) -> the plant's own drawing coordinates. */
export function framePointToPlant(plantId, potId, x, y) {
  const { baseY, scale, offsetY } = plantPlacement(plantId, potFor(plantId, potId));
  if (scale === 1) return { x, y: y - offsetY };
  const rootY = (baseY - offsetY) / scale;
  return { x: OX + (x - OX) / scale, y: rootY + (y - baseY) / scale };
}

/** Bounds for widget crops, whose sampled plant bounds include the original pot. */
export function boundsWithPot(plantId, potId, originalBounds) {
  const pot = potFor(plantId, potId);
  const starter = POT_STYLES[plantId];
  if (pot === starter || pot === potFor(plantId) || canonicalPotId(potId) === basicPotId(plantId) ||
      (pot.shape === 'pearlVase' && starter.shape === pot.shape)) return originalBounds;

  const { g, scale, offsetY } = plantPlacement(plantId, pot);
  const starterPlacement = plantId === 'pitcher' || plantId === 'column' || plantId === 'mimosa'
    ? plantPlacement(plantId, starter)
    : { scale: 1, offsetY: 0 };
  const relativeScale = scale / starterPlacement.scale;
  const relativeOffsetY = offsetY - starterPlacement.offsetY * relativeScale;
  const halfWidth = g.vase ? 45 : pot.w / 2 + 4;
  const left = Math.min(OX - halfWidth, OX + (originalBounds.x - OX) * relativeScale);
  const right = Math.max(OX + halfWidth, OX + (originalBounds.x + originalBounds.w - OX) * relativeScale);
  const potTop = g.vase ? 61 : g.cy - 8;
  const top = Math.min(potTop, originalBounds.y * relativeScale + relativeOffsetY);
  const potBottom = pot.woodStand ? 197 : g.bottom + 6;
  const bottom = Math.min(200, Math.max(potBottom, (originalBounds.y + originalBounds.h) * relativeScale + relativeOffsetY));
  return { x: left, y: top, w: right - left, h: bottom - top };
}

/** A plant body may end with this mark: what follows it is drawn over the pot's front (a leaf on the rim). */
export const OVER_POT = '<!--over-->';

/** Puts a rendered plant body in its pot and wraps both in the 160x200 SVG frame. */
export function plantInPot(def, body, uid, potId) {
  const pot = potFor(def.id, potId);
  const { back, front } = potParts({ pot }, uid);
  const { place } = plantPlacement(def.id, pot);
  const [under, over = ''] = body.split(OVER_POT);
  const plant = place(under);
  const rim = (def.id === 'pine' ? place(PINE_MOSS) : '') + front;
  const inner = (def.potBehind ? back + rim + plant : back + plant + rim) + place(over);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200">${inner}</svg>`;
}

/**
 * The same picture as plantInPot, split into layers so the plant can move on its own (wind,
 * watering) while the pot stays still. Each layer is a full 160x200 SVG; stack them in `order`.
 */
export function plantLayers(def, body, uid, potId) {
  const pot = potFor(def.id, potId);
  const { back, front } = potParts({ pot }, uid);
  const { g, baseY, place } = plantPlacement(def.id, pot);
  const [under, over = ''] = body.split(OVER_POT);
  const plant = place(under);
  const rim = (def.id === 'pine' ? place(PINE_MOSS) : '') + front;
  const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200">${inner}</svg>`;
  return {
    back: svg(back),
    plant: svg(plant),
    // The moss stays on the soil and leaves resting on the rim cover the lip.
    front: svg(rim + place(over)),
    order: def.potBehind ? ['back', 'front', 'plant'] : ['back', 'plant', 'front'],
    // Where the plant meets the soil (the pivot for sway and bounce) and the soil's ellipse.
    base: { x: OX, y: baseY },
    soil: g.soil ?? { cx: OX, cy: g.cy + 0.9, rx: g.rx - 3.4, ry: POT_RY - 1.5 },
  };
}
