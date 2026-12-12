import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { approx, dec, ensure, frac, int, money, Reject, roundDp } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on November 2022 2H Q8 (buys a necklace for £120, sells it for £135:
 * percentage profit) and June 2022 2F Q19 (a 3 kg box of sweets for £17.60,
 * bags of 150 g, profit of at least 35%: what price per bag?). The examiner
 * report notes that students rounded £1.188 down to £1.18, which does NOT make
 * the profit; the answer is rounded UP.
 *
 * KS3 is concrete and one direction at a time: profit from a batch, a price for
 * a given profit, then the cost from the selling price. Higher combines steps:
 * two items (one at a profit, one at a loss), a stock sold partly in a sale,
 * and a mark-up followed by a discount worked backwards to the profit.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  costP: number; // pence
  sellP: number; // foundational: selling price
  bulkKg: Q; // core: size of the bulk pack (kg)
  bagG: number; // core: grams per bag
  pct: number; // required profit %
  n: number; // stretch: number of items
  soldA: number; // stretch: how many sold at the first price
  priceA: number; // stretch: first price (pence)
  cost2: number; // H foundational: cost of the second item (pence)
  pct2: number; // H foundational: % loss on the second item; H stretch: % off in the sale
  sellP2: number; // KS3 stretch / H stretch: the final selling price (pence)
}

const BUY = [
  { thing: 'a necklace', sold: 'sells the necklace' },
  { thing: 'a second-hand bike', sold: 'sells the bike' },
  { thing: 'a painting', sold: 'sells the painting' },
  { thing: 'a games console', sold: 'sells the games console' },
];
const BULK = [
  { box: 'box of sweets', what: 'sweets' },
  { box: 'sack of rice', what: 'rice' },
  { box: 'tub of dog biscuits', what: 'dog biscuits' },
];
const STOCK = [
  { what: 'T-shirts', each: 'T-shirt' },
  { what: 'phone cases', each: 'phone case' },
  { what: 'plant pots', each: 'plant pot' },
];

export default defineTemplate<V>({
  id: 'num-profit',
  title: 'Profit, loss and pricing',
  strand: 'Number',
  subtopic: 'Measures, time & money',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'backwards', stretch: 'backwards' },
  calculator: 'calc',

  generate({ rng, level, tier }) {
    const [name] = names(rng, 1);
    const base: V = { level, tier, name, ctx: 0, costP: 0, sellP: 0, bulkKg: Q.of(0), bagG: 0, pct: 0, n: 0, soldA: 0, priceA: 0, cost2: 0, pct2: 0, sellP2: 0 };
    if (tier === 'KS3') return retry(() => ks3(rng, base));
    if (tier === 'H') return retry(() => higher(rng, base));
    // Retried on the same stream: one attempt in twenty used to give whole pounds.
    if (level === 'foundational') return retry(() => {
      const costP = rng.step(2000, 40000, 500);
      const pct = Q.of(rng.int(-40, 60) * 5, 10); // −20% … +30% in steps of 0.5
      ensure(!pct.eq(0), 'a profit or a loss');
      const sellP = Q.of(costP).mul(pct.add(100)).div(100);
      ensure(sellP.isInt() && sellP.toInt() % 100 === 0, 'whole pounds');
      return { ...base, ctx: rng.int(0, BUY.length - 1), costP, sellP: sellP.toInt() };
    });
    if (level === 'core') {
      const bulkKg = Q.of(rng.int(4, 12), 2); // 2 kg to 6 kg in half kilograms
      const bagG = rng.pick([125, 150, 175, 200, 225, 250, 300, 350]);
      const costP = rng.step(800, 3000, 5);
      const pct = rng.pick([20, 25, 30, 35, 40, 45, 50]);
      const bags = Math.floor((bulkKg.toNumber() * 1000) / bagG);
      ensure(bags >= 6 && (bulkKg.toNumber() * 1000) % bagG !== 0, 'some left over, enough bags');
      const each = Q.of(costP * (100 + pct), 100 * bags);
      ensure(!each.isInt(), 'the price must be rounded');
      return { ...base, ctx: rng.int(0, BULK.length - 1), bulkKg, bagG, costP, pct };
    }
    const n = rng.step(40, 200, 10);
    const costP = rng.step(n * 150, n * 600, 100);
    const pct = rng.pick([10, 15, 20, 25, 30]);
    const soldA = rng.int(Math.round(n * 0.5), Math.round(n * 0.8));
    const priceA = rng.step(Math.ceil(costP / n / 50) * 50 + 100, Math.ceil(costP / n / 50) * 50 + 600, 25);
    const v = { ...base, ctx: rng.int(0, STOCK.length - 1), n, costP, pct, soldA, priceA };
    const need = minRestPrice(v);
    ensure(need.gt(0) && need.lt(priceA) && !need.mul(1).isInt(), 'a sale price below the full price, needing rounding');
    return v;
  },

  validate(v) {
    return v.level === 'stretch' && v.tier === 'F' && v.soldA >= v.n ? ['some must be left'] : [];
  },

  render(v) {
    if (v.tier === 'KS3') return renderKs3(v);
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      const c = BUY[v.ctx];
      return {
        stem: lines(`${v.name} buys ${c.thing} for ${money(v.costP)}`, `${v.name} ${c.sold} for ${money(v.sellP)}`),
        parts: [single(3, text(`Work out ${v.name}’s percentage ${v.sellP > v.costP ? 'profit' : 'loss'}.`))],
      };
    }
    if (v.level === 'core') {
      const c = BULK[v.ctx];
      return {
        stem: lines(`${v.name} buys a ${dec(v.bulkKg)} kg ${c.box} for ${money(v.costP, true)}`, `${v.name} puts all the ${c.what} into bags to sell.`, `Each bag contains ${v.bagG} g of ${c.what}.`, `${v.name} fills as many bags as possible.`, `${v.name} will sell each bag for the same price.`, `${v.name} wants to make a profit of at least ${v.pct}%`),
        parts: [single(5, text(`Work out the least price ${v.name} should sell each bag for.`))],
      };
    }
    const c = STOCK[v.ctx];
    return {
      stem: lines(`A shop buys ${v.n} ${c.what} for a total of ${money(v.costP)}`, `The shop sells ${v.soldA} of the ${c.what} for ${money(v.priceA)} each.`, `The shop reduces the price of the rest of the ${c.what}.`, `The shop wants to make a profit of at least ${v.pct}% on all ${v.n} ${c.what}.`),
      parts: [single(4, text(`Work out the least price the shop can charge for each of the rest of the ${c.what}.`))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerOther(v);
    if (v.level === 'foundational') return [{ text: `${dec(Q.of(Math.abs(v.sellP - v.costP) * 100, v.costP))}%` }];
    if (v.level === 'core') {
      const bags = Math.floor((v.bulkKg.toNumber() * 1000) / v.bagG);
      return [{ text: money(Number(Q.of(v.costP * (100 + v.pct), 100 * bags).ceil()), true) }];
    }
    return [{ text: money(Number(minRestPrice(v).ceil()), true) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return schemeKs3(v);
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      const d = Math.abs(v.sellP - v.costP);
      return [
        [
          step('M1', `${money(v.sellP)} − ${money(v.costP)} = ${money(v.sellP - v.costP)}`.replace('= -', '= −'), v.sellP > v.costP ? 'The profit is the difference.' : 'A negative difference: it is a loss.'),
          step('M1', `${money(d)} ${DIV} ${money(v.costP)} ${TIMES} 100`, 'Percentage of the ORIGINAL (cost) price, not the selling price.'),
          step('A1', `${dec(Q.of(d * 100, v.costP))}%`, v.sellP > v.costP ? 'Percentage profit.' : 'Percentage loss.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const grams = v.bulkKg.mul(1000).toInt();
      const bags = Math.floor(grams / v.bagG);
      const target = Q.of(v.costP * (100 + v.pct), 100);
      const each = target.div(bags);
      return [
        [
          step('P1', `${dec(v.bulkKg)} kg = ${int(grams)} g; ${int(grams)} ${DIV} ${v.bagG} = ${approx(Q.of(grams, v.bagG))}`, 'Change kg to g so the units match.'),
          step('P1', `${bags} bags`, 'Only FULL bags can be sold: round down.'),
          step('P1', `${money(v.costP, true)} ${TIMES} ${dec(Q.of(100 + v.pct, 100))} = ${pounds(target)}`, `Total money needed for a ${v.pct}% profit: multiply by ${dec(Q.of(100 + v.pct, 100))}.`),
          step('P1', `${pounds(target)} ${DIV} ${bags} = £${approx(each.div(100), 3)}`, 'Share it between the bags.'),
          step('A1', money(Number(each.ceil()), true), 'Round UP to the next penny: rounding down would not make enough profit.'),
        ],
      ];
    }
    const target = Q.of(v.costP * (100 + v.pct), 100);
    const got = v.soldA * v.priceA;
    const left = v.n - v.soldA;
    const need = minRestPrice(v);
    return [
      [
        step('P1', `${money(v.costP)} ${TIMES} ${dec(Q.of(100 + v.pct, 100))} = ${pounds(target)}`, `The total takings needed for at least ${v.pct}% profit.`),
        step('P1', `${v.soldA} ${TIMES} ${money(v.priceA, true)} = ${money(got, true)}`, 'Money from the items sold at full price.'),
        step('P1', `(${pounds(target)} − ${money(got, true)}) ${DIV} ${left} = £${approx(need.div(100), 3)}`, `The rest of the money has to come from the other ${left}.`),
        step('A1', money(Number(need.ceil()), true), 'Round UP to the next penny.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'KS3' || v.tier === 'H' || v.level !== 'foundational') return [];
    const change = Math.abs(v.sellP - v.costP);
    return [
      { value: Math.round(((change * 100) / v.sellP) * 100) / 100, say: 'Percentage profit or loss is always worked out on the COST price (what was paid), not the selling price. Divide the change by the cost price.' },
      { value: change / 100, say: 'That is the profit or loss in pounds. The question asks for a percentage: divide by the cost price, then multiply by 100.' },
    ];
  },
  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkOther(v, answers);
    const p: string[] = [];
    const pence = Math.round(Number(answers[0].text.replace(/[£%\s]/g, '')) * 100);
    if (v.level === 'foundational') {
      // Apply the percentage to the cost and see if we reach the selling price.
      const pc = Q.of(answers[0].text.replace('%', ''));
      const sign = v.sellP > v.costP ? 1 : -1;
      if (!Q.of(v.costP).mul(Q.of(100).add(pc.mul(sign))).div(100).eq(v.sellP)) p.push('percentage');
      return p;
    }
    // The price must reach the target, and one penny less must not.
    const cost = Q.of(v.costP);
    const ok = (price: number) => {
      const takings = v.level === 'core' ? Q.of(price * Math.floor((v.bulkKg.toNumber() * 1000) / v.bagG)) : Q.of(v.soldA * v.priceA + price * (v.n - v.soldA));
      return takings.sub(cost).mul(100).cmp(cost.mul(v.pct)) >= 0;
    };
    if (!ok(pence) || ok(pence - 1)) p.push('not the least price');
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.cost2}|${v.pct2}|${v.sellP2}|${v.costP}|${v.sellP}|${v.bulkKg}|${v.bagG}|${v.pct}|${v.n}|${v.soldA}|${v.priceA}`,
});

/** Pounds from exact pence, at least 2 dp: £23.7625 */
const pounds = (pence: Q) => `£${dec(pence.div(100), 2)}`;

/** Least price (in pence, exact) for each of the remaining items. */
function minRestPrice(v: V): Q {
  const target = Q.of(v.costP * (100 + v.pct), 100);
  return target.sub(v.soldA * v.priceA).div(v.n - v.soldA);
}

/** Retry a generator on the same random stream until it gives a valid question. */
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 300) throw e;
    }
  }
}
const mult = (pct: number) => dec(Q.of(100 + pct, 100)); // 35 → 1.35, −20 → 0.8
const pctText = (q: Q) => (q.terminatesWithin(1) ? dec(q) : roundDp(q, 1));

const BATCH = [
  { what: 'plants', each: 'plant' },
  { what: 'bracelets', each: 'bracelet' },
  { what: 'cupcakes', each: 'cupcake' },
  { what: 'notebooks', each: 'notebook' },
];
const PAIRS = [
  { two: 'two second-hand cars', a: 'car A', b: 'car B', lo: 1500, hi: 12000, by: 100 },
  { two: 'two paintings', a: 'painting A', b: 'painting B', lo: 200, hi: 4000, by: 10 },
  { two: 'two antique clocks', a: 'clock A', b: 'clock B', lo: 100, hi: 1500, by: 5 },
];
const SALE = [
  { what: 'scarves', item: 'a scarf' },
  { what: 'lamps', item: 'a lamp' },
  { what: 'mugs', item: 'a mug' },
];

// ---------------------------------------------------------------- KS3

function ks3(rng: Rng, base: V): V {
  const ctx = rng.int(0, BATCH.length - 1);
  if (base.level === 'foundational') {
    // Buys a batch, sells each one: the profit, then as a percentage of the cost.
    const n = rng.step(10, 60, 5);
    const costP = rng.step(n * 50, n * 400, 100);
    const priceA = rng.step(Math.ceil((costP / n) * 1.1), Math.ceil((costP / n) * 1.8), 10);
    const profit = n * priceA - costP;
    ensure(profit > 0 && Q.of(profit * 100, costP).terminatesWithin(1), 'a percentage to at most 1 dp');
    return { ...base, ctx, n, costP, priceA };
  }
  if (base.level === 'core') {
    // A box of n for £C; p% profit on the box; the same price for each one.
    const n = rng.pick([12, 20, 24, 25, 30, 40, 50]);
    const costP = rng.step(600, 6000, 50);
    const pct = rng.pick([10, 20, 25, 30, 40, 50, 60]);
    const each = Q.of(costP * (100 + pct), 100 * n);
    ensure(each.isInt(), 'a whole number of pence');
    return { ...base, ctx, n, costP, pct };
  }
  // Original value: sold for £S at a p% profit; what did it cost?
  const costP = rng.step(1000, 30000, 100);
  const pct = rng.pick([10, 15, 20, 25, 30, 35, 40, 45, 50, 60]);
  const sell = Q.of(costP * (100 + pct), 100);
  ensure(sell.isInt() && sell.toInt() % 10 === 0, 'a selling price in 10p steps');
  return { ...base, ctx: rng.int(0, BUY.length - 1), costP, pct, sellP2: sell.toInt() };
}

function renderKs3(v: V) {
  if (v.level === 'foundational') {
    const c = BATCH[v.ctx];
    return {
      stem: lines(`${v.name} buys ${v.n} ${c.what} for a total of ${money(v.costP)}`, `${v.name} sells all of the ${c.what} for ${money(v.priceA)} each.`),
      parts: [part('a', 2, text(`Work out ${v.name}’s total profit.`)), part('b', 2, text(`Write ${v.name}’s profit as a percentage of the total cost.`))],
    };
  }
  if (v.level === 'core') {
    const c = BATCH[v.ctx];
    return {
      stem: lines(`${v.name} buys a box of ${v.n} ${c.what} for ${money(v.costP)}`, `${v.name} wants to make a profit of ${v.pct}% on the cost of the box.`, `${v.name} will sell each of the ${c.what} for the same price.`),
      parts: [single(3, text(`Work out the price ${v.name} should sell each ${c.each} for.`))],
    };
  }
  const c = BUY[v.ctx];
  return {
    stem: lines(`${v.name} buys ${c.thing}.`, `Later, ${v.name} ${c.sold} for ${money(v.sellP2)}`, `${v.name} makes a profit of ${v.pct}% on the price ${v.name} paid.`),
    parts: [single(3, text(`Work out how much ${v.name} paid for ${c.thing.replace(/^an? /, 'the ')}.`))],
  };
}

function schemeKs3(v: V) {
  if (v.level === 'foundational') {
    const takings = v.n * v.priceA;
    const profit = takings - v.costP;
    return [
      [step('M1', `${v.n} ${TIMES} ${money(v.priceA)} = ${money(takings)}`, 'Money taken from selling all of them.'), step('A1', `${money(takings)} ${MINUS} ${money(v.costP)} = ${money(profit)}`, 'Profit = money taken − money spent.')],
      [step('M1', `${money(profit)} ${DIV} ${money(v.costP)} ${TIMES} 100`, 'A percentage of the COST, so divide by what was paid.'), step('A1', `${dec(Q.of(profit * 100, v.costP))}%`, 'Percentage profit.')],
    ];
  }
  if (v.level === 'core') {
    const target = Q.of(v.costP * (100 + v.pct), 100).toInt();
    return [
      [
        step('M1', `${money(v.costP)} ${TIMES} ${mult(v.pct)} = ${money(target)}`, `The total ${v.name} needs: cost plus ${v.pct}%.`),
        step('M1', `${money(target)} ${DIV} ${v.n}`, `Share it between the ${v.n} ${BATCH[v.ctx].what}.`),
        step('A1', money(target / v.n), 'Check: the price times the number sold gives the total.'),
      ],
    ];
  }
  return [
    [
      step('P1', `${100 + v.pct}% = ${money(v.sellP2)}`, `The selling price is the price paid PLUS ${v.pct}%, so it is ${100 + v.pct}% of the price paid.`),
      step('P1', `${money(v.sellP2)} ${DIV} ${mult(v.pct)}`, `Divide by ${mult(v.pct)} to undo the increase. (Not ${v.pct}% off the selling price: that is a different amount.)`),
      step('A1', money(v.costP), `Check: ${money(v.costP)} ${TIMES} ${mult(v.pct)} = ${money(v.sellP2)}`),
    ],
  ];
}

// ---------------------------------------------------------------- Higher

function higher(rng: Rng, base: V): V {
  if (base.level === 'foundational') {
    // Two items, one sold at a profit and one at a loss: overall percentage.
    const ctx = rng.int(0, PAIRS.length - 1);
    const c = PAIRS[ctx];
    const costP = rng.step(c.lo * 100, c.hi * 100, c.by * 100);
    const cost2 = rng.step(c.lo * 100, c.hi * 100, c.by * 100);
    const pct = rng.int(5, 40);
    const pct2 = rng.int(5, 40);
    ensure(costP !== cost2 && pct !== pct2, 'different prices and percentages');
    const back = Q.of(costP * (100 + pct) + cost2 * (100 - pct2), 100);
    ensure(back.isInt() && !back.eq(costP + cost2), 'whole pence, and not break-even');
    ensure(Q.of(Math.abs(back.toInt() - costP - cost2) * 100, costP + cost2).terminatesWithin(2), 'a tidy percentage');
    return { ...base, ctx, costP, cost2, pct, pct2 };
  }
  if (base.level === 'core') {
    // n items for £C; some at full price, the rest r% off: the overall percentage profit.
    const n = rng.step(40, 200, 10);
    const each = rng.step(150, 1500, 50); // cost of one, in pence
    const costP = n * each;
    const priceA = rng.step(Math.ceil(each * 1.5), each * 3, 50);
    const pct = rng.pick([20, 25, 30, 40, 50]);
    const soldA = Q.of(n * rng.pick([3, 4, 5, 6, 7]), 10);
    ensure(soldA.isInt(), 'a whole number at full price');
    const saleP = Q.of(priceA * (100 - pct), 100);
    ensure(saleP.isInt(), 'a sale price in whole pence');
    const takings = soldA.toInt() * priceA + (n - soldA.toInt()) * saleP.toInt();
    ensure(takings > costP * 1.05, 'a profit overall');
    const pc = Q.of((takings - costP) * 100, costP);
    ensure(pc.terminatesWithin(1) || !roundDp(pc, 1).endsWith('.0'), 'no trailing zero');
    return { ...base, ctx: rng.int(0, SALE.length - 1), n, costP, priceA, pct, soldA: soldA.toInt() };
  }
  // Marked up p%, then q% off the marked price, sold for £S. Work out the profit.
  const costP = rng.step(2000, 50000, 100);
  const pct = rng.pick([20, 25, 30, 40, 50, 60, 75, 80]);
  const pct2 = rng.pick([10, 15, 20, 25, 30, 35, 40]);
  const sell = Q.of(costP * (100 + pct) * (100 - pct2), 10000);
  ensure(sell.isInt() && sell.toInt() % 10 === 0, 'a selling price in 10p steps');
  ensure(sell.toInt() > costP, 'still a profit');
  return { ...base, ctx: rng.int(0, BUY.length - 1), costP, pct, pct2, sellP2: sell.toInt() };
}

function hFound(v: V) {
  const a = Q.of(v.costP * (100 + v.pct), 100).toInt();
  const b = Q.of(v.cost2 * (100 - v.pct2), 100).toInt();
  const diff = a + b - v.costP - v.cost2;
  return { a, b, diff, pc: Q.of(Math.abs(diff) * 100, v.costP + v.cost2) };
}
function hCore(v: V) {
  const sale = Q.of(v.priceA * (100 - v.pct), 100).toInt();
  const takings = v.soldA * v.priceA + (v.n - v.soldA) * sale;
  return { sale, takings, pc: Q.of((takings - v.costP) * 100, v.costP) };
}

function renderH(v: V) {
  if (v.level === 'foundational') {
    const c = PAIRS[v.ctx];
    return {
      stem: lines(`${v.name} buys ${c.two}.`, `${v.name} pays ${money(v.costP)} for ${c.a} and ${money(v.cost2)} for ${c.b}.`, `${v.name} sells ${c.a} at a profit of ${v.pct}%`, `${v.name} sells ${c.b} at a loss of ${v.pct2}%`),
      parts: [single(4, text(`Work out ${v.name}’s overall percentage profit or loss on the two sales.`), text('You must show your working.'))],
    };
  }
  if (v.level === 'core') {
    const c = SALE[v.ctx];
    const exact = hCore(v).pc.terminatesWithin(1);
    return {
      stem: lines(`A shop buys ${v.n} ${c.what} for a total of ${money(v.costP)}`, `The shop sells ${frac(Q.of(v.soldA, v.n))} of the ${c.what} for ${money(v.priceA)} each.`, `In a sale, the shop reduces the price of ${c.item} by ${v.pct}%`, `The shop sells the rest of the ${c.what} at this sale price.`),
      parts: [single(5, text('Work out the shop’s percentage profit.'), ...(exact ? [] : [text('Give your answer correct to 1 decimal place.')]))],
    };
  }
  const c = BUY[v.ctx];
  const item = c.thing.replace(/^an? /, 'the ');
  return {
    stem: lines(`${v.name} buys ${c.thing} and puts it up for sale.`, `The price ${v.name} asks for is ${v.pct}% more than the price ${v.name} paid.`, `Later, ${v.name} reduces this asking price by ${v.pct2}%`, `${v.name} ${c.sold} for the reduced price of ${money(v.sellP2)}`),
    parts: [single(4, text(`Work out the profit ${v.name} makes on ${item}.`))],
  };
}

function answerOther(v: V) {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const profit = v.n * v.priceA - v.costP;
      return [{ text: money(profit) }, { text: `${dec(Q.of(profit * 100, v.costP))}%` }];
    }
    if (v.level === 'core') return [{ text: money(Q.of(v.costP * (100 + v.pct), 100 * v.n).toInt()) }];
    return [{ text: money(v.costP) }];
  }
  if (v.level === 'foundational') {
    const { diff, pc } = hFound(v);
    return [{ text: `${dec(pc)}% ${diff > 0 ? 'profit' : 'loss'}` }];
  }
  if (v.level === 'core') return [{ text: `${pctText(hCore(v).pc)}%` }];
  return [{ text: money(v.sellP2 - v.costP) }];
}

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const c = PAIRS[v.ctx];
    const { a, b, diff, pc } = hFound(v);
    const total = v.costP + v.cost2;
    return [
      [
        step('P1', `${c.a}: ${money(v.costP)} ${TIMES} ${mult(v.pct)} = ${money(a)}; ${c.b}: ${money(v.cost2)} ${TIMES} ${mult(-v.pct2)} = ${money(b)}`, 'Find each selling price with a multiplier.'),
        step('P1', `${money(a)} + ${money(b)} = ${money(a + b)}, cost ${money(v.costP)} + ${money(v.cost2)} = ${money(total)}`, 'Total money in and total money paid.'),
        step('P1', `${money(Math.abs(diff))} ${DIV} ${money(total)} ${TIMES} 100`, `${diff > 0 ? 'A profit' : 'A loss'} of ${money(Math.abs(diff))}, as a percentage of the total cost.`),
        step('A1', `${dec(pc)}% ${diff > 0 ? 'profit' : 'loss'}`, `You cannot just do ${v.pct}% ${MINUS} ${v.pct2}%: the two items cost different amounts.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const { sale, takings, pc } = hCore(v);
    const rest = v.n - v.soldA;
    return [
      [
        step('P1', `${frac(Q.of(v.soldA, v.n))} ${TIMES} ${v.n} = ${v.soldA}; ${v.soldA} ${TIMES} ${money(v.priceA)} = ${money(v.soldA * v.priceA)}`, 'Money from the full-price sales.'),
        step('P1', `${money(v.priceA)} ${TIMES} ${mult(-v.pct)} = ${money(sale)}`, `The sale price: ${v.pct}% off.`),
        step('P1', `${v.n} ${MINUS} ${v.soldA} = ${rest}; ${rest} ${TIMES} ${money(sale)} = ${money(rest * sale)}`, 'Money from the sale.'),
        step('P1', `(${money(takings)} ${MINUS} ${money(v.costP)}) ${DIV} ${money(v.costP)} ${TIMES} 100`, `Total taken ${money(takings)}; profit as a percentage of what the shop paid.`),
        step('A1', pc.terminatesWithin(1) ? `${dec(pc)}%` : `${approx(pc, 3)} = ${roundDp(pc, 1)}%`, pc.terminatesWithin(1) ? 'Percentage profit.' : 'Correct to 1 decimal place.'),
      ],
    ];
  }
  const m = Q.of((100 + v.pct) * (100 - v.pct2), 10000);
  return [
    [
      step('P1', `${mult(v.pct)} ${TIMES} ${mult(-v.pct2)} = ${dec(m)}`, `Up ${v.pct}% then down ${v.pct2}%: multiply the multipliers. It is NOT a change of ${v.pct - v.pct2}%.`),
      step('P1', `${money(v.sellP2)} ${DIV} ${dec(m)} = ${money(v.costP)}`, 'Divide by the combined multiplier to get back to the price paid.'),
      step('P1', `${money(v.sellP2)} ${MINUS} ${money(v.costP)}`, 'Profit = selling price − price paid.'),
      step('A1', money(v.sellP2 - v.costP), `Check: ${money(v.costP)} ${TIMES} ${mult(v.pct)} ${TIMES} ${mult(-v.pct2)} = ${money(v.sellP2)}`),
    ],
  ];
}

/** KS3 and Higher: work forwards from the answer, in whole pence. */
function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const pence = (s: string) => Math.round(Number(s.replace(/[^\d.]/g, '')) * 100);
  const num = (s: string) => Number(s.replace(/[^\d.]/g, ''));
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const profit = pence(answers[0].text);
      if (profit + v.costP !== v.n * v.priceA) p.push('profit');
      if (Math.abs((num(answers[1].text) / 100) * v.costP - profit) > 1e-6) p.push('percentage');
    } else if (v.level === 'core') {
      // n items at the answer price must give exactly the cost plus pct%.
      if (pence(answers[0].text) * v.n * 100 !== v.costP * (100 + v.pct)) p.push('price');
    } else if (pence(answers[0].text) * (100 + v.pct) !== v.sellP2 * 100) p.push('cost');
    return p;
  }
  if (v.level === 'foundational') {
    // Total cost × (1 ± answer%) must be the total taken.
    const a = (v.costP * (100 + v.pct)) / 100;
    const b = (v.cost2 * (100 - v.pct2)) / 100;
    const sign = answers[0].text.endsWith('profit') ? 1 : -1;
    if (Math.abs(((v.costP + v.cost2) * (100 + sign * num(answers[0].text))) / 100 - (a + b)) > 1e-6) p.push('overall');
    return p;
  }
  if (v.level === 'core') {
    let takings = 0;
    for (let i = 0; i < v.n; i++) takings += i < v.soldA ? v.priceA : (v.priceA * (100 - v.pct)) / 100;
    if (Math.abs(num(answers[0].text) - ((takings - v.costP) / v.costP) * 100) > 0.05 + 1e-9) p.push('percentage');
    return p;
  }
  // Selling price − profit must be a cost that the two changes take to the selling price.
  const cost = v.sellP2 - pence(answers[0].text);
  if (Math.abs((((cost * (100 + v.pct)) / 100) * (100 - v.pct2)) / 100 - v.sellP2) > 1e-6) p.push('profit');
  return p;
}
