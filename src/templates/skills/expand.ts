import { sameExpression } from '../../engine/evaluate';
import { ensure, linTex, polyTex } from '../../engine/format';
import { b1, defineSkill } from '../../engine/skill';

/** Expand single brackets: k(x + a), −k(a − x), x(x + a), px(qx + ry). */
interface D {
  i: number;
  k: number;
  a: number;
  q: number;
  r: number;
}

const bracket = (d: D) =>
  d.i === 0 ? `${d.k}(${linTex(1, d.a)})` : d.i === 1 ? `-${d.k}(${d.a} - x)` : d.i === 2 ? `x(${linTex(1, d.a)})` : `${d.k === 1 ? '' : d.k}x(${linTex(d.q, 0)} ${d.r < 0 ? '-' : '+'} ${Math.abs(d.r) === 1 ? '' : Math.abs(d.r)}y)`;

function expanded(d: D): string {
  if (d.i === 0) return linTex(d.k, d.k * d.a);
  if (d.i === 1) return linTex(d.k, -d.k * d.a);
  if (d.i === 2) return polyTex([1, d.a, 0]);
  const xy = d.k * d.r;
  return `${polyTex([d.k * d.q, 0, 0])} ${xy < 0 ? '-' : '+'} ${Math.abs(xy) === 1 ? '' : Math.abs(xy)}xy`;
}

export default defineSkill<D>({
  id: 'skill-expand',
  title: 'Expanding single brackets',
  strand: 'Algebra',
  subtopic: 'Expanding & factorising',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Expand',

  item({ rng }, i) {
    const k = rng.int(2, 9);
    const a = rng.pick([-9, -8, -7, -6, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9]);
    const d: D = { i, k, a: i === 1 ? Math.abs(a) : a, q: rng.int(2, 6), r: rng.pick([-5, -4, -3, -2, 2, 3, 4, 5]) };
    if (i === 3) ensure(d.k !== d.q, 'different numbers');
    return d;
  },
  prompt: (d) => `$${bracket(d)}$`,
  answer: (d) => `$${expanded(d)}$`,
  steps: (d) => b1(`$${expanded(d)}$`, d.i === 1 ? `Multiply BOTH terms by −${d.k}: a negative times a negative is positive.` : d.i === 2 ? 'x × x = x²' : d.i === 3 ? 'Multiply the numbers, then the letters: x × x = x², x × y = xy.' : 'Multiply each term inside the bracket by the number outside.'),
  check: (d, ans) => (sameExpression(bracket(d), ans) ? [] : ['not equal to the bracket']),
  key: (d) => `${d.i}|${d.k}|${d.a}|${d.q}|${d.r}`,
});
