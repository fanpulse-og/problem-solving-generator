import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { Reject, clock, ensure, hoursMinutes, money } from '../../engine/format';
import { gcdInt, lcmInt } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 23 1F Q22 (buses leave every 12 and 20 minutes from 08 00:
 * when do they next leave together?) and the familiar "packs of buns and
 * packs of burgers" LCM question. Every pair shares a factor and neither
 * divides the other, so multiplying the two numbers gives the wrong answer.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  ctx: number; // context index for the level
  sizes: number[]; // pack sizes / intervals
  pricesP: number[]; // stretch: price of one pack of each, in pence
  start: number; // foundational buses: minutes after midnight
  higher?: boolean; // Higher has its own versions (below)
  atLeast?: number; // H core: at least this many of each
  range?: [number, number]; // H stretch: the unknown interval is between these
}

const TIMED = [
  { kind: 'clock', lines: (a: number, b: number, t: string) => [`Bus A leaves the bus station every ${a} minutes.`, `Bus B leaves the bus station every ${b} minutes.`, `Both buses leave the bus station at ${t}`], ask: 'At what time will both buses next leave the bus station at the same time?' },
  { kind: 'seconds', lines: (a: number, b: number) => [`Two lights flash on a sign.`, `The red light flashes every ${a} seconds.`, `The blue light flashes every ${b} seconds.`, `The two lights flash at the same time.`], ask: 'After how many seconds will the two lights next flash at the same time?' },
] as const;

const PAIRS = [
  ['cups', 'plates'],
  ['bread rolls', 'burgers'],
  ['hot dog buns', 'sausages'],
  ['candles', 'candle holders'],
  ['paper bags', 'party hats'],
] as const;

const TRIPLES = [
  { items: ['cups', 'plates', 'napkins'] as const, event: 'a party' },
  { items: ['pencils', 'rulers', 'rubbers'] as const, event: 'a maths club' },
  { items: ['bread rolls', 'burgers', 'cheese slices'] as const, event: 'a barbecue' },
] as const;

const lcmAll = (xs: number[]) => xs.reduce((a, b) => lcmInt(a, b), 1);
const sharesFactor = (a: number, b: number) => gcdInt(a, b) > 1 && a % b !== 0 && b % a !== 0;

export default defineTemplate<V>({
  id: 'num-lcm-problems',
  title: 'Lowest common multiple in context',
  strand: 'Number',
  subtopic: 'Factors, multiples & primes',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    if (tier === 'H') return higher(rng, level, name);
    // Several conditions at once: keep drawing from the same stream rather than starting a
    // new attempt (questions that worked first time are unchanged).
    for (let tries = 0; ; tries++) {
      try {
        return lower(rng, tier, level, name);
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 60) throw e;
      }
    }
  },

  validate(v) {
    return v.sizes.every((s) => s >= 2) ? [] : ['sizes'];
  },


  render(v) {
    if (v.higher) return renderH(v);
    const [a, b] = v.sizes;
    if (v.level === 'foundational') {
      const c = TIMED[v.ctx];
      return { stem: lines(...c.lines(a, b, clock(v.start))), parts: [single(3, text(c.ask))] };
    }
    if (v.level === 'core') {
      const [p, q] = PAIRS[v.ctx];
      return {
        stem: lines(`${cap(p)} are sold in packs of ${a}`, `${cap(q)} are sold in packs of ${b}`, `${v.name} wants to buy exactly the same number of ${p} and ${q}.`),
        parts: [single(3, text(`What is the smallest number of packs of ${p} and the smallest number of packs of ${q} that ${v.name} can buy?`))],
      };
    }
    const t = TRIPLES[v.ctx];
    return {
      stem: [
        text(`${v.name} is buying ${t.items[0]}, ${t.items[1]} and ${t.items[2]} for ${t.event}.`),
        ...t.items.map((it, i) => text(`${cap(it)} are sold in packs of ${v.sizes[i]}. Each pack costs ${money(v.pricesP[i])}`)),
        text(`${v.name} wants to buy exactly the same number of ${t.items[0]}, ${t.items[1]} and ${t.items[2]}.`),
      ],
      parts: [single(4, text(`Work out the least amount of money ${v.name} can spend.`))],
    };
  },

  answer(v) {
    if (v.higher) return answerH(v);
    const L = lcmAll(v.sizes);
    if (v.level === 'foundational') return [{ text: TIMED[v.ctx].kind === 'clock' ? clock(v.start + L) : `${L} seconds` }];
    if (v.level === 'core') {
      const [p, q] = PAIRS[v.ctx];
      return [{ text: `${L / v.sizes[0]} packs of ${p} and ${L / v.sizes[1]} packs of ${q}` }];
    }
    return [{ text: money(v.sizes.reduce((s, n, i) => s + (L / n) * v.pricesP[i], 0)) }];
  },

  markScheme(v) {
    if (v.higher) return schemeH(v);
    const L = lcmAll(v.sizes);
    const list = (n: number) => Array.from({ length: L / n }, (_, i) => (i + 1) * n).join(', ');
    const lists = v.sizes.map((n) => `${n}: ${list(n)}`).join(';  ');
    const lcmStep = step('M1', lists, 'List the multiples of each number until you find one in every list.');
    if (v.level === 'foundational') {
      const isClock = TIMED[v.ctx].kind === 'clock';
      return [
        [
          lcmStep,
          step('A1', `LCM = ${L}`, isClock ? `They next leave together ${L} minutes later.` : 'The lowest common multiple is the first time they match again.'),
          isClock ? step('B1', `${clock(v.start)} + ${L} minutes = ${clock(v.start + L)}`, 'Add the time on to the start time.') : step('B1', `${L} seconds`, `Not ${v.sizes[0]} × ${v.sizes[1]} = ${v.sizes[0] * v.sizes[1]}: that is a common multiple but not the lowest.`),
        ],
      ];
    }
    if (v.level === 'core') {
      const [p, q] = PAIRS[v.ctx];
      return [
        [
          lcmStep,
          step('A1', `LCM = ${L}, so ${L} of each`, `${L} is the smallest number in both lists.`),
          step('A1', `${L} ${DIV} ${v.sizes[0]} = ${L / v.sizes[0]} packs of ${p}, ${L} ${DIV} ${v.sizes[1]} = ${L / v.sizes[1]} packs of ${q}`, 'The question asks for the number of packs, not the number of items.'),
        ],
      ];
    }
    const t = TRIPLES[v.ctx];
    const packs = v.sizes.map((n) => L / n);
    const total = packs.reduce((s, k, i) => s + k * v.pricesP[i], 0);
    return [
      [
        step('P1', v.sizes.map((n) => `${n} = ${primeForm(n)}`).join(',  '), 'Write each pack size as a product of primes (or list multiples).'),
        step('P1', `LCM = ${primeForm(L)} = ${L}`, 'Take the highest power of each prime: this is the smallest number in every list.'),
        step('P1', packs.map((k, i) => `${L} ${DIV} ${v.sizes[i]} = ${k} packs of ${t.items[i]}`).join(', '), 'Work out how many packs of each.'),
        step('A1', `${packs.map((k, i) => `${k} ${TIMES} ${money(v.pricesP[i])}`).join(' + ')} = ${money(total)}`, 'Multiply by the price of a pack and add.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.level !== 'foundational' && !(v.level === 'stretch' && !v.higher)) return [];
    const product = v.sizes.reduce((a, b) => a * b, 1);
    const L = lcmAll(v.sizes);
    const say = `$${v.sizes.join(' \\times ')} = ${product}$ is a common multiple, but is it the lowest? List the multiples of each number until you find the first one that is in every list.`;
    if (v.level === 'stretch') return [{ value: money(v.sizes.reduce((s, n, i) => s + (product / n) * v.pricesP[i], 0)), say }];
    const timed = v.higher || TIMED[v.ctx].kind === 'clock';
    return [
      { value: timed ? clock(v.start + product) : product, say },
      ...(timed ? [{ value: L, say: `${L} minutes is how long until they next leave together. The question asks for the time: add ${L} minutes to the start time.` }] : []),
    ];
  },
  check(v, answers) {
    if (v.higher) return checkH(v, answers);
    const p: string[] = [];
    // Search upwards for the first number every size divides into.
    let n = 1;
    while (!v.sizes.every((s) => n % s === 0)) n++;
    if (v.level === 'foundational') {
      const want = TIMED[v.ctx].kind === 'clock' ? clock(v.start + n) : `${n} seconds`;
      if (answers[0].text !== want) p.push('first common time');
    } else if (v.level === 'core') {
      const nums = answers[0].text.match(/\d+/g)!.map(Number);
      if (nums[0] * v.sizes[0] !== n || nums[1] * v.sizes[1] !== n) p.push('packs');
    } else {
      let pence = 0;
      v.sizes.forEach((s, i) => {
        for (let k = 0; k < n; k += s) pence += v.pricesP[i];
      });
      if (answers[0].text !== money(pence)) p.push('cost');
    }
    return p;
  },

  key: (v) => `${v.sizes}|${v.pricesP}|${v.start}|${v.ctx}` + (v.higher ? `|H|${v.atLeast}|${v.range}` : ''),
});

/** Foundation and KS3 (unchanged, so existing links give the same question). */
function lower(rng: Rng, tier: Tier, level: V['level'], name: string): V {
  const hi = tier === 'KS3' ? 15 : 24;
  if (level === 'stretch') {
    const sizes = rng.sample([4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20, 24].filter((s) => s <= hi), 3);
    ensure(sizes.every((a, i) => sizes.every((b, j) => i === j || (a % b !== 0 && b % a !== 0))), 'no size divides another');
    ensure(gcdInt(sizes[0], sizes[1]) > 1 || gcdInt(sizes[1], sizes[2]) > 1, 'sizes share factors');
    const L = lcmAll(sizes);
    ensure(L <= 144 && L < sizes[0] * sizes[1] * sizes[2], 'sensible number of each item');
    const pricesP = sizes.map(() => rng.step(80, 450, 5));
    return { level, name, ctx: rng.int(0, TRIPLES.length - 1), sizes, pricesP, start: 0 };
  }
  const a = rng.int(4, hi);
  const b = rng.int(4, hi);
  ensure(a < b && sharesFactor(a, b), 'pair shares a factor');
  const L = lcmInt(a, b);
  ensure(L <= (level === 'foundational' ? 120 : 180), 'not too far ahead');
  if (level === 'foundational') {
    const ctx = rng.int(0, TIMED.length - 1);
    return { level, name, ctx, sizes: [a, b], pricesP: [], start: rng.step(6 * 60, 10 * 60, 5) };
  }
  return { level, name, ctx: rng.int(0, PAIRS.length - 1), sizes: [a, b], pricesP: [], start: 0 };
}

function cap(s: string) {
  return s[0].toUpperCase() + s.slice(1);
}

/** 72 → "2³ × 3²" */
function primeForm(n: number): string {
  const out: string[] = [];
  const sup = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  for (let p = 2; n > 1; p++) {
    let k = 0;
    while (n % p === 0) {
      n /= p;
      k++;
    }
    if (k) out.push(k === 1 ? `${p}` : `${p}${String(k).split('').map((d) => sup[+d]).join('')}`);
  }
  return out.join(' × ');
}


const BUSES = ['A', 'B', 'C'];

/**
 * Higher: three buses leaving together again, an LCM of three numbers (Practice),
 * the least number of packs to get equal numbers of AT LEAST a given amount, so the
 * answer is a multiple of the LCM (Apply), and an unknown interval found from the
 * time the buses next leave together (Extend).
 */
function higher(rng: Rng, level: V['level'], name: string): V {
  if (level === 'foundational') {
    const options: number[][] = [];
    for (const a of [4, 5, 6, 8, 9, 10, 12, 15, 16, 18, 20])
      for (const b of [6, 8, 9, 10, 12, 15, 18, 20, 24])
        for (const c of [10, 12, 15, 18, 20, 24, 30])
          if (a < b && b < c && [a, b, c].every((x, i, xs) => xs.every((y, j) => i === j || (x % y !== 0 && y % x !== 0))) && lcmAll([a, b, c]) <= 240 && lcmAll([a, b, c]) < a * b * c) options.push([a, b, c]);
    return { level, higher: true, name, ctx: 0, sizes: rng.pick(options), pricesP: [], start: rng.step(6 * 60, 9 * 60, 5) };
  }
  if (level === 'core') {
    const options: number[][] = [];
    for (let a = 4; a <= 24; a++) for (let b = a + 1; b <= 24; b++) if (sharesFactor(a, b) && lcmInt(a, b) <= 72) options.push([a, b]);
    const sizes = rng.pick(options);
    const L = lcmInt(sizes[0], sizes[1]);
    const atLeast = L * rng.int(2, 5) - rng.int(1, L - 1);
    return { level, higher: true, name, ctx: rng.int(0, PAIRS.length - 1), sizes, pricesP: [], start: 0, atLeast };
  }
  // Bus A every a minutes; bus B every b minutes, b unknown but between lo and hi.
  const options: [number, number, number, number][] = [];
  for (const a of [6, 8, 9, 10, 12, 15, 16, 18, 20])
    for (let lo = 10; lo <= 20; lo += 5) {
      const hi = lo + 9;
      for (let b = lo; b <= hi; b++) {
        if (!sharesFactor(a, b)) continue;
        const L = lcmInt(a, b);
        const fits = range(lo, hi).filter((x) => lcmInt(a, x) === L);
        if (fits.length === 1 && L <= 150) options.push([a, b, lo, hi]);
      }
    }
  const [a, b, lo, hi] = rng.pick(options);
  return { level, higher: true, name, ctx: 0, sizes: [a, b], pricesP: [], start: rng.step(6 * 60, 9 * 60, 5), range: [lo, hi] };
}
const range = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

function renderH(v: V): QuestionContent {
  if (v.level === 'foundational') {
    return {
      stem: [...v.sizes.map((n, i) => text(`Bus ${BUSES[i]} leaves the bus station every ${n} minutes.`)), text(`All three buses leave the bus station at ${clock(v.start)}`)],
      parts: [single(3, text('At what time will all three buses next leave the bus station at the same time?'))],
    };
  }
  if (v.level === 'core') {
    const [p, q] = PAIRS[v.ctx];
    const [a, b] = v.sizes;
    return {
      stem: lines(`${cap(p)} are sold in packs of ${a}`, `${cap(q)} are sold in packs of ${b}`, `${v.name} wants to buy exactly the same number of ${p} and ${q}.`, `${v.name} needs at least ${v.atLeast} of each.`),
      parts: [single(3, text(`What is the least number of packs of ${p} and the least number of packs of ${q} that ${v.name} can buy?`))],
    };
  }
  const [a, b] = v.sizes;
  const [lo, hi] = v.range!;
  return {
    stem: lines(`Bus A leaves the bus station every ${a} minutes.`, `Bus B leaves the bus station every $n$ minutes, where $n$ is a whole number between ${lo} and ${hi}`, `Both buses leave the bus station at ${clock(v.start)}`, `The next time both buses leave the bus station together is ${clock(v.start + lcmInt(a, b))}`),
    parts: [single(3, text('Work out the value of $n$'))],
  };
}

function answerH(v: V): PartAnswer[] {
  const L = lcmAll(v.sizes);
  if (v.level === 'foundational') return [{ text: clock(v.start + L) }];
  if (v.level === 'core') {
    const [p, q] = PAIRS[v.ctx];
    const N = Math.ceil(v.atLeast! / L) * L;
    return [{ text: `${N / v.sizes[0]} packs of ${p} and ${N / v.sizes[1]} packs of ${q}` }];
  }
  return [{ text: `$n$ = ${v.sizes[1]}` }];
}

function schemeH(v: V): MarkStep[][] {
  const L = lcmAll(v.sizes);
  if (v.level === 'foundational') {
    return [
      [
        step('M1', v.sizes.map((n) => `${n} = ${primeForm(n)}`).join(',  '), 'Write each number as a product of primes (or list multiples).'),
        step('A1', `LCM = ${primeForm(L)} = ${L}`, 'Take the highest power of each prime: they next leave together after this many minutes.'),
        step('B1', `${clock(v.start)} + ${L} minutes = ${clock(v.start + L)}`, `Add the time on. ${hoursMinutes(L)} later.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const [p, q] = PAIRS[v.ctx];
    const [a, b] = v.sizes;
    const N = Math.ceil(v.atLeast! / L) * L;
    return [
      [
        step('M1', `${a}: ${range(1, L / a).map((k) => k * a).join(', ')};  ${b}: ${range(1, L / b).map((k) => k * b).join(', ')}`, 'Equal numbers of each: find the lowest common multiple.'),
        step('M1', `LCM = ${L}; multiples of ${L}: ${range(1, N / L).map((k) => k * L).join(', ')}, and ${N} ≥ ${v.atLeast}`, `The same number of each must be a common multiple, so a multiple of ${L}. Find the first one that is at least ${v.atLeast}.`),
        step('A1', `${N} ${DIV} ${a} = ${N / a} packs of ${p}, ${N} ${DIV} ${b} = ${N / b} packs of ${q}`, 'The question asks for the number of packs.'),
      ],
    ];
  }
  const [a, b] = v.sizes;
  const [lo, hi] = v.range!;
  return [
    [
      step('P1', `${clock(v.start)} to ${clock(v.start + L)} is ${L} minutes`, `The time between leaving together is the LCM of ${a} and $n$.`),
      step('P1', `${L} ${DIV} ${a} = ${L / a}; factors of ${L} between ${lo} and ${hi}: ${range(lo, hi).filter((x) => L % x === 0).join(', ')}`, `$n$ must be a factor of ${L}.`),
      step('A1', `$n$ = ${b}`, `Check the LCM of ${a} and each one: only ${b} gives ${L}.`),
    ],
  ];
}

function checkH(v: V, answers: PartAnswer[]): string[] {
  // Step through the minutes until every bus leaves together.
  let t = 1;
  while (!v.sizes.every((s) => t % s === 0)) t++;
  if (v.level === 'foundational') return answers[0].text === clock(v.start + t) ? [] : ['time'];
  if (v.level === 'core') {
    let n = v.atLeast!;
    while (!v.sizes.every((s) => n % s === 0)) n++;
    const got = answers[0].text.match(/\d+/g)!.map(Number);
    return got[0] * v.sizes[0] === n && got[1] * v.sizes[1] === n ? [] : ['packs'];
  }
  // Simulate each possible n.
  const [lo, hi] = v.range!;
  const fits = range(lo, hi).filter((n) => {
    let m = 1;
    while (m % v.sizes[0] !== 0 || m % n !== 0) m++;
    return m === t;
  });
  return fits.length === 1 && answers[0].text === `$n$ = ${fits[0]}` ? [] : ['n'];
}
