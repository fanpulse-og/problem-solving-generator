import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { Reject, ensure, frac, int, money, ratio } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';
import { gcdInt, lcmInt } from '../../engine/rational';
import { LINKED_RATIO_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 23 2H Q15 (green : orange = 2 : 3, orange : yellow = 1 : 5,
 * 280 sweets). Foundational has a shared middle term so no scaling is needed;
 * stretch gives a difference instead of the total.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** KS3 and Higher versions (see ALT). */
  e: Record<string, number>;
  who: string[];
  ctx: (typeof LINKED_RATIO_CONTEXTS)[number];
  p: number;
  q: number;
  r: number;
  s: number;
  unit: number;
}

function combined(v: Pick<V, 'p' | 'q' | 'r' | 's'>): [number, number, number] {
  const L = lcmInt(v.q, v.r);
  const c: [number, number, number] = [(v.p * L) / v.q, L, (v.s * L) / v.r];
  const g = gcdInt(gcdInt(c[0], c[1]), c[2]);
  return [c[0] / g, c[1] / g, c[2] / g];
}

export default defineTemplate<V>({
  id: 'ratio-linked',
  title: 'Linked ratios',
  strand: 'Ratio & Proportion',
  subtopic: 'Sharing in a ratio',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  calculator: 'either',

  generate({ rng, tier, level }) {
    const other = ALT[`${tier}.${level}`];
    if (other) return retry(() => other.gen(rng, { level, tier, e: {}, who: [], ctx: rng.pick(LINKED_RATIO_CONTEXTS), p: 0, q: 0, r: 0, s: 0, unit: 0 }));
    const ctx = rng.pick(LINKED_RATIO_CONTEXTS);
    const max = tier === 'KS3' ? 5 : 7;
    const coprimePair = () => {
      for (;;) {
        const a = rng.int(1, max);
        const b = rng.int(1, max);
        if (a !== b && gcdInt(a, b) === 1) return [a, b];
      }
    };
    const [p, q] = coprimePair();
    let [r, s] = coprimePair();
    if (level === 'foundational') {
      r = q;
      s = rng.int(1, max + 2);
      ensure(gcdInt(r, s) === 1 && s !== r, 'second ratio simplest form');
    } else {
      ensure(r !== q && lcmInt(q, r) > Math.max(q, r) - 0 && lcmInt(q, r) <= 30, 'needs scaling, but not huge');
    }
    const c = combined({ p, q, r, s });
    ensure(new Set(c).size === 3, 'three different amounts');
    const total = c[0] + c[1] + c[2];
    // Keep the total realistic for the context (a bouquet is not 360 flowers).
    const cap = Math.min(ctx.max, tier === 'KS3' ? 150 : 400);
    ensure(total * 2 <= cap, 'ratio too big for this context');
    const unit = rng.int(2, Math.max(2, Math.floor(cap / total)));
    const v: V = { level, tier, e: {}, who: [], ctx, p, q, r, s, unit };
    if (level === 'stretch') ensure(c[2] !== c[0], 'need a difference');
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'KS3' && v.level === 'stretch') return gcdInt(v.e.r, v.e.s) === 1 ? [] : ['ratio not simplest'];
    if (gcdInt(v.p, v.q) !== 1 || gcdInt(v.r, v.s) !== 1) p.push('given ratios not simplest');
    const c = combined(v);
    if (c[0] * v.q !== c[1] * v.p || c[1] * v.s !== c[2] * v.r) p.push('combined ratio wrong');
    return p;
  },

  render(v) {
    if (alt(v)) return alt(v).render(v);
    const [g, o, y] = v.ctx.items;
    const c = combined(v);
    const total = (c[0] + c[1] + c[2]) * v.unit;
    const rel = [`the number of ${g} : the number of ${o} = ${ratio(v.p, v.q)}`, 'and', `the number of ${o} : the number of ${y} = ${ratio(v.r, v.s)}`];
    if (v.level === 'stretch') {
      const more = c[2] > c[0] ? [y, g] : [g, y];
      const D = Math.abs(c[2] - c[0]) * v.unit;
      return {
        stem: lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, ...rel, `There are ${int(D)} more ${more[0]} than ${more[1]}.`),
        parts: [single(4, text(`Work out the total number of ${v.ctx.noun} ${v.ctx.where}.`))],
      };
    }
    const stem = lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, `There are ${int(total)} ${v.ctx.noun} ${v.ctx.where} so that`, ...rel);
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [
          part('a', 1, text(`Write down the ratio  number of ${g} : number of ${o} : number of ${y}`)),
          part('b', 2, text(`Work out how many ${g} there are ${v.ctx.where}.`)),
        ],
      };
    }
    return { stem, parts: [single(3, text(`Work out how many ${g} there are ${v.ctx.where}.`))] };
  },

  answer(v) {
    if (alt(v)) return alt(v).answer(v);
    const c = combined(v);
    const total = (c[0] + c[1] + c[2]) * v.unit;
    if (v.level === 'foundational') return [{ text: ratio(...c) }, { text: int(c[0] * v.unit) }];
    if (v.level === 'stretch') return [{ text: int(total) }];
    return [{ text: int(c[0] * v.unit) }];
  },

  markScheme(v) {
    if (alt(v)) return alt(v).scheme(v);
    const c = combined(v);
    const sumC = c[0] + c[1] + c[2];
    const L = lcmInt(v.q, v.r);
    const combine =
      v.q === v.r
        ? `The ${v.ctx.items[1]} number is ${v.q} in both, so ${ratio(...c)}`
        : `${ratio(v.p, v.q)} = ${ratio(v.p * (L / v.q), L)} and ${ratio(v.r, v.s)} = ${ratio(L, v.s * (L / v.r))}, so ${ratio(...c)}`;
    const combineNote = v.q === v.r ? 'The middle quantity matches, so the ratios join straight together.' : `Make the ${v.ctx.items[1]} numbers the same (${L}) so the ratios can be joined.`;
    if (v.level === 'foundational') {
      return [
        [step('B1', ratio(...c), combineNote)],
        [step('M1', `${sumC} parts, ${int(sumC * v.unit)} ${DIV} ${sumC} = ${v.unit}`, 'Add the parts and find one part.'), step('A1', `${c[0]} ${TIMES} ${v.unit} = ${int(c[0] * v.unit)}`, `The ${v.ctx.items[0]} have ${c[0]} part${c[0] === 1 ? '' : 's'}.`)],
      ];
    }
    if (v.level === 'stretch') {
      const dParts = Math.abs(c[2] - c[0]);
      return [
        [
          step('P1', combine, combineNote),
          step('P1', `${Math.max(c[2], c[0])} ${MINUS} ${Math.min(c[2], c[0])} = ${dParts} part${dParts === 1 ? '' : 's'}, ${int(dParts * v.unit)} ${DIV} ${dParts} = ${v.unit}`, 'The difference is worth this many parts, so find one part.'),
          step('P1', `${sumC} ${TIMES} ${v.unit}`, `There are ${sumC} parts altogether.`),
          step('A1', int(sumC * v.unit), 'Check one of the ratios with your numbers.'),
        ],
      ];
    }
    return [
      [
        step('P1', combine, combineNote),
        step('P1', `${int(sumC * v.unit)} ${DIV} ${sumC} = ${v.unit}`, 'Add the parts of the three-part ratio, then find one part.'),
        step('A1', `${c[0]} ${TIMES} ${v.unit} = ${int(c[0] * v.unit)}`, `The ${v.ctx.items[0]} have ${c[0]} part${c[0] === 1 ? '' : 's'}.`),
      ],
    ];
  },

  check(v, answers) {
    if (alt(v)) return alt(v).check(v, answers);
    const p: string[] = [];
    // Brute-force: search counts (g, o, y) matching every statement.
    const c = combined(v);
    const total = (c[0] + c[1] + c[2]) * v.unit;
    const sols: number[][] = [];
    for (let o = 1; o < total; o++) {
      if ((o * v.p) % v.q || (o * v.s) % v.r) continue;
      const g = (o * v.p) / v.q;
      const y = (o * v.s) / v.r;
      const fits = v.level === 'stretch' ? Math.abs(y - g) === Math.abs(c[2] - c[0]) * v.unit : g + o + y === total;
      if (fits) sols.push([g, o, y]);
    }
    if (sols.length !== 1) p.push(`${sols.length} solutions`);
    else {
      const [g, o, y] = sols[0];
      const want = v.level === 'stretch' ? int(g + o + y) : int(g);
      if (answers[answers.length - 1].text !== want) p.push('answer');
    }
    return p;
  },

  key: (v) => (v.tier !== 'F' ? `${v.tier}|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.p}:${v.q}|${v.r}:${v.s}|${v.unit}`,
});

// ---------------------------------------------------------------- KS3 and Higher
// Foundation keeps the questions above (total given; find one amount). KS3 is
// given one amount instead of the total, then mixes a fraction with a ratio.
// Higher finds a ratio between the outer quantities, then uses algebra when
// some are added (core) or money changes hands (stretch).

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
const alt = (v: V) => ALT[`${v.tier}.${v.level}`];
const sum3 = (c: number[]) => c[0] + c[1] + c[2];
/** Several tries at a version before handing back to the engine's own retries. */
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 200) throw e;
    }
  }
}
const cx = (c: number) => (c === 1 ? 'x' : `${c}x`);

/** p : q and r : s in simplest form, three different combined amounts, total within cap. */
function pairs(rng: Rng, max: number, shared: boolean): Pick<V, 'p' | 'q' | 'r' | 's'> {
  const cp = () => {
    for (;;) {
      const a = rng.int(1, max);
      const b = rng.int(1, max);
      if (a !== b && gcdInt(a, b) === 1) return [a, b];
    }
  };
  const [p, q] = cp();
  let [r, s] = cp();
  if (shared) {
    r = q;
    s = rng.int(1, max + 2);
    ensure(gcdInt(r, s) === 1 && s !== r, 'second ratio simplest form');
  } else ensure(r !== q && lcmInt(q, r) <= 30, 'needs scaling, but not huge');
  const c = combined({ p, q, r, s });
  ensure(new Set(c).size === 3, 'three different amounts');
  return { p, q, r, s };
}
const combineStep = (v: V, c: number[]) => {
  const L = lcmInt(v.q, v.r);
  return v.q === v.r ? `The ${v.ctx.items[1]} number is ${v.q} in both, so ${ratio(...c)}` : `${ratio(v.p, v.q)} = ${ratio(v.p * (L / v.q), L)} and ${ratio(v.r, v.s)} = ${ratio(L, v.s * (L / v.r))}, so ${ratio(...c)}`;
};
const rel = (v: V, items: string[]) => [`the number of ${items[0]} : the number of ${items[1]} = ${ratio(v.p, v.q)}`, 'and', `the number of ${items[1]} : the number of ${items[2]} = ${ratio(v.r, v.s)}`];
/** Brute force over the middle amount: every (a, b, c) that fits both ratios. */
function fits(v: Pick<V, 'p' | 'q' | 'r' | 's'>, limit: number, ok: (a: number, b: number, c: number) => boolean): number[][] {
  const out: number[][] = [];
  for (let b = 1; b <= limit; b++) {
    if ((b * v.p) % v.q || (b * v.s) % v.r) continue;
    const a = (b * v.p) / v.q;
    const c = (b * v.s) / v.r;
    if (ok(a, b, c)) out.push([a, b, c]);
  }
  return out;
}

const ALT: Record<string, Alt> = {
  // KS3 Practice: the middle term matches; given one amount, find another.
  'KS3.foundational': {
    gen(rng, v) {
      const pr = pairs(rng, 5, true);
      const c = combined(pr);
      const cap = Math.min(v.ctx.max, 150);
      ensure(sum3(c) * 2 <= cap, 'ratio too big for this context');
      return { ...v, ...pr, unit: rng.int(2, Math.max(2, Math.floor(cap / sum3(c)))) };
    },
    render(v) {
      const [g, o, y] = v.ctx.items;
      const c = combined(v);
      return {
        stem: lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, ...rel(v, v.ctx.items)),
        parts: [part('a', 1, text(`Write down the ratio  number of ${g} : number of ${o} : number of ${y}`)), part('b', 2, text(`There are ${int(c[0] * v.unit)} ${g} ${v.ctx.where}.`), text(`Work out how many ${y} there are.`))],
      };
    },
    answer: (v) => [{ text: ratio(...combined(v)) }, { text: int(combined(v)[2] * v.unit) }],
    scheme(v) {
      const c = combined(v);
      const [g, , y] = v.ctx.items;
      return [
        [step('B1', ratio(...c), 'The middle quantity matches, so the ratios join straight together.')],
        [step('M1', `${int(c[0] * v.unit)} ${DIV} ${c[0]} = ${v.unit}`, `The ${g} are ${c[0]} part${c[0] === 1 ? '' : 's'}, so find one part.`), step('A1', `${c[2]} ${TIMES} ${v.unit} = ${int(c[2] * v.unit)}`, `The ${y} are ${c[2]} part${c[2] === 1 ? '' : 's'}.`)],
      ];
    },
    check(v, a) {
      const c = combined(v);
      const s = fits(v, 1000, (x) => x === c[0] * v.unit);
      return s.length === 1 && a[1].text === int(s[0][2]) && a[0].text === ratio(...c) ? [] : ['amount'];
    },
  },
  // KS3 Apply: the ratios need scaling; given the last amount, find the total.
  'KS3.core': {
    gen(rng, v) {
      const pr = pairs(rng, 5, false);
      const c = combined(pr);
      const cap = Math.min(v.ctx.max, 150);
      ensure(sum3(c) * 2 <= cap, 'ratio too big for this context');
      return { ...v, ...pr, unit: rng.int(2, Math.max(2, Math.floor(cap / sum3(c)))) };
    },
    render(v) {
      const [g, o, y] = v.ctx.items;
      const c = combined(v);
      return {
        stem: lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, ...rel(v, v.ctx.items), `There are ${int(c[2] * v.unit)} ${y} ${v.ctx.where}.`),
        parts: [single(3, text(`Work out the total number of ${v.ctx.noun} ${v.ctx.where}.`))],
      };
    },
    answer: (v) => [{ text: int(sum3(combined(v)) * v.unit) }],
    scheme(v) {
      const c = combined(v);
      const y = v.ctx.items[2];
      return [
        [
          step('P1', combineStep(v, c), `Make the ${v.ctx.items[1]} numbers the same so the ratios can be joined.`),
          step('P1', `${int(c[2] * v.unit)} ${DIV} ${c[2]} = ${v.unit}`, `The ${y} are ${c[2]} part${c[2] === 1 ? '' : 's'}: find one part.`),
          step('A1', `${sum3(c)} ${TIMES} ${v.unit} = ${int(sum3(c) * v.unit)}`, `There are ${c.join(' + ')} = ${sum3(c)} parts altogether.`),
        ],
      ];
    },
    check(v, a) {
      const c = combined(v);
      const s = fits(v, 1000, (_x, _y, z) => z === c[2] * v.unit);
      return s.length === 1 && a[0].text === int(sum3(s[0])) ? [] : ['total'];
    },
  },
  // KS3 Extend: a fraction of the total, the rest in a ratio, and a difference.
  'KS3.stretch': {
    gen(rng, v) {
      const k = rng.int(2, 5);
      const r = rng.int(1, 5);
      const s = rng.int(r + 1, 7);
      ensure(gcdInt(r, s) === 1, 'ratio in simplest form');
      const ok = [2, 3, 4, 5, 6, 8, 10, 12].filter((u) => ((r + s) * u) % (k - 1) === 0 && ((r + s) * u * k) / (k - 1) <= Math.min(v.ctx.max, 150));
      ensure(ok.length > 0, 'whole numbers that fit the context');
      return { ...v, e: { k, r, s, u: rng.pick(ok) } };
    },
    render(v) {
      const [g, o, y] = v.ctx.items;
      const { k, r, s, u } = v.e;
      return {
        stem: lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, `${frac(Q.of(1, k))} of the ${v.ctx.noun} are ${g}.`, `the number of ${o} : the number of ${y} = ${ratio(r, s)}`, `There are ${(s - r) * u} more ${y} than ${o}.`),
        parts: [single(4, text(`Work out the number of ${g} ${v.ctx.where}.`))],
      };
    },
    answer: (v) => [{ text: int(((v.e.r + v.e.s) * v.e.u) / (v.e.k - 1)) }],
    scheme(v) {
      const { k, r, s, u } = v.e;
      const [g, o, y] = v.ctx.items;
      const rest = (r + s) * u;
      const total = (rest * k) / (k - 1);
      return [
        [
          step('P1', `${s} ${MINUS} ${r} = ${s - r} part${s - r === 1 ? '' : 's'}; ${(s - r) * u} ${DIV} ${s - r} = ${u}`, `The difference between ${y} and ${o} is ${s - r} part${s - r === 1 ? '' : 's'}: find one part.`),
          step('P1', `${o} and ${y}: ${r + s} ${TIMES} ${u} = ${rest}`, 'The rest of the items, which are not ' + g + '.'),
          step('P1', `${rest} is ${frac(Q.of(k - 1, k))} of the total, so the total is ${rest} ${DIV} ${k - 1} ${TIMES} ${k} = ${total}`, `The ${g} are ${frac(Q.of(1, k))}, so the others are ${frac(Q.of(k - 1, k))}.`),
          step('A1', `${frac(Q.of(1, k))} of ${total} = ${total / k}`, `Check: ${total / k} + ${r * u} + ${s * u} = ${total}`),
        ],
      ];
    },
    check(v, a) {
      // Search every total: 1/k of it, the rest split r : s with the stated difference.
      const { k, r, s, u } = v.e;
      for (let t = k; t <= 2000; t += k) {
        const rest = t - t / k;
        if (rest % (r + s) === 0 && (rest / (r + s)) * (s - r) === (s - r) * u) return a[0].text === int(t / k) ? [] : ['first amount'];
      }
      return ['no total found'];
    },
  },
  // Higher Practice: the ratio of the outer quantities, then the total from the middle one.
  'H.foundational': {
    gen(rng, v) {
      const pr = pairs(rng, 7, false);
      const c = combined(pr);
      const cap = Math.min(v.ctx.max, 400);
      ensure(sum3(c) * 2 <= cap, 'ratio too big for this context');
      return { ...v, ...pr, unit: rng.int(2, Math.max(2, Math.floor(cap / sum3(c)))) };
    },
    render(v) {
      const [g, o, y] = v.ctx.items;
      const c = combined(v);
      return {
        stem: lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, ...rel(v, v.ctx.items)),
        parts: [part('a', 2, text(`Find the ratio  number of ${g} : number of ${y}`), text('Give your answer in its simplest form.')), part('b', 2, text(`There are ${int(c[1] * v.unit)} ${o} ${v.ctx.where}.`), text(`Work out the total number of ${v.ctx.noun} ${v.ctx.where}.`))],
      };
    },
    answer(v) {
      const c = combined(v);
      const g = gcdInt(c[0], c[2]);
      return [{ text: ratio(c[0] / g, c[2] / g) }, { text: int(sum3(c) * v.unit) }];
    },
    scheme(v) {
      const c = combined(v);
      const g = gcdInt(c[0], c[2]);
      return [
        [step('M1', combineStep(v, c), `Make the ${v.ctx.items[1]} numbers the same.`), step('A1', ratio(c[0] / g, c[2] / g), 'Leave out the middle number, then simplify if you can.')],
        [step('M1', `${int(c[1] * v.unit)} ${DIV} ${c[1]} = ${v.unit}`, `The ${v.ctx.items[1]} are ${c[1]} parts: find one part.`), step('A1', `${sum3(c)} ${TIMES} ${v.unit} = ${int(sum3(c) * v.unit)}`, `${sum3(c)} parts altogether.`)],
      ];
    },
    check(v, a) {
      // The ratio of outer amounts is p r : q s, simplified; brute force for the total.
      const g = gcdInt(v.p * v.r, v.q * v.s);
      const c = combined(v);
      const s = fits(v, 2000, (_x, y) => y === c[1] * v.unit);
      const p: string[] = [];
      if (a[0].text !== ratio((v.p * v.r) / g, (v.q * v.s) / g)) p.push('ratio');
      if (s.length !== 1 || a[1].text !== int(sum3(s[0]))) p.push('total');
      return p;
    },
  },
  // Higher Apply: some of the first item are added and the ratio changes; find the start total.
  'H.core': {
    gen(rng, v) {
      const pr = pairs(rng, 6, false);
      const c = combined(pr);
      const cap = Math.min(v.ctx.max, 400);
      ensure(sum3(c) * 2 <= cap, 'ratio too big for this context');
      const unit = rng.int(2, Math.max(2, Math.floor(cap / sum3(c))));
      const k = rng.int(1, 4) * unit + rng.pick([0, 0, unit]) || unit;
      const A = c[0] * unit + k;
      const C = c[2] * unit;
      const g = gcdInt(A, C);
      ensure(A / g <= 25 && C / g <= 25 && A * c[2] !== C * c[0], 'a new ratio with small numbers');
      return { ...v, ...pr, unit, e: { k, m: A / g, n: C / g } };
    },
    render(v) {
      const [g, o, y] = v.ctx.items;
      return {
        stem: lines(`${v.ctx.container} ${g}, ${o} and ${y}.`, ...rel(v, v.ctx.items), `${v.e.k} more ${g} are put ${v.ctx.where}.`, `Now the number of ${g} : the number of ${y} = ${ratio(v.e.m, v.e.n)}`),
        parts: [single(4, text(`Work out the total number of ${v.ctx.noun} that were ${v.ctx.where} at the start.`))],
      };
    },
    answer: (v) => [{ text: int(sum3(combined(v)) * v.unit) }],
    scheme(v) {
      const c = combined(v);
      const { k, m, n } = v.e;
      const [g, , y] = v.ctx.items;
      return [
        [
          step('P1', combineStep(v, c), `Join the ratios: make the ${v.ctx.items[1]} numbers the same.`),
          step('P1', `${g} = ${cx(c[0])}, ${y} = ${cx(c[2])}; $\\frac{${cx(c[0])} + ${k}}{${cx(c[2])}} = \\frac{${m}}{${n}}$`, `Use x for one part, add ${k} to the ${g}, and use the new ratio.`),
          step(
            'P1',
            `${n === 1 ? `${cx(c[0])} + ${k}` : `${n}(${cx(c[0])} + ${k})`} = ${m === 1 ? cx(c[2]) : `${m} ${TIMES} ${cx(c[2])}`}, so ${m * c[2] - n * c[0] === 1 ? `x = ${n * k}` : `${n * k} = ${cx(m * c[2] - n * c[0])}, x = ${v.unit}`}`,
            'Cross-multiply and solve.',
          ),
          step('A1', `${sum3(c)} ${TIMES} ${v.unit} = ${int(sum3(c) * v.unit)}`, `${sum3(c)} parts at the start, before any were added.`),
        ],
      ];
    },
    check(v, a) {
      const s = fits(v, 2000, (x, _y, z) => (x + v.e.k) * v.e.n === z * v.e.m);
      return s.length === 1 && a[0].text === int(sum3(s[0])) ? [] : [`${s.length} solutions`];
    },
  },
  // Higher Extend: three people's money in linked ratios; one gives money to another.
  'H.stretch': {
    gen(rng, v) {
      const pr = pairs(rng, 7, false);
      const c = combined(pr);
      ensure(c[2] > c[0], 'the third person has more than the first');
      const unit = rng.int(2, 40) * 5;
      const k = rng.int(1, Math.floor((c[2] * unit) / 10)) * 5;
      const A = c[0] * unit + k;
      const C = c[2] * unit - k;
      ensure(C > 0 && A !== C, 'money left after giving');
      const g = gcdInt(A, C);
      ensure(A / g <= 20 && C / g <= 20 && A * c[2] !== C * c[0], 'a new ratio with small numbers');
      return { ...v, ...pr, unit, who: names(rng, 3), e: { k, m: A / g, n: C / g } };
    },
    render(v) {
      const [a, b, c] = v.who;
      const { k, m, n } = v.e;
      return {
        stem: lines(`${a}, ${b} and ${c} each have some money.`, `${a}’s money : ${b}’s money = ${ratio(v.p, v.q)}`, `${b}’s money : ${c}’s money = ${ratio(v.r, v.s)}`, `${c} gives ${money(k * 100)} to ${a}.`, `Now ${a}’s money : ${c}’s money = ${ratio(m, n)}`),
        parts: [single(5, text(`Work out how much money ${b} has.`))],
      };
    },
    answer: (v) => [{ text: money(combined(v)[1] * v.unit * 100) }],
    scheme(v) {
      const c = combined(v);
      const [a, b, cc] = v.who;
      const { k, m, n } = v.e;
      const L = lcmInt(v.q, v.r);
      return [
        [
          step('P1', `${ratio(v.p, v.q)} = ${ratio(v.p * (L / v.q), L)} and ${ratio(v.r, v.s)} = ${ratio(L, v.s * (L / v.r))}, so ${ratio(...c)}`, `Make ${b}’s numbers the same, to join the ratios.`),
          step('P1', `${a}: ${cx(c[0])} + ${k}, ${cc}: ${cx(c[2])} ${MINUS} ${k}`, `Use £x for one part; ${a} gains ${money(k * 100)} and ${cc} loses it.`),
          step('P1', `${n}(${cx(c[0])} + ${k}) = ${m}(${cx(c[2])} ${MINUS} ${k})`, `Write the new ratio ${ratio(m, n)} as an equation.`),
          step('P1', `${cx(n * c[0])} + ${n * k} = ${cx(m * c[2])} ${MINUS} ${m * k}, so ${(m + n) * k} = ${cx(m * c[2] - n * c[0])}, x = ${v.unit}`, 'Expand and solve.'),
          step('A1', `${c[1]} ${TIMES} ${v.unit} = ${money(c[1] * v.unit * 100)}`, `${b} has ${c[1]} parts, and nothing changed for ${b}.`),
        ],
      ];
    },
    check(v, a) {
      // Brute force over B's money in whole pounds.
      const s = fits(v, 20000, (x, _y, z) => z > v.e.k && (x + v.e.k) * v.e.n === (z - v.e.k) * v.e.m);
      return s.length === 1 && a[0].text === money(s[0][1] * 100) ? [] : [`${s.length} solutions`];
    },
  },
};
