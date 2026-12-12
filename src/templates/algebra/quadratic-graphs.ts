import { defineTemplate, type Mistake, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, step, text } from '../../engine/blocks';
import { ensure, polyTex, Reject, roundFloatDp } from '../../engine/format';

/**
 * Reading a drawn quadratic graph y = x² + bx + c = (x − h)² + q: where it
 * crosses the axes, its turning point, and solving equations with it by
 * drawing a line. Foundation curves cross the grid lines at whole numbers:
 * Practice reads the y-intercept, roots and turning point; Apply solves
 * x² + bx + c = k with the line y = k; Extend first rearranges an equation
 * such as x² − 2x − 7 = 0 into x² − 2x − 3 = 4. Higher curves have roots that
 * must be estimated (to 1 decimal place, within 0.1), use a sloping line
 * y = mx + n to solve a different quadratic, and (Extend) find b and c from
 * the graph alone. check() substitutes every answer into the curve, and for
 * estimates looks for a sign change within 0.1.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  h: number; // turning point (h, q)
  q: number;
  w: number; // the curve is drawn for h − w ⩽ x ⩽ h + w
  k: number; // a horizontal line y = k
  m: number; // a sloping line y = mx + n
  n: number;
}

const coeffs = (v: V): [number, number, number] => [1, -2 * v.h, v.h * v.h + v.q];
const f = (v: V, x: number) => (x - v.h) ** 2 + v.q;
const eqTex = (v: V) => polyTex(coeffs(v));
const ymin = (v: V) => Math.min(v.q, 0) - 1;
const ymax = (v: V) => v.w * v.w + v.q;
const pt = (x: number, y: number) => `$(${x}, ${y})$`;
/** Solutions of (x − h)² + q = mx + n, in order. */
function meet(v: V, m: number, n: number): number[] {
  // x² − (2h + m)x + h² + q − n = 0
  const B = -(2 * v.h + m);
  const C = v.h * v.h + v.q - n;
  const D = B * B - 4 * C;
  if (D < 0) return [];
  return [(-B - Math.sqrt(D)) / 2, (-B + Math.sqrt(D)) / 2];
}
const isInt = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
/** An estimate to 1 d.p. (or a whole number), never on a rounding boundary. */
function est(x: number): string {
  if (isInt(x)) return String(Math.round(x));
  ensure(Math.abs(x) > 0.15, 'not next to zero');
  const r = roundFloatDp(x, 1);
  const frac = Math.abs(x * 10 - Math.floor(x * 10) - 0.5);
  ensure(frac > 0.15, 'clear of a rounding boundary');
  return r;
}
const estimates = (xs: number[]) => `$x = ${est(xs[0])}$ or $x = ${est(xs[1])}$ (±0.1)`;
const exact = (xs: number[]) => `$x = ${Math.round(xs[0])}$ or $x = ${Math.round(xs[1])}$`;
const onGrid = (v: V, xs: number[], m: number, n: number) => xs.length === 2 && xs.every((x) => x > v.h - v.w + 0.2 && x < v.h + v.w - 0.2 && m * x + n > ymin(v) && m * x + n < ymax(v));
/** Higher: the quadratic solved with the line y = mx + n. */
const lineEq = (v: V) => polyTex([1, -2 * v.h - v.m, v.h * v.h + v.q - v.n]);
const lineTex = (v: V) => `y = ${polyTex([v.m, v.n])}`;
/** Foundation Extend and Higher Practice (c): the quadratic solved with the line y = k. */
const shiftedEq = (v: V) => polyTex([1, -2 * v.h, v.h * v.h + v.q - v.k]);
const higher = (v: V) => v.tier === 'H';

export default defineTemplate<V>({
  id: 'alg-quadratic-graphs',
  title: 'Using quadratic graphs',
  strand: 'Algebra',
  subtopic: 'Quadratic graphs',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'either',

  generate({ rng, level, tier }) {
    // Many random curves are rejected, so keep drawing from the same stream.
    for (let tries = 0; ; tries++) {
      try {
        return generateOnce(rng, level, tier);
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 80) throw e;
      }
    }
  },

  validate(v) {
    return v.q < 0 && v.w > 0 ? [] : ['the curve must cross the x-axis'];
  },

  render(v) {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 20 * v.w; i++) {
      const x = v.h - v.w + i / 10;
      pts.push([x, f(v, x)]);
    }
    const range = ymax(v) - ymin(v);
    const grid = diagram({
      type: 'grid',
      x: [v.h - v.w, v.h + v.w],
      y: [ymin(v), ymax(v)],
      yLabelEvery: range > 14 ? 2 : 1,
      paths: [{ points: pts, label: higher(v) && v.level === 'stretch' ? undefined : `y = ${eqTex(v).replace(/\^2/g, '²').replace(/-/g, '−')}`, labelAt: [v.h, ymax(v) - range / 12] }],
    });
    const intro = higher(v) && v.level === 'stretch' ? text('The grid shows the graph of a curve with an equation of the form $y = x^2 + bx + c$') : text(`The grid shows the graph of $y = ${eqTex(v)}$`);
    const stem = [intro, grid];
    const tp = (marks: number) => part('a', marks, text('Write down the coordinates of the turning point of the graph.'));
    if (!higher(v)) {
      if (v.level === 'foundational') {
        return {
          stem,
          parts: [
            part('a', 1, text('Write down the coordinates of the point where the graph crosses the $y$-axis.')),
            part('b', 2, text(`Use the graph to write down the solutions of $${eqTex(v)} = 0$`)),
            part('c', 1, text('Write down the coordinates of the turning point of the graph.')),
          ],
        };
      }
      if (v.level === 'core') return { stem, parts: [tp(1), part('b', 2, text(`Use the graph to solve $${eqTex(v)} = ${v.k}$`))] };
      return {
        stem,
        parts: [part('a', 3, text(`Use the graph to solve $${shiftedEq(v)} = 0$`)), part('b', 1, text(`The equation $${eqTex(v)} = p$ has exactly one solution.`), text('Write down the value of $p$.'))],
      };
    }
    const byLine = (label: string) => part(label, 3, text(`By drawing a suitable straight line on the grid, find estimates for the solutions of $${lineEq(v)} = 0$`));
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [tp(1), part('b', 2, text(`Use the graph to find estimates for the solutions of $${eqTex(v)} = 0$`)), part('c', 2, text(`Use the graph to find estimates for the solutions of $${shiftedEq(v)} = 0$`))],
      };
    }
    if (v.level === 'core') return { stem, parts: [tp(1), byLine('b')] };
    return { stem, parts: [part('a', 3, text('Find the value of $b$ and the value of $c$.')), byLine('b')] };
  },

  answer(v) {
    const roots = meet(v, 0, 0);
    const atK = meet(v, 0, v.k);
    const tp = { text: pt(v.h, v.q) };
    if (!higher(v)) {
      if (v.level === 'foundational') return [{ text: pt(0, coeffs(v)[2]) }, { text: exact(roots) }, tp];
      if (v.level === 'core') return [tp, { text: exact(atK) }];
      return [{ text: exact(atK) }, { text: `$p = ${v.q}$` }];
    }
    const viaLine = { text: estimates(meet(v, v.m, v.n)) };
    if (v.level === 'foundational') return [tp, { text: estimates(roots) }, { text: estimates(atK) }];
    if (v.level === 'core') return [tp, viaLine];
    const [, b, c] = coeffs(v);
    return [{ text: `$b = ${b}$, $c = ${c}$` }, viaLine];
  },

  markScheme(v) {
    const roots = meet(v, 0, 0);
    const atK = meet(v, 0, v.k);
    const tp = [step('B1', pt(v.h, v.q), 'The turning point is the lowest point of the curve. The curve is symmetrical about the line through it.')];
    const kLine = (sol: number[], code: 'A1', estimate: boolean) => [
      step('M1', `Draw the line $y = ${v.k}$`, `Read across from ${v.k} on the y-axis to the curve, both sides.`.replace(/-(\d)/g, '−$1')),
      step(code, estimate ? estimates(sol) : exact(sol), 'Read down to the x-axis at each crossing point.'),
    ];
    const shift = step('M1', `$${shiftedEq(v)} = 0$ is $${eqTex(v)} = ${v.k}$`, `Make the left-hand side match the equation of the curve: ${v.k >= 0 ? `add ${v.k} to` : `subtract ${-v.k} from`} both sides.`);
    if (!higher(v)) {
      const c = coeffs(v)[2];
      if (v.level === 'foundational') {
        return [
          [step('B1', pt(0, c), 'The curve crosses the y-axis where x = 0.')],
          [step('B1', `$x = ${Math.round(roots[0])}$`, 'The solutions of … = 0 are where the curve crosses the x-axis, because y = 0 there.'), step('B1', `$x = ${Math.round(roots[1])}$`, 'There are two crossing points, so two solutions.')],
          tp,
        ];
      }
      if (v.level === 'core') return [tp, kLine(atK, 'A1', false)];
      return [[shift, ...kLine(atK, 'A1', false)], [step('B1', `$p = ${v.q}$`, `The line y = p touches the curve once only at the turning point, (${v.h}, ${v.q}).`.replace(/-(\d)/g, '−$1'))]];
    }
    const meets = meet(v, v.m, v.n);
    const line = [
      step('M1', `$${eqTex(v)} = ${polyTex([v.m, v.n])}$`, `Rearrange so that one side is the equation of the curve, $${eqTex(v)}$: what is left is the line.`),
      step('M1', `Draw the line $${lineTex(v)}$`, `Plot two points on it, e.g. (0, ${v.n}) and (1, ${v.m + v.n}), and join them.`.replace(/-(\d)/g, '−$1')),
      step('A1', estimates(meets), 'Read the x-coordinates where the line crosses the curve.'),
    ];
    if (v.level === 'foundational') {
      return [tp, [step('M1', 'Read where the curve crosses the $x$-axis.', 'y = 0 on the x-axis.'), step('A1', estimates(roots), 'Estimates within 0.1 of these are fine.')], [step('M1', `$${shiftedEq(v)} = 0$ is $${eqTex(v)} = ${v.k}$; draw $y = ${v.k}$`, 'Make the left-hand side the equation of the curve, then draw the line for the right-hand side.'), step('A1', estimates(atK), 'Read down to the x-axis at each crossing point.')]];
    }
    if (v.level === 'core') return [tp, line];
    const [, b, c] = coeffs(v);
    return [
      [
        step('M1', `The curve crosses the $x$-axis at $x = ${Math.round(roots[0])}$ and $x = ${Math.round(roots[1])}$`, 'Read the roots from the graph.'),
        step('M1', `$y = (x ${-Math.round(roots[0]) < 0 ? '-' : '+'} ${Math.abs(Math.round(roots[0]))})(x ${-Math.round(roots[1]) < 0 ? '-' : '+'} ${Math.abs(Math.round(roots[1]))})$`.replace('+ 0)', ')').replace('- 0)', ')'), 'A root at x = r gives a factor (x − r).'),
        step('A1', `$y = ${eqTex(v)}$, so $b = ${b}$, $c = ${c}$`, `Expand the brackets. Check: the curve crosses the y-axis at ${c}.`.replace(/-(\d)/g, '−$1')),
      ],
      line,
    ];
  },

  mistakes(v) {
    const roots = meet(v, 0, 0).map(Math.round);
    const c = coeffs(v)[2];
    const out: Mistake[] = [];
    const tpPart = higher(v) ? (v.level === 'stretch' ? -1 : 0) : v.level === 'core' ? 0 : v.level === 'foundational' ? 2 : -1;
    if (tpPart >= 0) out.push({ part: tpPart, value: [0, c], say: 'That is where the curve crosses the $y$-axis. The turning point is the lowest point of the curve.' });
    if (higher(v)) {
      if (v.level === 'stretch') {
        const [, b] = coeffs(v);
        out.push({ value: [-b, c], say: 'Check the sign of $b$: a root at $x = r$ gives the factor $(x - r)$.' });
        out.push({ value: [roots[0], roots[1]], say: 'Those are the roots, where the curve crosses the $x$-axis. Use them to write the equation in factorised form, then expand.' });
      }
      return out;
    }
    if (v.level === 'foundational') {
      out.push({ part: 0, value: [roots[0], 0], say: 'That is where the curve crosses the $x$-axis. The $y$-axis is the vertical axis, where $x = 0$.' });
      out.push({ part: 1, value: [v.h, v.q], say: 'That is the turning point. The solutions of an equation $= 0$ are where the curve crosses the $x$-axis.' });
      return out;
    }
    const sq = (s: number) => s >= 0 && Number.isInteger(Math.sqrt(s));
    const solvePart = v.level === 'core' ? 1 : 0;
    const rootsSay =
      v.level === 'core'
        ? `Those are the solutions of $${eqTex(v)} = 0$, where the curve crosses the $x$-axis. Here the right-hand side is ${v.k}: draw the line $y = ${v.k}$.`
        : `Those are where the curve crosses the $x$-axis, the solutions of $${eqTex(v)} = 0$. This equation is different: rearrange it so the left-hand side is the equation of the curve.`;
    out.push({ part: solvePart, value: roots, say: rootsSay });
    if (v.level === 'stretch') {
      // Drawing y = −k, or y = (the constant), instead of y = k.
      for (const wrong of [-v.k, v.h * v.h + v.q - v.k]) {
        if (wrong !== v.k && sq(wrong - v.q) && wrong - v.q > 0) {
          const e = Math.sqrt(wrong - v.q);
          out.push({ value: [v.h - e, v.h + e], say: 'Check the line you drew. Rearrange the equation so the left-hand side is exactly the equation of the curve; the line is $y =$ whatever is on the right.' });
        }
      }
      out.push({ part: 1, value: c, say: 'That is where the curve crosses the $y$-axis. A horizontal line meets the curve only once at its turning point.' });
      out.push({ part: 1, value: 0, say: 'The line $y = 0$ (the $x$-axis) crosses the curve twice. Which horizontal line touches the curve just once?' });
    }
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const nums = (t: string) => (t.replace(/\(±0\.1\)/, '').match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    // The curve from its expanded coefficients, not from the turning-point form.
    const [a2, b1, c0] = coeffs(v);
    const y = (x: number) => a2 * x * x + b1 * x + c0;
    const isTp = (t: string) => {
      const [x0, y0] = nums(t);
      return y(x0) === y0 && y(x0 - 1) === y(x0 + 1) && y(x0 + 1) > y0;
    };
    /** Two exact solutions of y(x) = line(x). */
    const solves = (t: string, line: (x: number) => number) => {
      const xs = nums(t);
      return xs.length === 2 && xs[0] < xs[1] && xs.every((x) => y(x) === line(x));
    };
    /** Two estimates, each within 0.1 of a crossing: the sign of y − line changes across it. */
    const estimates = (t: string, line: (x: number) => number) => {
      const xs = nums(t);
      return xs.length === 2 && xs[0] < xs[1] && xs.every((x) => (y(x - 0.1) - line(x - 0.1)) * (y(x + 0.1) - line(x + 0.1)) < 0);
    };
    const flat = (k: number) => () => k;
    if (!higher(v)) {
      if (v.level === 'foundational') {
        const [x0, y0] = nums(answers[0].text);
        if (x0 !== 0 || y(0) !== y0) p.push('y-intercept');
        if (!solves(answers[1].text, flat(0))) p.push('roots');
        if (!isTp(answers[2].text)) p.push('turning point');
      } else if (v.level === 'core') {
        if (!isTp(answers[0].text)) p.push('turning point');
        if (!solves(answers[1].text, flat(v.k))) p.push('solutions');
      } else {
        // Solve the equation as printed, x² + bx + (c − k) = 0.
        const xs = nums(answers[0].text);
        if (xs.length !== 2 || xs.some((x) => y(x) - v.k !== 0)) p.push('solutions');
        // Exactly one solution: the discriminant of x² + bx + c − p is zero.
        const pv = nums(answers[1].text)[0];
        if (b1 * b1 - 4 * (c0 - pv) !== 0) p.push('one solution');
      }
      return p;
    }
    const line = (x: number) => v.m * x + v.n;
    if (v.level === 'foundational') {
      if (!isTp(answers[0].text)) p.push('turning point');
      if (!estimates(answers[1].text, flat(0))) p.push('roots');
      if (!estimates(answers[2].text, flat(v.k))) p.push('y = k');
      return p;
    }
    if (v.level === 'core') {
      if (!isTp(answers[0].text)) p.push('turning point');
    } else {
      const [b, c] = nums(answers[0].text);
      // The curve drawn passes through these three points.
      if (![v.h - 1, v.h, v.h + 2].every((x) => x * x + b * x + c === f(v, x))) p.push('b and c');
    }
    if (!estimates(answers[1].text, line)) p.push('line');
    return p;
  },

  key: (v) => `${v.tier}|${v.h}|${v.q}|${v.w}|${v.k}|${v.m}|${v.n}`,
});

function generateOnce(rng: Rng, level: V['level'], tier: Tier): V {
  const H = tier === 'H';
  const h = rng.int(-2, 3);
  // Foundation and Higher Extend: whole-number roots h ± d. Higher Practice and Apply: roots that must be estimated.
  const wholeRoots = !H || level === 'stretch';
  const d = rng.int(1, 3);
  const q = wholeRoots ? -d * d : -rng.pick([2, 3, 5, 6, 7, 8]);
  const reach = Math.ceil(Math.sqrt(-q));
  const w = reach + rng.int(1, 2);
  const v: V = { level, tier, h, q, w, k: 0, m: 0, n: 0 };
  ensure(h - w < 0 && h + w > 0, 'the y-axis is on the grid');
  ensure(h !== 0 && coeffs(v)[2] !== 0, 'every term present');
  ensure(ymax(v) <= 18, 'a grid that fits');
  if (!H && level === 'foundational') return v;
  // A horizontal line y = k that meets the curve twice on the grid.
  if (!H || level === 'foundational') {
    const e = rng.int(1, w - 1);
    const k = H ? rng.int(v.q + 1, ymax(v) - 2) : v.q + e * e;
    ensure(k !== 0 && coeffs(v)[2] - k !== 0 && k < ymax(v), 'a line other than the x-axis, and a constant term');
    v.k = k;
    ensure(onGrid(v, meet(v, 0, k), 0, k), 'both crossings on the grid');
    if (H) {
      meet(v, 0, k).forEach(est);
      meet(v, 0, 0).forEach(est);
      ensure(!meet(v, 0, k).every(isInt), 'estimates, not whole numbers');
    }
    return v;
  }
  v.m = rng.pick([1, 2, -1, -2]);
  v.n = rng.int(-6, 6);
  ensure(2 * v.h + v.m !== 0 && v.h * v.h + v.q - v.n !== 0, 'every term present');
  const xs = meet(v, v.m, v.n);
  ensure(onGrid(v, xs, v.m, v.n) && xs[1] - xs[0] > 1, 'two crossings on the grid');
  xs.forEach(est);
  return v;
}
