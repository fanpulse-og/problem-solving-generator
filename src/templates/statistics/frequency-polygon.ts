import { defineTemplate, type GenCtx, type DiagramSpec, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { approx, dec, ensure, roundDp, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Frequency polygons from grouped data, written for this site.
 *
 * Foundation:
 * - Practice: draw the polygon from a table (points at the midpoints), and the modal class.
 * - Apply: read the polygon back (midpoints and frequencies) to estimate the mean.
 * - Extend: two polygons for groups of different sizes and a claim about a
 *   "greater proportion"; the counts alone point the wrong way some of the time.
 *
 * Higher:
 * - Practice: spot the mistake in someone's polygon, then estimate how many
 *   are above a value inside a class (values spread evenly through the class).
 * - Apply: one point is missing; the estimated mean is given; complete it.
 * - Extend: a claim about the difference between two estimated means.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  ctx: number;
  name: string;
  fA: number[];
  fB: number[]; // stretch: the second group
  X: number; // F stretch: a class boundary; H foundational: a class midpoint
  missing: number; // H core: the class whose point is missing
  wrong: 'upper' | 'lower' | 'closed' | 'point'; // H foundational: the mistake in the drawn polygon
  wrongAt: number; // H foundational 'point': the class plotted wrongly
  D: number; // H stretch: the difference claimed
}

const CONTEXTS = [
  { desc: 'the times, in minutes, that {n} {g} took to get to school', groups: ['boys', 'girls'], labels: ['Boys', 'Girls'], sym: 't', unit: 'minutes', axis: 'Time (minutes)', noun: 'time', start: 0, w: 10, more: 'took more than {x} minutes', rel: 'who', both: 'the times, in minutes, that some boys and some girls took to get to school', diff: 'took more than {d} minutes longer than' },
  { desc: 'the heights, in cm, of {n} {g}', groups: ['seedlings grown indoors', 'seedlings grown outdoors'], labels: ['Indoors', 'Outdoors'], sym: 'h', unit: 'cm', axis: 'Height (cm)', noun: 'height', start: 0, w: 4, more: 'were taller than {x} cm', rel: 'that', both: 'the heights, in cm, of some seedlings grown indoors and some seedlings grown outdoors', diff: 'were more than {d} cm taller than' },
  { desc: 'the masses, in grams, of {n} {g}', groups: ['eggs from farm A', 'eggs from farm B'], labels: ['Farm A', 'Farm B'], sym: 'm', unit: 'grams', axis: 'Mass (grams)', noun: 'mass', start: 40, w: 4, more: 'had a mass of more than {x} grams', rel: 'that', both: 'the masses, in grams, of some eggs from farm A and some eggs from farm B', diff: 'were more than {d} grams heavier than' },
  { desc: 'the times, in minutes, that {n} {g} spent in a shop', groups: ['Saturday customers', 'Sunday customers'], labels: ['Saturday', 'Sunday'], sym: 't', unit: 'minutes', axis: 'Time (minutes)', noun: 'time', start: 0, w: 20, more: 'spent more than {x} minutes in the shop', rel: 'who', both: 'the times, in minutes, that some Saturday customers and some Sunday customers spent in a shop', diff: 'spent more than {d} minutes longer in the shop than' },
  { desc: 'the distances, in km, that {n} {g} cycled in a week', groups: ['members of club P', 'members of club Q'], labels: ['Club P', 'Club Q'], sym: 'd', unit: 'km', axis: 'Distance (km)', noun: 'distance', start: 0, w: 20, more: 'cycled more than {x} km', rel: 'who', both: 'the distances, in km, that some members of club P and some members of club Q cycled in a week', diff: 'cycled more than {d} km further than' },
] as const;

const K = 5; // classes
const C = (v: V) => CONTEXTS[v.ctx];
const lo = (v: V, i: number) => C(v).start + i * C(v).w;
const hi = (v: V, i: number) => lo(v, i) + C(v).w;
const mid = (v: V, i: number) => lo(v, i) + C(v).w / 2;
const sum = (f: number[]) => f.reduce((a, b) => a + b, 0);
const sfx = (v: V, f: number[]) => f.reduce((s, x, i) => s + x * mid(v, i), 0);
const mean = (v: V, f: number[]) => Q.of(sfx(v, f), sum(f));
const show1 = (q: Q) => (q.terminatesWithin(1) ? dec(q) : roundDp(q, 1));
/** 30.12… ≈ 30.1 in working; exact values as they are. */
const worked = (q: Q) => (q.terminatesWithin(1) ? dec(q) : `${approx(q)} ≈ ${roundDp(q, 1)}`);
const label = (v: V, i: number) => `${lo(v, i)} < $${C(v).sym}$ ≤ ${hi(v, i)}`;
const desc = (v: V, n: number | null, g: number) => C(v).desc.replace('{n} ', n === null ? 'some ' : `${n} `).replace('{g}', C(v).groups[g]);
const addUp = (xs: number[]) => (xs.length > 1 ? `${xs.join(' + ')} = ${sum(xs)}` : `${sum(xs)}`);
const pctOf = (a: number, n: number) => Q.of(100 * a, n);
const showPct = (q: Q) => `${show1(q)}%`;

/** Rounding to 1 dp must be clear of the boundary, and not end in .0. */
function tidy1(q: Q) {
  if (q.terminatesWithin(1)) return;
  const r = q.mul(10).sub(Q.of(q.mul(10).floor()));
  ensure(Math.abs(r.toNumber() - 0.5) > 0.01, 'not a rounding boundary');
  ensure(!roundDp(q, 1).endsWith('.0'), 'avoid answers like 26.0');
}

/** Hump-shaped frequencies; with a total, scaled to add up to exactly that. */
function freqs(rng: Rng, total?: number): number[] {
  const peak = rng.int(1, 3);
  let f = Array.from({ length: K }, (_, i) => Math.max(1, rng.int(11, 16) - Math.abs(i - peak) * rng.int(2, 5)));
  if (total) {
    const s = sum(f);
    f = f.map((x) => Math.max(1, Math.round((x * total) / s)));
    f[peak] += total - sum(f);
    ensure(f.every((x) => x >= 1), 'every class has someone in it');
  }
  ensure(Math.max(...f) <= 22, 'fits on the grid');
  ensure(f.filter((x) => x === Math.max(...f)).length === 1, 'a single modal class');
  return f;
}

function grid(v: V, lines: { points: [number, number][]; closed?: boolean; label?: string; labelAt?: [number, number] }[], top: number): DiagramSpec {
  const c = C(v);
  return {
    type: 'grid',
    x: [c.start, c.start + K * c.w],
    y: [0, top],
    xStep: c.w / 2,
    yStep: 1,
    xLabelEvery: c.w,
    yLabelEvery: 2,
    xLabel: c.axis,
    yLabel: 'Frequency',
    paths: lines.map((l) => ({ ...l, dots: !l.label })),
  };
}
const yTop = (...fs: number[][]) => 2 * Math.ceil((Math.max(...fs.flat()) + 2) / 2);
const poly = (v: V, f: number[]): [number, number][] => f.map((x, i) => [mid(v, i), x]);
const freqTable = (v: V, f: number[]) => table({ header: [`${C(v).axis.replace(/ \(.*/, '')} ($${C(v).sym}$ ${C(v).unit})`, 'Frequency'], rows: f.map((x, i) => [label(v, i), String(x)]) });

/** The polygon someone drew wrongly (H Practice). */
function wrongPoly(v: V): { points: [number, number][]; closed?: boolean } {
  const f = v.fA;
  if (v.wrong === 'upper') return { points: f.map((x, i) => [hi(v, i), x]) };
  if (v.wrong === 'lower') return { points: f.map((x, i) => [lo(v, i), x]) };
  if (v.wrong === 'closed') return { points: poly(v, f), closed: true };
  return { points: f.map((x, i) => [mid(v, i), i === v.wrongAt ? x + 2 : x]) };
}
const WRONG = {
  upper: 'The points are plotted at the upper ends of the classes. They should be at the midpoints',
  lower: 'The points are plotted at the lower ends of the classes. They should be at the midpoints',
  closed: 'The last point is joined back to the first. A frequency polygon is not a closed shape',
  point: 'One point is plotted at the wrong frequency',
} as const;

/** H Practice: number above X (a midpoint), with values spread evenly in each class. */
const above = (v: V) => {
  const c = v.fA.findIndex((_, i) => mid(v, i) === v.X);
  return { c, half: v.fA[c] / 2, rest: sum(v.fA.slice(c + 1)) };
};
/** F Extend: number above a class boundary. */
const over = (v: V, f: number[]) => f.reduce((s, x, i) => (lo(v, i) >= v.X ? s + x : s), 0);

function renderQ(v: V): QuestionContent {
  const c = C(v);
  const nA = sum(v.fA);
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      return {
        stem: [text(`The table shows information about ${desc(v, nA, 0)}.`), freqTable(v, v.fA)],
        parts: [part('a', 2, text('On the grid, draw a frequency polygon for the information in the table.'), diagram(grid(v, [], yTop(v.fA)))), part('b', 1, text('Write down the modal class.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`The frequency polygon shows information about ${desc(v, null, 0)}.`), diagram(grid(v, [{ points: poly(v, v.fA) }], yTop(v.fA)))],
        parts: [single(4, text(`Work out an estimate for the mean ${c.noun}.`), ...(mean(v, v.fA).terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')]))],
      };
    }
    return {
      stem: [
        text(`The frequency polygons show information about ${c.both}.`),
        diagram(grid(v, polys(v), yTop(v.fA, v.fB) + 2)),
        text(`${v.name} says, “A greater proportion of the ${c.groups[1]} than the ${c.groups[0]} ${c.more.replace('{x}', String(v.X))}.”`),
      ],
      parts: [single(4, text(`Is ${v.name} correct?`), text('You must show how you get your answer.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [text(`The table shows information about ${desc(v, nA, 0)}.`), freqTable(v, v.fA), text(`${v.name} draws this frequency polygon for the information in the table.`), diagram(grid(v, [wrongPoly(v)], yTop(v.fA) + (v.wrong === 'point' ? 2 : 0)))],
      parts: [
        part('a', 1, text(`Write down one mistake ${v.name} has made.`)),
        part('b', 2, text(`Work out an estimate for the number of ${c.groups[0]} ${c.rel} ${c.more.replace('{x}', String(v.X))}.`)),
      ],
    };
  }
  if (v.level === 'core') {
    const pts = poly(v, v.fA).filter((_, i) => i !== v.missing);
    const segs = v.missing === 0 || v.missing === K - 1 ? [{ points: pts }] : [{ points: pts.slice(0, v.missing) }, { points: pts.slice(v.missing) }];
    return {
      stem: [
        text(`The frequency polygon shows information about ${desc(v, null, 0)}.`),
        text(`The point for the class ${label(v, v.missing)} is missing.`),
        text(`An estimate for the mean ${c.noun} is ${dec(mean(v, v.fA))} ${c.unit}.`),
      ],
      parts: [single(4, text('Complete the frequency polygon.'), diagram(grid(v, segs, yTop(v.fA))))],
    };
  }
  return {
    stem: [text(`The frequency polygons show information about ${c.both}.`), diagram(grid(v, polys(v), yTop(v.fA, v.fB) + 2))],
    parts: [single(5, text(`${v.name} says, “On average, the ${c.groups[1]} ${c.diff.replace('{d}', String(v.D))} the ${c.groups[0]}.”`), text(`Use estimates of the means to decide whether ${v.name} is correct.`))],
  };
}

/** Two polygons, each labelled just above its highest point. */
function polys(v: V) {
  const c = C(v);
  return [v.fA, v.fB].flatMap((f, g) => {
    const m = f.indexOf(Math.max(...f));
    return [{ points: poly(v, f) }, { points: [[mid(v, m), f[m] + 1.2]] as [number, number][], label: c.labels[g], labelAt: [mid(v, m), f[m] + 1.2] as [number, number] }];
  });
}

function generateOnce({ rng, level, tier, calc }: GenCtx): V {
  const ctx = rng.int(0, CONTEXTS.length - 1);
  const [name] = names(rng, 1);
  const nc = calc === 'non-calc';
  // Totals that divide easily, for the means and percentages worked out by hand.
  const total = () => (nc && (level !== 'foundational' || tier !== 'H') ? rng.pick([20, 25, 40, 50]) : undefined);
  const fA = freqs(rng, total());
  const v: V = { level, tier: tier === 'H' ? 'H' : 'F', ctx, name, fA, fB: [], X: 0, missing: 0, wrong: 'upper', wrongAt: 0, D: 0 };
  const friendlyN = (n: number) => [20, 25, 40, 50].includes(n);
  if (v.tier === 'F') {
    if (level === 'foundational') return v;
    if (level === 'core') {
      const m = mean(v, fA);
      if (nc) ensure(friendlyN(sum(fA)) && m.terminatesWithin(1), 'a mean that can be worked out by hand');
      tidy1(m);
      return v;
    }
    v.fB = freqs(rng, total());
    ensure(v.fA.indexOf(Math.max(...v.fA)) !== v.fB.indexOf(Math.max(...v.fB)), 'labels apart');
    v.X = lo(v, rng.int(2, 4));
    const [nA, nB] = [sum(v.fA), sum(v.fB)];
    const [pA, pB] = [pctOf(over(v, v.fA), nA), pctOf(over(v, v.fB), nB)];
    ensure(!pA.eq(pB) && over(v, v.fA) > 0 && over(v, v.fB) > 0, 'a definite answer');
    ensure(Math.abs(pA.toNumber() - pB.toNumber()) >= 2, 'not too close');
    if (nc) ensure(friendlyN(nA) && friendlyN(nB) && pA.terminatesWithin(1) && pB.terminatesWithin(1), 'percentages by hand');
    tidy1(pA);
    tidy1(pB);
    // Half the time the bigger count is in the group with the smaller proportion.
    if (rng.chance(0.5)) ensure(over(v, v.fA) > over(v, v.fB) === pA.lt(pB), 'a trap: counts and proportions disagree');
    return v;
  }
  if (level === 'foundational') {
    v.wrong = rng.pick(['upper', 'lower', 'closed', 'point'] as const);
    v.wrongAt = rng.int(1, 3);
    const c = rng.int(1, 3);
    ensure(fA[c] % 2 === 0, 'half a class is a whole number');
    v.X = mid(v, c);
    return v;
  }
  if (level === 'core') {
    v.missing = rng.int(0, K - 1);
    const m = mean(v, fA);
    ensure(m.terminatesWithin(1), 'the mean given is exact');
    ensure(!m.eq(mid(v, v.missing)), 'the mean fixes the missing frequency');
    if (nc) ensure(m.isInt() || m.mul(2).isInt(), 'whole or half mean by hand');
    return v;
  }
  v.fB = freqs(rng, total());
  ensure(v.fA.indexOf(Math.max(...v.fA)) !== v.fB.indexOf(Math.max(...v.fB)), 'labels apart');
  const [mA, mB] = [mean(v, v.fA), mean(v, v.fB)];
  if (nc) ensure(friendlyN(sum(v.fA)) && friendlyN(sum(v.fB)) && mA.terminatesWithin(1) && mB.terminatesWithin(1), 'means by hand');
  tidy1(mA);
  tidy1(mB);
  const diff = Q.of(roundDp(mB, 1)).sub(Q.of(roundDp(mA, 1)));
  ensure(diff.gt(1), 'group B higher on average');
  const d = diff.toNumber();
  const D = Math.max(1, Math.round(d) + rng.pick([-2, -1, 1, 2]));
  ensure(Math.abs(D - d) >= 0.5, 'a clear decision');
  v.D = D;
  return v;
}

/** Try again on the same random stream until the numbers work, so one call almost always succeeds (and stays deterministic). */
function retry<T>(make: () => T): T {
  for (let i = 0; i < 400; i++) {
    try {
      return make();
    } catch (e) {
      if (!(e instanceof Reject)) throw e;
    }
  }
  return make();
}

export default defineTemplate<V>({
  id: 'stats-frequency-polygon',
  title: 'Frequency polygons',
  strand: 'Statistics',
  subtopic: 'Grouped data',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    return v.fA.every((f) => f > 0) && v.fB.every((f) => f > 0) ? [] : ['frequencies must be positive'];
  },

  render: renderQ,

  answer(v) {
    const c = C(v);
    if (v.tier !== 'H') {
      if (v.level === 'foundational') return [{ text: `Points plotted at ${v.fA.map((f, i) => `(${mid(v, i)}, ${f})`).join(', ')}, joined with straight lines` }, { text: label(v, v.fA.indexOf(Math.max(...v.fA))) }];
      if (v.level === 'core') return [{ text: `${show1(mean(v, v.fA))} ${c.unit}` }];
      const [nA, nB] = [sum(v.fA), sum(v.fB)];
      const [pA, pB] = [pctOf(over(v, v.fA), nA), pctOf(over(v, v.fB), nB)];
      return [{ text: `${pB.gt(pA) ? 'Yes' : 'No'}: ${over(v, v.fA)} out of ${nA} ${c.groups[0]} (${showPct(pA)}) and ${over(v, v.fB)} out of ${nB} ${c.groups[1]} (${showPct(pB)})` }];
    }
    if (v.level === 'foundational') {
      const a = above(v);
      return [{ text: WRONG[v.wrong] }, { text: `${a.half + a.rest}` }];
    }
    if (v.level === 'core') return [{ text: `$(${mid(v, v.missing)}, ${v.fA[v.missing]})$` }];
    const [mA, mB] = [mean(v, v.fA), mean(v, v.fB)];
    const diff = Q.of(roundDp(mB, 1)).sub(Q.of(roundDp(mA, 1)));
    return [{ text: `${diff.gt(v.D) ? 'Yes' : 'No'}: the estimated means are ${show1(mA)} and ${show1(mB)} ${c.unit}, a difference of ${dec(diff)} ${c.unit}` }];
  },

  markScheme(v) {
    const c = C(v);
    const meanSteps = (f: number[], who = '') => {
      const m = mean(v, f);
      return [
        step('M1', `${who}Midpoints ${f.map((_, i) => mid(v, i)).join(', ')} with frequencies ${f.join(', ')}`, 'Read each point: across for the midpoint of the class, up for the frequency.'),
        step('M1', `${f.map((x, i) => `${x} ${TIMES} ${mid(v, i)}`).join(' + ')} = ${sfx(v, f)}`, 'Multiply each midpoint by its frequency and add.'),
        step('M1', `${sfx(v, f)} ${DIV} ${sum(f)}`, `Divide by the total frequency, ${f.join(' + ')} = ${sum(f)}.`),
        step('A1', `${show1(m)} ${c.unit}`, 'It is an estimate: we only know which class each value is in.'),
      ];
    };
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        const m = v.fA.indexOf(Math.max(...v.fA));
        return [
          [step('B1', `Points at ${v.fA.map((f, i) => `(${mid(v, i)}, ${f})`).join(', ')}`, 'Plot each frequency above the MIDPOINT of its class, not at the ends.'), step('B1', 'Points joined in order with straight lines', 'Use a ruler. Do not join the last point back to the first.')],
          [step('B1', label(v, m), 'The class with the highest frequency.')],
        ];
      }
      if (v.level === 'core') return [meanSteps(v.fA)];
      const [nA, nB] = [sum(v.fA), sum(v.fB)];
      const [oA, oB] = [over(v, v.fA), over(v, v.fB)];
      const [pA, pB] = [pctOf(oA, nA), pctOf(oB, nB)];
      const k = v.fA.findIndex((_, i) => lo(v, i) === v.X);
      return [
        [
          step('P1', `${c.labels[0]}: ${v.fA.join(' + ')} = ${nA}; ${c.labels[1]}: ${v.fB.join(' + ')} = ${nB}`, 'Read every frequency to find how many are in each group.'),
          step('P1', `More than ${v.X}: ${c.labels[0]} ${addUp(v.fA.slice(k))}; ${c.labels[1]} ${addUp(v.fB.slice(k))}`, `${v.X} is a class boundary: add the classes above it.`),
          step('P1', `${oA} ${DIV} ${nA} ${TIMES} 100 = ${showPct(pA)}; ${oB} ${DIV} ${nB} ${TIMES} 100 = ${showPct(pB)}`, 'The groups are different sizes, so compare proportions (percentages or fractions), not counts.'),
          step('C1', `${pB.gt(pA) ? 'Yes' : 'No'}, because ${showPct(pB)} is ${pB.gt(pA) ? 'more' : 'less'} than ${showPct(pA)}`, 'Conclude, using your figures.'),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const a = above(v);
      return [
        [step('B1', WRONG[v.wrong], 'Points go at the midpoints of the classes, at the right frequencies, joined in order with straight lines.')],
        [
          step('M1', `${v.X} is halfway through ${label(v, a.c)}, so about ${v.fA[a.c]} ${DIV} 2 = ${a.half}`, 'Assume the values are spread evenly through the class.'),
          step('A1', `${a.half}${a.rest ? ` + ${v.fA.slice(a.c + 1).join(' + ')}` : ''} = ${a.half + a.rest}`, 'Add the classes above it. It is an estimate.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const k = v.missing;
      const m = mean(v, v.fA);
      const S = sfx(v, v.fA) - v.fA[k] * mid(v, k);
      const N = sum(v.fA) - v.fA[k];
      const mk = mid(v, k);
      const lhs = Q.of(mk).sub(m);
      return [
        [
          step('P1', `Σfx = ${S} + ${mk}$f$ and Σf = ${N} + $f$`, `Read the other points; the missing class has midpoint ${mk} and frequency $f$.`),
          step('P1', `(${S} + ${mk}$f$) ${DIV} (${N} + $f$) = ${dec(m)}`, 'Set the estimate of the mean equal to the value given.'),
          step('M1', `${S} + ${mk}$f$ = ${dec(m.mul(N))} + ${dec(m)}$f$, so ${dec(lhs.gt(0) ? lhs : lhs.neg())}$f$ = ${dec(lhs.gt(0) ? m.mul(N).sub(S) : Q.of(S).sub(m.mul(N)))}`, 'Multiply out and collect the $f$ terms.'),
          step('A1', `$f$ = ${v.fA[k]}, so plot $(${mk}, ${v.fA[k]})$ and join it to the points next to it`, 'Plot it above the midpoint of the class.'),
        ],
      ];
    }
    const [mA, mB] = [mean(v, v.fA), mean(v, v.fB)];
    const diff = Q.of(roundDp(mB, 1)).sub(Q.of(roundDp(mA, 1)));
    return [
      [
        step('M1', `${c.labels[0]}: ${v.fA.map((x, i) => `${x} ${TIMES} ${mid(v, i)}`).join(' + ')} = ${sfx(v, v.fA)}`, 'Read each point: midpoint across, frequency up. Multiply and add.'),
        step('M1', `${c.labels[1]}: ${v.fB.map((x, i) => `${x} ${TIMES} ${mid(v, i)}`).join(' + ')} = ${sfx(v, v.fB)}`, 'The same for the other polygon.'),
        step('A1', `${sfx(v, v.fA)} ${DIV} ${sum(v.fA)} = ${worked(mA)} and ${sfx(v, v.fB)} ${DIV} ${sum(v.fB)} = ${worked(mB)}`, 'Divide each by its own total frequency.'),
        step('P1', `${show1(mB)} ${MINUS} ${show1(mA)} = ${dec(diff)}`, 'Find the difference between the estimates.'),
        step('C1', `${diff.gt(v.D) ? 'Yes' : 'No'}, because ${dec(diff)} is ${diff.gt(v.D) ? 'more' : 'less'} than ${v.D}`, 'Conclude, using your figures.'),
      ],
    ];
  },

  mistakes(v) {
    const c = C(v);
    if (v.tier !== 'H' && v.level === 'core') {
      const m = mean(v, v.fA);
      const half = Q.of(c.w, 2);
      const out = [
        { value: `${show1(Q.of(sfx(v, v.fA), K))} ${c.unit}`, say: `Divide by the total frequency (add up all the frequencies), not by the number of classes.` },
        { value: `${show1(m.add(half))} ${c.unit}`, say: 'Use the midpoint of each class (where the points are plotted), not the top of the class.' },
        { value: `${show1(m.sub(half))} ${c.unit}`, say: 'Use the midpoint of each class (where the points are plotted), not the bottom of the class.' },
        { value: `${show1(Q.of(v.fA.reduce((s, _, i) => s + mid(v, i), 0), K))} ${c.unit}`, say: 'That is the mean of the midpoints. Each midpoint has to count as many times as its frequency: multiply by the frequencies first.' },
      ];
      return out;
    }
    if (v.tier === 'H' && v.level === 'foundational') {
      const a = above(v);
      return [
        { part: 1, value: v.fA[a.c] + a.rest, say: `${v.X} is in the middle of its class, so only about half of that class is above it.` },
        { part: 1, value: a.rest, say: `Some of the class ${label(v, a.c).replace(/\$/g, '')} are above ${v.X} too: about half of them, if the values are spread evenly.` },
      ];
    }
    if (v.tier === 'H' && v.level === 'core') {
      const k = v.missing;
      return [{ value: [hi(v, k), v.fA[k]], say: 'The right frequency, but plot it above the midpoint of the class, like the other points.' }];
    }
    return [];
  },

  check(v, answers) {
    const p: string[] = [];
    // Rebuild the raw data: each class's values at its midpoint.
    const data = (f: number[]) => f.flatMap((x, i) => Array<number>(x).fill(lo(v, i) + C(v).w / 2));
    const avg = (xs: number[]) => xs.reduce((s, x) => s.add(x), Q.of(0)).div(xs.length);
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        const modal = v.fA.findIndex((f) => v.fA.every((g) => g <= f));
        if (!answers[1].text.startsWith(`${C(v).start + modal * C(v).w} <`)) p.push('modal class');
        if (!answers[0].text.includes(`(${C(v).start + C(v).w / 2}, ${v.fA[0]})`)) p.push('first point');
      } else if (v.level === 'core') {
        if (!answers[0].text.startsWith(show1(avg(data(v.fA))) + ' ')) p.push('mean');
      } else {
        // Count individual values above X and compare the fractions by cross-multiplying.
        const a = data(v.fA).filter((x) => x > v.X).length;
        const b = data(v.fB).filter((x) => x > v.X).length;
        const yes = b * v.fA.reduce((s, x) => s + x, 0) > a * v.fB.reduce((s, x) => s + x, 0);
        if (!answers[0].text.startsWith(yes ? 'Yes' : 'No')) p.push('decision');
      }
      return p;
    }
    if (v.level === 'foundational') {
      // Spread each class's values evenly (at the middle of n equal slices) and count those above X.
      let n = 0;
      v.fA.forEach((f, i) => {
        for (let j = 0; j < f; j++) if (lo(v, i) + ((j + 0.5) * C(v).w) / f > v.X) n++;
      });
      if (answers[1].text !== String(n)) p.push('estimate above X');
    } else if (v.level === 'core') {
      // Try every frequency for the missing point.
      const fits: number[] = [];
      const target = mean(v, v.fA);
      for (let f = 1; f <= 100; f++) {
        const g = v.fA.map((x, i) => (i === v.missing ? f : x));
        if (avg(data(g)).eq(target)) fits.push(f);
      }
      if (fits.length !== 1 || answers[0].text !== `$(${lo(v, v.missing) + C(v).w / 2}, ${fits[0]})$`) p.push('missing point');
    } else {
      const d = Q.of(roundDp(avg(data(v.fB)), 1)).sub(Q.of(roundDp(avg(data(v.fA)), 1)));
      if (!answers[0].text.startsWith(d.gt(v.D) ? 'Yes' : 'No')) p.push('decision');
    }
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${v.ctx}|${v.fA}|${v.fB}|${v.X}|${v.missing}|${v.wrong}|${v.wrongAt}|${v.D}`,
});
