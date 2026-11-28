import { sameExpression } from '../../engine/evaluate';
import { ensure, linTex, polyTex } from '../../engine/format';
import { gcdInt } from '../../engine/rational';
import { b1, defineSkill, m1a1, signed } from '../../engine/skill';

/**
 * Factorising: a common number, a common x, then quadratics. KS3 stays with
 * common factors (the KS3 programme of study); Higher ends with ax² + bx + c.
 */
interface D {
  i: number;
  kind: 'num' | 'x' | 'numx' | 'quad' | 'dots' | 'axquad';
  k: number; // common factor (number part)
  r: number; // quadratics: (px + r)(x + s)
  s: number;
  p: number; // the bracket px + q for common factors; leading factor for axquad
  q: number;
}

/** A negative number in brackets for working: (−8). */
const inBr = (n: number) => (n < 0 ? `(${signed(n)})` : `${n}`);

/** The factorised answer. */
function factorised(d: D): string {
  if (d.kind === 'num') return `${d.k}(${linTex(d.p, d.q)})`;
  if (d.kind === 'x') return `x(${linTex(1, d.q)})`;
  if (d.kind === 'numx') return `${d.k}x(${linTex(d.p, d.q)})`;
  if (d.kind === 'dots') return `(x + ${d.r})(x - ${d.r})`;
  return `(${linTex(d.p, d.r)})(${linTex(1, d.s)})`;
}
/** The expression shown in the question (expanded). */
function expanded(d: D): string {
  if (d.kind === 'num') return linTex(d.k * d.p, d.k * d.q);
  if (d.kind === 'x') return polyTex([1, d.q, 0]);
  if (d.kind === 'numx') return polyTex([d.k * d.p, d.k * d.q, 0]);
  if (d.kind === 'dots') return `x^2 - ${d.r * d.r}`;
  return polyTex([d.p, d.p * d.s + d.r, d.r * d.s]);
}

export default defineSkill<D>({
  id: 'skill-factorise',
  title: 'Factorising',
  strand: 'Algebra',
  subtopic: 'Expanding & factorising',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Factorise fully',

  item({ rng, tier }, i) {
    const kinds: D['kind'][] = tier === 'KS3' ? ['num', 'x', 'numx', 'numx'] : tier === 'H' ? ['num', 'numx', 'quad', 'axquad'] : ['num', 'x', 'quad', 'dots'];
    const kind = kinds[i];
    const nz = () => rng.pick([-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const d: D = { i, kind, k: rng.int(2, 9), r: nz(), s: nz(), p: rng.int(1, 5), q: nz() };
    if (kind === 'num' || kind === 'numx') ensure(gcdInt(d.p, Math.abs(d.q)) === 1, 'nothing more comes out of the bracket');
    if (kind === 'quad') {
      d.p = 1;
      ensure(d.r !== d.s && d.r + d.s !== 0, 'two different brackets, with an x term');
    }
    if (kind === 'dots') d.r = rng.int(2, 10);
    if (kind === 'axquad') {
      d.p = rng.pick([2, 3, 5]);
      ensure(gcdInt(d.p, Math.abs(d.r)) === 1 && d.p * d.s + d.r !== 0, 'a quadratic with no common factor');
    }
    return d;
  },
  prompt: (d) => `$${expanded(d)}$`,
  answer: (d) => `$${factorised(d)}$`,
  steps: (d) =>
    d.kind === 'quad' || d.kind === 'axquad'
      ? m1a1(
          d.kind === 'quad'
            ? `${inBr(d.r)} × ${inBr(d.s)} = ${signed(d.r * d.s)} and ${inBr(d.r)} + ${inBr(d.s)} = ${signed(d.r + d.s)}`
            : `$${polyTex([d.p, 0, 0])} ${d.p * d.s < 0 ? '-' : '+'} ${Math.abs(d.p * d.s)}x ${d.r < 0 ? '-' : '+'} ${Math.abs(d.r)}x ${d.r * d.s < 0 ? '-' : '+'} ${Math.abs(d.r * d.s)} = ${d.p}x(${linTex(1, d.s)}) ${d.r < 0 ? '-' : '+'} ${Math.abs(d.r)}(${linTex(1, d.s)})$`,
          d.kind === 'quad' ? `Two numbers that multiply to ${signed(d.r * d.s)} and add to ${signed(d.r + d.s)}.` : `Split the middle term: two numbers that multiply to ${signed(d.p * d.r * d.s)} and add to ${signed(d.p * d.s + d.r)}, then factorise in pairs.`,
          `$${factorised(d)}$`,
          'Check by expanding the brackets.',
        )
      : b1(`$${factorised(d)}$`, d.kind === 'dots' ? `Difference of two squares: x² − a² = (x + a)(x − a), with a = ${d.r}.` : 'Take out the highest common factor: number AND letter. Check nothing more comes out of the bracket.'),
  check(d, ans) {
    const p = sameExpression(expanded(d), ans) ? [] : ['not equal to the expression'];
    // Fully factorised: a bracket is present, and no number divides everything inside a bracket.
    if (!/\(/.test(ans)) p.push('no brackets');
    for (const m of ans.matchAll(/\(([^)]*)\)/g)) {
      const nums = [...m[1].matchAll(/(\d+)x|(\d+)$|[+-] (\d+)/g)].map((x) => Number(x[1] ?? x[2] ?? x[3]));
      if (nums.length >= 2 && nums.reduce((g, n) => gcdInt(g, n)) > 1) p.push('not fully factorised');
    }
    return p;
  },
  key: (d) => `${d.i}|${d.kind}|${d.k}|${d.r}|${d.s}|${d.p}|${d.q}`,
});
