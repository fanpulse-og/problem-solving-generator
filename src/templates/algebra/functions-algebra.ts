import { defineTemplate } from '../../engine/types';
import { part, single, step, text } from '../../engine/blocks';
import { ensure, fracTex, linTex, polyCoeffs, polyTex } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Functions as expressions rather than numbers. Written for this site.
 *
 * - Practice: fg(x) and gf(x) as simplified expressions (the order matters).
 * - Apply: f⁻¹(x), then solve f(x) = f⁻¹(x).
 * - Extend: g(x) = x²: solve fg(x) = gf(x), a quadratic.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  a: number; // f(x) = ax + b
  b: number;
  c: number; // foundational: g(x) = x² + c
}

const signed = (n: number) => (n < 0 ? `- ${-n}` : `+ ${n}`);
const fTex = (v: V) => `f(x) = ${linTex(v.a, v.b)}`;
/** (a, b, c) for which a(x² + c) + b = (ax + b)² + c has two different rational roots. */
const STRETCH: [number, number, number][] = [];
for (let a = 2; a <= 5; a++)
  for (let b = -9; b <= 9; b++)
    for (let c = -6; c <= 6; c++) {
      if (b === 0) continue;
      const [A, B, C] = [a * a - a, 2 * a * b, b * b + c - a * c - b];
      const D = B * B - 4 * A * C;
      const s = Math.round(Math.sqrt(Math.max(D, 0)));
      if (D > 0 && s * s === D) STRETCH.push([a, b, c]);
    }
/** (a² − a)x² + 2ab x + (b² + c − ac − b) = 0, divided by the common factor of its coefficients. */
function stretchQuad(v: V): [number, number, number] {
  const cs = [v.a * v.a - v.a, 2 * v.a * v.b, v.b * v.b + v.c - v.a * v.c - v.b];
  const g = cs.reduce((p, q) => gcd(p, Math.abs(q)), 0);
  return cs.map((x) => x / g) as [number, number, number];
}
const gcd = (p: number, q: number): number => (q ? gcd(q, p % q) : p);
function stretchRoots(v: V): [Q, Q] {
  const [A, B, C] = stretchQuad(v);
  const s = Math.round(Math.sqrt(B * B - 4 * A * C));
  const r = [Q.of(-B + s, 2 * A), Q.of(-B - s, 2 * A)].sort((p, q) => q.cmp(p));
  return [r[0], r[1]];
}
const sup = (t: string) => t.replace(/\^2/g, '²');

export default defineTemplate<V>({
  id: 'alg-functions-algebra',
  title: 'Composite and inverse functions as expressions',
  strand: 'Algebra',
  subtopic: 'Functions',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'non-calc',

  generate({ rng, level }) {
    if (level === 'foundational') {
      const a = rng.int(2, 5);
      const b = rng.int(-7, 7);
      const c = rng.int(-6, 6);
      ensure(b !== 0 && c !== 0, 'constant terms');
      return { level, a, b, c };
    }
    if (level === 'core') {
      // f(x) = f⁻¹(x) where f(x) = x, at x = −b/(a − 1): make it a whole number.
      const a = rng.pick([2, 3, 4, 5]);
      const x = rng.int(-6, 6);
      ensure(x !== 0, 'a non-zero solution');
      return { level, a, b: -x * (a - 1), c: 0 };
    }
    const [a, b, c] = rng.pick(STRETCH);
    return { level, a, b, c };
  },

  validate(v) {
    return v.b !== 0 ? [] : ['b'];
  },

  render(v) {
    if (v.level === 'foundational')
      return {
        stem: [text(`$${fTex(v)}$`), text(`$g(x) = x^2 ${signed(v.c)}$`)],
        parts: [part('a', 2, text('Find $fg(x)$ in its simplest form.')), part('b', 2, text('Find $gf(x)$ in its simplest form.'))],
      };
    if (v.level === 'core')
      return {
        stem: [text(`$${fTex(v)}$`)],
        parts: [part('a', 2, text('Find $f^{-1}(x)$')), part('b', 2, text('Solve $f(x) = f^{-1}(x)$'))],
      };
    return {
      stem: [text(`$${fTex(v)}$`), text(`$g(x) = ${polyTex([1, 0, v.c])}$`)],
      parts: [single(4, text('Solve $fg(x) = gf(x)$'), text('You must show all your working.'))],
    };
  },

  answer(v) {
    const { a, b, c } = v;
    if (v.level === 'foundational') return [{ text: `$fg(x) = ${polyTex([a, 0, a * c + b])}$` }, { text: `$gf(x) = ${polyTex([a * a, 2 * a * b, b * b + c])}$` }];
    if (v.level === 'core') return [{ text: `$f^{-1}(x) = \\frac{x ${signed(-b)}}{${a}}$` }, { text: `$x = ${-b / (a - 1)}$` }];
    const [r1, r2] = stretchRoots(v);
    return [{ text: `$x = ${fracTex(r1)}$ or $x = ${fracTex(r2)}$` }];
  },

  markScheme(v) {
    const { a, b, c } = v;
    if (v.level === 'foundational')
      return [
        [step('M1', `$fg(x) = ${a}(x^2 ${signed(c)}) ${signed(b)}$`, `fg(x) means put g(x) into f: replace the x in f with x² ${signed(c)}.`), step('A1', `$${polyTex([a, 0, a * c + b])}$`, 'Expand and simplify.')],
        [step('M1', `$gf(x) = (${linTex(a, b)})^2 ${signed(c)}$`, 'gf(x) means put f(x) into g: square the whole of f(x).'), step('A1', `$${polyTex([a * a, 2 * a * b, b * b + c])}$`, `(${linTex(a, b)})² = ${sup(polyTex([a * a, 2 * a * b, b * b]))}, not ${sup(polyTex([a * a, 0, b * b]))}.`)],
      ];
    if (v.level === 'core') {
      const x = -b / (a - 1);
      return [
        [step('M1', `$y = ${linTex(a, b)}$, $x = \\frac{y ${signed(-b)}}{${a}}$`, 'Make x the subject, then swap y for x.'), step('A1', `$f^{-1}(x) = \\frac{x ${signed(-b)}}{${a}}$`, 'The inverse undoes f: reverse the operations, in reverse order.')],
        [step('M1', `$${linTex(a, b)} = \\frac{x ${signed(-b)}}{${a}}$, so $${polyTex([a * a, a * b])} = ${linTex(1, -b)}$`, 'Multiply both sides by ' + a + '.'), step('A1', `$${polyTex([a * a - 1, 0])} = ${-a * b - b}$, $x = ${x}$`, `Check: f(${x}) = ${a * x + b}, which is the same as x, so f and its inverse meet on y = x.`)],
      ];
    }
    const [A, B, C] = stretchQuad(v);
    const [r1, r2] = stretchRoots(v);
    return [
      [
        step('M1', `$fg(x) = ${c ? `${a}(${polyTex([1, 0, c])}) ${signed(b)} = ` : ''}${polyTex([a, 0, a * c + b])}$`, `Put ${sup(polyTex([1, 0, c]))} into f.`),
        step('M1', `$gf(x) = (${linTex(a, b)})^2${c ? ` ${signed(c)}` : ''} = ${polyTex([a * a, 2 * a * b, b * b + c])}$`, 'Square f(x), expanding the bracket properly.'),
        step('M1', `$${polyTex([A, B, C])} = 0$`, 'Collect everything on one side (and divide by any common factor), then factorise or use the formula.'),
        step('A1', `$x = ${fracTex(r1)}$ or $x = ${fracTex(r2)}$`, 'Both solutions.'),
      ],
    ];
  },

  check(v, answers) {
    const p: string[] = [];
    const f = (x: Q) => x.mul(v.a).add(v.b);
    if (v.level === 'foundational') {
      const g = (x: Q) => x.mul(x).add(v.c);
      const read = (t: string) => polyCoeffs(t.split('=')[1].replace('$', ''));
      const ev = (cs: number[], x: Q) => cs.reduce((s, k) => s.mul(x).add(k), Q.of(0));
      for (const x of [-2, 0, 1, 3].map((n) => Q.of(n))) {
        if (!ev(read(answers[0].text), x).eq(f(g(x)))) p.push('fg');
        if (!ev(read(answers[1].text), x).eq(g(f(x)))) p.push('gf');
      }
    } else if (v.level === 'core') {
      // The inverse undoes f, and the solution satisfies f(x) = f⁻¹(x).
      const inv = (y: Q) => y.sub(v.b).div(v.a);
      const x = Q.of(answers[1].text.replace(/[^\d-]/g, ''));
      if (![-3, 0, 4].every((n) => inv(f(Q.of(n))).eq(n)) || !f(x).eq(inv(x))) p.push('inverse');
    } else {
      const vals = [...answers[0].text.matchAll(/x = (-?)(?:\\frac\{(\d+)\}\{(\d+)\}|(\d+))/g)].map((m) => Q.of(Number(m[2] ?? m[4]) * (m[1] ? -1 : 1), Number(m[3] ?? 1)));
      if (vals.length !== 2 || vals[0].eq(vals[1]) || !vals.every((x) => f(x.mul(x).add(v.c)).eq(f(x).mul(f(x)).add(v.c)))) p.push('roots');
    }
    return p;
  },

  key: (v) => `${v.a}|${v.b}|${v.c}`,
});
