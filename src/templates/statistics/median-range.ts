import { defineTemplate, type Tier } from '../../engine/types';
import { Rng } from '../../engine/rng';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, reject, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names, possessive } from '../../contexts/names';
import { MEASURE_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 22 2F Q22 (four friends: two heights known, median 160 cm,
 * range 21 cm; find the other two) and Set 24 1F Q26 (x 5 y z 10 12 with a
 * given range, median and mode). Uniqueness of the answer is checked by brute
 * force in check().
 *
 * Higher asks something different: (Practice) three numbers from their mean,
 * median and range; (Apply) five numbers in order written as expressions in x,
 * with the median given, to find the range; (Extend) five numbers with no list
 * at all, from their mode, median, mean and range.
 */
type Ctx = (typeof MEASURE_CONTEXTS)[number];
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: Ctx;
  people: string[];
  values: number[]; // per person (foundational/core), or the sorted list (stretch)
  unknown: number[]; // indices of unknown values
  tier?: Tier; // H only (Foundation and KS3 vars are unchanged)
  ex?: [number, number][]; // H core: the numbers are m x + c, in order
  x?: number;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length / 2;
  return s.length % 2 ? Q.of(s[Math.floor(m)]) : Q.of(s[m - 1] + s[m], 2);
};
const range = (xs: number[]) => Math.max(...xs) - Math.min(...xs);
function mode(xs: number[]): number | null {
  const c = new Map<number, number>();
  xs.forEach((x) => c.set(x, (c.get(x) ?? 0) + 1));
  const best = Math.max(...c.values());
  const modes = [...c].filter(([, n]) => n === best).map(([x]) => x);
  return best > 1 && modes.length === 1 ? modes[0] : null;
}

/** All (C, D) with C > D giving this median and range, with the known values fixed. */
function solutions4(known: number[], med: Q, R: number, lo: number, hi: number): [number, number][] {
  const out: [number, number][] = [];
  for (let d = lo; d <= hi; d++) for (let c = d + 1; c <= hi; c++) {
    const xs = [...known, c, d];
    if (median(xs).eq(med) && range(xs) === R) out.push([c, d]);
  }
  return out;
}

/** All fillings of the unknown positions keeping the list in order, matching range, median and mode. */
function solutions6(list: number[], unknown: number[], R: number, med: Q, md: number, lo: number, hi: number): number[][] {
  const out: number[][] = [];
  const rec = (k: number, cur: number[]) => {
    if (k === unknown.length) {
      const xs = list.map((x, i) => (unknown.includes(i) ? cur[unknown.indexOf(i)] : x));
      for (let i = 1; i < xs.length; i++) if (xs[i] < xs[i - 1]) return;
      if (range(xs) === R && median(xs).eq(med) && mode(xs) === md) out.push([...cur]);
      return;
    }
    for (let x = lo; x <= hi; x++) rec(k + 1, [...cur, x]);
  };
  rec(0, []);
  return out;
}

export default defineTemplate<V>({
  id: 'stats-median-range',
  title: 'Find the values from the median and range',
  strand: 'Statistics',
  subtopic: 'Averages & range',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'averages',
  calculator: 'either',

  generate({ rng, level, tier }) {
    if (tier === 'H') return higher(rng, level);
    return sameAsBuild(rng, (r) => original({ rng: r, level }));
  },

  validate(v) {
    if (v.tier === 'H') return v.values.every((x, i) => i === 0 || x >= v.values[i - 1]) ? [] : ['not in order'];
    const p: string[] = [];
    if (v.values.some((x) => x < 0)) p.push('negative value');
    if (v.level === 'core' && v.values[2] <= v.values[3]) p.push('C must be greater than D');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    const { ctx } = v;
    if (v.level === 'stretch') {
      const letters = ['$x$', '$y$', '$z$'];
      const shown = v.values.map((x, i) => (v.unknown.includes(i) ? letters[v.unknown.indexOf(i)] : int(x)));
      return {
        stem: [
          text('Here is a list of six numbers written in order of size.'),
          text(shown.join('\u2003\u2003')),
          ...lines('The numbers have', `a range of ${range(v.values)}`, `a median of ${dec(median(v.values))}`, `a mode of ${mode(v.values)}`),
        ],
        parts: [single(3, text('Find the value of $x$, the value of $y$ and the value of $z$'))],
      };
    }
    const unit = ctx.unit;
    if (v.level === 'foundational') {
      const [a, b, c] = v.people;
      return {
        stem: lines(
          `${a}, ${b} and ${c} are three ${ctx.people}.`,
          `${possessive(a)} ${ctx.measure} is ${v.values[0]} ${unit}.`,
          `${possessive(b)} ${ctx.measure} is ${v.values[1]} ${unit}.`,
          `${c} has the greatest ${ctx.measure}.`,
          `The range of the three ${ctx.plural} is ${range(v.values)} ${unit}.`,
        ),
        parts: [part('a', 2, text(`Work out ${possessive(c)} ${ctx.measure}.`)), part('b', 2, text(`Work out the mean ${ctx.measure} of the three ${ctx.people}.`))],
      };
    }
    const [a, b, c, d] = v.people;
    return {
      stem: lines(
        `${a}, ${b}, ${c} and ${d} are four ${ctx.people}.`,
        `Here is some information about the ${ctx.plural} of these ${ctx.people}.`,
        `${possessive(a)} ${ctx.measure} is ${v.values[0]} ${unit}.`,
        `${possessive(b)} ${ctx.measure} is ${v.values[1]} ${unit}.`,
        `${possessive(c)} ${ctx.measure} is greater than ${possessive(d)} ${ctx.measure}.`,
        `The median ${ctx.measure} of these four ${ctx.people} is ${dec(median(v.values))} ${unit}.`,
        `The range of the ${ctx.plural} of these four ${ctx.people} is ${range(v.values)} ${unit}.`,
      ),
      parts: [single(3, text(`Work out ${possessive(c)} ${ctx.measure} and ${possessive(d)} ${ctx.measure}.`))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v);
    const u = v.ctx.unit;
    if (v.level === 'stretch') {
      const [x, y, z] = v.unknown.map((i) => v.values[i]);
      return [{ text: `$x$ = ${x}, $y$ = ${y}, $z$ = ${z}` }];
    }
    if (v.level === 'foundational') return [{ text: `${v.values[2]} ${u}` }, { text: `${dec(Q.of(v.values[0] + v.values[1] + v.values[2], 3))} ${u}` }];
    return [{ text: `${v.people[2]}: ${v.values[2]} ${u}, ${v.people[3]}: ${v.values[3]} ${u}` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    const R = range(v.values);
    if (v.level === 'stretch') {
      const md = mode(v.values)!;
      const med = median(v.values);
      const steps = v.unknown.map((i) => {
        const letter = ['$x$', '$y$', '$z$'][v.unknown.indexOf(i)];
        const val = v.values[i];
        let why: string;
        if (i === 0) why = `Range ${R}: smallest = largest ${MINUS} ${R} = ${val}`;
        else if (i === 5) why = `Range ${R}: largest = smallest + ${R} = ${val}`;
        else if (i === 2 || i === 3) why = `Median ${dec(med)} is halfway between the 3rd and 4th numbers, so ${letter} = ${val}`;
        else why = `Mode ${md}: ${letter} = ${val}`;
        if (val === md && (i === 2 || i === 3) && v.values[i === 2 ? 3 : 2] !== md) why = `${why} (it is also the mode)`;
        return step('B1', `${letter} = ${val}`, why);
      });
      return [steps];
    }
    const u = v.ctx.unit;
    if (v.level === 'foundational') {
      const sum = v.values[0] + v.values[1] + v.values[2];
      return [
        [step('M1', `${Math.min(v.values[0], v.values[1])} + ${R}`, 'Range = greatest − smallest, so greatest = smallest + range.'), step('A1', `${v.values[2]} ${u}`, '')].map((s) => (s.note ? s : { ...s, note: 'Make sure it really is the greatest.' })),
        [step('M1', `(${v.values.join(' + ')}) ${DIV} 3`, 'Add them up and divide by how many there are.'), step('A1', `= ${dec(Q.of(sum, 3))} ${u}`, '')].map((s) => (s.note ? s : { ...s, note: 'Remember the units.' })),
      ];
    }
    const [k1, k2, c, d] = v.values;
    const sorted = [...v.values].sort((a, b) => a - b);
    const med = median(v.values);
    // Uniqueness (checked in generate) means exactly one unknown is an extreme.
    const dIsMin = d < Math.min(k1, k2);
    const midKnown = dIsMin ? Math.min(k1, k2) : Math.max(k1, k2);
    const [C, D] = [v.people[2], v.people[3]];
    return [
      [
        step('P1', dIsMin ? `Range ${R}: smallest = ${Math.max(k1, k2)} ${MINUS} ${R} = ${d}, so ${D} = ${d}` : `Range ${R}: largest = ${Math.min(k1, k2)} + ${R} = ${c}, so ${C} = ${c}`, 'Use the range to find the unknown at one end of the list.'),
        step('P1', `Median ${dec(med)}: the middle two add up to ${dec(med.mul(2))}, so ${dIsMin ? C : D} = ${dec(med.mul(2))} ${MINUS} ${midKnown} = ${dIsMin ? c : d}`, 'With four values, the median is halfway between the 2nd and 3rd in order.'),
        step('A1', `${C} ${c} ${u}, ${D} ${d} ${u}`, `Check in order: ${sorted.join(', ')}. ${C} must be greater than ${D}.`),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      const sols = solutions6(v.values, v.unknown, range(v.values), median(v.values), mode(v.values)!, 0, 40);
      if (sols.length !== 1) p.push(`${sols.length} solutions`);
      else if (answers[0].text !== `$x$ = ${sols[0][0]}, $y$ = ${sols[0][1]}, $z$ = ${sols[0][2]}`) p.push('answer');
      return p;
    }
    if (v.level === 'foundational') {
      const c = Math.min(v.values[0], v.values[1]) + range(v.values);
      if (c !== v.values[2] || c <= Math.max(v.values[0], v.values[1])) p.push('greatest');
      return p;
    }
    const sols = solutions4([v.values[0], v.values[1]], median(v.values), range(v.values), v.ctx.lo - 60, v.ctx.hi + 60);
    if (sols.length !== 1) p.push(`${sols.length} solutions`);
    else if (answers[0].text !== `${v.people[2]}: ${sols[0][0]} ${v.ctx.unit}, ${v.people[3]}: ${sols[0][1]} ${v.ctx.unit}`) p.push('answer');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : ''}|${v.values.join(',')}|${v.unknown.join(',')}|${v.ex ?? ''}`,
});

/** The original (Foundation and KS3) generator, unchanged. */
function original({ rng, level }: { rng: Rng; level: V['level'] }): V {
  const ctx = rng.pick(MEASURE_CONTEXTS);
  if (level === 'stretch') {
    // Six numbers in order, one value repeated (the mode).
    const base = rng.sample(Array.from({ length: 20 }, (_, i) => i + 1), 5).sort((a, b) => a - b);
    const dupIdx = rng.int(0, 4);
    const list = [...base.slice(0, dupIdx + 1), base[dupIdx], ...base.slice(dupIdx + 1)];
    const unknown = rng.pick([[0, 2, 3], [0, 3, 4], [1, 2, 5], [0, 2, 5], [2, 3, 5]]);
    ensure(mode(list) !== null, 'needs a single mode');
    const sols = solutions6(list, unknown, range(list), median(list), mode(list)!, 0, 30);
    ensure(sols.length === 1, 'answer must be unique');
    return { level, ctx, people: [], values: list, unknown };
  }
  const n = level === 'foundational' ? 3 : 4;
  const people = names(rng, n);
  const values = rng.sample(Array.from({ length: ctx.hi - ctx.lo + 1 }, (_, i) => ctx.lo + i), n);
  if (level === 'foundational') {
    // The unknown is the largest; the mean must be whole.
    values.sort((a, b) => a - b);
    ensure((values[0] + values[1] + values[2]) % 3 === 0, 'whole-number mean');
    return { level, ctx, people, values: [values[0], values[1], values[2]], unknown: [2] };
  }
  // Core: people 0, 1 known; 2 > 3 unknown.
  const [k1, k2, c, d] = values;
  const v = { level, ctx, people, values: [k1, k2, Math.max(c, d), Math.min(c, d)], unknown: [2, 3] };
  ensure(median(v.values).isInt(), 'whole-number median');
  const sols = solutions4([k1, k2], median(v.values), range(v.values), ctx.lo - 40, ctx.hi + 40);
  ensure(sols.length === 1, 'answer must be unique');
  return v;
}

/**
 * Retry a rejected draw on the next attempt's seed, exactly as buildQuestion does, so
 * existing codes keep their question while a single call almost always succeeds.
 */
function sameAsBuild<T>(rng: Rng, make: (r: Rng) => T): T {
  const m = /^(.*)#(\d+)$/.exec(rng.seed);
  const base = m ? m[1] : rng.seed;
  let k = m ? Number(m[2]) : 0;
  for (let r = rng; ; r = new Rng(`${base}#${++k}`)) {
    try {
      return make(r);
    } catch (e) {
      if (!(e instanceof Reject) || k >= 499) throw e;
    }
  }
}

// ---------- Higher versions (Foundation and KS3 are above, unchanged) ----------

const sumOf = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const meanOf = (xs: number[]) => Q.of(sumOf(xs), xs.length);
const exTex = ([m, c]: [number, number]) => `${m === 1 ? '' : m}x${c > 0 ? ` + ${c}` : c < 0 ? ` - ${-c}` : ''}`;

function higher(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(MEASURE_CONTEXTS);
  const base: V = { level, ctx, people: [], values: [], unknown: [], tier: 'H' };
  for (let t = 0; t < 300; t++) {
    if (level === 'foundational') {
      const a = rng.int(ctx.lo, ctx.hi - 6);
      const md = rng.int(a + 1, ctx.hi - 3);
      const c = rng.int(md + 1, ctx.hi + 5);
      const vals = [a, md, c];
      if (sumOf(vals) % 3 !== 0 || md - a === c - md) continue;
      return { ...base, values: vals };
    }
    if (level === 'core') {
      // x − p, x + r, 2x − s, 2x + u, 3x − w: in order for this x, all different.
      const x = rng.int(6, 15);
      const ex: [number, number][] = [
        [1, -rng.int(1, 6)],
        [1, rng.int(1, 6)],
        [2, -rng.int(1, 8)],
        [2, rng.int(1, 8)],
        [3, -rng.int(1, 9)],
      ];
      const vals = ex.map(([m, c]) => m * x + c);
      if (vals.some((y, i) => i > 0 && y <= vals[i - 1]) || vals[0] < 1) continue;
      return { ...base, values: vals, ex, x };
    }
    // Stretch: a = b = mode < c = median < d < e; the mode is less than the median.
    const m = rng.int(2, 20);
    const md = m + rng.int(2, 8);
    const d = md + rng.int(1, 8);
    const e = d + rng.int(1, 9);
    const vals = [m, m, md, d, e];
    return { ...base, values: vals };
  }
  reject('no Higher median and range question');
}

const range3 = (xs: number[]) => xs[xs.length - 1] - xs[0];

function renderH(v: V) {
  const { ctx } = v;
  const u = ctx.unit;
  if (v.level === 'foundational') {
    return {
      stem: lines(`Three ${ctx.people} each give their ${ctx.measure}.`, `The mean of their ${ctx.plural} is ${dec(meanOf(v.values))} ${u}.`, `The median of their ${ctx.plural} is ${v.values[1]} ${u}.`, `The range of their ${ctx.plural} is ${range3(v.values)} ${u}.`),
      parts: [single(3, text(`Work out the ${ctx.plural} of the three ${ctx.people}.`))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [text('Here are five numbers written in order of size.'), text(v.ex!.map((e) => `$${exTex(e)}$`).join('  ')), text(`The median of the five numbers is ${v.values[2]}`)],
      parts: [single(4, text('Work out the range of the five numbers.'))],
    };
  }
  return {
    stem: [text('There are five whole numbers.'), ...lines(`The mode is ${v.values[0]}`, `The median is ${v.values[2]}`, `The mean is ${dec(meanOf(v.values))}`, `The range is ${range3(v.values)}`)],
    parts: [single(4, text('Work out the five numbers.'))],
  };
}

function answerH(v: V) {
  const u = v.ctx.unit;
  if (v.level === 'foundational') return [{ text: v.values.map((x) => `${x} ${u}`).join(', ') }];
  if (v.level === 'core') return [{ text: `${range3(v.values)}` }];
  return [{ text: v.values.join(', ') }];
}

function schemeH(v: V) {
  const u = v.ctx.unit;
  const [a, b, c] = v.values;
  if (v.level === 'foundational') {
    const T = sumOf(v.values);
    return [
      [
        step('P1', `Total = 3 ${TIMES} ${dec(meanOf(v.values))} = ${T}; the middle one is the median, ${b}`, 'Mean × 3 gives the total. With three numbers in order, the median is the middle one.'),
        step('P1', `Smallest + largest = ${T} ${MINUS} ${b} = ${a + c}, and largest ${MINUS} smallest = ${c - a}`, 'Two facts about the smallest and largest: their sum and their difference (the range).'),
        step('A1', `${a} ${u}, ${b} ${u}, ${c} ${u}`, `Largest = (${a + c} + ${c - a}) ÷ 2 = ${c}. Check the mean, median and range.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const [m3, c3] = v.ex![2];
    const x = v.x!;
    return [
      [
        step('P1', `The median is the 3rd number: $${exTex(v.ex![2])} = ${v.values[2]}$`, 'Five numbers in order: the median is the middle (3rd) one.'),
        step('P1', `$${m3}x = ${v.values[2] - c3}$, so $x$ = ${x}`, 'Solve the equation.'),
        step('P1', `Smallest = ${x} ${MINUS} ${-v.ex![0][1]} = ${v.values[0]}, largest = 3 ${TIMES} ${x} ${MINUS} ${-v.ex![4][1]} = ${v.values[4]}`, 'Substitute x into the first and last expressions.'),
        step('A1', `${v.values[4]} ${MINUS} ${v.values[0]} = ${range3(v.values)}`, `Check the five numbers are in order: ${v.values.join(', ')}.`),
      ],
    ];
  }
  const [, , , d, e] = v.values;
  const T = sumOf(v.values);
  return [
    [
      step('B1', `${a}, ${a}, ${c}, __, __`, `The mode ${a} is less than the median ${c}, so it must be the two smallest numbers; the median is the 3rd number.`),
      step('B1', `Largest = ${a} + ${range3(v.values)} = ${e}`, 'Range = largest − smallest.'),
      step('M1', `Total = 5 ${TIMES} ${dec(meanOf(v.values))} = ${T}`, 'Mean × 5 = the total of the five numbers.'),
      step('A1', `4th number = ${T} ${MINUS} ${a} ${MINUS} ${a} ${MINUS} ${c} ${MINUS} ${e} = ${d}: ${v.values.join(', ')}`, `Check it sits between ${c} and ${e}, so the mode is still ${a}.`),
    ],
  ];
}

function modeH(xs: number[]): number | null {
  const counts = xs.map((x) => xs.filter((y) => y === x).length);
  const best = Math.max(...counts);
  const ms = [...new Set(xs.filter((_, i) => counts[i] === best))];
  return best > 1 && ms.length === 1 ? ms[0] : null;
}

function checkH(v: V, answers: { text: string }[]): string[] {
  const got = (answers[0].text.match(/\d+/g) ?? []).map(Number);
  if (v.level === 'foundational') {
    // Search all triples with this median.
    const md = v.values[1];
    const fits: number[][] = [];
    for (let a = 0; a <= md; a++)
      for (let c = md; c <= md + 200; c++) if (meanOf([a, md, c]).eq(meanOf(v.values)) && c - a === range3(v.values)) fits.push([a, md, c]);
    return fits.length === 1 && got.join() === fits[0].join() ? [] : ['three numbers'];
  }
  if (v.level === 'core') {
    // Try every x that keeps the list in order and gives the median.
    const fits: number[] = [];
    for (let x = -50; x <= 100; x++) {
      const ys = v.ex!.map(([m, c]) => m * x + c);
      if (ys.every((y, i) => i === 0 || y >= ys[i - 1]) && ys[2] === v.values[2]) fits.push(ys[4] - ys[0]);
    }
    return fits.length === 1 && got[0] === fits[0] ? [] : ['range'];
  }
  // Search every ordered list with this range and median, and test the mode and mean.
  const [md, R] = [v.values[2], range3(v.values)];
  const fits: string[] = [];
  for (let a = 0; a <= md; a++)
    for (let b = a; b <= md; b++)
      for (let d = md; d <= a + R; d++) {
        const xs = [a, b, md, d, a + R];
        if (modeH(xs) === v.values[0] && meanOf(xs).eq(meanOf(v.values))) fits.push(xs.join(', '));
      }
  return fits.length === 1 && answers[0].text === fits[0] ? [] : [`${fits.length} lists fit`];
}
