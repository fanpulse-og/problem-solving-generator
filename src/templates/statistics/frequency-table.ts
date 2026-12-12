import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, table, text, DIV } from '../../engine/blocks';
import { dec, ensure, reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Modelled on Set 23 1F Q13 (goals scored in matches: mode, median and mean
 * from a frequency table), Set 22 2F Q17 (the mean is 2.4: find the missing
 * frequency x) and Set 24 2H Q7 (two missing frequencies from the total and
 * the mean).
 *
 * Higher asks something different: (Practice) the mean, then how many more
 * values of a given size were added to change it; (Apply) the least possible
 * missing frequency for a given median; (Extend) two missing frequencies linked
 * by y = px + q, found from the mean when the total is not known.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: (typeof CONTEXTS)[number];
  values: number[];
  freqs: number[]; // with the unknown(s) included
  unknown: number[]; // indices of unknown frequencies
  tier?: Tier; // H only (Foundation and KS3 vars are unchanged)
  w?: number; // H foundational: the value of each extra item
  extra?: number; // H foundational: how many extra items
  p?: number; // H stretch: y = p x + q
  q?: number;
}

const CONTEXTS = [
  { head: 'Number of goals', what: 'the number of goals scored in each of {n} football matches', item: 'goals', many: 'matches' },
  { head: 'Number of pets', what: 'the number of pets owned by each of {n} students', item: 'pets', many: 'students' },
  { head: 'Number of brothers and sisters', what: 'the number of brothers and sisters of each of {n} people', item: 'brothers and sisters', many: 'people' },
  { head: 'Number of books read', what: 'the number of books read last month by each of {n} students', item: 'books', many: 'students' },
] as const;

const ord = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? 'th' : k % 10 === 1 ? 'st' : k % 10 === 2 ? 'nd' : k % 10 === 3 ? 'rd' : 'th'}`;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const fx = (v: V) => sum(v.values.map((x, i) => x * v.freqs[i]));
const n = (v: V) => sum(v.freqs);
const mean = (v: V) => Q.of(fx(v), n(v));

function median(v: V): Q {
  const list: number[] = [];
  v.values.forEach((x, i) => {
    for (let k = 0; k < v.freqs[i]; k++) list.push(x);
  });
  const m = list.length;
  return m % 2 ? Q.of(list[(m - 1) / 2]) : Q.of(list[m / 2 - 1] + list[m / 2], 2);
}

export default defineTemplate<V>({
  id: 'stats-frequency-table',
  title: 'Averages from a frequency table',
  strand: 'Statistics',
  subtopic: 'Averages & range',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'averages',
  styleByLevel: { core: 'backwards', stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, level, tier }) {
    if (tier === 'H') return higher(rng, level);
    const ctx = rng.pick(CONTEXTS);
    const k = rng.int(5, 6);
    const values = Array.from({ length: k }, (_, i) => i);
    // A hump-shaped distribution.
    const shape = values.map((_, i) => Math.max(1, Math.round((3 + 6 * Math.sin(((i + 0.5) / k) * Math.PI)) * rng.int(6, 12) / 6)) + rng.int(0, 3));
    const tidy = (q: Q) => q.terminatesWithin(2) && !q.isInt();
    if (level === 'foundational') {
      // Scale to a friendly total, so the mean terminates.
      const N = rng.pick([20, 25, 40, 50]);
      const s0 = shape.reduce((a, b) => a + b, 0);
      const freqs = shape.map((f) => Math.max(1, Math.round((f * N) / s0)));
      const top = freqs.indexOf(Math.max(...freqs));
      freqs[top] += N - freqs.reduce((a, b) => a + b, 0);
      const v: V = { level, ctx, values, freqs, unknown: [] };
      ensure(freqs.every((f) => f >= 1) && freqs.filter((f) => f === Math.max(...freqs)).length === 1, 'a single mode');
      ensure(tidy(mean(v)) && median(v).isInt(), 'a mean worth working out; a whole-number median');
      return v;
    }
    // Search the unknown frequencies (1 to 25) for those that give a tidy mean.
    const unknown = level === 'core' ? [rng.int(1, k - 1)] : rng.sample(values.slice(1), 2).sort((a, b) => a - b);
    const options: number[][] = [];
    for (let a = 2; a <= 25; a++)
      for (let b = unknown.length === 2 ? 2 : 0; b <= (unknown.length === 2 ? 25 : 0); b++) {
        const freqs = [...shape];
        freqs[unknown[0]] = a;
        if (unknown.length === 2) freqs[unknown[1]] = b;
        const v: V = { level, ctx, values, freqs, unknown };
        if (tidy(mean(v)) && mean(v).terminatesWithin(1) && (unknown.length === 1 || a !== b)) options.push(freqs);
      }
    ensure(options.length > 0, 'a tidy mean is possible');
    const v: V = { level, ctx, values, freqs: rng.pick(options), unknown };
    ensure(!mean(v).eq(values[unknown[0]]), 'the unknown changes the mean');
    return v;
  },

  validate(v) {
    if (v.tier === 'H' && v.level === 'core') return v.freqs.every((f, i) => f >= 1 || i === v.unknown[0]) ? [] : ['empty row'];
    return v.freqs.every((f) => f >= 1) ? [] : ['empty row'];
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    const names = ['x', 'y'];
    const rows = v.values.map((x, i) => [`${x}`, v.unknown.includes(i) ? `$${names[v.unknown.indexOf(i)]}$` : `${v.freqs[i]}`]);
    const t = table({ header: [v.ctx.head, 'Frequency'], rows });
    if (v.level === 'foundational') {
      return {
        stem: [text(`The table shows information about ${v.ctx.what.replace('{n}', String(n(v)))}.`), t],
        parts: [part('a', 1, text('Write down the mode.')), part('b', 1, text('Find the median.')), part('c', 3, text('Work out the mean.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`The table shows information about ${v.ctx.what.replace('each of {n}', 'some')}.`), t, text(`The mean number of ${v.ctx.item} is ${dec(mean(v))}`)],
        parts: [single(4, text('Work out the value of $x$.'))],
      };
    }
    return {
      stem: [text(`The table shows information about ${v.ctx.what.replace('{n}', String(n(v)))}.`), t, text(`The mean number of ${v.ctx.item} is ${dec(mean(v))}`)],
      parts: [single(5, text('Work out the value of $x$ and the value of $y$.'))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v);
    if (v.level === 'foundational') {
      const mode = v.values[v.freqs.indexOf(Math.max(...v.freqs))];
      return [{ text: `${mode}` }, { text: dec(median(v)) }, { text: dec(mean(v)) }];
    }
    if (v.level === 'core') return [{ text: `$x = ${v.freqs[v.unknown[0]]}$` }];
    return [{ text: `$x = ${v.freqs[v.unknown[0]]}$, $y = ${v.freqs[v.unknown[1]]}$` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    const parts = v.values.map((x, i) => (v.unknown.includes(i) ? `${x}${['x', 'y'][v.unknown.indexOf(i)]}` : `${x * v.freqs[i]}`));
    if (v.level === 'foundational') {
      const N = n(v);
      return [
        [step('B1', `${v.values[v.freqs.indexOf(Math.max(...v.freqs))]}`, 'The mode is the value with the highest FREQUENCY, not the highest frequency itself.')],
        [step('B1', dec(median(v)), `${N} values: the median is the ${N % 2 ? ord((N + 1) / 2) : `${ord(N / 2)} and ${ord(N / 2 + 1)}`} value. Count down the frequencies.`)],
        [
          step('M1', `${v.values.map((x, i) => `${x} × ${v.freqs[i]}`).join(' + ')} = ${fx(v)}`, 'Multiply each value by its frequency and add: this is the total.'),
          step('M1', `${fx(v)} ${DIV} ${N}`, `Divide by the total frequency (${N}), not by the number of rows.`),
          step('A1', dec(mean(v)), 'Check it sits between the smallest and largest values.'),
        ],
      ];
    }
    const N0 = sum(v.freqs.filter((_, i) => !v.unknown.includes(i)));
    const S0 = sum(v.values.map((x, i) => (v.unknown.includes(i) ? 0 : x * v.freqs[i])));
    const m = mean(v);
    if (v.level === 'core') {
      const i = v.unknown[0];
      const x = v.values[i];
      const xv = v.freqs[i];
      return [
        [
          step('M1', `Total = ${parts.filter((p) => !/x/.test(p)).join(' + ')} + ${x}x = ${S0} + ${x}x`, 'Total of all the values, with x for the missing frequency.'),
          step('M1', `Number of ${v.ctx.many} = ${N0} + x`, 'Total frequency, including x.'),
          step('M1', `$\\frac{${S0} + ${x}x}{${N0} + x} = ${dec(m)}$, so $${S0} + ${x}x = ${dec(m.mul(N0))} + ${dec(m)}x$`, 'Mean = total ÷ number. Multiply out.'),
          step('A1', `$${dec(Q.of(x).sub(m))}x = ${dec(m.mul(N0).sub(S0))}$, so $x = ${xv}$`, 'Collect the x terms and solve.'),
        ],
      ];
    }
    const [i, j] = v.unknown;
    const [a, b] = [v.freqs[i], v.freqs[j]];
    const N = n(v);
    return [
      [
        step('P1', `$x + y = ${N} - ${N0} = ${a + b}$`, `The frequencies add up to ${N}.`),
        step('P1', `$${S0} + ${v.values[i]}x + ${v.values[j]}y = ${dec(m)} \\times ${N} = ${dec(m.mul(N))}$`, 'Total of the values = mean × number.'),
        step('P1', `$${v.values[i]}x + ${v.values[j]}y = ${dec(m.mul(N).sub(S0))}$`, 'Take off the part of the total you already know.'),
        step('M1', `Solve $x + y = ${a + b}$ and $${v.values[i]}x + ${v.values[j]}y = ${dec(m.mul(N).sub(S0))}$ simultaneously`, `E.g. multiply the first by ${v.values[i]} and subtract.`),
        step('A1', `$x = ${a}$, $y = ${b}$`, 'Check both in the table: do they give the right total and mean?'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level !== 'foundational') return [];
    const sorted = [...v.values].sort((a, b) => a - b);
    const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    return [
      { value: Math.max(...v.freqs), say: `That is the biggest frequency. The mode is the number of ${v.ctx.item} that has that frequency.` },
      { part: 1, value: mid, say: `That is the middle of the values in the table, but each value appears as many times as its frequency. Find the position of the middle one, (${n(v)} + 1) ÷ 2, then count down the frequencies.` },
      { part: 2, value: Math.round((fx(v) / v.values.length) * 100) / 100, say: `Divide the total by the number of items (the total frequency, ${n(v)}), not by the number of rows in the table.` },
      { part: 2, value: Math.round((v.values.reduce((a, b) => a + b, 0) / v.values.length) * 100) / 100, say: `Each value appears as many times as its frequency: multiply each value by its frequency, add these up, then divide by the total frequency.` },
    ];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      // Mean from the raw list; mode by counting.
      const list: number[] = [];
      v.values.forEach((x, i) => {
        for (let k = 0; k < v.freqs[i]; k++) list.push(x);
      });
      const counts = new Map<number, number>();
      list.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
      const mode = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0];
      if (answers[0].text !== `${mode}`) p.push('mode');
      const sorted = [...list].sort((a, b) => a - b);
      const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
      if (Number(answers[1].text) !== mid) p.push('median');
      if (!Q.of(answers[2].text).eq(Q.of(sum(list), list.length))) p.push('mean');
      return p;
    }
    // Put the answered frequencies back into the table and recompute the mean.
    const got = (answers[0].text.match(/= (\d+)/g) ?? []).map((s) => Number(s.slice(2)));
    const freqs = [...v.freqs];
    v.unknown.forEach((idx, k) => (freqs[idx] = got[k]));
    const totalOk = v.level === 'core' || sum(freqs) === n(v);
    if (!totalOk || !Q.of(sum(v.values.map((x, i) => x * freqs[i])), sum(freqs)).eq(mean(v))) p.push('frequencies do not give the stated mean');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : ''}|${v.level}|${v.freqs}|${v.unknown}|${v.w ?? ''}|${v.extra ?? ''}|${v.p ?? ''}|${v.q ?? ''}`,
});

// ---------- Higher versions (Foundation and KS3 are above, unchanged) ----------

const MORE = [
  { add: (w: number) => `Some more football matches were played. ${w} goals were scored in each of these matches.`, ask: 'Work out how many more matches were played.' },
  { add: (w: number) => `Some more students were asked. Each of these students owns ${w} pets.`, ask: 'Work out how many more students were asked.' },
  { add: (w: number) => `Some more people were asked. Each of these people has ${w} brothers and sisters.`, ask: 'Work out how many more people were asked.' },
  { add: (w: number) => `Some more students were asked. Each of these students read ${w} books last month.`, ask: 'Work out how many more students were asked.' },
];
const ctxIndex = (v: V) => CONTEXTS.indexOf(v.ctx);
const newMean = (v: V) => Q.of(fx(v) + v.w! * v.extra!, n(v) + v.extra!);
/** H core: the frequency of the median value is unknown; below and above it. */
const belowAbove = (v: V) => {
  const i = v.unknown[0];
  return [sum(v.freqs.slice(0, i)), sum(v.freqs.slice(i + 1))];
};
const leastX = (v: V) => belowAbove(v)[1] - belowAbove(v)[0] + 1;

function higher(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(CONTEXTS);
  for (let t = 0; t < 300; t++) {
    const k = rng.int(5, 6);
    const values = Array.from({ length: k }, (_, i) => i);
    const freqs = values.map((_, i) => Math.max(1, Math.round((2 + 7 * Math.sin(((i + 0.5) / k) * Math.PI)) * rng.int(6, 12) / 8)) + rng.int(0, 3));
    if (level === 'foundational') {
      const v: V = { level, ctx, values, freqs, unknown: [], tier: 'H' };
      if (!mean(v).terminatesWithin(2)) continue;
      const w = rng.int(Math.ceil(mean(v).toNumber()) + 1, k + 2);
      const extra = rng.int(2, 12);
      const m2 = newMean({ ...v, w, extra });
      if (!m2.terminatesWithin(2) || m2.isInt() || m2.eq(mean(v))) continue;
      return { ...v, w, extra };
    }
    if (level === 'core') {
      // The median is the value with the unknown frequency; more values above it than below.
      const i = rng.int(1, k - 2);
      const v: V = { level, ctx, values, freqs: freqs.map((f, j) => (j === i ? 0 : f)), unknown: [i], tier: 'H' };
      const [B, A] = belowAbove(v);
      if (A - B < 3 || A - B > 20) continue;
      v.freqs[i] = leastX(v);
      return v;
    }
    // Stretch: frequencies x and y = p x + q at two values; the mean gives x.
    const [i, j] = rng.sample(values.slice(1), 2).sort((a, b) => a - b);
    const x = rng.int(2, 12);
    const p = rng.int(2, 3);
    const q = rng.pick([-3, -2, -1, 1, 2, 3, 4, 5]);
    const y = p * x + q;
    if (y < 1) continue;
    const fr = freqs.map((f, c) => (c === i ? x : c === j ? y : f));
    const v: V = { level, ctx, values, freqs: fr, unknown: [i, j], tier: 'H', p, q };
    const m = mean(v);
    if (!m.terminatesWithin(1) || m.isInt() || hSolutions(v).length !== 1) continue;
    return v;
  }
  reject('no Higher frequency table');
}

/** H stretch: every whole x from 1 to 100 that gives the stated mean. */
function hSolutions(v: V): number[] {
  const [i, j] = v.unknown;
  const out: number[] = [];
  for (let x = 1; x <= 100; x++) {
    const fr = v.freqs.map((f, c) => (c === i ? x : c === j ? v.p! * x + v.q! : f));
    if (fr[j] >= 1 && Q.of(sum(v.values.map((val, c) => val * fr[c])), sum(fr)).eq(mean(v))) out.push(x);
  }
  return out;
}

const signedQ = (q: number) => (q > 0 ? ` + ${q}` : ` - ${-q}`);

function renderH(v: V) {
  const letters = ['x', 'y'];
  const rows = v.values.map((x, i) => [`${x}`, v.unknown.includes(i) ? `$${letters[v.unknown.indexOf(i)]}$` : `${v.freqs[i]}`]);
  const t = table({ header: [v.ctx.head, 'Frequency'], rows });
  if (v.level === 'foundational') {
    const more = MORE[ctxIndex(v)];
    return {
      stem: [text(`The table shows information about ${v.ctx.what.replace('{n}', String(n(v)))}.`), t],
      parts: [part('a', 3, text(`Work out the mean number of ${v.ctx.item}.`)), part('b', 3, text(more.add(v.w!)), text(`The mean number of ${v.ctx.item} for all the ${v.ctx.many} is now ${dec(newMean(v))}`), text(more.ask))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [text(`The table shows information about ${v.ctx.what.replace('each of {n}', 'some')}.`), t, text(`The median number of ${v.ctx.item} is ${v.values[v.unknown[0]]}`)],
      parts: [single(3, text('Work out the least possible value of $x$'))],
    };
  }
  return {
    stem: [text(`The table shows information about ${v.ctx.what.replace('each of {n}', 'some')}.`), t, text(`$y = ${v.p}x${signedQ(v.q!)}$`), text(`The mean number of ${v.ctx.item} is ${dec(mean(v))}`)],
    parts: [single(5, text('Work out the value of $x$ and the value of $y$.'))],
  };
}

function answerH(v: V) {
  if (v.level === 'foundational') return [{ text: dec(mean(v)) }, { text: `${v.extra}` }];
  if (v.level === 'core') return [{ text: `$x = ${v.freqs[v.unknown[0]]}$` }];
  return [{ text: `$x = ${v.freqs[v.unknown[0]]}$, $y = ${v.freqs[v.unknown[1]]}$` }];
}

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const N = n(v);
    const m2 = newMean(v);
    return [
      [
        step('M1', `${v.values.map((x, i) => `${x} × ${v.freqs[i]}`).join(' + ')} = ${fx(v)}`, 'Multiply each value by its frequency and add.'),
        step('M1', `${fx(v)} ${DIV} ${N}`, `Divide by the total frequency, ${N}.`),
        step('A1', dec(mean(v)), 'Check it is between the smallest and largest values.'),
      ],
      [
        step('P1', `$\\frac{${fx(v)} + ${v.w}k}{${N} + k} = ${dec(m2)}$`, `Let k be the number added. The new total is ${fx(v)} + ${v.w}k and there are ${N} + k ${v.ctx.many}.`),
        step('P1', `$${fx(v)} + ${v.w}k = ${dec(m2.mul(N))} + ${dec(m2)}k$, so $${dec(Q.of(v.w!).sub(m2))}k = ${dec(m2.mul(N).sub(fx(v)))}$`, 'Multiply out, then collect the k terms.'),
        step('A1', `k = ${v.extra}`, `Check: ${fx(v) + v.w! * v.extra!} ÷ ${N + v.extra!} = ${dec(m2)}`),
      ],
    ];
  }
  if (v.level === 'core') {
    const [B, A] = belowAbove(v);
    const i = v.unknown[0];
    const val = v.values[i];
    return [
      [
        step('B1', `Less than ${val}: ${v.freqs.slice(0, i).join(' + ')} = ${B}; more than ${val}: ${v.freqs.slice(i + 1).join(' + ')} = ${A}`, 'Count the values below and above the median value.'),
        step('M1', `${val} is the median when $x + ${B} > ${A}$, so $x > ${A - B}$`, `The median is the middle value: the ${val}s and everything below them must be more than half of all the values.`),
        step('A1', `$x = ${leastX(v)}$`, `Check: with ${leastX(v)} there are ${B + leastX(v) + A} values and the middle one is the ${ord((B + leastX(v) + A + 1) / 2)}, which is a ${val}.`),
      ],
    ];
  }
  const [i, j] = v.unknown;
  const [vi, vj] = [v.values[i], v.values[j]];
  const N0 = sum(v.freqs.filter((_, c) => c !== i && c !== j));
  const S0 = sum(v.values.map((x, c) => (c === i || c === j ? 0 : x * v.freqs[c])));
  const m = mean(v);
  const [p, q] = [v.p!, v.q!];
  // Total: S0 + vi x + vj (p x + q); number: N0 + x + p x + q.
  const a1 = vi + vj * p;
  const b1 = S0 + vj * q;
  const a2 = 1 + p;
  const b2 = N0 + q;
  return [
    [
      step('P1', `Total = $${S0} + ${vi}x + ${vj}(${p}x${signedQ(q)}) = ${a1}x + ${b1}$`, 'Total of all the values, with y replaced by its expression in x.'),
      step('P1', `Number of ${v.ctx.many} = $${N0} + x + ${p}x${signedQ(q)} = ${a2}x + ${b2}$`, 'Add up all the frequencies.'),
      step('P1', `$\\frac{${a1}x + ${b1}}{${a2}x + ${b2}} = ${dec(m)}$`, 'Mean = total ÷ number.'),
      step('M1', `$${a1}x + ${b1} = ${dec(m.mul(a2))}x + ${dec(m.mul(b2))}$, so $${dec(Q.of(a1).sub(m.mul(a2)))}x = ${dec(m.mul(b2).sub(b1))}$`, 'Multiply both sides by the bottom, then collect the x terms.'),
      step('A1', `$x = ${v.freqs[i]}$, $y = ${p} \\times ${v.freqs[i]}${signedQ(q)} = ${v.freqs[j]}$`, 'Check: put them in the table and work out the mean.'),
    ],
  ];
}

function checkH(v: V, answers: { text: string }[]): string[] {
  const got = (answers[answers.length - 1].text.match(/= (\d+)/g) ?? []).map((s) => Number(s.slice(2)));
  if (v.level === 'foundational') {
    // Mean from the raw list; then try every number of extra items.
    const list = v.values.flatMap((x, i) => Array(v.freqs[i]).fill(x) as number[]);
    const p: string[] = [];
    if (!Q.of(answers[0].text).eq(Q.of(sum(list), list.length))) p.push('mean');
    const fits: number[] = [];
    for (let k = 1; k <= 100; k++) if (Q.of(sum(list) + k * v.w!, list.length + k).eq(newMean(v))) fits.push(k);
    if (fits.length !== 1 || answers[1].text !== `${fits[0]}`) p.push('extra');
    return p;
  }
  if (v.level === 'core') {
    // Try x = 1, 2, 3, … and find the first that makes this value the median.
    const i = v.unknown[0];
    for (let x = 1; x <= 200; x++) {
      const list = v.values.flatMap((val, c) => Array(c === i ? x : v.freqs[c]).fill(val) as number[]);
      if (median({ ...v, freqs: v.freqs.map((f, c) => (c === i ? x : f)) }).eq(v.values[i]) && list.length > 0) return got[0] === x ? [] : ['least x'];
    }
    return ['no x'];
  }
  const sols = hSolutions(v);
  return sols.length === 1 && got[0] === sols[0] && got[1] === v.p! * sols[0] + v.q! ? [] : ['x and y'];
}
