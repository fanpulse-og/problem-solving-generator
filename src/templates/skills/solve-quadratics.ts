import { evaluate } from '../../engine/evaluate';
import { ensure, fracTex, linTex, polyTex } from '../../engine/format';
import { Q } from '../../engine/rational';
import { defineSkill, m1a1 } from '../../engine/skill';

/**
 * Solving quadratics by factorising. Foundation: x² + bx + c = 0, x² + bx = 0
 * and x² − a² = 0. Higher's last part has ax² + bx + c = 0 (A18, bold).
 */
interface D {
  i: number;
  p: number; // (px − r)(x − s) = 0
  r: number;
  s: number;
}

const coeffs = (d: D) => [d.p, -(d.p * d.s + d.r), d.r * d.s];
const roots = (d: D) => [Q.of(d.r, d.p), Q.of(d.s)].sort((u, w) => w.cmp(u));
const factorised = (d: D) => (d.r === 0 ? `x(${linTex(1, -d.s)})` : `(${linTex(d.p, -d.r)})(${linTex(1, -d.s)})`);
const solution = (d: D) => roots(d).map((x) => `$x = ${fracTex(x)}$`).join(' or ');

export default defineSkill<D>({
  id: 'skill-solve-quadratics',
  title: 'Solving quadratic equations by factorising',
  strand: 'Algebra',
  subtopic: 'Quadratic equations',
  tiers: ['F', 'H'],
  calculator: 'non-calc',
  instruction: 'Solve',

  item({ rng, tier }, i) {
    const nz = () => rng.pick([-9, -8, -7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const d: D = { i, p: 1, r: nz(), s: nz() };
    if (i === 0) [d.r, d.s] = [Math.abs(d.r), Math.abs(d.s)];
    if (i === 1) ensure(d.r * d.s < 0, 'one positive and one negative solution');
    if (i === 2) d.r = 0;
    if (i === 3) {
      if (tier === 'H') {
        d.p = rng.pick([2, 3, 5]);
        ensure(Math.abs(d.r) % d.p !== 0, 'a fraction solution');
      } else d.s = -(d.r = rng.int(2, 10)); // difference of two squares
    }
    ensure(roots(d)[0].cmp(roots(d)[1]) !== 0, 'two different solutions');
    ensure(coeffs(d)[1] !== 0 || i === 3, 'an x term');
    return d;
  },
  prompt: (d) => `$${polyTex(coeffs(d))} = 0$`,
  answer: (d) => solution(d),
  steps: (d) => m1a1(`$${factorised(d)} = 0$`, d.r === 0 ? 'Take out the common factor x.' : d.r === -d.s ? 'Difference of two squares: x² − a² = (x − a)(x + a).' : 'Factorise: find two numbers that multiply to give the constant (and add to give the x coefficient).', solution(d), 'Set each bracket equal to 0.'),
  check(d, ans) {
    const xs = [...ans.matchAll(/x = ([^$]+)\$/g)].map((m) => evaluate(m[1]));
    const p = xs.length === 2 && xs[0] !== xs[1] ? [] : ['two different solutions needed'];
    const f = polyTex(coeffs(d));
    for (const x of xs) if (Math.abs(evaluate(f, { x })) > 1e-9) p.push(`x = ${x} is not a solution`);
    return p;
  },
  key: (d) => `${d.i}|${d.p}|${d.r}|${d.s}`,
});
