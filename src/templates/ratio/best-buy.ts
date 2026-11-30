import { defineTemplate, type Tier } from '../../engine/types';
import { box, lines, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, money } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Best buys, in the "decide & justify" style of the papers (compare like with
 * like, then conclude). Stretch compares two shops' offers for a given number
 * of items.
 *
 * Tiers ask different questions:
 * - KS3 is scaffolded: scale the small pack up to the large one (Practice), find
 *   one cost per 100 g first (Apply), and price each shop in turn (Extend).
 * - F compares unit costs and the two shops' offers in one go.
 * - H adds percentages: a pack with x% more items (Practice), a size with x%
 *   extra free and one in kg (Apply), and the smallest whole-number discount
 *   that makes one shop cheaper (Extend).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** H: % more items in the large pack (Practice) or % extra free on the middle size (Apply). */
  extra: number;
  name: string;
  product: (typeof PRODUCTS)[number];
  sizes: number[]; // items (foundational) or grams/ml (core)
  prices: number[]; // pence
  // stretch
  each: [number, number]; // pence per item at shop A and shop B
  offerA: 'buy3get1' | 'threeForTwo';
  offB: number; // % off at shop B
  need: number;
}

const PRODUCTS = [
  { name: 'cereal', unit: 'g', item: 'pack' },
  { name: 'washing-up liquid', unit: 'ml', item: 'bottle' },
  { name: 'orange juice', unit: 'ml', item: 'carton' },
  { name: 'rice', unit: 'g', item: 'bag' },
] as const;
const ITEMS = ['pens', 'cans of drink', 'bread rolls', 'tennis balls', 'cupcakes'];

const unit = (v: V, i: number) => Q.of(v.prices[i], v.sizes[i]);
function costA(v: V): number {
  const per = v.offerA === 'buy3get1' ? 4 : 3; // items per deal
  const pay = v.offerA === 'buy3get1' ? 3 : 2; // items paid for per deal
  const deals = Math.floor(v.need / per);
  return (deals * pay + (v.need - deals * per)) * v.each[0];
}
const costB = (v: V) => Q.of(v.need * v.each[1] * (100 - v.offB), 100);

export default defineTemplate<V>({
  id: 'ratio-best-buy',
  title: 'Best buys and offers',
  strand: 'Ratio & Proportion',
  subtopic: 'Compound measures & best buys',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'decide',
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'KS3') return ks3(rng, level);
    if (tier === 'H') return higher(rng, level, calc === 'non-calc');
    const [name] = names(rng, 1);
    const friendly = calc === 'non-calc';
    const base: V = { level, tier, extra: 0, name, product: rng.pick(PRODUCTS), sizes: [], prices: [], each: [0, 0], offerA: 'buy3get1', offB: 0, need: 0 };
    if (level === 'stretch') {
      const offerA = rng.pick(['buy3get1', 'threeForTwo'] as const);
      const per = offerA === 'buy3get1' ? 4 : 3;
      const need = per * rng.int(2, 6) + (rng.chance(0.4) ? rng.int(1, per - 1) : 0);
      const eachA = friendly ? rng.step(50, 300, 10) : rng.step(45, 350, 5);
      const eachB = eachA + rng.step(-30, 30, 5);
      const offB = friendly ? rng.pick([10, 20, 25, 30]) : rng.int(10, 35);
      const v = { ...base, each: [eachA, eachB] as [number, number], offerA, offB, need };
      ensure(costB(v).isInt(), 'whole-pence total');
      const diff = Math.abs(costA(v) - costB(v).toInt());
      ensure(diff >= 10 && diff <= 600, 'a clear but realistic difference');
      return v;
    }
    const n = level === 'foundational' ? 2 : 3;
    if (level === 'foundational') {
      const s1 = rng.int(2, 6);
      const s2 = s1 * rng.int(2, 3);
      const p1 = friendly ? rng.step(60, 400, 10) : rng.step(55, 450, 5);
      const p2 = Math.round((p1 * (s2 / s1) * (1 + rng.pick([-1, 1]) * rng.int(5, 20) / 100)) / 5) * 5;
      return { ...base, sizes: [s1, s2], prices: [p1, p2] };
    }
    const sizes = rng.sample(base.product.unit === 'g' ? [250, 375, 500, 750, 1000] : [250, 500, 750, 1000, 1500], n).sort((a, b) => a - b);
    const pricePer100 = rng.int(20, 90);
    const prices = sizes.map((s) => Math.round((pricePer100 * (s / 100) * (1 + (rng.int(-15, 15) / 100))) / 5) * 5);
    const v = { ...base, sizes, prices };
    // A single best buy, clearly ahead of the next one (at least 2%).
    const sorted = sizes.map((_, i) => unit(v, i)).sort((a, b) => a.cmp(b));
    ensure(sorted[1].div(sorted[0]).gt(Q.of(102, 100)), 'clear winner');
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'H' && v.level === 'stretch') return bFull(v) > costA(v) ? [] : ['shop B must cost more before the sale'];
    if (v.level !== 'stretch') {
      const u = v.sizes.map((_, i) => unit(v, i));
      if (new Set(u.map(String)).size !== u.length) p.push('tie');
      if (v.prices.some((x) => x <= 0)) p.push('prices');
    }
    return p;
  },

  render(v) {
    if (v.tier === 'KS3') return ks3Render(v);
    if (v.tier === 'H') return higherRender(v);
    if (v.level === 'stretch') {
      const item = ITEMS[(v.each[0] + v.need) % ITEMS.length];
      const offer = v.offerA === 'buy3get1' ? 'Buy 3, get 1 free' : '3 for the price of 2';
      return {
        stem: [
          text(`${v.name} needs to buy ${v.need} ${item}.`),
          text(`Two shops sell the same ${item}.`),
          box('Shop A', `${money(v.each[0], true)} each`, `Offer: ${offer}`),
          box('Shop B', `${money(v.each[1], true)} each`, `Offer: ${v.offB}% off everything`),
        ],
        parts: [single(4, text(`Which shop is cheaper for ${v.need} ${item}, and by how much?`), text('You must show your working.'))],
      };
    }
    const p = v.product;
    if (v.level === 'foundational') {
      const item = ITEMS[(v.prices[0] + v.sizes[0]) % ITEMS.length];
      return {
        stem: [text(`A shop sells ${item} in small packs and large packs.`), box(`Small pack: ${v.sizes[0]} ${item} for ${money(v.prices[0], true)}`), box(`Large pack: ${v.sizes[1]} ${item} for ${money(v.prices[1], true)}`)],
        parts: [single(3, text('Which pack is the better value for money?'), text('You must show how you get your answer.'))],
      };
    }
    return {
      stem: [
        ...lines(`${v.name} wants to buy some ${p.name}.`, `The ${p.name} is sold in ${v.sizes.length} sizes.`),
        table({ header: ['Size', ...v.sizes.map((s) => `${int(s)} ${p.unit}`)], rows: [['Price', ...v.prices.map((x) => money(x, true))]], rowHeaders: true }),
      ],
      parts: [single(3, text('Which size is the best value for money?'), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3') return ks3Answer(v);
    if (v.tier === 'H') return higherAnswer(v);
    if (v.level === 'stretch') {
      const a = costA(v);
      const b = costB(v).toInt();
      return [{ text: `Shop ${a < b ? 'A' : 'B'}, by ${money(Math.abs(a - b), true)} (A: ${money(a, true)}, B: ${money(b, true)})` }];
    }
    const best = v.sizes.map((_, i) => i).reduce((a, b) => (unit(v, b).lt(unit(v, a)) ? b : a));
    if (v.level === 'foundational') return [{ text: best === 0 ? 'The small pack' : 'The large pack' }];
    return [{ text: `The ${int(v.sizes[best])} ${v.product.unit} size` }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return ks3Scheme(v);
    if (v.tier === 'H') return higherScheme(v);
    if (v.level === 'stretch') {
      const a = costA(v);
      const b = costB(v).toInt();
      const per = v.offerA === 'buy3get1' ? 4 : 3;
      const pay = v.offerA === 'buy3get1' ? 3 : 2;
      const deals = Math.floor(v.need / per);
      const extra = v.need - deals * per;
      return [
        [
          step('P1', `Shop A: ${deals} lots of ${per}, pay for ${deals * pay}${extra ? ` + ${extra} more` : ''} = ${deals * pay + extra} ${TIMES} ${money(v.each[0], true)} = ${money(a, true)}`, `With the offer you only pay for ${pay} in every ${per}.`),
          step('P1', `Shop B: ${v.need} ${TIMES} ${money(v.each[1], true)} = ${money(v.need * v.each[1], true)}, ${TIMES} ${dec(Q.of(100 - v.offB, 100))} = ${money(b, true)}`, `${v.offB}% off means paying ${100 - v.offB}%.`),
          step('C1', `Shop ${a < b ? 'A' : 'B'} is cheaper`, 'Compare the two totals.'),
          step('A1', `${money(Math.max(a, b), true)} ${MINUS} ${money(Math.min(a, b), true)} = ${money(Math.abs(a - b), true)}`, 'Find the difference.'),
        ],
      ];
    }
    const per = (i: number) => (v.level === 'foundational' ? Q.of(v.prices[i], v.sizes[i]) : Q.of(v.prices[i] * 100, v.sizes[i]));
    const show = (q: Q) => (q.terminatesWithin(2) ? `${dec(q)}p` : `${dec(Q.of(q.mul(100).floor(), 100), 2)}…p`);
    const label = v.level === 'foundational' ? 'per item' : `per 100 ${v.product.unit}`;
    const best = v.sizes.map((_, i) => i).reduce((a, b) => (unit(v, b).lt(unit(v, a)) ? b : a));
    const steps = v.sizes.map((s, i) => `${v.level === 'foundational' ? `${money(v.prices[i], true)} ${DIV} ${s}` : `${money(v.prices[i], true)} for ${int(s)} ${v.product.unit}`} = ${show(per(i))} ${label}`);
    return [
      [
        step(v.level === 'foundational' ? 'M1' : 'P1', steps[0], `Compare like with like: work out the cost ${label}.`),
        step(v.level === 'foundational' ? 'M1' : 'P1', steps.slice(1).join(';  '), 'Do the same for every size.'),
        step('C1', `${v.level === 'foundational' ? (best === 0 ? 'Small pack' : 'Large pack') : `${int(v.sizes[best])} ${v.product.unit}`} is the cheapest ${label}, so it is the best value`, 'Give a conclusion backed by your figures.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier !== 'F') return tierCheck(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      // Count item by item at shop A.
      const per = v.offerA === 'buy3get1' ? 4 : 3;
      let a = 0;
      for (let i = 1; i <= v.need; i++) if (i % per !== 0) a += v.each[0];
      const b = Q.of(v.need * v.each[1]).sub(Q.of(v.need * v.each[1] * v.offB, 100));
      if (a !== costA(v) || !b.eq(costB(v))) p.push('costs');
      if (!answers[0].text.startsWith(`Shop ${a < b.toNumber() ? 'A' : 'B'},`)) p.push('cheaper shop');
      return p;
    }
    // Cross-multiply instead of dividing.
    let best = 0;
    for (let i = 1; i < v.sizes.length; i++) if (v.prices[i] * v.sizes[best] < v.prices[best] * v.sizes[i]) best = i;
    const want = v.level === 'foundational' ? (best === 0 ? 'The small pack' : 'The large pack') : `The ${int(v.sizes[best])} ${v.product.unit} size`;
    if (answers[0].text !== want) p.push('best buy');
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.sizes}|${v.prices}|${v.each}|${v.offerA}|${v.offB}|${v.need}|${v.extra}`,
});

const itemOf = (v: V) => ITEMS[(v.prices[0] + v.sizes[0]) % ITEMS.length];
const shopItem = (v: V) => ITEMS[(v.each[0] + v.need) % ITEMS.length];
const offerWords = (v: V) => (v.offerA === 'buy3get1' ? 'Buy 3, get 1 free' : '3 for the price of 2');
const show = (q: Q) => (q.terminatesWithin(2) ? `${dec(q)}p` : `${dec(Q.of(q.mul(100).floor(), 100), 2)}…p`);
const best = (u: Q[]) => u.map((_, i) => i).reduce((a, b) => (u[b].lt(u[a]) ? b : a));
/** Pence per 100 g (or ml) for each size, using the amount actually in the pack. */
const amounts = (v: V) => v.sizes.map((s, i) => (v.tier === 'H' && v.level === 'core' && i === 1 ? Q.of(s * (100 + v.extra), 100) : Q.of(s)));
const per100 = (v: V) => amounts(v).map((a, i) => Q.of(v.prices[i] * 100).div(a));
const sizeLabel = (v: V, i: number) => {
  const s = v.sizes[i];
  const u = v.product.unit;
  if (v.tier === 'H' && i === 1) return `${int(s)} ${u} + ${v.extra}% extra free`;
  if (v.tier === 'H' && i === 2) return `${dec(Q.of(s, 1000))} ${u === 'g' ? 'kg' : 'litres'}`;
  return `${int(s)} ${u}`;
};
/** Shop B's total before any discount. */
const bFull = (v: V) => v.need * v.each[1];

// ---------------------------------------------------------------- KS3

function ks3(rng: Rng, level: V['level']): V {
  const [name] = names(rng, 1);
  const base: V = { level, tier: 'KS3', extra: 0, name, product: rng.pick(PRODUCTS), sizes: [], prices: [], each: [0, 0], offerA: 'buy3get1', offB: 0, need: 0 };
  if (level === 'foundational') {
    // The large pack is a whole number of small packs, so scaling up compares like with like.
    const s1 = rng.int(2, 6);
    const k = rng.int(2, 4);
    const p1 = rng.step(40, 300, 10);
    const p2 = rng.step(Math.round(p1 * k * 0.8), Math.round(p1 * k * 1.2), 10);
    ensure(Math.abs(p2 - p1 * k) >= 20, 'a clear difference');
    return { ...base, sizes: [s1, s1 * k], prices: [p1, p2] };
  }
  if (level === 'core') {
    const sizes = rng.sample(base.product.unit === 'g' ? [200, 250, 400, 500, 800, 1000] : [200, 250, 500, 1000, 2000], 3).sort((a, b) => a - b);
    const pricePer100 = rng.step(20, 80, 2);
    const prices = sizes.map((s) => Math.round((pricePer100 * (s / 100) * (1 + rng.int(-15, 15) / 100)) / 10) * 10);
    const v = { ...base, sizes, prices };
    const u = per100(v).slice().sort((a, b) => a.cmp(b));
    ensure(u[1].div(u[0]).gt(Q.of(102, 100)) && new Set(per100(v).map(String)).size === 3, 'one clear best buy');
    ensure(per100(v)[0].isInt(), 'a whole number of pence in part (a)');
    return v;
  }
  const offerA = rng.pick(['buy3get1', 'threeForTwo'] as const);
  const per = offerA === 'buy3get1' ? 4 : 3;
  const need = per * rng.int(2, 5);
  const eachA = rng.step(50, 250, 10);
  const eachB = eachA + rng.step(-30, 30, 10);
  const offB = rng.pick([10, 20, 25, 50]);
  const v = { ...base, each: [eachA, eachB] as [number, number], offerA, offB, need };
  ensure(costB(v).isInt(), 'whole-pence total');
  const diff = Math.abs(costA(v) - costB(v).toInt());
  ensure(diff >= 10 && diff <= 600, 'a clear difference');
  return v;
}

function ks3Render(v: V) {
  if (v.level === 'foundational') {
    const item = itemOf(v);
    return {
      stem: [text(`A shop sells ${item} in small packs and large packs.`), box(`Small pack: ${v.sizes[0]} ${item} for ${money(v.prices[0], true)}`), box(`Large pack: ${v.sizes[1]} ${item} for ${money(v.prices[1], true)}`)],
      parts: [
        part('a', 1, text(`How many small packs give the same number of ${item} as one large pack?`)),
        part('b', 2, text('Which pack is the better value for money?'), text('Use your answer to part (a) to explain why.')),
      ],
    };
  }
  if (v.level === 'core') {
    const p = v.product;
    return {
      stem: [
        ...lines(`${v.name} wants to buy some ${p.name}.`, `The ${p.name} is sold in 3 sizes.`),
        table({ header: ['Size', ...v.sizes.map((s) => `${int(s)} ${p.unit}`)], rows: [['Price', ...v.prices.map((x) => money(x, true))]], rowHeaders: true }),
      ],
      parts: [part('a', 1, text(`Work out the cost of 100 ${p.unit} of ${p.name} in the ${int(v.sizes[0])} ${p.unit} size.`)), part('b', 2, text('Which size is the best value for money?'), text('You must show how you get your answer.'))],
    };
  }
  const item = shopItem(v);
  return {
    stem: [
      text(`${v.name} needs to buy ${v.need} ${item}.`),
      text(`Two shops sell the same ${item}.`),
      box('Shop A', `${money(v.each[0], true)} each`, `Offer: ${offerWords(v)}`),
      box('Shop B', `${money(v.each[1], true)} each`, `Offer: ${v.offB}% off everything`),
    ],
    parts: [
      part('a', 2, text(`Work out how much ${v.need} ${item} cost at Shop A.`)),
      part('b', 2, text(`Work out how much ${v.need} ${item} cost at Shop B.`)),
      part('c', 1, text('Which shop is cheaper, and by how much?')),
    ],
  };
}

function ks3Answer(v: V) {
  if (v.level === 'foundational') {
    const k = v.sizes[1] / v.sizes[0];
    return [{ text: `${k}` }, { text: v.prices[0] * k < v.prices[1] ? 'The small pack' : 'The large pack' }];
  }
  if (v.level === 'core') {
    const u = per100(v);
    return [{ text: show(u[0]) }, { text: `The ${int(v.sizes[best(u)])} ${v.product.unit} size` }];
  }
  const a = costA(v);
  const b = costB(v).toInt();
  return [{ text: money(a, true) }, { text: money(b, true) }, { text: `Shop ${a < b ? 'A' : 'B'}, by ${money(Math.abs(a - b), true)}` }];
}

function ks3Scheme(v: V) {
  if (v.level === 'foundational') {
    const k = v.sizes[1] / v.sizes[0];
    const small = v.prices[0] * k;
    return [
      [step('B1', `${v.sizes[1]} ${DIV} ${v.sizes[0]} = ${k}`, `${k} small packs hold the same number as one large pack.`)],
      [
        step('M1', `${k} ${TIMES} ${money(v.prices[0], true)} = ${money(small, true)}`, `Work out the cost of ${k} small packs, then compare it with ${money(v.prices[1], true)}.`),
        step('C1', `${small < v.prices[1] ? `${money(small, true)} < ${money(v.prices[1], true)}, so the small pack` : `${money(v.prices[1], true)} < ${money(small, true)}, so the large pack`} is better value`, 'The same number of items for less money is better value.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const u = per100(v);
    const b = best(u);
    const line = (i: number) => `${money(v.prices[i], true)} ${DIV} ${v.sizes[i] / 100} = ${show(u[i])}`;
    return [
      [step('B1', line(0), `There are ${v.sizes[0] / 100 === 1 ? 'one lot' : `${dec(Q.of(v.sizes[0], 100))} lots`} of 100 ${v.product.unit} in ${int(v.sizes[0])} ${v.product.unit}.`)],
      [
        step('P1', `${line(1)};  ${line(2)}`, `Work out the cost of 100 ${v.product.unit} for the other sizes too.`),
        step('C1', `${int(v.sizes[b])} ${v.product.unit} is the cheapest per 100 ${v.product.unit}, so it is the best value`, 'Give a conclusion backed by your figures.'),
      ],
    ];
  }
  const a = costA(v);
  const b = costB(v).toInt();
  const per = v.offerA === 'buy3get1' ? 4 : 3;
  const pay = v.offerA === 'buy3get1' ? 3 : 2;
  const deals = v.need / per;
  return [
    [
      step('M1', `${v.need} ${DIV} ${per} = ${deals} lots, pay for ${deals} ${TIMES} ${pay} = ${deals * pay}`, `With the offer you only pay for ${pay} in every ${per}.`),
      step('A1', `${deals * pay} ${TIMES} ${money(v.each[0], true)} = ${money(a, true)}`, 'Cost at Shop A.'),
    ],
    [
      step('M1', `${v.need} ${TIMES} ${money(v.each[1], true)} = ${money(bFull(v), true)}`, 'Full price first.'),
      step('A1', `${v.offB}% of ${money(bFull(v), true)} = ${money(bFull(v) - b, true)}, ${money(bFull(v), true)} ${MINUS} ${money(bFull(v) - b, true)} = ${money(b, true)}`, `Take off ${v.offB}%.`),
    ],
    [step('B1', `Shop ${a < b ? 'A' : 'B'}, ${money(Math.max(a, b), true)} ${MINUS} ${money(Math.min(a, b), true)} = ${money(Math.abs(a - b), true)}`, 'Compare your two totals and find the difference.')],
  ];
}

// ---------------------------------------------------------------- Higher

/** Small/large pack sizes where the large one has x% more, and the counts divide nicely. */
const PCT_PACKS: [number, number][] = [
  [8, 25],
  [8, 50],
  [10, 20],
  [10, 50],
  [12, 25],
  [16, 25],
  [20, 25],
  [20, 50],
  [40, 25],
  [24, 25],
  [30, 20],
  [12, 50],
];

function higher(rng: Rng, level: V['level'], friendly: boolean): V {
  const [name] = names(rng, 1);
  const base: V = { level, tier: 'H', extra: 0, name, product: rng.pick(PRODUCTS), sizes: [], prices: [], each: [0, 0], offerA: 'buy3get1', offB: 0, need: 0 };
  if (level === 'foundational') {
    const [s, x] = rng.pick(friendly ? PCT_PACKS.filter(([n]) => [8, 10, 12, 16, 20, 40].includes(n)) : PCT_PACKS);
    const big = (s * (100 + x)) / 100;
    const p1 = friendly ? rng.step(s * 10, s * 40, s * 5) : rng.step(s * 8, s * 45, 5);
    const p2 = Math.round((p1 * (big / s) * (1 + (rng.pick([-1, 1]) * rng.int(4, 15)) / 100)) / 5) * 5;
    const v = { ...base, sizes: [s, big], prices: [p1, p2], extra: x };
    if (friendly) ensure(Q.of(p1, s).terminatesWithin(1) && Q.of(p2, big).terminatesWithin(1), 'whole-number unit costs by hand');
    ensure(Math.round(((p2 - p1) / p1) * 100) !== x, 'the price rise is not the same percentage');
    return v;
  }
  if (level === 'core') {
    const unitG = base.product.unit === 'g';
    const s1 = rng.pick(unitG ? [250, 400, 500] : [250, 330, 500]);
    const s2 = rng.pick([500, 600, 750, 800].filter((x) => x > s1));
    const extra = rng.pick([10, 20, 25, 50]);
    const s3 = rng.pick([1000, 1200, 1500, 2000]);
    ensure((s2 * (100 + extra)) % 100 === 0 && (s2 * (100 + extra)) / 100 < s3, 'the offer pack is still smaller than the big one');
    const pricePer100 = rng.int(20, 90);
    const v = { ...base, sizes: [s1, s2, s3], extra, prices: [] as number[] };
    v.prices = amounts(v).map((a, i) => Math.round((pricePer100 * (a.toNumber() / 100) * (i === 1 ? 1.1 : 1) * (1 + rng.int(-12, 12) / 100)) / 5) * 5);
    const u = per100(v).slice().sort((a, b) => a.cmp(b));
    ensure(u[1].div(u[0]).gt(Q.of(102, 100)), 'one clear best buy');
    return v;
  }
  const offerA = rng.pick(['buy3get1', 'threeForTwo'] as const);
  const per = offerA === 'buy3get1' ? 4 : 3;
  const need = per * rng.int(2, 6) + (rng.chance(0.4) ? rng.int(1, per - 1) : 0);
  const eachA = friendly ? rng.step(50, 300, 10) : rng.step(45, 350, 5);
  const v = { ...base, each: [eachA, 0] as [number, number], offerA, need };
  // Shop B is dearer at full price, so a big enough sale is needed.
  v.each[1] = friendly ? rng.step(eachA - 40, eachA + 20, 10) : eachA + rng.step(-40, 20, 5);
  ensure(v.each[1] > 0 && bFull(v) > costA(v), 'shop B starts dearer');
  const pct = Q.of(bFull(v) - costA(v), bFull(v)).mul(100);
  ensure(!pct.isInt() && pct.gt(3) && pct.lt(60), 'a sensible discount, not exactly a whole number');
  if (friendly) ensure(String(bFull(v) / 10).replace(/0+$/, '').length <= 2, 'a total that is easy to divide by');
  return v;
}

const minDiscount = (v: V) => Number(Q.of(bFull(v) - costA(v), bFull(v)).mul(100).floor()) + 1;

function higherRender(v: V) {
  if (v.level === 'foundational') {
    const item = itemOf(v);
    return {
      stem: lines(`A shop sells ${item} in small packs and large packs.`, `A small pack has ${v.sizes[0]} ${item} and costs ${money(v.prices[0], true)}`, `A large pack has ${v.extra}% more ${item} than a small pack.`, `A large pack costs ${money(v.prices[1], true)}`),
      parts: [single(4, text('Which pack is the better value for money?'), text('You must show your working.'))],
    };
  }
  if (v.level === 'core') {
    const p = v.product;
    return {
      stem: [
        ...lines(`${v.name} wants to buy some ${p.name}.`, `The ${p.name} is sold in 3 sizes.`),
        table({ header: ['Size', ...v.sizes.map((_, i) => sizeLabel(v, i))], rows: [['Price', ...v.prices.map((x) => money(x, true))]], rowHeaders: true }),
      ],
      parts: [single(4, text('Which size is the best value for money?'), text('You must show how you get your answer.'))],
    };
  }
  const item = shopItem(v);
  return {
    stem: [
      text(`${v.name} needs to buy ${v.need} ${item}.`),
      text(`Two shops sell the same ${item}.`),
      box('Shop A', `${money(v.each[0], true)} each`, `Offer: ${offerWords(v)}`),
      box('Shop B', `${money(v.each[1], true)} each`),
      text(`Shop B is going to have a sale with $x$% off everything.`),
    ],
    parts: [single(4, text(`Work out the smallest whole number value of $x$ for which ${v.need} ${item} would cost less at Shop B than at Shop A.`), text('You must show your working.'))],
  };
}

function higherAnswer(v: V) {
  if (v.level === 'foundational') return [{ text: Q.of(v.prices[0], v.sizes[0]).lt(Q.of(v.prices[1], v.sizes[1])) ? 'The small pack' : 'The large pack' }];
  if (v.level === 'core') return [{ text: `The ${sizeLabel(v, best(per100(v)))} size` }];
  return [{ text: `$x$ = ${minDiscount(v)}` }];
}

function higherScheme(v: V) {
  if (v.level === 'foundational') {
    const [s, big] = v.sizes;
    const [u1, u2] = [Q.of(v.prices[0], s), Q.of(v.prices[1], big)];
    const smallBetter = u1.lt(u2);
    return [
      [
        step('M1', `${s} ${TIMES} ${dec(Q.of(100 + v.extra, 100))} = ${big} ${itemOf(v)}`, `${v.extra}% more means multiplying by ${dec(Q.of(100 + v.extra, 100))}.`),
        step('M1', `Small: ${money(v.prices[0], true)} ${DIV} ${s} = ${show(u1)} each`, 'Compare like with like: the cost of one item.'),
        step('M1', `Large: ${money(v.prices[1], true)} ${DIV} ${big} = ${show(u2)} each`, 'Do the same for the large pack.'),
        step('C1', `${smallBetter ? 'The small pack' : 'The large pack'} is better value`, 'Give a conclusion backed by your figures.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const a = amounts(v);
    const u = per100(v);
    const b = best(u);
    const unit = v.product.unit;
    const line = (i: number) => `${money(v.prices[i], true)} for ${int(a[i].toNumber())} ${unit} = ${show(u[i])} per 100 ${unit}`;
    return [
      [
        step('P1', `${int(v.sizes[1])} ${TIMES} ${dec(Q.of(100 + v.extra, 100))} = ${int(a[1].toNumber())} ${unit}`, `${v.extra}% extra free: you pay for ${int(v.sizes[1])} ${unit} but get ${100 + v.extra}% of it.`),
        step('P1', `${sizeLabel(v, 2)} = ${int(v.sizes[2])} ${unit}`, `Change to ${unit} so every size is in the same units.`),
        step('P1', `${line(0)};  ${line(1)};  ${line(2)}`, `Compare like with like: the cost of 100 ${unit}.`),
        step('C1', `The ${sizeLabel(v, b)} size is the cheapest per 100 ${unit}, so it is the best value`, 'Give a conclusion backed by your figures.'),
      ],
    ];
  }
  const a = costA(v);
  const B = bFull(v);
  const per = v.offerA === 'buy3get1' ? 4 : 3;
  const pay = v.offerA === 'buy3get1' ? 3 : 2;
  const deals = Math.floor(v.need / per);
  const extra = v.need - deals * per;
  const pct = Q.of(B - a, B).mul(100);
  const x = minDiscount(v);
  return [
    [
      step('P1', `Shop A: ${deals} lots of ${per}, pay for ${deals * pay}${extra ? ` + ${extra} more` : ''} = ${deals * pay + extra} ${TIMES} ${money(v.each[0], true)} = ${money(a, true)}`, `With the offer you only pay for ${pay} in every ${per}.`),
      step('P1', `Shop B before the sale: ${v.need} ${TIMES} ${money(v.each[1], true)} = ${money(B, true)}`, 'Full price at Shop B.'),
      step('P1', `${money(B - a, true)} ${DIV} ${money(B, true)} ${TIMES} 100 = ${pct.terminatesWithin(2) ? dec(pct) : `${dec(Q.of(pct.mul(100).floor(), 100), 2)}…`}%`, `The sale must take off more than ${money(B - a, true)}, the gap between the shops, as a percentage of ${money(B, true)}.`),
      step('A1', `$x$ = ${x}`, `${x - 1}% off is not quite enough; ${x}% off makes Shop B cheaper.`),
    ],
  ];
}

function tierCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  // Shop A by counting item by item; B by taking the discount off.
  const per = v.offerA === 'buy3get1' ? 4 : 3;
  let a = 0;
  for (let i = 1; i <= v.need; i++) if (i % per !== 0) a += v.each[0];
  if (v.level === 'stretch' && v.tier === 'KS3') {
    const b = Q.of(v.need * v.each[1]).sub(Q.of(v.need * v.each[1] * v.offB, 100)).toInt();
    if (answers[0].text !== money(a, true) || answers[1].text !== money(b, true)) p.push('shop totals');
    if (!answers[2].text.startsWith(`Shop ${a < b ? 'A' : 'B'}, by ${money(Math.abs(a - b), true)}`)) p.push('cheaper shop');
    return p;
  }
  if (v.level === 'stretch') {
    // Try each whole-number discount in turn: B × (100 − x) < 100 × A.
    let x = 1;
    while (v.need * v.each[1] * (100 - x) >= 100 * a) x++;
    if (answers[0].text !== `$x$ = ${x}`) p.push('discount');
    return p;
  }
  // Cross-multiply the price and the amount actually in each pack.
  const amt = v.sizes.map((s, i) => (v.tier === 'H' && i === 1 && v.level !== 'foundational' ? (s * (100 + v.extra)) / 100 : s));
  let b = 0;
  for (let i = 1; i < amt.length; i++) if (v.prices[i] * amt[b] < v.prices[b] * amt[i]) b = i;
  const last = answers[answers.length - 1].text;
  if (v.level === 'foundational') {
    if (v.tier === 'KS3' && Number(answers[0].text) * v.sizes[0] !== v.sizes[1]) p.push('packs');
    if (v.tier === 'H' && v.sizes[0] * (100 + v.extra) !== v.sizes[1] * 100) p.push('large pack count');
    if (last !== (b === 0 ? 'The small pack' : 'The large pack')) p.push('best pack');
    return p;
  }
  if (!last.startsWith(`The ${v.tier === 'H' ? sizeLabel(v, b) : `${int(v.sizes[b])} ${v.product.unit}`} size`)) p.push('best size');
  if (v.tier === 'KS3' && !Q.of(v.prices[0] * 100, v.sizes[0]).eq(Q.of(answers[0].text.replace(/[p…]/g, '')))) p.push('cost of 100');
  return p;
}

