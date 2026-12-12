import { defineTemplate, type Mistake } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, step, text } from '../../engine/blocks';
import { ensure, fracTex, Reject, roundFloatDp } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Exact values of sin, cos and tan of 0°, 30°, 45°, 60° and 90°, and the
 * graphs of y = sin x and y = cos x, without a calculator. Practice works out
 * an expression such as 4 sin 30° + tan²60° and finds an acute angle from an
 * equation such as 2 sin x = √3. Apply uses the symmetry of the sketched graph:
 * given sin 35° = 0.574, the other angle with the same sine, the two angles
 * with sine −0.574, then an equation such as 2 cos x + 1 = 0 for 0° to 360°.
 * Extend: a triangle split by its height CD into two right-angled triangles
 * with angles of 30°, 45° or 60°; the exact base and area, as p + q√3.
 *
 * Different from geom-right-trig (one right-angled triangle, with a
 * calculator, or one exact side at Higher Practice). check() uses Math.sin
 * and Math.cos, and for Extend builds the triangle from coordinates.
 */
type Fn = 'sin' | 'cos' | 'tan';
interface Term {
  c: number; // coefficient, with its sign
  fn: Fn;
  ang: number;
  sq: boolean; // squared: sin²45°
}
interface V {
  level: 'foundational' | 'core' | 'stretch';
  terms: Term[]; // foundational (a)
  fn: Fn; // foundational (b): the equation; core: the graph
  ang: number; // foundational (b): the acute answer; core: the given angle p
  mult: number; // foundational (b): the equation is mult·fn(x) + add = mult·value + add
  add: number;
  fn2: Fn; // core (c): mult2·fn2(x) + add2 = 0 form, with fn2(x) = val2
  val2: string; // key into VALUES, e.g. '-1/2'
  // stretch: angle A = alpha, angle B = beta, CD ⟂ AB; given AC = side, or CD = side
  alpha: number;
  beta: number;
  side: number;
  given: 'AC' | 'CD';
}

/** Exact values as r + s√k (k = 2 or 3). */
interface Exact {
  r: Q;
  s: Q;
  k: number;
}
const ex = (r: Q | number, s: Q | number = 0, k = 3): Exact => ({ r: Q.of(r as never), s: Q.of(s as never), k });
const HALF = Q.of(1, 2);
const TABLE: Record<Fn, Record<number, Exact>> = {
  sin: { 0: ex(0), 30: ex(HALF), 45: ex(0, HALF, 2), 60: ex(0, HALF), 90: ex(1) },
  cos: { 0: ex(1), 30: ex(0, HALF), 45: ex(0, HALF, 2), 60: ex(HALF), 90: ex(0) },
  tan: { 0: ex(0), 30: ex(0, Q.of(1, 3)), 45: ex(1), 60: ex(0, 1) },
};
/** KaTeX for an exact value: \frac{\sqrt{3}}{2}, \frac{1}{2}, \sqrt{3}. */
function exactTex(e: Exact): string {
  if (e.s.n === 0n) return fracTex(e.r);
  const top = `${e.s.n === 1n ? '' : e.s.n}\\sqrt{${e.k}}`;
  return e.s.d === 1n ? top : `\\frac{${top}}{${e.s.d}}`;
}
/** The value of a term: rational, since surds are squared. */
function termValue(t: Term): Q {
  const e = TABLE[t.fn][t.ang];
  const v = t.sq ? e.r.mul(e.r).add(e.s.mul(e.s).mul(e.k)) : e.r;
  return v.mul(t.c);
}
const fnTex = (fn: Fn, sq = false) => `\\${fn}${sq ? '^2' : ''}`;
const termTex = (t: Term, first: boolean) => {
  const c = Math.abs(t.c);
  const sign = first ? (t.c < 0 ? '-' : '') : t.c < 0 ? ' - ' : ' + ';
  return `${sign}${c === 1 ? '' : c}${fnTex(t.fn, t.sq)} ${t.ang}°`;
};
const exprTex = (v: V) => v.terms.map((t, i) => termTex(t, i === 0)).join('');
const exprValue = (v: V) => v.terms.reduce((s, t) => s.add(termValue(t)), Q.of(0));

/** Values for the core equation (c): the value of fn2(x) and how the equation is written. */
const VALUES: Record<string, { val: number; tex: (f: string) => string; ref: number }> = {
  '1/2': { val: 0.5, tex: (f) => `2${f} x - 1 = 0`, ref: 30 },
  '-1/2': { val: -0.5, tex: (f) => `2${f} x + 1 = 0`, ref: 30 },
  'r3/2': { val: Math.sqrt(3) / 2, tex: (f) => `2${f} x = \\sqrt{3}`, ref: 60 },
  '-r3/2': { val: -Math.sqrt(3) / 2, tex: (f) => `2${f} x + \\sqrt{3} = 0`, ref: 60 },
  'r2/2': { val: Math.SQRT1_2, tex: (f) => `\\sqrt{2}${f} x = 1`, ref: 45 },
  '-r2/2': { val: -Math.SQRT1_2, tex: (f) => `\\sqrt{2}${f} x + 1 = 0`, ref: 45 },
};
const VAL_TEX: Record<string, string> = { '1/2': '\\frac{1}{2}', '-1/2': '-\\frac{1}{2}', 'r3/2': '\\frac{\\sqrt{3}}{2}', '-r3/2': '-\\frac{\\sqrt{3}}{2}', 'r2/2': '\\frac{1}{\\sqrt{2}}', '-r2/2': '-\\frac{1}{\\sqrt{2}}' };
/** The acute angle whose sin (or cos) is the size of the value in core (c). */
const ref2 = (v: V) => (v.fn2 === 'sin' ? VALUES[v.val2].ref : 90 - VALUES[v.val2].ref);

/** Every x from 0 to 360 with fn(x) = sign · fn(ref): by symmetry of the graph. */
function solutions(fn: 'sin' | 'cos', ref: number, negative: boolean): number[] {
  if (fn === 'sin') return negative ? [180 + ref, 360 - ref] : [ref, 180 - ref];
  return negative ? [180 - ref, 180 + ref] : [ref, 360 - ref];
}
const listTex = (xs: number[]) => xs.map((x) => `$x = ${x}°$`).join(' or ');

/** Stretch: lengths as r + s√3. */
type S3 = [Q, Q];
const s3add = (a: S3, b: S3): S3 => [a[0].add(b[0]), a[1].add(b[1])];
const s3mul = (a: S3, b: S3): S3 => [a[0].mul(b[0]).add(a[1].mul(b[1]).mul(3)), a[0].mul(b[1]).add(a[1].mul(b[0]))];
const SIN: Record<number, S3> = { 30: [HALF, Q.of(0)], 60: [Q.of(0), HALF] };
const COS: Record<number, S3> = { 30: [Q.of(0), HALF], 60: [HALF, Q.of(0)] };
/** 1/tan β: cot 30° = √3, cot 45° = 1, cot 60° = √3/3. */
const COT: Record<number, S3> = { 30: [Q.of(0), Q.of(1)], 45: [Q.of(1), Q.of(0)], 60: [Q.of(0), Q.of(1, 3)] };
function lengths(v: V): { CD: S3; AD: S3; DB: S3; AB: S3; area: S3 } {
  const h = Q.of(v.side);
  const CD: S3 = v.given === 'AC' ? s3mul(SIN[v.alpha], [h, Q.of(0)]) : [h, Q.of(0)];
  const AD: S3 = v.given === 'AC' ? s3mul(COS[v.alpha], [h, Q.of(0)]) : s3mul(COT[v.alpha], CD);
  const DB = s3mul(COT[v.beta], CD);
  const AB = s3add(AD, DB);
  const area = s3mul(s3mul(AB, CD), [HALF, Q.of(0)]);
  return { CD, AD, DB, AB, area };
}
function s3Tex([r, s]: S3): string {
  const sTex = (x: Q) => `${x.eq(1) ? '' : x.eq(-1) ? '-' : fracTex(x)}\\sqrt{3}`;
  if (s.n === 0n) return fracTex(r);
  if (r.n === 0n) return sTex(s);
  return `${fracTex(r)} ${s.lt(0) ? '-' : '+'} ${sTex(s.lt(0) ? s.neg() : s)}`;
}
const s3Int = ([r, s]: S3) => r.isInt() && s.isInt();

export default defineTemplate<V>({
  id: 'geom-exact-trig',
  title: 'Exact trig values and trig graphs',
  strand: 'Geometry & Measures',
  subtopic: 'Trigonometry',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'geometry-chain' },
  calculator: 'non-calc',

  generate({ rng, level }) {
    for (let tries = 0; ; tries++) {
      try {
        return generateOnce(rng, level);
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 200) throw e;
      }
    }
  },

  validate(v) {
    if (v.level === 'foundational') return v.terms.length === 2 && v.terms.every((t) => TABLE[t.fn][t.ang] !== undefined) ? [] : ['terms'];
    if (v.level === 'core') return [30, 45, 60].includes(v.ang) || v.ang <= 0 || v.ang >= 90 ? ['an angle that is not a special angle'] : [];
    const L = lengths(v);
    return s3Int(L.AB) && s3Int(L.area) ? [] : ['whole-number p and q'];
  },

  render(v) {
    if (v.level === 'foundational') {
      return {
        stem: [text('Do not use a calculator.')],
        parts: [
          part('a', 2, text(`Work out the exact value of $${exprTex(v)}$`)),
          part('b', 2, text(`$x$ is an acute angle and $${eqTex(v)}$`), text('Find the value of $x$.')),
        ],
      };
    }
    if (v.level === 'core') {
      const f = v.fn as 'sin' | 'cos';
      const q = roundFloatDp(f === 'sin' ? Math.sin(rad(v.ang)) : Math.cos(rad(v.ang)), 3);
      return {
        stem: [text(`Here is a sketch of the graph of $y = \\${f} x$ for $0° \\leqslant x \\leqslant 360°$`), trigGraph(f), text(`Given that $\\${f} ${v.ang}° = ${q}$, correct to 3 decimal places,`)],
        parts: [
          part('a', 1, text(`write down another value of $x$ between $0°$ and $360°$ for which $\\${f} x = ${q}$`)),
          part('b', 2, text(`solve $\\${f} x = -${q}$ for $0° \\leqslant x \\leqslant 360°$`)),
          part('c', 2, text(`Without using a calculator, solve $${VALUES[v.val2].tex(`\\${v.fn2}`)}$ for $0° \\leqslant x \\leqslant 360°$`)),
        ],
      };
    }
    const L = lengths(v);
    const A: [number, number] = [0, 0];
    const C: [number, number] = [L.AD[0].toNumber() + L.AD[1].toNumber() * Math.sqrt(3), L.CD[0].toNumber() + L.CD[1].toNumber() * Math.sqrt(3)];
    const B: [number, number] = [L.AB[0].toNumber() + L.AB[1].toNumber() * Math.sqrt(3), 0];
    const D: [number, number] = [C[0], 0];
    const fig = diagram({
      type: 'figure',
      points: { A, B, C, D },
      segments: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['C', 'D']],
      rightAngles: [{ at: 'D', from: 'B', to: 'C' }],
      angles: [
        { at: 'A', from: 'B', to: 'C', text: `${v.alpha}°` },
        { at: 'B', from: 'C', to: 'A', text: `${v.beta}°` },
      ],
      // The height CD is given in the text: a label beside it would sit on AC or BC in a narrow triangle.
      edgeLabels: v.given === 'AC' ? [{ a: 'A', b: 'C', text: `${v.side} cm` }] : [],
      notAccurate: true,
    });
    const form = L.AB[0].n !== 0n && L.AB[1].n !== 0n;
    const areaForm = L.area[0].n !== 0n && L.area[1].n !== 0n;
    return {
      stem: [
        text('$ABC$ is a triangle.'),
        text(`$D$ is the point on $AB$ such that $CD$ is perpendicular to $AB$.`),
        fig,
        text(`$${v.given} = ${v.side}$ cm, angle $CAB = ${v.alpha}°$ and angle $ABC = ${v.beta}°$.`),
      ],
      parts: [
        part('a', 4, text('Without using a calculator, find the exact length of $AB$.'), text(form ? 'Give your answer in the form $p + q\\sqrt{3}$, where $p$ and $q$ are integers.' : 'Give your answer in its simplest form.')),
        part('b', 2, text('Find the exact area of triangle $ABC$.'), text(areaForm ? 'Give your answer in the form $a + b\\sqrt{3}$, where $a$ and $b$ are integers.' : 'Give your answer in its simplest form.')),
      ],
    };
  },

  answer(v) {
    if (v.level === 'foundational') return [{ text: `$${fracTex(exprValue(v))}$` }, { text: `$x = ${v.ang}°$` }];
    if (v.level === 'core') {
      const f = v.fn as 'sin' | 'cos';
      const other = solutions(f, v.ang, false)[1];
      const v2 = VALUES[v.val2];
      return [{ text: `$x = ${other}°$` }, { text: listTex(solutions(f, v.ang, true)) }, { text: listTex(solutions(v.fn2 as 'sin' | 'cos', ref2(v), v2.val < 0)) }];
    }
    const L = lengths(v);
    const unit = (s: S3, u: string) => (s[1].n === 0n ? `${fracTex(s[0])} ${u}` : `$${s[0].n === 0n ? s3Tex(s) : `(${s3Tex(s)})`}$ ${u}`);
    return [{ text: unit(L.AB, 'cm') }, { text: unit(L.area, 'cm²') }];
  },

  markScheme(v) {
    if (v.level === 'foundational') {
      const [t1, t2] = v.terms;
      const valOf = (t: Term) => {
        const e = TABLE[t.fn][t.ang];
        return `\\${t.fn} ${t.ang}° = ${exactTex(e)}`;
      };
      const sub = v.terms
        .map((t, i) => {
          const e = TABLE[t.fn][t.ang];
          const inner = t.sq ? `\\left(${exactTex(e)}\\right)^2` : exactTex(e);
          const c = Math.abs(t.c);
          return `${i === 0 ? (t.c < 0 ? '-' : '') : t.c < 0 ? ' - ' : ' + '}${c === 1 ? '' : `${c} \\times `}${inner}`;
        })
        .join('');
      const e = TABLE[v.fn][v.ang];
      return [
        [
          step('B1', `$${valOf(t1)}$ and $${valOf(t2)}$`, 'Learn the exact values, or work them out from the half-square (45°) and half-equilateral (30° and 60°) triangles.'),
          step('A1', `$${sub} = ${fracTex(exprValue(v))}$`, sqNote(v)),
        ],
        [
          step('M1', `$\\${v.fn} x = ${exactTex(e)}$`, v.add === 0 && v.mult === 1 ? `Read the value of $\\${v.fn} x$.` : `Rearrange to get $\\${v.fn} x$ on its own.`),
          step('A1', `$x = ${v.ang}°$`, `$${valOf({ c: 1, fn: v.fn, ang: v.ang, sq: false })}$`),
        ],
      ];
    }
    if (v.level === 'core') {
      const f = v.fn as 'sin' | 'cos';
      const [a1, a2] = solutions(f, v.ang, true);
      const v2 = VALUES[v.val2];
      const [c1, c2] = solutions(v.fn2 as 'sin' | 'cos', ref2(v), v2.val < 0);
      const sym = f === 'sin' ? 'The sine graph is symmetrical about $x = 90°$' : 'The cosine graph is symmetrical about $x = 180°$';
      return [
        [step('B1', `$x = ${solutions(f, v.ang, false)[1]}°$`, `${sym}: ${f === 'sin' ? `$180° - ${v.ang}°$` : `$360° - ${v.ang}°$`}.`)],
        [
          step('M1', `$x = ${a1}°$`, f === 'sin' ? `Between 180° and 360° the graph is below the axis. It is the same shape as from 0° to 180°, turned upside down: $180° + ${v.ang}°$.` : `Between 90° and 270° the graph is below the axis, symmetrical about 180°: $180° - ${v.ang}°$.`),
          step('A1', `$x = ${a2}°$`, f === 'sin' ? `By symmetry about $x = 270°$: $360° - ${v.ang}°$.` : `By symmetry about $x = 180°$: $180° + ${v.ang}°$.`),
        ],
        [
          step('M1', `$\\${v.fn2} x = ${VAL_TEX[v.val2]}$, and $\\${v.fn2} ${ref2(v)}° = ${VAL_TEX[v.val2.replace('-', '')]}$`, `Rearrange, then use the exact value${v2.val < 0 ? ' of the positive number' : ''}.`),
          step('A1', `$x = ${c1}°$, $x = ${c2}°$`, 'Use the symmetry of the graph to find both angles between 0° and 360°.'),
        ],
      ];
    }
    const L = lengths(v);
    const out = (s: S3) => s3Tex(s);
    const steps =
      v.given === 'AC'
        ? [
            step('M1', `$CD = ${v.side}\\sin ${v.alpha}° = ${out(L.CD)}$ and $AD = ${v.side}\\cos ${v.alpha}° = ${out(L.AD)}$`, `In triangle ACD, AC is the hypotenuse: $\\sin ${v.alpha}° = ${exactTex(TABLE.sin[v.alpha])}$ and $\\cos ${v.alpha}° = ${exactTex(TABLE.cos[v.alpha])}$.`),
            step('M1', `$\\tan ${v.beta}° = \\frac{CD}{DB}$, so $DB = \\frac{${out(L.CD)}}{\\tan ${v.beta}°}$`, `In triangle BCD, CD is opposite angle B and DB is adjacent. $\\tan ${v.beta}° = ${exactTex(TABLE.tan[v.beta])}$.`),
            step('M1', `$DB = \\frac{${out(L.CD)}}{${exactTex(TABLE.tan[v.beta])}} = ${out(L.DB)}$`, v.beta === 45 ? 'Dividing by 1 changes nothing.' : 'Dividing by a surd: multiply the top and the bottom by $\\sqrt{3}$.'),
          ]
        : [
            step('M1', `$\\tan ${v.alpha}° = \\frac{${v.side}}{AD}$, so $AD = \\frac{${v.side}}{${exactTex(TABLE.tan[v.alpha])}} = ${out(L.AD)}$`, `In triangle ACD, CD is opposite angle A and AD is adjacent. $\\tan ${v.alpha}° = ${exactTex(TABLE.tan[v.alpha])}$.`),
            step('M1', `$\\tan ${v.beta}° = \\frac{${v.side}}{DB}$, so $DB = \\frac{CD}{\\tan ${v.beta}°}$`, `In triangle BCD, CD is opposite angle B and DB is adjacent.`),
            step('M1', `$DB = \\frac{${v.side}}{${exactTex(TABLE.tan[v.beta])}} = ${out(L.DB)}$`, v.beta === 45 ? 'Dividing by 1 changes nothing.' : 'Dividing by a surd: multiply the top and the bottom by $\\sqrt{3}$.'),
          ];
    return [
      [...steps, step('A1', `$AB = AD + DB = ${out(L.AB)}$`, 'Add the two parts of the base, collecting whole numbers and surds separately.')],
      [step('M1', `$\\frac{1}{2} \\times ${L.AB[0].n !== 0n && L.AB[1].n !== 0n ? `(${out(L.AB)})` : out(L.AB)} \\times ${out(L.CD)}$`, 'Area = ½ × base × perpendicular height, with AB as the base and CD as the height.'), step('A1', `$${out(L.area)}$`, 'Multiply out, using $\\sqrt{3} \\times \\sqrt{3} = 3$.')],
    ];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    if (v.level === 'foundational') {
      // Squaring only the top of a value such as √3/2.
      const wrong = v.terms.reduce((s, t) => {
        const e = TABLE[t.fn][t.ang];
        if (!t.sq || e.s.n === 0n) return s.add(termValue(t));
        // (a√k / d)² taken as a²k / d: the bottom not squared.
        return s.add(Q.of(e.s.n * e.s.n * BigInt(e.k), e.s.d).mul(t.c));
      }, Q.of(0));
      if (!wrong.eq(exprValue(v))) out.push({ part: 0, value: wrong.toNumber(), say: 'When you square a fraction such as $\\frac{\\sqrt{3}}{2}$, square the top and the bottom: $\\left(\\frac{\\sqrt{3}}{2}\\right)^2 = \\frac{3}{4}$.' });
      const other = v.fn === 'sin' ? 'cos' : v.fn === 'cos' ? 'sin' : null;
      if (other && v.ang !== 45) out.push({ part: 1, value: 90 - v.ang, say: `Check the table of exact values: that angle has this value for $\\${other}$, not $\\${v.fn}$.` });
      if (v.fn === 'tan' && v.ang !== 45) out.push({ part: 1, value: 90 - v.ang, say: `Check: $\\tan 30° = \\frac{1}{\\sqrt{3}}$ and $\\tan 60° = \\sqrt{3}$.` });
      return out;
    }
    if (v.level === 'core') {
      const f = v.fn as 'sin' | 'cos';
      out.push({ part: 0, value: f === 'sin' ? 360 - v.ang : 180 - v.ang, say: f === 'sin' ? 'That angle has the same cosine. The sine graph is symmetrical about $x = 90°$.' : 'That angle has the same sine. The cosine graph is symmetrical about $x = 180°$.' });
      out.push({ part: 0, value: -v.ang, say: 'The answer must be between 0° and 360°. Use the symmetry of the graph.' });
      out.push({ part: 1, value: solutions(f, v.ang, false), say: 'Those angles give the positive value. Look where the graph is below the $x$-axis.' });
      if (f === 'sin') out.push({ part: 1, value: [-v.ang, 180 + v.ang], say: `$-${v.ang}°$ is outside the range. Add 360°, or use the symmetry of the graph.` });
      const v2 = VALUES[v.val2];
      const fn2 = v.fn2 as 'sin' | 'cos';
      if (v2.val < 0) out.push({ part: 2, value: solutions(fn2, ref2(v), false), say: `Those angles solve $\\${fn2} x = ${VAL_TEX[v.val2.replace('-', '')]}$. Check the sign: here $\\${fn2} x$ is negative.` });
      out.push({ part: 2, value: [ref2(v)], say: `There are two solutions between 0° and 360°. Use the graph of $y = \\${fn2} x$ to find the others${v2.val < 0 ? ' with a negative value' : ''}.` });
      return out;
    }
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const nums = (t: string) => (t.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const read = (t: string) => {
      const m = /(-?)\\frac\{(\d+)\}\{(\d+)\}/.exec(t);
      return m ? (m[1] ? -1 : 1) * (Number(m[2]) / Number(m[3])) : nums(t)[0];
    };
    const fn = (f: Fn, deg: number) => (f === 'sin' ? Math.sin(rad(deg)) : f === 'cos' ? Math.cos(rad(deg)) : Math.tan(rad(deg)));
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    /** The whole degrees from 0 to 360 where f(x) = target. */
    const scan = (f: Fn, target: number) => Array.from({ length: 361 }, (_, x) => x).filter((x) => close(fn(f, x), target));
    if (v.level === 'foundational') {
      const val = v.terms.reduce((s, t) => s + t.c * fn(t.fn, t.ang) ** (t.sq ? 2 : 1), 0);
      if (!close(read(answers[0].text), val)) p.push('value');
      // The acute angle that satisfies the equation as printed.
      const x = nums(answers[1].text)[0];
      const target = TABLE[v.fn][v.ang];
      const want = target.r.toNumber() + target.s.toNumber() * Math.sqrt(target.k);
      if (!(x > 0 && x < 90) || !close(fn(v.fn, x), want)) p.push('angle');
      return p;
    }
    if (v.level === 'core') {
      const f = v.fn as 'sin' | 'cos';
      const q = fn(f, v.ang);
      const a = nums(answers[0].text);
      if (a.length !== 1 || a[0] === v.ang || !close(fn(f, a[0]), q)) p.push('other angle');
      if (JSON.stringify(nums(answers[1].text)) !== JSON.stringify(scan(f, -q))) p.push('negative value');
      if (JSON.stringify(nums(answers[2].text)) !== JSON.stringify(scan(v.fn2, VALUES[v.val2].val))) p.push('exact equation');
      return p;
    }
    // Build the triangle from coordinates.
    const a = rad(v.alpha);
    const b = rad(v.beta);
    const C = v.given === 'AC' ? [v.side * Math.cos(a), v.side * Math.sin(a)] : [v.side / Math.tan(a), v.side];
    const Bx = C[0] + C[1] / Math.tan(b);
    const readS3 = (t: string) => {
      const x = t.replace(/\$|\(|\)|cm²|cm/g, '').replace(/\s/g, '');
      const m = /^(?:(-?\d+)([+-]))?(-?\d*)\\sqrt\{3\}$/.exec(x);
      if (!m) return Number(x);
      const coef = m[3] === '' ? 1 : m[3] === '-' ? -1 : Number(m[3]);
      return (m[1] ? Number(m[1]) : 0) + (m[2] === '-' ? -1 : 1) * coef * Math.sqrt(3);
    };
    if (Math.abs(readS3(answers[0].text) - Bx) > 1e-9) p.push('AB');
    if (Math.abs(readS3(answers[1].text) - (Bx * C[1]) / 2) > 1e-9) p.push('area');
    return p;
  },

  key: (v) => (v.level === 'foundational' ? `${JSON.stringify(v.terms)}|${v.fn}|${v.ang}|${v.mult}|${v.add}` : v.level === 'core' ? `${v.fn}|${v.ang}|${v.fn2}|${v.val2}` : `${v.alpha}|${v.beta}|${v.side}|${v.given}`),
});

const rad = (d: number) => (d * Math.PI) / 180;

/** The note for working out the expression: how to square a surd value. */
function sqNote(v: V): string {
  const t = v.terms.find((x) => x.sq && TABLE[x.fn][x.ang].s.n !== 0n);
  if (!t) return 'Multiply, then add or subtract.';
  const e = TABLE[t.fn][t.ang];
  return e.s.d === 1n ? `Square the value: $(\\sqrt{${e.k}})^2 = ${e.k}$.` : `Square the top and the bottom: $(\\sqrt{${e.k}})^2 = ${e.k}$ and $${e.s.d}^2 = ${e.s.d * e.s.d}$.`;
}

/** Foundational (b): the equation, e.g. 4\sin x - 1 = 1 or 2\sin x = \sqrt{3}. */
function eqTex(v: V): string {
  const e = TABLE[v.fn][v.ang];
  const lhs = `${v.mult === 1 ? '' : v.mult}\\${v.fn} x${v.add === 0 ? '' : v.add > 0 ? ` + ${v.add}` : ` - ${-v.add}`}`;
  if (e.s.n === 0n) return `${lhs} = ${e.r.mul(v.mult).add(v.add).toString()}`;
  // mult · s√k: written as a surd, e.g. 2 · √3/2 = √3.
  const coef = e.s.mul(v.mult);
  const rhs = `${coef.eq(1) ? '' : fracTex(coef)}\\sqrt{${e.k}}`;
  return `${lhs} = ${rhs}`;
}

function trigGraph(f: 'sin' | 'cos') {
  const pts: [number, number][] = [];
  for (let i = 0; i <= 120; i++) {
    const x = (i / 120) * 4;
    pts.push([x, f === 'sin' ? Math.sin((x * Math.PI) / 2) : Math.cos((x * Math.PI) / 2)]);
  }
  return diagram({
    type: 'graph',
    x: [-0.35, 4.85],
    y: [-1.45, 1.45],
    curves: [{ points: pts }],
    marks: [
      // Where the curve crosses the axis, the label goes on the side the curve is above it.
      ...[1, 2, 3, 4].map((k) => {
        const y = f === 'sin' ? Math.sin((k * Math.PI) / 2) : Math.cos((k * Math.PI) / 2);
        const slope = f === 'sin' ? Math.cos((k * Math.PI) / 2) : -Math.sin((k * Math.PI) / 2);
        return { at: [k, 0] as [number, number], label: `${90 * k}°`, dy: 16, dx: Math.abs(y) > 0.5 ? 0 : slope < 0 ? -15 : 15 };
      }),
      { at: [0, 1], label: '1', dx: -10, dy: 4 },
      { at: [0, -1], label: '−1', dx: -12, dy: 4 },
    ],
  });
}

function generateOnce(rng: Rng, level: V['level']): V {
  const base: V = { level, terms: [], fn: 'sin', ang: 30, mult: 1, add: 0, fn2: 'sin', val2: '1/2', alpha: 30, beta: 45, side: 6, given: 'AC' };
  if (level === 'foundational') {
    // Terms with rational values: sin 30°, tan 45°, cos²30° and so on (no zeros).
    const POOL: Omit<Term, 'c'>[] = [
      { fn: 'sin', ang: 30, sq: false },
      { fn: 'cos', ang: 60, sq: false },
      { fn: 'tan', ang: 45, sq: false },
      { fn: 'sin', ang: 90, sq: false },
      { fn: 'cos', ang: 0, sq: false },
      { fn: 'sin', ang: 45, sq: true },
      { fn: 'cos', ang: 45, sq: true },
      { fn: 'sin', ang: 60, sq: true },
      { fn: 'cos', ang: 30, sq: true },
      { fn: 'tan', ang: 30, sq: true },
      { fn: 'tan', ang: 60, sq: true },
    ];
    const [a, b] = rng.sample(POOL, 2);
    ensure(a.sq || b.sq, 'one squared surd value');
    ensure(!(a.fn === b.fn && a.ang === b.ang), 'two different values');
    const terms: Term[] = [
      { ...a, c: rng.int(1, 6) },
      { ...b, c: rng.int(1, 6) * rng.pick([1, -1]) },
    ];
    // Foundational (b): an acute angle from an equation.
    const fn = rng.pick(['sin', 'cos', 'tan'] as const);
    const ang = rng.pick([30, 45, 60]);
    const e = TABLE[fn][ang];
    let mult: number;
    let add = 0;
    if (e.s.n === 0n) {
      mult = Number(e.r.d) * rng.int(1, 3);
      add = rng.int(-5, 5);
      ensure(mult > 1 || add !== 0, 'an equation to rearrange');
    } else {
      mult = rng.pick(e.s.d === 1n ? [1, 2, 3] : [Number(e.s.d), 2 * Number(e.s.d)]);
      ensure(!(mult === 1 && e.s.eq(1)), 'more than reading the value');
    }
    return { ...base, terms, fn, ang, mult, add };
  }
  if (level === 'core') {
    const fn = rng.pick(['sin', 'cos'] as const);
    const ang = rng.int(11, 79);
    ensure(![30, 45, 60].includes(ang), 'not a special angle');
    const val2 = rng.pick(Object.keys(VALUES));
    const fn2 = rng.pick(['sin', 'cos'] as const);
    return { ...base, fn, ang, fn2, val2 };
  }
  const given = rng.pick(['AC', 'CD'] as const);
  const alpha = rng.pick([30, 60]);
  const beta = rng.pick([30, 45, 60]);
  ensure(alpha !== beta, 'different angles');
  const side = rng.pick(given === 'AC' ? [4, 6, 8, 10, 12, 16, 20] : [3, 6, 9, 12]);
  const v = { ...base, alpha, beta, side, given };
  const L = lengths(v);
  ensure(s3Int(L.AB) && s3Int(L.area), 'whole-number p and q');
  return v;
}
