import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { ensure, frac, int, money, ratio } from '../../engine/format';
import { Q, gcdInt, lcmInt } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names, possessive } from '../../contexts/names';
import { SHARE_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 22 2F Q21 (Bella receives £10.50 more than Millie) and
 * Set 23 2F Q16 (Jaya scored 39 more goals). Stretch: after sharing, one gives
 * the other an amount and they end up equal.
 *
 * Tiers ask different questions:
 * - KS3 works forwards first (share a total, find the difference), then leads
 *   into the reverse problem with a scaffolding part.
 * - F is the paper question: from the difference, find a share or the total.
 * - H links more ideas: a new ratio after a gift (Practice), three people where
 *   two together get more than the third (Apply), and a gift that changes the
 *   ratio to another ratio, solved with fractions of the total (Extend).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  a: string;
  b: string;
  ctx: (typeof SHARE_CONTEXTS)[number];
  r1: number;
  r2: number;
  unit: number; // value of one part (pence for money)
  ask: 'total' | 'smaller' | 'larger';
  // foundational (a): a separate forward share
  fTotal: number;
  fr: [number, number];
  fUnit: number;
  // H
  c: string; // third person (H core)
  r3: number; // H core
  g: number; // amount given (H foundational, H stretch)
  s: [number, number]; // ratio after the gift (H stretch)
}

const amt = (v: V, x: number) => (v.ctx.unitIsMoney ? money(x) : `${int(x)} ${v.ctx.noun}`);
const bare = (v: V, x: number) => (v.ctx.unitIsMoney ? money(x) : int(x));

function pickRatio(rng: { int(a: number, b: number): number }, max: number): [number, number] {
  for (;;) {
    const r1 = rng.int(2, max);
    const r2 = rng.int(1, r1 - 1);
    if (gcdInt(r1, r2) === 1) return [r1, r2];
  }
}

export default defineTemplate<V>({
  id: 'ratio-difference',
  title: 'Sharing in a ratio from a difference',
  strand: 'Ratio & Proportion',
  subtopic: 'Sharing in a ratio',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if ((tier as Tier) === 'KS3') return ks3(rng, level);
    if ((tier as Tier) === 'H') return higher(rng, level, calc === 'non-calc');
    const [a, b] = names(rng, 2);
    const ctx = rng.pick(SHARE_CONTEXTS);
    const [r1, r2] = pickRatio(rng, tier === 'KS3' ? 5 : tier === 'F' ? 9 : 11);
    const friendly = calc === 'non-calc' || tier === 'KS3';
    let unit: number;
    if (ctx.unitIsMoney) unit = friendly ? rng.step(100, 1500, 50) : rng.step(110, 2500, 10);
    else unit = rng.int(tier === 'KS3' ? 2 : 3, tier === 'KS3' ? 12 : 25);
    const v: V = { level, tier, a, b, ctx, r1, r2, unit, ask: level === 'core' ? rng.pick(['total', 'total', 'smaller', 'larger'] as const) : 'total', fTotal: 0, fr: [1, 1], fUnit: 0, ...NO_H };
    if (level === 'stretch') ensure(((r1 - r2) * unit) % 2 === 0, 'the amount given must be whole');
    if (level === 'stretch' && !ctx.unitIsMoney) ensure((r1 - r2) * unit >= 4, 'give at least 2');
    if (level === 'foundational') {
      v.fr = pickRatio(rng, tier === 'KS3' ? 5 : 7);
      v.fUnit = ctx.unitIsMoney ? rng.step(100, 1000, friendly ? 100 : 50) : rng.int(2, 15);
      v.fTotal = (v.fr[0] + v.fr[1]) * v.fUnit;
      ensure(v.fr[0] !== r1 || v.fr[1] !== r2, 'use a different ratio in part (a)');
      v.ask = 'smaller';
    }
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'H') return higherProblems(v);
    if (v.r1 <= v.r2) p.push('r1 must be larger');
    if (v.unit <= 0) p.push('unit must be positive');
    if (v.level === 'stretch' && ((v.r1 - v.r2) * v.unit) % 2 !== 0) p.push('odd transfer');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3') return ks3Render(v);
    if (v.tier === 'H') return higherRender(v);
    const share = `${v.a} and ${v.b} ${v.ctx.verb} in the ratio ${ratio(v.r1, v.r2)}`;
    const D = (v.r1 - v.r2) * v.unit;
    if (v.level === 'stretch') {
      const g = D / 2;
      return {
        stem: lines(share, `${v.a} then gives ${amt(v, g)} to ${v.b}.`, `${v.a} and ${v.b} now have the same amount${v.ctx.unitIsMoney ? ' of money' : ` of ${v.ctx.noun}`}.`),
        parts: [single(4, text(v.ctx.unitIsMoney ? 'Work out the total amount of money they shared.' : `Work out the total number of ${v.ctx.noun} they shared.`))],
      };
    }
    const more = `${v.a} receives ${amt(v, D)} more than ${v.b}.`;
    if (v.level === 'foundational') {
      const fShare = `${v.a} and ${v.b} ${v.ctx.verb} in the ratio ${ratio(...v.fr)}`;
      return {
        stem: [],
        parts: [
          part('a', 2, text(`${fShare}`), text(`They share ${amt(v, v.fTotal)} altogether.`), text(`Work out how ${v.ctx.unitIsMoney ? 'much money' : `many ${v.ctx.noun}`} ${v.a} receives.`)),
          part('b', 2, text(`Another time, ${v.a} and ${v.b} ${v.ctx.verb} in the ratio ${ratio(v.r1, v.r2)}`), text(more), text(`Work out how ${v.ctx.unitIsMoney ? 'much money' : `many ${v.ctx.noun}`} ${v.b} receives.`)),
        ],
      };
    }
    const q =
      v.ask === 'total'
        ? v.ctx.unitIsMoney
          ? 'Work out the total amount of money they share.'
          : `Work out the total number of ${v.ctx.noun} they share.`
        : `Work out how ${v.ctx.unitIsMoney ? 'much money' : `many ${v.ctx.noun}`} ${v.ask === 'smaller' ? v.b : v.a} receives.`;
    return { stem: lines(share, more), parts: [single(3, text(q))] };
  },

  answer(v) {
    if (v.tier === 'KS3') return ks3Answer(v);
    if (v.tier === 'H') return higherAnswer(v);
    const total = (v.r1 + v.r2) * v.unit;
    if (v.level === 'foundational') return [{ text: amt(v, v.fr[0] * v.fUnit) }, { text: amt(v, v.r2 * v.unit) }];
    if (v.ask === 'smaller') return [{ text: amt(v, v.r2 * v.unit) }];
    if (v.ask === 'larger') return [{ text: amt(v, v.r1 * v.unit) }];
    return [{ text: amt(v, total) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return ks3Scheme(v);
    if (v.tier === 'H') return higherScheme(v);
    const D = (v.r1 - v.r2) * v.unit;
    const onePart = step('P1', `${v.r1} ${MINUS} ${v.r2} = ${v.r1 - v.r2} parts, ${bare(v, D)} ${DIV} ${v.r1 - v.r2} = ${bare(v, v.unit)} for one part`, `The difference between their shares is ${v.r1 - v.r2} part${v.r1 - v.r2 === 1 ? '' : 's'} of the ratio.`);
    if (v.level === 'foundational') {
      const [f1, f2] = v.fr;
      return [
        [
          step('M1', `${f1} + ${f2} = ${f1 + f2} parts, ${bare(v, v.fTotal)} ${DIV} ${f1 + f2} = ${bare(v, v.fUnit)}`, 'Add the ratio to find the number of parts, then find one part.'),
          step('A1', `${f1} ${TIMES} ${bare(v, v.fUnit)} = ${amt(v, f1 * v.fUnit)}`, `${v.a} gets ${f1} parts.`),
        ],
        [
          step('M1', `${bare(v, D)} ${DIV} ${v.r1 - v.r2} = ${bare(v, v.unit)}`, `${v.a} has ${v.r1 - v.r2} more part${v.r1 - v.r2 === 1 ? '' : 's'} than ${v.b}, worth ${bare(v, D)}.`),
          step('A1', `${v.r2} ${TIMES} ${bare(v, v.unit)} = ${amt(v, v.r2 * v.unit)}`, `${v.b} gets ${v.r2} part${v.r2 === 1 ? '' : 's'}.`),
        ],
      ];
    }
    const total = (v.r1 + v.r2) * v.unit;
    if (v.level === 'stretch') {
      const g = D / 2;
      return [
        [
          step('P1', `${v.a} had ${bare(v, g)} + ${bare(v, g)} = ${bare(v, D)} more than ${v.b}`, `Giving away ${bare(v, g)} makes ${v.a} go down AND ${v.b} go up, so the gap was twice ${bare(v, g)}.`),
          onePart,
          step('P1', `${v.r1} + ${v.r2} = ${v.r1 + v.r2} parts, ${v.r1 + v.r2} ${TIMES} ${bare(v, v.unit)}`, 'Scale up to the whole amount.'),
          step('A1', amt(v, total), `Check: ${v.a} ${bare(v, v.r1 * v.unit)}, ${v.b} ${bare(v, v.r2 * v.unit)}; after giving, both have ${bare(v, v.r1 * v.unit - g)}.`),
        ],
      ];
    }
    const finalAmt = v.ask === 'total' ? total : v.ask === 'smaller' ? v.r2 * v.unit : v.r1 * v.unit;
    const parts = v.ask === 'total' ? v.r1 + v.r2 : v.ask === 'smaller' ? v.r2 : v.r1;
    return [
      [
        onePart,
        step('P1', `${v.ask === 'total' ? `${v.r1} + ${v.r2} = ${v.r1 + v.r2} parts, ` : ''}${parts} ${TIMES} ${bare(v, v.unit)}`, v.ask === 'total' ? 'The total is all the parts.' : `${v.ask === 'smaller' ? v.b : v.a} gets ${parts} part${parts === 1 ? '' : 's'}.`),
        step('A1', amt(v, finalAmt), 'Check the difference between the two shares.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'F' || v.level === 'foundational') return [];
    const D = (v.r1 - v.r2) * v.unit;
    const wrongUnit = D / (v.r1 + v.r2);
    const want = v.ask === 'smaller' ? v.r2 : v.ask === 'larger' ? v.r1 : v.r1 + v.r2;
    const x = want * wrongUnit;
    if (!Number.isInteger(x)) return [];
    return [{ value: bare(v, x), say: `The difference of ${amt(v, D)} is the difference in parts: ${v.r1} − ${v.r2} = ${v.r1 - v.r2} parts, not all ${v.r1 + v.r2} parts. Divide by ${v.r1 - v.r2} to find one part.` }];
  },
  check(v, answers) {
    if (v.tier === 'KS3') return ks3Check(v, answers);
    if (v.tier === 'H') return higherCheck(v, answers);
    const p: string[] = [];
    // Shares must be in the ratio and differ by the stated amount.
    const A = v.r1 * v.unit;
    const B = v.r2 * v.unit;
    if (A * v.r2 !== B * v.r1) p.push('not in ratio');
    const D = A - B;
    if (v.level === 'stretch') {
      const g = D / 2;
      if (A - g !== B + g) p.push('not equal after gift');
      if (answers[0].text !== amt(v, A + B)) p.push('total');
    } else if (v.level === 'core') {
      const expect = v.ask === 'total' ? A + B : v.ask === 'smaller' ? B : A;
      if (answers[0].text !== amt(v, expect)) p.push('core answer');
    } else {
      const fa = (v.fTotal * v.fr[0]) / (v.fr[0] + v.fr[1]);
      if (answers[0].text !== amt(v, fa)) p.push('foundational a');
      if (answers[1].text !== amt(v, B)) p.push('foundational b');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.r1}:${v.r2}${v.tier === 'H' ? `:${v.r3}|${v.g}|${v.s}` : ''}|${v.unit}|${v.ask}|${v.ctx.unitIsMoney}|${v.fTotal}`,
});

const NO_H = { c: '', r3: 0, g: 0, s: [0, 0] as [number, number] };
const how = (v: V, who: string) => `Work out how ${v.ctx.unitIsMoney ? 'much money' : `many ${v.ctx.noun}`} ${who} receives.`;
const totalQ = (v: V, tense: 'share' | 'shared') => (v.ctx.unitIsMoney ? `Work out the total amount of money they ${tense}.` : `Work out the total number of ${v.ctx.noun} they ${tense}.`);
const parts = (n: number) => `${n} part${n === 1 ? '' : 's'}`;

// ---------------------------------------------------------------- KS3
// Practice works forwards both times; Apply and Extend lead into the reverse problem.

function ks3(rng: Rng, level: V['level']): V {
  const [a, b] = names(rng, 2);
  const ctx = rng.pick(SHARE_CONTEXTS);
  const [r1, r2] = pickRatio(rng, 5);
  const unit = ctx.unitIsMoney ? rng.step(100, 1200, 50) : rng.int(2, 12);
  const v: V = { level, tier: 'KS3', a, b, ctx, r1, r2, unit, ask: 'total', fTotal: 0, fr: [1, 1], fUnit: 0, ...NO_H };
  if (level === 'foundational') {
    v.fr = pickRatio(rng, 5);
    v.fUnit = ctx.unitIsMoney ? rng.step(100, 1000, 100) : rng.int(2, 15);
    v.fTotal = (v.fr[0] + v.fr[1]) * v.fUnit;
    ensure(v.fr[0] !== r1 || v.fr[1] !== r2, 'use a different ratio in part (b)');
  }
  if (level === 'core') ensure(r1 - r2 >= 2, 'more than one part difference, so part (a) is worth asking');
  if (level === 'stretch') {
    ensure(((r1 - r2) * unit) % 2 === 0, 'the amount given must be whole');
    if (!ctx.unitIsMoney) ensure((r1 - r2) * unit >= 4, 'give at least 2');
  }
  return v;
}

function ks3Render(v: V) {
  const share = `${v.a} and ${v.b} ${v.ctx.verb} in the ratio ${ratio(v.r1, v.r2)}`;
  const D = (v.r1 - v.r2) * v.unit;
  if (v.level === 'foundational') {
    return {
      stem: [],
      parts: [
        part('a', 2, text(`${v.a} and ${v.b} ${v.ctx.verb} in the ratio ${ratio(...v.fr)}`), text(`They share ${amt(v, v.fTotal)} altogether.`), text(how(v, v.a))),
        part('b', 2, text(`Another time, ${share}`), text(`This time they share ${amt(v, (v.r1 + v.r2) * v.unit)} altogether.`), text(`Work out how ${v.ctx.unitIsMoney ? 'much more money' : `many more ${v.ctx.noun}`} ${v.a} receives than ${v.b}.`)),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(share, `${v.a} receives ${amt(v, D)} more than ${v.b}.`),
      parts: [part('a', 1, text(`How many more parts of the ratio does ${v.a} get than ${v.b}?`)), part('b', 2, text(totalQ(v, 'share')))],
    };
  }
  const g = D / 2;
  return {
    stem: lines(share, `${v.a} then gives ${amt(v, g)} to ${v.b}.`, `${v.a} and ${v.b} now have the same amount${v.ctx.unitIsMoney ? ' of money' : ` of ${v.ctx.noun}`}.`),
    parts: [
      part('a', 2, text(`Before the gift, how ${v.ctx.unitIsMoney ? 'much more money' : `many more ${v.ctx.noun}`} did ${v.a} have than ${v.b}?`)),
      part('b', 3, text(totalQ(v, 'shared'))),
    ],
  };
}

function ks3Answer(v: V) {
  const D = (v.r1 - v.r2) * v.unit;
  const total = (v.r1 + v.r2) * v.unit;
  if (v.level === 'foundational') return [{ text: amt(v, v.fr[0] * v.fUnit) }, { text: amt(v, D) }];
  if (v.level === 'core') return [{ text: `${v.r1 - v.r2}` }, { text: amt(v, total) }];
  return [{ text: amt(v, D) }, { text: amt(v, total) }];
}

function ks3Scheme(v: V) {
  const D = (v.r1 - v.r2) * v.unit;
  const k = v.r1 - v.r2;
  const n = v.r1 + v.r2;
  const totalSteps = (code: 'M1' | 'P1') => [
    step(code, `${bare(v, D)} ${DIV} ${k} = ${bare(v, v.unit)} for one part`, `${v.a} has ${parts(k)} more than ${v.b}, and that is worth ${bare(v, D)}.`),
    step('A1', `${v.r1} + ${v.r2} = ${n} parts, ${n} ${TIMES} ${bare(v, v.unit)} = ${amt(v, n * v.unit)}`, 'The total is all the parts together.'),
  ];
  if (v.level === 'foundational') {
    const [f1, f2] = v.fr;
    return [
      [
        step('M1', `${f1} + ${f2} = ${f1 + f2} parts, ${bare(v, v.fTotal)} ${DIV} ${f1 + f2} = ${bare(v, v.fUnit)}`, 'Add the ratio to find the number of parts, then find one part.'),
        step('A1', `${f1} ${TIMES} ${bare(v, v.fUnit)} = ${amt(v, f1 * v.fUnit)}`, `${v.a} gets ${parts(f1)}.`),
      ],
      [
        step('M1', `${v.r1} + ${v.r2} = ${n} parts, ${bare(v, n * v.unit)} ${DIV} ${n} = ${bare(v, v.unit)}`, 'Find the value of one part first.'),
        step('A1', `${v.r1} ${MINUS} ${v.r2} = ${parts(k)}, ${k} ${TIMES} ${bare(v, v.unit)} = ${amt(v, D)}`, `${v.a} gets ${parts(k)} more than ${v.b}.`),
      ],
    ];
  }
  if (v.level === 'core') return [[step('B1', `${v.r1} ${MINUS} ${v.r2} = ${k}`, `${v.a} gets ${v.r1} parts and ${v.b} gets ${v.r2}.`)], totalSteps('M1')];
  const g = D / 2;
  return [
    [
      step('M1', `${bare(v, g)} + ${bare(v, g)}`, `Giving ${bare(v, g)} away makes ${v.a} go down AND ${v.b} go up, so the gap closes by twice ${bare(v, g)}.`),
      step('A1', amt(v, D), `Check: the gap was ${amt(v, D)} and now it is 0.`),
    ],
    [step('P1', `${v.r1} ${MINUS} ${v.r2} = ${parts(k)}`, `The gap of ${bare(v, D)} is the difference between their parts.`), ...totalSteps('P1')],
  ];
}

function ks3Check(v: V, answers: { text: string }[]): string[] {
  // Count up the value of one part until the gap between the shares matches.
  const D = (v.r1 - v.r2) * v.unit;
  let u = 0;
  while ((v.r1 - v.r2) * u < D) u++;
  const [sa, sb] = [v.r1 * u, v.r2 * u];
  const p: string[] = [];
  if (v.level === 'foundational') {
    if (answers[0].text !== amt(v, (v.fTotal / (v.fr[0] + v.fr[1])) * v.fr[0])) p.push('part a');
    if (answers[1].text !== amt(v, sa - sb)) p.push('difference');
  } else if (v.level === 'core') {
    if (Number(answers[0].text) * v.unit !== sa - sb) p.push('parts');
    if (answers[1].text !== amt(v, sa + sb)) p.push('total');
  } else {
    const g = (sa - sb) / 2;
    if (sa - g !== sb + g) p.push('not equal after the gift');
    if (answers[0].text !== amt(v, 2 * g) || answers[1].text !== amt(v, sa + sb)) p.push('stretch');
  }
  return p;
}

// ---------------------------------------------------------------- Higher

function higher(rng: Rng, level: V['level'], friendly: boolean): V {
  const ctx = rng.pick(SHARE_CONTEXTS);
  const [a, b, c] = names(rng, 3);
  const unitOf = () => (ctx.unitIsMoney ? (friendly ? rng.step(100, 1500, 50) : rng.step(110, 2500, 10)) : rng.int(3, 25));
  const v: V = { level, tier: 'H', a, b, ctx, r1: 0, r2: 0, unit: 0, ask: 'total', fTotal: 0, fr: [1, 1], fUnit: 0, ...NO_H };
  if (level === 'foundational') {
    [v.r1, v.r2] = pickRatio(rng, 11);
    v.unit = unitOf();
    // a gives j half-parts to b; the new ratio is (2r1 − j) : (2r2 + j).
    const j = rng.int(1, 2 * v.r1 - 1);
    v.g = (j * v.unit) / 2;
    ensure(Number.isInteger(v.g) && (!ctx.unitIsMoney || v.g % 10 === 0), 'a whole amount to give');
    ensure(2 * v.r1 - j !== 2 * v.r2 + j, 'not equal afterwards (that is the Foundation question)');
    const [x, y] = newRatio(v);
    ensure(x !== v.r1 || y !== v.r2, 'the ratio must change');
    ensure(Math.max(x, y) <= 30, 'a ratio that simplifies to sensible numbers');
    return v;
  }
  if (level === 'core') {
    // a, b and c share r1 : r2 : r3; a and b together get D more than c.
    for (;;) {
      [v.r1, v.r2, v.r3] = [rng.int(1, 7), rng.int(1, 7), rng.int(2, 9)];
      if (gcdInt(gcdInt(v.r1, v.r2), v.r3) === 1 && v.r1 + v.r2 > v.r3 && new Set([v.r1, v.r2, v.r3]).size === 3) break;
    }
    v.c = c;
    v.unit = unitOf();
    return v;
  }
  // Extend: a gives g to b and the ratio changes from r1 : r2 to s1 : s2.
  [v.r1, v.r2] = pickRatio(rng, 9);
  let [s1, s2] = [0, 0];
  for (let tries = 0; ; tries++) {
    ensure(tries < 200, 'no second ratio fits');
    [s1, s2] = [rng.int(1, 9), rng.int(1, 9)];
    // A different ratio afterwards (not 1 : 1), with a's share smaller, and a manageable common number of parts.
    if (gcdInt(s1, s2) === 1 && s1 !== s2 && Q.of(s1, s1 + s2).lt(Q.of(v.r1, v.r1 + v.r2)) && lcmInt(v.r1 + v.r2, s1 + s2) <= 72) break;
  }
  v.s = [s1, s2];
  const L = lcmInt(v.r1 + v.r2, s1 + s2);
  const m = rng.int(1, ctx.unitIsMoney ? Math.floor(3000 / L) : Math.floor(400 / L));
  const T = L * m * (ctx.unitIsMoney ? 100 : 1); // pence, or a count
  v.unit = T / (v.r1 + v.r2);
  v.g = Q.of(T).mul(fall(v)).toInt();
  ensure(v.g >= (ctx.unitIsMoney ? 300 : 3), 'a gift worth noticing');
  ensure(T >= (ctx.unitIsMoney ? 3000 : 30), 'a sensible total');
  return v;
}

const newRatio = (v: V): [number, number] => {
  const [x, y] = [v.r1 * v.unit - v.g, v.r2 * v.unit + v.g];
  const k = gcdInt(x, y);
  return [x / k, y / k];
};
/** a's fraction of the total before, minus after. */
const fall = (v: V) => Q.of(v.r1, v.r1 + v.r2).sub(Q.of(v.s[0], v.s[0] + v.s[1]));

function higherProblems(v: V): string[] {
  const p: string[] = [];
  if (v.unit <= 0) p.push('unit must be positive');
  if (v.level === 'foundational' && v.r1 * v.unit <= v.g) p.push('a cannot give more than she has');
  if (v.level === 'core' && v.r1 + v.r2 <= v.r3) p.push('a and b together must get more than c');
  if (v.level === 'stretch' && !Number.isInteger(v.unit)) p.push('whole shares');
  return p;
}

function higherRender(v: V) {
  const share = `${v.a} and ${v.b} ${v.ctx.verb} in the ratio ${ratio(v.r1, v.r2)}`;
  if (v.level === 'foundational') {
    return {
      stem: lines(share, `${v.a} receives ${amt(v, (v.r1 - v.r2) * v.unit)} more than ${v.b}.`),
      parts: [
        part('a', 2, text(how(v, v.b))),
        part('b', 2, text(`${v.a} then gives ${amt(v, v.g)} to ${v.b}.`), text(`Work out the ratio of ${possessive(v.a)} ${v.ctx.unitIsMoney ? 'money' : v.ctx.noun} to ${possessive(v.b)} ${v.ctx.unitIsMoney ? 'money' : v.ctx.noun} now.`), text('Give your ratio in its simplest form.')),
      ],
    };
  }
  if (v.level === 'core') {
    const D = (v.r1 + v.r2 - v.r3) * v.unit;
    return {
      stem: lines(`${v.a}, ${v.b} and ${v.c} ${v.ctx.verb} in the ratio ${ratio(v.r1, v.r2, v.r3)}`, `${v.a} and ${v.b} together receive ${amt(v, D)} more than ${v.c}.`),
      parts: [single(3, text(how(v, v.c)))],
    };
  }
  return {
    stem: lines(share, `${v.a} then gives ${amt(v, v.g)} to ${v.b}.`, `The ratio of ${possessive(v.a)} ${v.ctx.unitIsMoney ? 'money' : v.ctx.noun} to ${possessive(v.b)} ${v.ctx.unitIsMoney ? 'money' : v.ctx.noun} is now ${ratio(...v.s)}`),
    parts: [single(4, text(totalQ(v, 'shared')))],
  };
}

function higherAnswer(v: V) {
  if (v.level === 'foundational') return [{ text: amt(v, v.r2 * v.unit) }, { text: ratio(...newRatio(v)) }];
  if (v.level === 'core') return [{ text: amt(v, v.r3 * v.unit) }];
  return [{ text: amt(v, (v.r1 + v.r2) * v.unit) }];
}

function higherScheme(v: V) {
  if (v.level === 'foundational') {
    const k = v.r1 - v.r2;
    const [A, B] = [v.r1 * v.unit, v.r2 * v.unit];
    const [x, y] = newRatio(v);
    return [
      [
        step('M1', `${v.r1} ${MINUS} ${v.r2} = ${parts(k)}, ${bare(v, k * v.unit)} ${DIV} ${k} = ${bare(v, v.unit)}`, `The difference is ${parts(k)} of the ratio. Find one part.`),
        step('A1', `${v.r2} ${TIMES} ${bare(v, v.unit)} = ${amt(v, B)}`, `${v.b} gets ${parts(v.r2)}.`),
      ],
      [
        step('M1', `${v.a}: ${bare(v, A)} ${MINUS} ${bare(v, v.g)} = ${bare(v, A - v.g)}, ${v.b}: ${bare(v, B)} + ${bare(v, v.g)} = ${bare(v, B + v.g)}`, `Work out ${possessive(v.a)} share (${v.r1} parts) first, then move the gift across.`),
        step('A1', `${bare(v, A - v.g)} : ${bare(v, B + v.g)} = ${ratio(x, y)}`, `Divide both by ${bare(v, (A - v.g) / x)} to simplify.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const k = v.r1 + v.r2 - v.r3;
    return [
      [
        step('P1', `(${v.r1} + ${v.r2}) ${MINUS} ${v.r3} = ${parts(k)}`, `${v.a} and ${v.b} have ${v.r1 + v.r2} parts between them, ${v.c} has ${v.r3}.`),
        step('P1', `${bare(v, k * v.unit)} ${DIV} ${k} = ${bare(v, v.unit)} for one part`, `The ${parts(k)} difference is worth ${bare(v, k * v.unit)}.`),
        step('A1', `${v.r3} ${TIMES} ${bare(v, v.unit)} = ${amt(v, v.r3 * v.unit)}`, `Check: ${v.a} + ${v.b} = ${bare(v, (v.r1 + v.r2) * v.unit)}, which is ${bare(v, k * v.unit)} more.`),
      ],
    ];
  }
  const [s1, s2] = v.s;
  const n1 = v.r1 + v.r2;
  const n2 = s1 + s2;
  const L = lcmInt(n1, n2);
  const f = fall(v);
  const T = n1 * v.unit;
  return [
    [
      step('P1', `Before: ${v.a} has $\\frac{${v.r1}}{${n1}}$ of the total. After: $\\frac{${s1}}{${n2}}$ of the total`, 'The gift moves between them, so the total stays the same. Compare fractions of the total.'),
      step('P1', `$\\frac{${v.r1}}{${n1}} - \\frac{${s1}}{${n2}} = \\frac{${(v.r1 * L) / n1}}{${L}} - \\frac{${(s1 * L) / n2}}{${L}} = ${frac(f).slice(1, -1)}$`, 'Use a common denominator.'),
      step('P1', `${frac(f)} of the total = ${bare(v, v.g)}, so the total = ${bare(v, v.g)} ${DIV} ${f.n} ${TIMES} ${f.d}`, `${possessive(v.a)} share fell by ${frac(f)} of the total, and that is the ${bare(v, v.g)} given.`),
      step('A1', amt(v, T), `Check: ${v.a} ${bare(v, v.r1 * v.unit)} ${MINUS} ${bare(v, v.g)} = ${bare(v, v.r1 * v.unit - v.g)}, ${v.b} ${bare(v, v.r2 * v.unit + v.g)}, in the ratio ${ratio(s1, s2)}.`),
    ],
  ];
}

function higherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  if (v.level === 'foundational') {
    const B = v.r2 * v.unit;
    const A = B + (v.r1 - v.r2) * v.unit;
    if (A * v.r2 !== B * v.r1 || answers[0].text !== amt(v, B)) p.push('b share');
    const [x, y] = answers[1].text.split(' : ').map(Number);
    // Cross-multiply, and the shown ratio must be in lowest terms.
    if ((A - v.g) * y !== (B + v.g) * x || gcdInt(x, y) !== 1) p.push('new ratio');
    return p;
  }
  if (v.level === 'core') {
    const [A, B, C] = [v.r1, v.r2, v.r3].map((r) => r * v.unit);
    if (A + B - C !== (v.r1 + v.r2 - v.r3) * v.unit || answers[0].text !== amt(v, C)) p.push('c share');
    return p;
  }
  // Try every total that splits r1 : r2 into whole amounts until the gift gives s1 : s2.
  const step_ = v.r1 + v.r2;
  let found = -1;
  for (let T = step_; T <= 1_000_000 && found < 0; T += step_) {
    const [A, B] = [(T / step_) * v.r1 - v.g, (T / step_) * v.r2 + v.g];
    if (A * v.s[1] === B * v.s[0]) found = T;
  }
  if (found < 0 || answers[0].text !== amt(v, found)) p.push('total');
  return p;
}

