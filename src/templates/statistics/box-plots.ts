import { defineTemplate, type GenCtx, type DiagramSpec, type QuestionContent } from '../../engine/types';
import { diagram, part, sentence, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { ensure, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Box plots, written for this site.
 *
 * - Practice: one box plot on a grid; the median, the interquartile range, then
 *   an estimate of how many are above (or below) a quartile, from the quarters.
 * - Apply: a second group's box plot is drawn; the first group is described in
 *   words (some values given as the range or the IQR). Draw its box plot, then
 *   compare the two distributions in context.
 * - Extend: two box plots for groups of different sizes and a claim that "more"
 *   of one group are above a value that is a quartile or median of both. The
 *   quarters must be turned into numbers of people before comparing.
 *
 * The box plots are drawn on the `grid` diagram with no y-axis, every value on a
 * grid line, so the readings are exact.
 */
type Five = [number, number, number, number, number]; // least, LQ, median, UQ, greatest

interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: number;
  name: string;
  A: Five;
  B: Five; // core, stretch: the second group
  nA: number; // foundational, stretch: how many in group A
  nB: number; // stretch
  /** foundational, stretch: the value asked about (a quartile or the median) and which way. */
  X: number;
  dir: 'more' | 'less';
  /** core: give the greatest value as the range, and the UQ as the IQR. */
  useRange: boolean;
  useIqr: boolean;
}

const CONTEXTS = [
  {
    desc: 'the times, in seconds, that {n} {g} took to swim 50 metres',
    both: 'the times, in seconds, that some boys and some girls took to swim 50 metres',
    rel: 'who',
    groups: ['boys', 'girls'],
    labels: ['Boys', 'Girls'],
    short: 'times',
    leastLine: 'The shortest time was {x} seconds',
    mostLine: 'The longest time was {x} seconds',
    unit: ' seconds',
    lo: 30,
    hi: 90,
    s: 2,
    every: 10,
    axis: 'Time (seconds)',
    more: 'took more than {x} seconds',
    less: 'took less than {x} seconds',
    higher: 'took longer on average',
    lower: 'were quicker on average',
  },
  {
    desc: 'the heights, in cm, of {n} {g}',
    both: 'the heights, in cm, of some plants in field A and some plants in field B',
    rel: 'that',
    groups: ['plants in field A', 'plants in field B'],
    labels: ['Field A', 'Field B'],
    short: 'heights',
    leastLine: 'The shortest plant was {x} cm tall',
    mostLine: 'The tallest plant was {x} cm tall',
    unit: ' cm',
    lo: 20,
    hi: 80,
    s: 2,
    every: 10,
    axis: 'Height (cm)',
    more: 'were taller than {x} cm',
    less: 'were shorter than {x} cm',
    higher: 'were taller on average',
    lower: 'were shorter on average',
  },
  {
    desc: 'the marks scored in a test by {n} {g}',
    both: 'the marks scored in a test by some Year 10 students and some Year 11 students',
    rel: 'who',
    groups: ['Year 10 students', 'Year 11 students'],
    labels: ['Year 10', 'Year 11'],
    short: 'marks',
    leastLine: 'The lowest mark was {x}',
    mostLine: 'The highest mark was {x}',
    unit: '',
    lo: 0,
    hi: 60,
    s: 2,
    every: 10,
    axis: 'Mark',
    more: 'scored more than {x} marks',
    less: 'scored less than {x} marks',
    higher: 'scored higher marks on average',
    lower: 'scored lower marks on average',
  },
  {
    desc: 'the ages, in years, of {n} {g}',
    both: 'the ages, in years, of some people at the cinema and some people at the bowling alley',
    rel: 'who',
    groups: ['people at the cinema', 'people at the bowling alley'],
    labels: ['Cinema', 'Bowling alley'],
    short: 'ages',
    leastLine: 'The youngest person was {x} years old',
    mostLine: 'The oldest person was {x} years old',
    unit: ' years',
    lo: 10,
    hi: 70,
    s: 2,
    every: 10,
    axis: 'Age (years)',
    more: 'were older than {x} years',
    less: 'were younger than {x} years',
    higher: 'were older on average',
    lower: 'were younger on average',
  },
  {
    desc: 'the masses, in kg, of {n} {g}',
    both: 'the masses, in kg, of some suitcases on the morning flight and some suitcases on the evening flight',
    rel: 'that',
    groups: ['suitcases on the morning flight', 'suitcases on the evening flight'],
    labels: ['Morning', 'Evening'],
    short: 'masses',
    leastLine: 'The lightest suitcase had a mass of {x} kg',
    mostLine: 'The heaviest suitcase had a mass of {x} kg',
    unit: ' kg',
    lo: 0,
    hi: 30,
    s: 1,
    every: 5,
    axis: 'Mass (kg)',
    more: 'had a mass of more than {x} kg',
    less: 'had a mass of less than {x} kg',
    higher: 'were heavier on average',
    lower: 'were lighter on average',
  },
] as const;

const C = (v: V) => CONTEXTS[v.ctx];
const desc = (v: V, n: number | null, g: number) => C(v).desc.replace('{n} ', n === null ? 'some ' : `${n} `).replace('{g}', C(v).groups[g]);
const phrase = (v: V) => C(v)[v.dir].replace('{x}', String(v.X));
const iqr = (f: Five) => f[3] - f[1];
/** The share of the data above (or below) a value that is one of the quartiles or the median. */
function share(f: Five, x: number, dir: 'more' | 'less'): Q {
  const k = [f[1], f[2], f[3]].indexOf(x) + 1; // 1, 2 or 3 quarters lie below x
  return dir === 'more' ? Q.of(4 - k, 4) : Q.of(k, 4);
}
const quarterName = (f: Five, x: number) => (x === f[1] ? 'the lower quartile' : x === f[2] ? 'the median' : 'the upper quartile');
const fracWord = (q: Q) => (q.eq(Q.of(1, 4)) ? '$\\frac{1}{4}$' : q.eq(Q.of(1, 2)) ? '$\\frac{1}{2}$' : '$\\frac{3}{4}$');

function five(rng: Rng, lo: number, hi: number, s: number): Five {
  const min = lo + s * rng.int(1, 5);
  const lq = min + s * rng.int(2, 7);
  const med = lq + s * rng.int(1, 5);
  const uq = med + s * rng.int(1, 5);
  const max = uq + s * rng.int(2, 8);
  ensure(max <= hi - s, 'fits on the grid');
  ensure(uq - lq >= 3 * s, 'a box worth reading');
  return [min, lq, med, uq, max];
}

/** Box plots on a grid, the first listed at the top. A null plot leaves its row empty (to be drawn). */
function plots(v: V, rows: { f: Five | null; label?: string }[]): DiagramSpec {
  const c = C(v);
  const s = c.s;
  const P = rows.length;
  const labelled = rows.some((r) => r.label);
  const paths: NonNullable<Extract<DiagramSpec, { type: 'grid' }>['paths']> = [];
  rows.forEach((r, k) => {
    const base = s * (1 + 4 * (P - 1 - k));
    const mid = base + s;
    const top = base + 2 * s;
    if (r.label) paths.push({ points: [[(c.lo + c.hi) / 2, top + s]], label: r.label, labelAt: [(c.lo + c.hi) / 2, top + s] });
    if (!r.f) return;
    const [mn, lq, md, uq, mx] = r.f;
    paths.push(
      { points: [[lq, base], [uq, base], [uq, top], [lq, top]], closed: true },
      { points: [[md, base], [md, top]] },
      { points: [[mn, mid], [lq, mid]] },
      { points: [[uq, mid], [mx, mid]] },
      { points: [[mn, mid - s / 2], [mn, mid + s / 2]] },
      { points: [[mx, mid - s / 2], [mx, mid + s / 2]] },
    );
  });
  return { type: 'grid', x: [c.lo, c.hi], y: [0, s * (4 * P + (labelled ? 1 : 0))], xStep: s, yStep: s, xLabelEvery: c.every, xLabel: c.axis, square: true, axes: 'x', paths };
}

/** check(): read the box plots back off the drawn diagram, top first. */
function readPlots(d: DiagramSpec): Five[] {
  if (d.type !== 'grid') return [];
  const byMid = new Map<number, { box?: number[]; med?: number; ends: number[] }>();
  const get = (y: number) => {
    const k = Math.round(y * 1000) / 1000;
    if (!byMid.has(k)) byMid.set(k, { ends: [] });
    return byMid.get(k)!;
  };
  for (const p of d.paths ?? []) {
    if (p.label) continue;
    const xs = p.points.map((q) => q[0]);
    const ys = p.points.map((q) => q[1]);
    const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
    if (p.closed) get(midY).box = [Math.min(...xs), Math.max(...xs)];
    else if (ys[0] === ys[1]) get(midY).ends.push(...xs);
    else if (Math.max(...ys) - Math.min(...ys) > (d.yStep ?? 1) * 1.5) get(midY).med = xs[0];
  }
  return [...byMid.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([, r]) => [Math.min(...r.ends), r.box![0], r.med!, r.box![1], Math.max(...r.ends)] as Five);
}

const u = (v: V) => C(v).unit;

function compareLines(v: V, a: Five, b: Five) {
  const c = C(v);
  const [g0, g1] = c.groups;
  const hiMed = a[2] > b[2] ? g0 : g1;
  const steadier = iqr(a) < iqr(b) ? g0 : g1;
  return {
    med: `The median for the ${hiMed} is higher (${Math.max(a[2], b[2])} compared with ${Math.min(a[2], b[2])}), so on average the ${hiMed} ${c.higher.replace(' on average', '')}`,
    iqr: `The interquartile range for the ${steadier} is smaller (${Math.min(iqr(a), iqr(b))} compared with ${Math.max(iqr(a), iqr(b))}), so the ${c.short} of the ${steadier} were more consistent`,
  };
}

function renderQ(v: V): QuestionContent {
  const c = C(v);
  if (v.level === 'foundational') {
    return {
      stem: [text(`The box plot shows information about ${desc(v, v.nA, 0)}.`), diagram(plots(v, [{ f: v.A }]))],
      parts: [
        part('a', 1, text('Write down the median.')),
        part('b', 2, text('Work out the interquartile range.')),
        part('c', 2, text(`Work out an estimate for the number of these ${c.groups[0]} ${c.rel} ${phrase(v)}.`)),
      ],
    };
  }
  if (v.level === 'core') {
    const [mn, lq, md, uq, mx] = v.A;
    const info = [
      c.leastLine.replace('{x}', String(mn)),
      v.useRange ? `The range was ${mx - mn}${u(v)}` : c.mostLine.replace('{x}', String(mx)),
      `The median was ${md}${u(v)}`,
      `The lower quartile was ${lq}${u(v)}`,
      v.useIqr ? `The interquartile range was ${uq - lq}${u(v)}` : `The upper quartile was ${uq}${u(v)}`,
    ];
    return {
      stem: [text(`The box plot shows information about ${desc(v, null, 1)}.`), text(`Here is some information about ${desc(v, null, 0)}.`), ...info.map((l) => text(sentence(l)))],
      parts: [
        part('a', 3, text(`On the grid, draw a box plot for the ${c.groups[0]}.`), diagram(plots(v, [{ f: null, label: c.labels[0] }, { f: v.B, label: c.labels[1] }]))),
        part('b', 2, text(`Compare the distributions of the ${c.short} of the ${c.groups[0]} and the ${c.groups[1]}.`)),
      ],
    };
  }
  return {
    stem: [
      text(`The box plots show information about ${c.both}.`),
      diagram(plots(v, [{ f: v.A, label: c.labels[0] }, { f: v.B, label: c.labels[1] }])),
      text(`There were ${v.nA} ${c.groups[0]} and ${v.nB} ${c.groups[1]}.`),
      text(`${v.name} says, “More ${c.groups[1]} than ${c.groups[0]} ${phrase(v)}.”`),
    ],
    parts: [single(4, text(`Is ${v.name} correct?`), text('You must show how you get your answer.'))],
  };
}

function generateOnce({ rng, level }: GenCtx): V {
  const ctx = rng.int(0, CONTEXTS.length - 1);
  const c = CONTEXTS[ctx];
  const [name] = names(rng, 1);
  const A = five(rng, c.lo, c.hi, c.s);
  const v: V = { level, ctx, name, A, B: A, nA: 0, nB: 0, X: 0, dir: rng.pick(['more', 'less'] as const), useRange: false, useIqr: false };
  if (level === 'foundational') {
    v.nA = rng.pick([40, 60, 80, 100, 120, 200]);
    v.X = rng.pick([A[1], A[2], A[3]]);
    return v;
  }
  const B = five(rng, c.lo, c.hi, c.s);
  ensure(B[2] !== A[2] && iqr(B) !== iqr(A), 'a clear comparison');
  ensure(Math.abs(B[2] - A[2]) >= 2 * c.s || Math.abs(iqr(B) - iqr(A)) >= 2 * c.s, 'not too close to call');
  v.B = B;
  if (level === 'core') {
    v.useRange = rng.chance(0.5);
    v.useIqr = !v.useRange || rng.chance(0.5);
    return v;
  }
  // Stretch: a value that is a quartile or the median of both groups, at different positions.
  const [ka, kb] = rng.sample([1, 2, 3], 2);
  const shift = A[ka] - B[ka === kb ? ka : kb];
  const B2 = B.map((x) => x + shift) as Five;
  ensure(B2[0] >= c.lo + c.s && B2[4] <= c.hi - c.s, 'the moved box plot fits');
  ensure(B2[2] !== A[2] && iqr(B2) !== iqr(A), 'a clear comparison');
  v.B = B2;
  v.X = A[ka];
  v.nA = rng.pick([40, 60, 80, 100, 120]);
  v.nB = rng.pick([40, 60, 80, 100, 120].filter((n) => n !== v.nA));
  const cA = share(A, v.X, v.dir).mul(v.nA);
  const cB = share(B2, v.X, v.dir).mul(v.nB);
  ensure(!cA.eq(cB), 'a definite answer');
  // The claim is not settled by the shares alone half the time.
  ensure(share(A, v.X, v.dir).lt(share(B2, v.X, v.dir)) === cA.lt(cB) ? rng.chance(0.5) : true, 'mix easy and hard claims');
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
  id: 'stats-box-plots',
  title: 'Box plots: reading, drawing and comparing',
  strand: 'Statistics',
  subtopic: 'Cumulative frequency & box plots',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    const ok = (f: Five) => f.every((x, i) => i === 0 || x > f[i - 1]);
    return ok(v.A) && ok(v.B) ? [] : ['five-number summary must increase'];
  },

  render: renderQ,

  answer(v) {
    const [mn, lq, md, uq, mx] = v.A;
    if (v.level === 'foundational') return [{ text: `${md}${u(v)}` }, { text: `${uq - lq}${u(v)}` }, { text: `${share(v.A, v.X, v.dir).mul(v.nA).toInt()}` }];
    if (v.level === 'core') {
      const cmp = compareLines(v, v.A, v.B);
      return [{ text: `A box plot with least value ${mn}, lower quartile ${lq}, median ${md}, upper quartile ${uq} and greatest value ${mx}` }, { text: `${cmp.med}. ${cmp.iqr}.` }];
    }
    const c = C(v);
    const cA = share(v.A, v.X, v.dir).mul(v.nA).toInt();
    const cB = share(v.B, v.X, v.dir).mul(v.nB).toInt();
    return [{ text: `${cB > cA ? 'Yes' : 'No'}: about ${cA} ${c.groups[0]} and ${cB} ${c.groups[1]} ${phrase(v)}` }];
  },

  markScheme(v) {
    const c = C(v);
    const [mn, lq, md, uq, mx] = v.A;
    if (v.level === 'foundational') {
      const sh = share(v.A, v.X, v.dir);
      return [
        [step('B1', `${md}${u(v)}`, 'The median is the line inside the box.')],
        [step('M1', `Upper quartile = ${uq}, lower quartile = ${lq}`, 'The quartiles are the two ends of the box.'), step('A1', `${uq} ${MINUS} ${lq} = ${uq - lq}`, 'IQR = upper quartile − lower quartile.')],
        [
          step('M1', `${v.X} is ${quarterName(v.A, v.X)}, so ${fracWord(sh)} of the ${c.groups[0]} ${phrase(v)}`, 'A box plot splits the data into four quarters: each whisker and each half of the box holds a quarter.'),
          step('A1', `${fracWord(sh)} ${TIMES} ${v.nA} = ${sh.mul(v.nA).toInt()}`, 'It is an estimate: we only know where the quarters split.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const cmp = compareLines(v, v.A, v.B);
      const derived = [v.useRange ? `greatest = ${mn} + ${mx - mn} = ${mx}` : '', v.useIqr ? `upper quartile = ${lq} + ${uq - lq} = ${uq}` : ''].filter(Boolean).join('; ');
      return [
        [
          step('B1', derived, `Work out the values you are not given directly: ${v.useRange ? 'range = greatest − least' : ''}${v.useRange && v.useIqr ? ' and ' : ''}${v.useIqr ? 'IQR = upper quartile − lower quartile' : ''}.`),
          step('B1', `Box from ${lq} to ${uq}, with the median line at ${md}`, 'The box goes from the lower quartile to the upper quartile.'),
          step('B1', `Whiskers from ${mn} to ${lq} and from ${uq} to ${mx}`, 'The whiskers reach the least and greatest values.'),
        ],
        [step('C1', cmp.med, 'Compare the medians, and say what it means in context.'), step('C1', cmp.iqr, 'Compare a measure of spread: the IQR (or the range). Smaller spread means more consistent.')],
      ];
    }
    const sA = share(v.A, v.X, v.dir);
    const sB = share(v.B, v.X, v.dir);
    const cA = sA.mul(v.nA).toInt();
    const cB = sB.mul(v.nB).toInt();
    return [
      [
        step('P1', `${c.labels[0]}: ${v.X} is ${quarterName(v.A, v.X)}, so ${fracWord(sA)} of the ${c.groups[0]} ${phrase(v)}`, 'Find where the value is on each box plot: each quarter of the plot holds a quarter of the group.'),
        step('P1', `${c.labels[1]}: ${v.X} is ${quarterName(v.B, v.X)}, so ${fracWord(sB)} of the ${c.groups[1]} ${phrase(v)}`, 'Do the same for the other group.'),
        step('A1', `${fracWord(sA)} ${TIMES} ${v.nA} = ${cA} and ${fracWord(sB)} ${TIMES} ${v.nB} = ${cB}`, 'The groups are different sizes, so turn the fractions into numbers.'),
        step('C1', `${cB > cA ? 'Yes' : 'No'}, because ${cB} is ${cB > cA ? 'more' : 'less'} than ${cA}`, 'Conclude, using your numbers.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.level !== 'foundational') return [];
    const [mn, lq, md, uq, mx] = v.A;
    const c = C(v);
    const sh = share(v.A, v.X, v.dir);
    const quarters = 'A box plot splits the data into four quarters: each whisker and each half of the box holds a quarter. Count how many quarters lie on the side of the value you want.';
    return [
      { value: (mn + mx) / 2, say: 'That is halfway between the ends of the whiskers. The median is the line drawn inside the box.' },
      { value: (lq + uq) / 2, say: 'The median need not be in the middle of the box: read where the line inside the box is.' },
      { part: 1, value: mx - mn, say: 'That is the range (greatest − least). The interquartile range uses the two ends of the box.' },
      { part: 1, value: uq - md, say: 'That goes from the median to the upper quartile. The IQR is upper quartile − lower quartile: the whole width of the box.' },
      { part: 1, value: md - lq, say: 'That goes from the lower quartile to the median. The IQR is upper quartile − lower quartile: the whole width of the box.' },
      ...[Q.of(1, 4), Q.of(1, 2), Q.of(3, 4)].filter((q) => !q.eq(sh)).map((q) => ({ part: 2, value: q.mul(v.nA).toNumber(), say: `${quarters} Then find that fraction of the ${v.nA} ${c.groups[0]}.` })),
    ];
  },

  check(v, answers) {
    const p: string[] = [];
    const d = v.level === 'core' ? render0(v, 'part') : render0(v, 'stem');
    const drawn = readPlots(d);
    if (v.level === 'foundational') {
      const [, lq, md, uq] = drawn[0];
      if (Number(answers[0].text.split(' ')[0]) !== md) p.push('median');
      if (Number(answers[1].text.split(' ')[0]) !== uq - lq) p.push('IQR');
      // Count the quarters on the asked side by listing an evenly spread data set with these quartiles.
      const n = v.nA;
      const data: number[] = [];
      for (let i = 0; i < n; i++) data.push(drawn[0][Math.floor((4 * i) / n)] + 0.5); // just above each quarter's lower end
      const count = data.filter((x) => (v.dir === 'more' ? x > v.X : x < v.X)).length;
      if (Number(answers[2].text) !== count) p.push('count');
      return p;
    }
    if (v.level === 'core') {
      const b = drawn[0];
      const nums = answers[0].text.match(/\d+/g)!.map(Number);
      if (JSON.stringify(nums) !== JSON.stringify(v.A)) p.push('drawn values');
      if (drawn.length !== 1 || JSON.stringify(b) !== JSON.stringify(v.B)) p.push('second box plot');
      const t = answers[1].text;
      const hi = v.A[2] > b[2] ? C(v).groups[0] : C(v).groups[1];
      const steady = v.A[3] - v.A[1] < b[3] - b[1] ? C(v).groups[0] : C(v).groups[1];
      if (!t.startsWith(`The median for the ${hi} is higher`)) p.push('median comparison');
      if (!t.includes(`range for the ${steady} is smaller`)) p.push('IQR comparison');
      return p;
    }
    const [a, b] = drawn;
    const above = (f: Five, n: number) => {
      // Each quarter holds n/4; count the quarters wholly on the asked side of X.
      let k = 0;
      for (let q = 0; q < 4; q++) if (v.dir === 'more' ? f[q] >= v.X : f[q + 1] <= v.X) k++;
      return (k * n) / 4;
    };
    const yes = above(b, v.nB) > above(a, v.nA);
    if (!answers[0].text.startsWith(yes ? 'Yes' : 'No')) p.push('decision');
    if (!answers[0].text.includes(`about ${above(a, v.nA)} `) || !answers[0].text.includes(` and ${above(b, v.nB)} `)) p.push('counts');
    return p;
  },

  key: (v) => `${v.level}|${v.ctx}|${v.A}|${v.level === 'foundational' ? '' : v.B}|${v.nA}|${v.nB}|${v.X}|${v.dir}|${v.useRange}|${v.useIqr}`,
});

/** The box plot diagram as rendered (in the stem, or in part (a) for Apply). */
function render0(v: V, where: 'stem' | 'part'): DiagramSpec {
  const q = renderQ(v);
  const blocks = where === 'stem' ? q.stem : q.parts[0].blocks;
  const b = blocks.find((x) => x.kind === 'diagram');
  if (!b || b.kind !== 'diagram') throw new Error('no diagram');
  return b.diagram;
}
