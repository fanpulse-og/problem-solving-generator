import { TIMES } from '../../engine/blocks';
import { ensure, roundFloatDp } from '../../engine/format';
import { defineSkill, m1a1 } from '../../engine/skill';

/** Circumference and area of circles, and working back to the radius. */
interface D {
  i: number;
  r: number; // radius (cm), or the diameter for item 2
}

const value = (d: D) => (d.i === 0 ? 2 * Math.PI * d.r : d.i === 1 ? Math.PI * d.r * d.r : d.i === 2 ? Math.PI * (d.r / 2) ** 2 : Math.sqrt(d.r / Math.PI));
const unit = (d: D) => (d.i === 0 || d.i === 3 ? 'cm' : 'cm²');

export default defineSkill<D>({
  id: 'skill-circles',
  title: 'Circumference and area of a circle',
  strand: 'Geometry & Measures',
  subtopic: 'Area & perimeter problems',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'calc',
  instruction: 'Give each answer correct to 1 decimal place.',

  item({ rng }, i) {
    const d: D = { i, r: i === 3 ? rng.int(20, 300) : rng.int(3, 20) };
    if (i === 2) ensure(d.r % 2 === 0, 'an even diameter');
    roundFloatDp(value(d), 1); // rejects values too close to a rounding boundary
    ensure(!roundFloatDp(value(d), 1).endsWith('.0'), 'no answers like 31.0');
    return d;
  },
  prompt: (d) =>
    d.i === 0
      ? `Work out the circumference of a circle with radius ${d.r} cm.`
      : d.i === 1
        ? `Work out the area of a circle with radius ${d.r} cm.`
        : d.i === 2
          ? `Work out the area of a circle with diameter ${d.r} cm.`
          : `A circle has an area of ${d.r} cm². Work out its radius.`,
  answer: (d) => `${roundFloatDp(value(d), 1)} ${unit(d)}`,
  steps: (d) =>
    m1a1(
      d.i === 0 ? `2 ${TIMES} π ${TIMES} ${d.r}` : d.i === 1 ? `π ${TIMES} ${d.r}²` : d.i === 2 ? `Radius = ${d.r / 2}, π ${TIMES} ${d.r / 2}²` : `r² = ${d.r} ÷ π, r = √(${d.r} ÷ π)`,
      d.i === 0 ? 'C = 2πr (or πd).' : d.i === 1 ? 'A = πr²: square the radius first.' : d.i === 2 ? 'Halve the diameter to get the radius.' : 'Work backwards from A = πr².',
      `${roundFloatDp(value(d), 1)} ${unit(d)}`,
      'Round at the end, using the π button.',
    ),
  check(d, ans) {
    // Recompute with π from 4·atan(1) rather than Math.PI; the answer must be within half a unit of 0.1.
    const pi = 4 * Math.atan(1);
    const want = d.i === 0 ? 2 * pi * d.r : d.i === 1 ? pi * d.r * d.r : d.i === 2 ? (pi * d.r * d.r) / 4 : Math.sqrt(d.r / pi);
    return Math.abs(Number(ans.split(' ')[0]) - want) <= 0.05 + 1e-6 ? [] : [`${ans} vs ${want}`];
  },
  key: (d) => `${d.i}|${d.r}`,
});
