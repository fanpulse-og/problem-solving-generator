import { defineTemplate, type DiagramSpec, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, frac } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Reading individual points from a scatter graph (rather than the trend).
 * Two marks out of 50 for each student; every point is on an even number, and
 * every threshold is odd, so no point sits on a boundary. Written for this site.
 *
 * - KS3/F: count points past a value, or past values on both axes; the
 *   fraction who did better on Paper 2 (above the diagonal); is a claim about
 *   everyone past a value true?
 * - H: the mean point; the percentage more than 10 marks better on Paper 2;
 *   one more student changes the mean, so find their mark.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  pts: [number, number][];
  a: number; // a threshold / the new mean (× 10)
  b: number; // a second threshold / the new point's other mark
}

const CTX = [
  { who: 'students', x: 'Paper 1 mark', y: 'Paper 2 mark', p1: 'Paper 1', p2: 'Paper 2', unit: 'marks', event: 'a maths test' },
  { who: 'players', x: 'Round 1 score', y: 'Round 2 score', p1: 'Round 1', p2: 'Round 2', unit: 'points', event: 'a quiz' },
] as const;

const H = (v: V) => v.tier === 'H';
const mean = (xs: number[]) => Q.of(xs.reduce((a, b) => a + b, 0), xs.length);

export default defineTemplate<V>({
  id: 'stats-scatter-reading',
  title: 'Reading points on a scatter graph',
  strand: 'Statistics',
  subtopic: 'Scatter graphs',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const ctx = rng.int(0, CTX.length - 1);
    const n = level === 'core' && tier === 'H' ? rng.pick([10, 12, 15]) : rng.int(10, 15);
    const pts: [number, number][] = [];
    const used = new Set<string>();
    while (pts.length < n) {
      const x = 2 * rng.int(3, 23);
      const y = Math.min(50, Math.max(2, x + 2 * rng.int(-7, 7)));
      if (used.has(`${x},${y}`) || x === y || y - x === 10) continue;
      used.add(`${x},${y}`);
      pts.push([x, y]);
    }
    const v: V = { level, tier, name, ctx, pts, a: 0, b: 0 };
    const above = pts.filter(([x, y]) => y > x).length;
    if (!H(v)) {
      if (level === 'foundational') {
        const a = rng.pick([15, 25, 35]);
        const b = rng.pick([15, 25, 35]);
        ensure(pts.some(([x, y]) => x > a && y > b), 'someone past both');
        return { ...v, a, b };
      }
      if (level === 'core') {
        ensure(above > 0 && above < n, 'some better, some worse');
        ensure(pts.filter(([x]) => x === Math.max(...pts.map((p) => p[0]))).length === 1, 'one top mark');
        return v;
      }
      // "Everyone who scored more than a on Paper 1 scored more than b on Paper 2."
      const a = rng.pick([25, 31, 35]);
      const past = pts.filter(([x]) => x > a);
      ensure(past.length >= 3, 'enough people past a');
      const low = Math.min(...past.map(([, y]) => y));
      const b = rng.chance(0.5) ? low - 1 : low + 2 * rng.int(1, 3) - 1;
      ensure(b > 0 && b % 2 === 1, 'an odd threshold');
      return { ...v, a, b };
    }
    if (level === 'foundational') {
      ensure(mean(pts.map((p) => p[0])).terminatesWithin(2) && mean(pts.map((p) => p[1])).terminatesWithin(2), 'tidy means');
      return v;
    }
    if (level === 'core') {
      const more = pts.filter(([x, y]) => y - x > 10).length;
      ensure(more > 0 && Q.of(more * 100, n).isInt(), 'a whole-number percentage');
      return v;
    }
    // One more player: the new mean of the first marks is given; read their second mark from the table.
    const tidy = Array.from({ length: 20 }, (_, i) => 2 * i + 10).filter((x) => mean([...pts.map((p) => p[0]), x]).terminatesWithin(1));
    ensure(tidy.length > 0, 'a tidy mean is possible');
    const nx = rng.pick(tidy);
    const ny = Math.min(50, Math.max(2, nx + 2 * rng.int(-5, 5)));
    const newMean = mean([...pts.map((p) => p[0]), nx]);
    return { ...v, a: newMean.mul(10).toInt(), b: ny };
  },

  validate(v) {
    return v.pts.every(([x, y]) => x > 0 && y > 0 && x <= 50 && y <= 50) ? [] : ['range'];
  },

  render(v) {
    const c = CTX[v.ctx];
    const n = v.pts.length;
    const graph = diagram({
      type: 'grid',
      x: [0, 50],
      y: [0, 50],
      xStep: 2,
      yStep: 2,
      xLabelEvery: 10,
      yLabelEvery: 10,
      xLabel: c.x,
      yLabel: c.y,
      square: true,
      paths: v.pts.map((p) => ({ points: [p], dots: true })),
    } as DiagramSpec);
    const intro = [text(`${n} ${c.who} each did ${c.p1} and ${c.p2} of ${c.event}. Each part is out of 50 ${c.unit}.`), text(`The scatter graph shows the ${c.unit} of each of the ${n} ${c.who}.`), graph];
    if (!H(v)) {
      if (v.level === 'foundational')
        return { stem: intro, parts: [part('a', 1, text(`How many ${c.who} scored more than ${v.a} ${c.unit} in ${c.p1}?`)), part('b', 1, text(`How many ${c.who} scored more than ${v.a} ${c.unit} in ${c.p1} and more than ${v.b} ${c.unit} in ${c.p2}?`))] };
      if (v.level === 'core')
        return {
          stem: intro,
          parts: [part('a', 2, text(`What fraction of the ${c.who} scored more ${c.unit} in ${c.p2} than in ${c.p1}?`)), part('b', 1, text(`Write down the ${c.p2} score of the person with the highest ${c.p1} score.`))],
        };
      return { stem: intro, parts: [single(3, text(`${v.name} says, “Everyone who scored more than ${v.a} ${c.unit} in ${c.p1} scored more than ${v.b} ${c.unit} in ${c.p2}.”`), text(`Is ${v.name} right? Give a reason for your answer.`))] };
    }
    if (v.level === 'foundational') return { stem: intro, parts: [single(3, text(`Work out the mean ${c.p1} score and the mean ${c.p2} score.`))] };
    if (v.level === 'core') return { stem: intro, parts: [single(3, text(`What percentage of the ${c.who} scored more than 10 ${c.unit} more in ${c.p2} than in ${c.p1}?`))] };
    return {
      stem: [...intro, text(`One more person does the ${c.event.replace(/^an? /, '')}. Their ${c.p2} score is ${v.b}`), text(`The mean ${c.p1} score of all ${n + 1} ${c.who} is ${dec(Q.of(v.a, 10))}`)],
      parts: [single(3, text(`Work out the ${c.p1} score of this person.`))],
    };
  },

  answer(v) {
    const n = v.pts.length;
    if (!H(v)) {
      if (v.level === 'foundational') return [{ text: String(v.pts.filter(([x]) => x > v.a).length) }, { text: String(v.pts.filter(([x, y]) => x > v.a && y > v.b).length) }];
      if (v.level === 'core') {
        const top = Math.max(...v.pts.map((p) => p[0]));
        return [{ text: frac(Q.of(v.pts.filter(([x, y]) => y > x).length, n)) }, { text: String(v.pts.find(([x]) => x === top)![1]) }];
      }
      const bad = v.pts.filter(([x, y]) => x > v.a && y <= v.b);
      return [{ text: bad.length ? `No: someone scored ${bad[0][0]} then ${bad[0][1]}` : `Yes: everyone with more than ${v.a} scored more than ${v.b}` }];
    }
    if (v.level === 'foundational') return [{ text: `${dec(mean(v.pts.map((p) => p[0])))} and ${dec(mean(v.pts.map((p) => p[1])))}` }];
    if (v.level === 'core') return [{ text: `${dec(Q.of(v.pts.filter(([x, y]) => y - x > 10).length * 100, n))}%` }];
    const sum = v.pts.reduce((s, p) => s + p[0], 0);
    return [{ text: dec(Q.of(v.a, 10).mul(n + 1).sub(sum)) }];
  },

  markScheme(v) {
    const c = CTX[v.ctx];
    const n = v.pts.length;
    if (!H(v)) {
      if (v.level === 'foundational')
        return [
          [step('B1', String(v.pts.filter(([x]) => x > v.a).length), `Count the points to the right of ${v.a} on the ${c.p1} axis.`)],
          [step('B1', String(v.pts.filter(([x, y]) => x > v.a && y > v.b).length), `Only the points to the right of ${v.a} and above ${v.b}.`)],
        ];
      if (v.level === 'core') {
        const above = v.pts.filter(([x, y]) => y > x).length;
        const top = Math.max(...v.pts.map((p) => p[0]));
        return [
          [step('M1', `${above} out of ${n}`, `Better in ${c.p2}: the points above the line from (0, 0) to (50, 50).`), step('A1', frac(Q.of(above, n)), 'Points on that line would be equal scores: there are none here.')],
          [step('B1', String(v.pts.find(([x]) => x === top)![1]), `The point furthest to the right is at ${c.p1} = ${top}.`)],
        ];
      }
      const past = v.pts.filter(([x]) => x > v.a);
      const bad = past.filter(([, y]) => y <= v.b);
      return [
        [
          step('M1', `${past.length} scored more than ${v.a} in ${c.p1}`, `Look only at the points to the right of ${v.a}.`),
          step('M1', `Their ${c.p2} scores: ${past.map(([, y]) => y).sort((p, q) => p - q).join(', ')}`, 'Read each of them.'),
          step('C1', bad.length ? `No: (${bad[0][0]}, ${bad[0][1]}) is not more than ${v.b} in ${c.p2}` : `Yes: the lowest is ${Math.min(...past.map(([, y]) => y))}, more than ${v.b}`, bad.length ? 'One point is enough to show it is wrong.' : 'Every one of these points must be checked.'),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const xs = v.pts.map((p) => p[0]);
      const ys = v.pts.map((p) => p[1]);
      return [
        [
          step('M1', `${xs.reduce((a, b) => a + b, 0)} ${DIV} ${n}`, `Read every ${c.p1} score and add them.`),
          step('A1', dec(mean(xs)), `Mean ${c.p1} score.`),
          step('A1', `${ys.reduce((a, b) => a + b, 0)} ${DIV} ${n} = ${dec(mean(ys))}`, `Mean ${c.p2} score. A line of best fit should pass through (${dec(mean(xs))}, ${dec(mean(ys))}).`),
        ],
      ];
    }
    if (v.level === 'core') {
      const more = v.pts.filter(([x, y]) => y - x > 10);
      return [
        [
          step('M1', `${c.p2} ${MINUS} ${c.p1} > 10`, `The points above the line through (0, 10) and (40, 50).`),
          step('M1', `${more.length} ${DIV} ${n} ${TIMES} 100`, more.map(([x, y]) => `(${x}, ${y})`).join(', ')),
          step('A1', `${dec(Q.of(more.length * 100, n))}%`, 'Percentage = number ÷ total × 100.'),
        ],
      ];
    }
    const sum = v.pts.reduce((s, p) => s + p[0], 0);
    const total = Q.of(v.a, 10).mul(n + 1);
    return [
      [
        step('M1', `${dec(Q.of(v.a, 10))} ${TIMES} ${n + 1} = ${dec(total)}`, `The total ${c.p1} score of all ${n + 1}.`),
        step('M1', `${sum}`, `The total of the ${n} ${c.p1} scores on the graph.`),
        step('A1', `${dec(total)} ${MINUS} ${sum} = ${dec(total.sub(sum))}`, `The ${c.p2} score is not needed.`),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text);
    const n = v.pts.length;
    // Count again by sorting the points rather than filtering.
    const byX = [...v.pts].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    if (!H(v)) {
      if (v.level === 'foundational') {
        const first = byX.findIndex(([x]) => x > v.a);
        const right = first < 0 ? [] : byX.slice(first);
        return got[0] === String(right.length) && got[1] === String(right.filter(([, y]) => y > v.b).length) ? [] : ['counts'];
      }
      if (v.level === 'core') {
        let above = 0;
        for (const [x, y] of byX) if (y - x > 0) above++;
        return got[0] === frac(Q.of(above, n)) && got[1] === String(byX[n - 1][1]) ? [] : ['core'];
      }
      const ok = byX.every(([x, y]) => x <= v.a || y > v.b);
      return got[0].startsWith(ok ? 'Yes' : 'No') ? [] : ['claim'];
    }
    if (v.level === 'foundational') {
      const [sx, sy] = byX.reduce(([a, b], [x, y]) => [a + x, b + y], [0, 0]);
      return got[0] === `${dec(Q.of(sx, n))} and ${dec(Q.of(sy, n))}` ? [] : ['means'];
    }
    if (v.level === 'core') return got[0] === `${dec(Q.of(byX.filter(([x, y]) => y > x + 10).length * 100, n))}%` ? [] : ['pct'];
    const x = Q.of(got[0]);
    return mean([...byX.map((p) => p[0]), x.toInt()]).eq(Q.of(v.a, 10)) ? [] : ['new mark'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.ctx}|${v.pts.map((p) => p.join(':')).join(',')}|${v.a}|${v.b}`,
});
