import { defineTemplate, type Mistake } from '../../engine/types';
import { diagram, part, step, text } from '../../engine/blocks';
import { dec } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Rates of change and areas from curved graphs (A15): a curve such as the
 * velocity of a car, the temperature of a cup of tea or the depth of a
 * tank, drawn on a grid.
 *
 * Practice: a tangent is drawn at one point; its gradient estimates the rate
 * of change there, with units (m/s², °C per minute). Then the average rate of
 * change between two times, from a chord. Apply: estimate the area under a
 * velocity–time or flow-rate graph with trapezium strips (a distance, a
 * volume) and say whether it is an over- or underestimate. Extend: use the
 * estimate and the kind of error to decide whether a distance or volume is
 * definitely more than a given amount.
 *
 * Every curve is part of a parabola c ± a(t − h)²/m that does not turn within
 * the graph, so it bends one way only. Values used are on grid lines.
 * Different from alg-velocity-time (straight-line graphs, exact areas) and
 * alg-travel-graph (distance–time). check() integrates the curve exactly to
 * decide over or under, sums the trapezia from the curve's formula, and tests
 * that the drawn tangent touches the curve without crossing it.
 */
interface Ctx {
  intro: string;
  xLabel: string;
  yLabel: string;
  tUnit: string; // 'second'
  rateName: string; // 'the acceleration of the car'
  rateUnit: string;
  avgName: string;
  areaName?: string; // 'the distance the car travels'
  areaUnit?: string;
  shapes: Shape[];
  decide?: (D: string) => string; // stretch question
}
type Shape = 'upConcave' | 'upConvex' | 'downConvex' | 'downConcave';
const CTXS: Ctx[] = [
  {
    intro: 'The graph shows the velocity, $v$ metres per second, of a car $t$ seconds after passing a marker.',
    xLabel: 'Time t (seconds)',
    yLabel: 'Velocity v (m/s)',
    tUnit: 'second',
    rateName: 'the acceleration of the car',
    rateUnit: 'm/s²',
    avgName: 'the average acceleration of the car',
    areaName: 'the distance the car travels',
    areaUnit: 'm',
    shapes: ['upConcave', 'upConvex', 'downConvex', 'downConcave'],
    decide: (D) => `Does the car travel more than ${D} m in this time?`,
  },
  {
    intro: 'The graph shows the rate, $r$ litres per minute, at which water flows into an empty tank $t$ minutes after a pump is switched on.',
    xLabel: 'Time t (minutes)',
    yLabel: 'Rate r (litres/min)',
    tUnit: 'minute',
    rateName: '',
    rateUnit: '',
    avgName: '',
    areaName: 'the volume of water that flows into the tank',
    areaUnit: 'litres',
    shapes: ['upConcave', 'upConvex', 'downConvex', 'downConcave'],
    decide: (D) => `Is there more than ${D} litres of water in the tank at the end of this time?`,
  },
  {
    intro: 'The graph shows the temperature, $T$ °C, of a cup of tea $t$ minutes after it is made.',
    xLabel: 'Time t (minutes)',
    yLabel: 'Temperature T (°C)',
    tUnit: 'minute',
    rateName: 'the rate of change of the temperature of the tea',
    rateUnit: '°C per minute',
    avgName: 'the average rate of change of the temperature',
    shapes: ['downConvex'],
  },
  {
    intro: 'The graph shows the depth, $d$ cm, of water in a tank $t$ minutes after a tap is turned on.',
    xLabel: 'Time t (minutes)',
    yLabel: 'Depth d (cm)',
    tUnit: 'minute',
    rateName: 'the rate at which the depth of the water is changing',
    rateUnit: 'cm per minute',
    avgName: 'the average rate of change of the depth',
    shapes: ['upConcave', 'upConvex'],
  },
];

interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: number;
  s: 1 | -1; // f(t) = c + s·a(t − h)²/m
  a: number;
  h: number;
  m: number;
  c: number;
  T: number; // the graph runs from t = 0 to t = T
  yStep: number;
  t0: number; // foundational: the tangent is at t0, drawn from t0 − d to t0 + d
  d: number;
  t1: number; // foundational: the chord from t1 to t2
  t2: number;
  n: number; // core and stretch: n strips of width w from t = 0
  w: number;
  D: number; // stretch: the amount to decide about
}

const fQ = (v: V, t: number) => Q.of(v.s * v.a * (t - v.h) * (t - v.h), v.m).add(v.c);
const f = (v: V, t: number) => v.c + (v.s * v.a * (t - v.h) ** 2) / v.m;
const gradQ = (v: V, t: number) => Q.of(2 * v.s * v.a * (t - v.h), v.m);
const convex = (v: V) => v.s > 0;
/** The trapezium-rule estimate with n strips of width w. */
function trapezia(v: V): Q {
  let sum = fQ(v, 0).add(fQ(v, v.n * v.w));
  for (let i = 1; i < v.n; i++) sum = sum.add(fQ(v, i * v.w).mul(2));
  return sum.mul(Q.of(v.w, 2));
}
const yMax = (v: V) => {
  const top = Math.max(f(v, 0), f(v, v.T));
  return Math.ceil((top + 0.001) / (2 * v.yStep)) * 2 * v.yStep;
};

export default defineTemplate<V>({
  id: 'alg-curve-gradient-area',
  title: 'Gradients and areas under curves',
  strand: 'Algebra',
  subtopic: 'Non-linear graphs',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate({ rng, level }) {
    // Pick a context, then a shape, then one of the questions that fit the grid.
    return { level, ...rng.pick(rng.pick(rng.pick(plans(level)))) };
  },

  validate(v) {
    const p: string[] = [];
    // The curve does not turn between t = 0 and t = T.
    if (v.h > 0 && v.h < v.T) p.push('the curve turns on the graph');
    if (f(v, 0) < 0 || f(v, v.T) < 0) p.push('negative values');
    return p;
  },

  render(v) {
    const c = CTXS[v.ctx];
    const curve: [number, number][] = Array.from({ length: 121 }, (_, i) => (v.T * i) / 120).map((t) => [t, f(v, t)]);
    const paths: { points: [number, number][] }[] = [{ points: curve }];
    if (v.level === 'foundational') paths.push({ points: tangentEnds(v) });
    const grid = diagram({ type: 'grid', x: [0, v.T], y: [0, yMax(v)], yStep: v.yStep, yLabelEvery: 2 * v.yStep, xLabel: c.xLabel, yLabel: c.yLabel, paths });
    if (v.level === 'foundational') {
      return {
        stem: [text(c.intro), grid, text(`The straight line is the tangent to the curve at $t = ${v.t0}$`)],
        parts: [
          part('a', 2, text(`Use the tangent to find an estimate for ${c.rateName} when $t = ${v.t0}$`), text('Give the units of your answer.')),
          part('b', 2, text(`Work out ${c.avgName} between $t = ${v.t1}$ and $t = ${v.t2}$`)),
        ],
      };
    }
    const T = v.n * v.w;
    const strips = text(`Use ${v.n} strips of equal width to find an estimate for ${c.areaName} in the first ${T} ${c.tUnit}s.`);
    if (v.level === 'core') {
      return {
        stem: [text(c.intro), grid],
        parts: [part('a', 3, strips), part('b', 1, text('Is your answer to part (a) an underestimate or an overestimate?'), text('Give a reason for your answer.'))],
      };
    }
    return {
      stem: [text(c.intro), grid],
      parts: [part('a', 3, strips), part('b', 2, text(c.decide!(String(v.D)) + ' You must give a reason for your answer.'))],
    };
  },

  answer(v) {
    const c = CTXS[v.ctx];
    if (v.level === 'foundational') {
      const avg = fQ(v, v.t2).sub(fQ(v, v.t1)).div(v.t2 - v.t1);
      return [{ text: `${dec(gradQ(v, v.t0))} ${c.rateUnit}` }, { text: `${dec(avg)} ${c.rateUnit}` }];
    }
    const A = `${dec(trapezia(v))} ${c.areaUnit}`;
    const why = convex(v) ? 'Overestimate: the curve bends below the tops of the strips, so the strips cover more than the area under the curve.' : 'Underestimate: the curve bends above the tops of the strips, so the strips miss some of the area under the curve.';
    if (v.level === 'core') return [{ text: A }, { text: why }];
    const est = dec(trapezia(v));
    return [
      { text: A },
      {
        text: convex(v)
          ? `No. The estimate, ${est} ${c.areaUnit}, is less than ${v.D} ${c.areaUnit}, and it is an overestimate because the curve bends below the tops of the strips. So the true amount is less than ${v.D} ${c.areaUnit}.`
          : `Yes. The estimate, ${est} ${c.areaUnit}, is more than ${v.D} ${c.areaUnit}, and it is an underestimate because the curve bends above the tops of the strips. So the true amount is more than ${v.D} ${c.areaUnit}.`,
      },
    ];
  },

  markScheme(v) {
    const c = CTXS[v.ctx];
    if (v.level === 'foundational') {
      const [[x1, y1], [x2, y2]] = tangentEnds(v);
      const g = gradQ(v, v.t0);
      const rise = Q.of(y2).sub(Q.of(y1));
      const a = fQ(v, v.t1);
      const b = fQ(v, v.t2);
      const avg = b.sub(a).div(v.t2 - v.t1);
      return [
        [
          step('M1', `$\\frac{${dec(Q.of(y2))} - ${dec(Q.of(y1))}}{${x2} - ${x1}} = \\frac{${dec(rise)}}{${x2 - x1}}$`, `Gradient = change in ${c.yLabel.split(' ')[0].toLowerCase()} ÷ change in time. Read two points on the tangent, far apart: (${x1}, ${y1}) and (${x2}, ${y2}).`.replace(/-(\d)/g, '−$1')),
          step('A1', `${dec(g)} ${c.rateUnit}`, `${g.lt(0) ? 'The tangent slopes down, so the gradient is negative: the value is falling. ' : ''}The units are the units of the vertical axis per unit of time.`),
        ],
        [
          step('M1', `$\\frac{${dec(b)} - ${dec(a)}}{${v.t2} - ${v.t1}}$`, `The average rate of change is the gradient of the straight line (chord) joining the points on the curve at t = ${v.t1} and t = ${v.t2}.`),
          step('A1', `${dec(avg)} ${c.rateUnit}`, 'Read the values from the curve, then divide the change by the time taken.'),
        ],
      ];
    }
    const ys = Array.from({ length: v.n + 1 }, (_, i) => fQ(v, i * v.w));
    const inner = ys.slice(1, -1).map((y) => dec(y));
    const A = trapezia(v);
    const est = [
      step('M1', `At $t = ${ys.map((_, i) => i * v.w).join(', ')}$ the values are ${ys.map((y) => dec(y)).join(', ')}`, `Split the area from $t = 0$ to $t = ${v.n * v.w}$ into ${v.n} strips ${v.w} ${c.tUnit}${v.w === 1 ? '' : 's'} wide, and read the height of the curve at each edge.`),
      step('M1', `$\\frac{1}{2} \\times ${v.w} \\times (${dec(ys[0])} + ${dec(ys[v.n])} + 2(${inner.join(' + ')}))$`, `Each strip is a trapezium: $\\frac{1}{2} \\times$ width $\\times$ (sum of the parallel sides). The inside edges are shared by two strips, so count them twice.`),
      step('A1', `${dec(A)} ${c.areaUnit}`, `The area under a ${v.ctx === 0 ? 'velocity–time graph is the distance travelled' : 'flow-rate graph is the volume that has flowed'}.`),
    ];
    const reason = convex(v) ? 'The curve bends below the straight tops of the trapezia, so each strip includes a little extra area: an overestimate.' : 'The curve bends above the straight tops of the trapezia, so each strip misses a little area: an underestimate.';
    if (v.level === 'core') return [est, [step('C1', convex(v) ? 'Overestimate, with a reason' : 'Underestimate, with a reason', reason)]];
    return [
      est,
      [
        step('M1', `${convex(v) ? 'Overestimate' : 'Underestimate'}: ${convex(v) ? 'the curve is below' : 'the curve is above'} the tops of the strips`, reason),
        step('C1', `${convex(v) ? 'No' : 'Yes'}: ${dec(A)} ${convex(v) ? '<' : '>'} ${v.D}, and the true amount is ${convex(v) ? 'less' : 'more'} than the estimate`, convex(v) ? `The true amount is less than ${dec(A)}, which is already less than ${v.D}.` : `The true amount is more than ${dec(A)}, which is already more than ${v.D}.`),
      ],
    ];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    if (v.level === 'foundational') {
      const [[x1, y1], [x2, y2]] = tangentEnds(v);
      const g = gradQ(v, v.t0).toNumber();
      if (y2 !== y1) out.push({ part: 0, value: (x2 - x1) / (y2 - y1), say: 'Gradient is the change in the vertical direction divided by the change in the horizontal direction, not the other way round.' });
      if (g < 0) out.push({ part: 0, value: -g, say: 'The tangent slopes downwards, so the gradient is negative: the value is falling.' });
      out.push({ part: 0, value: f(v, v.t0) / v.t0, say: `That is the gradient of a line from the origin to the curve. Use the tangent at $t = ${v.t0}$: it shows how fast the value is changing at that moment.` });
      const a = fQ(v, v.t1);
      const b = fQ(v, v.t2);
      out.push({ part: 1, value: b.sub(a).toNumber(), say: `That is the change in value. Divide it by the time taken, ${v.t2 - v.t1} ${CTXS[v.ctx].tUnit}s.` });
      out.push({ part: 1, value: (g + gradQ(v, v.t2).toNumber()) / 2, say: 'Use the straight line joining the two points on the curve: its gradient is the average rate of change.' });
      return out;
    }
    const ys = Array.from({ length: v.n + 1 }, (_, i) => fQ(v, i * v.w));
    const A = trapezia(v);
    out.push({ part: 0, value: A.mul(2).toNumber(), say: 'The area of a trapezium is $\\frac{1}{2} \\times$ width $\\times$ (sum of the parallel sides). Check the $\\frac{1}{2}$.' });
    const left = ys.slice(0, -1).reduce((s, y) => s.add(y), Q.of(0)).mul(v.w);
    if (!left.eq(A)) out.push({ part: 0, value: left.toNumber(), say: 'Those are rectangles using the left-hand heights. Use trapezia: join the curve at each edge with a straight line.' });
    const once = ys.reduce((s, y) => s.add(y), Q.of(0)).mul(Q.of(v.w, 2));
    if (!once.eq(A)) out.push({ part: 0, value: once.toNumber(), say: 'Each inside edge is a side of two trapezia, so its height is counted twice.' });
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const num = (t: string) => Number((t.replace(/[\s ]/g, '').match(/-?\d+(\.\d+)?/) ?? ['NaN'])[0]);
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));
    if (v.level === 'foundational') {
      // A symmetric chord has the same gradient as the tangent for a parabola.
      if (!close(num(answers[0].text), (f(v, v.t0 + 0.5) - f(v, v.t0 - 0.5)) / 1)) p.push('tangent gradient');
      // The tangent drawn touches the curve at t0 and stays on one side of it.
      const [[x1, y1], [x2, y2]] = tangentEnds(v);
      const line = (t: number) => y1 + ((y2 - y1) * (t - x1)) / (x2 - x1);
      if (!close(line(v.t0), f(v, v.t0))) p.push('tangent misses the point');
      const gaps = Array.from({ length: 41 }, (_, i) => x1 + ((x2 - x1) * i) / 40).map((t) => f(v, t) - line(t));
      if (!(gaps.every((g) => g >= -1e-9) || gaps.every((g) => g <= 1e-9))) p.push('tangent crosses the curve');
      if (!close(num(answers[1].text), (f(v, v.t2) - f(v, v.t1)) / (v.t2 - v.t1))) p.push('average rate');
      return p;
    }
    // Trapezia from the curve's formula, each as a rectangle plus a triangle.
    let sum = 0;
    for (let i = 0; i < v.n; i++) {
      const [a, b] = [f(v, i * v.w), f(v, (i + 1) * v.w)];
      sum += v.w * Math.min(a, b) + (v.w * Math.abs(b - a)) / 2;
    }
    if (!close(num(answers[0].text), sum)) p.push('trapezium estimate');
    // The exact area from the antiderivative c·t + s·a(t − h)³/(3m).
    const F = (t: number) => v.c * t + (v.s * v.a * (t - v.h) ** 3) / (3 * v.m);
    const exact = F(v.n * v.w) - F(0);
    const over = sum > exact;
    const said = answers[1].text;
    if (v.level === 'core') {
      if (!said.startsWith(over ? 'Overestimate' : 'Underestimate')) p.push('over or under');
    } else {
      const yes = exact > v.D;
      if (!said.startsWith(yes ? 'Yes' : 'No')) p.push('decision');
      if (yes === over) p.push('the estimate does not settle it');
    }
    return p;
  },

  key: (v) => `${v.ctx}|${v.s}|${v.a}|${v.h}|${v.m}|${v.c}|${v.T}|${v.t0}|${v.d}|${v.t1}|${v.t2}|${v.n}|${v.w}|${v.D}`,
});

/** Foundational: the ends of the drawn tangent at t0. */
function tangentEnds(v: V): [[number, number], [number, number]] {
  const y0 = fQ(v, v.t0);
  const g = gradQ(v, v.t0);
  const a = y0.sub(g.mul(v.d));
  const b = y0.add(g.mul(v.d));
  return [
    [v.t0 - v.d, a.toNumber()],
    [v.t0 + v.d, b.toNumber()],
  ];
}


/** A curve that fits its grid: c + s·a(t − h)²/m from t = 0 to t = T, on y-lines every yStep. */
type Curve = Pick<V, 'ctx' | 's' | 'a' | 'm' | 'h' | 'c' | 'T' | 'yStep'> & { shape: Shape };
const COEFFS: [number, number][] = [[1, 4], [1, 2], [3, 4], [1, 1], [5, 4], [3, 2], [2, 1], [5, 2], [3, 1], [5, 1]];
const onLine = (y: number, step: number) => Math.abs(y / step - Math.round(y / step)) < 1e-9;
const tidy = (x: number, dp: number) => onLine(x * 10 ** dp, 1);

/** Every curve for this context over [0, T] that rises or falls by at least 4 grid lines, on at most 20 lines. */
function curves(ctx: number, T: number): Curve[] {
  const out: Curve[] = [];
  for (const shape of CTXS[ctx].shapes) {
    // Up and concave, or down and convex: the turning point is at or after T; otherwise at or before 0.
    const late = shape === 'upConcave' || shape === 'downConvex';
    const s: 1 | -1 = shape === 'upConvex' || shape === 'downConvex' ? 1 : -1;
    for (let off = 0; off <= 4; off++) {
      const h = late ? T + off : -off;
      for (const [a, m] of COEFFS) {
        const ends = [0, T].map((t) => (s * a * (t - h) ** 2) / m);
        // The lowest value: room temperature for tea, a little water already in the tank, otherwise a small whole number.
        for (const low of ctx === 2 ? [15, 16, 18, 20, 21, 22] : ctx === 3 ? [2, 3, 4, 5, 6, 8, 10, 12] : [0, 1, 2, 3, 4, 5, 6, 8, 10, 12]) {
          const c = low - Math.min(...ends);
          if (!Number.isInteger(c)) continue;
          const top = Math.max(...ends) + c;
          const yStep = [1, 2, 5, 10].find((st) => top / st <= 19);
          if (!yStep || Math.abs(ends[1] - ends[0]) < 4 * yStep || (ctx === 2 && (top < 60 || top > 95))) continue;
          out.push({ ctx, s, a, m, h, c, T, yStep, shape });
        }
      }
    }
  }
  return out;
}

type Plan = Omit<V, 'level'>;
const PLANS = new Map<V['level'], Plan[][][]>();
/** Every question for a level, grouped by context, then by shape, so each context and each of its shapes is equally likely. */
function plans(level: V['level']): Plan[][][] {
  const cached = PLANS.get(level);
  if (cached) return cached;
  const groups = new Map<number, Map<Shape, Plan[]>>();
  const add = (cv: Curve, p: Plan) => {
    const byShape = groups.get(cv.ctx) ?? groups.set(cv.ctx, new Map()).get(cv.ctx)!;
    (byShape.get(cv.shape) ?? byShape.set(cv.shape, []).get(cv.shape)!).push(p);
  };
  const blank = { t0: 0, d: 0, t1: 0, t2: 0, n: 0, w: 0, D: 0 };
  if (level === 'foundational') {
    for (const ctx of [0, 2, 3]) {
      for (const T of [6, 8, 10]) {
        for (const cv of curves(ctx, T)) {
          const { shape, ...rest } = cv;
          const v = { level, ...rest, ...blank } as V;
          const top = yMax(v);
          const ok = (y: number) => onLine(y, cv.yStep) && y >= 0 && y <= top;
          // Tangents: the point and both ends of the drawn line on grid crossings, at least 2 units each side.
          for (let t0 = 1; t0 < T; t0++) {
            const g = gradQ(v, t0).toNumber();
            if (g === 0 || !tidy(g, 2) || !ok(f(v, t0))) continue;
            const d = [3, 2].find((dd) => t0 - dd >= 0 && t0 + dd <= T && ok(f(v, t0) - g * dd) && ok(f(v, t0) + g * dd));
            if (!d) continue;
            // Chords: two times at least 2 apart with values on grid lines and a tidy average rate.
            for (let t1 = 0; t1 <= T - 2; t1++) {
              for (let t2 = t1 + 2; t2 <= T; t2++) {
                const avg = (f(v, t2) - f(v, t1)) / (t2 - t1);
                if (!ok(f(v, t1)) || !ok(f(v, t2)) || !tidy(avg, 2) || avg === 0 || (t1 === t0 - d && t2 === t0 + d)) continue;
                add(cv, { ...rest, ...blank, t0, d, t1, t2 });
              }
            }
          }
        }
      }
    }
  } else {
    for (const ctx of [0, 1]) {
      for (const [n, w] of level === 'stretch' ? [[4, 1], [4, 2]] : [[3, 1], [3, 2], [4, 1], [4, 2]]) {
        for (const cv of curves(ctx, n * w)) {
          const { shape, ...rest } = cv;
          const p: Plan = { ...rest, ...blank, n, w };
          const v = { level, ...p } as V;
          if (!Array.from({ length: n + 1 }, (_, i) => f(v, i * w)).every((y) => onLine(y, cv.yStep))) continue;
          const A = trapezia(v);
          if (!A.terminatesWithin(1)) continue;
          if (level === 'stretch') {
            // An amount the estimate settles: just below an underestimate, or just above an overestimate.
            const est = A.toNumber();
            const stepD = est > 200 ? 20 : est > 50 ? 10 : 5;
            p.D = convex(v) ? (Math.floor(est / stepD) + 1) * stepD : (Math.ceil(est / stepD) - 1) * stepD;
            if (p.D <= 0 || Math.abs(p.D - est) < 1) continue;
          }
          add(cv, p);
        }
      }
    }
  }
  const out = [...groups.values()].map((byShape) => [...byShape.values()]);
  PLANS.set(level, out);
  return out;
}
