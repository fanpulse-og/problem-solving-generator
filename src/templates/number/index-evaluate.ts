import { defineTemplate, type Mistake } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, step, text } from '../../engine/blocks';
import { dec, ensure, fracTex, Reject } from '../../engine/format';
import { gcdInt, Q } from '../../engine/rational';

/**
 * Working out the value of negative and fractional powers without a
 * calculator, and using that to compare numbers. Practice evaluates three
 * powers: a negative whole-number power (of a whole number or a fraction), a
 * fractional power, and a negative fractional power of a decimal such as
 * 0.04^(−3/2). Apply puts four powers in order of size, then finds x in a
 * single equation such as 8^x = 1/32. Extend uses P^t = k (t not a whole
 * number) to find the value of something like 9^(t + 1), then decides which of
 * two close negative fractional powers is larger.
 *
 * Different from num-index-equations, which simplifies products of powers to
 * one power and solves equations with x on both sides (or two equations).
 * Every power is built from its root, so each value is exact. check() works
 * in floating point with Math.pow, a different route from the exact roots.
 */
type Form = 'int' | 'frac' | 'dec';
interface Pow {
  rn: number; // the root r = rn / rd, so the base is r^q and the value is r^p
  rd: number;
  p: number;
  q: number;
  form: Form; // how the base is written
}
interface V {
  level: 'foundational' | 'core' | 'stretch';
  items: Pow[]; // foundational: three; core: four to order; stretch: two to compare
  P: number; // core: a^x = P^w with a = P^u; stretch: P^t = k
  u: number;
  w: number;
  k: number;
  m: number; // stretch: (P^m)^(t + s)
  s: number;
}

const rootQ = (x: Pow) => Q.of(x.rn, x.rd);
const baseQ = (x: Pow) => rootQ(x).pow(x.q);
const valueQ = (x: Pow) => rootQ(x).pow(x.p);
function baseTex(x: Pow): string {
  const b = baseQ(x);
  if (x.form === 'dec') return dec(b);
  if (x.form === 'frac') return `\\left(${fracTex(b)}\\right)`;
  return `${b.n}`;
}
const expTex = (p: number, q: number) => (q === 1 ? `${p}` : `${p < 0 ? '-' : ''}\\frac{${Math.abs(p)}}{${q}}`);
const powTex = (x: Pow) => `${baseTex(x)}^{${expTex(x.p, x.q)}}`;
const valTex = (x: Pow) => fracTex(valueQ(x));
const num = (q: Q) => Number(q.n) / Number(q.d);
/** P^w as a number: 32 or 1/27. */
const pw = (P: number, w: number) => Q.of(P).pow(w);

/** A random power of the given kind. */
function makePow(rng: Rng, kind: 'negInt' | 'fracNegInt' | 'posFrac' | 'negFrac' | 'decNegFrac' | 'zero'): Pow {
  if (kind === 'zero') return { rn: rng.int(2, 12), rd: 1, p: 0, q: 1, form: 'int' };
  if (kind === 'negInt') return { rn: rng.int(2, 10), rd: 1, p: -rng.int(1, 3), q: 1, form: 'int' };
  if (kind === 'fracNegInt') {
    const [a, b] = rng.sample([1, 2, 3, 4, 5], 2);
    return { rn: a, rd: b, p: -rng.int(1, 3), q: 1, form: 'frac' };
  }
  if (kind === 'decNegFrac') {
    const q = rng.pick([2, 2, 3]);
    const rn = q === 2 ? rng.int(1, 9) : rng.pick([1, 2, 3, 4, 5]);
    const p = -rng.pick(q === 2 ? [1, 3] : [1, 2]);
    const g = gcdInt(rn, 10);
    return { rn: rn / g, rd: 10 / g, p, q, form: 'dec' };
  }
  const q = rng.pick([2, 3, 4, 5]);
  const p = rng.int(1, 4) * (kind === 'negFrac' ? -1 : 1);
  return { rn: rng.int(2, q === 2 ? 11 : q === 3 ? 5 : 3), rd: 1, p, q, form: 'int' };
}

function goodPow(x: Pow): boolean {
  const b = baseQ(x);
  const v = valueQ(x);
  if (x.q > 1 && gcdInt(Math.abs(x.p), x.q) !== 1) return false;
  if (gcdInt(x.rn, x.rd) !== 1 || (x.form === 'frac' && x.rd === 1) || (x.rn === 1 && x.rd === 1)) return false;
  if (x.form === 'dec' && !(b.terminatesWithin(4) && b.lt(1))) return false;
  if (x.form === 'int' && !b.isInt()) return false;
  return b.n <= 1000n && b.d <= 10000n && v.n <= 1000n && v.d <= 1000n;
}

export default defineTemplate<V>({
  id: 'num-index-evaluate',
  title: 'Negative and fractional powers',
  strand: 'Number',
  subtopic: 'Indices & surds',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'decide' },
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
    if (v.items.some((x) => !goodPow(x))) p.push('a power with an awkward value');
    const vals = v.items.map((x) => valueQ(x).toString());
    if (new Set(vals).size !== vals.length) p.push('values must differ');
    return p;
  },

  render(v) {
    const [A, B, C] = v.items;
    if (v.level === 'foundational') {
      return {
        stem: [text('Work out the value of each of these.'), text('Give each answer as a whole number or a fraction.')],
        parts: [part('a', 1, text(`$${powTex(A)}$`)), part('b', 2, text(`$${powTex(B)}$`)), part('c', 2, text(`$${powTex(C)}$`))],
      };
    }
    if (v.level === 'core') {
      const a = Math.pow(v.P, v.u);
      return {
        stem: [],
        parts: [
          part('a', 3, text('Write these numbers in order of size, starting with the smallest.'), text(v.items.map((x) => `$${powTex(x)}$`).join(', '))),
          part('b', 2, text(`$${a}^x = ${fracTex(pw(v.P, v.w))}$`), text('Find the value of $x$.')),
        ],
      };
    }
    return {
      stem: [],
      parts: [
        part('a', 2, text(`Given that $${v.P}^t = ${v.k}$, work out the value of $${Math.pow(v.P, v.m)}^{t ${v.s > 0 ? '+' : '-'} 1}$`)),
        part('b', 3, text(`Which is larger, $${powTex(A)}$ or $${powTex(B)}$?`), text('You must show your working.')),
      ],
    };
  },

  answer(v) {
    if (v.level === 'foundational') return v.items.map((x) => ({ text: `$${valTex(x)}$` }));
    if (v.level === 'core') {
      const order = [...v.items].sort((x, y) => valueQ(x).cmp(valueQ(y)));
      return [{ text: order.map((x) => `$${powTex(x)}$`).join(', ') }, { text: `$x = ${fracTex(Q.of(v.w, v.u))}$` }];
    }
    const [A, B] = v.items;
    const [big, small] = valueQ(A).gt(valueQ(B)) ? [A, B] : [B, A];
    return [{ text: `$${fracTex(stretchValue(v))}$` }, { text: `$${powTex(big)}$, because $${powTex(big)} = ${valTex(big)}$ and $${powTex(small)} = ${valTex(small)}$` }];
  },

  markScheme(v) {
    if (v.level === 'foundational') {
      const [A, B, C] = v.items;
      return [[evalA(A)], evalSteps(B), evalSteps(C)];
    }
    if (v.level === 'core') {
      const order = [...v.items].sort((x, y) => valueQ(x).cmp(valueQ(y)));
      const a = Math.pow(v.P, v.u);
      const [e1, e2] = v.items.filter((x) => x.p !== 0);
      return [
        [
          step('M1', `$${powTex(e1)} = ${valTex(e1)}$ and $${powTex(e2)} = ${valTex(e2)}$`, 'Work out the value of each power: the bottom of a fraction power is a root, the top is a power, and a minus sign means "1 over".'),
          step('M1', v.items.map((x) => `$${valTex(x)}$`).join(', '), 'All four values. Anything to the power 0 is 1.'),
          step('A1', order.map((x) => `$${powTex(x)}$`).join(', '), 'Order the values, then write the numbers as they were given.'),
        ],
        [
          step('M1', `$(${v.P}^{${v.u}})^x = ${v.P}^{${v.w}}$, so $${v.u}x = ${v.w}$`, `Write both sides as powers of ${v.P}: $${a} = ${v.P}^{${v.u}}$ and $${fracTex(pw(v.P, v.w))} = ${v.P}^{${v.w}}$.`),
          step('A1', `$x = ${fracTex(Q.of(v.w, v.u))}$`, `Divide by ${v.u}.`),
        ],
      ];
    }
    const [A, B] = v.items;
    const [big, small] = valueQ(A).gt(valueQ(B)) ? [A, B] : [B, A];
    const base = Math.pow(v.P, v.m);
    return [
      [
        step('M1', `$${base}^{t ${v.s > 0 ? '+' : '-'} 1} = (${v.P}^t)^{${v.m}} ${v.s > 0 ? '\\times' : '\\div'} ${base} = ${v.k}^{${v.m}} ${v.s > 0 ? '\\times' : '\\div'} ${base}$`, `$${base} = ${v.P}^{${v.m}}$, so $${base}^t = (${v.P}^t)^{${v.m}}$. ${v.s > 0 ? 'Adding 1 to the power multiplies' : 'Taking 1 from the power divides'} by ${base}.`),
        step('A1', `$${fracTex(stretchValue(v))}$`, `$${v.k}^{${v.m}} = ${Math.pow(v.k, v.m)}$.`),
      ],
      [
        step('M1', `$${powTex(A)} = ${valTex(A)}$`, 'The bottom of the fraction power is a root, the top is a power, and the minus sign means "1 over".'),
        step('M1', `$${powTex(B)} = ${valTex(B)}$`, 'Work out the second number the same way.'),
        step('C1', `$${valTex(big)} > ${valTex(small)}$, so $${powTex(big)}$ is larger`, valueQ(A).lt(1) && valueQ(B).lt(1) ? 'With the same top, the fraction with the smaller bottom is larger.' : 'Compare the two values, then answer with the number as it was given.'),
      ],
    ];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    if (v.level === 'foundational') {
      const [A, B, C] = v.items;
      if (A.form === 'int') {
        out.push({ part: 0, value: -num(rootQ(A).pow(-A.p)), say: 'A negative power does not make the number negative: it means "1 over". Work out the positive power, then write 1 over it.' });
        out.push({ part: 0, value: A.rn * A.p, say: 'The power is not a multiplier. A negative power means "1 over" the positive power.' });
      } else {
        out.push({ part: 0, value: num(rootQ(A).pow(-A.p)), say: 'A negative power means "1 over": for a fraction, turn it upside down before you raise it to the power.' });
      }
      out.push({ part: 1, value: num(baseQ(B).mul(Q.of(B.p, B.q))), say: `A fraction power is not a multiplier. The bottom, ${B.q}, means a root; the top, ${B.p}, is a power.` });
      if (B.p !== 1) out.push({ part: 1, value: num(rootQ(B)), say: `That is only the root. Now raise it to the power ${B.p}.` });
      out.push({ part: 2, value: num(rootQ(C).pow(-C.p)), say: 'Check the minus sign in the power: it means "1 over", so the answer is the reciprocal of that.' });
      out.push({ part: 2, value: -num(valueQ(C)), say: 'A negative power does not make the number negative: it means "1 over".' });
      return out;
    }
    if (v.level === 'core') {
      const x = Q.of(v.w, v.u);
      out.push({ part: 1, value: -num(x), say: `Check the sign: $${fracTex(pw(v.P, v.w))} = ${v.P}^{${v.w}}$.` });
      out.push({ part: 1, value: v.w, say: `That is the power of ${v.P}. The left-hand side is $(${v.P}^{${v.u}})^x = ${v.P}^{${v.u}x}$, so $${v.u}x$ must equal ${v.w}.` });
      if (v.w !== 0) out.push({ part: 1, value: v.u / v.w, say: `Check which way round you divided: $${v.u}x = ${v.w}$.` });
      return out;
    }
    const base = Math.pow(v.P, v.m);
    const mult = v.s > 0 ? base : 1 / base;
    out.push({ part: 0, value: Math.pow(v.k, v.m), say: `That is $${base}^t$. The power is $t ${v.s > 0 ? '+' : '-'} 1$: ${v.s > 0 ? 'multiply by' : 'divide by'} ${base} as well.` });
    out.push({ part: 0, value: v.k * mult, say: `$${base}^t$ is not ${v.k}: $${base}^t = (${v.P}^t)^{${v.m}} = ${v.k}^{${v.m}}$.` });
    out.push({ part: 0, value: Math.pow(v.k + v.s, v.m), say: `$t ${v.s > 0 ? '+' : '-'} 1$ in the power does not mean ${v.k} ${v.s > 0 ? '+' : '−'} 1. Split the power: $${base}^{t ${v.s > 0 ? '+' : '-'} 1} = ${base}^t ${v.s > 0 ? '\\times' : '\\div'} ${base}$.` });
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const f = (x: Pow) => Math.pow(num(baseQ(x)), x.p / x.q);
    const read = (t: string) => {
      const m = /(-?)\\frac\{(\d+)\}\{(\d+)\}/.exec(t);
      if (m) return (m[1] ? -1 : 1) * (Number(m[2]) / Number(m[3]));
      return Number(/-?\d+(\.\d+)?/.exec(t.replace(/\$/g, ''))![0]);
    };
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));
    if (v.level === 'foundational') {
      v.items.forEach((x, i) => {
        if (!close(read(answers[i].text), f(x))) p.push(`part ${i}`);
      });
      return p;
    }
    if (v.level === 'core') {
      // The order shown, read back as powers and evaluated in floating point.
      const shown = answers[0].text.split(', ');
      const vals = shown.map((s) => f(v.items.find((x) => `$${powTex(x)}$` === s)!));
      if (shown.length !== v.items.length || vals.some((x, i) => i > 0 && !(x > vals[i - 1]))) p.push('order');
      const x = read(answers[1].text);
      if (!close(Math.pow(Math.pow(v.P, v.u), x), num(pw(v.P, v.w)))) p.push('x');
      return p;
    }
    // t from logarithms, then the expression directly.
    const t = Math.log(v.k) / Math.log(v.P);
    if (!close(read(answers[0].text), Math.pow(Math.pow(v.P, v.m), t + v.s))) p.push('value');
    const [A, B] = v.items;
    const larger = f(A) > f(B) ? A : B;
    if (!answers[1].text.startsWith(`$${powTex(larger)}$`)) p.push('larger');
    return p;
  },

  key: (v) => `${v.items.map((x) => `${x.rn}/${x.rd}^${x.p}/${x.q}${x.form}`).join(',')}|${v.P}|${v.u}|${v.w}|${v.k}|${v.m}|${v.s}`,
});

function stretchValue(v: V): Q {
  return Q.of(v.k).pow(v.m).mul(Q.of(v.P).pow(v.m * v.s));
}

/** One mark for a negative whole-number power. */
function evalA(x: Pow) {
  const n = -x.p;
  if (x.form === 'frac') {
    const flip = Q.of(1).div(rootQ(x));
    const flipTex = flip.isInt() ? fracTex(flip) : `\\left(${fracTex(flip)}\\right)`;
    return step('B1', `$${powTex(x)} = ${flipTex}^{${n}} = ${valTex(x)}$`, 'A negative power means "1 over": turn the fraction upside down, then use the positive power.');
  }
  return step('B1', `$${powTex(x)} = ${n === 1 ? '' : `\\frac{1}{${baseTex(x)}^{${n}}} = `}${valTex(x)}$`, 'A negative power means "1 over" the positive power.');
}

/** Two marks for a fractional power: the root, then the power (and "1 over"). */
function evalSteps(x: Pow) {
  const show = (q: Q) => (x.form === 'dec' ? dec(q) : fracTex(q));
  const root = rootQ(x);
  const rootStep = step('M1', `$\\sqrt${x.q === 2 ? '' : `[${x.q}]`}{${show(baseQ(x))}} = ${show(root)}$`, `The bottom of the fraction power, ${x.q}, means the ${x.q === 2 ? 'square' : x.q === 3 ? 'cube' : `${x.q}th`} root.`);
  const n = Math.abs(x.p);
  const powered = root.pow(n);
  if (x.p > 0) return [rootStep, step('A1', `$${show(root)}^{${n}} = ${show(powered)}$`, `Raise the root to the power ${n}.`)];
  const working = n === 1 ? `\\frac{1}{${show(root)}} = ${valTex(x)}` : `\\frac{1}{${show(root)}^{${n}}} = \\frac{1}{${show(powered)}} = ${valTex(x)}`;
  const note = `The minus sign means "1 over"${n === 1 ? '' : `, after raising to the power ${n}`}.${x.form === 'dec' ? ' Multiply the top and the bottom by a power of 10 to clear the decimal.' : ''}`;
  return [rootStep, step('A1', `$${working}$`, note)];
}

function generateOnce(rng: Rng, level: V['level']): V {
  const base: V = { level, items: [], P: 2, u: 1, w: 1, k: 1, m: 1, s: 1 };
  const good = (kind: Parameters<typeof makePow>[1]) => {
    const x = makePow(rng, kind);
    ensure(goodPow(x), 'a friendly power');
    return x;
  };
  if (level === 'foundational') {
    const A = good(rng.chance(0.5) ? 'negInt' : 'fracNegInt');
    const B = good('posFrac');
    ensure(B.p >= 2, 'a root and a power');
    const C = good('decNegFrac');
    return { ...base, items: [A, B, C] };
  }
  if (level === 'core') {
    const kinds = rng.shuffle(['negInt', 'posFrac', 'negFrac', rng.pick(['zero', 'fracNegInt', 'decNegFrac'] as const)] as const);
    const items = kinds.map((k) => good(k));
    ensure(new Set(items.map((x) => valueQ(x).toString())).size === 4, 'four different values');
    ensure(new Set(items.map((x) => baseQ(x).toString())).size === 4, 'four different bases');
    // Not simply ordered by the size of the base.
    const byValue = [...items].sort((x, y) => valueQ(x).cmp(valueQ(y)));
    const byBase = [...items].sort((x, y) => baseQ(x).cmp(baseQ(y)));
    ensure(byValue.some((x, i) => x !== byBase[i]), 'the order is not just the order of the bases');
    const P = rng.pick([2, 3, 5]);
    const u = rng.int(2, P === 2 ? 4 : P === 3 ? 3 : 2);
    const w = rng.int(-6, 6);
    ensure(w !== 0 && w % u !== 0, 'a fraction for x');
    ensure(Math.pow(P, Math.abs(w)) <= 729, 'a number small enough to recognise');
    return { ...base, items, P, u, w };
  }
  const P = rng.pick([2, 3, 5]);
  const m = rng.pick(P === 5 ? [2] : [2, 3]);
  const s = rng.pick([1, -1]);
  const k = rng.int(2, 7);
  ensure(![P, P * P].includes(k), 'k is not a power of P');
  const val = Q.of(k).pow(m).mul(Q.of(P).pow(m * s));
  ensure(val.n <= 5000n, 'a manageable value');
  // Two close negative fractional powers, both below 1.
  const A = good('negFrac');
  const B = good(rng.pick(['negFrac', 'negInt'] as const));
  ensure(A.q > 1, 'a fractional power');
  const a = valueQ(A);
  const b = valueQ(B);
  ensure(!a.eq(b) && a.lt(1) && b.lt(1), 'two different values below 1');
  const r = num(a) / num(b);
  ensure(r > 0.6 && r < 1 / 0.6, 'close enough to need working');
  return { ...base, items: [A, B], P, m, s, k };
}
