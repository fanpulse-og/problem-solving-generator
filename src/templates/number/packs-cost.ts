import { defineTemplate, type Calc, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { box, lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { Reject, approx, ensure, int, money } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 22 2F Q2 (256 notebooks in packs of 8 at £2.48 a pack).
 * Core needs "at least" a number, so packs round up; stretch has two pack
 * sizes and asks for the cheapest way to buy exactly the number needed.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier; // 'KS3' and 'H' have their own versions; F (and old vars) use the original ones
  name: string;
  item: string;
  need: number;
  packs: [number, number][]; // [size, price in pence]
  off?: number; // H foundational: percentage discount
  bought?: [number, number]; // H core: packs of each size bought
  extra?: number; // KS3 foundational: number of packs to price
}

const ITEMS = ['notebooks', 'pencils', 'glue sticks', 'paper plates', 'tea lights', 'bread rolls', 'balloons'];

/** All ways to make exactly `need` from the pack sizes, cheapest first. */
function combos(v: V): { counts: number[]; cost: number }[] {
  const [[a, pa], [b, pb]] = v.packs;
  const out: { counts: number[]; cost: number }[] = [];
  for (let x = 0; x * a <= v.need; x++) {
    const rest = v.need - x * a;
    if (rest % b === 0) out.push({ counts: [x, rest / b], cost: x * pa + (rest / b) * pb });
  }
  return out.sort((p, q) => p.cost - q.cost);
}

export default defineTemplate<V>({
  id: 'num-packs-cost',
  title: 'Buying in packs',
  strand: 'Number',
  subtopic: 'Measures, time & money',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if (tier === 'KS3' || tier === 'H') {
      const [name] = names(rng, 1);
      const base: V = { level, tier, name, item: rng.pick(ITEMS), need: 0, packs: [] };
      return (tier === 'KS3' ? ks3 : higher).generate(rng, base, calc);
    }
    const [name] = names(rng, 1);
    const item = rng.pick(ITEMS);
    const friendly = calc === 'non-calc'; // KS3 has its own version above
    const price = () => (friendly ? rng.step(100, 600, 25) : rng.step(99, 799, 1));
    // Stretch has several conditions at once: keep drawing from the same stream rather than
    // starting a new attempt (questions that worked first time are unchanged).
    for (let tries = 0; level === 'stretch'; tries++) {
      try {
        const a = rng.pick([4, 5, 6, 8]);
        const b = rng.pick([10, 12, 15, 20, 24]);
        // Big pack is better value per item.
        const pa = price();
        const pb = Math.round((pa / a) * b * (rng.int(75, 92) / 100));
        const need = rng.int(30, 80);
        const v: V = { level, name, item, need, packs: [[a, pa], [b, pb]] };
        const c = combos(v);
        ensure(c.length >= 2, 'at least two exact ways to buy');
        ensure(c[0].counts[0] > 0, 'cheapest way should mix pack sizes');
        ensure(c[0].cost < c[1].cost, 'a single cheapest way');
        return v;
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 40) throw e;
      }
    }
    const size = rng.pick([4, 5, 6, 8, 10, 12]);
    let need = rng.int(60, 400);
    if (level === 'foundational') need = Math.max(size * 2, need - (need % size));
    else ensure(need % size !== 0, 'core must need rounding up');
    return { level, name, item, need, packs: [[size, price()]] };
  },

  validate(v) {
    const p: string[] = [];
    if (v.packs.some(([s, c]) => s <= 0 || c <= 0)) p.push('positive packs');
    return p;
  },

  render(v) {
    const alt = version(v);
    if (alt) return alt.render(v);
    const [[size, price]] = v.packs;
    if (v.level === 'foundational') {
      return {
        stem: lines(`${v.name} buys ${int(v.need)} ${v.item}.`, `The ${v.item} are sold in packs of ${size} ${v.item}.`, `Each pack costs ${money(price, true)}`),
        parts: [part('a', 1, text(`How many packs does ${v.name} buy?`)), part('b', 2, text(`Work out the total cost of the ${v.item}.`))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`${v.name} needs at least ${int(v.need)} ${v.item}.`, `The ${v.item} are sold in packs of ${size} ${v.item}.`, `Each pack costs ${money(price, true)}`, `${v.name} buys the smallest number of packs needed.`),
        parts: [single(3, text(`Work out how much ${v.name} pays.`))],
      };
    }
    const [[a, pa], [b, pb]] = v.packs;
    return {
      stem: [text(`${v.name} needs exactly ${v.need} ${v.item}.`), text(`The ${v.item} are sold in two sizes of pack.`), box(`Pack of ${a}: ${money(pa, true)}`), box(`Pack of ${b}: ${money(pb, true)}`)],
      parts: [single(4, text(`Work out the least amount ${v.name} can pay for exactly ${v.need} ${v.item}.`), text('You must show your working.'))],
    };
  },

  answer(v) {
    const alt = version(v);
    if (alt) return alt.answer(v);
    const [[size, price]] = v.packs;
    if (v.level === 'foundational') return [{ text: `${v.need / size} packs` }, { text: money((v.need / size) * price, true) }];
    if (v.level === 'core') return [{ text: money(Math.ceil(v.need / size) * price, true) }];
    const best = combos(v)[0];
    const [[a], [b]] = v.packs;
    return [{ text: `${money(best.cost, true)} (${best.counts[0]} pack${best.counts[0] === 1 ? '' : 's'} of ${a} and ${best.counts[1]} pack${best.counts[1] === 1 ? '' : 's'} of ${b})` }];
  },

  markScheme(v) {
    const alt = version(v);
    if (alt) return alt.markScheme(v);
    const [[size, price]] = v.packs;
    if (v.level === 'foundational') {
      const n = v.need / size;
      return [[step('B1', `${int(v.need)} ${DIV} ${size} = ${n}`, 'Divide by the number in each pack.')], [step('M1', `${n} ${TIMES} ${money(price, true)}`, 'Number of packs × price of one pack.'), step('A1', money(n * price, true), 'Include the £ sign.')]];
    }
    if (v.level === 'core') {
      const exact = Q.of(v.need, size);
      const n = Math.ceil(v.need / size);
      return [
        [
          step('P1', `${int(v.need)} ${DIV} ${size} = ${Math.floor(v.need / size)} remainder ${v.need % size}`, 'Find how many packs are needed.'),
          step('P1', `${n} packs ${TIMES} ${money(price, true)}`, `Round UP: ${exact.floor()} packs would only give ${Number(exact.floor()) * size} ${v.item}.`),
          step('A1', money(n * price, true), 'Include the £ sign.'),
        ],
      ];
    }
    const [[a, pa], [b, pb]] = v.packs;
    const c = combos(v);
    const list = c.slice(0, 3).map((x) => `${x.counts[0]} × ${a} + ${x.counts[1]} × ${b}: ${money(x.cost, true)}`).join(';  ');
    return [
      [
        step('P1', `Per item: ${money(pa, true)} ${DIV} ${a} = ${approx(Q.of(pa, a))}p, ${money(pb, true)} ${DIV} ${b} = ${approx(Q.of(pb, b))}p, so the pack of ${b} is better value`, 'Work out which pack is cheaper per item.'),
        step('P1', `${c[0].counts[0]} ${TIMES} ${a} + ${c[0].counts[1]} ${TIMES} ${b} = ${v.need}`, 'Find ways that make EXACTLY the number needed. You may not be able to use only the better-value pack.'),
        step('P1', list, 'Compare the costs of the possible combinations.'),
        step('A1', money(c[0].cost, true), 'Choose the cheapest.'),
      ],
    ];
  },

  check(v, answers) {
    const alt = version(v);
    if (alt) return alt.check(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      // Brute force over both pack counts.
      const [[a, pa], [b, pb]] = v.packs;
      let best = Infinity;
      for (let x = 0; x <= v.need; x++) for (let y = 0; y <= v.need; y++) if (x * a + y * b === v.need) best = Math.min(best, x * pa + y * pb);
      if (!answers[0].text.startsWith(money(best, true) + ' ')) p.push('least cost');
      return p;
    }
    const [[size, price]] = v.packs;
    let packs = 0;
    while (packs * size < v.need) packs++;
    if (answers[answers.length - 1].text !== money(packs * price, true)) p.push('cost');
    return p;
  },

  key: (v) => `${v.need}|${JSON.stringify(v.packs)}` + (version(v) ? `|${v.tier}|${v.off}|${v.bought}|${v.extra}` : ''),
});

/** A tier's own version of the question (KS3 and Higher); Foundation uses the code above. */
interface Version {
  generate(rng: Rng, base: V, calc: Calc): V;
  render(v: V): QuestionContent;
  answer(v: V): PartAnswer[];
  markScheme(v: V): MarkStep[][];
  check(v: V, answers: PartAnswer[]): string[];
}
const version = (v: V): Version | null => (v.tier === 'KS3' ? ks3 : v.tier === 'H' ? higher : null);

const one = (item: string) => item.replace(/s$/, '');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const packs = (n: number) => `${n} pack${n === 1 ? '' : 's'}`;
/** 35p or £1.40 */
const pence = (p: number) => (p < 100 ? `${p}p` : money(p, true));

/**
 * KS3: the cost of some packs and of one item (Practice), which of two packs is
 * better value (Apply), and the packs needed with a "buy 2, get 1 free" offer (Extend).
 */
const ks3: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      const size = rng.pick([4, 5, 6, 8, 10, 12]);
      const each = rng.step(10, 60, 5);
      return { ...base, packs: [[size, size * each]], extra: rng.int(3, 9) };
    }
    if (base.level === 'core') {
      const [a, b] = rng.sample([4, 5, 6, 8, 10, 12, 15, 20], 2).sort((x, y) => x - y);
      const [ua, ub] = rng.sample([15, 20, 25, 30, 35, 40, 45, 50], 2);
      return { ...base, packs: [[a, a * ua], [b, b * ub]] };
    }
    const size = rng.pick([4, 5, 6, 8, 10, 12]);
    const need = rng.int(30, 150);
    const n = Math.ceil(need / size);
    ensure(need % size !== 0 && n >= 3 && n % 3 !== 2, 'round up, and the offer is clear');
    return { ...base, need, packs: [[size, rng.step(150, 500, 25)]] };
  },
  render(v) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      return {
        stem: lines(`${cap(v.item)} are sold in packs of ${size}`, `Each pack costs ${money(price, true)}`),
        parts: [part('a', 2, text(`${v.name} buys ${v.extra} packs of ${v.item}.`), text(`Work out how much ${v.name} pays.`)), part('b', 1, text(`Work out the cost of one ${one(v.item)}.`))],
      };
    }
    if (v.level === 'core') {
      const [[a, pa], [b, pb]] = v.packs;
      return {
        stem: lines(`A shop sells ${v.item} in two sizes of pack.`, `A small pack has ${a} ${v.item} and costs ${money(pa, true)}`, `A large pack has ${b} ${v.item} and costs ${money(pb, true)}`),
        parts: [single(3, text('Which pack is the better value for money?'), text('You must show how you get your answer.'))],
      };
    }
    const [[size, price]] = v.packs;
    return {
      stem: lines(`${v.name} needs ${v.need} ${v.item}.`, `The ${v.item} are sold in packs of ${size}`, `Each pack costs ${money(price, true)}`, 'The shop has an offer: buy 2 packs and get a third pack free.', `${v.name} gets the smallest number of packs needed.`),
      parts: [single(4, text(`Work out how much ${v.name} pays.`))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      return [{ text: money(v.extra! * price, true) }, { text: pence(price / size) }];
    }
    if (v.level === 'core') {
      const [[a, pa], [b, pb]] = v.packs;
      const small = pa / a < pb / b;
      return [{ text: `The ${small ? 'small' : 'large'} pack (small: ${pence(pa / a)} each, large: ${pence(pb / b)} each)` }];
    }
    const [[size, price]] = v.packs;
    const n = Math.ceil(v.need / size);
    return [{ text: money((n - Math.floor(n / 3)) * price, true) }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      return [
        [step('M1', `${v.extra} ${TIMES} ${money(price, true)}`, 'Number of packs × price of one pack.'), step('A1', money(v.extra! * price, true), 'Include the £ sign.')],
        [step('B1', `${money(price, true)} ${DIV} ${size} = ${price} ${DIV} ${size} = ${pence(price / size)}`, `There are ${size} ${v.item} in a pack: share the price between them.`)],
      ];
    }
    if (v.level === 'core') {
      const [[a, pa], [b, pb]] = v.packs;
      const small = pa / a < pb / b;
      return [
        [
          step('P1', `Small: ${pa} ${DIV} ${a} = ${pa / a}p each`, 'Find the cost of one item in each pack.'),
          step('P1', `Large: ${pb} ${DIV} ${b} = ${pb / b}p each`, 'Do the same for the other pack.'),
          step('C1', `${Math.min(pa / a, pb / b)}p < ${Math.max(pa / a, pb / b)}p, so the ${small ? 'small' : 'large'} pack`, 'The better value is the one that is cheaper per item. Bigger is not always better.'),
        ],
      ];
    }
    const [[size, price]] = v.packs;
    const n = Math.ceil(v.need / size);
    const free = Math.floor(n / 3);
    return [
      [
        step('P1', `${v.need} ${DIV} ${size} = ${Math.floor(v.need / size)} remainder ${v.need % size}, so ${n} packs`, `Round UP: ${Math.floor(v.need / size)} packs would only give ${Math.floor(v.need / size) * size} ${v.item}.`),
        step('P1', `${n} packs: ${free} free`, 'For every 3 packs, one is free.'),
        step('P1', `${n} ${MINUS} ${free} = ${n - free} packs to pay for, ${n - free} ${TIMES} ${money(price, true)}`, 'Only pay for the packs that are not free.'),
        step('A1', money((n - free) * price, true), 'Include the £ sign.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      let total = 0;
      for (let i = 0; i < v.extra!; i++) total += price;
      return answers[0].text === money(total, true) && Q.of(price, size).mul(size).eq(price) && answers[1].text === pence(Q.of(price, size).toInt()) ? [] : ['cost'];
    }
    if (v.level === 'core') {
      // Compare the price of the same number of items (a × b) in each.
      const [[a, pa], [b, pb]] = v.packs;
      const s = Math.sign(pa * b - pb * a);
      return s !== 0 && answers[0].text.startsWith(`The ${s < 0 ? 'small' : 'large'} pack`) ? [] : ['better value'];
    }
    // Take packs one at a time; every third one is free.
    const [[size, price]] = v.packs;
    let got = 0;
    let paid = 0;
    for (let k = 1; got < v.need; k++) {
      got += size;
      if (k % 3 !== 0) paid += price;
    }
    return answers[0].text === money(paid, true) ? [] : ['cost'];
  },
};

/** Every sensible way to get AT LEAST `need` items: for each number of large packs, the fewest small packs. */
function atLeast(v: V): { counts: [number, number]; got: number; cost: number }[] {
  const [[a, pa], [b, pb]] = v.packs;
  const out: { counts: [number, number]; got: number; cost: number }[] = [];
  for (let y = 0; y <= Math.ceil(v.need / b); y++) {
    const x = Math.max(0, Math.ceil((v.need - y * b) / a));
    out.push({ counts: [x, y], got: x * a + y * b, cost: x * pa + y * pb });
  }
  return out;
}
const mix = (x: number, a: number, y: number, b: number) => [x ? `${packs(x)} of ${a}` : '', y ? `${packs(y)} of ${b}` : ''].filter(Boolean).join(' and ');

/**
 * Higher: packs rounded up and then a percentage discount (Practice), how many
 * packs of each size were bought from the total items and total cost, a pair of
 * simultaneous conditions (Apply), and the cheapest way to get AT LEAST a number
 * of items with two pack sizes (Extend).
 */
const higher: Version = {
  generate(rng, base, calc) {
    const nc = calc === 'non-calc';
    if (base.level === 'foundational') {
      const size = rng.pick([4, 5, 6, 8, 10, 12]);
      const need = rng.int(60, 300);
      ensure(need % size !== 0, 'packs round up');
      const price = nc ? rng.step(100, 600, 25) : rng.step(99, 799, 1);
      const off = nc ? rng.pick([10, 20, 25]) : rng.pick([5, 10, 12, 15, 20, 25, 30, 35]);
      const total = Math.ceil(need / size) * price;
      ensure((total * (100 - off)) % 100 === 0, 'the discounted price is whole pence');
      return { ...base, need, off, packs: [[size, price]] };
    }
    if (base.level === 'core') {
      const [a, b] = rng.sample([4, 5, 6, 8, 10, 12, 15], 2).sort((x, y) => x - y);
      const pa = nc ? rng.step(100, 400, 25) : rng.step(99, 450, 1);
      // A similar price per item, so neither pack is an obvious choice.
      const pbRaw = (pa / a) * b * (rng.int(80, 110) / 100);
      const pb = nc ? Math.round(pbRaw / 25) * 25 : Math.round(pbRaw);
      ensure(pb * a !== pa * b, 'different prices per item');
      const bought: [number, number] = [rng.int(1, 6), rng.int(1, 6)];
      const v = { ...base, packs: [[a, pa], [b, pb]] as [number, number][], bought, need: bought[0] * a + bought[1] * b };
      const ways = exactWays(v);
      ensure(ways.length >= 2, 'more than one way to make the number of items');
      ensure(ways.filter((w) => w.cost === bought[0] * pa + bought[1] * pb).length === 1, 'only one way costs the total');
      return v;
    }
    const a = rng.pick([4, 5, 6, 8]);
    const b = rng.pick([10, 12, 15, 20, 24]);
    const pa = nc ? rng.step(100, 400, 25) : rng.step(99, 450, 1);
    const pb = nc ? Math.round((pa / a) * b * (rng.int(70, 90) / 100) / 25) * 25 : Math.round((pa / a) * b * (rng.int(70, 90) / 100));
    const need = rng.int(30, 90);
    const v = { ...base, need, packs: [[a, pa], [b, pb]] as [number, number][] };
    ensure(pb * a < pa * b, 'the large pack is better value');
    const opts = atLeast(v).sort((p, q) => p.cost - q.cost);
    const allLarge = atLeast(v)[atLeast(v).length - 1];
    ensure(opts[0].cost < opts[1].cost, 'a single cheapest way');
    ensure(opts[0].counts[0] > 0 && opts[0].counts[1] > 0 && opts[0].cost < allLarge.cost, 'the cheapest way mixes the packs');
    ensure(opts[0].got > need, 'the cheapest way has some spare');
    return v;
  },
  render(v) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      return {
        stem: lines(`${v.name} needs at least ${int(v.need)} ${v.item}.`, `The ${v.item} are sold in packs of ${size}`, `Each pack costs ${money(price, true)}`, `${v.name} buys the smallest number of packs needed.`, `${v.name} gets ${v.off}% off the total cost.`),
        parts: [single(4, text(`Work out how much ${v.name} pays.`))],
      };
    }
    const [[a, pa], [b, pb]] = v.packs;
    if (v.level === 'core') {
      return {
        stem: lines(`${cap(v.item)} are sold in packs of ${a} and in packs of ${b}`, `A pack of ${a} costs ${money(pa, true)} and a pack of ${b} costs ${money(pb, true)}`, `${v.name} buys some packs of each size.`, `${v.name} gets ${v.need} ${v.item} altogether and pays ${money(v.bought![0] * pa + v.bought![1] * pb, true)}`),
        parts: [single(4, text(`How many packs of each size does ${v.name} buy?`), text('You must show your working.'))],
      };
    }
    return {
      stem: lines(`${v.name} needs at least ${v.need} ${v.item}.`, `The ${v.item} are sold in packs of ${a} for ${money(pa, true)} and in packs of ${b} for ${money(pb, true)}`),
      parts: [single(4, text(`Work out the least amount ${v.name} can pay to get at least ${v.need} ${v.item}.`), text('You must show your working.'))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      return [{ text: money((Math.ceil(v.need / size) * price * (100 - v.off!)) / 100, true) }];
    }
    const [[a], [b]] = v.packs;
    if (v.level === 'core') return [{ text: mix(v.bought![0], a, v.bought![1], b) }];
    const best = atLeast(v).sort((p, q) => p.cost - q.cost)[0];
    return [{ text: `${money(best.cost, true)} (${mix(best.counts[0], a, best.counts[1], b)})` }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      const n = Math.ceil(v.need / size);
      const total = n * price;
      const pay = (total * (100 - v.off!)) / 100;
      return [
        [
          step('P1', `${int(v.need)} ${DIV} ${size} = ${Math.floor(v.need / size)} remainder ${v.need % size}, so ${n} packs`, `Round UP: ${Math.floor(v.need / size)} packs would only give ${Math.floor(v.need / size) * size} ${v.item}.`),
          step('P1', `${n} ${TIMES} ${money(price, true)} = ${money(total, true)}`, 'The full price of the packs.'),
          step('P1', `${100 - v.off!}% of ${money(total, true)} = ${dec2(100 - v.off!)} ${TIMES} ${money(total, true)}`, `${v.off}% off means paying ${100 - v.off!}% of the price.`),
          step('A1', money(pay, true), 'Give the answer in pounds and pence.'),
        ],
      ];
    }
    const [[a, pa], [b, pb]] = v.packs;
    if (v.level === 'core') {
      const ways = exactWays(v);
      const C = v.bought![0] * pa + v.bought![1] * pb;
      return [
        [
          step('P1', `${a}x + ${b}y = ${v.need} and ${pa}x + ${pb}y = ${C}`, `Let x be the number of packs of ${a} and y the number of packs of ${b}: one condition for the items, one for the cost (in pence).`),
          step('P1', ways.map((w) => `x = ${w.counts[0]}, y = ${w.counts[1]}`).join(';  '), `Whole numbers of packs that give exactly ${v.need} ${v.item}.`),
          step('P1', ways.map((w) => money(w.cost, true)).join(', '), 'Work out the cost of each one.'),
          step('A1', mix(v.bought![0], a, v.bought![1], b), `Only this one costs ${money(C, true)}`),
        ],
      ];
    }
    const opts = atLeast(v);
    const best = [...opts].sort((p, q) => p.cost - q.cost)[0];
    return [
      [
        step('P1', `${pa} ${DIV} ${a} = ${approx(Q.of(pa, a))}p, ${pb} ${DIV} ${b} = ${approx(Q.of(pb, b))}p each`, `The pack of ${b} is better value, but too many of them may waste money.`),
        step('P1', opts.map((o) => `${o.counts[0]} × ${a} + ${o.counts[1]} × ${b} = ${o.got}`).join(';  '), `For each number of packs of ${b}, the fewest packs of ${a} to reach ${v.need}.`),
        step('P1', opts.map((o) => money(o.cost, true)).join(', '), 'Work out the cost of each way.'),
        step('A1', `${money(best.cost, true)} (${mix(best.counts[0], a, best.counts[1], b)})`, 'Choose the cheapest. Having a few spare is fine.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      const [[size, price]] = v.packs;
      let n = 0;
      while (n * size < v.need) n++;
      const pay = Q.of(n * price).sub(Q.of(n * price * v.off!, 100));
      return pay.isInt() && answers[0].text === money(pay.toInt(), true) ? [] : ['cost'];
    }
    const [[a, pa], [b, pb]] = v.packs;
    if (v.level === 'core') {
      // Every pair of pack counts that matches both totals.
      const C = v.bought![0] * pa + v.bought![1] * pb;
      const hits: string[] = [];
      for (let x = 0; x <= v.need; x++) for (let y = 0; y <= v.need; y++) if (x * a + y * b === v.need && x * pa + y * pb === C) hits.push(mix(x, a, y, b));
      return hits.length === 1 && answers[0].text === hits[0] ? [] : ['packs'];
    }
    // Brute force over both pack counts, allowing spares.
    let best = Infinity;
    for (let x = 0; x <= v.need; x++) for (let y = 0; y <= v.need; y++) if (x * a + y * b >= v.need) best = Math.min(best, x * pa + y * pb);
    return answers[0].text.startsWith(`${money(best, true)} (`) ? [] : ['least cost'];
  },
};

/** Ways to make exactly `need` items with some of each pack (H core). */
function exactWays(v: V) {
  return combos(v)
    .filter((w) => w.counts[0] > 0 && w.counts[1] > 0)
    .sort((p, q) => p.counts[0] - q.counts[0]);
}
/** 0.85 for 85 */
const dec2 = (n: number) => (n % 10 === 0 ? `0.${n / 10}` : `0.${n}`);
