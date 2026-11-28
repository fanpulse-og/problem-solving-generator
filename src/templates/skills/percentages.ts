import { TIMES, DIV } from '../../engine/blocks';
import { dec, ensure, money } from '../../engine/format';
import { Q } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Percentage of an amount, increase, decrease, and one amount as a percentage of another. */
interface D {
  i: number;
  p: number; // percentage
  a: number; // amount in pence (items 0–2), or the first amount (item 3)
  b: number; // item 3: the second amount
}

const multiplier = (d: D) => Q.of(100 + (d.i === 1 ? d.p : -d.p), 100);
const value = (d: D): Q => (d.i === 0 ? Q.of(d.a * d.p, 100) : d.i === 3 ? Q.of(d.a * 100, d.b) : multiplier(d).mul(d.a));

export default defineSkill<D>({
  id: 'skill-percentages',
  title: 'Percentages of amounts and percentage change',
  strand: 'Ratio & Proportion',
  subtopic: 'Percentages',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'either',
  instruction: '',

  item({ rng, calc, tier }, i) {
    const hard = calc === 'calc' && tier !== 'KS3';
    if (i === 3) {
      const b = rng.pick([20, 25, 40, 50, 80, 120, 160, 200, 250, 400]);
      const a = rng.int(1, b - 1);
      const d: D = { i, p: 0, a, b };
      ensure(value(d).terminatesWithin(hard ? 1 : 0), 'a tidy percentage');
      return d;
    }
    const p = hard ? rng.int(2, 95) : rng.pick([5, 10, 15, 20, 25, 30, 35, 40, 60, 75]);
    const a = (hard ? rng.int(20, 900) : rng.step(20, 480, 20)) * 100;
    const d: D = { i, p, a, b: 0 };
    ensure(value(d).isInt(), 'whole pence');
    if (!hard) ensure(value(d).div(10).isInt(), 'a whole number of 10p: friendly without a calculator');
    return d;
  },
  prompt: (d) =>
    d.i === 0
      ? `Work out ${d.p}% of ${money(d.a)}`
      : d.i === 1
        ? `Increase ${money(d.a)} by ${d.p}%`
        : d.i === 2
          ? `Decrease ${money(d.a)} by ${d.p}%`
          : `Write ${d.a} as a percentage of ${d.b}`,
  answer: (d) => (d.i === 3 ? `${dec(value(d))}%` : money(value(d).toNumber())),
  steps: (d) =>
    d.i === 0
      ? b1(money(value(d).toNumber()), `${d.p}% = ${d.p} ÷ 100: find 1% or 10% first, or multiply by ${dec(Q.of(d.p, 100))}.`)
      : d.i === 3
        ? m1a1(`${d.a} ${DIV} ${d.b} ${TIMES} 100`, 'Divide the part by the whole, then multiply by 100.', `${dec(value(d))}%`, 'A percentage of the whole.')
        : m1a1(`${money(d.a)} ${TIMES} ${dec(multiplier(d))}`, `${d.i === 1 ? 'Increase' : 'Decrease'} by ${d.p}%: multiply by ${dec(multiplier(d))} (${100 + (d.i === 1 ? d.p : -d.p)}%). Or find ${d.p}% and ${d.i === 1 ? 'add it on' : 'take it away'}.`, money(value(d).toNumber()), 'Give money to 2 decimal places.'),
  check(d, ans) {
    // Recompute by finding the percentage separately, then adding or subtracting.
    const n = Number(ans.replace(/[£% \s,]/g, ''));
    const part = (d.a * d.p) / 100;
    const want = d.i === 0 ? part / 100 : d.i === 1 ? (d.a + part) / 100 : d.i === 2 ? (d.a - part) / 100 : (100 * d.a) / d.b;
    return Math.abs(n - want) < 1e-9 ? [] : [`${n} ≠ ${want}`];
  },
  key: (d) => `${d.i}|${d.p}|${d.a}|${d.b}`,
});
