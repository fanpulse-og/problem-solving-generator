import { TIMES } from '../../engine/blocks';
import { ensure, roundFloatDp } from '../../engine/format';
import { defineSkill, m1a1 } from '../../engine/skill';

/**
 * SOH CAH TOA in triangle ABC with the right angle at B: AC is the
 * hypotenuse, BC is opposite angle A and AB is adjacent to it.
 */
interface D {
  i: number;
  angle: number; // angle A (items 0–2)
  len: number; // the given side
  len2: number; // item 3: the second given side
}

const rad = (x: number) => (x * Math.PI) / 180;
const value = (d: D) =>
  d.i === 0 ? d.len * Math.sin(rad(d.angle)) : d.i === 1 ? d.len * Math.cos(rad(d.angle)) : d.i === 2 ? d.len * Math.tan(rad(d.angle)) : (Math.atan(d.len / d.len2) * 180) / Math.PI;
const unit = (d: D) => (d.i === 3 ? '°' : ' cm');
const RATIO = ['sin', 'cos', 'tan', 'tan'];

export default defineSkill<D>({
  id: 'skill-trig-ratios',
  title: 'Trigonometry in right-angled triangles',
  strand: 'Geometry & Measures',
  subtopic: 'Trigonometry',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'calc',
  instruction: ['In each triangle ABC, angle ABC = 90°.', 'Give each answer correct to 1 decimal place.'],

  item({ rng }, i) {
    const d: D = { i, angle: rng.int(15, 75), len: rng.int(4, 20), len2: rng.int(4, 20) };
    if (i === 3) ensure(d.len !== d.len2, 'not 45°');
    ensure(!roundFloatDp(value(d), 1).endsWith('.0'), 'no answers like 8.0');
    return d;
  },
  prompt: (d) =>
    d.i === 0
      ? `AC = ${d.len} cm and angle BAC = ${d.angle}°. Work out the length of BC.`
      : d.i === 1
        ? `AC = ${d.len} cm and angle BAC = ${d.angle}°. Work out the length of AB.`
        : d.i === 2
          ? `AB = ${d.len} cm and angle BAC = ${d.angle}°. Work out the length of BC.`
          : `BC = ${d.len} cm and AB = ${d.len2} cm. Work out the size of angle BAC.`,
  answer: (d) => `${roundFloatDp(value(d), 1)}${unit(d)}`,
  steps: (d) =>
    m1a1(
      d.i === 3 ? `tan A = ${d.len} ÷ ${d.len2}, A = tan⁻¹(${d.len} ÷ ${d.len2})` : `${d.len} ${TIMES} ${RATIO[d.i]} ${d.angle}°`,
      d.i === 0 ? 'BC is opposite the angle; AC is the hypotenuse: use sin.' : d.i === 1 ? 'AB is adjacent to the angle; AC is the hypotenuse: use cos.' : d.i === 2 ? 'BC is opposite and AB is adjacent: use tan.' : 'Opposite and adjacent: tan. Use the inverse (shift tan) to find the angle.',
      `${roundFloatDp(value(d), 1)}${unit(d)}`,
      'Make sure your calculator is in degrees.',
    ),
  check(d, ans) {
    // Rebuild the triangle from the answer and test the other ratio.
    const x = Number(ans.replace(/[^\d.]/g, ''));
    // The angle a different way: sin⁻¹(opposite ÷ hypotenuse), with the hypotenuse from Pythagoras.
    if (d.i === 3) return Math.abs(x - (Math.asin(d.len / Math.hypot(d.len, d.len2)) * 180) / Math.PI) <= 0.05 + 1e-9 ? [] : ['angle wrong'];
    // Sides: hypotenuse h, opposite o, adjacent a.
    const [o, a, h] = d.i === 0 ? [x, null, d.len] : d.i === 1 ? [null, x, d.len] : [x, d.len, null];
    const ok = d.i === 0 ? Math.abs(o! / h! - Math.sin(rad(d.angle))) * h! <= 0.051 : d.i === 1 ? Math.abs(a! / h! - Math.cos(rad(d.angle))) * h! <= 0.051 : Math.abs(o! - a! * Math.tan(rad(d.angle))) <= 0.051;
    return ok ? [] : ['length wrong'];
  },
  key: (d) => `${d.i}|${d.angle}|${d.len}|${d.len2}`,
});
