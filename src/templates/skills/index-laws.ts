import { evaluate, sameExpression } from '../../engine/evaluate';
import { ensure } from '../../engine/format';
import { b1, defineSkill } from '../../engine/skill';

/** Laws of indices: multiply, divide, power of a power, then with algebra. */
interface D {
  i: number;
  k: number; // base (items 0–2) or the first coefficient (item 3)
  a: number;
  b: number;
  m: number; // item 3: second coefficient
}

const pow = (base: string | number, e: number) => (e === 1 ? `${base}` : `${base}^{${e}}`);
const prompt = (d: D) =>
  d.i === 0 ? `${pow(d.k, d.a)} \\times ${pow(d.k, d.b)}` : d.i === 1 ? `${pow(d.k, d.a)} \\div ${pow(d.k, d.b)}` : d.i === 2 ? `(${pow(d.k, d.a)})^{${d.b}}` : `${d.k}${pow('x', d.a)} \\times ${d.m}${pow('x', d.b)}`;
const answer = (d: D) => (d.i === 0 ? pow(d.k, d.a + d.b) : d.i === 1 ? pow(d.k, d.a - d.b) : d.i === 2 ? pow(d.k, d.a * d.b) : `${d.k * d.m}${pow('x', d.a + d.b)}`);
const NOTES = ['Multiplying: add the powers.', 'Dividing: subtract the powers.', 'A power of a power: multiply the powers.', 'Multiply the numbers; add the powers of x.'];

export default defineSkill<D>({
  id: 'skill-index-laws',
  title: 'Laws of indices',
  strand: 'Number',
  subtopic: 'Indices & surds',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Simplify. Give each answer in index form.',

  item({ rng }, i) {
    const d: D = { i, k: i === 3 ? rng.int(2, 9) : rng.pick([2, 3, 5, 7, 10]), a: rng.int(2, 9), b: rng.int(2, i === 2 ? 4 : 8), m: rng.int(2, 9) };
    if (i === 1) ensure(d.a > d.b + 1, 'a positive power left');
    if (i === 3) ensure(d.k !== d.m, 'different coefficients');
    ensure(d.a !== d.b, 'different powers');
    return d;
  },
  prompt: (d) => `$${prompt(d)}$`,
  answer: (d) => `$${answer(d)}$`,
  steps: (d) => b1(`$${answer(d)}$`, NOTES[d.i]),
  check(d, ans) {
    if (d.i === 3) return sameExpression(prompt(d), ans) ? [] : ['not equal'];
    // Compare the sizes using logarithms, so large powers stay exact enough.
    const want = Math.log(evaluate(prompt(d)));
    const got = Math.log(evaluate(ans));
    const p = Math.abs(want - got) < 1e-9 ? [] : ['wrong power'];
    if (!/\^\{\d+\}|^\$\d+\$$/.test(ans)) p.push('not in index form');
    return p;
  },
  key: (d) => `${d.i}|${d.k}|${d.a}|${d.b}|${d.m}`,
});
