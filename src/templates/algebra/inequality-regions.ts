import { defineTemplate, type Mistake } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text } from '../../engine/blocks';
import { ensure, fracTex, polyTex, Reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { evaluate } from '../../engine/evaluate';

/**
 * Regions defined by three linear inequalities (Higher, A22). The region is a
 * triangle with whole-number corners: one side horizontal or vertical, two
 * sloping with gradient ±1, ±2 or ±½. Practice: the region is shaded and the
 * lines labelled; write down the inequalities, then count the points with
 * integer coordinates in it. Apply: the lines are drawn but not shaded, and
 * some inequalities are strict; count the integer points that satisfy all
 * three. Extend: the region is shaded but the lines are not labelled, so each
 * equation has to be found from the grid first.
 *
 * check() reads the inequalities shown back with evaluate() and compares them,
 * point by point, with a test for being inside the triangle made from cross
 * products of its corners; counts are re-made the same way.
 */
type Op = '<' | '<=' | '>' | '>=';
type Pt = [number, number];
/** Ax + By = C, whole numbers with no common factor. */
interface Line {
  A: number;
  B: number;
  C: number;
}
interface V {
  level: 'foundational' | 'core' | 'stretch';
  /** Corners of the triangle; side i joins corner i to corner i + 1. */
  T: [Pt, Pt, Pt];
  /** Strict inequality for side i (Apply). */
  strict: [boolean, boolean, boolean];
  /** The order the inequalities are listed in. */
  order: [number, number, number];
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

const TEX: Record<Op, string> = { '<': '<', '<=': '\\leqslant', '>': '>', '>=': '\\geqslant' };
const flip = (op: Op): Op => (op === '<' ? '>' : op === '<=' ? '>=' : op === '>' ? '<' : '<=');
const holds = (l: number, op: Op, r: number) => (op === '<' ? l < r : op === '<=' ? l <= r : op === '>' ? l > r : l >= r);
const pt = ([x, y]: Pt) => `(${x}, ${y})`.replace(/-/g, '−');

/** The line through two points, as Ax + By = C. */
function through(P: Pt, Q: Pt): Line {
  let A = Q[1] - P[1];
  let B = P[0] - Q[0];
  const g = gcdInt(Math.abs(A), Math.abs(B)) || 1;
  A /= g;
  B /= g;
  return { A, B, C: A * P[0] + B * P[1] };
}
/** Side i of the triangle, and the inequality the triangle satisfies for it. */
function side(v: V, i: number, strict = v.level === 'core' && v.strict[i]): { line: Line; op: Op } {
  const line = through(v.T[i], v.T[(i + 1) % 3]);
  const [x, y] = v.T[(i + 2) % 3];
  const inside = line.A * x + line.B * y - line.C > 0;
  return { line, op: inside ? (strict ? '>' : '>=') : strict ? '<' : '<=' };
}
/** The inequality written as on a paper: x ⩾ 1, y < 2x + 1, x + y ⩽ 6, x + 2y ⩽ 10. */
function ineqTex({ line, op }: { line: Line; op: Op }, rel: (op: Op) => string = (o) => TEX[o]): string {
  let { A, B, C } = line;
  let o = op;
  if (B === 0 || A === 0) {
    const [k, c, name] = B === 0 ? [A, C, 'x'] : [B, C, 'y'];
    if (k < 0) o = flip(o);
    return `${name} ${rel(o)} ${c / k}`;
  }
  // y on the left when the gradient is a whole number other than −1.
  if (Math.abs(B) === 1 && A !== B) {
    if (B < 0) o = flip(o);
    return `y ${rel(o)} ${polyTex([-A / B, C / B])}`;
  }
  // Gradient ½: 2y ⩾ x + 3 rather than x − 2y ⩽ −3.
  if (Math.abs(B) === 2 && Math.sign(A) !== Math.sign(B)) {
    if (B < 0) o = flip(o);
    return `2y ${rel(o)} ${polyTex([-A * Math.sign(B), C * Math.sign(B)])}`;
  }
  if (A < 0) {
    [A, B, C] = [-A, -B, -C];
    o = flip(o);
  }
  return `${A === 1 ? '' : A}x ${B < 0 ? '-' : '+'} ${Math.abs(B) === 1 ? '' : Math.abs(B)}y ${rel(o)} ${C}`;
}
const lineLabel = (line: Line) => ineqTex({ line, op: '<=' }, () => '=').replace(/-/g, '−');
/** Inside or on the triangle, by cross products; onEdge says which sides a point lies on. */
function where(v: V, [x, y]: Pt): { inside: boolean; onEdge: boolean[] } {
  const cross = (i: number) => {
    const [a, b] = [v.T[i], v.T[(i + 1) % 3]];
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  };
  const c = [cross(0), cross(1), cross(2)];
  const inside = c.every((k) => k >= 0) || c.every((k) => k <= 0);
  return { inside, onEdge: c.map((k) => k === 0) };
}
function countPoints(v: V, mode: 'given' | 'all-closed' | 'all-open'): number {
  let n = 0;
  for (let x = v.x0 - 5; x <= v.x1 + 5; x++)
    for (let y = v.y0 - 5; y <= v.y1 + 5; y++) {
      const w = where(v, [x, y]);
      if (!w.inside) continue;
      const excluded = w.onEdge.some((e, i) => e && (mode === 'all-open' || (mode === 'given' && v.level === 'core' && v.strict[i])));
      if (!excluded) n++;
    }
  return n;
}
const listed = (v: V) => v.order.map((i) => side(v, i));
const answerList = (v: V) => listed(v).map((s) => `$${ineqTex(s)}$`).join(', ');

export default defineTemplate<V>({
  id: 'alg-inequality-regions',
  title: 'Regions and inequalities',
  strand: 'Algebra',
  subtopic: 'Inequalities',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'non-calc',

  generate({ rng, level }) {
    // Many random triangles are rejected, so keep drawing from the same stream.
    for (let tries = 0; ; tries++) {
      try {
        return generateOnce(rng, level);
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 80) throw e;
      }
    }
  },

  validate(v) {
    const [a, b, c] = v.T;
    const area2 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return area2 !== 0 ? [] : ['a real triangle'];
  },

  render(v) {
    const shaded = v.level !== 'core';
    const paths: { points: [number, number][]; closed?: boolean; shaded?: boolean; label?: string; labelAt?: [number, number] }[] = [];
    if (shaded) paths.push({ points: v.T, closed: true, shaded: true });
    const lines = [0, 1, 2].map((i) => side(v, i).line);
    const placed: Box[] = [];
    for (const line of lines) {
      const seg = clip(v, line);
      const label = v.level === 'stretch' ? undefined : lineLabel(line);
      paths.push({ points: seg, label, labelAt: label ? labelSpot(v, line, label, lines, placed) : undefined });
    }
    if (shaded) paths.push({ points: [[(v.T[0][0] + v.T[1][0] + v.T[2][0]) / 3, (v.T[0][1] + v.T[1][1] + v.T[2][1]) / 3]], label: 'R' });
    const grid = diagram({ type: 'grid', x: [v.x0, v.x1], y: [v.y0, v.y1], square: true, paths });
    if (v.level === 'foundational') {
      return {
        stem: [text('The region $R$ is shaded on the grid.'), grid],
        parts: [
          part('a', 3, text('Write down the three inequalities that define the region $R$.'), text('Points on the edges of $R$ are in the region.')),
          part('b', 2, text('Find the number of points with integer coordinates that lie in $R$, including its edges.')),
        ],
      };
    }
    if (v.level === 'core') {
      const ins = listed(v).map((s) => `$${ineqTex(s)}$`);
      return {
        stem: [text('Three straight lines are drawn on the grid.'), grid, text('$x$ and $y$ are integers such that'), text(`${ins[0]}, ${ins[1]} and ${ins[2]}`)],
        parts: [single(3, text('How many points $(x, y)$ satisfy all three inequalities?'))],
      };
    }
    return {
      stem: [text('The region $R$ is shaded on the grid.'), grid],
      parts: [single(4, text('Find the three inequalities that define the region $R$.'), text('Points on the edges of $R$ are in the region.'))],
    };
  },

  answer(v) {
    if (v.level === 'foundational') return [{ text: answerList(v) }, { text: String(countPoints(v, 'given')) }];
    if (v.level === 'core') return [{ text: String(countPoints(v, 'given')) }];
    return [{ text: answerList(v) }];
  },

  markScheme(v) {
    const ss = listed(v);
    const sideNote = (s: { line: Line; op: Op }) => `R is on one side of the line ${lineLabel(s.line)}. Test a point inside R: it must make the inequality true.`;
    const pts: string[] = [];
    for (let y = v.y1; y >= v.y0; y--)
      for (let x = v.x0; x <= v.x1; x++) {
        const w = where(v, [x, y]);
        if (w.inside && !w.onEdge.some((e, i) => e && v.level === 'core' && v.strict[i])) pts.push(pt([x, y]));
      }
    const n = countPoints(v, 'given');
    if (v.level === 'foundational') {
      return [
        ss.map((s) => step('B1', `$${ineqTex(s)}$`, sideNote(s))),
        [step('M1', pts.join(', '), 'List the points row by row, including those on the edges.'), step('A1', String(n), 'Count them.')],
      ];
    }
    if (v.level === 'core') {
      const strictOnes = ss.filter((s) => s.op === '<' || s.op === '>').map((s) => `$${ineqTex(s)}$`);
      return [
        [
          step('P1', `The triangle with corners ${v.T.map(pt).join(', ')}`, 'Each inequality is one side of a line: test a point such as (0, 0) to see which side. The region is where all three overlap.'),
          step('P1', pts.join(', '), `Points on a line with < or > are not included${strictOnes.length ? ` (${strictOnes.join(' and ')})` : ''}; points on a line with ⩽ or ⩾ are.`),
          step('A1', String(n), 'Count the points.'),
        ],
      ];
    }
    const steps = ss.map((s) => {
      const { line } = s;
      const eq = lineLabel(line);
      const how =
        line.A === 0 || line.B === 0
          ? `A ${line.A === 0 ? 'horizontal' : 'vertical'} line: read where it crosses the ${line.A === 0 ? 'y' : 'x'}-axis.`
          : `Gradient = change in y ÷ change in x = $${fracTex(Q.of(-line.A, line.B))}$. Then read where the line crosses the y-axis.`;
      return step('M1', eq, how);
    });
    return [[...steps, step('A1', answerList(v), 'Use ⩽ or ⩾, as the edges are included. Test a point inside R to get each sign the right way round.')]];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    const n = countPoints(v, 'given');
    if (v.level === 'foundational') {
      out.push({ part: 1, value: countPoints(v, 'all-open'), say: 'The question includes the points on the edges of $R$. Count those too, including the corners.' });
    }
    if (v.level === 'core') {
      const closed = countPoints(v, 'all-closed');
      const open = countPoints(v, 'all-open');
      if (closed !== n) out.push({ value: closed, say: 'Check the points on the lines: with $<$ or $>$ a point on that line does not satisfy the inequality.' });
      if (open !== n) out.push({ value: open, say: 'Check the points on the lines: with $\\leqslant$ or $\\geqslant$ a point on that line does satisfy the inequality.' });
    }
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    // Count again by testing each inequality as written.
    const ss = listed(v);
    const sat = (x: number, y: number) => ss.every(({ line, op }) => holds(line.A * x + line.B * y, op, line.C));
    let n = 0;
    for (let x = -30; x <= 30; x++) for (let y = -30; y <= 30; y++) if (sat(x, y)) n++;
    if (v.level !== 'stretch' && answers[answers.length - 1].text !== String(n)) p.push(`count ${n}`);
    if (v.level === 'core') return p;
    // Read the written inequalities back and compare with the triangle, quarter-unit by quarter-unit.
    const parts = answers[0].text.split('$, $').map((s) => s.replace(/\$/g, ''));
    if (parts.length !== 3) return [...p, 'three inequalities'];
    const tests = parts.map((s) => {
      const m = /^(.*) (\\leqslant|\\geqslant|<|>) (.*)$/.exec(s);
      if (!m) return null;
      const op: Op = m[2] === '\\leqslant' ? '<=' : m[2] === '\\geqslant' ? '>=' : (m[2] as Op);
      return (x: number, y: number) => holds(evaluate(m[1], { x, y }), op, evaluate(m[3], { x, y }));
    });
    if (tests.some((t) => !t)) return [...p, 'format'];
    for (let i = 4 * (v.x0 - 2); i <= 4 * (v.x1 + 2); i++)
      for (let j = 4 * (v.y0 - 2); j <= 4 * (v.y1 + 2); j++) {
        const [x, y] = [i / 4, j / 4];
        if (tests.every((t) => t!(x, y)) !== where(v, [x, y]).inside) return [...p, `disagrees at (${x}, ${y})`];
      }
    return p;
  },

  key: (v) => `${v.level}|${v.T}|${v.level === 'core' ? v.strict : ''}`,
});

/** The part of a line inside the grid. */
function clip(v: V, { A, B, C }: Line): [number, number][] {
  const pts: [number, number][] = [];
  const add = (x: number, y: number) => {
    if (x >= v.x0 - 1e-9 && x <= v.x1 + 1e-9 && y >= v.y0 - 1e-9 && y <= v.y1 + 1e-9 && !pts.some(([a, b]) => Math.abs(a - x) < 1e-9 && Math.abs(b - y) < 1e-9)) pts.push([x, y]);
  };
  if (B !== 0) {
    add(v.x0, (C - A * v.x0) / B);
    add(v.x1, (C - A * v.x1) / B);
  }
  if (A !== 0) {
    add((C - B * v.y0) / A, v.y0);
    add((C - B * v.y1) / A, v.y1);
  }
  return pts.slice(0, 2);
}
/** A label's box in grid units: centre and half-sizes. */
interface Box {
  x: number;
  y: number;
  hw: number;
  hh: number;
}
/**
 * A place for a line's label: beside the line, clear of the other lines, the
 * axes and their numbers, the region and the labels already placed. Tries
 * points along the line, furthest from R first, on either side of it.
 */
function labelSpot(v: V, line: Line, label: string, lines: Line[], placed: Box[]): [number, number] {
  const scale = 340 / (v.x1 - v.x0); // pixels per unit, as the square grid is drawn
  const hw = (label.length * 7.2) / 2 / scale + 0.1;
  const hh = 9 / scale;
  const g: Pt = [(v.T[0][0] + v.T[1][0] + v.T[2][0]) / 3, (v.T[0][1] + v.T[1][1] + v.T[2][1]) / 3];
  const seg = clip(v, line);
  const [far, near] = Math.hypot(seg[0][0] - g[0], seg[0][1] - g[1]) >= Math.hypot(seg[1][0] - g[0], seg[1][1] - g[1]) ? [seg[0], seg[1]] : [seg[1], seg[0]];
  const len = Math.hypot(line.A, line.B);
  const [nx, ny] = [line.A / len, line.B / len];
  const corners = (b: Box): Pt[] => [[b.x - b.hw, b.y - b.hh], [b.x + b.hw, b.y - b.hh], [b.x + b.hw, b.y + b.hh], [b.x - b.hw, b.y + b.hh]];
  const crosses = (b: Box, l: Line) => {
    const sides = corners(b).map(([x, y]) => Math.sign(l.A * x + l.B * y - l.C));
    return sides.some((k) => k > 0) && sides.some((k) => k < 0);
  };
  const overlap = (a: Box, b: Box) => Math.abs(a.x - b.x) < a.hw + b.hw && Math.abs(a.y - b.y) < a.hh + b.hh;
  const ok = (b: Box) =>
    b.x - b.hw > v.x0 + 0.05 &&
    b.x + b.hw < v.x1 - 0.05 &&
    b.y - b.hh > v.y0 + 0.05 &&
    b.y + b.hh < v.y1 - 0.05 &&
    lines.every((l) => !crosses(b, l)) &&
    // The axes and their numbers (below the x-axis, left of the y-axis).
    !overlap(b, { x: (v.x0 + v.x1) / 2, y: -8 / scale, hw: (v.x1 - v.x0) / 2, hh: 12 / scale }) &&
    !overlap(b, { x: -12 / scale, y: (v.y0 + v.y1) / 2, hw: 16 / scale, hh: (v.y1 - v.y0) / 2 }) &&
    corners(b).every((c) => !where(v, c).inside) &&
    !where(v, [b.x, b.y]).inside &&
    placed.every((o) => !overlap(b, o));
  for (const t of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9])
    for (const off of [1, -1])
      for (const dist of [0.15, 0.45]) {
        const at: Pt = [far[0] + t * (near[0] - far[0]), far[1] + t * (near[1] - far[1])];
        // Off the line far enough that the box clears it.
        const push = dist + Math.abs(nx) * hw + Math.abs(ny) * hh;
        const b: Box = { x: at[0] + off * nx * push, y: at[1] + off * ny * push, hw, hh };
        if (ok(b)) {
          placed.push(b);
          return [b.x, b.y];
        }
      }
  const b: Box = { x: far[0] + 0.15 * (near[0] - far[0]) + nx * 0.6, y: far[1] + 0.15 * (near[1] - far[1]) + ny * 0.6, hw, hh };
  placed.push(b);
  return [Math.min(v.x1 - hw, Math.max(v.x0 + hw, b.x)), Math.min(v.y1 - hh, Math.max(v.y0 + hh, b.y))];
}

function generateOnce(rng: Rng, level: V['level']): V {
  const GRADS: [number, number][] = [[1, 1], [2, 1], [-1, 1], [-2, 1], [1, 2], [-1, 2]];
  const [g2, g3] = rng.sample(GRADS, 2);
  const P: Pt = [rng.int(0, 6), rng.int(0, 6)];
  const flat = rng.chance(0.5); // the third side horizontal (y = a) or vertical (x = a)
  const d = rng.int(2, 6) * (rng.chance(0.5) ? 1 : -1);
  const meet = ([n, dd]: [number, number]): Pt => {
    // From P along gradient n/dd to the third side.
    if (flat) {
      const dx = (d * dd) / n;
      ensure(Number.isInteger(dx), 'a whole-number corner');
      return [P[0] + dx, P[1] + d];
    }
    const dy = (d * n) / dd;
    ensure(Number.isInteger(dy), 'a whole-number corner');
    return [P[0] + d, P[1] + dy];
  };
  const Q = meet(g2);
  const R = meet(g3);
  ensure(Q[0] !== R[0] || Q[1] !== R[1], 'a real triangle');
  const T: [Pt, Pt, Pt] = [P, Q, R];
  const xs = T.map((t) => t[0]);
  const ys = T.map((t) => t[1]);
  const x0 = Math.min(0, ...xs) - 1;
  const x1 = Math.max(Math.max(...xs) + 1, x0 + 8); // at least 8 squares each way, for room to label the lines
  const y0 = Math.min(0, ...ys) - 1;
  const y1 = Math.max(Math.max(...ys) + 1, y0 + 8);
  ensure(x1 - x0 <= 11 && y1 - y0 <= 11 && x0 >= -4 && y0 >= -4, 'a grid that fits');
  const strict: [boolean, boolean, boolean] = [rng.chance(0.5), rng.chance(0.5), rng.chance(0.5)];
  const v: V = { level, T, strict, order: rng.shuffle([0, 1, 2]) as [number, number, number], x0, x1, y0, y1 };
  if (level === 'core') ensure(strict.some((s) => s) && strict.some((s) => !s), 'some strict, some not');
  const n = countPoints(v, 'given');
  ensure(n >= 3 && n <= (level === 'core' ? 10 : 12), 'a countable number of points');
  if (level === 'foundational') ensure(countPoints(v, 'all-open') > 0, 'some points inside');
  return v;
}
