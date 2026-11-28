import { evaluate } from '../../engine/evaluate';
import { ensure, fracTex, linTex } from '../../engine/format';
import { Q } from '../../engine/rational';
import { defineSkill, m1a1 } from '../../engine/skill';

/** Solving linear equations: two steps, unknowns on both sides, brackets, fractions. */
interface D {
  i: number;
  x: Q; // the solution
  lhs: string; // KaTeX
  rhs: string;
  step1: string; // the first line of working
}

export default defineSkill<D>({
  id: 'skill-solve-linear',
  title: 'Solving linear equations',
  strand: 'Algebra',
  subtopic: 'Forming & solving equations',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Solve',

  item({ rng, tier }, i) {
    const nz = (lo: number, hi: number) => rng.pick(Array.from({ length: hi - lo + 1 }, (_, k) => lo + k).filter((n) => n !== 0));
    // Higher allows a fraction answer in the last part.
    const x = i === 3 && tier === 'H' && rng.chance(0.5) ? Q.of(nz(1, 9), rng.pick([2, 3, 4])) : Q.of(nz(i === 0 ? 1 : -6, 12));
    if (i === 0) {
      const [a, b] = [rng.int(2, 9), nz(-15, 20)];
      const c = x.mul(a).add(b);
      return { i, x, lhs: linTex(a, b), rhs: `${c}`, step1: `$${a}x = ${c.sub(b)}$` };
    }
    if (i === 1) {
      const [a, c] = [rng.int(3, 9), rng.int(1, 8)];
      ensure(a > c, 'more x on the left, so subtracting the smaller x term leaves a positive x term');
      const b = nz(-12, 12);
      const d = x.mul(a - c).add(b);
      ensure(!d.eq(0), 'a number on the right-hand side');
      return { i, x, lhs: linTex(a, b), rhs: linTex(c, Number(d)), step1: `$${linTex(a - c, b)} = ${d}$` };
    }
    if (i === 2) {
      const [k, b] = [rng.int(2, 6), nz(-7, 9)];
      const c = x.add(b).mul(k);
      return { i, x, lhs: `${k}(${linTex(1, b)})`, rhs: `${c}`, step1: `$${linTex(k, k * b)} = ${c}$` };
    }
    const [k, b] = [rng.int(2, 5), nz(-9, 9)];
    if (x.isInt()) {
      const c = x.add(b).div(k);
      ensure(c.isInt(), 'a whole-number right-hand side');
      return { i, x, lhs: `\\frac{${linTex(1, b)}}{${k}}`, rhs: `${c}`, step1: `$${linTex(1, b)} = ${c.mul(k)}$` };
    }
    // 4(x + b) = 3x + c type with a fractional answer: kx + b = c, with k not dividing.
    const c = x.mul(k).add(b);
    ensure(c.isInt(), 'whole numbers in the equation');
    return { i, x, lhs: linTex(k, b), rhs: `${c}`, step1: `$${k}x = ${c.sub(b)}$` };
  },
  prompt: (d) => `$${d.lhs} = ${d.rhs}$`,
  answer: (d) => `$x = ${fracTex(d.x)}$`,
  steps: (d) =>
    m1a1(
      d.step1,
      d.i === 0 ? 'Undo the + or − first, doing the same to both sides.' : d.i === 1 ? 'Get the x terms on one side: subtract the smaller x term from both sides.' : d.i === 2 ? 'Expand the bracket (or divide both sides by the number outside).' : 'Multiply both sides by the denominator first.',
      `$x = ${fracTex(d.x)}$`,
      d.x.isInt() ? 'Check: substitute your answer back into the equation.' : 'Leave a fraction in its simplest form (or as a decimal if it is exact).',
    ),
  check(d, ans) {
    // Substitute the answer into both sides.
    const x = evaluate(ans.replace(/\$|x\s*=/g, ''));
    return Math.abs(evaluate(d.lhs, { x }) - evaluate(d.rhs, { x })) < 1e-9 ? [] : [`x = ${x} does not satisfy the equation`];
  },
  key: (d) => `${d.lhs}=${d.rhs}`,
});
