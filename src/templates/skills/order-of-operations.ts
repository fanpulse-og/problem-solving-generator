import { evaluate } from '../../engine/evaluate';
import { ensure } from '../../engine/format';
import { b1, br, defineSkill, signed } from '../../engine/skill';

/** Order of operations (BIDMAS) with negative numbers. */
interface D {
  i: number;
  kind: number; // item 3 has two forms
  n: number[];
}

function tex(d: D): string {
  const [a, b, c, e] = d.n;
  if (d.i === 0) return `${a} + ${b} \\times ${c}`;
  if (d.i === 1) return `${a} \\times ${b} - ${c} \\times ${e}`;
  if (d.i === 2) return `${a} - ${b} \\div ${c} + ${br(e)}`;
  return d.kind === 0 ? `${br(a)}^2 - ${b} \\times ${br(c)}` : `(${a} - ${b})^2 \\div ${c} \\times ${e}`;
}
const value = (d: D) => evaluate(tex(d));

export default defineSkill<D>({
  id: 'skill-order-of-operations',
  title: 'Order of operations and negative numbers',
  strand: 'Number',
  subtopic: 'Calculating with numbers',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Work out',

  item({ rng }, i) {
    const n = (lo: number, hi: number) => rng.int(lo, hi);
    const kind = i === 3 ? rng.int(0, 1) : 0;
    let nums: number[];
    if (i === 0) nums = [n(2, 20), n(2, 9), n(2, 9)];
    else if (i === 1) nums = [n(2, 9), n(2, 9), n(2, 9), n(3, 12)];
    else if (i === 2) {
      const c = n(2, 6);
      nums = [n(20, 60), c * n(2, 9), c, -n(2, 9)];
    } else nums = kind === 0 ? [-n(2, 9), n(2, 6), -n(2, 9)] : [n(2, 9), n(10, 15), rng.pick([1, 2, 4]), n(2, 3)];
    const d: D = { i, kind, n: nums };
    const v = value(d);
    ensure(Number.isInteger(v) && Math.abs(v) <= 400, 'a whole-number answer');
    if (i === 3 && kind === 1) ensure(d.n[2] > 1, 'a real division');
    return d;
  },
  prompt: (d) => `$${tex(d)}$`,
  answer: (d) => signed(value(d)),
  steps: (d) =>
    b1(
      signed(value(d)),
      d.i < 2 ? 'Multiply and divide before you add and subtract.' : d.i === 2 ? 'Divide first, then work left to right. Adding a negative is subtracting.' : 'Brackets and powers first: a negative number squared is positive.',
    ),
  check(d, ans) {
    // BIDMAS by hand, item by item, without the expression evaluator.
    const [a, b, c, e] = d.n;
    const want = d.i === 0 ? a + b * c : d.i === 1 ? a * b - c * e : d.i === 2 ? a - b / c + e : d.kind === 0 ? a * a - b * c : (((a - b) * (a - b)) / c) * e;
    return Number(ans.replace('−', '-')) === want ? [] : [`${ans} ≠ ${want}`];
  },
  key: (d) => `${d.i}|${d.kind}|${d.n}`,
});
