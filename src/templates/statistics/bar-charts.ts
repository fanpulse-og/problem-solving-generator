import { defineTemplate, type DiagramSpec, type GenCtx, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, step, text, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, fracTex, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Bar charts and pictograms, written for this site.
 *
 * Foundation:
 * - Practice: a pictogram with a key: read a row (with a part symbol),
 *   complete a row, then the total.
 * - Apply: a bar chart with one bar missing and the total given: the missing
 *   value, draw the bar, then a fraction in its simplest form.
 * - Extend: a dual bar chart: a difference, a fraction of one category, and a
 *   claim about proportions (the groups are different sizes).
 *
 * Higher:
 * - Practice: a pictogram with no key but the total: what one symbol stands
 *   for, a row, and a percentage of the total.
 * - Apply: a composite bar chart: read a section, a percentage of one bar,
 *   and a claim comparing proportions in two bars.
 * - Extend: a dual bar chart with one bar missing: the same fraction of both
 *   groups chose one thing; find the missing value, then a percentage of everyone.
 *
 * check() reads the numbers back off the drawn chart (the diagram spec) and
 * works the answers out again from there.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  /** Pictogram: the key and the number of symbols in each row (quarters or halves). */
  k: number;
  sym: number[];
  /** Bar charts: the values for each category (series A), and series B for dual charts. Composite: rows of sections per bar. */
  a: number[];
  b: number[];
  comp: number[][];
  /** The row or category that is missing, and the ones asked about. */
  miss: number;
  i1: number;
  i2: number;
  i3: number;
  /** F Apply: the total; H Extend: the number of girls. */
  N: number;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const PICTOS = [
  { what: 'the number of cars washed at a car wash', unit: 'cars', verb: 'were washed' },
  { what: 'the number of books borrowed from a library', unit: 'books', verb: 'were borrowed' },
  { what: 'the number of ice creams sold at a kiosk', unit: 'ice creams', verb: 'were sold' },
  { what: 'the number of parcels a driver delivered', unit: 'parcels', verb: 'were delivered' },
];
const CHOICES = [
  { topic: 'favourite fruit', cats: ['Apple', 'Banana', 'Orange', 'Grapes', 'Pear'] },
  { topic: 'favourite sport', cats: ['Football', 'Tennis', 'Swimming', 'Netball', 'Hockey'] },
  { topic: 'favourite type of film', cats: ['Comedy', 'Action', 'Horror', 'Cartoon', 'Drama'] },
  { topic: 'favourite colour', cats: ['Red', 'Blue', 'Green', 'Yellow', 'Purple'] },
];
const GROUPS: [string, string][] = [
  ['Boys', 'Girls'],
  ['Year 10', 'Year 11'],
];
const COMPOSITE = [
  { what: 'how some students travel to school', bars: ['Year 7', 'Year 8', 'Year 9'], parts: ['Walk', 'Bus', 'Car'], did: ['walk to school', 'travel by bus', 'travel by car'], people: 'students', at: 'in' },
  { what: 'the people who visited a museum on three days', bars: ['Friday', 'Saturday', 'Sunday'], parts: ['Adults', 'Children'], did: ['were adults', 'were children'], people: 'visitors', at: 'on' },
  { what: 'the meals a café sold at lunchtime', bars: ['Week 1', 'Week 2', 'Week 3'], parts: ['Soup', 'Salad', 'Pasta'], did: ['were soup', 'were salad', 'were pasta'], people: 'meals', at: 'in' },
];

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const pct = (n: number, d: number) => Q.of(Math.round(400 * n), Math.round(4 * d)); // rows of a pictogram can be quarters
const pctTex = (q: Q) => `${dec(q)}%`;
const fr = (q: Q) => `$${fracTex(q)}$`;
const lower = (s: string) => (/^Year /.test(s) ? `${s} students` : s.toLowerCase());

// ---------------------------------------------------------------- generating

/** Symbols in a row: whole symbols and a part (quarters if the key divides by 4, else halves). */
function symbols(rng: Rng, k: number): number {
  const parts = k % 4 === 0 ? [0, 0.25, 0.5, 0.75] : k % 2 === 0 ? [0, 0.5] : [0];
  const s = rng.int(1, 6) + rng.pick(parts);
  return s;
}

function generateOnce({ rng, level, tier }: GenCtx): V {
  const [name] = names(rng, 1);
  const v: V = { level, tier: tier === 'H' ? 'H' : 'F', name, ctx: 0, k: 0, sym: [], a: [], b: [], comp: [], miss: 0, i1: 0, i2: 0, i3: 0, N: 0 };
  if (level === 'foundational') {
    v.ctx = rng.int(0, PICTOS.length - 1);
    v.k = rng.pick([2, 4, 8, 10, 12, 20]);
    v.sym = DAYS.map(() => symbols(rng, v.k));
    ensure(v.sym.some((s) => !Number.isInteger(s)), 'at least one part symbol');
    ensure(new Set(v.sym).size >= 4, 'rows that differ');
    [v.miss, v.i1, v.i2] = rng.sample([0, 1, 2, 3, 4], 3);
    if (v.tier === 'F') ensure(!Number.isInteger(v.sym[v.i1]) || rng.chance(0.3), 'usually read a row with a part symbol');
    else {
      const p = pct(v.sym[v.i2], sum(v.sym));
      ensure(p.terminatesWithin(1), 'a percentage to at most 1 decimal place');
      v.N = v.k * sum(v.sym);
    }
    return v;
  }
  if (level === 'core') {
    if (v.tier === 'F') {
      v.ctx = rng.int(0, CHOICES.length - 1);
      const n = rng.int(4, 5);
      v.a = Array.from({ length: n }, () => rng.int(2, 18));
      ensure(new Set(v.a).size === n, 'different heights');
      v.N = sum(v.a);
      [v.miss, v.i1] = rng.sample(Array.from({ length: n }, (_, i) => i), 2);
      const f = Q.of(v.a[v.i1], v.N);
      ensure(!f.eq(Q.of(v.a[v.i1], v.N).mul(1)) || Number(f.d) !== v.N || rng.chance(0.4), 'usually a fraction that simplifies');
      return v;
    }
    v.ctx = rng.int(0, COMPOSITE.length - 1);
    const c = COMPOSITE[v.ctx];
    v.comp = c.bars.map(() => c.parts.map(() => rng.int(2, 12)));
    const totals = v.comp.map(sum);
    ensure(Math.max(...totals) <= 30 && new Set(totals).size === 3, 'bars of different heights');
    [v.i1, v.i2, v.i3] = [rng.int(0, 2), rng.int(0, 2), rng.int(0, c.parts.length - 1)];
    ensure(v.i2 !== v.i1, "parts (b) and (c) ask about different bars");
    v.miss = rng.int(0, c.parts.length - 1); // the section read in part (a), from bar i1
    ensure(v.miss !== 0 || rng.chance(0.3), 'usually read a section that does not start at 0');
    ensure(pct(v.comp[v.i2][v.i3], totals[v.i2]).terminatesWithin(1), 'a percentage to at most 1 decimal place');
    // The claim compares bars i1 and the next one on a part; they must differ, and the counts alone can point the wrong way.
    const j = (v.i1 + 1) % 3;
    const pa = Q.of(v.comp[v.i1][v.i3], totals[v.i1]);
    const pb = Q.of(v.comp[j][v.i3], totals[j]);
    ensure(!pa.eq(pb), 'a clear comparison');
    ensure(pct(v.comp[v.i1][v.i3], totals[v.i1]).terminatesWithin(1) && pct(v.comp[j][v.i3], totals[j]).terminatesWithin(1), 'tidy percentages');
    return v;
  }
  v.ctx = rng.int(0, CHOICES.length - 1);
  const n = 4;
  v.a = Array.from({ length: n }, () => rng.int(2, 16));
  if (v.tier === 'F') {
    v.b = Array.from({ length: n }, () => rng.int(2, 16));
    [v.i1, v.i2, v.i3] = rng.sample([0, 1, 2, 3], 3);
    ensure(v.b[v.i1] > v.a[v.i1], 'more in the second group for part (a)');
    const pa = Q.of(v.a[v.i3], sum(v.a));
    const pb = Q.of(v.b[v.i3], sum(v.b));
    ensure(!pa.eq(pb), 'a clear comparison');
    ensure(pct(v.a[v.i3], sum(v.a)).terminatesWithin(1) && pct(v.b[v.i3], sum(v.b)).terminatesWithin(1), 'tidy percentages');
    ensure((pa.gt(pb) === v.a[v.i3] > v.b[v.i3]) === false || rng.chance(0.4), 'usually the counts point the wrong way');
    return v;
  }
  // H Extend: the second group's bar for `miss` is missing; the same fraction of both groups chose it.
  const B = sum(v.a);
  [v.miss, v.i1] = rng.sample([0, 1, 2, 3], 2);
  const g = (B / gcd(B, v.a[v.miss])) * rng.int(1, 4); // a whole number of girls choose `miss`
  ensure(g >= 20 && g <= 70, 'a sensible group');
  v.N = g;
  const want = (v.N * v.a[v.miss]) / B;
  const rest = v.N - want;
  const others = [0, 1, 2, 3].filter((i) => i !== v.miss);
  const cuts = [rng.int(2, rest - 4), rng.int(2, rest - 4)].sort((x, y) => x - y);
  const vals = [cuts[0], cuts[1] - cuts[0], rest - cuts[1]];
  ensure(vals.every((x) => x >= 2 && x <= 20) && want <= 20, 'bars that fit');
  v.b = [0, 0, 0, 0];
  v.b[v.miss] = want;
  others.forEach((i, j) => (v.b[i] = vals[j]));
  ensure(want !== v.a[v.miss], 'the groups are different sizes, so the counts differ');
  ensure(pct(v.a[v.i1] + v.b[v.i1], B + v.N).terminatesWithin(1), 'a tidy percentage');
  return v;
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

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

// ---------------------------------------------------------------- diagrams

function picto(v: V): DiagramSpec {
  const P = PICTOS[v.ctx];
  return {
    type: 'pictogram',
    rows: DAYS.map((d, i) => ({ label: d, symbols: v.tier === 'F' && i === v.miss ? null : v.sym[i] })),
    key: v.tier === 'F' ? `represents ${v.k} ${P.unit}` : '',
  };
}

function bars(v: V): DiagramSpec {
  const C = CHOICES[v.ctx];
  const n = v.a.length;
  const cats = C.cats.slice(0, n);
  if (v.level === 'core') return { type: 'bar', categories: cats, series: [{ values: v.a.map((x, i) => (i === v.miss ? null : x)) }], yStep: 1, yLabelEvery: 2, yLabel: 'Frequency', yMax: Math.max(...v.a) };
  const [g0, g1] = GROUPS[v.ctx % 2];
  return {
    type: 'bar',
    categories: cats,
    series: [
      { label: g0, values: v.a },
      { label: g1, values: v.b.map((x, i) => (v.tier === 'H' && i === v.miss ? null : x)) },
    ],
    yStep: 1,
    yLabelEvery: 2,
    yLabel: 'Frequency',
    yMax: Math.max(...v.a, ...v.b),
  };
}

function composite(v: V): DiagramSpec {
  const c = COMPOSITE[v.ctx];
  return { type: 'bar', categories: c.bars, series: c.parts.map((p, j) => ({ label: p, values: v.comp.map((row) => row[j]) })), stacked: true, yStep: 1, yLabelEvery: 5, yLabel: 'Frequency' };
}

// ---------------------------------------------------------------- the question

function renderQ(v: V): QuestionContent {
  if (v.level === 'foundational') {
    const P = PICTOS[v.ctx];
    if (v.tier === 'F') {
      return {
        stem: [text(`The pictogram shows ${P.what} from Monday to Friday last week.`), diagram(picto(v))],
        parts: [
          part('a', 1, text(`How many ${P.unit} ${P.verb} on ${DAYS[v.i1]}?`)),
          part('b', 1, text(`On ${DAYS[v.miss]}, ${v.sym[v.miss] * v.k} ${P.unit} ${P.verb}.`), text('Complete the pictogram.')),
          part('c', 2, text(`Work out the total number of ${P.unit} that ${P.verb} from Monday to Friday.`)),
        ],
      };
    }
    return {
      stem: [text(`The pictogram shows ${P.what} from Monday to Friday last week.`), diagram(picto(v)), text(`Altogether, ${v.N} ${P.unit} ${P.verb}. The key is missing.`)],
      parts: [
        part('a', 2, text(`Work out how many ${P.unit} one circle represents.`)),
        part('b', 1, text(`How many ${P.unit} ${P.verb} on ${DAYS[v.i1]}?`)),
        part('c', 2, text(`What percentage of the ${P.unit} ${P.verb} on ${DAYS[v.i2]}?`)),
      ],
    };
  }
  const C = CHOICES[v.ctx];
  if (v.level === 'core') {
    if (v.tier === 'F') {
      return {
        stem: [text(`${v.N} students were asked to name their ${C.topic}.`), text('The bar chart shows some of the results. The bar for one choice is missing.'), diagram(bars(v))],
        parts: [
          part('a', 2, text(`Work out how many students chose ${C.cats[v.miss]}.`)),
          part('b', 1, text(`Draw the bar for ${C.cats[v.miss]} on the bar chart.`)),
          part('c', 2, text(`What fraction of the ${v.N} students chose ${C.cats[v.i1]}?`), text('Give your answer in its simplest form.')),
        ],
      };
    }
    const c = COMPOSITE[v.ctx];
    const j = (v.i1 + 1) % 3;
    return {
      stem: [text(`The composite bar chart shows ${c.what}.`), diagram(composite(v))],
      parts: [
        part('a', 1, text(`How many of the ${c.people} ${c.at} ${c.bars[v.i1]} ${c.did[v.miss]}?`)),
        part('b', 2, text(`What percentage of the ${c.people} ${c.at} ${c.bars[v.i2]} ${c.did[v.i3]}?`)),
        part('c', 3, text(`${v.name} says, “A greater proportion of the ${c.people} ${c.at} ${c.bars[v.i1]} than ${c.at} ${c.bars[j]} ${c.did[v.i3]}.”`), text(`Is ${v.name} right? You must show how you get your answer.`)),
      ],
    };
  }
  const [g0, g1] = GROUPS[v.ctx % 2];
  if (v.tier === 'F') {
    return {
      stem: [text(`Some ${lower(g0)} and ${lower(g1)} were asked to choose their ${C.topic}.`), text('The dual bar chart shows the results.'), diagram(bars(v))],
      parts: [
        part('a', 1, text(`How many more ${lower(g1)} than ${lower(g0)} chose ${C.cats[v.i1]}?`)),
        part('b', 2, text(`What fraction of the students who chose ${C.cats[v.i2]} were ${lower(g1)}?`), text('Give your answer in its simplest form.')),
        part('c', 3, text(`${v.name} says, “${v.a[v.i3] > v.b[v.i3] ? `More ${lower(g0)} than ${lower(g1)}` : `More ${lower(g1)} than ${lower(g0)}`} chose ${C.cats[v.i3]}, so a greater proportion of the ${v.a[v.i3] > v.b[v.i3] ? lower(g0) : lower(g1)} chose ${C.cats[v.i3]}.”`), text(`Is ${v.name} right? You must show how you get your answer.`)),
      ],
    };
  }
  return {
    stem: [
      text(`Some ${lower(g0)} and ${lower(g1)} were asked to choose their ${C.topic}.`),
      text(`The dual bar chart shows the results. The bar for the ${lower(g1)} who chose ${C.cats[v.miss]} is missing.`),
      diagram(bars(v)),
      text(`${v.N} ${lower(g1)} were asked. The same fraction of the ${lower(g1)} as of the ${lower(g0)} chose ${C.cats[v.miss]}.`),
    ],
    parts: [
      part('a', 3, text(`Work out how many of the ${lower(g1)} chose ${C.cats[v.miss]}.`)),
      part('b', 2, text(`What percentage of all the students asked chose ${C.cats[v.i1]}?`)),
    ],
  };
}

function claim(v: V): { yes: boolean; text: string } {
  if (v.tier === 'F') {
    const [g0, g1] = GROUPS[v.ctx % 2].map(lower);
    const C = CHOICES[v.ctx];
    const pa = pct(v.a[v.i3], sum(v.a));
    const pb = pct(v.b[v.i3], sum(v.b));
    const saysA = v.a[v.i3] > v.b[v.i3];
    const yes = saysA ? pa.gt(pb) : pb.gt(pa);
    return { yes, text: `${yes ? 'Yes' : 'No'}: ${v.a[v.i3]} out of ${sum(v.a)} ${g0} is ${pctTex(pa)} and ${v.b[v.i3]} out of ${sum(v.b)} ${g1} is ${pctTex(pb)}, so a greater proportion of the ${pa.gt(pb) ? g0 : g1} chose ${C.cats[v.i3]}` };
  }
  const c = COMPOSITE[v.ctx];
  const j = (v.i1 + 1) % 3;
  const ta = sum(v.comp[v.i1]);
  const tb = sum(v.comp[j]);
  const pa = pct(v.comp[v.i1][v.i3], ta);
  const pb = pct(v.comp[j][v.i3], tb);
  const yes = pa.gt(pb);
  return { yes, text: `${yes ? 'Yes' : 'No'}: ${c.bars[v.i1]}: ${v.comp[v.i1][v.i3]} out of ${ta} = ${pctTex(pa)}; ${c.bars[j]}: ${v.comp[j][v.i3]} out of ${tb} = ${pctTex(pb)}` };
}

function answersOf(v: V): string[] {
  if (v.level === 'foundational') {
    if (v.tier === 'F') return [`${v.sym[v.i1] * v.k}`, `${v.sym[v.miss]} circles`, `${sum(v.sym) * v.k}`];
    return [`${v.k}`, `${v.sym[v.i1] * v.k}`, pctTex(pct(v.sym[v.i2], sum(v.sym)))];
  }
  if (v.level === 'core') {
    if (v.tier === 'F') return [`${v.a[v.miss]}`, `A bar of height ${v.a[v.miss]}`, fr(Q.of(v.a[v.i1], v.N))];
    return [`${v.comp[v.i1][v.miss]}`, pctTex(pct(v.comp[v.i2][v.i3], sum(v.comp[v.i2]))), claim(v).text];
  }
  if (v.tier === 'F') return [`${v.b[v.i1] - v.a[v.i1]}`, fr(Q.of(v.b[v.i2], v.a[v.i2] + v.b[v.i2])), claim(v).text];
  return [`${v.b[v.miss]}`, pctTex(pct(v.a[v.i1] + v.b[v.i1], sum(v.a) + v.N))];
}

function scheme(v: V) {
  if (v.level === 'foundational') {
    const P = PICTOS[v.ctx];
    const parts = (s: number) => {
      const whole = Math.floor(s);
      const rest = s - whole;
      return rest ? `${whole} whole circle${whole === 1 ? '' : 's'} and ${rest === 0.5 ? 'a half' : rest === 0.25 ? 'a quarter' : 'three quarters'}` : `${whole} circles`;
    };
    if (v.tier === 'F') {
      return [
        [step('B1', `${parts(v.sym[v.i1])}: ${v.sym[v.i1]} ${TIMES} ${v.k} = ${v.sym[v.i1] * v.k}`, `Each circle is ${v.k} ${P.unit}; a part of a circle is that fraction of ${v.k}.`)],
        [step('B1', `${v.sym[v.miss] * v.k} ÷ ${v.k} = ${v.sym[v.miss]}: draw ${parts(v.sym[v.miss])}`, 'Divide by the number each circle represents.')],
        [step('M1', `${v.sym.join(' + ')} = ${sum(v.sym)} circles`, 'Count the circles in every row, including the one you drew.'), step('A1', `${sum(v.sym)} ${TIMES} ${v.k} = ${sum(v.sym) * v.k}`, 'Or work out each day and add them up.')],
      ];
    }
    return [
      [step('M1', `Circles: ${v.sym.join(' + ')} = ${sum(v.sym)}`, 'Count all the circles, with parts of circles as fractions.'), step('A1', `${v.N} ÷ ${sum(v.sym)} = ${v.k}`, 'Share the total equally between the circles.')],
      [step('B1', `${v.sym[v.i1]} ${TIMES} ${v.k} = ${v.sym[v.i1] * v.k}`, 'Use the key you found.')],
      [step('M1', `$\\frac{${v.sym[v.i2] * v.k}}{${v.N}}$ ${TIMES} 100`, 'Percentage = part ÷ total × 100.'), step('A1', pctTex(pct(v.sym[v.i2], sum(v.sym))), 'Or use the circles: the same fraction of the circles.')],
    ];
  }
  const C = CHOICES[v.ctx];
  if (v.level === 'core') {
    if (v.tier === 'F') {
      const others = v.a.filter((_, i) => i !== v.miss);
      const f = Q.of(v.a[v.i1], v.N);
      return [
        [step('M1', `${others.join(' + ')} = ${sum(others)}`, 'Add up the bars that are drawn.'), step('A1', `${v.N} ${MINUS} ${sum(others)} = ${v.a[v.miss]}`, 'The rest of the students chose the missing choice.')],
        [step('B1', `A bar of height ${v.a[v.miss]} above ${C.cats[v.miss]}`, 'Draw it the same width as the other bars, with gaps between bars.')],
        [step('M1', `$\\frac{${v.a[v.i1]}}{${v.N}}$`, 'Fraction = number who chose it ÷ total number of students.'), step('A1', fr(f), Number(f.d) === v.N ? 'This fraction does not simplify.' : 'Divide the top and bottom by their highest common factor.')],
      ];
    }
    const c = COMPOSITE[v.ctx];
    const row = v.comp[v.i1];
    const below = sum(row.slice(0, v.miss));
    const cl = claim(v);
    const j = (v.i1 + 1) % 3;
    return [
      [step('B1', below ? `${below + row[v.miss]} ${MINUS} ${below} = ${row[v.miss]}` : `${row[v.miss]}`, 'Each section starts where the one below it ends: subtract the reading at the bottom of the section from the reading at its top.')],
      [step('M1', `$\\frac{${v.comp[v.i2][v.i3]}}{${sum(v.comp[v.i2])}}$ ${TIMES} 100`, `The whole bar is all the ${c.people} ${c.at} ${c.bars[v.i2]}: ${sum(v.comp[v.i2])}.`), step('A1', pctTex(pct(v.comp[v.i2][v.i3], sum(v.comp[v.i2]))), 'Percentage of the bar, not of everyone.')],
      [
        step('M1', `${c.bars[v.i1]}: ${v.comp[v.i1][v.i3]} out of ${sum(v.comp[v.i1])}; ${c.bars[j]}: ${v.comp[j][v.i3]} out of ${sum(v.comp[j])}`, 'A proportion is out of the whole bar.'),
        step('M1', `${pctTex(pct(v.comp[v.i1][v.i3], sum(v.comp[v.i1])))} and ${pctTex(pct(v.comp[j][v.i3], sum(v.comp[j])))}`, 'Compare like with like: percentages (or fractions, or decimals).'),
        step('C1', cl.yes ? 'Yes, the proportion is greater' : 'No, the proportion is not greater', 'Give the decision with the figures.'),
      ],
    ];
  }
  const [g0, g1] = GROUPS[v.ctx % 2].map(lower);
  if (v.tier === 'F') {
    const both = v.a[v.i2] + v.b[v.i2];
    const cl = claim(v);
    return [
      [step('B1', `${v.b[v.i1]} ${MINUS} ${v.a[v.i1]} = ${v.b[v.i1] - v.a[v.i1]}`, 'Read both bars for that choice and subtract.')],
      [step('M1', `${v.a[v.i2]} + ${v.b[v.i2]} = ${both} chose ${C.cats[v.i2]}; $\\frac{${v.b[v.i2]}}{${both}}$`, `Out of everyone who chose ${C.cats[v.i2]}, not out of all the ${g1}.`), step('A1', fr(Q.of(v.b[v.i2], both)), 'Simplify fully.')],
      [
        step('M1', `${g0}: ${v.a.join(' + ')} = ${sum(v.a)}; ${g1}: ${v.b.join(' + ')} = ${sum(v.b)}`, 'The groups are different sizes: find each total first.'),
        step('M1', `${v.a[v.i3]} ÷ ${sum(v.a)} ${TIMES} 100 = ${pctTex(pct(v.a[v.i3], sum(v.a)))}; ${v.b[v.i3]} ÷ ${sum(v.b)} ${TIMES} 100 = ${pctTex(pct(v.b[v.i3], sum(v.b)))}`, 'Turn each into a percentage (or a fraction) of its own group.'),
        step('C1', cl.yes ? 'Yes, with these percentages' : 'No: the bigger count is not the bigger proportion here', 'More people does not always mean a greater proportion.'),
      ],
    ];
  }
  const B = sum(v.a);
  const all = B + v.N;
  return [
    [
      step('M1', `${g0}: ${v.a.join(' + ')} = ${B}; $\\frac{${v.a[v.miss]}}{${B}}$ chose ${C.cats[v.miss]}`, 'Find the fraction of the first group who chose it.'),
      step('M1', `$\\frac{${v.a[v.miss]}}{${B}}$ ${TIMES} ${v.N}`, 'The same fraction of the second group.'),
      step('A1', `${v.b[v.miss]}`, 'Check: the bars for the second group now add up to ' + v.N + '.'),
    ],
    [step('M1', `${v.a[v.i1]} + ${v.b[v.i1]} = ${v.a[v.i1] + v.b[v.i1]} out of ${B} + ${v.N} = ${all}`, 'All the students asked: both groups.'), step('A1', pctTex(pct(v.a[v.i1] + v.b[v.i1], all)), 'Percentage = part ÷ total × 100.')],
  ];
}

function mistakesRaw(v: V) {
  if (v.level === 'foundational') {
    if (v.tier === 'F')
      return [
        { value: v.sym[v.i1], say: `That is the number of circles. Each circle represents ${v.k}: multiply by ${v.k}.` },
        { value: Math.ceil(v.sym[v.i1]) * v.k, say: `A part of a circle is only part of ${v.k}: a half is ${v.k / 2}${v.k % 4 === 0 ? ` and a quarter is ${v.k / 4}` : ''}.` },
        { part: 2, value: (sum(v.sym) - v.sym[v.miss]) * v.k, say: `Include ${DAYS[v.miss]}, the row you completed.` },
      ];
    return [
      { value: v.N / 5, say: 'That shares the total between the days. Share it between the circles instead, counting parts of circles as fractions.' },
      { value: Number(Q.of(v.N, sum(v.sym.map(Math.ceil))).toNumber().toFixed(6)), say: 'Count a part of a circle as a fraction of a circle, not as a whole one.' },
      { part: 2, value: `${v.sym[v.i2] * v.k}%`, say: `That is the number on ${DAYS[v.i2]}. Divide it by the total, ${v.N}, and multiply by 100.` },
    ];
  }
  if (v.level === 'core') {
    if (v.tier === 'F') return [{ value: sum(v.a) - v.a[v.miss], say: `That is the number in the bars that are drawn. Take it away from the total, ${v.N}.` }];
    const row = v.comp[v.i1];
    const top = sum(row.slice(0, v.miss + 1));
    return top === row[v.miss] ? [] : [{ value: top, say: 'That is the reading at the top of the section. The section starts higher up the bar: subtract the reading at its bottom.' }];
  }
  if (v.tier === 'F')
    return [
      { value: v.b[v.i1], say: 'That is how many chose it in one group. “How many more” means subtract the smaller bar from the bigger one.' },
      { part: 1, value: fr(Q.of(v.b[v.i2], v.a[v.i2])), say: 'A fraction of the students who chose it: divide by everyone who chose it (both bars added together).' },
      { part: 1, value: fr(Q.of(v.b[v.i2], sum(v.b))), say: `The question asks about the students who chose ${CHOICES[v.ctx].cats[v.i2]}: divide by the number who chose it, not by the whole group.` },
    ];
  return [
    { value: v.a[v.miss], say: 'The groups are different sizes, so the same FRACTION does not mean the same NUMBER. Find the fraction of the first group, then that fraction of the second group.' },
    { part: 1, value: tidy(pct(v.a[v.i1], sum(v.a))), say: 'Include both groups: add the two bars, and divide by everyone asked in both groups.' },
  ];
}

/** A wrong answer that does not come out as a tidy decimal is not one a student would type: it is left out. */
const UNTIDY = 'untidy';
const tidy = (q: Q) => (q.terminatesWithin(4) ? pctTex(q) : UNTIDY);
const mistakesOf = (v: V) => mistakesRaw(v).filter((m) => !String(m.value).includes(UNTIDY));

export default defineTemplate<V>({
  id: 'stats-bar-charts',
  title: 'Bar charts and pictograms',
  strand: 'Statistics',
  subtopic: 'Charts & diagrams',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'non-calc',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    if (v.level === 'foundational' && v.sym.length !== 5) return ['five rows'];
    return [];
  },

  render: renderQ,
  answer: (v) => answersOf(v).map((text) => ({ text })),
  markScheme: scheme,
  mistakes: mistakesOf,

  check(v, answers) {
    const p: string[] = [];
    const num = (s: string) => {
      const f = /\\frac\{(\d+)\}\{(\d+)\}/.exec(s);
      return f ? Number(f[1]) / Number(f[2]) : Number(s.replace(/[\s ]/g, '').match(/-?[\d.]+/)![0]);
    };
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-9;
    const d = (renderQ(v).stem.find((b) => b.kind === 'diagram') as { kind: 'diagram'; diagram: DiagramSpec }).diagram;
    if (v.level === 'foundational') {
      if (d.type !== 'pictogram') return ['diagram'];
      const drawn = d.rows.map((r) => r.symbols);
      if (v.tier === 'F') {
        const key = Number(d.key.match(/\d+/)![0]);
        if (!close(num(answers[0].text), drawn[v.i1]! * key)) p.push('read');
        // The completed row from the number given in part (b).
        const given = Number(renderQ(v).parts[1].blocks[0].kind === 'text' ? (renderQ(v).parts[1].blocks[0] as { text: string }).text.match(/(\d+)/)![1] : 0);
        if (!close(num(answers[1].text), given / key)) p.push('complete');
        if (!close(num(answers[2].text), drawn.reduce((s: number, x, i) => s + (i === v.miss ? given : x! * key), 0))) p.push('total');
        return p;
      }
      const key = v.N / drawn.reduce((s: number, x) => s + x!, 0);
      if (!close(num(answers[0].text), key)) p.push('key');
      if (!close(num(answers[1].text), drawn[v.i1]! * key)) p.push('row');
      if (!close(num(answers[2].text), (drawn[v.i2]! * key * 100) / v.N)) p.push('percentage');
      return p;
    }
    if (d.type !== 'bar') return ['diagram'];
    if (v.level === 'core' && v.tier === 'F') {
      const shown = d.series[0].values;
      const missing = v.N - shown.reduce((s: number, x) => s + (x ?? 0), 0);
      if (num(answers[0].text) !== missing) p.push('missing');
      const val = shown[v.i1]!;
      if (!close(num(answers[2].text), val / v.N)) p.push('fraction');
      // Simplest form: numerator and denominator share no factor.
      const m = /\\frac\{(\d+)\}\{(\d+)\}/.exec(answers[2].text);
      if (m && gcd(Number(m[1]), Number(m[2])) !== 1) p.push('not simplest');
      return p;
    }
    if (v.level === 'core') {
      // Composite: read the tops of the sections.
      const col = (i: number) => d.series.map((s) => s.values[i] ?? 0);
      const tops = (i: number) => col(i).map((_, j) => sum(col(i).slice(0, j + 1)));
      const t = tops(v.i1);
      if (num(answers[0].text) !== t[v.miss] - (v.miss ? t[v.miss - 1] : 0)) p.push('section');
      const all = tops(v.i2)[d.series.length - 1];
      if (!close(num(answers[1].text), (col(v.i2)[v.i3] / all) * 100)) p.push('percentage');
      const j = (v.i1 + 1) % 3;
      const yes = col(v.i1)[v.i3] * sum(col(j)) > col(j)[v.i3] * sum(col(v.i1));
      if (!answers[2].text.startsWith(yes ? 'Yes' : 'No')) p.push('claim');
      return p;
    }
    const A = d.series[0].values as number[];
    const Bv = d.series[1].values;
    if (v.tier === 'F') {
      if (num(answers[0].text) !== Bv[v.i1]! - A[v.i1]) p.push('difference');
      if (!close(num(answers[1].text), Bv[v.i2]! / (A[v.i2] + Bv[v.i2]!))) p.push('fraction');
      const tA = sum(A);
      const tB = sum(Bv as number[]);
      // Cross-multiply instead of dividing.
      const aBigger = A[v.i3] * tB > Bv[v.i3]! * tA;
      const saysA = A[v.i3] > Bv[v.i3]!;
      if (!answers[2].text.startsWith(aBigger === saysA ? 'Yes' : 'No')) p.push('claim');
      return p;
    }
    // H Extend: the missing bar, from the fraction of the first group; then the bars must add up to the group size.
    const shown = Bv.reduce((s: number, x) => s + (x ?? 0), 0);
    const g = num(answers[0].text);
    if (shown + g !== v.N || g * sum(A) !== A[v.miss] * v.N) p.push('missing bar');
    if (!close(num(answers[1].text), ((A[v.i1] + (v.i1 === v.miss ? g : Bv[v.i1]!)) * 100) / (sum(A) + v.N))) p.push('percentage');
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${v.ctx}|${v.k}|${v.sym}|${v.a}|${v.b}|${JSON.stringify(v.comp)}|${v.miss},${v.i1},${v.i2},${v.i3}|${v.N}`,
});
