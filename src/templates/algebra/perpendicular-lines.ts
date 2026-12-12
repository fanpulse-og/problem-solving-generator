import { defineTemplate, type Mistake, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, text } from '../../engine/blocks';
import { ensure, fracTex, linTex, Reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';

/**
 * Parallel lines (Foundation) and perpendicular lines (Higher) when the
 * equations are not given as y = mx + c, so they must be rearranged first.
 * Practice: four lines in mixed forms, which two are parallel (perpendicular)?
 * Apply: the line through a point parallel (perpendicular) to ax + by = c, and
 * where it crosses an axis. Extend: a trapezium with AB parallel to DC and C on
 * an axis (Foundation); a right angle at B with C on an axis (Higher).
 *
 * alg-straight-line already asks for the line perpendicular to y = mx + c and
 * the perpendicular bisector; these questions start from other forms and use
 * the line in a shape. check() works with direction vectors: two lines
 * ax + by = c are parallel when a₁b₂ = a₂b₁ and perpendicular when
 * a₁a₂ + b₁b₂ = 0, so no gradient is ever divided out.
 */
type Form = 'gen' | 'dy' | 'y' | 'yx';
/** ax + by = c, with a written form. */
interface Line {
  a: number;
  b: number;
  c: number;
  form: Form;
}
type Pt = [number, number];
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Practice: four lines A to D, the pair that answers (a), the line used in (b), and the point for (b). */
  lines: Line[];
  pair: [number, number];
  other: number;
  P: Pt;
  /** Apply: the line L, and which axis M crosses. */
  L: Line;
  axis: 'x' | 'y';
  /** Extend: the points A, B and D. */
  A: Pt;
  B: Pt;
  D: Pt;
}

const LETTERS = ['A', 'B', 'C', 'D'];
const grad = (l: Line) => Q.of(-l.a, l.b);
const pt = ([x, y]: Pt) => `(${x}, ${y})`.replace(/-/g, '−');
const ptQ = (x: Q, y: Q) => `$(${fracTex(x)}, ${fracTex(y)})$`;
const neg = (n: number) => (n < 0 ? `(${n})` : `${n}`);
/** "y = 3x - 2", "y = -\frac{1}{2}x + 4" */
function yTex(m: Q, k: Q): string {
  const mx = m.eq(1) ? 'x' : m.eq(-1) ? '-x' : `${fracTex(m)}x`;
  return `y = ${mx}${k.eq(0) ? '' : k.lt(0) ? ` - ${fracTex(k.neg())}` : ` + ${fracTex(k)}`}`;
}
/** The line's equation in its written form. */
function lineTex(l: Line): string {
  const s = l.b < 0 || (l.b === 0 && l.a < 0) ? -1 : 1;
  const [a, b, c] = [l.a * s, l.b * s, l.c * s];
  const yCoef = (n: number) => (n === 1 ? '' : `${n}`);
  if (l.form === 'y') return `y = ${linTex(-a, c)}`;
  if (l.form === 'yx') return `y ${a < 0 ? '-' : '+'} ${Math.abs(a) === 1 ? '' : Math.abs(a)}x = ${c}`;
  if (l.form === 'dy') return `${yCoef(b)}y = ${linTex(-a, c)}`;
  // ax + by = c with the x term positive.
  const t = a < 0 ? -1 : 1;
  const [A, B, C] = [a * t, b * t, c * t];
  return `${A === 1 ? '' : A}x ${B < 0 ? '-' : '+'} ${Math.abs(B) === 1 ? '' : Math.abs(B)}y = ${C}`;
}
/** The line with gradient m and y-intercept k (k a multiple of 1/d), in a form that suits it. */
function makeLine(rng: Rng, m: Q, k: number, forms: Form[]): Line {
  const n = Number(m.n);
  const d = Number(m.d);
  // d·y − n·x = d·k
  const l = { a: -n, b: d, c: d * k };
  const ok = forms.filter((f) => (f === 'y' || f === 'yx' ? d === 1 : f === 'dy' ? d > 1 : true));
  return { ...l, form: rng.pick(ok.length ? ok : ['gen']) };
}
const nz = (rng: Rng, lo: number, hi: number) => {
  const n = rng.int(lo, hi);
  ensure(n !== 0, 'non-zero');
  return n;
};
/** A gradient p/q that is not 0 or ±1. */
function gradient(rng: Rng): Q {
  const p = nz(rng, -4, 4);
  const q = rng.int(1, 3);
  ensure(gcdInt(Math.abs(p), q) === 1 && Math.abs(p) !== q, 'a gradient other than ±1');
  return Q.of(p, q);
}
const perp = (m: Q) => Q.of(-1).div(m);
const higher = (v: V) => v.tier === 'H';
/** Line through P with gradient m: y-intercept and x-intercept. */
const through = (m: Q, [x, y]: Pt) => Q.of(y).sub(m.mul(x));

export default defineTemplate<V>({
  id: 'alg-perpendicular-lines',
  title: 'Parallel and perpendicular lines',
  strand: 'Algebra',
  subtopic: 'Straight-line graphs',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { foundational: 'decide' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    // Many random draws are rejected, so keep drawing from the same stream.
    for (let tries = 0; ; tries++) {
      try {
        return generateOnce(rng, level, tier);
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 80) throw e;
      }
    }
  },

  validate(v) {
    if (v.level === 'stretch') return v.A[0] !== v.B[0] ? [] : ['AB vertical'];
    return [];
  },

  render(v) {
    if (v.level === 'foundational') {
      const which = higher(v) ? 'perpendicular' : 'parallel';
      const stem = [text('Here are the equations of four straight lines.'), ...v.lines.map((l, i) => text(`Line $\\mathbf{${LETTERS[i]}}$: $${lineTex(l)}$`))];
      return {
        stem,
        parts: [
          part('a', higher(v) ? 3 : 2, text(`Which two of these lines are ${which}?`), text('You must show how you get your answer.')),
          higher(v)
            ? part('b', 1, text(`Write down the gradient of a line that is perpendicular to line $\\mathbf{${LETTERS[v.other]}}$.`))
            : part('b', 2, text(`Find an equation of the line that is parallel to line $\\mathbf{${LETTERS[v.pair[0]]}}$ and passes through the point ${pt(v.P)}`)),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`The line $\\mathbf{L}$ has equation $${lineTex(v.L)}$`), text(`The line $\\mathbf{M}$ is ${higher(v) ? 'perpendicular' : 'parallel'} to $\\mathbf{L}$ and passes through the point ${pt(v.P)}`)],
        parts: [single(4, text(`Find the coordinates of the point where $\\mathbf{M}$ crosses the $${v.axis}$-axis.`))],
      };
    }
    if (higher(v)) {
      return {
        stem: [text(`$A$ is the point ${pt(v.A)} and $B$ is the point ${pt(v.B)}`), text(`$ABC$ is a triangle with a right angle at $B$.`), text(`The point $C$ lies on the $${v.axis}$-axis.`)],
        parts: [single(4, text('Find the coordinates of $C$.'))],
      };
    }
    return {
      stem: [text('$ABCD$ is a trapezium with $AB$ parallel to $DC$.'), text(`$A$ is the point ${pt(v.A)}, $B$ is the point ${pt(v.B)} and $D$ is the point ${pt(v.D)}`), text(`The point $C$ lies on the $${v.axis}$-axis.`)],
      parts: [single(4, text('Find the coordinates of $C$.'))],
    };
  },

  answer(v) {
    if (v.level === 'foundational') {
      const first = `${LETTERS[v.pair[0]]} and ${LETTERS[v.pair[1]]}`;
      if (higher(v)) return [{ text: first }, { text: `$${fracTex(perp(grad(v.lines[v.other])))}$` }];
      const m = grad(v.lines[v.pair[0]]);
      return [{ text: first }, { text: `$${yTex(m, through(m, v.P))}$` }];
    }
    if (v.level === 'core') {
      const [x, y] = coreCross(v);
      return [{ text: ptQ(x, y) }];
    }
    const [x, y] = cOf(v);
    return [{ text: ptQ(x, y) }];
  },

  markScheme(v) {
    if (v.level === 'foundational') {
      const gs = v.lines.map(grad);
      const list = gs.map((g, i) => `${LETTERS[i]}: $${fracTex(g)}$`).join(', ');
      const [i, j] = v.pair;
      const a = higher(v)
        ? [
            step('M1', `Gradients ${list}`, 'Rearrange each equation into the form y = mx + c: the gradient is m.'),
            step('M1', `$${fracTex(gs[i])} \\times ${fracTex(gs[j]).startsWith('-') ? `(${fracTex(gs[j])})` : fracTex(gs[j])} = -1$`, 'Perpendicular gradients multiply to −1.'),
            step('A1', `${LETTERS[i]} and ${LETTERS[j]}`, 'Check the other pairs: none of them multiply to −1.'),
          ]
        : [step('M1', `Gradients ${list}`, 'Rearrange each equation into the form y = mx + c: the gradient is m.'), step('A1', `${LETTERS[i]} and ${LETTERS[j]}`, 'Parallel lines have the same gradient.')];
      if (higher(v)) {
        const g = gs[v.other];
        return [a, [step('B1', `$${fracTex(perp(g))}$`, `The gradient of line ${LETTERS[v.other]} is $${fracTex(g)}$. Turn it upside down and change its sign.`)]];
      }
      const m = gs[i];
      const k = through(m, v.P);
      return [
        a,
        [step('M1', `$${v.P[1]} = ${fracTex(m)} \\times ${neg(v.P[0])} + c$`, `Parallel lines have the same gradient, $${fracTex(m)}$. Substitute the point into y = mx + c.`), step('A1', `$${yTex(m, k)}$`, `$c = ${fracTex(k)}$`)],
      ];
    }
    if (v.level === 'core') {
      const m = grad(v.L);
      const g = higher(v) ? perp(m) : m;
      const k = through(g, v.P);
      const [x, y] = coreCross(v);
      const rearr = step('M1', `$${lineTex({ ...v.L, form: 'dy' })}$, so the gradient of L is $${fracTex(m)}$`, Math.abs(v.L.b) === 1 ? 'Rearrange to make y the subject: the gradient is the number in front of x.' : `Rearrange to make y the subject: divide by ${Math.abs(v.L.b)}. The gradient is then the number in front of x.`);
      const eq = step('M1', `$${v.P[1]} = ${fracTex(g)} \\times ${neg(v.P[0])} + c$, so $${yTex(g, k)}$`, 'Substitute the point into y = mx + c to find c.');
      const end = step('A1', ptQ(x, y), v.axis === 'x' ? `M crosses the x-axis where y = 0: solve $0 = ${yTex(g, k).slice(4)}$` : 'M crosses the y-axis where x = 0, so y = c.');
      if (higher(v)) return [[rearr, step('M1', `Gradient of M $= ${fracTex(g)}$`, 'Perpendicular gradients multiply to −1: turn the gradient upside down and change its sign.'), eq, end]];
      return [[rearr, step('M1', `Gradient of M $= ${fracTex(g)}$; $${v.P[1]} = ${fracTex(g)} \\times ${neg(v.P[0])} + c$`, 'Parallel lines have the same gradient. Substitute the point to find c.'), step('M1', `$${yTex(g, k)}$`, v.axis === 'x' ? 'Then put y = 0.' : 'Then put x = 0.'), end]];
    }
    const m = Q.of(v.B[1] - v.A[1], v.B[0] - v.A[0]);
    const [x, y] = cOf(v);
    const grads = step('P1', `Gradient of $AB = \\frac{${v.B[1]} - ${neg(v.A[1])}}{${v.B[0]} - ${neg(v.A[0])}} = ${fracTex(m)}$`, 'Change in y ÷ change in x.');
    const end = step('A1', ptQ(x, y), v.axis === 'x' ? 'On the x-axis, y = 0.' : 'On the y-axis, x = 0.');
    if (higher(v)) {
      const g = perp(m);
      const k = through(g, v.B);
      return [[grads, step('P1', `Gradient of $BC = ${fracTex(g)}$`, 'BC is perpendicular to AB: the gradients multiply to −1.'), step('P1', `$${v.B[1]} = ${fracTex(g)} \\times ${neg(v.B[0])} + c$, so $${yTex(g, k)}$`, 'The line BC goes through B, not A.'), end]];
    }
    const k = through(m, v.D);
    return [[grads, step('P1', `Gradient of $DC = ${fracTex(m)}$`, 'DC is parallel to AB, so it has the same gradient.'), step('P1', `$${v.D[1]} = ${fracTex(m)} \\times ${neg(v.D[0])} + c$, so $${yTex(m, k)}$`, 'The line DC goes through D.'), end]];
  },

  mistakes(v) {
    const pair = (x: Q, y: Q) => [x.toNumber(), y.toNumber()];
    if (v.level === 'foundational') {
      if (!higher(v)) return [];
      const g = grad(v.lines[v.other]);
      return [
        { part: 1, value: Q.of(1).div(g).toNumber(), say: 'You have turned the gradient upside down. A perpendicular gradient also has the opposite sign.' },
        { part: 1, value: g.neg().toNumber(), say: 'You have changed the sign. A perpendicular gradient is also turned upside down: the two gradients multiply to $-1$.' },
        { part: 1, value: g.toNumber(), say: 'That is the gradient of the line itself (or of a parallel line). A perpendicular line has a different gradient.' },
      ];
    }
    const out: Mistake[] = [];
    if (v.level === 'core') {
      const m = grad(v.L);
      const at = (g: Q) => {
        if (g.eq(0)) return;
        const k = through(g, v.P);
        const c = v.axis === 'y' ? [Q.of(0), k] : [k.neg().div(g), Q.of(0)];
        return pair(c[0], c[1]);
      };
      const g = higher(v) ? perp(m) : m;
      const k = through(g, v.P);
      const push = (val: number[] | undefined, say: string) => val && out.push({ value: val, say });
      // Reading the coefficient of x in ax + by = c as the gradient.
      const naive = naiveGradient(v.L);
      push(at(higher(v) ? perp(naive) : naive), 'Check the gradient of L: make $y$ the subject first. The number in front of $x$ in the original equation is not the gradient.');
      if (higher(v)) {
        push(at(m), 'That line is parallel to L. A perpendicular line has the gradient turned upside down, with the opposite sign.');
        push(at(Q.of(1).div(m)), 'Check the sign of the perpendicular gradient: the two gradients multiply to $-1$.');
      } else push(at(m.neg()), 'Check the sign of the gradient when you rearrange the equation of L.');
      push(v.axis === 'x' ? [0, k.toNumber()] : g.eq(0) ? undefined : [k.neg().div(g).toNumber(), 0], `That is where M crosses the other axis. On the $${v.axis}$-axis, $${v.axis === 'x' ? 'y' : 'x'} = 0$.`);
      return out;
    }
    const m = Q.of(v.B[1] - v.A[1], v.B[0] - v.A[0]);
    const onAxis = (g: Q, P: Pt) => {
      if (g.eq(0)) return undefined;
      const k = through(g, P);
      return v.axis === 'y' ? [0, k.toNumber()] : [k.neg().div(g).toNumber(), 0];
    };
    const push = (val: number[] | undefined, say: string) => val && out.push({ value: val, say });
    if (higher(v)) {
      push(onAxis(perp(m), v.A), 'The right angle is at $B$, so the line $BC$ goes through $B$, not $A$.');
      push(onAxis(Q.of(1).div(m), v.B), 'Check the sign of the gradient of $BC$: the gradients of $AB$ and $BC$ multiply to $-1$.');
      push(onAxis(m, v.B), 'That line through $B$ is parallel to $AB$, not perpendicular to it.');
    } else {
      push(onAxis(Q.of(1).div(m), v.D), 'Check the gradient of $AB$: it is the change in $y$ divided by the change in $x$.');
      push(onAxis(m, v.A), 'The line $DC$ goes through $D$. You have used the line through $A$ and $B$.');
    }
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const num = (s: string) => {
      const f = /(-?)\\frac\{(\d+)\}\{(\d+)\}/.exec(s);
      return f ? Q.of(Number(f[2]), Number(f[3])).mul(f[1] ? -1 : 1) : Q.of(s.trim());
    };
    const coords = (t: string): [Q, Q] | null => {
      const m = /\((.+), (.+)\)/.exec(t.replace(/\$/g, ''));
      return m ? [num(m[1]), num(m[2])] : null;
    };
    if (v.level === 'foundational') {
      // Direction vectors (b, −a): parallel when the cross product is 0, perpendicular when the dot product is 0.
      const want = (i: number, j: number) => {
        const [l1, l2] = [v.lines[i], v.lines[j]];
        return higher(v) ? l1.a * l2.a + l1.b * l2.b === 0 : l1.a * l2.b === l2.a * l1.b;
      };
      const hits: string[] = [];
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (want(i, j)) hits.push(`${LETTERS[i]} and ${LETTERS[j]}`);
      if (hits.length !== 1 || answers[0].text !== hits[0]) p.push('pair');
      const o = v.lines[v.other];
      if (higher(v)) {
        // A gradient g is perpendicular when the direction (1, g) is at right angles to (b, −a).
        const g = num(answers[1].text.replace(/\$/g, ''));
        if (!g.mul(-o.a).add(o.b).eq(0)) p.push('perpendicular gradient');
      } else {
        // The answer passes through P and through P + (b, −a).
        const l = v.lines[v.pair[0]];
        const m = /y = (-?)(\\frac\{\d+\}\{\d+\}|\d*)x(?: ([+-]) (\d+))?/.exec(answers[1].text);
        if (!m) return ['format'];
        const g = (m[2] === '' ? Q.of(1) : num(m[2])).mul(m[1] ? -1 : 1);
        const c = m[3] ? Q.of(Number(m[4])).mul(m[3] === '-' ? -1 : 1) : Q.of(0);
        const on = (x: number, y: number) => g.mul(x).add(c).eq(y);
        if (!on(v.P[0], v.P[1]) || !on(v.P[0] + l.b, v.P[1] - l.a)) p.push('parallel line');
      }
      return p;
    }
    const c = coords(answers[0].text);
    if (!c) return ['format'];
    const [x, y] = c;
    if (!(v.axis === 'x' ? y : x).eq(0)) p.push('not on the axis');
    if (v.level === 'core') {
      // PC must be parallel (cross product 0) or perpendicular (dot product 0) to L's direction (b, −a).
      const dx = x.sub(v.P[0]);
      const dy = y.sub(v.P[1]);
      const ok = higher(v) ? dx.mul(v.L.b).sub(dy.mul(v.L.a)).eq(0) : dx.mul(-v.L.a).sub(dy.mul(v.L.b)).eq(0);
      if (!ok) p.push('direction');
      return p;
    }
    const AB: [number, number] = [v.B[0] - v.A[0], v.B[1] - v.A[1]];
    if (higher(v)) {
      // BA · BC = 0
      if (!x.sub(v.B[0]).mul(-AB[0]).add(y.sub(v.B[1]).mul(-AB[1])).eq(0)) p.push('right angle at B');
    } else if (!x.sub(v.D[0]).mul(AB[1]).sub(y.sub(v.D[1]).mul(AB[0])).eq(0)) p.push('DC parallel to AB');
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${JSON.stringify(v.lines.map((l) => [l.a, l.b, l.c]))}|${v.P}|${v.L.a},${v.L.b},${v.L.c}|${v.axis}|${v.A}|${v.B}|${v.D}`,
});

/** The gradient a student gets by reading the number in front of x without making y the subject. */
function naiveGradient(l: Line): Q {
  const s = l.b < 0 ? -1 : 1;
  const [a, b] = [l.a * s, l.b * s];
  if (l.form === 'dy' || b === 1) return Q.of(-a);
  return Q.of(Math.abs(a));
}
/** Apply: where M crosses the axis. */
function coreCross(v: V): [Q, Q] {
  const m = grad(v.L);
  const g = higher(v) ? perp(m) : m;
  const k = through(g, v.P);
  return v.axis === 'y' ? [Q.of(0), k] : [k.neg().div(g), Q.of(0)];
}
/** Extend, Foundation: C on the axis with DC parallel to AB; Higher: C on the axis with BC perpendicular to AB. */
function cOf(v: V): [Q, Q] {
  const m = Q.of(v.B[1] - v.A[1], v.B[0] - v.A[0]);
  const [g, P] = higher(v) ? [perp(m), v.B] : [m, v.D];
  const k = through(g, P);
  return v.axis === 'y' ? [Q.of(0), k] : [k.neg().div(g), Q.of(0)];
}

function generateOnce(rng: Rng, level: V['level'], tier: Tier): V {
  const H = tier === 'H';
  const blank: Line = { a: 0, b: 1, c: 0, form: 'gen' };
  const base: V = { level, tier, lines: [], pair: [0, 1], other: 0, P: [0, 0], L: blank, axis: 'x', A: [0, 0], B: [0, 0], D: [0, 0] };
  if (level === 'foundational') {
    const m = gradient(rng);
    const m2 = H ? perp(m) : m;
    const trap = rng.pick([m.neg(), Q.of(1).div(m)]);
    const rand = gradient(rng);
    const gs = [m, m2, trap, rand];
    const ks = [nz(rng, -9, 9), nz(rng, -9, 9), nz(rng, -9, 9), nz(rng, -9, 9)];
    ensure(new Set(ks).size === 4, 'different intercepts');
    const ls = [makeLine(rng, m, ks[0], ['y', 'dy']), makeLine(rng, m2, ks[1], H ? ['gen', 'yx', 'dy'] : ['gen', 'yx']), makeLine(rng, trap, ks[2], ['y', 'gen', 'dy', 'yx']), makeLine(rng, rand, ks[3], ['gen', 'dy', 'y'])];
    // Exactly one pair is parallel (perpendicular); no other pair is either.
    let count = 0;
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (gs[i].eq(gs[j]) || gs[i].mul(gs[j]).eq(-1)) count++;
    ensure(count === 1, 'one pair only');
    const order = rng.shuffle([0, 1, 2, 3]);
    const lines = order.map((i) => ls[i]);
    const pair = [order.indexOf(0), order.indexOf(1)].sort() as [number, number];
    const other = order.indexOf(3);
    // Foundation (b): the line parallel to the first of the pair through P, with a whole-number intercept.
    const d = Number(lines[pair[0]].b);
    const P: Pt = [d * nz(rng, -3, 3), rng.int(-8, 8)];
    const k = through(grad(lines[pair[0]]), P);
    ensure(k.isInt() && !k.eq(0) && Math.abs(k.toNumber()) <= 20, 'a whole-number intercept');
    return { ...base, lines, pair, other, P };
  }
  if (level === 'core') {
    const m = gradient(rng);
    const L = makeLine(rng, m, 0, ['gen', 'gen', 'dy']);
    // ax + by = c with c a multiple of the lowest common value, so L crosses the axes sensibly.
    const c = nz(rng, -12, 12);
    L.c = c;
    const P: Pt = [nz(rng, -6, 6), nz(rng, -6, 6)];
    ensure(L.a * P[0] + L.b * P[1] !== L.c, 'P is not on L');
    const g = H ? perp(m) : m;
    const axis = rng.pick(['x', 'y'] as const);
    const k = through(g, P);
    const cross = axis === 'y' ? k : k.neg().div(g);
    ensure(!cross.eq(0) && cross.d <= 3n && Math.abs(cross.toNumber()) <= 20, 'a friendly crossing point');
    return { ...base, L, P, axis };
  }
  // Extend: A, B; Foundation: D, with C on an axis and DC parallel to AB; Higher: C on an axis with a right angle at B.
  const A: Pt = [rng.int(-6, 6), rng.int(-6, 6)];
  const m = gradient(rng);
  const run = Number(m.d) * rng.int(1, 3) * (rng.chance(0.5) ? 1 : -1);
  const B: Pt = [A[0] + run, A[1] + m.mul(run).toInt()];
  const axis = rng.pick(['x', 'y'] as const);
  ensure(Math.abs(B[0]) <= 10 && Math.abs(B[1]) <= 10, 'near the origin');
  if (H) {
    const g = perp(m);
    const k = through(g, B);
    const C = axis === 'y' ? [Q.of(0), k] : [k.neg().div(g), Q.of(0)];
    ensure(C[0].d <= 2n && C[1].d <= 2n && !(C[0].eq(B[0]) && C[1].eq(B[1])), 'a friendly C, not B');
    ensure(B[0] !== 0 && B[1] !== 0 && A[0] !== 0 && A[1] !== 0, 'no points on an axis already');
    ensure(Math.abs(C[0].toNumber()) + Math.abs(C[1].toNumber()) <= 20, 'C near the origin');
    return { ...base, A, B, axis };
  }
  const D: Pt = [rng.int(-6, 6), rng.int(-6, 6)];
  ensure(D[0] !== 0 && D[1] !== 0 && A[0] !== 0 && A[1] !== 0 && B[0] !== 0 && B[1] !== 0, 'no points on an axis already');
  const v = { ...base, A, B, D, axis };
  const C = cOf(v);
  ensure(C[0].d <= 2n && C[1].d <= 2n, 'a friendly C');
  // A proper trapezium ABCD: DC goes the same way as AB, and is a different length.
  const t = C[0].sub(D[0]).div(run);
  ensure(t.gt(0) && !t.eq(1) && t.lt(3), 'a trapezium, not a parallelogram');
  ensure(m.mul(D[0] - A[0]).add(A[1]).toNumber() !== D[1], 'D is not on AB');
  ensure(Math.abs(C[0].toNumber()) + Math.abs(C[1].toNumber()) <= 20, 'C near the origin');
  return v;
}
