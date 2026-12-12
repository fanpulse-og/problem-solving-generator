import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { box, lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, money, roundDp } from '../../engine/format';
import { Q, roundQ } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 2F Q19 / 2H Q6 (invest £5000 for two years in Bank G or
 * Bank H: how much more interest?), Set 24 2F Q15a (compound interest) and
 * Set 22 2F Q17 (car depreciates 15% a year). Stretch: after how many years
 * does the value first fall below a target?
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Higher versions (see ALT): rates in tenths of a percent, money in pounds. */
  e: Record<string, number>;
  name: string;
  other?: string;
  P: number; // £
  rG: Q; // compound % per year
  rH: Q; // simple % per year
  years: number;
  // stretch
  item: string;
  start: number; // £
  dep: number; // % per year
  target: number; // £
}

const compound = (P: number, r: Q, n: number) => {
  let v = Q.of(P);
  for (let i = 0; i < n; i++) v = v.mul(Q.of(1).add(r.div(100)));
  return v;
};
const simpleInterest = (P: number, r: Q, n: number) => Q.of(P).mul(r).div(100).mul(n);

/** Money to the nearest penny, flagging whether rounding was needed. */
function penny(q: Q): { text: string; rounded: boolean } {
  const r = roundQ(q, 2);
  return { text: money(r.mul(100).toInt()), rounded: !r.eq(q) };
}

function nearHalfPenny(q: Q): boolean {
  const pence = q.mul(100);
  const frac = pence.sub(Q.of(pence.floor()));
  return Math.abs(frac.toNumber() - 0.5) < 0.001;
}

function yearsBelow(v: V): number {
  let val = Q.of(v.start);
  let n = 0;
  while (!val.lt(v.target)) {
    val = val.mul(Q.of(100 - v.dep, 100));
    n++;
  }
  return n;
}

export default defineTemplate<V>({
  id: 'ratio-interest-compare',
  title: 'Compound and simple interest',
  strand: 'Ratio & Proportion',
  subtopic: 'Percentages',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'decide', stretch: 'measures' },
  calculator: 'calc',

  generate({ rng, level, tier }) {
    if (tier === 'H') {
      const [name, other] = names(rng, 2);
      return ALT[level].gen(rng, { level, tier, e: {}, name, other, P: 0, rG: Q.of(0), rH: Q.of(0), years: 0, item: rng.pick(['car', 'van', 'motorbike']), start: 0, dep: 0, target: 0 });
    }
    const [name] = names(rng, 1);
    const base = { level, tier, e: {}, name, P: 0, rG: Q.of(0), rH: Q.of(0), years: 2, item: '', start: 0, dep: 0, target: 0 };
    if (level === 'stretch') {
      const item = rng.pick(['car', 'van', 'motorbike', 'boat']);
      const start = rng.step(8000, 40000, 500);
      const dep = rng.int(8, 25);
      const target = rng.step(Math.round(start * 0.25), Math.round(start * 0.7), 500);
      const v = { ...base, item, start, dep, target };
      const n = yearsBelow(v);
      ensure(n >= 3 && n <= 9, 'sensible number of years');
      // Not too close to the target in the deciding years.
      const m = Q.of(100 - dep, 100);
      const before = Q.of(start).mul(powQ(m, n - 1)).toNumber();
      const at = Q.of(start).mul(powQ(m, n)).toNumber();
      ensure(Math.abs(before - target) / target > 0.01 && Math.abs(at - target) / target > 0.01, 'not borderline');
      return v;
    }
    const P = rng.step(1000, 20000, 500);
    const rG = Q.of(rng.int(15, 60), 10); // 1.5% to 6%
    const rH = level === 'core' ? rG.add(Q.of(rng.int(-5, 5), 10)) : Q.of(rng.int(15, 60), 10);
    const years = level === 'foundational' ? rng.int(2, 4) : 2;
    const v = { ...base, P, rG, rH, years };
    if (level === 'core') {
      // Compound at the lower rate must still beat simple at the higher rate.
      const g = compound(P, rG, 2).sub(P);
      const h = simpleInterest(P, rH, 2);
      ensure(g.sub(h).gt(5) && g.sub(h).lt(400), 'G must pay a worthwhile amount more');
      ensure(rH.isPositive(), 'positive rate');
      ensure(!nearHalfPenny(g.sub(h)), 'avoid half-penny rounding');
    } else ensure(!nearHalfPenny(compound(P, rG, 2)), 'avoid half-penny rounding');
    return v;
  },

  validate(v) {
    if (v.tier === 'H') return Object.values(v.e).every((x) => x > 0) ? [] : ['positive values'];
    const p: string[] = [];
    if (v.level !== 'stretch' && (v.P <= 0 || !v.rG.isPositive())) p.push('positive amounts');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return ALT[v.level].render(v);
    if (v.level === 'stretch') {
      return {
        stem: lines(`${v.name} buys a ${v.item} for £${int(v.start)}`, `The value of the ${v.item} decreases by ${v.dep}% each year.`),
        parts: [single(3, text(`After how many whole years will the value of the ${v.item} first be less than £${int(v.target)}?`), text('You must show your working.'))],
      };
    }
    if (v.level === 'foundational') {
      const amt = penny(compound(v.P, v.rG, 2));
      return {
        stem: [text(`${v.name} is going to invest £${int(v.P)}`)],
        parts: [
          part('a', 2, text(`Bank H pays ${dec(v.rH)}% simple interest each year.`), text(`Work out the total interest ${v.name} would get from Bank H after ${v.years} years.`)),
          part('b', 2, text(`Bank G pays ${dec(v.rG)}% compound interest each year.`), text(`Work out how much money ${v.name} would have in Bank G at the end of 2 years.`), ...(amt.rounded ? [text('Give your answer to the nearest penny.')] : [])),
        ],
      };
    }
    const diff = penny(compound(v.P, v.rG, 2).sub(v.P).sub(simpleInterest(v.P, v.rH, 2)));
    return {
      stem: [
        text(`${v.name} is going to invest £${int(v.P)} for 2 years.`),
        text(`${v.name} can invest the money in Bank G or in Bank H.`),
        box('Bank G', `${dec(v.rG)}% per year compound interest`),
        box('Bank H', `${dec(v.rH)}% per year simple interest`),
        text(`The total interest ${v.name} would get from Bank G is more than the total interest from Bank H.`),
      ],
      parts: [single(4, text('How much more?'), ...(diff.rounded ? [text('Give your answer to the nearest penny.')] : []))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return ALT[v.level].answer(v);
    if (v.level === 'stretch') return [{ text: `${yearsBelow(v)} years` }];
    if (v.level === 'foundational') return [{ text: penny(simpleInterest(v.P, v.rH, v.years)).text }, { text: penny(compound(v.P, v.rG, 2)).text }];
    return [{ text: penny(compound(v.P, v.rG, 2).sub(v.P).sub(simpleInterest(v.P, v.rH, 2))).text }];
  },

  markScheme(v) {
    if (v.tier === 'H') return ALT[v.level].scheme(v);
    if (v.level === 'stretch') {
      const m = Q.of(100 - v.dep, 100);
      const n = yearsBelow(v);
      const fmt = (k: number) => `£${int(Q.of(v.start).mul(powQ(m, k)).floor())}`;
      return [
        [
          step('M1', `Multiplier = 1 − ${dec(Q.of(v.dep, 100))} = ${dec(m)}`, `Losing ${v.dep}% leaves ${100 - v.dep}% each year.`),
          step('M1', `After ${n - 1} years: £${int(v.start)} ${TIMES} $${dec(m)}^{${n - 1}}$ = ${fmt(n - 1)}…  After ${n} years: ${fmt(n)}…`, 'Keep multiplying by the multiplier until the value drops below the target.'),
          step('A1', `${n} years`, `After ${n - 1} years it is still at least £${int(v.target)}, so the answer is ${n}.`),
        ],
      ];
    }
    const g2 = compound(v.P, v.rG, 2);
    const mG = Q.of(1).add(v.rG.div(100));
    if (v.level === 'foundational') {
      const si = simpleInterest(v.P, v.rH, v.years);
      return [
        [step('M1', `${dec(v.rH)}% of £${int(v.P)} = ${penny(si.div(v.years)).text} per year, ${TIMES} ${v.years}`, 'Simple interest is the same amount every year.'), step('A1', penny(si).text, 'This is the interest only.')],
        [step('M1', `£${int(v.P)} ${TIMES} ${dec(mG)}²`, `Compound interest: multiply by ${dec(mG)} once for each year.`), step('A1', penny(g2).text, 'This is the total in the account, not just the interest.')],
      ];
    }
    const gi = g2.sub(v.P);
    const hi = simpleInterest(v.P, v.rH, 2);
    return [
      [
        step('P1', `Bank G: £${int(v.P)} ${TIMES} ${dec(mG)}² = ${penny(g2).text}`, `Compound: multiply by ${dec(mG)} for each of the 2 years.`),
        step('P1', `Interest from G: ${penny(g2).text} ${MINUS} £${int(v.P)} = ${penny(gi).text}`, 'Subtract what was put in to get just the interest.'),
        step('P1', `Bank H: ${dec(v.rH)}% of £${int(v.P)} ${TIMES} 2 = ${penny(hi).text}`, 'Simple interest: the same amount each year.'),
        step('A1', `${penny(gi).text} ${MINUS} ${penny(hi).text} = ${penny(gi.sub(hi)).text}`, 'Compare interest with interest.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level !== 'foundational') return [];
    const rH = v.rH.toNumber();
    const rG = v.rG.toNumber();
    const pounds = (x: number) => money(Math.round(x * 100));
    return [
      { value: pounds((v.P * rH) / 100), say: `That is the interest for one year. Simple interest is the same every year, so multiply by ${v.years}.` },
      { value: pounds(v.P + (v.P * rH * v.years) / 100), say: 'That is the total in the account. The question asks for the interest only: do not add the money invested.' },
      { part: 1, value: pounds(v.P + (2 * v.P * rG) / 100), say: `That is simple interest. With compound interest, the second year's interest is on the new amount: multiply by ${1 + rG / 100} once for each year.` },
      { part: 1, value: pounds(v.P * (1 + rG / 100) ** 2 - v.P), say: 'That is the interest earned. The question asks how much money there would be in the bank: add on the money invested.' },
    ];
  },
  check(v, answers) {
    if (v.tier === 'H') return ALT[v.level].check(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      // Year by year, subtracting the percentage (not using a multiplier).
      let val = Q.of(v.start);
      let n = 0;
      while (val.cmp(v.target) >= 0) {
        val = val.sub(val.mul(v.dep).div(100));
        n++;
      }
      if (answers[0].text !== `${n} years`) p.push('years');
      return p;
    }
    // Add the interest year by year.
    let g = Q.of(v.P);
    for (let y = 0; y < 2; y++) g = g.add(g.mul(v.rG).div(100));
    let h = Q.of(0);
    for (let y = 0; y < (v.level === 'foundational' ? v.years : 2); y++) h = h.add(Q.of(v.P).mul(v.rH).div(100));
    if (v.level === 'foundational') {
      if (answers[0].text !== penny(h).text || answers[1].text !== penny(g).text) p.push('foundational');
    } else if (answers[0].text !== penny(g.sub(v.P).sub(h)).text) p.push('difference');
    return p;
  },

  key: (v) => (v.tier === 'H' ? `H|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.P}|${v.rG}|${v.rH}|${v.years}|${v.start}|${v.dep}|${v.target}`,
});

function powQ(q: Q, n: number): Q {
  let r = Q.of(1);
  for (let i = 0; i < n; i++) r = r.mul(q);
  return r;
}


// ---------------------------------------------------------------- Higher
// Foundation keeps the questions above. Higher uses powers of the multiplier
// over n years, works backwards from a value to the rate (a square root), and
// compares a growing investment with a depreciating car year by year.

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
/** Percentage in tenths: 35 -> multiplier 1.035. */
const mul = (tenths: number) => Q.of(1000 + tenths, 1000);
const pctT = (tenths: number) => dec(Q.of(tenths, 10));
const pounds = (q: Q) => penny(q).text;
function nearHalf(q: Q, dp: number): boolean {
  const s = q.mul(10 ** dp);
  return Math.abs(s.sub(Q.of(s.floor())).toNumber() - 0.5) < 0.002;
}
/** First whole year in which the investment is worth more than the car. */
function overtake(e: Record<string, number>): number {
  let n = 0;
  while (Q.of(e.A).mul(mul(e.g).pow(n)).cmp(Q.of(e.B).mul(Q.of(100 - e.d, 100).pow(n))) <= 0) n++;
  return n;
}

const ALT: Record<V['level'], Alt> = {
  // Practice: compound interest over n years, and the interest as a percentage.
  foundational: {
    gen(rng, v) {
      const P = rng.step(1000, 20000, 500);
      const r = rng.int(15, 60);
      const n = rng.int(3, 6);
      const value = Q.of(P).mul(mul(r).pow(n));
      ensure(!nearHalf(value, 2) && !nearHalf(mul(r).pow(n).sub(1).mul(100), 1), 'not on a rounding boundary');
      ensure(!roundDp(mul(r).pow(n).sub(1).mul(100), 1).endsWith('.0'), 'no trailing .0');
      return { ...v, e: { P, r, n } };
    },
    render(v) {
      const { P, r, n } = v.e;
      return {
        stem: lines(`${v.name} invests £${int(P)} for ${n} years.`, `The investment gets ${pctT(r)}% per year compound interest.`),
        parts: [
          part('a', 2, text(`Work out the value of ${v.name}’s investment at the end of ${n} years.`), text('Give your answer to the nearest penny.')),
          part('b', 2, text(`Work out the total interest ${v.name} gets as a percentage of £${int(P)}`), text('Give your answer correct to 1 decimal place.')),
        ],
      };
    },
    answer(v) {
      const { P, r, n } = v.e;
      return [{ text: pounds(Q.of(P).mul(mul(r).pow(n))) }, { text: `${roundDp(mul(r).pow(n).sub(1).mul(100), 1)}%` }];
    },
    scheme(v) {
      const { P, r, n } = v.e;
      const value = Q.of(P).mul(mul(r).pow(n));
      return [
        [step('M1', `£${int(P)} ${TIMES} $${dec(mul(r))}^{${n}}$`, `Multiply by ${dec(mul(r))} once for each of the ${n} years: use the power key.`), step('A1', pounds(value), 'The total value, to the nearest penny.')],
        [step('M1', `(${pounds(value)} ${MINUS} £${int(P)}) ${DIV} ${int(P)} ${TIMES} 100`, 'Interest = value − amount invested; then as a percentage of the amount invested.'), step('A1', `${roundDp(mul(r).pow(n).sub(1).mul(100), 1)}%`, `This is more than ${n} ${TIMES} ${pctT(r)}%, because interest is earned on the interest too.`)],
      ];
    },
    check(v, a) {
      // Year by year, adding the interest each time.
      const { P, r, n } = v.e;
      let val = Q.of(P);
      for (let y = 0; y < n; y++) val = val.add(val.mul(r).div(1000));
      const p: string[] = [];
      if (a[0].text !== pounds(val)) p.push('value');
      if (Math.abs(Number(a[1].text.replace('%', '')) - (val.toNumber() / P - 1) * 100) > 0.05) p.push('percentage');
      return p;
    },
  },
  // Apply: from the value after 2 years back to the rate, then forwards again.
  core: {
    gen(rng, v) {
      const P = rng.step(1000, 20000, 500);
      const r = rng.int(2, 9) * 10;
      const n = rng.int(4, 6);
      ensure(!nearHalf(Q.of(P).mul(mul(r).pow(n)), 2), 'not on a rounding boundary');
      return { ...v, e: { P, r, n } };
    },
    render(v) {
      const { P, r, n } = v.e;
      return {
        stem: lines(`${v.name} invests £${int(P)} in a savings account.`, 'The account pays $r$% per year compound interest.', `At the end of 2 years, the account is worth ${pounds(Q.of(P).mul(mul(r).pow(2)))}`),
        parts: [
          part('a', 3, text('Work out the value of $r$')),
          part('b', 2, text(`${v.name} leaves the money in the account at the same rate.`), text(`Work out the value of the account at the end of ${n} years.`), text('Give your answer to the nearest penny.')),
        ],
      };
    },
    answer(v) {
      const { P, r, n } = v.e;
      return [{ text: `$r$ = ${pctT(r)}` }, { text: pounds(Q.of(P).mul(mul(r).pow(n))) }];
    },
    scheme(v) {
      const { P, r, n } = v.e;
      const A = Q.of(P).mul(mul(r).pow(2));
      return [
        [
          step('M1', `${pounds(A)} ${DIV} £${int(P)} = ${dec(mul(r).pow(2))}`, 'This is the multiplier for 2 years: (multiplier)².'),
          step('M1', `$\\sqrt{${dec(mul(r).pow(2))}}$ = ${dec(mul(r))}`, 'Square root to get the multiplier for one year.'),
          step('A1', `$r$ = ${pctT(r)}`, `${dec(mul(r))} means an increase of ${pctT(r)}% each year.`),
        ],
        [step('M1', `£${int(P)} ${TIMES} $${dec(mul(r))}^{${n}}$`, `Or ${pounds(A)} ${TIMES} $${dec(mul(r))}^{${n - 2}}$ for the remaining years.`), step('A1', pounds(Q.of(P).mul(mul(r).pow(n))), 'To the nearest penny.')],
      ];
    },
    check(v, a) {
      // Try each whole-number rate from 1% to 20% on the stated values.
      const { P, r, n } = v.e;
      const A = Q.of(P).mul(mul(r).pow(2));
      const found = [...Array(20)].map((_, i) => i + 1).filter((k) => Q.of(P).mul(Q.of(100 + k, 100).pow(2)).eq(A));
      const p: string[] = [];
      if (found.length !== 1 || a[0].text !== `$r$ = ${found[0]}`) p.push('rate');
      let val = A;
      for (let y = 2; y < n; y++) val = val.add(val.mul(found[0] ?? 0).div(100));
      if (a[1].text !== pounds(val)) p.push('value');
      return p;
    },
  },
  // Extend: an investment growing and a car losing value; when does one pass the other?
  stretch: {
    gen(rng, v) {
      const A = rng.step(2000, 9000, 500);
      const B = rng.step(10000, 30000, 1000);
      const g = rng.int(2, 8) * 10;
      const d = rng.int(8, 20);
      const e = { A, B, g, d };
      const n = overtake(e);
      ensure(n >= 3 && n <= 9, 'a sensible number of years');
      const gap = (k: number) => Math.abs(Q.of(A).mul(mul(g).pow(k)).toNumber() / Q.of(B).mul(Q.of(100 - d, 100).pow(k)).toNumber() - 1);
      ensure(gap(n) > 0.02 && gap(n - 1) > 0.02, 'not borderline');
      return { ...v, e };
    },
    render(v) {
      const { A, B, g, d } = v.e;
      return {
        stem: lines(`${v.name} invests £${int(A)} at ${pctT(g)}% per year compound interest.`, `On the same day, ${v.other} buys a ${v.item} for £${int(B)}`, `The value of the ${v.item} decreases by ${d}% each year.`),
        parts: [single(4, text(`At the end of how many whole years will ${v.name}’s investment first be worth more than ${v.other}’s ${v.item}?`), text('You must show your working.'))],
      };
    },
    answer: (v) => [{ text: `${overtake(v.e)} years` }],
    scheme(v) {
      const { A, B, g, d } = v.e;
      const n = overtake(v.e);
      const inv = (k: number) => pounds(Q.of(A).mul(mul(g).pow(k)));
      const car = (k: number) => pounds(Q.of(B).mul(Q.of(100 - d, 100).pow(k)));
      return [
        [
          step('M1', `Multipliers ${dec(mul(g))} and ${dec(Q.of(100 - d, 100))}`, `Interest of ${pctT(g)}% multiplies by ${dec(mul(g))}; losing ${d}% multiplies by ${dec(Q.of(100 - d, 100))}.`),
          step('M1', `After ${n - 1} years: investment ${inv(n - 1)}, ${v.item} ${car(n - 1)}`, 'Use powers, or multiply year by year, for both.'),
          step('M1', `After ${n} years: investment ${inv(n)}, ${v.item} ${car(n)}`, 'Keep going until the investment is worth more.'),
          step('A1', `${n} years`, `After ${n - 1} years the ${v.item} is still worth more, so the answer is ${n}.`),
        ],
      ];
    },
    check(v, a) {
      // Year by year with the percentages (no multipliers).
      let inv = Q.of(v.e.A);
      let car = Q.of(v.e.B);
      let n = 0;
      while (!inv.gt(car)) {
        inv = inv.add(inv.mul(v.e.g).div(1000));
        car = car.sub(car.mul(v.e.d).div(100));
        n++;
      }
      return a[0].text === `${n} years` ? [] : [`expected ${n}`];
    },
  },
};
