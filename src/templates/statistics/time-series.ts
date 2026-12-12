import { defineTemplate, type DiagramSpec, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, Reject, roundDp } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Time-series graphs (GCSE S2): a value recorded each week or day, plotted as
 * points joined by straight lines. Every value is a multiple of 5, read from a
 * grid ruled every 5. Written for this site.
 *
 * KS3 / Foundation
 * - foundational: read one value; the range.
 * - core: the biggest rise from one week to the next; the mean.
 * - stretch: the last value is missing; the mean of all of them is given, so
 *   work out the missing one (total = mean × number).
 * Higher
 * - foundational: read one value; the percentage increase between two weeks.
 * - core: the biggest percentage rise from one week to the next (not the
 *   biggest rise); the mean.
 * - stretch: the last value is missing; the mean of the last four is given as
 *   so much more than the mean of the first four.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  vals: number[];
  k: number; // the week to read (foundational)
  j: number; // the later week of a percentage increase (Higher foundational)
  mean10: number; // the mean of all the values × 10 (stretch)
  diff100: number; // the mean of weeks 5–8 minus the mean of weeks 1–4, × 100 (Higher stretch)
}

const CTX = [
  { what: 'the number of visitors to a museum each week', unit: 'visitors', period: 'Week', y: 'Number of visitors' },
  { what: 'the number of cakes a café sold each day', unit: 'cakes', period: 'Day', y: 'Number of cakes' },
  { what: 'the number of books borrowed from a library each week', unit: 'books', period: 'Week', y: 'Number of books' },
] as const;

const N = 8;
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const rises = (vals: number[]) => vals.slice(1).map((x, i) => x - vals[i]);
/** Percentage rise from each value to the next. */
const pctRises = (vals: number[]) => vals.slice(1).map((x, i) => Q.of((x - vals[i]) * 100, vals[i]));
const H = (v: Pick<V, 'tier'>) => v.tier === 'H';
const pctText = (q: Q) => `${dec(q)}%`;
/** A percentage shown exactly, or to 1 decimal place when it does not terminate. */
const show = (q: Q) => (q.terminatesWithin(1) ? pctText(q) : `${roundDp(q, 1)}%`);

export default defineTemplate<V>({
  id: 'stats-time-series',
  title: 'Time-series graphs',
  strand: 'Statistics',
  subtopic: 'Charts & diagrams',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  calculator: 'calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const ctx = rng.int(0, CTX.length - 1);
    // Most random series miss a condition, so try again here rather than give up on the seed.
    const attempt = (): V => {
      const vals: number[] = [5 * rng.int(4, 14)];
      while (vals.length < N) vals.push(Math.min(95, Math.max(15, vals[vals.length - 1] + 5 * rng.int(-4, 5))));
      ensure(new Set(vals).size >= 5, 'a varied series');
      const hi = Math.max(...vals);
      const lo = Math.min(...vals);
      ensure(vals.filter((x) => x === hi).length === 1 && vals.filter((x) => x === lo).length === 1, 'one highest and one lowest');
      const r = rises(vals);
      const big = Math.max(...r);
      ensure(big > 0 && r.filter((x) => x === big).length === 1, 'one biggest rise');
      const v: V = { level, tier, name, ctx, vals, k: rng.int(2, N - 1), j: 0, mean10: 0, diff100: 0 };
      if (!H(v)) {
        if (level === 'core') ensure(Q.of(sum(vals), N).terminatesWithin(1), 'a mean to 1 decimal place');
        if (level === 'stretch') {
          ensure(Q.of(sum(vals), N).terminatesWithin(1), 'a mean to 1 decimal place');
          return { ...v, mean10: Q.of(sum(vals) * 10, N).toInt() };
        }
        return v;
      }
      if (level === 'foundational') {
        // A later week with more: the percentage increase to 1 decimal place at most.
        const pairs: [number, number][] = [];
        for (let a = 0; a < N - 1; a++) for (let b = a + 1; b < N; b++) if (vals[b] > vals[a] && Q.of((vals[b] - vals[a]) * 100, vals[a]).terminatesWithin(1)) pairs.push([a + 1, b + 1]);
        ensure(pairs.length > 0, 'a tidy percentage increase');
        const [k, j] = rng.pick(pairs);
        return { ...v, k, j };
      }
      if (level === 'core') {
        const p = pctRises(vals);
        const best = p.reduce((m, x) => (x.cmp(m) > 0 ? x : m), p[0]);
        ensure(p.filter((x) => x.eq(best)).length === 1, 'one biggest percentage rise');
        ensure(Q.of(sum(vals), N).terminatesWithin(1), 'a mean to 1 decimal place');
        return v;
      }
      const d = Q.of(sum(vals.slice(4)) - sum(vals.slice(0, 4)), 4);
      ensure(d.cmp(Q.of(0)) > 0 && d.terminatesWithin(2), 'the last four weeks are up on average');
      return { ...v, diff100: d.mul(100).toInt() };
    };
    for (let tries = 1; ; tries++) {
      try {
        return attempt();
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 300) throw e;
      }
    }
  },

  validate(v) {
    return v.vals.length === N && v.vals.every((x) => x % 5 === 0 && x >= 15 && x <= 95) ? [] : ['values'];
  },

  render(v) {
    const c = CTX[v.ctx];
    const shown = v.level === 'stretch' ? v.vals.slice(0, N - 1) : v.vals;
    const graph = diagram({
      type: 'grid',
      x: [0, N + 1],
      y: [0, 100],
      xStep: 1,
      yStep: 5,
      yLabelEvery: 10,
      xLabel: c.period,
      yLabel: c.y,
      paths: [{ points: shown.map((y, i) => [i + 1, y] as [number, number]), dots: true }],
    } as DiagramSpec);
    const p = c.period.toLowerCase();
    const intro = text(`The time-series graph shows ${c.what} for ${N} ${p}s.`);
    if (v.level === 'foundational')
      return {
        stem: [intro, graph],
        parts: [
          part('a', 1, text(`Write down the number of ${c.unit} in ${p} ${v.k}.`)),
          H(v)
            ? part('b', 2, text(`Work out the percentage increase in the number of ${c.unit} from ${p} ${v.k} to ${p} ${v.j}.`))
            : part('b', 2, text(`Work out the range of the number of ${c.unit}.`)),
        ],
      };
    if (v.level === 'core')
      return {
        stem: [intro, graph],
        parts: [
          H(v)
            ? part('a', 2, text(`Between which two ${p}s next to each other was the biggest percentage increase in the number of ${c.unit}?`), text('You must show your working.'))
            : part('a', 1, text(`Between which two ${p}s did the number of ${c.unit} go up the most?`)),
          part('b', 3, text(`Work out the mean number of ${c.unit} per ${p} for these ${N} ${p}s.`)),
        ],
      };
    if (H(v))
      return {
        stem: [
          text(`The time-series graph shows ${c.what} for the first ${N - 1} of ${N} ${p}s.`),
          graph,
          text(`The mean number of ${c.unit} per ${p} for ${p}s 5 to 8 was ${dec(Q.of(v.diff100, 100))} more than the mean for ${p}s 1 to 4`),
        ],
        parts: [single(4, text(`Work out the number of ${c.unit} in ${p} ${N}.`))],
      };
    return {
      stem: [
        text(`The time-series graph shows ${c.what} for the first ${N - 1} of ${N} ${p}s.`),
        graph,
        text(`${v.name} works out that the mean number of ${c.unit} per ${p} for all ${N} ${p}s was ${dec(Q.of(v.mean10, 10))}`),
      ],
      parts: [single(3, text(`Work out the number of ${c.unit} in ${p} ${N}.`))],
    };
  },

  answer(v) {
    const c = CTX[v.ctx];
    const p = c.period.toLowerCase();
    if (v.level === 'foundational') {
      const b = H(v) ? pctText(Q.of((v.vals[v.j - 1] - v.vals[v.k - 1]) * 100, v.vals[v.k - 1])) : String(Math.max(...v.vals) - Math.min(...v.vals));
      return [{ text: String(v.vals[v.k - 1]) }, { text: b }];
    }
    if (v.level === 'core') {
      let i: number;
      if (H(v)) {
        const pr = pctRises(v.vals);
        i = pr.indexOf(pr.reduce((m, x) => (x.cmp(m) > 0 ? x : m), pr[0]));
      } else {
        const r = rises(v.vals);
        i = r.indexOf(Math.max(...r));
      }
      return [{ text: `${p} ${i + 1} and ${p} ${i + 2}` }, { text: dec(Q.of(sum(v.vals), N)) }];
    }
    return [{ text: String(v.vals[N - 1]) }];
  },

  markScheme(v) {
    const c = CTX[v.ctx];
    const p = c.period.toLowerCase();
    const hi = Math.max(...v.vals);
    const lo = Math.min(...v.vals);
    const read = step('B1', String(v.vals[v.k - 1]), `Go up from ${p} ${v.k} to the point, then across to the vertical axis. Each small square is 5.`);
    if (v.level === 'foundational') {
      if (H(v)) {
        const a = v.vals[v.k - 1];
        const b = v.vals[v.j - 1];
        return [[read], [step('M1', `(${b} ${MINUS} ${a}) ${DIV} ${a} ${TIMES} 100`, `${p} ${v.j} is ${b}. Increase ÷ original × 100.`), step('A1', pctText(Q.of((b - a) * 100, a)), '')]];
      }
      return [[read], [step('M1', `highest ${hi}, lowest ${lo}`, 'Read the highest and lowest points.'), step('A1', `${hi} ${MINUS} ${lo} = ${hi - lo}`, 'Range = highest − lowest.')]];
    }
    if (v.level === 'core') {
      const total = sum(v.vals);
      const mean = [
        step('M1', v.vals.join(' + '), `Read all ${N} values.`),
        step('M1', `${total} ${DIV} ${N}`, 'Mean = total ÷ number of values.'),
        step('A1', dec(Q.of(total, N)), ''),
      ];
      if (H(v)) {
        const pr = pctRises(v.vals);
        const i = pr.indexOf(pr.reduce((m, x) => (x.cmp(m) > 0 ? x : m), pr[0]));
        const r = rises(v.vals);
        const j = r.indexOf(Math.max(...r));
        return [
          [
            step('M1', `${v.vals[i + 1]} ${MINUS} ${v.vals[i]} = ${r[i]}, ${r[i]} ${DIV} ${v.vals[i]} ${TIMES} 100 = ${show(pr[i])}`, `Work out the percentage rise for each pair of ${p}s that goes up.`),
            step(
              'A1',
              `${p} ${i + 1} and ${p} ${i + 2}`,
              i === j ? 'Here it is also the biggest rise, but check the percentages: a smaller rise from a small number can be a bigger percentage.' : `The biggest rise is ${p} ${j + 1} to ${p} ${j + 2} (${show(pr[j])}), but it starts from a bigger number.`,
            ),
          ],
          mean,
        ];
      }
      const r = rises(v.vals);
      const i = r.indexOf(Math.max(...r));
      return [[step('B1', `${p} ${i + 1} and ${p} ${i + 2}`, `The steepest line going up: ${v.vals[i]} to ${v.vals[i + 1]}, a rise of ${r[i]}.`)], mean];
    }
    if (H(v)) {
      const first = sum(v.vals.slice(0, 4));
      const m1 = Q.of(first, 4);
      const m2 = m1.add(Q.of(v.diff100, 100));
      const three = sum(v.vals.slice(4, N - 1));
      return [
        [
          step('M1', `(${v.vals.slice(0, 4).join(' + ')}) ${DIV} 4 = ${dec(m1)}`, `The mean for ${p}s 1 to 4.`),
          step('M1', `${dec(m1)} + ${dec(Q.of(v.diff100, 100))} = ${dec(m2)}`, `The mean for ${p}s 5 to 8.`),
          step('M1', `${dec(m2)} ${TIMES} 4 = ${dec(m2.mul(4))}`, `The total for ${p}s 5 to 8.`),
          step('A1', `${dec(m2.mul(4))} ${MINUS} ${three} = ${dec(m2.mul(4).sub(three))}`, `Take away ${p}s 5, 6 and 7: ${v.vals.slice(4, N - 1).join(' + ')} = ${three}.`),
        ],
      ];
    }
    const total = Q.of(v.mean10, 10).mul(N);
    const seven = sum(v.vals.slice(0, N - 1));
    return [
      [
        step('M1', `${dec(Q.of(v.mean10, 10))} ${TIMES} ${N} = ${dec(total)}`, `The total for all ${N} ${p}s.`),
        step('M1', `${v.vals.slice(0, N - 1).join(' + ')} = ${seven}`, `The total of the ${N - 1} values on the graph.`),
        step('A1', `${dec(total)} ${MINUS} ${seven} = ${dec(total.sub(seven))}`, ''),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text);
    const sorted = [...v.vals].sort((a, b) => a - b);
    const per = CTX[v.ctx].period.toLowerCase();
    if (v.level === 'foundational') {
      if (got[0] !== String(v.vals[v.k - 1])) return ['read'];
      if (!H(v)) return got[1] === String(sorted[N - 1] - sorted[0]) ? [] : ['range'];
      // The new value is the old one increased by the percentage.
      const pct = Q.of(got[1].replace('%', ''));
      return Q.of(v.vals[v.k - 1]).mul(pct.add(100)).eq(Q.of(v.vals[v.j - 1] * 100)) ? [] : ['percentage'];
    }
    if (v.level === 'core') {
      // Compare rises by cross-multiplying rather than dividing.
      let best = 0;
      for (let i = 1; i < N - 1; i++) {
        const better = H(v) ? (v.vals[i + 1] - v.vals[i]) * v.vals[best] > (v.vals[best + 1] - v.vals[best]) * v.vals[i] : v.vals[i + 1] - v.vals[i] > v.vals[best + 1] - v.vals[best];
        if (better) best = i;
      }
      return got[0] === `${per} ${best + 1} and ${per} ${best + 2}` && Q.of(got[1]).mul(N).eq(Q.of(sorted.reduce((a, b) => a + b, 0))) ? [] : ['core'];
    }
    const all = [...v.vals.slice(0, N - 1), Number(got[0])];
    if (H(v)) return Q.of(sum(all.slice(4)) - sum(all.slice(0, 4)), 4).mul(100).eq(Q.of(v.diff100)) ? [] : ['missing'];
    // The missing value puts the mean back to what was given.
    return Q.of(sum(all), N).mul(10).eq(Q.of(v.mean10)) ? [] : ['missing'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.level}|${v.ctx}|${v.vals.join(',')}|${v.k}|${v.j}`,
});
