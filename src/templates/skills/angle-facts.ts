import { ensure } from '../../engine/format';
import { b1, defineSkill } from '../../engine/skill';

/** Angle facts: a straight line, around a point, a triangle, a quadrilateral. */
interface D {
  i: number;
  given: number[];
}

const TOTAL = [180, 360, 180, 360];
const FACT = ['Angles on a straight line add up to 180°.', 'Angles around a point add up to 360°.', 'Angles in a triangle add up to 180°.', 'Angles in a quadrilateral add up to 360°.'];
const missing = (d: D) => TOTAL[d.i] - d.given.reduce((s, x) => s + x, 0);
const list = (xs: number[]) => xs.map((x) => `${x}°`).join(xs.length === 2 ? ' and ' : ', ').replace(/, ([^,]*)$/, ' and $1');

export default defineSkill<D>({
  id: 'skill-angle-facts',
  title: 'Angle facts',
  strand: 'Geometry & Measures',
  subtopic: 'Angles & polygons',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Work out the size of the missing angle.',

  item({ rng }, i) {
    const count = [1, 3, 2, 3][i];
    const given = Array.from({ length: count }, () => rng.int(i % 2 ? 40 : 20, i % 2 ? 140 : 110));
    const d: D = { i, given };
    ensure(missing(d) >= 15 && missing(d) <= (i === 0 ? 165 : 175), 'a sensible missing angle');
    return d;
  },
  prompt: (d) =>
    [
      `Two angles lie on a straight line. One of them is ${d.given[0]}°.`,
      `Four angles meet at a point. Three of them are ${list(d.given)}.`,
      `Two of the angles in a triangle are ${list(d.given)}.`,
      `Three of the angles in a quadrilateral are ${list(d.given)}.`,
    ][d.i],
  answer: (d) => `${missing(d)}°`,
  steps: (d) => b1(`${TOTAL[d.i]} − ${d.given.join(' − ')} = ${missing(d)}°`, FACT[d.i]),
  check(d, ans) {
    // All the angles together make the full total.
    return Number(ans.replace('°', '')) + d.given.reduce((s, x) => s + x, 0) === TOTAL[d.i] ? [] : ['angles do not add up'];
  },
  key: (d) => `${d.i}|${d.given}`,
});
