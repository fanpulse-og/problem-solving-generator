import { defineTemplate, type DiagramSpec, type Mistake, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, step, table, text } from '../../engine/blocks';
import { dec, ensure, fracTex, int, reject, Reject } from '../../engine/format';
import { gcdInt, Q } from '../../engine/rational';

/**
 * Cubic, reciprocal and exponential graphs: recognising them, reading them and
 * finding their equations.
 *
 * Foundation (cubic and reciprocal graphs only): Practice completes a table
 * for y = x³ + c (with the negative cubes) and solves x³ + c = t from the
 * drawn graph; Apply completes a table for y = k/x and solves k/x = x + d by
 * drawing the line; Extend works back from a point on a sketched curve to k
 * (or c), then finds another point.
 *
 * Higher: Practice matches y = bˣ (or (1/b)ˣ), y = k/x and a cubic to three
 * curves on one sketch, then reads the exponential graph, including a
 * negative x. Apply models a value, a population or a mass with y = a·bᵗ:
 * a from the graph's y-intercept, b from a second point, then a prediction.
 * Extend gives two points that are not on the y-axis, so a and b both have to
 * be found, then the first whole number of years (hours, days) when the model
 * passes a value. check() substitutes the answers back into the curve, solves
 * estimates by looking for a sign change, and uses logarithms or a search
 * where the working used powers.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  // F foundational: y = x³ + c, solve x³ + c = t. F core: y = k/x, solve k/x = x + d.
  c: number;
  k: number;
  t: number;
  d: number;
  blank: number; // the second blank in the table (the first is always the first column)
  // F stretch: P(px, py) on y = k/x (recip) or y = x³ + c (cubic); then the point with x = qx
  recip: boolean;
  px: number;
  py: number;
  qx: number;
  // H foundational: four equations A to D (see CURVES), one of them sketched; then y = b^x (or (1/b)^x) at x = xr
  eqs: number[];
  ans: number;
  kr: number; // the reciprocal graphs are y = ±kr/x
  b: number;
  decay: boolean;
  xr: number;
  // H core and stretch: y = a·(bn/bd)^t
  ctx: number;
  a: number;
  bn: number;
  bd: number;
  X: number; // stretch: the value to pass
}

const F_CUBIC_X = [-2, -1, 0, 1, 2];
const F_RECIP_X = [Q.of(1, 2), Q.of(1), Q.of(2), Q.of(3), Q.of(4), Q.of(6)];
const higher = (v: V) => v.tier === 'H';
const pt = (x: number | string, y: number | string) => `$(${x}, ${y})$`;
const neg = (s: string) => s.replace(/-/g, '−');
/** An estimate to 1 d.p. (or a whole number), never right on a rounding boundary. */
function est(x: number): string {
  if (Math.abs(x - Math.round(x)) < 1e-9) return String(Math.round(x));
  const s = x * 10;
  ensure(Math.abs(s - Math.floor(s) - 0.5) > 0.05, 'clear of a rounding boundary');
  return dec(Q.of(Math.round(s), 10));
}
const cbrt = (x: number) => Math.sign(x) * Math.abs(x) ** (1 / 3);
/** Positive solution of k/x = x + d. */
const recipMeet = (v: V) => (-v.d + Math.sqrt(v.d * v.d + 4 * v.k)) / 2;
const lineTex = (d: number) => (d === 0 ? 'y = x' : `y = x + ${d}`);

// ---- Higher contexts for y = a·b^t
interface Ctx {
  intro: string; // {a} etc. are not used: the graph gives the points
  y: string; // the letter
  yAxis: string;
  unit: string; // time unit, plural
  one: string; // time unit, singular
  what: string; // "the value of the car"
  money?: boolean;
  grams?: boolean;
  bs: [number, number][];
  growth: boolean;
}
const CTXS: Ctx[] = [
  { intro: 'The value, £$V$, of a car $t$ years after it was bought is modelled by $V = a \\times b^t$', y: 'V', yAxis: 'V (£)', unit: 'years', one: 'year', what: 'the value of the car', money: true, bs: [[3, 4], [4, 5], [3, 5]], growth: false },
  { intro: 'The number of bacteria, $N$, in a dish $t$ hours after a test starts is modelled by $N = a \\times b^t$', y: 'N', yAxis: 'N', unit: 'hours', one: 'hour', what: 'the number of bacteria', bs: [[2, 1], [3, 1], [3, 2]], growth: true },
  { intro: 'The mass, $M$ grams, of a radioactive substance $t$ days after it is made is modelled by $M = a \\times b^t$', y: 'M', yAxis: 'M (g)', unit: 'days', one: 'day', what: 'the mass of the substance', grams: true, bs: [[1, 2], [4, 5], [3, 4]], growth: false },
  { intro: 'The number of fish, $F$, in a lake $t$ years after the lake is stocked is modelled by $F = a \\times b^t$', y: 'F', yAxis: 'F', unit: 'years', one: 'year', what: 'the number of fish', bs: [[3, 2], [5, 4], [6, 5]], growth: true },
];
const bQ = (v: V) => Q.of(v.bn, v.bd);
const at = (v: V, t: number) => bQ(v).pow(t).mul(v.a);
/** A value from the model, as a number in maths: 25 600 written with a thin space. */
const numTex = (q: Q) => {
  const s = dec(q);
  return s.replace(/\s/g, '\\,');
};
const withUnit = (v: V, q: Q) => {
  const c = CTXS[v.ctx];
  if (c.money) return `£${int(q.toInt())}`;
  return c.grams ? `${int(q.toInt())} g` : int(q.toInt());
};

// ---- Higher Practice sketch
const expF = (v: V) => (x: number) => (v.decay ? v.b ** -x : v.b ** x);
const expTex = (v: V) => (v.decay ? `y = \\left(\\frac{1}{${v.b}}\\right)^x` : `y = ${v.b}^x`);
/**
 * The curves offered in Higher Practice: 0 y = b^x, 1 y = (1/b)^x, 2 y = k/x,
 * 3 y = −k/x, 4 y = x³ − 4x, 5 y = 4x − x³ (pairs of the same family).
 */
function curveF(v: V, code: number): (x: number) => number {
  return [(x: number) => v.b ** x, (x: number) => v.b ** -x, (x: number) => v.kr / x, (x: number) => -v.kr / x, (x: number) => x ** 3 - 4 * x, (x: number) => 4 * x - x ** 3][code];
}
function curveTex(v: V, code: number): string {
  return [`y = ${v.b}^x`, `y = \\left(\\frac{1}{${v.b}}\\right)^x`, `y = \\frac{${v.kr}}{x}`, `y = -\\frac{${v.kr}}{x}`, 'y = x^3 - 4x', 'y = 4x - x^3'][code];
}
const LETTERS = ['A', 'B', 'C', 'D'];
/** Why the sketched curve has its equation, and how to rule out its twin. */
const CURVE_NOTES = [
  'An exponential graph $y = b^x$ with $b > 1$ passes through $(0, 1)$, is always above the $x$-axis and rises from left to right.',
  'With a fraction $\\frac{1}{b}$, the exponential graph passes through $(0, 1)$, is always above the $x$-axis and falls from left to right.',
  'A reciprocal graph $y = \\frac{k}{x}$ has two separate parts and never meets the axes. With $k$ positive they are in the top-right and bottom-left quarters.',
  'A reciprocal graph has two separate parts and never meets the axes. With a minus sign they are in the top-left and bottom-right quarters.',
  'A cubic graph can cross the $x$-axis three times. With $+x^3$ it rises from left to right overall.',
  'A cubic graph can cross the $x$-axis three times. With $-x^3$ it falls from left to right overall.',
];
/** Sample f on [x0, x1], split where it leaves −5 ⩽ y ⩽ 5. */
function pieces(f: (x: number) => number, x0: number, x1: number): [number, number][][] {
  const out: [number, number][][] = [];
  let cur: [number, number][] = [];
  for (let i = 0; i <= 400; i++) {
    const x = x0 + ((x1 - x0) * i) / 400;
    const y = f(x);
    if (Math.abs(y) <= 5 && Math.abs(x) > 1e-9) cur.push([x, y]);
    else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out.filter((p) => p.length > 1);
}

export default defineTemplate<V>({
  id: 'alg-graph-shapes',
  title: 'Cubic, reciprocal and exponential graphs',
  strand: 'Algebra',
  subtopic: 'Non-linear graphs',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    for (let tries = 0; ; tries++) {
      try {
        return generateOnce(rng, level, tier);
      } catch (e) {
        if (!(e instanceof Reject) || tries >= 200) throw e;
      }
    }
  },

  validate(v) {
    if (!higher(v)) {
      if (v.level === 'foundational') return v.c !== 0 && v.t !== v.c ? [] : ['a constant and a line'];
      if (v.level === 'core') return [3, 6, 9, 12].includes(v.k) ? [] : ['k'];
      return v.recip ? (v.px * v.py > 0 ? [] : ['k > 0']) : [];
    }
    if (v.level === 'foundational') return new Set(v.eqs).size === 4 && v.eqs.includes(v.eqs[v.ans] ^ 1) ? [] : ['four different equations, including the twin of the one drawn'];
    return v.a > 0 && v.bn !== v.bd ? [] : ['a model that changes'];
  },

  render(v) {
    if (!higher(v)) {
      if (v.level === 'foundational') {
        const row = F_CUBIC_X.map((x, i) => (i === 0 || i === v.blank ? '' : `${x ** 3 + v.c}`));
        const pts: [number, number][] = [];
        for (let i = 0; i <= 80; i++) pts.push([-2 + i / 20, (-2 + i / 20) ** 3 + v.c]);
        return {
          stem: [
            text(`Here is a table of values for $y = x^3 ${v.c > 0 ? '+' : '-'} ${Math.abs(v.c)}$`),
            table({ rows: [['$x$', ...F_CUBIC_X.map((x) => neg(`${x}`))], ['$y$', ...row.map(neg)]], rowHeaders: true }),
          ],
          parts: [
            part('a', 2, text('Complete the table.')),
            part(
              'b',
              2,
              text(`The graph of $y = x^3 ${v.c > 0 ? '+' : '-'} ${Math.abs(v.c)}$ is drawn on the grid.`),
              diagram({ type: 'grid', x: [-2, 2], y: [v.c - 8, v.c + 8], xStep: 0.2, xLabelEvery: 1, yLabelEvery: 2, paths: [{ points: pts }] }),
              text(`Use the graph to find an estimate for the solution of $x^3 ${v.c > 0 ? '+' : '-'} ${Math.abs(v.c)} = ${v.t}$`),
            ),
          ],
        };
      }
      if (v.level === 'core') {
        const row = F_RECIP_X.map((x, i) => (i === 0 || i === v.blank ? '' : dec(Q.of(v.k).div(x))));
        const pts: [number, number][] = [];
        for (let i = 0; i <= 110; i++) pts.push([0.5 + i / 20, v.k / (0.5 + i / 20)]);
        const ys = v.k === 3 ? 0.5 : v.k === 12 ? 2 : 1;
        return {
          stem: [text(`Here is a table of values for $y = \\frac{${v.k}}{x}$`), table({ rows: [['$x$', ...F_RECIP_X.map((x) => dec(x))], ['$y$', ...row]], rowHeaders: true })],
          parts: [
            part('a', 2, text('Complete the table.')),
            part(
              'b',
              2,
              text(`The graph of $y = \\frac{${v.k}}{x}$ is drawn on the grid for $0.5 \\leqslant x \\leqslant 6$`),
              diagram({ type: 'grid', x: [0, 6], y: [0, 2 * v.k], xStep: 0.2, xLabelEvery: 1, yStep: ys, yLabelEvery: v.k === 9 ? 3 : 2 * ys, paths: [{ points: pts }] }),
              text(`By drawing the line $${lineTex(v.d)}$ on the grid, find an estimate for the solution of $\\frac{${v.k}}{x} = ${lineTex(v.d).slice(4)}$ for $x > 0$`),
            ),
          ],
        };
      }
      return { stem: fStretchStem(v), parts: [part('a', 2, text(`Find the value of $${v.recip ? 'k' : 'c'}$.`)), part('b', 2, text(`The point $Q$ on the curve has $x$-coordinate $${v.qx}$`), text('Find the $y$-coordinate of $Q$.'))] };
    }
    if (v.level === 'foundational') {
      return {
        stem: [],
        parts: [
          part('a', 1, text('Here are four equations.'), table({ header: LETTERS, rows: [v.eqs.map((c) => `$${curveTex(v, c)}$`)] }), text('One of these is the equation of the graph sketched below.'), sketchH(v), text('Write down the letter of this equation.')),
          part('b', 1, text(`Write down the coordinates of the point where the graph of $${expTex(v)}$ crosses the $y$-axis.`)),
          part('c', 2, text(`The point with $x$-coordinate $${v.xr}$ is on the graph of $${expTex(v)}$`), text('Find the $y$-coordinate of this point.')),
        ],
      };
    }
    const c = CTXS[v.ctx];
    const [t1, t2] = v.level === 'core' ? [0, 2] : [1, 3];
    const [y1, y2] = [at(v, t1), at(v, t2)];
    const stem = [text(c.intro), text(`where $a$ and $b$ are constants.`), text(`The graph of $${c.y}$ against $t$ passes through the points ${pt(t1, numTex(y1))} and ${pt(t2, numTex(y2))}`), modelGraph(v, t1, t2)];
    if (v.level === 'core') {
      return {
        stem,
        parts: [
          part('a', 1, text('Write down the value of $a$.')),
          part('b', 2, text('Find the value of $b$.')),
          part('c', 2, text(`Use the model to work out ${c.what} after 3 ${c.unit}.`)),
        ],
      };
    }
    return {
      stem,
      parts: [
        part('a', 3, text('Find the value of $a$ and the value of $b$.')),
        part('b', 2, text(`Use the model to find the number of whole ${c.unit} after which ${c.what} is first ${c.growth ? 'more' : 'less'} than ${withUnit(v, Q.of(v.X))}.`)),
      ],
    };
  },

  answer(v) {
    if (!higher(v)) {
      if (v.level === 'foundational') return [{ text: `$${-8 + v.c}$, $${F_CUBIC_X[v.blank] ** 3 + v.c}$` }, { text: `$x = ${est(cbrt(v.t - v.c))}$ (±0.1)` }];
      if (v.level === 'core') return [{ text: `${2 * v.k}, ${dec(Q.of(v.k).div(F_RECIP_X[v.blank]))}` }, { text: `$x = ${est(recipMeet(v))}$ (±0.1)` }];
      if (v.recip) return [{ text: `$k = ${v.px * v.py}$` }, { text: `$${fracTex(Q.of(v.px * v.py, v.qx))}$` }];
      return [{ text: `$c = ${v.py - v.px ** 3}$` }, { text: `$${v.qx ** 3 + v.py - v.px ** 3}$` }];
    }
    if (v.level === 'foundational') {
      return [{ text: `${LETTERS[v.ans]}: $${curveTex(v, v.eqs[v.ans])}$` }, { text: pt(0, 1) }, { text: `$${fracTex(xrValue(v))}$` }];
    }
    const c = CTXS[v.ctx];
    if (v.level === 'core') return [{ text: `$a = ${numTex(Q.of(v.a))}$` }, { text: `$b = ${dec(bQ(v))}$` }, { text: withUnit(v, at(v, 3)) }];
    return [{ text: `$a = ${numTex(Q.of(v.a))}$, $b = ${dec(bQ(v))}$` }, { text: `${firstPass(v)} ${firstPass(v) === 1 ? c.one : c.unit}` }];
  },

  markScheme(v) {
    if (!higher(v)) {
      if (v.level === 'foundational') {
        const x2 = F_CUBIC_X[v.blank];
        const r = cbrt(v.t - v.c);
        return [
          [step('B1', `$(-2)^3 ${v.c > 0 ? '+' : '-'} ${Math.abs(v.c)} = -8 ${v.c > 0 ? '+' : '-'} ${Math.abs(v.c)} = ${-8 + v.c}$`, '$(-2)^3 = -2 \\times -2 \\times -2 = -8$: a negative number cubed is negative.'), step('B1', `$${x2 < 0 ? `(${x2})` : x2}^3 ${v.c > 0 ? '+' : '-'} ${Math.abs(v.c)} = ${x2 ** 3 + v.c}$`, 'Substitute the value of $x$ into the equation.')],
          [step('M1', `Draw the line $y = ${v.t}$`, `Read across from ${neg(String(v.t))} on the $y$-axis to the curve.`), step('A1', `$x = ${est(r)}$`, 'Read down to the $x$-axis. Any value within 0.1 of this is fine.')],
        ];
      }
      if (v.level === 'core') {
        const x2 = F_RECIP_X[v.blank];
        return [
          [step('B1', `$\\frac{${v.k}}{0.5} = ${2 * v.k}$`, 'Dividing by 0.5 is the same as multiplying by 2.'), step('B1', `$\\frac{${v.k}}{${dec(x2)}} = ${dec(Q.of(v.k).div(x2))}$`, 'Divide $k$ by the value of $x$.')],
          [step('M1', `The line $${lineTex(v.d)}$ drawn, through $(0, ${v.d})$ and $(4, ${4 + v.d})$`, 'Plot two points on the line and join them with a ruler.'), step('A1', `$x = ${est(recipMeet(v))}$`, 'Read the $x$-coordinate where the line crosses the curve. Any value within 0.1 of this is fine.')],
        ];
      }
      if (v.recip) {
        const k = v.px * v.py;
        return [
          [step('M1', `$${v.py} = \\frac{k}{${v.px}}$`, 'The point P is on the curve: substitute its coordinates into the equation.'), step('A1', `$k = ${v.py} \\times ${v.px} = ${k}$`, `Multiply both sides by ${v.px}.`)],
          [step('M1', `$y = \\frac{${k}}{${v.qx}}$`, `Substitute $x = ${v.qx}$ into $y = \\frac{${k}}{x}$.`), step('A1', `$y = ${fracTex(Q.of(k, v.qx))}$`, 'A positive number divided by a negative number is negative.')],
        ];
      }
      const c = v.py - v.px ** 3;
      return [
        [step('M1', `$${v.py} = ${v.px < 0 ? `(${v.px})` : v.px}^3 + c = ${v.px ** 3} + c$`, `Substitute the coordinates of P into the equation.${v.px < 0 ? ' A negative number cubed is negative.' : ''}`), step('A1', `$c = ${v.py} - ${v.px ** 3 < 0 ? `(${v.px ** 3})` : v.px ** 3} = ${c}$`, `Subtract ${neg(String(v.px ** 3))} from both sides.`)],
        [step('M1', `$y = ${v.qx < 0 ? `(${v.qx})` : v.qx}^3 ${c < 0 ? '-' : '+'} ${Math.abs(c)}$`, `Substitute $x = ${v.qx}$ into $y = x^3 ${c < 0 ? '-' : '+'} ${Math.abs(c)}$.`), step('A1', `$y = ${v.qx ** 3 + c}$`, `$${v.qx < 0 ? `(${v.qx})` : v.qx}^3 = ${v.qx ** 3}$.`)],
      ];
    }
    if (v.level === 'foundational') {
      return [
        [step('B1', `${LETTERS[v.ans]}: $${curveTex(v, v.eqs[v.ans])}$`, CURVE_NOTES[v.eqs[v.ans]])],
        [step('B1', pt(0, 1), `Any number to the power 0 is 1, so the graph crosses the $y$-axis at $(0, 1)$.`)],
        [step('M1', `$y = ${v.decay ? `\\left(\\frac{1}{${v.b}}\\right)` : v.b}^{${v.xr}} = ${v.decay ? `${v.b}^{${-v.xr}}` : `\\frac{1}{${v.b}^{${-v.xr}}}`}$`, v.decay ? 'A negative power means "1 over": turn the fraction upside down.' : 'A negative power means "1 over".'), step('A1', `$y = ${fracTex(xrValue(v))}$`, `Work out the power of ${v.b}.`)],
      ];
    }
    const c = CTXS[v.ctx];
    const b = bQ(v);
    if (v.level === 'core') {
      const y2 = at(v, 2);
      return [
        [step('B1', `$a = ${numTex(Q.of(v.a))}$`, `When $t = 0$, $b^0 = 1$, so $${c.y} = a$: the graph crosses the vertical axis at $a$.`)],
        [step('M1', `$${numTex(Q.of(v.a))} \\times b^2 = ${numTex(y2)}$, so $b^2 = \\frac{${numTex(y2)}}{${numTex(Q.of(v.a))}} = ${fracTex(b.mul(b))}$`, 'Substitute the second point, $t = 2$, into the model.'), step('A1', `$b = ${dec(b)}$`, `Square root: $\\sqrt{${fracTex(b.mul(b))}} = ${fracTex(b)}$. $b$ is positive.`)],
        [step('M1', `$${numTex(Q.of(v.a))} \\times ${dec(b)}^3$ or $${numTex(y2)} \\times ${dec(b)}$`, `Each ${c.one} the model multiplies by $b$.`), step('A1', withUnit(v, at(v, 3)), `Substitute $t = 3$.`)],
      ];
    }
    const [y1, y3] = [at(v, 1), at(v, 3)];
    const n = firstPass(v);
    const list = Array.from({ length: n - 1 }, (_, i) => i + 2).map((t) => `$t = ${t}$: ${withUnit(v, at(v, t))}`);
    return [
      [
        step('M1', `$ab = ${numTex(y1)}$ and $ab^3 = ${numTex(y3)}$, so $b^2 = \\frac{${numTex(y3)}}{${numTex(y1)}} = ${fracTex(b.mul(b))}$`, 'Write an equation for each point, then divide them: $\\frac{ab^3}{ab} = b^2$.'),
        step('A1', `$b = ${dec(b)}$`, `$\\sqrt{${fracTex(b.mul(b))}} = ${fracTex(b)}$. $b$ is positive.`),
        step('A1', `$a = \\frac{${numTex(y1)}}{${dec(b)}} = ${numTex(Q.of(v.a))}$`, 'Substitute $b$ back into $ab = $ the first value.'),
      ],
      [step('M1', list.join(', '), `Keep multiplying by ${dec(b)} until ${c.what} goes ${c.growth ? 'above' : 'below'} ${withUnit(v, Q.of(v.X))}.`), step('A1', `${n} ${c.unit}`, `After ${n - 1} ${n - 1 === 1 ? c.one : c.unit} it is not yet ${c.growth ? 'more' : 'less'} than ${withUnit(v, Q.of(v.X))}; after ${n} ${c.unit} it is.`)],
    ];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    if (!higher(v)) {
      if (v.level === 'foundational') {
        const x2 = F_CUBIC_X[v.blank];
        out.push({ part: 0, value: [8 + v.c, x2 ** 3 + v.c], say: '$(-2)^3$ is not 8: $-2 \\times -2 = 4$, then $4 \\times -2 = -8$.' });
        out.push({ part: 0, value: [-6 + v.c, 3 * x2 + v.c], say: 'Cubing is not multiplying by 3: $x^3 = x \\times x \\times x$.' });
        return out;
      }
      if (v.level === 'core') {
        const x2 = F_RECIP_X[v.blank];
        out.push({ part: 0, value: [v.k / 2, Q.of(v.k).div(x2).toNumber()], say: `Dividing by 0.5 is not halving: $\\frac{${v.k}}{0.5} = ${v.k} \\times 2$.` });
        out.push({ part: 0, value: [v.k / 2, x2.mul(v.k).toNumber()], say: `$y = \\frac{${v.k}}{x}$ means ${v.k} divided by $x$, not multiplied.` });
        return out;
      }
      if (v.recip) {
        const k = v.px * v.py;
        out.push({ part: 0, value: v.py / v.px, say: `Multiply, don't divide: $${v.py} = \\frac{k}{${v.px}}$, so $k = ${v.py} \\times ${v.px}$.` });
        out.push({ part: 1, value: -k / v.qx, say: 'Check the sign: a positive number divided by a negative number is negative.' });
        out.push({ part: 1, value: k * v.qx, say: `$y = \\frac{${k}}{x}$: divide ${k} by $x$.` });
        return out;
      }
      const c = v.py - v.px ** 3;
      out.push({ part: 0, value: v.py + v.px ** 3, say: `Check the sign: $c = ${v.py} - (${v.px ** 3})$.` });
      out.push({ part: 0, value: v.py - 3 * v.px, say: `Cubing is not multiplying by 3: $${v.px < 0 ? `(${v.px})` : v.px}^3 = ${v.px ** 3}$.` });
      if (v.qx < 0) out.push({ part: 1, value: -(v.qx ** 3) + c, say: 'A negative number cubed is negative.' });
      out.push({ part: 1, value: 3 * v.qx + c, say: `Cubing is not multiplying by 3: $x^3 = x \\times x \\times x$.` });
      return out;
    }
    if (v.level === 'foundational') {
      out.push({ part: 1, value: [1, 0], say: 'That point is on the $x$-axis. On the $y$-axis $x = 0$, and $b^0 = 1$.' });
      out.push({ part: 1, value: [0, v.b], say: `When $x = 0$, $y = ${v.b}^0$, and any number to the power 0 is 1.` });
      const val = xrValue(v).toNumber();
      out.push({ part: 2, value: 1 / val, say: v.decay ? 'Turn the fraction upside down for the negative power: $\\left(\\frac{1}{b}\\right)^{-n} = b^n$.' : 'A negative power means "1 over": $b^{-n} = \\frac{1}{b^n}$.' });
      out.push({ part: 2, value: -1 / val, say: 'A negative power does not make the answer negative: it means "1 over".' });
      out.push({ part: 2, value: v.b * v.xr, say: 'The power is not a multiplier: $b^{-n}$ means "1 over $b^n$".' });
      return out;
    }
    const b = bQ(v);
    if (v.level === 'core') {
      out.push({ part: 0, value: at(v, 2).toNumber(), say: 'Read $a$ where $t = 0$: there $b^0 = 1$, so the value is $a$.' });
      out.push({ part: 1, value: b.mul(b).toNumber(), say: 'That is $b^2$. Take the square root to find $b$.' });
      out.push({ part: 1, value: b.mul(b).div(2).toNumber(), say: 'Halving is not square rooting. $b^2$ is that number: find its square root.' });
      // A straight line through the two points, continued to t = 3.
      out.push({ part: 2, value: at(v, 2).add(at(v, 2).sub(v.a).div(2)).toNumber(), say: `That carries on in a straight line. The model is not linear: it multiplies by $b$ each ${CTXS[v.ctx].one}.` });
      return out;
    }
    out.push({ part: 0, value: [at(v, 1).toNumber(), b.mul(b).toNumber()], say: '$a$ is the value at $t = 0$, not $t = 1$, and $b^2$ needs a square root.' });
    out.push({ part: 0, value: [v.a, b.mul(b).toNumber()], say: 'Dividing the two equations gives $b^2$. Take the square root to find $b$.' });
    out.push({ part: 1, value: firstPass(v) - 1, say: `After that many ${CTXS[v.ctx].unit} it has not yet passed ${withUnit(v, Q.of(v.X))}. Check one more.` });
    return out;
  },

  check(v, answers) {
    const p: string[] = [];
    const nums = (t: string) => (t.replace(/\(±0\.1\)/, '').replace(/\\,/g, '').replace(/[\s ]/g, '').match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const read = (t: string) => {
      const m = /(-?)\\frac\{(\d+)\}\{(\d+)\}/.exec(t);
      return m ? (m[1] ? -1 : 1) * (Number(m[2]) / Number(m[3])) : nums(t)[0];
    };
    const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));
    if (!higher(v)) {
      if (v.level === 'foundational') {
        // Read the shown values back: their cube roots after subtracting c are the x-values.
        const [y1, y2] = nums(answers[0].text);
        if (!close(cbrt(y1 - v.c), -2) || !close(cbrt(y2 - v.c), F_CUBIC_X[v.blank])) p.push('table');
        const x = nums(answers[1].text)[0];
        const g = (s: number) => s * s * s + v.c - v.t;
        if (!(g(x - 0.1) * g(x + 0.1) < 0)) p.push('estimate');
        return p;
      }
      if (v.level === 'core') {
        const [y1, y2] = nums(answers[0].text);
        if (!close(y1 * 0.5, v.k) || !close(y2 * F_RECIP_X[v.blank].toNumber(), v.k)) p.push('table: x × y is not k');
        const x = nums(answers[1].text)[0];
        const g = (s: number) => s * s + v.d * s - v.k; // k/x = x + d, times x
        if (!(g(x - 0.1) * g(x + 0.1) < 0)) p.push('estimate');
        return p;
      }
      const k = nums(answers[0].text)[0];
      const f = (x: number) => (v.recip ? k / x : x ** 3 + k);
      if (!close(f(v.px), v.py)) p.push('P is not on the curve');
      if (!close(read(answers[1].text), f(v.qx))) p.push('Q');
      return p;
    }
    if (v.level === 'foundational') {
      // The drawn points satisfy the chosen equation, and fail every other one.
      const sk = (sketchH(v) as { diagram: DiagramSpec }).diagram as Extract<DiagramSpec, { type: 'graph' }>;
      const drawn = sk.curves.flatMap((c) => c.points);
      const fits = (code: number) => drawn.every(([x, y]) => Math.abs(curveF(v, code)(x) - y) < 1e-9);
      const chosen = LETTERS.indexOf(answers[0].text[0]);
      if (chosen < 0 || !fits(v.eqs[chosen])) p.push('the chosen equation does not fit the sketch');
      if (v.eqs.filter(fits).length !== 1) p.push('more than one equation fits');
      if (JSON.stringify(nums(answers[1].text)) !== JSON.stringify([0, 1])) p.push('y-intercept');
      if (!close(read(answers[2].text), expF(v)(v.xr))) p.push('point');
      return p;
    }
    const pts = v.level === 'core' ? [0, 2] : [1, 3];
    const [aa, bb] = v.level === 'core' ? [nums(answers[0].text)[0], nums(answers[1].text)[0]] : nums(answers[0].text);
    // The model with the answers goes through both points given.
    for (const t of pts) if (!close(aa * bb ** t, at(v, t).toNumber())) p.push(`point t = ${t}`);
    if (v.level === 'core') {
      if (!close(nums(answers[2].text)[0], at(v, 2).toNumber() * Math.sqrt(at(v, 2).toNumber() / v.a))) p.push('t = 3');
    } else {
      // Logarithms: the first whole t past X.
      const tStar = Math.log(v.X / v.a) / Math.log(v.bn / v.bd);
      if (nums(answers[1].text)[0] !== Math.floor(tStar) + 1) p.push('first whole number');
    }
    return p;
  },

  key: (v) => `${v.tier}|${v.c}|${v.k}|${v.t}|${v.d}|${v.blank}|${v.recip}|${v.px}|${v.py}|${v.qx}|${v.b}|${v.decay}|${v.kr}|${v.eqs}|${v.ans}|${v.xr}|${v.ctx}|${v.a}|${v.bn}/${v.bd}|${v.X}`,
});

function xrValue(v: V): Q {
  return v.decay ? Q.of(v.b).pow(-v.xr) : Q.of(v.b).pow(v.xr);
}

/** Higher Extend: the first whole number of time units after which the model passes X. */
function firstPass(v: V): number {
  const c = CTXS[v.ctx];
  for (let t = 0; t < 50; t++) if (c.growth ? at(v, t).gt(v.X) : at(v, t).lt(v.X)) return t;
  return reject('never passes');
}

function fStretchStem(v: V) {
  const mark = { at: [v.px, v.py] as [number, number], label: `P(${v.px}, ${v.py})`.replace(/-/g, '−'), dot: true, dx: v.recip ? 26 : -34, dy: v.recip ? -6 : -8 };
  if (v.recip) {
    const k = v.px * v.py;
    const X = Math.max(2 * v.px, 2 * Math.abs(v.qx), 6);
    const Y = Math.max(2 * v.py, k / Math.abs(v.qx) * 1.5, 6);
    const branch = (s: number) => Array.from({ length: 81 }, (_, i) => s * ((k / Y) + ((X - k / Y) * i) / 80)).map((x) => [x, k / x] as [number, number]);
    return [
      text('The sketch shows the curve with equation $y = \\frac{k}{x}$, where $k$ is a constant.'),
      diagram({ type: 'graph', x: [-X * 1.1, X * 1.1], y: [-Y * 1.1, Y * 1.1], curves: [{ points: branch(1) }, { points: branch(-1).reverse() }], marks: [mark] }),
      text(`The point $P(${v.px}, ${v.py})$ is on the curve.`),
    ];
  }
  const c = v.py - v.px ** 3;
  const pts = Array.from({ length: 81 }, (_, i) => -3 + (6 * i) / 80).map((x) => [x, x ** 3 + c] as [number, number]);
  return [
    text('The sketch shows the curve with equation $y = x^3 + c$, where $c$ is a constant.'),
    diagram({ type: 'graph', x: [-3.3, 3.3], y: [Math.min(-30, c - 30), Math.max(30, c + 30)], curves: [{ points: pts }], marks: [mark] }),
    text(`The point $P(${v.px}, ${v.py})$ is on the curve.`),
  ];
}

/** Higher Practice: a sketch of the curve with equation eqs[ans]; an exponential has its y-intercept marked. */
function sketchH(v: V) {
  const code = v.eqs[v.ans];
  const curves = pieces(curveF(v, code), -4, 4).map((points) => ({ points }));
  const marks = code < 2 ? [{ at: [0, 1] as [number, number], label: '1', dx: code === 0 ? -9 : 9, dy: -4 }] : [];
  return diagram({ type: 'graph', x: [-4.3, 4.3], y: [-5.4, 5.4], curves, marks });
}

/** Higher Apply and Extend: the model's curve with the two given points. */
function modelGraph(v: V, t1: number, t2: number) {
  const c = CTXS[v.ctx];
  const T = c.growth ? (v.bn / v.bd >= 2 ? 3.5 : 5) : 5.5;
  const f = (t: number) => v.a * (v.bn / v.bd) ** t;
  const pts = Array.from({ length: 81 }, (_, i) => (T * i) / 80).map((t) => [t, f(t)] as [number, number]);
  const top = Math.max(f(0), f(T));
  const label = (t: number) => `(${t}, ${int(at(v, t).toInt())})`;
  return diagram({
    type: 'graph',
    x: [-0.4, T + 0.6],
    y: [-top * 0.08, top * 1.25],
    xLabel: 't',
    yLabel: c.yAxis,
    curves: [{ points: pts }],
    // Labels on the side away from the curve: below and right of a rising curve, above and right of a falling one.
    marks: [t1, t2].map((t) => ({ at: [t, f(t)] as [number, number], label: label(t), dot: true, dx: 8 + 3.9 * label(t).length, dy: c.growth ? 16 : t === 0 ? 4 : -8 })),
  });
}

function generateOnce(rng: Rng, level: V['level'], tier: Tier): V {
  const base: V = { level, tier, c: 0, k: 0, t: 0, d: 0, blank: 0, recip: false, px: 0, py: 0, qx: 0, b: 2, decay: false, kr: 1, eqs: [], ans: 0, xr: -1, ctx: 0, a: 1, bn: 1, bd: 1, X: 0 };
  if (tier !== 'H') {
    if (level === 'foundational') {
      const c = rng.int(-6, 6);
      ensure(c !== 0, 'a constant');
      const t = c + rng.int(-7, 7);
      ensure(![0, 1, -1, 8, -8].includes(t - c), 'an estimate, not a whole number');
      const v = { ...base, c, t, blank: rng.pick([1, 3, 4]) };
      est(cbrt(t - c));
      return v;
    }
    if (level === 'core') {
      const k = rng.pick([3, 6, 9, 12]);
      const d = rng.int(0, 2);
      const v = { ...base, k, d, blank: rng.int(3, 5) };
      const x = recipMeet(v);
      ensure(x > 0.6 && x < 5.5, 'the crossing is on the grid');
      est(x);
      return v;
    }
    const recip = rng.chance(0.5);
    if (recip) {
      const px = rng.int(1, 6);
      const py = rng.int(2, 8);
      const k = px * py;
      ensure(px !== py && k <= 36, 'a manageable k');
      const choices = [1, 2, 3, 4, 6, 8, 12].filter((e) => e !== px && k % e === 0);
      ensure(choices.length > 0, 'a second point');
      const qx = -rng.pick(choices);
      return { ...base, recip, px, py, qx };
    }
    const px = rng.pick([-2, -1, 1, 2]);
    const c = rng.int(-9, 9);
    ensure(c !== 0 && px ** 3 + c !== 0, 'a constant, and P off the axis');
    const qx = rng.pick([-3, -2, -1, 2, 3].filter((x) => x !== px));
    return { ...base, recip, px, py: px ** 3 + c, qx };
  }
  if (level === 'foundational') {
    const b = rng.pick([2, 3]);
    const decay = rng.chance(0.5);
    const kr = rng.pick([2, 3, 4]);
    const xr = -rng.int(1, b === 2 ? 4 : 3);
    // The curve drawn, its twin from the same family, and one curve from each of the other two families.
    const drawn = rng.int(0, 5);
    const others = [0, 1, 2].filter((f) => f !== drawn >> 1).map((f) => 2 * f + rng.int(0, 1));
    const eqs = rng.shuffle([drawn, drawn ^ 1, ...others]);
    return { ...base, b, decay, kr, xr, eqs, ans: eqs.indexOf(drawn) };
  }
  const ctx = rng.int(0, CTXS.length - 1);
  const c = CTXS[ctx];
  const [bn, bd] = rng.pick(c.bs);
  const tMax = level === 'core' ? 3 : 5;
  // a·b^t must be whole for t up to tMax, and a as round as that allows.
  const whole = bd ** tMax;
  const round = (r: number) => (whole * r) / gcdInt(whole, r);
  const unit = [c.money ? (level === 'core' ? 1000 : 100) : 10, 10, 1].map(round).find((u) => u <= (c.money ? 40000 : c.grams ? 1000 : 3000));
  if (unit === undefined) return reject('no starting value of a sensible size');
  const many = (lo: number, hi: number) => unit * rng.int(Math.max(1, Math.ceil(lo / unit)), Math.max(1, Math.floor(hi / unit)));
  const a = c.money ? many(6000, 40000) : c.grams ? many(80, 1000) : bd === 1 ? rng.int(2, 20) * (bn === 3 ? 10 : 50) : many(100, 3000);
  const v: V = { ...base, ctx, a, bn, bd };
  ensure(at(v, tMax).isInt() && at(v, tMax).toNumber() >= 1, 'whole numbers from the model');
  ensure(a <= (c.money ? 50000 : c.grams ? 2000 : 5000) && at(v, tMax).toNumber() <= 100000, 'numbers of a sensible size');
  if (level === 'stretch') {
    // The first whole number of time units past X: 4 or 5, with X a round number between two values.
    const n = rng.int(4, Math.min(5, tMax));
    const lo = Math.min(at(v, n - 1).toNumber(), at(v, n).toNumber());
    const hi = Math.max(at(v, n - 1).toNumber(), at(v, n).toNumber());
    const step = hi - lo > 1000 ? 500 : hi - lo > 100 ? 50 : hi - lo > 20 ? 10 : 1;
    const X = (Math.floor(lo / step) + 1) * step;
    ensure(X > lo && X < hi, 'a round number between');
    v.X = X;
    ensure(firstPass(v) === n, 'passes at n');
  }
  return v;
}
