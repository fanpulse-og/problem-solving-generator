import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { ensure, int } from '../../engine/format';
import { gcdInt, lcmInt } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on the "greatest number of identical party bags" questions
 * (Set 22 1F), June 2022 1F Q21 (two lengths of ribbon cut into equal pieces
 * with none left over) and Set 24 1H Q4 (A = 2³ × 3 × 5², B = 2 × 3² × 5:
 * the HCF and LCM in index form). check() searches divisors directly.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  higher?: boolean; // Higher has its own versions (below)
  hl?: [number, number]; // H core: the HCF and LCM of two unknown numbers
  name: string;
  ctx: number;
  nums: number[]; // foundational: item counts; core: lengths (cm)
  // stretch: exponents of 2, 3, 5 (and 7) in A and B
  ea: number[];
  eb: number[];
}

const BAGS = [
  { items: ['pencils', 'rubbers'], pack: 'pencil cases', who: 'a teacher' },
  { items: ['sweets', 'stickers'], pack: 'party bags', who: 'a parent' },
  { items: ['apples', 'bananas'], pack: 'fruit boxes', who: 'a shop' },
  { items: ['red roses', 'white roses'], pack: 'bunches', who: 'a florist' },
];
const LENGTHS = [
  { what: 'ribbon', pieces: 'pieces of ribbon' },
  { what: 'wood', pieces: 'pieces of wood' },
  { what: 'rope', pieces: 'pieces of rope' },
];
const PRIMES = [2, 3, 5, 7];

const hcfAll = (xs: number[]) => xs.reduce((a, b) => gcdInt(a, b));
const valueOf = (e: number[]) => e.reduce((s, k, i) => s * PRIMES[i] ** k, 1);
const powTex = (e: number[]) =>
  e
    .map((k, i) => (k === 0 ? '' : k === 1 ? `${PRIMES[i]}` : `${PRIMES[i]}^{${k}}`))
    .filter(Boolean)
    .join(' \\times ');

export default defineTemplate<V>({
  id: 'num-hcf-problems',
  title: 'Highest common factor in context',
  strand: 'Number',
  subtopic: 'Factors, multiples & primes',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    const [name] = names(rng, 1);
    const base: V = { level, name, ctx: 0, nums: [], ea: [], eb: [] };
    if (tier === 'H') return higher(rng, { ...base, higher: true });
    if (level === 'stretch') {
      const n = 3; // Higher has its own version above
      const ea = PRIMES.slice(0, n).map((_, i) => rng.int(0, i === 0 ? 4 : 2));
      const eb = PRIMES.slice(0, n).map((_, i) => rng.int(0, i === 0 ? 4 : 2));
      ensure(ea.some((k, i) => k !== eb[i]), 'different numbers');
      ensure(ea.some((k, i) => k > 0 && eb[i] > 0), 'a common factor');
      ensure(ea.some((k, i) => k > eb[i]) && eb.some((k, i) => k > ea[i]), 'neither is a factor of the other');
      ensure(valueOf(ea) <= 5000 && valueOf(eb) <= 5000, 'numbers of a sensible size');
      return { ...base, ea, eb };
    }
    const g = rng.int(level === 'core' ? 6 : 3, tier === 'KS3' ? 12 : level === 'core' ? 30 : 15);
    const [m1, m2] = [rng.int(2, 9), rng.int(2, 9)];
    ensure(m1 < m2 && gcdInt(m1, m2) === 1, 'the HCF is exactly g');
    if (level === 'foundational') return { ...base, ctx: rng.int(0, BAGS.length - 1), nums: [g * m1, g * m2] };
    // Core: three lengths, all multiples of the HCF.
    const m3 = rng.int(2, 11);
    ensure(m3 !== m1 && m3 !== m2 && gcdInt(gcdInt(m1, m2), m3) === 1, 'still the HCF');
    ensure(g * m3 <= 300 && g * m2 <= 300, 'lengths in centimetres');
    return { ...base, ctx: rng.int(0, LENGTHS.length - 1), nums: [g * m1, g * m2, g * m3].sort((a, b) => a - b) };
  },

  validate(v) {
    if (v.higher) return [];
    return v.level !== 'stretch' && hcfAll(v.nums) < 2 ? ['common factor needed'] : [];
  },

  render(v) {
    if (v.higher) return renderH(v);
    if (v.level === 'foundational') {
      const c = BAGS[v.ctx];
      const [a, b] = v.nums;
      return {
        stem: [text(`${v.name} has ${a} ${c.items[0]} and ${b} ${c.items[1]}.`), text(`${v.name} wants to put all of them into ${c.pack}.`), text(`Each of the ${c.pack} must have the same number of ${c.items[0]} and the same number of ${c.items[1]}.`)],
        parts: [single(3, text(`What is the greatest number of ${c.pack} ${v.name} can make?`))],
      };
    }
    if (v.level === 'core') {
      const c = LENGTHS[v.ctx];
      return {
        stem: [text(`${v.name} has three lengths of ${c.what}: ${v.nums.map((n) => `${n} cm`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`), text(`${v.name} cuts all three into ${c.pieces} that are all the same length, with none left over.`), text(`Each piece must be as long as possible.`)],
        parts: [single(4, text(`How many ${c.pieces} does ${v.name} cut altogether?`))],
      };
    }
    return {
      stem: [text(`$A = ${powTex(v.ea)}$`), text(`$B = ${powTex(v.eb)}$`)],
      parts: [part('a', 2, text('Find the highest common factor (HCF) of $A$ and $B$'), text('Give your answer as a product of powers of prime factors.')), part('b', 2, text('Find the lowest common multiple (LCM) of $A$ and $B$'), text('Give your answer as a product of powers of prime factors.'))],
    };
  },

  answer(v) {
    if (v.higher) return answerH(v);
    if (v.level === 'stretch') {
      return [{ text: `$${powTex(v.ea.map((k, i) => Math.min(k, v.eb[i])))}$` }, { text: `$${powTex(v.ea.map((k, i) => Math.max(k, v.eb[i])))}$` }];
    }
    const g = hcfAll(v.nums);
    if (v.level === 'foundational') return [{ text: `${g}` }];
    return [{ text: `${v.nums.reduce((s, n) => s + n / g, 0)}` }];
  },

  markScheme(v) {
    if (v.higher) return schemeH(v);
    if (v.level === 'stretch') {
      const lo = v.ea.map((k, i) => Math.min(k, v.eb[i]));
      const hi = v.ea.map((k, i) => Math.max(k, v.eb[i]));
      return [
        [step('M1', `Common primes: ${PRIMES.filter((_, i) => lo[i] > 0).join(', ')}`, 'The HCF uses only the primes that are in BOTH numbers.'), step('A1', `$${powTex(lo)}$`, 'Take the LOWER power of each shared prime.')],
        [step('M1', `Every prime: ${PRIMES.filter((_, i) => hi[i] > 0).join(', ')}`, 'The LCM uses every prime in EITHER number.'), step('A1', `$${powTex(hi)}$`, `Take the HIGHER power of each prime. (Check: HCF × LCM = A × B = ${int(valueOf(v.ea) * valueOf(v.eb))}.)`)],
      ];
    }
    const g = hcfAll(v.nums);
    const factors = (n: number) => Array.from({ length: n }, (_, i) => i + 1).filter((d) => n % d === 0);
    if (v.level === 'foundational') {
      const c = BAGS[v.ctx];
      const [a, b] = v.nums;
      return [
        [
          step('M1', `${a}: ${factors(a).join(', ')};  ${b}: ${factors(b).join(', ')}`, 'List the factors of each number (or write each as a product of primes).'),
          step('M1', `Common factors: ${factors(g).filter((d) => b % d === 0).join(', ')}`, `The number of ${c.pack} must divide both numbers exactly.`),
          step('A1', `${g} ${c.pack}`, `Check: ${a} ${DIV} ${g} = ${a / g} ${c.items[0]} and ${b} ${DIV} ${g} = ${b / g} ${c.items[1]} in each.`),
        ],
      ];
    }
    const c = LENGTHS[v.ctx];
    return [
      [
        step('M1', v.nums.map((n) => `${n} = ${g} ${TIMES} ${n / g}`).join(',  '), 'Find a common factor of all three lengths…'),
        step('M1', `HCF = ${g} cm`, '…the highest one, so each piece is as long as possible.'),
        step('M1', v.nums.map((n) => `${n} ${DIV} ${g} = ${n / g}`).join(',  '), 'How many pieces from each length.'),
        step('A1', `${v.nums.map((n) => n / g).join(' + ')} = ${v.nums.reduce((s, n) => s + n / g, 0)} ${c.pieces}`, 'The question asks for the number of pieces, not their length.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.higher || v.level === 'stretch') return [];
    const g = hcfAll(v.nums);
    const l = v.nums.reduce((a, b) => lcmInt(a, b));
    if (v.level === 'foundational') {
      return [
        { value: l, say: `${l} is a common multiple. You need the largest number that divides exactly into ${v.nums.join(' and ')}: the highest common factor.` },
        { value: Math.min(...v.nums), say: `${Math.min(...v.nums)} does not divide exactly into all the numbers. Find the highest common factor, for example from the prime factors.` },
      ];
    }
    return [{ value: g, say: `${g} cm is the longest each piece can be. The question asks how many pieces altogether: divide each length by ${g}, then add.` }];
  },
  check(v, answers) {
    if (v.higher) return checkH(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      // Recompute from the numbers themselves: HCF by search, LCM = A × B ÷ HCF.
      const A = valueOf(v.ea);
      const B = valueOf(v.eb);
      let h = Math.min(A, B);
      while (A % h || B % h) h--;
      const read = (t: string) =>
        t
          .replace(/\$/g, '')
          .split('\\times')
          .reduce((s, f) => {
            const [b, e] = f.trim().replace(/[{}]/g, '').split('^');
            return s * Number(b) ** Number(e ?? 1);
          }, 1);
      if (read(answers[0].text) !== h) p.push('HCF');
      if (read(answers[1].text) !== lcmInt(A, B) || (A * B) / h !== lcmInt(A, B)) p.push('LCM');
      return p;
    }
    let best = 0;
    for (let d = 1; d <= v.nums[0]; d++) if (v.nums.every((n) => n % d === 0)) best = d;
    const want = v.level === 'foundational' ? best : v.nums.reduce((s, n) => s + n / best, 0);
    if (answers[0].text !== `${want}`) p.push('answer');
    return p;
  },

  key: (v) => `${v.nums}|${v.ea}|${v.eb}` + (v.higher ? `|H|${v.hl}` : ''),
});

const FLOORS = ['a rectangular floor', 'a rectangular patio', 'a rectangular wall'];
const lo = (v: V) => v.ea.map((k, i) => Math.min(k, v.eb[i]));
const hi = (v: V) => v.ea.map((k, i) => Math.max(k, v.eb[i]));
/** A in index form with an unknown power `sym` for the prime at index `at`. */
const withUnknown = (e: number[], at: number, sym: string) =>
  e
    .map((k, i) => (i === at ? `${PRIMES[i]}^{${sym}}` : k === 0 ? '' : k === 1 ? `${PRIMES[i]}` : `${PRIMES[i]}^{${k}}`))
    .filter(Boolean)
    .join(' \\times ');

/**
 * Higher: the largest square tiles for a rectangle and how many (Practice), two
 * numbers from their HCF and LCM (Apply), and unknown powers in prime factor form
 * from the HCF and LCM (Extend).
 */
function higher(rng: Rng, base: V): V {
  if (base.level === 'foundational') {
    const g = rng.pick([10, 12, 15, 20, 25, 30, 40, 45, 50, 60]);
    const [m2, m1] = [rng.int(2, 9), rng.int(2, 9)].sort((x, y) => x - y);
    ensure(m1 > m2 && gcdInt(m1, m2) === 1 && g * m1 <= 600, 'the HCF is exactly g, and a sensible size');
    return { ...base, ctx: rng.int(0, FLOORS.length - 1), nums: [g * m1, g * m2] };
  }
  if (base.level === 'core') {
    // HCF g; LCM = g × u × w with u, w powers of different primes, so the two numbers (both more than g) are g × u and g × w.
    const options: [number, number, number][] = [];
    for (const g of [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 14, 15])
      for (const u of [2, 4, 8, 3, 9, 5, 25, 7])
        for (const w of [3, 9, 5, 7, 2, 4])
          if (gcdInt(u, w) === 1 && u !== w && g * u * w <= 1000) options.push([g, u, w]);
    const [g, u, w] = rng.pick(options);
    const nums = [g * u, g * w].sort((a, b) => a - b);
    return { ...base, nums, hl: [g, g * u * w] };
  }
  const ea = [rng.int(1, 4), rng.int(0, 2), rng.int(0, 2)];
  const eb = [rng.int(1, 4), rng.int(1, 3), rng.int(0, 2)];
  ensure(ea[0] !== eb[0] && ea[1] !== eb[1], 'each unknown differs from the known power');
  ensure(ea[2] + eb[2] > 0, 'a third prime appears');
  return { ...base, ea, eb };
}

function renderH(v: V): QuestionContent {
  if (v.level === 'foundational') {
    const [a, b] = v.nums;
    return {
      stem: [text(`${v.name} is going to cover ${FLOORS[v.ctx]} with square tiles.`), text(`The rectangle is ${a} cm long and ${b} cm wide.`), text('All the tiles are the same size, and no tiles are cut.'), text('Each tile is as large as possible.')],
      parts: [single(4, text(`How many tiles does ${v.name} need?`))],
    };
  }
  if (v.level === 'core') {
    const [h, l] = v.hl!;
    return {
      stem: [text(`$A$ and $B$ are two whole numbers, both greater than ${h}`), text(`The highest common factor (HCF) of $A$ and $B$ is ${h}`), text(`The lowest common multiple (LCM) of $A$ and $B$ is ${l}`)],
      parts: [single(3, text('Find $A$ and $B$, where $A$ is less than $B$'))],
    };
  }
  return {
    stem: [text(`$A = ${withUnknown(v.ea, 0, 'x')}$`), text(`$B = ${withUnknown(v.eb, 1, 'y')}$`), text(`The HCF of $A$ and $B$ is $${powTex(lo(v))}$`), text(`The LCM of $A$ and $B$ is $${powTex(hi(v))}$`)],
    parts: [part('a', 2, text('Find the value of $x$')), part('b', 2, text('Find the value of $y$'))],
  };
}

function answerH(v: V): PartAnswer[] {
  if (v.level === 'foundational') {
    const g = hcfAll(v.nums);
    return [{ text: `${(v.nums[0] / g) * (v.nums[1] / g)}` }];
  }
  if (v.level === 'core') return [{ text: `$A$ = ${v.nums[0]}, $B$ = ${v.nums[1]}` }];
  return [{ text: `$x$ = ${v.ea[0]}` }, { text: `$y$ = ${v.eb[1]}` }];
}

function schemeH(v: V): MarkStep[][] {
  if (v.level === 'foundational') {
    const g = hcfAll(v.nums);
    const [a, b] = v.nums;
    return [
      [
        step('M1', `${a} = ${primeTimes(a)},  ${b} = ${primeTimes(b)}`, 'The side of a tile must divide both lengths exactly: write each as a product of primes (or list factors).'),
        step('A1', `HCF = ${g} cm`, 'The largest tile is the highest common factor.'),
        step('M1', `${a} ${DIV} ${g} = ${a / g},  ${b} ${DIV} ${g} = ${b / g}`, 'How many tiles fit along each side.'),
        step('A1', `${a / g} ${TIMES} ${b / g} = ${(a / g) * (b / g)} tiles`, 'Rows × columns.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const [h, l] = v.hl!;
    const [A, B] = v.nums;
    return [
      [
        step('M1', `${l} ${DIV} ${h} = ${l / h} = ${primeTimes(l / h)}`, `Both numbers are ${h} × something, and the two "somethings" have no common factor.`),
        step('M1', `${h} ${TIMES} ${A / h} = ${A} and ${h} ${TIMES} ${B / h} = ${B}`, `Split ${l / h} into two parts with no common factor. Using 1 would make one number ${h}, which is not allowed.`),
        step('A1', `$A$ = ${A}, $B$ = ${B}`, `Check: HCF(${A}, ${B}) = ${h} and LCM = ${l}.`),
      ],
    ];
  }
  const [l, u] = [lo(v), hi(v)];
  const why = (known: number, low: number, sym: string, prime: number) =>
    known === low ? `The other number has ${prime} to the power ${known}, the lower power, so ${sym} is the higher one.` : `The other number has ${prime} to the power ${known}, the higher power, so ${sym} is the lower one.`;
  return [
    [step('M1', `HCF has $2^{${l[0]}}$, LCM has $2^{${u[0]}}$, B has $2^{${v.eb[0]}}$`, 'The HCF takes the lower power of each prime, the LCM the higher.'), step('A1', `$x$ = ${v.ea[0]}`, why(v.eb[0], l[0], 'x', 2))],
    [step('M1', `HCF has $3^{${l[1]}}$, LCM has $3^{${u[1]}}$, A has $3^{${v.ea[1]}}$`, 'Do the same for the powers of 3.'), step('A1', `$y$ = ${v.eb[1]}`, why(v.ea[1], l[1], 'y', 3))],
  ];
}

function checkH(v: V, answers: PartAnswer[]): string[] {
  if (v.level === 'foundational') {
    let g = 1;
    for (let d = 1; d <= v.nums[1]; d++) if (v.nums[0] % d === 0 && v.nums[1] % d === 0) g = d;
    // Count tiles by area.
    return answers[0].text === `${(v.nums[0] * v.nums[1]) / (g * g)}` ? [] : ['tiles'];
  }
  if (v.level === 'core') {
    // Search every pair of numbers above the HCF.
    const [h, l] = v.hl!;
    const fits: string[] = [];
    for (let a = h + 1; a <= l; a++) for (let b = a; b <= l; b++) if (gcdInt(a, b) === h && lcmInt(a, b) === l) fits.push(`$A$ = ${a}, $B$ = ${b}`);
    return fits.length === 1 && answers[0].text === fits[0] ? [] : ['A and B'];
  }
  // Try each power and compare the actual HCF and LCM values.
  const val = (e: number[]) => e.reduce((s, k, i) => s * PRIMES[i] ** k, 1);
  const H = val(lo(v));
  const L = val(hi(v));
  const fits: [number, number][] = [];
  for (let x = 0; x <= 8; x++)
    for (let y = 0; y <= 8; y++) {
      const A = val([x, v.ea[1], v.ea[2]]);
      const B = val([v.eb[0], y, v.eb[2]]);
      if (gcdInt(A, B) === H && lcmInt(A, B) === L) fits.push([x, y]);
    }
  return fits.length === 1 && answers[0].text === `$x$ = ${fits[0][0]}` && answers[1].text === `$y$ = ${fits[0][1]}` ? [] : ['powers'];
}

/** 360 → "2 × 2 × 2 × 3 × 3 × 5" */
function primeTimes(n: number): string {
  const out: number[] = [];
  let m = n;
  for (let p = 2; m > 1; p++)
    while (m % p === 0) {
      out.push(p);
      m = m / p;
    }
  return out.join(` ${TIMES} `);
}
