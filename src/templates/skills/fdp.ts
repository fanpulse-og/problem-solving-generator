import { dec, ensure, frac } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { b1, defineSkill } from '../../engine/skill';

/** Converting between fractions, decimals and percentages. */
interface D {
  i: number;
  q: Q; // the value, as a fraction of 1
}

const PROMPTS = [
  (q: Q) => `Write ${frac(q)} as a decimal.`,
  (q: Q) => `Write ${dec(q)} as a percentage.`,
  (q: Q) => `Write ${dec(q.mul(100))}% as a fraction in its simplest form.`,
  (q: Q) => `Write ${frac(q)} as a percentage.`,
];
const answer = (d: D) => (d.i === 0 ? dec(d.q) : d.i === 2 ? frac(d.q) : `${dec(d.q.mul(100))}%`);
const NOTES = ['Divide the numerator by the denominator (or make the denominator 10, 100 or 1000).', 'Multiply by 100.', 'Write it over 100, then simplify.', 'Make the denominator 100, or divide and multiply by 100.'];

export default defineSkill<D>({
  id: 'skill-fdp',
  title: 'Fractions, decimals and percentages',
  strand: 'Number',
  subtopic: 'Fractions, decimals & percentages',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng }, i) {
    const den = rng.pick(i === 1 ? [100, 1000] : [4, 5, 8, 20, 25, 40, 50]);
    const num = rng.int(1, den - 1);
    const q = Q.of(num, den);
    ensure(gcdInt(num, den) === 1 || i === 1, 'a fraction in its simplest form');
    ensure(q.terminatesWithin(4) && !q.mul(100).isInt() === (i === 1 && den === 1000), 'tidy conversions');
    if (i === 2) ensure(q.d > 2n, 'needs simplifying');
    return { i, q };
  },
  prompt: (d) => PROMPTS[d.i](d.q),
  answer,
  steps: (d) => b1(answer(d), NOTES[d.i]),
  check(d, ans) {
    // Read the answer back in its own form and compare with the value.
    const t = ans.replace(/\$/g, '');
    const m = t.match(/\\frac\{(\d+)\}\{(\d+)\}/);
    const got = m ? Q.of(Number(m[1]), Number(m[2])) : t.endsWith('%') ? Q.of(t.slice(0, -1)).div(100) : Q.of(t);
    const p = got.eq(d.q) ? [] : ['value changed'];
    if (m && gcdInt(Number(m[1]), Number(m[2])) !== 1) p.push('not simplest form');
    if ((d.i === 1 || d.i === 3) !== t.endsWith('%')) p.push('wrong form');
    return p;
  },
  key: (d) => `${d.i}|${d.q}`,
});
