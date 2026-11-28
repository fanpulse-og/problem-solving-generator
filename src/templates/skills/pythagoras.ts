import { ensure, roundFloatDp } from '../../engine/format';
import { defineSkill, m1a1 } from '../../engine/skill';

/** Pythagoras' theorem: the hypotenuse, then a shorter side; exact, then rounded. */
interface D {
  i: number;
  p: number; // items 0, 2: the two shorter sides; items 1, 3: hypotenuse p and a side q
  q: number;
}

const TRIPLES = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [6, 8, 10],
  [9, 12, 15],
  [20, 21, 29],
];
const hyp = (d: D) => d.i % 2 === 0;
const value = (d: D) => (hyp(d) ? Math.sqrt(d.p ** 2 + d.q ** 2) : Math.sqrt(d.p ** 2 - d.q ** 2));
const shown = (d: D) => (d.i < 2 ? `${Math.round(value(d))}` : roundFloatDp(value(d), 1));

export default defineSkill<D>({
  id: 'skill-pythagoras',
  title: "Pythagoras' theorem",
  strand: 'Geometry & Measures',
  subtopic: 'Trigonometry',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'calc',
  instruction: '',

  item({ rng }, i) {
    if (i < 2) {
      const [a, b, c] = rng.pick(TRIPLES);
      return i === 0 ? { i, p: a, q: b } : { i, p: c, q: rng.pick([a, b]) };
    }
    const d: D = i === 2 ? { i, p: rng.int(3, 15), q: rng.int(3, 15) } : { i, p: rng.int(10, 25), q: rng.int(3, 9) };
    ensure(!Number.isInteger(value(d)) && d.p !== d.q, 'not a whole number');
    ensure(!roundFloatDp(value(d), 1).endsWith('.0'), 'no answers like 9.0');
    return d;
  },
  prompt: (d) =>
    hyp(d)
      ? `The two shorter sides of a right-angled triangle are ${d.p} cm and ${d.q} cm. Work out the length of the hypotenuse.${d.i >= 2 ? ' Give your answer correct to 1 decimal place.' : ''}`
      : `The hypotenuse of a right-angled triangle is ${d.p} cm and another side is ${d.q} cm. Work out the length of the third side.${d.i >= 2 ? ' Give your answer correct to 1 decimal place.' : ''}`,
  answer: (d) => `${shown(d)} cm`,
  steps: (d) =>
    m1a1(
      hyp(d) ? `${d.p}² + ${d.q}² = ${d.p ** 2 + d.q ** 2}` : `${d.p}² − ${d.q}² = ${d.p ** 2 - d.q ** 2}`,
      hyp(d) ? 'Hypotenuse: square, ADD, square root.' : 'Shorter side: square, SUBTRACT, square root.',
      `√${hyp(d) ? d.p ** 2 + d.q ** 2 : d.p ** 2 - d.q ** 2} = ${shown(d)} cm`,
      'Check: the hypotenuse is always the longest side.',
    ),
  check(d, ans) {
    // The three sides must satisfy a² + b² = c² (to the rounding asked for).
    const x = Number(ans.split(' ')[0]);
    const [a, b, c] = hyp(d) ? [d.p, d.q, x] : [x, d.q, d.p];
    const tol = d.i < 2 ? 1e-9 : 0.05 * 2 * Math.max(a, c) + 1e-6;
    return Math.abs(a * a + b * b - c * c) <= tol ? [] : ['sides do not fit Pythagoras'];
  },
  key: (d) => `${d.i}|${d.p}|${d.q}`,
});
