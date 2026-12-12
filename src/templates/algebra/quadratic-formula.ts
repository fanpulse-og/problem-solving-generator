import { defineTemplate, type Mistake } from '../../engine/types';
import { diagram, part, single, step, text } from '../../engine/blocks';
import { ensure, int, polyCoeffs, polyTex, roundFloatDp, roundFloatSf } from '../../engine/format';
import { gcdInt } from '../../engine/rational';
import { surd } from '../../engine/pure';

/**
 * Forming a quadratic from a context and solving it when it does not factorise.
 * A rectangle (pond, lawn, photo, pool) has a border of width x all the way
 * round; the area of the border gives 4x² + 2(L + W)x − P = 0. With a
 * calculator it is solved with the quadratic formula to a stated accuracy;
 * without one the numbers make it x² + 2sx − k = 0, solved by completing the
 * square and left in surd form. The negative root is always rejected.
 * Calculator Extend: a ball's height h = c + ut − 5t², and how long it is
 * above a given height (both roots are positive and both are needed).
 * Non-calculator Extend: the outer length of the border as p + q√r.
 *
 * Different from alg-quadratic-area, whose rectangles have sides like (x + 4)
 * and factorise: here the border adds 2x to each side and the roots are surds.
 * check() solves the original area (or height) relation by bisection, or
 * substitutes the surd answer back exactly.
 */
interface Ctx {
  inner: string;
  border: string;
  unit: 'm' | 'cm';
  intro: string;
  around: string;
}
const CONTEXTS: Ctx[] = [
  { inner: 'pond', border: 'path', unit: 'm', intro: 'A rectangular pond is {L} m long and {W} m wide.', around: 'A path of width $x$ metres is laid all the way round the pond.' },
  { inner: 'lawn', border: 'gravel border', unit: 'm', intro: 'A rectangular lawn is {L} m long and {W} m wide.', around: 'A gravel border of width $x$ metres goes all the way round the lawn.' },
  { inner: 'swimming pool', border: 'tiled surround', unit: 'm', intro: 'A rectangular swimming pool is {L} m long and {W} m wide.', around: 'A tiled surround of width $x$ metres goes all the way round the pool.' },
  { inner: 'photo', border: 'frame', unit: 'cm', intro: 'A rectangular photo is {L} cm long and {W} cm wide.', around: 'The photo has a frame of width $x$ cm all the way round it.' },
];

type Rel = 'given' | 'equal' | 'half';
interface V {
  level: 'foundational' | 'core' | 'stretch';
  calc: boolean;
  kind: 'border' | 'ball';
  ctx: number;
  L: number;
  W: number;
  P: number; // area of the border
  rel: Rel;
  // ball: h = c0 + u t − 5t², above H metres
  c0: number;
  u: number;
  H: number;
}

const unitWord = (v: V) => (CONTEXTS[v.ctx].unit === 'm' ? 'm' : 'cm');
/** 4x² + 2(L + W)x − P = 0, divided by its common factor. */
function eqn(v: V): [number, number, number] {
  const g = gcdInt(gcdInt(4, 2 * (v.L + v.W)), v.P);
  return [4 / g, (2 * (v.L + v.W)) / g, -v.P / g];
}
/** The positive root of the border equation, as a float. */
const borderX = (v: V) => (-(v.L + v.W) + Math.sqrt((v.L + v.W) ** 2 + 4 * v.P)) / 4;
const borderNeg = (v: V) => (-(v.L + v.W) - Math.sqrt((v.L + v.W) ** 2 + 4 * v.P)) / 4;
/** Non-calculator: x² + 2sx − k = 0 with s = (L + W)/4, k = P/4, so x = √a − s. */
const sOf = (v: V) => (v.L + v.W) / 4;
const aOf = (v: V) => sOf(v) ** 2 + v.P / 4;
/** Ball: the two times when the height is H. */
function ballTimes(v: V): [number, number] {
  const d = Math.sqrt(v.u * v.u - 20 * (v.H - v.c0));
  return [(v.u - d) / 10, (v.u + d) / 10];
}
const ballT = (v: V) => Math.sqrt(v.u * v.u - 20 * (v.H - v.c0)) / 5;
/** Rounding as the question asks: 2 d.p. for Practice and the ball, 3 s.f. for Apply. */
const rounded = (v: V, x: number) => (v.level === 'core' ? roundFloatSf(x, 3) : roundFloatDp(x, 2));
const roundedNum = (v: V, x: number) => (v.level === 'core' ? Number(x.toPrecision(3)) : Math.round(x * 100) / 100);
/** h = c + ut − 5t², written as on a paper. */
const heightTex = (v: V) => `${v.c0 === 0 ? '' : `${v.c0} + `}${v.u}t - 5t^2`;
const isSquare = (n: number) => n >= 0 && Number.isInteger(Math.sqrt(n));
const sqrtTex = (n: number) => `\\sqrt{${n}}`;
/** Outer length L + 2x = (L − 2s) + 2√a, with the surd simplified. */
function outer(v: V): { p: number; q: number; r: number } {
  const [t, r] = surd(aOf(v));
  return { p: v.L - 2 * sOf(v), q: 2 * t, r };
}
const outerTex = (v: V) => {
  const { p, q, r } = outer(v);
  return `${p} + ${q}\\sqrt{${r}}`;
};

export default defineTemplate<V>({
  id: 'alg-quadratic-formula',
  title: 'Quadratics that do not factorise',
  strand: 'Algebra',
  subtopic: 'Quadratic equations',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'form-solve',
  calculator: 'either',

  generate({ rng, level, calc }) {
    const c = calc === 'calc';
    const base: V = { level, calc: c, kind: 'border', ctx: 0, L: 0, W: 0, P: 0, rel: 'given', c0: 0, u: 0, H: 0 };
    if (level === 'stretch' && c) {
      const c0 = rng.pick([0, 1, 2]);
      const u = rng.int(8, 20);
      const H = c0 + rng.int(2, Math.floor((u * u) / 20));
      const v = { ...base, kind: 'ball' as const, c0, u, H };
      const D = u * u - 20 * (H - c0);
      ensure(D > 0 && !isSquare(D), 'two times, and the formula is needed');
      const T = ballT(v);
      ensure(T >= 0.4 && T <= 3.5, 'a sensible length of time');
      ensure(!/\.\d*0$/.test(roundFloatDp(T, 2)), 'no trailing zero');
      return v;
    }
    const ctx = rng.int(0, CONTEXTS.length - 1);
    const cm = CONTEXTS[ctx].unit === 'cm';
    const rel: Rel = level === 'foundational' ? 'given' : rng.pick(['given', 'given', 'equal', 'half'] as const);
    const L = cm ? rng.int(10, 30) : rng.int(4, 15);
    const W = cm ? rng.int(8, L - 2) : rng.int(3, L - 1);
    const P = rel === 'equal' ? L * W : rel === 'half' ? (L * W) / 2 : cm ? rng.int(10, 60) * 4 : rng.int(4, 40) * (c ? 2 : 4);
    ensure(Number.isInteger(P), 'a whole-number area');
    const v = { ...base, ctx, L, W, P, rel };
    const x = borderX(v);
    ensure(cm ? x >= 1 && x <= 6 : x >= 0.3 && x <= 3, 'a sensible width');
    if (c) {
      const [A, B, C] = eqn(v);
      ensure(!isSquare(B * B - 4 * A * C), 'the quadratic does not factorise');
      ensure(!/\.\d*0$/.test(rounded(v, x)), 'no trailing zero');
      // The other root, rounded, is a listed mistake: it must not be on a rounding boundary either.
      rounded(v, -borderNeg(v));
      return v;
    }
    // Without a calculator: L + W a multiple of 4 and P a multiple of 4, so x² + 2sx − k = 0.
    ensure((L + W) % 4 === 0 && P % 4 === 0, 'completing the square without fractions');
    const a = aOf(v);
    ensure(!isSquare(a) && a <= 200, 'a surd answer');
    if (level === 'stretch') ensure(L > W, 'a longer side');
    return v;
  },

  validate(v) {
    if (v.kind === 'ball') return v.H > v.c0 ? [] : ['above the starting height'];
    return v.L >= v.W && v.P > 0 ? [] : ['dimensions'];
  },

  render(v) {
    if (v.kind === 'ball') {
      const start = v.c0 === 0 ? 'is kicked straight up from the ground' : `is thrown straight up from a point ${v.c0} m above the ground`;
      return {
        stem: [
          text(`A ball ${start}.`),
          text(`The height, $h$ metres, of the ball $t$ seconds later is given by $h = ${heightTex(v)}$`),
        ],
        parts: [single(5, text(`Work out the length of time for which the ball is more than ${v.H} m above the ground.`), text('Give your answer correct to 2 decimal places.'))],
      };
    }
    const c = CONTEXTS[v.ctx];
    const u = unitWord(v);
    const fig = diagram({
      type: 'figure',
      // The border is drawn wide enough for the inner side labels; the dashed mark shows its width x.
      points: { _A: [0, 0], _B: [2, 0], _C: [2, 1.4], _D: [0, 1.4], _E: [0.45, 0.45], _F: [1.55, 0.45], _G: [1.55, 0.95], _H: [0.45, 0.95], _P: [1.78, 0], _Q: [1.78, 0.45] },
      segments: [['_A', '_B'], ['_B', '_C'], ['_C', '_D'], ['_D', '_A'], ['_E', '_F'], ['_F', '_G'], ['_G', '_H'], ['_H', '_E']],
      dashed: [['_P', '_Q']],
      edgeLabels: [{ a: '_H', b: '_G', text: `${v.L} ${u}` }, { a: '_G', b: '_F', text: `${v.W} ${u}` }, { a: '_P', b: '_Q', text: 'x' }],
      notAccurate: true,
    });
    const area =
      v.rel === 'given' ? `The area of the ${c.border} is ${int(v.P)} ${u}²` : v.rel === 'equal' ? `The area of the ${c.border} is the same as the area of the ${c.inner}.` : `The area of the ${c.border} is half the area of the ${c.inner}.`;
    const stem = [text(c.intro.replace('{L}', String(v.L)).replace('{W}', String(v.W))), text(c.around), fig, text(area)];
    if (v.level === 'foundational') {
      return {
        stem,
        parts: v.calc
          ? [part('a', 2, text(`Show that $${polyTex(eqn(v))} = 0$`)), part('b', 3, text(`Work out the value of $x$.`), text('Give your answer correct to 2 decimal places.'))]
          : [part('a', 2, text(`Show that $${polyTex([1, 2 * sOf(v), -v.P / 4])} = 0$`)), part('b', 3, text('By completing the square, find the value of $x$.'), text('Give your answer in the form $\\sqrt{a} - b$, where $a$ and $b$ are integers.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem,
        parts: [single(5, text(`Work out the width of the ${c.border}.`), text(v.calc ? 'Give your answer correct to 3 significant figures.' : 'Give your answer in the form $\\sqrt{a} - b$, where $a$ and $b$ are integers.'))],
      };
    }
    return {
      stem,
      parts: [single(5, text(`Find the length of the longer side of the outside edge of the ${c.border}.`), text('Give your answer in the form $p + q\\sqrt{r}$, where $p$, $q$ and $r$ are integers and $r$ is as small as possible.'))],
    };
  },

  answer(v) {
    if (v.kind === 'ball') return [{ text: `${roundFloatDp(ballT(v), 2)} seconds` }];
    const u = unitWord(v);
    if (v.calc) {
      const x = `${rounded(v, borderX(v))} ${u}`;
      return v.level === 'foundational' ? [{ text: `$${polyTex(eqn(v))} = 0$` }, { text: `$x = ${rounded(v, borderX(v))}$` }] : [{ text: x }];
    }
    const xs = `${sqrtTex(aOf(v))} - ${sOf(v)}`;
    if (v.level === 'foundational') return [{ text: `$${polyTex([1, 2 * sOf(v), -v.P / 4])} = 0$` }, { text: `$x = ${xs}$` }];
    if (v.level === 'core') return [{ text: `$${xs}$ ${u}` }];
    return [{ text: `$${outerTex(v)}$ ${u}` }];
  },

  markScheme(v) {
    if (v.kind === 'ball') {
      const k = v.H - v.c0;
      const D = v.u * v.u - 20 * k;
      const [t1, t2] = ballTimes(v);
      return [
        [
          step('P1', `$${heightTex(v)} = ${v.H}$, so $${polyTex([5, -v.u, k], 't')} = 0$`, `Set the height equal to ${v.H} and collect everything on one side.`),
          step('P1', `$t = \\frac{${v.u} \\pm \\sqrt{${v.u}^2 - 4 \\times 5 \\times ${k}}}{2 \\times 5} = \\frac{${v.u} \\pm \\sqrt{${D}}}{10}$`, `Quadratic formula with a = 5, b = −${v.u}, c = ${k}.`),
          step('A1', `t = ${roundFloatSf(t1, 4)}… and t = ${roundFloatSf(t2, 4)}…`, `Both times are positive: the ball passes ${v.H} m on the way up and again on the way down.`),
          step('P1', `${roundFloatSf(t2, 4)}… − ${roundFloatSf(t1, 4)}…`, 'It is above that height between the two times: subtract.'),
          step('A1', `${roundFloatDp(ballT(v), 2)} seconds`, 'Round to 2 decimal places at the end.'),
        ],
      ];
    }
    const c = CONTEXTS[v.ctx];
    const S = v.L + v.W;
    const target = v.rel === 'given' ? `${v.P}` : v.rel === 'equal' ? `${v.L} \\times ${v.W}` : `\\frac{1}{2} \\times ${v.L} \\times ${v.W}`;
    const form = `$(${v.L} + 2x)(${v.W} + 2x) - ${v.L * v.W} = ${target}$`;
    const formNote = `The outside edge is ${v.L} + 2x by ${v.W} + 2x: the ${c.border} adds x at both ends. Take away the ${c.inner} to leave the ${c.border}.`;
    const expand = `$${v.L * v.W} + ${2 * S}x + 4x^2 - ${v.L * v.W} = ${v.P}$`;
    if (v.calc) {
      const [A, B, C] = eqn(v);
      const D = B * B - 4 * A * C;
      const x = borderX(v);
      const neg = borderNeg(v);
      const tidy = step(v.level === 'foundational' ? 'A1' : 'P1', `${expand}, so $${polyTex([A, B, C])} = 0$`, A === 4 ? 'Expand, then collect everything on one side.' : `Expand, collect everything on one side, then divide by ${4 / A}.`);
      const solve = [
        step('M1', `$x = \\frac{-${B} \\pm \\sqrt{${B}^2 - 4 \\times ${A} \\times (${C})}}{2 \\times ${A}} = \\frac{-${B} \\pm \\sqrt{${D}}}{${2 * A}}$`, `Quadratic formula with a = ${A}, b = ${B}, c = ${C}.`.replace(/-/g, '−')),
        step('M1', `x = ${roundFloatSf(x, 4)}… or x = −${roundFloatSf(-neg, 4)}…`, 'Work out both solutions. Reject the negative one: a width cannot be negative.'),
        step('A1', `${rounded(v, x)} ${unitWord(v)}`, v.level === 'core' ? 'Round to 3 significant figures at the end.' : 'Round to 2 decimal places at the end.'),
      ];
      if (v.level === 'foundational') return [[step('M1', form, formNote), tidy], solve];
      return [[step('P1', form, formNote), tidy, ...solve]];
    }
    const s = sOf(v);
    const k = v.P / 4;
    const a = aOf(v);
    const xs = `${sqrtTex(a)} - ${s}`;
    const form4 = step(v.level === 'foundational' ? 'A1' : 'P1', `${expand}, so $4x^2 + ${2 * S}x - ${v.P} = 0$, then $${polyTex([1, 2 * s, -k])} = 0$`, 'Expand, collect everything on one side, then divide every term by 4.');
    const square = step('M1', `$(x + ${s})^2 - ${s * s} - ${k} = 0$, so $(x + ${s})^2 = ${a}$`, `Halve the ${2 * s} to get ${s}, and take away ${s}² = ${s * s} to complete the square.`);
    if (v.level === 'foundational') return [[step('M1', form, formNote), form4], [square, step('M1', `$x + ${s} = \\pm ${sqrtTex(a)}$`, 'Square root both sides: there are two square roots, + and −.'), step('A1', `$x = ${xs}$`, 'Reject the negative solution: a width cannot be negative.')]];
    if (v.level === 'core') return [[step('P1', form, formNote), form4, square, step('M1', `$x + ${s} = \\pm ${sqrtTex(a)}$`, 'Square root both sides: there are two square roots, + and −.'), step('A1', `$x = ${xs}$`, 'Reject the negative solution: a width cannot be negative.')]];
    const [t, r] = surd(a);
    const o = outer(v);
    return [
      [
        step('P1', form, formNote),
        form4,
        step('P1', `$(x + ${s})^2 = ${a}$, so $x = ${xs}$`, 'Complete the square. Reject the negative solution: a width cannot be negative.'),
        step('P1', `$${v.L} + 2(${xs}) = ${v.L - 2 * s} + 2${sqrtTex(a)}$`, `The longer outside edge is ${v.L} + 2x.`),
        step('A1', `$${outerTex(v)}$ ${unitWord(v)}`, t > 1 ? `$\\sqrt{${a}} = \\sqrt{${t * t}} \\times \\sqrt{${r}} = ${t}\\sqrt{${r}}$, so $2\\sqrt{${a}} = ${o.q}\\sqrt{${r}}$` : `${a} has no square factor, so $\\sqrt{${a}}$ cannot be simplified.`),
      ],
    ];
  },

  mistakes(v) {
    if (!v.calc) return [];
    if (v.kind === 'ball') {
      const [t1, t2] = ballTimes(v);
      const r2 = (x: number) => Math.round(x * 100) / 100;
      const out: Mistake[] = [
        { value: r2(t2), say: `That is a time when the ball is exactly ${v.H} m high. It is above that height between two such times: find both and use them.` },
        { value: r2(t1), say: `That is a time when the ball is exactly ${v.H} m high. It is above that height between two such times: find both and use them.` },
      ];
      if (v.c0 > 0 && v.u * v.u - 20 * v.H > 0) out.push({ value: r2(Math.sqrt(v.u * v.u - 20 * v.H) / 5), say: `Check your equation: the height formula has a constant term, $${v.c0}$, which must stay in when you set it equal to ${v.H}.` });
      return out;
    }
    const c = CONTEXTS[v.ctx];
    const part = v.level === 'foundational' ? 1 : 0;
    const S = v.L + v.W;
    const [A, B, C] = eqn(v);
    const out: Mistake[] = [
      { part, value: -roundedNum(v, -borderNeg(v)), say: 'That is the negative solution of the equation. A width cannot be negative: which solution fits the problem?' },
      { part, value: roundedNum(v, (-B + Math.sqrt(B * B - 4 * A * C)) / A), say: 'Check the quadratic formula: the whole of the top is divided by $2a$, not by $a$.' },
      { part, value: roundedNum(v, (-S + Math.sqrt(S * S + 4 * v.P)) / 2), say: `The ${c.border} goes all the way round, so the length and the width each grow by $2x$, not by $x$.` },
    ];
    if (v.rel === 'given' && v.P > v.L * v.W) {
      const y = (-S + Math.sqrt(S * S - 4 * (v.L * v.W - v.P))) / 4;
      out.push({ part, value: roundedNum(v, y), say: `${int(v.P)} ${unitWord(v)}² is the area of the ${c.border} only, not of the whole outer rectangle. Take the ${c.inner} away from the outer rectangle.` });
    }
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const bisect = (f: (x: number) => number, lo: number, hi: number) => {
      for (let i = 0; i < 200; i++) {
        const mid = (lo + hi) / 2;
        if (f(lo) * f(mid) <= 0) hi = mid;
        else lo = mid;
      }
      return (lo + hi) / 2;
    };
    const shown = (t: string) => parseFloat(t.replace(/[^\d.]/g, ''));
    if (v.kind === 'ball') {
      // Height minus H: up through zero, then back down through zero.
      const f = (t: number) => v.c0 + v.u * t - 5 * t * t - v.H;
      const peak = v.u / 10;
      const T = bisect(f, peak, 100) - bisect(f, 0, peak);
      if (Math.abs(shown(answers[0].text) - T) > 0.005 + 1e-9) p.push('time above the height');
      return p;
    }
    // The border's area as a function of its width.
    const area = (x: number) => (v.L + 2 * x) * (v.W + 2 * x) - v.L * v.W;
    const want = v.rel === 'given' ? v.P : v.rel === 'equal' ? v.L * v.W : (v.L * v.W) / 2;
    if (want !== v.P) p.push('area relation');
    const last = answers[answers.length - 1].text;
    if (v.level === 'foundational') {
      // The equation shown is a multiple of area(x) − P.
      const co = polyCoeffs(answers[0].text.replace(/\$/g, '').replace(/ = 0$/, ''));
      const ratio = (area(1) - v.P) / (co[0] + co[1] + co[2]);
      for (const x of [0, 2, 5]) if (Math.abs((area(x) - v.P) - ratio * (co[0] * x * x + co[1] * x + co[2])) > 1e-9) p.push('equation');
    }
    if (v.calc) {
      const x = bisect((t) => area(t) - v.P, 0, 100);
      const tol = v.level === 'core' ? 0.5 * 10 ** (Math.floor(Math.log10(x)) - 2) : 0.005;
      if (Math.abs(shown(last) - x) > tol + 1e-9) p.push('width');
      return p;
    }
    if (v.level !== 'stretch') {
      // x = √a − b: substitute into 4x² + 2(L + W)x = P exactly. x² = a + b² − 2b√a.
      const m = /\\sqrt\{(\d+)\} - (\d+)/.exec(last);
      if (!m) return ['format'];
      const [a, b] = [Number(m[1]), Number(m[2])];
      const surdPart = -8 * b + 2 * (v.L + v.W);
      const ratPart = 4 * (a + b * b) - 2 * (v.L + v.W) * b;
      if (surdPart !== 0 || ratPart !== v.P || Math.sqrt(a) <= b) p.push('surd width');
      return p;
    }
    // Outer length p + q√r: the outer rectangle is (p + q√r) by (p + q√r − (L − W)); its area minus L × W is P.
    const m = /(\d+) \+ (\d+)\\sqrt\{(\d+)\}/.exec(last);
    if (!m) return ['format'];
    const [P0, q, r] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const d = v.L - v.W;
    const surdPart = q * (2 * P0 - d);
    const ratPart = P0 * (P0 - d) + q * q * r;
    if (surdPart !== 0 || ratPart !== v.P + v.L * v.W) p.push('outer length');
    if (surd(r)[0] !== 1) p.push('r not as small as possible');
    return p;
  },

  key: (v) => (v.kind === 'ball' ? `ball|${v.c0}|${v.u}|${v.H}` : `${v.calc}|${v.L}|${v.W}|${v.P}`),
});
