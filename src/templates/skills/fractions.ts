import { evaluate } from '../../engine/evaluate';
import { ensure } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Add, subtract, multiply and divide fractions and mixed numbers. */
interface D {
  i: number;
  x: Q; // first number
  y: Q; // second number
}

const OPS = ['+', '-', '\\times', '\\div'];
const OPWORD = ['Find a common denominator, then add the numerators.', 'Find a common denominator, then subtract.', 'Multiply the numerators and multiply the denominators.', 'Keep, change, flip: multiply by the reciprocal of the second fraction.'];

/** A fraction or mixed number in KaTeX: 2\frac{1}{3}, \frac{3}{4}, 5. */
function mixed(q: Q): string {
  if (q.isInt()) return `${q.n}`;
  const whole = q.floor();
  const rest = q.sub(Q.of(whole));
  return `${whole > 0n ? whole : ''}\\frac{${rest.n}}{${rest.d}}`;
}
/** As an improper fraction, for working: \frac{7}{3}. */
const improper = (q: Q) => (q.isInt() ? `${q.n}` : `\\frac{${q.n}}{${q.d}}`);
const result = (d: D) => (d.i === 0 ? d.x.add(d.y) : d.i === 1 ? d.x.sub(d.y) : d.i === 2 ? d.x.mul(d.y) : d.x.div(d.y));
/** For the independent check: "2\frac{1}{3}" means 2 + 1/3, not 2 × 1/3. */
const readMixed = (t: string) => evaluate(t.replace(/(\d+)\\frac\{(\d+)\}\{(\d+)\}/g, '($1+\\frac{$2}{$3})'));

export default defineSkill<D>({
  id: 'skill-fractions',
  title: 'Calculating with fractions',
  strand: 'Number',
  subtopic: 'Fractions, decimals & percentages',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Work out. Give each answer in its simplest form.',

  item({ rng, tier }, i) {
    const frac = () => {
      const d = rng.pick([2, 3, 4, 5, 6, 8, 9, 10, 12]);
      const n = rng.int(1, d - 1);
      ensure(gcdInt(n, d) === 1, 'a fraction in its simplest form');
      return Q.of(n, d);
    };
    // KS3 and the first two parts use proper fractions; later parts use mixed numbers.
    const mix = () => (tier === 'KS3' && i < 3 ? frac() : frac().add(rng.int(1, 3)));
    const x = i < 2 ? (i === 1 && tier !== 'KS3' ? mix() : frac()) : mix();
    const y = frac();
    const d: D = { i, x, y };
    const r = result(d);
    ensure(r.isPositive() && !r.isInt(), 'a positive, non-whole answer');
    ensure(x.d !== y.d || i >= 2, 'different denominators for adding and subtracting');
    ensure(r.d <= 72n, 'a denominator small enough to work by hand');
    return d;
  },
  prompt: (d) => `$${mixed(d.x)} ${OPS[d.i]} ${mixed(d.y)}$`,
  answer: (d) => `$${mixed(result(d))}$`,
  steps: (d) =>
    d.i < 2
      ? b1(`$${mixed(result(d))}$`, OPWORD[d.i])
      : m1a1(`$${improper(d.x)} ${OPS[d.i]} ${improper(d.y)}$${d.i === 3 ? ` = $${improper(d.x)} \\times ${improper(Q.of(1).div(d.y))}$` : ''}`, `${OPWORD[d.i]} Change mixed numbers to improper fractions first.`, `$${mixed(result(d))}$`, result(d).gt(1) ? 'Simplify, and change back to a mixed number.' : 'Simplify: divide the top and bottom by any common factor.'),
  check(d, ans) {
    const want = readMixed(`${mixed(d.x)} ${OPS[d.i]} ${mixed(d.y)}`);
    const got = readMixed(ans);
    const p = Math.abs(got - want) < 1e-9 ? [] : [`value ${got} ≠ ${want}`];
    // Simplest form: the fraction part has no common factor.
    const m = ans.match(/\\frac\{(\d+)\}\{(\d+)\}/);
    if (m && gcdInt(Number(m[1]), Number(m[2])) !== 1) p.push('not simplest form');
    if (m && Number(m[1]) >= Number(m[2])) p.push('improper fraction left');
    return p;
  },
  key: (d) => `${d.i}|${d.x}|${d.y}`,
});
