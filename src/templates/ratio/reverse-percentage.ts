import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { Reject, dec, ensure, money } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { Q, gcdInt, lcmInt } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 22 2H Q6 (cinema ticket after a 12% increase is £18.20, find
 * the original) and Set 23 2F Q18b / Set 24 2F Q15b (van and investment that
 * decreased). Stretch reverses two years of depreciation.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Higher versions (see ALT): money in pence. */
  e: Record<string, number>;
  name: string;
  ctx: { item: string; up: string; down: string };
  pct: number;
  increase: boolean;
  originalP: number; // pence
  forwardP: number; // foundational (a): a different item's price before the change
  items: [string, string]; // foundational: two different items
  years: number;
  nc: boolean; // stretch: undo one year at a time (÷ 0.8 twice), not ÷ 0.64
}

const CONTEXTS = [
  { item: 'the cost of an adult cinema ticket', up: 'A cinema increased the cost of an adult ticket by', down: 'In a sale, a cinema reduced the cost of an adult ticket by' },
  { item: 'the price of a bike', up: 'A shop increased the price of a bike by', down: 'In a sale, a shop reduced the price of a bike by' },
  { item: 'the cost of a train season ticket', up: 'A train company increased the cost of a season ticket by', down: 'A train company reduced the cost of a season ticket by' },
  { item: 'the price of a games console', up: 'A shop increased the price of a games console by', down: 'In a sale, a shop reduced the price of a games console by' },
];

const ITEMS = ['lamp', 'rug', 'kettle', 'jacket', 'pair of trainers', 'tent', 'desk', 'mirror'];

const mult = (v: V) => Q.of(v.increase ? 100 + v.pct : 100 - v.pct, 100);
const after = (v: V) => mult(v).mul(v.originalP); // pence

export default defineTemplate<V>({
  id: 'ratio-reverse-percentage',
  title: 'Reverse percentages',
  strand: 'Ratio & Proportion',
  subtopic: 'Percentages',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'backwards',
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'H') {
      const [name] = names(rng, 1);
      return retry(() => ALT[level].gen(rng, { level, tier, e: {}, name, ctx: CONTEXTS[0], pct: 0, increase: false, originalP: 0, forwardP: 0, items: [rng.pick(ITEMS), ''], years: 0, nc: calc === 'non-calc' }));
    }
    const [name] = names(rng, 1);
    const friendly = calc === 'non-calc';
    const ctx = rng.pick(CONTEXTS);
    if (level === 'stretch') {
      // Value falls by pct% each year for `years` years.
      // Non-calculator: multipliers 0.81 and 0.64 can be reversed by hand.
      const pct = friendly ? rng.pick([10, 20]) : rng.int(3, 18);
      const years = 2;
      const m2 = (100 - pct) ** 2; // over 10 000
      // originalP × m2 / 10 000 must be whole pence: originalP multiple of 10 000 / gcd.
      const unit0 = 10000 / gcdInt(m2, 10000);
      const unit = friendly ? lcmInt(unit0, 10000) : unit0; // non-calculator: whole £100s
      const originalP = rng.int(Math.ceil(800000 / unit), Math.floor(4000000 / unit)) * unit;
      return { level, tier, e: {}, name, ctx: { item: 'the value of the car', up: '', down: '' }, pct, increase: false, originalP, forwardP: 0, items: ['', ''], years, nc: friendly };
    }
    const increase = rng.chance(0.5);
    const pct = friendly || level === 'foundational' ? rng.pick([10, 20, 25, 5, 15, 30]) : rng.int(3, 35);
    // Original in pounds (or 10p steps for calculator), chosen so the new price is whole pence.
    const m = Q.of(increase ? 100 + pct : 100 - pct, 100);
    const step = friendly ? 100 : 10;
    let originalP = rng.step(1000, 60000, step);
    originalP = Math.round(originalP / Number(m.d)) * Number(m.d) || Number(m.d);
    const v: V = { level, tier, e: {}, name, ctx, pct, increase, originalP, forwardP: 0, items: rng.sample(ITEMS, 2) as [string, string], years: 0, nc: friendly };
    ensure(after(v).isInt(), 'new price must be whole pence');
    if (friendly) ensure(after(v).toInt() % 5 === 0 && originalP % 100 === 0, 'friendly prices');
    if (level === 'foundational') {
      v.forwardP = rng.step(1000, 30000, 100);
      ensure(mult(v).mul(v.forwardP).isInt(), 'forward price whole pence');
    }
    return v;
  },

  validate(v) {
    if (v.tier === 'H') return Object.values(v.e).every((x) => x > 0) ? [] : ['positive values'];
    const p: string[] = [];
    if (!after(v).isInt()) p.push('new price not whole pence');
    if (v.level === 'stretch' && !Q.of(100 - v.pct, 100).mul(Q.of(100 - v.pct, 100)).mul(v.originalP).isInt()) p.push('value after 2 years not whole pence');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return ALT[v.level].render(v);
    if (v.level === 'stretch') {
      const end = Q.of(100 - v.pct, 100).mul(Q.of(100 - v.pct, 100)).mul(v.originalP).toInt();
      return {
        stem: lines(`${v.name} bought a car.`, `The value of the car decreased by ${v.pct}% each year.`, `At the end of 2 years, the value of the car was ${money(end)}`),
        parts: [single(3, text(`Work out how much ${v.name} paid for the car.`))],
      };
    }
    const change = `${v.increase ? v.ctx.up : v.ctx.down} ${v.pct}%`;
    const afterLine = `After the ${v.increase ? 'increase' : 'reduction'}, ${v.ctx.item} was ${money(after(v).toInt())}`;
    if (v.level === 'foundational') {
      const chg = v.increase ? 'increase' : 'reduction';
      const [a, b] = v.items;
      return {
        stem: [text(v.increase ? `A shop increased all of its prices by ${v.pct}%.` : `In a sale, a shop reduced all of its prices by ${v.pct}%.`)],
        parts: [
          part('a', 2, text(`Before the ${chg}, the price of a ${a} was ${money(v.forwardP)}`), text(`Work out the price of the ${a} after the ${chg}.`)),
          part('b', 3, text(`After the ${chg}, the price of a ${b} was ${money(after(v).toInt())}`), text(`Work out the price of the ${b} before the ${chg}.`)),
        ],
      };
    }
    return { stem: lines(`${change}.`, afterLine), parts: [single(3, text(`Work out ${v.ctx.item} before the ${v.increase ? 'increase' : 'reduction'}.`))] };
  },

  answer(v) {
    if (v.tier === 'H') return ALT[v.level].answer(v);
    if (v.level === 'foundational') return [{ text: money(mult(v).mul(v.forwardP).toInt()) }, { text: money(v.originalP) }];
    return [{ text: money(v.originalP) }];
  },

  markScheme(v) {
    if (v.tier === 'H') return ALT[v.level].scheme(v);
    const m = mult(v);
    const pctAfter = v.increase ? 100 + v.pct : 100 - v.pct;
    if (v.level === 'stretch') {
      const m1 = Q.of(100 - v.pct, 100);
      const end = m1.mul(m1).mul(v.originalP).toInt();
      if (v.nc) {
        // Without a calculator, undo one year at a time: two easy divisions instead of ÷ 0.64.
        const mid = m1.mul(v.originalP).toInt();
        return [
          [
            step('P1', `Multiplier = 1 − ${dec(Q.of(v.pct, 100))} = ${dec(m1)} each year`, `A decrease of ${v.pct}% leaves ${100 - v.pct}% each year.`),
            step('P1', `${money(end)} ${DIV} ${dec(m1)} = ${money(mid)}`, 'Work backwards one year: divide by the multiplier (don’t add the percentage back on).'),
            step('A1', `${money(mid)} ${DIV} ${dec(m1)} = ${money(v.originalP)}`, 'And again for the other year.'),
          ],
        ];
      }
      return [
        [
          step('P1', `Multiplier = 1 − ${dec(Q.of(v.pct, 100))} = ${dec(m1)}, over 2 years: ${dec(m1)}² = ${dec(m1.mul(m1))}`, 'Each year the value is multiplied by the same amount, so square it for 2 years.'),
          step('P1', `${money(end)} ${DIV} ${dec(m1.mul(m1))}`, 'Work backwards: divide by the multiplier (don’t add the percentage back on).'),
          step('A1', money(v.originalP), `Check: ${money(v.originalP)} × ${dec(m1)} × ${dec(m1)} = ${money(end)}`),
        ],
      ];
    }
    const reverse = [
      step('P1', `${money(after(v).toInt())} is ${pctAfter}% of the original price`, `The new price is ${v.increase ? `100% + ${v.pct}%` : `100% − ${v.pct}%`} of the price before.`),
      step('P1', `${money(after(v).toInt())} ${DIV} ${dec(m)}  (or ÷ ${pctAfter} ${TIMES} 100)`, `Divide by the multiplier ${dec(m)}. Finding ${v.pct}% of the new price is the common mistake.`),
      step('A1', money(v.originalP), `Check: ${v.increase ? 'increase' : 'decrease'} ${money(v.originalP)} by ${v.pct}%.`),
    ];
    if (v.level === 'foundational') {
      const fwd = mult(v).mul(v.forwardP).toInt();
      return [
        [step('M1', `${v.pct}% of ${money(v.forwardP)} = ${money(Q.of(v.pct, 100).mul(v.forwardP).toInt())}`, `Find ${v.pct}% first (10% is ÷ 10).`), step('A1', `${money(v.forwardP)} ${v.increase ? '+' : '−'} ${money(Q.of(v.pct, 100).mul(v.forwardP).toInt())} = ${money(fwd)}`, v.increase ? 'Add it on.' : 'Take it off.')],
        reverse,
      ];
    }
    return [reverse];
  },

  mistakes(v) {
    const pen = (x: number) => money(Math.round(x));
    const upN = (p: number) => (100 + p) / 100;
    const downN = (p: number) => (100 - p) / 100;
    if (v.tier === 'H') {
      if (v.level === 'foundational') {
        const { p, q, O } = v.e;
        const X = O * upN(p) * downN(q);
        return [
          { value: pen(X * upN(q) * downN(p)), say: `Adding back ${q}% and taking off ${p}% does not undo the changes: each percentage was of a different price. Undo one change at a time by dividing by its multiplier, starting with the sale.` },
          { value: pen(X / ((100 + p - q) / 100)), say: `You cannot combine the percentages into one change of ${p - q}%: the ${q}% was taken off the increased price. Undo the sale first (divide by ${downN(q)}), then the increase.` },
        ];
      }
      if (v.level === 'core') {
        const { p, C } = v.e;
        const S = C * upN(p);
        return [{ value: pen(S * downN(p)), say: `Taking ${p}% off the selling price is the common mistake: the profit is ${p}% of the cost price, not of the selling price. The selling price is ${100 + p}% of the cost price, so divide by ${upN(p)}.` }];
      }
      const { r, I, W } = v.e;
      const X = upN(r) * (upN(r) * I - W);
      return [
        { value: pen(X / upN(r) / upN(r)), say: `That ignores the ${money(W)} taken out. Undo the second year's interest, add the ${money(W)} back, then undo the first year's interest.` },
        { value: pen((X / upN(r) - W) / upN(r)), say: `Working backwards, the ${money(W)} that was taken out needs to be added back, not taken away.` },
        { value: pen(X * downN(r) * downN(r) + W), say: `Taking ${r}% off does not undo adding ${r}% interest. Divide by the multiplier ${upN(r)} instead.` },
      ];
    }
    const part = v.level === 'foundational' ? 1 : 0;
    const m = v.increase ? upN(v.pct) : downN(v.pct);
    if (v.level === 'stretch') {
      const A = v.originalP * m ** v.years;
      return [
        { value: pen(A * upN(v.pct) ** v.years), say: `Adding ${v.pct}% back on does not undo a ${v.pct}% fall: each year's ${v.pct}% was of a bigger value. Divide by ${m} once for each year.` },
        { value: pen(A / m), say: `That undoes only one year. Divide by ${m} once for each of the ${v.years} years.` },
        { value: pen(A * m ** v.years), say: `Multiplying by ${m} moves the value further forwards in time. To go back, divide by ${m} for each year.` },
      ];
    }
    const A = v.originalP * m;
    const back = v.increase ? downN(v.pct) : upN(v.pct);
    return [
      { part, value: pen(A * back), say: `${v.increase ? 'Taking' : 'Adding'} ${v.pct}% ${v.increase ? 'off' : 'back on'} does not undo the change: the ${v.pct}% was of the original price, not this one. This price is ${v.increase ? 100 + v.pct : 100 - v.pct}% of the original, so divide by ${m}.` },
      { part, value: pen(A * m), say: `Multiplying by ${m} changes the price again. To undo the change, divide by ${m}.` },
    ];
  },
  check(v, answers) {
    if (v.tier === 'H') return ALT[v.level].check(v, answers);
    const p: string[] = [];
    // Forwards from the answer must reproduce the given price.
    if (v.level === 'stretch') {
      let val = Q.of(v.originalP);
      for (let y = 0; y < 2; y++) val = val.sub(val.mul(v.pct).div(100));
      const given = Q.of(100 - v.pct, 100).mul(Q.of(100 - v.pct, 100)).mul(v.originalP);
      if (!val.eq(given)) p.push('two-year value');
    } else {
      const change = Q.of(v.originalP).mul(v.pct).div(100);
      const fwd = v.increase ? Q.of(v.originalP).add(change) : Q.of(v.originalP).sub(change);
      if (!fwd.eq(after(v))) p.push('forward mismatch');
    }
    if (answers[answers.length - 1].text !== money(v.originalP)) p.push('answer');
    return p;
  },

  key: (v) => (v.tier === 'H' ? `H|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.pct}|${v.increase}|${v.originalP}|${v.forwardP}`,
});

// ---------------------------------------------------------------- Higher
// KS3 and Foundation keep the questions above. Higher reverses two different
// percentage changes, finds a cost price and then a profit or loss after a
// discount, and works back through compound interest with a withdrawal.

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 200) throw e;
    }
  }
}
const up = (p: number) => Q.of(100 + p, 100);
const down = (p: number) => Q.of(100 - p, 100);
const pctPick = (rng: Rng, nc: boolean) => (nc ? rng.pick([10, 20, 25, 30, 40, 50]) : rng.int(4, 40));
const signedPct = (q: Q) => `${dec(q.gt(0) ? q : q.neg())}% ${q.gt(0) ? 'profit' : 'loss'}`;

const ALT: Record<V['level'], Alt> = {
  // Practice: an increase, then a sale; back to the first price.
  foundational: {
    gen(rng, v) {
      const p = pctPick(rng, v.nc);
      const q = pctPick(rng, v.nc);
      const O = rng.step(20, 400, v.nc ? 10 : 1) * 100;
      const Y = up(p).mul(O);
      const X = down(q).mul(Y);
      ensure(p !== q && Y.isInt() && X.isInt() && !up(p).mul(down(q)).eq(1), 'whole pence');
      if (v.nc) ensure(Y.toInt() % 100 === 0 && X.toInt() % 10 === 0, 'friendly prices');
      return { ...v, e: { p, q, O } };
    },
    render(v) {
      const { p, q, O } = v.e;
      const X = down(q).mul(up(p).mul(O)).toInt();
      const item = v.items[0];
      return {
        stem: lines(`A shop increased the price of a ${item} by ${p}%.`, `Later, in a sale, the shop reduced the new price by ${q}%.`, `In the sale, the price of the ${item} is ${money(X)}`),
        parts: [single(3, text(`Work out the price of the ${item} before the increase.`))],
      };
    },
    answer: (v) => [{ text: money(v.e.O) }],
    scheme(v) {
      const { p, q, O } = v.e;
      const Y = up(p).mul(O).toInt();
      const X = down(q).mul(Y).toInt();
      return [
        [
          step('P1', `${money(X)} ${DIV} ${dec(down(q))} = ${money(Y)}`, `Undo the sale first: ${100 - q}% of the price before the sale is ${money(X)}.`),
          step('P1', `${money(Y)} ${DIV} ${dec(up(p))}`, `Then undo the increase: divide by ${dec(up(p))}.`),
          step('A1', money(O), `Not the same as adding ${q}% and taking off ${p}%: each percentage is of a different amount.`),
        ],
      ];
    },
    check(v, a) {
      // Forwards from the answer, adding and taking off the percentages.
      const O = Q.of(a[0].text.replace(/[£\s,]/g, '')).mul(100);
      const Y = O.add(O.mul(v.e.p).div(100));
      const X = Y.sub(Y.mul(v.e.q).div(100));
      return X.eq(down(v.e.q).mul(up(v.e.p).mul(v.e.O))) ? [] : ['original'];
    },
  },
  // Apply: cost price from a selling price, then profit or loss after a discount.
  core: {
    gen(rng, v) {
      const p = v.nc ? rng.pick([20, 25, 40, 50, 60]) : rng.int(15, 60);
      const q = v.nc ? rng.pick([10, 20, 25, 30, 40]) : rng.int(5, 40);
      const C = rng.step(10, 300, v.nc ? 5 : 1) * 100;
      const S = up(p).mul(C);
      const T = down(q).mul(S);
      const pc = T.div(C).sub(1).mul(100);
      ensure(S.isInt() && T.isInt() && !pc.eq(0) && pc.terminatesWithin(1), 'whole pence and a tidy percentage');
      if (v.nc) ensure(S.toInt() % 100 === 0, 'whole pounds');
      return { ...v, e: { p, q, C } };
    },
    render(v) {
      const { p, q, C } = v.e;
      const item = v.items[0];
      return {
        stem: lines(`A shop sells a ${item} for ${money(up(p).mul(C).toInt())}`, `At this price the shop makes a profit of ${p}% on the cost price.`),
        parts: [
          part('a', 3, text(`Work out the cost price of the ${item}.`)),
          part('b', 2, text(`In a sale, the shop reduces the selling price of the ${item} by ${q}%.`), text(`Work out the percentage profit or loss the shop now makes on the cost price.`), text('State whether it is a profit or a loss.')),
        ],
      };
    },
    answer: (v) => [{ text: money(v.e.C) }, { text: signedPct(down(v.e.q).mul(up(v.e.p)).sub(1).mul(100)) }],
    scheme(v) {
      const { p, q, C } = v.e;
      const S = up(p).mul(C).toInt();
      const T = down(q).mul(S).toInt();
      const pc = Q.of(T - C, C).mul(100);
      return [
        [
          step('P1', `${money(S)} is ${100 + p}% of the cost price`, 'The cost price is 100%; the profit is added on top.'),
          step('P1', `${money(S)} ${DIV} ${dec(up(p))}`, `Divide by ${dec(up(p))}. Taking ${p}% off ${money(S)} is the common mistake.`),
          step('A1', money(C), `Check: ${money(C)} + ${p}% = ${money(S)}`),
        ],
        [
          step('M1', `${money(S)} ${TIMES} ${dec(down(q))} = ${money(T)}; (${money(T)} ${MINUS} ${money(C)}) ${DIV} ${money(C)} ${TIMES} 100`, 'Sale price, then the change as a percentage of the COST price.'),
          step('A1', signedPct(pc), pc.gt(0) ? 'Still above the cost price, so a profit.' : 'Below the cost price, so a loss.'),
        ],
      ];
    },
    check(v, a) {
      // Multipliers: cost × (1 + p) × (1 − q) against cost.
      const { p, q, C } = v.e;
      const S = Q.of(C).add(Q.of(C * p, 100));
      const T = S.sub(S.mul(q).div(100));
      const p2: string[] = [];
      if (Q.of(a[0].text.replace(/[£\s,]/g, '')).mul(100).mul(up(p)).cmp(S) !== 0) p2.push('cost');
      if (a[1].text !== signedPct(T.sub(C).div(C).mul(100))) p2.push('percentage');
      return p2;
    },
  },
  // Extend: compound interest with money taken out after the first year.
  stretch: {
    gen(rng, v) {
      const r = v.nc ? rng.pick([5, 10]) : rng.int(2, 9);
      const I = rng.step(10, 100, 1) * (v.nc ? 10000 : 5000);
      const W = rng.step(2, 20, 1) * (v.nc ? 5000 : 2500);
      const Y = up(r).mul(I).sub(W);
      const X = up(r).mul(Y);
      ensure(Y.gt(Q.of(I, 2)) && X.isInt() && Y.isInt(), 'whole pence, and most of the money left in');
      return { ...v, e: { r, I, W } };
    },
    render(v) {
      const { r, I, W } = v.e;
      const X = up(r).mul(up(r).mul(I).sub(W)).toInt();
      return {
        stem: lines(`${v.name} invested some money in a savings account.`, `The account paid ${r}% per year compound interest.`, `At the end of the first year, after the interest was added, ${v.name} took ${money(W)} out of the account.`, `At the end of the second year, after the interest was added, there was ${money(X)} in the account.`),
        parts: [single(4, text(`Work out how much money ${v.name} invested.`))],
      };
    },
    answer: (v) => [{ text: money(v.e.I) }],
    scheme(v) {
      const { r, I, W } = v.e;
      const Y = up(r).mul(I).sub(W).toInt();
      const X = up(r).mul(Y).toInt();
      return [
        [
          step('P1', `${money(X)} ${DIV} ${dec(up(r))} = ${money(Y)}`, 'Undo the second year’s interest: divide by the multiplier.'),
          step('P1', `${money(Y)} + ${money(W)} = ${money(Y + W)}`, 'Put back the money that was taken out.'),
          step('P1', `${money(Y + W)} ${DIV} ${dec(up(r))}`, 'Undo the first year’s interest.'),
          step('A1', money(I), `Check forwards: ${money(I)} ${TIMES} ${dec(up(r))} ${MINUS} ${money(W)}, then ${TIMES} ${dec(up(r))} = ${money(X)}`),
        ],
      ];
    },
    check(v, a) {
      // Solve m(mI − W) = X for I directly.
      const { r, I, W } = v.e;
      const X = up(r).mul(up(r).mul(I).sub(W));
      const got = X.div(up(r).mul(up(r))).add(Q.of(W).div(up(r)));
      return a[0].text === money(got.toInt()) ? [] : ['invested'];
    },
  },
};
