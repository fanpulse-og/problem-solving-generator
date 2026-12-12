import { defineTemplate, type Mistake } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, step, text } from '../../engine/blocks';
import { dec, ensure, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { surd } from '../../engine/pure';

/**
 * Rationalising denominators, from a/√n to a/(b ± √c), and using it in
 * shapes. Practice: a/√n = k√m with n not square-free (so the surd must be
 * simplified as well), then a/(b + √c) = p + q√c, finding the integers.
 * Apply: a rectangle's area and its length (b ± √c) give its width, which
 * needs the conjugate, then its perimeter. Extend: a right-angled triangle
 * with shorter sides (p + √q) and (p − √q): its area, the exact hypotenuse,
 * and tan of an angle rationalised into the form r + s√q.
 *
 * Different from num-surds, which simplifies √n, expands (a + √b)(a − √b) for
 * an area and rationalises only k/√m: here every question needs the
 * conjugate (b − √c) or a simplified surd in the denominator. check() works
 * in floating point from the original fractions.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  // foundational (a): a/√n = k√m, where n = s²m
  a: number;
  s: number;
  m: number;
  // foundational (b): A/(b + sg√c); core: area A, length b + sg√c
  A: number;
  b: number;
  c: number;
  sg: 1 | -1;
  ctx: number;
  // stretch: sides p + √q and p − √q
  p: number;
  q: number;
  atC: boolean; // stretch: tan BCA rather than tan BAC
}

const CONTEXTS = [
  { thing: 'rectangular tile', unit: 'cm' },
  { thing: 'rectangular photo', unit: 'cm' },
  { thing: 'rectangular garden', unit: 'm' },
  { thing: 'rectangular sheet of card', unit: 'cm' },
];
const SQUAREFREE = [2, 3, 5, 6, 7, 10, 11, 13];

/** r + s√c in KaTeX: "8 - 4\sqrt{3}", "\sqrt{3}", "-2\sqrt{5}". */
function surdTex(r: number, s: number, c: number): string {
  const body = (k: number) => `${Math.abs(k) === 1 ? '' : Math.abs(k)}\\sqrt{${c}}`;
  if (s === 0) return `${r}`;
  if (r === 0) return `${s < 0 ? '-' : ''}${body(s)}`;
  return `${r} ${s < 0 ? '-' : '+'} ${body(s)}`;
}
/** The same for a diagram label: "(2 + √3) cm". */
const surdText = (r: number, s: number, c: number) => surdTex(r, s, c).replace(/\\sqrt\{(\d+)\}/g, '√$1').replace(/-/g, '−');
const D = (v: V) => v.b * v.b - v.c;
/** A/(b + sg√c) = j(b − sg√c), with j = A / (b² − c). */
const conj = (v: V): [number, number] => [(v.A * v.b) / D(v), (-v.sg * v.A) / D(v)];
const k = (v: V) => v.a / (v.s * v.m);
const n = (v: V) => v.s * v.s * v.m;
/** Stretch: tan BAC = (p − √q)/(p + √q) = r + s√q (tan BCA is its reciprocal, with s positive). */
const tanParts = (v: V): [number, number] => [(v.p * v.p + v.q) / (v.p * v.p - v.q), ((v.atC ? 2 : -2) * v.p) / (v.p * v.p - v.q)];
const angleName = (v: V) => (v.atC ? 'BCA' : 'BAC');
const areaQ = (v: V) => Q.of(v.p * v.p - v.q, 2);

export default defineTemplate<V>({
  id: 'num-rationalise',
  title: 'Rationalising denominators',
  strand: 'Number',
  subtopic: 'Indices & surds',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'geometry-chain', stretch: 'geometry-chain' },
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
    const p: string[] = [];
    if (v.level === 'stretch') {
      if (v.p * v.p <= v.q || surd(v.q)[0] !== 1) p.push('sides');
      if (!tanParts(v).every(Number.isInteger)) p.push('tan is not r + s√q with integers');
      return p;
    }
    if (surd(v.c)[0] !== 1 || surd(v.m)[0] !== 1) p.push('square-free surds');
    if (D(v) === 0 || !conj(v).every(Number.isInteger)) p.push('the conjugate gives integers');
    if (v.level === 'core' && !(conj(v)[0] + conj(v)[1] * Math.sqrt(v.c) > 0 && v.b + v.sg * Math.sqrt(v.c) > 0)) p.push('positive lengths');
    if (v.level === 'foundational' && !Number.isInteger(k(v))) p.push('k is an integer');
    return p;
  },

  render(v) {
    if (v.level === 'foundational') {
      return {
        stem: [],
        parts: [
          part('a', 2, text(`Given that $\\frac{${v.a}}{\\sqrt{${n(v)}}} = k\\sqrt{${v.m}}$, where $k$ is an integer, find the value of $k$.`)),
          part('b', 3, text(`Given that $\\frac{${v.A}}{${surdTex(v.b, v.sg, v.c)}} = p + q\\sqrt{${v.c}}$, where $p$ and $q$ are integers, find the value of $p$ and the value of $q$.`)),
        ],
      };
    }
    if (v.level === 'core') {
      const c = CONTEXTS[v.ctx];
      return {
        stem: [text(`A ${c.thing} has an area of ${v.A} ${c.unit}²`), text(`The length of the ${c.thing.replace('rectangular ', '')} is $(${surdTex(v.b, v.sg, v.c)})$ ${c.unit}.`)],
        parts: [
          part('a', 3, text(`Find the width of the ${c.thing.replace('rectangular ', '')}.`), text(`Give your answer in the form $p + q\\sqrt{${v.c}}$, where $p$ and $q$ are integers.`)),
          part('b', 2, text(`Find the perimeter of the ${c.thing.replace('rectangular ', '')}.`), text('Give your answer in its simplest form.')),
        ],
      };
    }
    const fig = diagram({
      type: 'figure',
      points: { A: [0, 3.2], B: [0, 0], C: [2.4, 0] },
      segments: [['A', 'B'], ['B', 'C'], ['C', 'A']],
      rightAngles: [{ at: 'B', from: 'A', to: 'C' }],
      edgeLabels: [{ a: 'A', b: 'B', text: `(${surdText(v.p, 1, v.q)}) cm` }, { a: 'B', b: 'C', text: `(${surdText(v.p, -1, v.q)}) cm` }],
      notAccurate: true,
    });
    return {
      stem: [text('$ABC$ is a right-angled triangle.'), fig, text(`$AB = (${surdTex(v.p, 1, v.q)})$ cm and $BC = (${surdTex(v.p, -1, v.q)})$ cm.`)],
      parts: [
        part('a', 2, text('Work out the area of the triangle.')),
        part('b', 2, text('Work out the exact length of $AC$.'), text('Give your answer as a surd in its simplest form.')),
        part('c', 3, text(`Find the exact value of $\\tan ${angleName(v)}$`), text(`Give your answer in the form $r + s\\sqrt{${v.q}}$, where $r$ and $s$ are integers.`)),
      ],
    };
  },

  answer(v) {
    if (v.level === 'foundational') {
      const [p, q] = conj(v);
      return [{ text: `$k = ${k(v)}$` }, { text: `$p = ${p}$, $q = ${q}$` }];
    }
    if (v.level === 'core') {
      const u = CONTEXTS[v.ctx].unit;
      const [p, q] = conj(v);
      return [{ text: `$(${surdTex(p, q, v.c)})$ ${u}` }, { text: `$(${surdTex(2 * (v.b + p), 2 * (v.sg + q), v.c)})$ ${u}` }];
    }
    const [o, i] = surd(2 * v.p * v.p + 2 * v.q);
    const [r, s] = tanParts(v);
    return [{ text: `${dec(areaQ(v))} cm²` }, { text: `${i === 1 ? o : `$${o === 1 ? '' : o}\\sqrt{${i}}$`} cm` }, { text: `$${surdTex(r, s, v.q)}$` }];
  },

  markScheme(v) {
    if (v.level === 'foundational') {
      const [p, q] = conj(v);
      const N = n(v);
      const simplify = v.s > 1 ? `$\\sqrt{${N}} = ${v.s}\\sqrt{${v.m}}$, so $\\frac{${v.a}}{${v.s}\\sqrt{${v.m}}} = \\frac{${v.a / v.s}}{\\sqrt{${v.m}}} = \\frac{${v.a / v.s}\\sqrt{${v.m}}}{${v.m}}$` : `$\\frac{${v.a}}{\\sqrt{${v.m}}} \\times \\frac{\\sqrt{${v.m}}}{\\sqrt{${v.m}}} = \\frac{${v.a}\\sqrt{${v.m}}}{${v.m}}$`;
      const lower = surdTex(v.b, -v.sg, v.c);
      return [
        [step('M1', simplify, v.s > 1 ? `Simplify the surd first: $${N} = ${v.s * v.s} \\times ${v.m}$. Then multiply the top and the bottom by $\\sqrt{${v.m}}$.` : `Multiply the top and the bottom by $\\sqrt{${v.m}}$: $\\sqrt{${v.m}} \\times \\sqrt{${v.m}} = ${v.m}$.`), step('A1', `$k = ${k(v)}$`, `${v.a / v.s} ÷ ${v.m} = ${k(v)}.`)],
        [
          step('M1', `$\\frac{${v.A}}{${surdTex(v.b, v.sg, v.c)}} \\times \\frac{${lower}}{${lower}}$`, `Multiply the top and the bottom by $${lower}$: the same numbers with the opposite sign in the middle.`),
          step('M1', `$(${surdTex(v.b, v.sg, v.c)})(${lower}) = ${v.b * v.b} - ${v.c} = ${D(v)}$`, 'The surd terms cancel, leaving a whole number underneath.'),
          step('A1', `$\\frac{${v.A === 1 ? '' : v.A}(${lower})}{${D(v)}} = ${surdTex(p, q, v.c)}$, so $p = ${p}$, $q = ${q}$`, D(v) === 1 ? 'Dividing by 1 changes nothing: multiply out the bracket.' : `Divide both terms by ${D(v)}.`.replace('-', '−')),
        ],
      ];
    }
    if (v.level === 'core') {
      const c = CONTEXTS[v.ctx];
      const [p, q] = conj(v);
      const L = surdTex(v.b, v.sg, v.c);
      const lower = surdTex(v.b, -v.sg, v.c);
      return [
        [
          step('M1', `width $= \\frac{${v.A}}{${L}}$`, 'Area = length × width, so width = area ÷ length.'),
          step('M1', `$\\frac{${v.A}}{${L}} \\times \\frac{${lower}}{${lower}} = \\frac{${v.A}(${lower})}{${v.b * v.b} - ${v.c}}$`, `Multiply the top and the bottom by $${lower}$ to rationalise the denominator.`),
          step('A1', `$\\frac{${v.A}(${lower})}{${D(v)}} = ${surdTex(p, q, v.c)}$`, D(v) === 1 ? 'The bottom is 1, so multiply out the bracket.' : `Divide by ${D(v)}, then multiply out the bracket.`),
        ],
        [
          step('M1', `$2(${L}) + 2(${surdTex(p, q, v.c)})$`, 'The perimeter is two lengths and two widths.'),
          step('A1', `$${surdTex(2 * (v.b + p), 2 * (v.sg + q), v.c)}$ ${c.unit}`, 'Collect the whole numbers and the surds separately.'),
        ],
      ];
    }
    const pp = v.p * v.p;
    const [o, i] = surd(2 * pp + 2 * v.q);
    const [r, s] = tanParts(v);
    const AB = surdTex(v.p, 1, v.q);
    const BC = surdTex(v.p, -1, v.q);
    const hyp = i === 1 ? `${o}` : `${o === 1 ? '' : o}\\sqrt{${i}}`;
    return [
      [step('M1', `$\\frac{1}{2}(${AB})(${BC})$`, 'Area of a right-angled triangle = ½ × the two shorter sides.'), step('A1', `$\\frac{1}{2}(${pp} - ${v.q}) = ${dec(areaQ(v))}$`, `The surd terms cancel: $(p + \\sqrt{q})(p - \\sqrt{q}) = p^2 - q$.`)],
      [
        step('M1', `$(${AB})^2 + (${BC})^2 = (${pp + v.q} + ${2 * v.p}\\sqrt{${v.q}}) + (${pp + v.q} - ${2 * v.p}\\sqrt{${v.q}}) = ${2 * pp + 2 * v.q}$`, 'Pythagoras. Expand each square carefully: the surd terms cancel.'),
        step('A1', `$AC = \\sqrt{${2 * pp + 2 * v.q}} = ${hyp}$`, o > 1 ? `$${2 * pp + 2 * v.q} = ${o * o} \\times ${i}$` : `${2 * pp + 2 * v.q} has no square factor.`),
      ],
      [
        v.atC
          ? step('M1', `$\\tan BCA = \\frac{${AB}}{${BC}}$`, 'tan = opposite ÷ adjacent. From C, AB is opposite and BC is adjacent.')
          : step('M1', `$\\tan BAC = \\frac{${BC}}{${AB}}$`, 'tan = opposite ÷ adjacent. From A, BC is opposite and AB is adjacent.'),
        step('M1', `$\\frac{(${v.atC ? AB : BC})(${v.atC ? AB : BC})}{(${AB})(${BC})} = \\frac{${pp + v.q} ${v.atC ? '+' : '-'} ${2 * v.p}\\sqrt{${v.q}}}{${pp - v.q}}$`, `Multiply the top and the bottom by $${v.atC ? AB : BC}$, the bottom's conjugate.`),
        step('A1', `$${surdTex(r, s, v.q)}$`, pp - v.q === 1 ? 'The bottom is 1.' : `Divide both terms by ${pp - v.q}.`),
      ],
    ];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    if (v.level === 'foundational') {
      if (v.s > 1) {
        out.push({ part: 0, value: v.a / v.s, say: `You have simplified $\\sqrt{${n(v)}}$, but the denominator still has a surd. Multiply the top and the bottom by $\\sqrt{${v.m}}$.` });
        out.push({ part: 0, value: v.a / n(v), say: `$\\frac{${v.a}\\sqrt{${n(v)}}}{${n(v)}}$ is right, but $\\sqrt{${n(v)}}$ is not $\\sqrt{${v.m}}$: simplify it to $${v.s}\\sqrt{${v.m}}$.` });
      }
      out.push({ part: 0, value: v.a, say: `Multiplying the top and the bottom by $\\sqrt{${v.m}}$ leaves ${v.m} on the bottom: you still need to divide by it.` });
      const [p, q] = conj(v);
      out.push({ part: 1, value: [p, -q], say: 'Check the sign of $q$. Multiplying out the bracket on the top, the surd term keeps the sign it has in the bracket.' });
      if (D(v) !== 1) out.push({ part: 1, value: [v.A * v.b, -v.sg * v.A], say: `That is the top of the fraction. Now divide it by the bottom, ${v.b}² − ${v.c} = ${D(v)}.` });
      const E = v.b * v.b + v.c;
      out.push({ part: 1, value: [(v.A * v.b) / E, (-v.sg * v.A) / E], say: `Check the bottom: $\\sqrt{${v.c}} \\times \\sqrt{${v.c}} = ${v.c}$, and the two middle terms have opposite signs, so it is ${v.b}² − ${v.c}.` });
      return out;
    }
    if (v.level === 'stretch') {
      const pp = v.p * v.p;
      out.push({ part: 0, value: pp - v.q, say: 'That is the two shorter sides multiplied. The area of a triangle is half of that.' });
      out.push({ part: 0, value: (pp + v.q) / 2, say: `Check the expansion: $\\sqrt{${v.q}} \\times (-\\sqrt{${v.q}}) = -${v.q}$.` });
    }
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    /** Read "r + s√c" (or "k√c", or a number) from an answer as a decimal. */
    const read = (t: string) => {
      const x = t.replace(/\$|\(|\)|cm²|cm|m/g, '').replace(/\s/g, '');
      const m = /^(?:(-?\d+)([+-]))?(-?\d*)\\sqrt\{(\d+)\}$/.exec(x);
      if (!m) return Number(x);
      const r = m[1] ? Number(m[1]) : 0;
      const coef = m[3] === '' ? 1 : m[3] === '-' ? -1 : Number(m[3]);
      return r + (m[2] === '-' ? -1 : 1) * coef * Math.sqrt(Number(m[4]));
    };
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));
    const nums = (t: string) => (t.match(/-?\d+/g) ?? []).map(Number);
    if (v.level === 'foundational') {
      const kk = nums(answers[0].text)[0];
      if (!close(kk * Math.sqrt(v.m), v.a / Math.sqrt(n(v)))) p.push('k');
      const [pp, qq] = nums(answers[1].text);
      if (!close(pp + qq * Math.sqrt(v.c), v.A / (v.b + v.sg * Math.sqrt(v.c)))) p.push('p and q');
      return p;
    }
    if (v.level === 'core') {
      const L = v.b + v.sg * Math.sqrt(v.c);
      const W = read(answers[0].text);
      if (!close(L * W, v.A)) p.push('width');
      if (!close(read(answers[1].text), 2 * (L + W))) p.push('perimeter');
      return p;
    }
    const AB = v.p + Math.sqrt(v.q);
    const BC = v.p - Math.sqrt(v.q);
    if (!close(Number(answers[0].text.replace(/[^\d.]/g, '')), (AB * BC) / 2)) p.push('area');
    if (!close(read(answers[1].text), Math.hypot(AB, BC))) p.push('hypotenuse');
    if (!close(read(answers[2].text), v.atC ? AB / BC : BC / AB)) p.push('tan');
    return p;
  },

  key: (v) => (v.level === 'stretch' ? `${v.p}|${v.q}|${v.atC}` : `${v.a}|${v.s}|${v.m}|${v.A}|${v.b}|${v.c}|${v.sg}`),
});

function generateOnce(rng: Rng, level: V['level']): V {
  const base: V = { level, a: 0, s: 1, m: 2, A: 0, b: 0, c: 2, sg: 1, ctx: 0, p: 0, q: 0, atC: false };
  if (level === 'stretch') {
    // Sides p ± √q whose tan comes out as r + s√q with whole numbers: p² − q divides p² + q and 2p.
    const pairs: [number, number][] = [];
    for (let p = 2; p <= 7; p++)
      for (let q = 2; q < p * p; q++) {
        const d = p * p - q;
        if (surd(q)[0] === 1 && (p * p + q) % d === 0 && (2 * p) % d === 0 && p - Math.sqrt(q) >= 0.5) pairs.push([p, q]);
      }
    const [p, q] = rng.pick(pairs);
    return { ...base, p, q, atC: rng.chance(0.5) };
  }
  const c = rng.pick(SQUAREFREE.slice(0, 6));
  const b = rng.int(level === 'core' ? 2 : 1, 6);
  const d = b * b - c;
  ensure(d !== 0 && Math.abs(d) <= 12, 'a small denominator');
  const sg = level === 'core' ? rng.pick([1, -1] as const) : rng.pick([1, -1] as const);
  if (level === 'core') ensure(d > 0, 'a positive width');
  const j = rng.int(level === 'core' ? 2 : 1, 4) * (d < 0 ? -1 : 1);
  const A = j * d;
  ensure(A > 0, 'a positive numerator');
  if (level === 'core') {
    return { ...base, A, b, c, sg, ctx: rng.int(0, CONTEXTS.length - 1) };
  }
  const m = rng.pick([2, 3, 5, 6, 7]);
  const s = rng.int(1, 3);
  const kk = rng.int(2, 9);
  ensure(s * s * m <= 75, 'a manageable surd');
  ensure(m !== c || s > 1, 'two different surds');
  return { ...base, a: kk * s * m, s, m, A, b, c, sg };
}
