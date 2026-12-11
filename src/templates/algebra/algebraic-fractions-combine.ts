import { defineTemplate } from '../../engine/types';
import { single, step, text } from '../../engine/blocks';
import { ensure, linTex, polyCoeffs, polyTex } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Adding and subtracting algebraic fractions. Written for this site.
 *
 * - Practice: a/(x + p) + b/(x + q) as a single fraction.
 * - Apply: a/(x + p) − b/((x + p)(x + q)), which then cancels to simplest form.
 * - Extend: backwards — given a/(x + p) + b/(x + q) = (Ax + B)/((x + p)(x + q)),
 *   find a and b.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  a: number;
  b: number;
  p: number;
  q: number;
  sub: boolean; // foundational: subtract instead of add
}

const den = (p: number) => `(${linTex(1, p)})`;
const both = (v: V) => `${den(v.p)}${den(v.q)}`;
/** Numerator of a/(x + p) ± b/(x + q) over (x + p)(x + q). */
const num = (v: V, sign = 1): [number, number] => [v.a + sign * v.b, v.a * v.q + sign * v.b * v.p];
/** "3a - 2b" */
const lin2 = (x: number, y: number) => `${polyTex([x, 0], 'a')} ${y < 0 ? '-' : '+'} ${Math.abs(y) === 1 ? '' : Math.abs(y)}b`;
const term = (k: number, p: number) => `\\frac{${k}}{${linTex(1, p)}}`;

export default defineTemplate<V>({
  id: 'alg-fractions-combine',
  title: 'Adding and subtracting algebraic fractions',
  strand: 'Algebra',
  subtopic: 'Algebraic fractions',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'non-calc',

  generate({ rng, level }) {
    const [p, q] = rng.sample([-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7], 2);
    if (level === 'foundational') {
      const a = rng.int(2, 7);
      const b = rng.int(2, 7);
      const sub = rng.chance(0.4);
      const v: V = { level, a, b, p, q, sub };
      const [A, B] = num(v, sub ? -1 : 1);
      ensure(A !== 0 && B !== 0, 'two terms on top');
      return v;
    }
    if (level === 'core') {
      // a(x + q) − b = a(x + p) when b = a(q − p): the answer cancels to a/(x + q).
      const a = rng.int(2, 6);
      ensure(q > p && q - p <= 6, 'b is positive and not too big');
      return { level, a, b: a * (q - p), p, q, sub: true };
    }
    const a = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
    const b = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
    const v: V = { level, a, b, p, q, sub: false };
    const [A, B] = num(v);
    ensure(A !== 0 && B !== 0 && a !== b, 'a clear numerator');
    return v;
  },

  validate(v) {
    return v.p !== v.q ? [] : ['p = q'];
  },

  render(v) {
    if (v.level === 'foundational')
      return { stem: [], parts: [single(3, text(`Write $${term(v.a, v.p)} ${v.sub ? '-' : '+'} ${term(v.b, v.q)}$ as a single fraction in its simplest form.`))] };
    if (v.level === 'core')
      return { stem: [], parts: [single(3, text(`Write $${term(v.a, v.p)} - \\frac{${v.b}}{${both(v)}}$ as a single fraction in its simplest form.`))] };
    const [A, B] = num(v);
    return {
      stem: [text(`$\\frac{a}{${linTex(1, v.p)}} + \\frac{b}{${linTex(1, v.q)}} = \\frac{${polyTex([A, B])}}{${both(v)}}$ for all values of $x$`)],
      parts: [single(4, text('Find the value of $a$ and the value of $b$'))],
    };
  },

  answer(v) {
    if (v.level === 'foundational') return [{ text: `$\\frac{${polyTex(num(v, v.sub ? -1 : 1))}}{${both(v)}}$` }];
    if (v.level === 'core') return [{ text: `$\\frac{${v.a}}{${linTex(1, v.q)}}$` }];
    return [{ text: `$a = ${v.a}$, $b = ${v.b}$` }];
  },

  markScheme(v) {
    const s = v.sub ? -1 : 1;
    if (v.level === 'foundational') {
      const sign = v.sub ? '-' : '+';
      return [
        [
          step('M1', `$\\frac{${v.a}${den(v.q)} ${sign} ${v.b}${den(v.p)}}{${both(v)}}$`, 'Common denominator (x + …)(x + …): multiply each numerator by the other denominator.'),
          step('M1', `$${polyTex([v.a, v.a * v.q])} ${sign} ${v.sub ? `(${polyTex([v.b, v.b * v.p])})` : polyTex([v.b, v.b * v.p])}$`, v.sub ? 'Expand, keeping the second numerator in a bracket: the minus sign applies to all of it.' : 'Expand both numerators.'),
          step('A1', `$\\frac{${polyTex(num(v, s))}}{${both(v)}}$`, 'Collect like terms. The denominator can stay factorised.'),
        ],
      ];
    }
    if (v.level === 'core')
      return [
        [
          step('M1', `$\\frac{${v.a}${den(v.q)} - ${v.b}}{${both(v)}}$`, `The common denominator is ${both(v)}: only the first fraction needs changing.`),
          step('M1', `$\\frac{${polyTex([v.a, v.a * v.q - v.b])}}{${both(v)}} = \\frac{${v.a}${den(v.p)}}{${both(v)}}$`, 'Simplify the numerator, then factorise it.'),
          step('A1', `$\\frac{${v.a}}{${linTex(1, v.q)}}$`, `Cancel the common factor ${den(v.p)}.`),
        ],
      ];
    const [A, B] = num(v);
    return [
      [
        step('M1', `$a${den(v.q)} + b${den(v.p)} = ${polyTex([A, B])}$`, 'Write the left-hand side over the common denominator and compare numerators.'),
        step('M1', `$a + b = ${A}$ and $${lin2(v.q, v.p)} = ${B}$`, 'Compare the x terms and the numbers (or substitute x = ' + -v.p + ' and x = ' + -v.q + ').'),
        step('M1', `$${polyTex([v.q - v.p, 0], 'a')} = ${B - v.p * A}$`, 'Eliminate b.'),
        step('A1', `$a = ${v.a}$, $b = ${v.b}$`, `Check: a + b = ${A}`),
      ],
    ];
  },

  check(v, answers) {
    const t = answers[0].text;
    // Evaluate the question's expression and the answer at several values of x.
    const xs = [-11, -9, 8, 10, 13].map((n) => Q.of(n));
    const lhs = (x: Q) => {
      const s = v.sub ? -1 : 1;
      if (v.level === 'core') return Q.of(v.a).div(x.add(v.p)).sub(Q.of(v.b).div(x.add(v.p).mul(x.add(v.q))));
      return Q.of(v.a).div(x.add(v.p)).add(Q.of(v.b * s).div(x.add(v.q)));
    };
    if (v.level === 'stretch') {
      const m = /a = (-?\d+)\$, \$b = (-?\d+)/.exec(t);
      if (!m) return ['read a, b'];
      const [A, B] = num(v);
      const ok = xs.every((x) => Q.of(Number(m[1])).div(x.add(v.p)).add(Q.of(Number(m[2])).div(x.add(v.q))).eq(x.mul(A).add(B).div(x.add(v.p).mul(x.add(v.q)))));
      return ok ? [] : ['a, b'];
    }
    const m = /\\frac\{([^}]*)\}\{([^}]*)\}/.exec(t);
    if (!m) return ['read fraction'];
    const top = polyCoeffs(m[1]);
    const factors = [...m[2].matchAll(/\(?x ([+-]) (\d+)\)?/g)].map((f) => Number(f[2]) * (f[1] === '-' ? -1 : 1));
    const ev = (x: Q) => top.reduce((s, k) => s.mul(x).add(k), Q.of(0)).div(factors.reduce((s, p) => s.mul(x.add(p)), Q.of(1)));
    return xs.every((x) => ev(x).eq(lhs(x))) ? [] : ['value'];
  },

  key: (v) => `${v.a}|${v.b}|${v.p}|${v.q}|${v.sub}`,
});
