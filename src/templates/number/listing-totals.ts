import { defineTemplate, type Tier } from '../../engine/types';
import { part, single, step, text, TIMES } from '../../engine/blocks';
import { ensure, money } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { lcmInt } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Systematic listing to meet a condition (a total, a perimeter, an amount of
 * money). Written for this site.
 *
 * - KS3/F: every way to spend an exact amount on two items; the amounts made
 *   with two coins; tickets for an exact amount, then the most people.
 * - H: count the ways to spend an exact amount with more of one item; rectangles
 *   with a given perimeter and area over a value; different amounts from a
 *   handful of coins of two kinds.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  item: number;
  a: number; // price (pence or £) of the first thing / coin value / perimeter
  b: number; // price of the second / coin value / area
  total: number; // exact amount (pence or £)
  coins: number[]; // F core: the coins; H stretch: [how many of a, how many of b]
}

const ITEMS = [
  { one: 'pen', many: 'pens', other: 'pencil', others: 'pencils' },
  { one: 'notebook', many: 'notebooks', other: 'ruler', others: 'rulers' },
  { one: 'apple', many: 'apples', other: 'orange', others: 'oranges' },
];
const COINS = [1, 2, 5, 10, 20, 50, 100, 200];
const coin = (p: number) => (p >= 100 ? money(p) : `${p}p`);
const H = (v: V) => v.tier === 'H';
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
const tickets = ([x, y]: [number, number]) => `${x} ${x === 1 ? 'adult' : 'adults'} and ${y} ${y === 1 ? 'child' : 'children'}`;

/** (x, y) with a·x + b·y = total, x, y ≥ 1. */
const ways = (a: number, b: number, total: number) => {
  const out: [number, number][] = [];
  for (let x = 1; a * x < total; x++) if ((total - a * x) % b === 0) out.push([x, (total - a * x) / b]);
  return out;
};
/** Rectangles with whole-number sides w ≤ l and perimeter P. */
const rects = (P: number) => Array.from({ length: P / 4 }, (_, i) => i + 1).map((w) => [w, P / 2 - w] as [number, number]).filter(([w, l]) => w <= l && w > 0);
/**
 * An exact total with exactly k + 1 ways: the smallest number of the first item is x0,
 * and each extra way swaps lcm(a, b) worth of the second item for the first.
 */
function build(rng: Rng, a: number, b: number, k: number): number {
  const L = lcmInt(a, b);
  const x0 = rng.int(1, L / a);
  const y0 = 1 + rng.int(0, L / b - 1) + k * (L / b);
  return a * x0 + b * y0;
}
const twoCoinTotals = (cs: number[]) => [...new Set(cs.flatMap((x, i) => cs.slice(i + 1).map((y) => x + y)))].sort((p, q) => p - q);
const amounts = (p: number, m: number, q: number, n: number) => {
  const s = new Set<number>();
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) if (i + j > 0) s.add(i * p + j * q);
  return [...s].sort((x, y) => x - y);
};

export default defineTemplate<V>({
  id: 'num-listing-totals',
  title: 'Systematic listing',
  strand: 'Number',
  subtopic: 'Listing & counting',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const v: V = { level, tier, name: names(rng, 1)[0], item: rng.int(0, ITEMS.length - 1), a: 0, b: 0, total: 0, coins: [] };
    if (level === 'foundational') {
      const a = rng.pick(H(v) ? [15, 20, 25, 30, 35, 40] : [20, 25, 30, 40, 50, 60]);
      const b = rng.pick(H(v) ? [10, 15, 20, 25, 30] : [10, 20, 25, 30, 40, 50]);
      ensure(a !== b, 'different prices');
      const total = build(rng, a, b, H(v) ? rng.int(4, 7) : rng.int(1, 3));
      ensure(total <= (H(v) ? 1000 : 600), 'a sensible amount');
      const w = ways(a, b, total);
      if (H(v)) {
        const more = w.filter(([x, y]) => y > x).length;
        ensure(more >= 3 && more < w.length && w.length <= 8, 'several ways, but not every way');
      } else ensure(w.length >= 2 && w.length <= 4, 'a few ways');
      return { ...v, a, b, total };
    }
    if (!H(v) && level === 'core') {
      const coins = rng.sample(COINS, 4).sort((p, q) => p - q);
      const t = twoCoinTotals(coins);
      const over = rng.pick(t.slice(1, -1));
      return { ...v, coins, total: over };
    }
    if (!H(v)) {
      const a = rng.int(6, 15);
      const b = rng.int(3, a - 2);
      const total = build(rng, a, b, rng.int(1, 3));
      ensure(total <= 150, 'a sensible amount');
      return { ...v, a, b, total };
    }
    if (level === 'core') {
      const P = rng.step(16, 40, 2);
      const r = rects(P);
      const area = rng.int(10, 90);
      const k = r.filter(([w, l]) => w * l > area).length;
      ensure(k >= 2 && k < r.length && !r.some(([w, l]) => w * l === area), 'some rectangles, with no ties');
      return { ...v, a: P, b: area };
    }
    // The bigger coin is worth 2 (or 4) of the smaller one, so some amounts can be made in two ways.
    const [p, q] = rng.pick([[1, 2], [5, 10], [10, 20], [50, 100], [5, 20]]);
    const m = rng.int(q / p, q / p + 2);
    const n = rng.int(2, 4);
    const k = amounts(p, m, q, n).length;
    ensure(k < (m + 1) * (n + 1) - 1, 'some amounts can be made in two ways');
    return { ...v, a: p, b: q, coins: [m, n] };
  },

  validate() {
    return [];
  },

  render(v) {
    const it = ITEMS[v.item];
    const n = v.name;
    if (v.level === 'foundational') {
      const stem = [text(`${n} buys some ${it.many} and some ${it.others}.`), text(`Each ${it.one} costs ${coin(v.a)} and each ${it.other} costs ${coin(v.b)}`), text(`${n} buys at least one ${it.one} and at least one ${it.other}.`), text(`${n} spends exactly ${money(v.total)}`)];
      if (!H(v)) return { stem, parts: [single(3, text(`Find all the possible numbers of ${it.many} and ${it.others} that ${n} could buy.`))] };
      return { stem, parts: [single(3, text(`${n} buys more ${it.others} than ${it.many}.`), text(`In how many different ways could ${n} do this?`))] };
    }
    if (!H(v) && v.level === 'core')
      return {
        stem: [text(`${n} has four coins: ${v.coins.slice(0, -1).map(coin).join(', ')} and ${coin(v.coins[3])}`), text(`${n} picks two of the coins.`)],
        parts: [part('a', 2, text('List all the different amounts of money that ' + n + ' could pick.')), part('b', 1, text(`How many of these amounts are more than ${coin(v.total)}?`))],
      };
    if (!H(v))
      return {
        stem: [text(`Adult tickets for a show cost £${v.a} each. Child tickets cost £${v.b} each.`), text(`A group buys at least one adult ticket and at least one child ticket.`), text(`The group spends exactly £${v.total}`)],
        parts: [part('a', 3, text('Find all the possible numbers of adult tickets and child tickets the group could buy.')), part('b', 1, text('What is the greatest number of people that could be in the group?'))],
      };
    if (v.level === 'core')
      return {
        stem: [text(`${n} draws rectangles with a perimeter of ${v.a} cm.`), text('The length and the width of each rectangle are whole numbers of centimetres.')],
        parts: [single(4, text(`How many different rectangles can ${n} draw that have an area of more than ${v.b} cm²?`), text('A rectangle that is 2 cm by 3 cm is the same as one that is 3 cm by 2 cm.'))],
      };
    const [m, k] = v.coins;
    return {
      stem: [text(`${n} has ${WORDS[m]} ${coin(v.a)} coins and ${WORDS[k]} ${coin(v.b)} coins.`), text(`${n} uses one or more of these coins to pay for something.`)],
      parts: [single(4, text(`How many different amounts of money can ${n} pay exactly?`), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    const it = ITEMS[v.item];
    if (v.level === 'foundational') {
      const w = ways(v.a, v.b, v.total);
      if (!H(v)) return [{ text: w.map(([x, y]) => `${x} ${x === 1 ? it.one : it.many} and ${y} ${y === 1 ? it.other : it.others}`).join('; ') }];
      return [{ text: String(w.filter(([x, y]) => y > x).length) }];
    }
    if (!H(v) && v.level === 'core') {
      const t = twoCoinTotals(v.coins);
      return [{ text: t.map(coin).join(', ') }, { text: String(t.filter((x) => x > v.total).length) }];
    }
    if (!H(v)) {
      const w = ways(v.a, v.b, v.total);
      return [{ text: w.map(tickets).join('; ') }, { text: String(Math.max(...w.map(([x, y]) => x + y))) }];
    }
    if (v.level === 'core') return [{ text: String(rects(v.a).filter(([w, l]) => w * l > v.b).length) }];
    return [{ text: String(amounts(v.a, v.coins[0], v.b, v.coins[1]).length) }];
  },

  markScheme(v) {
    const it = ITEMS[v.item];
    if (v.level === 'foundational') {
      const w = ways(v.a, v.b, v.total);
      const show = ([x, y]: [number, number]) => `${x} ${TIMES} ${coin(v.a)} + ${y} ${TIMES} ${coin(v.b)} = ${money(v.total)}`;
      if (!H(v))
        return [[step('M1', `Try 1, 2, 3, … ${it.many}: what is left must be a multiple of ${coin(v.b)}`, `Work through the number of ${it.many} in order so you don't miss any.`), step('A1', show(w[0]), 'One correct combination.'), step('A1', w.map(([x, y]) => `${x} and ${y}`).join('; '), `All ${w.length} combinations, and no others.`)]];
      const more = w.filter(([x, y]) => y > x);
      return [[step('M1', `${show(w[0])}, …`, `List the ways systematically: start with 1 ${it.one} and go up.`), step('M1', w.map(([x, y]) => `(${x}, ${y})`).join(', '), `All the ways to spend exactly ${money(v.total)}`), step('A1', `${more.length}`, `Only count the ways with more ${it.others} than ${it.many}.`)]];
    }
    if (!H(v) && v.level === 'core') {
      const t = twoCoinTotals(v.coins);
      return [
        [step('B1', `${coin(v.coins[0])} + ${coin(v.coins[1])} = ${coin(v.coins[0] + v.coins[1])}, …`, 'Pair the first coin with each of the others, then the second coin with the ones after it, and so on.'), step('B1', t.map(coin).join(', '), `There are 6 pairs: check you have them all.`)],
        [step('B1', String(t.filter((x) => x > v.total).length), `Count the amounts more than ${coin(v.total)}`)],
      ];
    }
    if (!H(v)) {
      const w = ways(v.a, v.b, v.total);
      const best = w.reduce((p, q) => (q[0] + q[1] > p[0] + p[1] ? q : p));
      return [
        [step('M1', `1 adult: £${v.total} − £${v.a} = £${v.total - v.a}; ${(v.total - v.a) % v.b === 0 ? `÷ £${v.b} = ${(v.total - v.a) / v.b} children` : `not a multiple of £${v.b}`}`, 'Try 1 adult, 2 adults, 3 adults, … and see if the rest is a whole number of child tickets.'), step('A1', tickets(w[0]), 'One correct combination.'), step('A1', w.map(tickets).join('; '), 'All of them, and no others.')],
        [step('B1', `${best[0]} + ${best[1]} = ${best[0] + best[1]}`, 'More child tickets means more people, because they are cheaper.')],
      ];
    }
    if (v.level === 'core') {
      const r = rects(v.a);
      const good = r.filter(([w, l]) => w * l > v.b);
      return [
        [
          step('M1', `length + width = ${v.a} ÷ 2 = ${v.a / 2}`, 'Half the perimeter is one length plus one width.'),
          step('M1', r.map(([w, l]) => `${w} × ${l}`).join(', '), 'List every pair of whole numbers that add to ' + v.a / 2 + ', without repeats.'),
          step('M1', r.map(([w, l]) => w * l).join(', '), 'Work out each area.'),
          step('A1', String(good.length), `Count the areas more than ${v.b} cm²`),
        ],
      ];
    }
    const [m, k] = v.coins;
    const am = amounts(v.a, m, v.b, k);
    return [
      [
        step('M1', `0 to ${m} ${coin(v.a)} coins and 0 to ${k} ${coin(v.b)} coins: ${m + 1} ${TIMES} ${k + 1} − 1 = ${(m + 1) * (k + 1) - 1} ways`, 'Each choice is a number of each kind of coin (not none of both).'),
        step('M1', `${am.slice(0, 4).map(coin).join(', ')}, …`, 'List the amounts in order.'),
        step('M1', 'Some amounts appear twice', `For example ${v.b / v.a === Math.round(v.b / v.a) ? `${v.b / v.a} × ${coin(v.a)} = 1 × ${coin(v.b)}` : 'two different sets of coins can make the same amount'}, so don't count it twice.`),
        step('A1', String(am.length), 'Count the different amounts.'),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text);
    let want: string[] = [];
    if (v.level === 'foundational') {
      // Brute force over every pair of quantities.
      const all: [number, number][] = [];
      for (let x = 1; x <= v.total; x++) for (let y = 1; y <= v.total; y++) if (v.a * x + v.b * y === v.total) all.push([x, y]);
      if (H(v)) want = [String(all.filter(([x, y]) => y > x).length)];
      else return got[0].split('; ').length === all.length && all.every(([x, y]) => got[0].includes(`${x} `) && got[0].includes(` ${y} `)) ? [] : ['combinations'];
    } else if (!H(v) && v.level === 'core') {
      const s = new Set<number>();
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (i !== j) s.add(v.coins[i] + v.coins[j]);
      want = [[...s].sort((p, q) => p - q).map(coin).join(', '), String([...s].filter((x) => x > v.total).length)];
    } else if (!H(v)) {
      let best = 0;
      let count = 0;
      for (let x = 1; x <= v.total; x++)
        for (let y = 1; y <= v.total; y++)
          if (v.a * x + v.b * y === v.total) {
            count++;
            best = Math.max(best, x + y);
          }
      return got[0].split('; ').length === count && got[1] === String(best) ? [] : ['tickets'];
    } else if (v.level === 'core') {
      let c = 0;
      for (let w = 1; w < v.a; w++) for (let l = w; l < v.a; l++) if (2 * (w + l) === v.a && w * l > v.b) c++;
      want = [String(c)];
    } else {
      const s = new Set<number>();
      for (let i = 0; i <= v.coins[0]; i++) for (let j = 0; j <= v.coins[1]; j++) if (i || j) s.add(i * v.a + j * v.b);
      want = [String(s.size)];
    }
    return JSON.stringify(want) === JSON.stringify(got) ? [] : [`expected ${want.join(' | ')}`];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.a}|${v.b}|${v.total}|${v.coins.join(',')}`,
});
