import { defineTemplate, type Mistake, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text, MINUS } from '../../engine/blocks';
import { ensure, fracTex, polyTex, Reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';

/**
 * Inequalities on a number line: reading them, drawing them, and using one
 * that is shown together with one that is solved. alg-inequalities solves
 * inequalities and lists integers from the algebra alone; here the number
 * line carries part of the information.
 *
 * KS3 (no solving, which is not in the KS3 programme of study): write down the
 * inequality shown; show one and list its integers; integers on two number
 * lines at once. Foundation: read one and solve and show another; integers
 * satisfying a solved inequality and one shown; the unknown constant k in an
 * inequality whose solution is shown. Higher: x on both sides with a negative
 * coefficient, a fraction with a negative x term, and finding p and q in
 * p < c − ax ⩽ q from its solution set (the ends swap over).
 *
 * check() tests numbers one at a time against the original inequalities
 * rather than using the solved form.
 */
type Op = '<' | '<=' | '>' | '>=';
interface Bound {
  at: number;
  closed: boolean;
}
interface Ineq {
  lo?: Bound;
  hi?: Bound;
}
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Inequalities drawn on number lines in the question. */
  shown: Ineq[];
  /** An inequality to draw (KS3 Apply). */
  ask: Ineq;
  /** An algebraic inequality αx + β op γx + δ (the fraction form is (β + αx)/m op δ/m). */
  al: number;
  be: number;
  ga: number;
  de: number;
  op: Op;
  op2: Op;
  m: number;
  /** The number line's range. */
  x0: number;
  x1: number;
}

const UNI: Record<Op, string> = { '<': '<', '<=': '⩽', '>': '>', '>=': '⩾' };
const TEX: Record<Op, string> = { '<': '<', '<=': '\\leqslant', '>': '>', '>=': '\\geqslant' };
const flip = (op: Op): Op => (op === '<' ? '>' : op === '<=' ? '>=' : op === '>' ? '<' : '<=');
const holds = (l: number, op: Op, r: number) => (op === '<' ? l < r : op === '<=' ? l <= r : op === '>' ? l > r : l >= r);
const inI = (x: number, I: Ineq) => (!I.lo || (I.lo.closed ? x >= I.lo.at : x > I.lo.at)) && (!I.hi || (I.hi.closed ? x <= I.hi.at : x < I.hi.at));
const ineqTex = (I: Ineq, name = 'x'): string => {
  const lo = I.lo ? `${I.lo.at} ${I.lo.closed ? '\\leqslant' : '<'} ` : '';
  const hi = I.hi ? ` ${I.hi.closed ? '\\leqslant' : '<'} ${I.hi.at}` : '';
  if (I.lo && !I.hi) return `${name} ${I.lo.closed ? '\\geqslant' : '>'} ${I.lo.at}`;
  return `${lo}${name}${hi}`;
};
const ints = (test: (x: number) => boolean) => {
  const out: number[] = [];
  for (let x = -60; x <= 60; x++) if (test(x)) out.push(x);
  return out;
};
const listInts = (xs: number[]) => xs.join(', ').replace(/-/g, MINUS);
const word = (n: number) => String(n).replace('-', MINUS);
/** How the drawing should look, for the answer to a "show on the number line" part. */
function describe(I: Ineq): string {
  const end = (b: Bound) => `${b.closed ? 'a filled' : 'an open'} circle at ${word(b.at)}`;
  if (I.lo && I.hi) return `${end(I.lo)[0].toUpperCase()}${end(I.lo).slice(1)} and ${end(I.hi)}, joined by a line`;
  if (I.lo) return `${end(I.lo)[0].toUpperCase()}${end(I.lo).slice(1)} with a line and arrow going to the right`;
  return `${end(I.hi!)[0].toUpperCase()}${end(I.hi!).slice(1)} with a line and arrow going to the left`;
}
/** x op k as an Ineq. */
const asIneq = (op: Op, k: number): Ineq => (op === '>' || op === '>=' ? { lo: { at: k, closed: op === '>=' } } : { hi: { at: k, closed: op === '<=' } });
const higher = (v: V) => v.tier === 'H';
/** The solution of αx + β op γx + δ: x op' k. */
function solved(v: V): { op: Op; k: Q } {
  const A = v.al - v.ga;
  const R = v.de - v.be;
  return A > 0 ? { op: v.op, k: Q.of(R, A) } : { op: flip(v.op), k: Q.of(R, A) };
}
const algHolds = (v: V, x: number) => holds(v.al * x + v.be, v.op, v.ga * x + v.de);
const line = (v: V, ...inequalities: Ineq[]) => diagram({ type: 'numberLine', x: [v.x0, v.x1], inequalities: inequalities.map((I) => ({ from: I.lo, to: I.hi })) });
const nz = (rng: Rng, lo: number, hi: number) => {
  const n = rng.int(lo, hi);
  ensure(n !== 0, 'non-zero');
  return n;
};
/** H stretch: p op c − ax op2 q, with the number line showing x from (c − q)/a to (c − p)/a. */
const pq = (v: V) => {
  const [L, R] = [v.shown[0].lo!.at, v.shown[0].hi!.at];
  return { p: v.de - v.al * R, q: v.de - v.al * L };
};
const opTex = (op: Op) => TEX[op];

export default defineTemplate<V>({
  id: 'alg-inequality-number-line',
  title: 'Inequalities on a number line',
  strand: 'Algebra',
  subtopic: 'Inequalities',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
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
    return v.x1 - v.x0 >= 6 ? [] : ['a number line long enough'];
  },

  render(v) {
    const lhs = higher(v) && v.level === 'foundational' ? `${v.be} - ${v.al === -1 ? '' : -v.al}x` : polyTex([v.al, v.be]);
    const rhs = polyTex([v.ga, v.de]);
    const alg = `${lhs} ${TEX[v.op]} ${rhs}`;
    if (v.tier === 'KS3') {
      if (v.level === 'foundational') {
        return {
          stem: [],
          parts: [
            part('a', 1, text('Write down the inequality shown on the number line.'), line(v, v.shown[0])),
            part('b', 2, text('Write down the inequality shown on the number line.'), line(v, v.shown[1])),
          ],
        };
      }
      if (v.level === 'core') {
        return {
          stem: [],
          parts: [part('a', 2, text(`On the number line, show the inequality $${ineqTex(v.ask)}$`), line(v)), part('b', 2, text(`$n$ is an integer such that $${ineqTex(v.ask, 'n')}$`), text('Write down all the possible values of $n$.'))],
        };
      }
      return {
        stem: [text('$x$ is an integer.'), text('$x$ satisfies the inequality shown on number line $\\mathbf{A}$.'), text('$\\mathbf{A}$'), line(v, v.shown[0]), text('$x$ also satisfies the inequality shown on number line $\\mathbf{B}$.'), text('$\\mathbf{B}$'), line(v, v.shown[1])],
        parts: [single(3, text('Write down all the possible values of $x$.'))],
      };
    }
    if (!higher(v)) {
      if (v.level === 'foundational') {
        return {
          stem: [],
          parts: [
            part('a', 2, text('Write down the inequality shown on the number line.'), line(v, v.shown[0])),
            part('b', 2, text(`Solve $${alg}$`)),
            part('c', 1, text('Show your answer to part (b) on the number line.'), line(v)),
          ],
        };
      }
      if (v.level === 'core') {
        return {
          stem: [text('$x$ is an integer.'), text(`$${alg}$`), text('$x$ also satisfies the inequality shown on the number line.'), line(v, v.shown[0])],
          parts: [single(3, text('Find all the possible values of $x$.'))],
        };
      }
      const kTex = `${polyTex([v.al, 0])} + k ${TEX[v.op]} ${rhs}`;
      return {
        stem: [text(`$k$ is an integer.`), text(`The number line shows the solution of the inequality $${kTex}$`), line(v, v.shown[0])],
        parts: [single(3, text('Work out the value of $k$.'))],
      };
    }
    if (v.level === 'foundational') {
      const { op } = solved(v);
      const big = op === '>' || op === '>=';
      return {
        stem: [],
        parts: [
          part('a', 2, text(`Solve $${alg}$`)),
          part('b', 1, text('Show your answer to part (a) on the number line.'), line(v)),
          part('c', 1, text(`Write down the ${big ? 'smallest' : 'largest'} integer that satisfies $${alg}$`)),
        ],
      };
    }
    if (v.level === 'core') {
      const frac = `\\frac{${v.be} - ${-v.al}x}{${v.m}} ${TEX[v.op]} ${v.de / v.m}`;
      return {
        stem: [text('$x$ is an integer.'), text(`$${frac}$`), text('$x$ also satisfies the inequality shown on the number line.'), line(v, v.shown[0])],
        parts: [single(3, text('Find all the possible values of $x$.'))],
      };
    }
    return {
      stem: [text(`The number line shows the solution set of the inequality $p ${opTex(v.op)} ${v.de} - ${v.al}x ${opTex(v.op2)} q$`), line(v, v.shown[0])],
      parts: [single(3, text('Find the value of $p$ and the value of $q$.'))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3') {
      if (v.level === 'foundational') return [{ text: `$${ineqTex(v.shown[0])}$` }, { text: `$${ineqTex(v.shown[1])}$` }];
      if (v.level === 'core') return [{ text: describe(v.ask) }, { text: listInts(ints((x) => inI(x, v.ask))) }];
      return [{ text: listInts(ints((x) => inI(x, v.shown[0]) && inI(x, v.shown[1]))) }];
    }
    const s = solved(v);
    if (!higher(v)) {
      if (v.level === 'foundational') return [{ text: `$${ineqTex(v.shown[0])}$` }, { text: `$x ${TEX[s.op]} ${fracTex(s.k)}$` }, { text: describe(asIneq(s.op, s.k.toInt())) }];
      if (v.level === 'core') return [{ text: listInts(ints((x) => inI(x, v.shown[0]) && algHolds(v, x))) }];
      return [{ text: `$k = ${v.be}$` }];
    }
    if (v.level === 'foundational') return [{ text: `$x ${TEX[s.op]} ${fracTex(s.k)}$` }, { text: describe(asIneq(s.op, s.k.toInt())) }, { text: `${word(extreme(v))}` }];
    if (v.level === 'core') return [{ text: listInts(ints((x) => inI(x, v.shown[0]) && algHolds(v, x))) }];
    const { p, q } = pq(v);
    return [{ text: `$p = ${p}$, $q = ${q}$` }];
  },

  markScheme(v) {
    const circles = 'An open circle means the number is not included (< or >); a filled circle means it is (⩽ or ⩾).';
    if (v.tier === 'KS3') {
      if (v.level === 'foundational') {
        const [a, b] = v.shown;
        return [
          [step('B1', `$${ineqTex(a)}$`, `${a.lo ? 'The arrow goes to the right: x is bigger.' : 'The arrow goes to the left: x is smaller.'} ${circles}`)],
          [step('B1', `$${b.lo!.at}$ and $${b.hi!.at}$ at the ends`, 'x is between the two circles.'), step('B1', `$${ineqTex(b)}$`, circles)],
        ];
      }
      if (v.level === 'core') {
        const xs = ints((x) => inI(x, v.ask));
        return [
          [step('B1', `Circles at ${word(v.ask.lo!.at)} and ${word(v.ask.hi!.at)} joined by a line`, 'The line covers every number between the two ends.'), step('B1', describe(v.ask), circles)],
          [step('M1', `Integers from ${word(v.ask.lo!.at)} to ${word(v.ask.hi!.at)}`, 'List the whole numbers between the ends.'), step('A1', listInts(xs), 'Include an end only if its sign is ⩽.')],
        ];
      }
      const [a, b] = v.shown;
      return [
        [
          step('M1', `$${ineqTex(a)}$ and $${ineqTex(b)}$`, 'Write down each inequality from its number line.'),
          step('M1', 'The values in both: where the two lines overlap.', 'x must satisfy both inequalities at once.'),
          step('A1', listInts(ints((x) => inI(x, a) && inI(x, b))), circles),
        ],
      ];
    }
    const s = solved(v);
    const A = v.al - v.ga;
    const R = v.de - v.be;
    const collect = step('M1', `$${polyTex([A, 0])} ${TEX[v.op]} ${R}$`, `Collect the x terms on the left and the numbers on the right, just as in an equation.`);
    const divide = (code: 'A1' | 'M1') =>
      step(code, `$x ${TEX[s.op]} ${fracTex(s.k)}$`, A < 0 ? `Divide by ${MINUS}${-A}. Dividing by a negative number turns the inequality sign round.` : A === 1 ? 'Keep the inequality sign the same way round.' : `Divide by ${A}: a positive number, so the sign stays the same way round.`);
    if (!higher(v)) {
      if (v.level === 'foundational') {
        const a = v.shown[0];
        return [
          [step('B1', `$${a.lo!.at}$ and $${a.hi!.at}$ at the ends`, 'x is between the two circles.'), step('B1', `$${ineqTex(a)}$`, circles)],
          [collect, divide('A1')],
          [step('B1', describe(asIneq(s.op, s.k.toInt())), circles)],
        ];
      }
      if (v.level === 'core') {
        return [[step('M1', `$${polyTex([A, 0])} ${TEX[v.op]} ${R}$, so $x ${TEX[s.op]} ${fracTex(s.k)}$`, 'Solve the inequality like an equation.'), step('M1', `$${ineqTex(v.shown[0])}$`, `Read the number line. ${circles}`), step('A1', listInts(ints((x) => inI(x, v.shown[0]) && algHolds(v, x))), 'The integers that satisfy both.')]];
      }
      const m = (v.shown[0].lo ?? v.shown[0].hi)!.at;
      return [
        [
          step('M1', `$${polyTex([A, 0])} ${TEX[v.op]} ${v.de} - k$`, `Take ${v.ga === 1 ? '' : v.ga}x and k from both sides.`),
          step('M1', `$\\frac{${v.de} - k}{${A}} = ${m}$`, `The number line shows x ${UNI[v.op]} ${word(m)}, so the end of the solution is ${word(m)}.`),
          step('A1', `$${v.de} - k = ${A * m}$, so $k = ${v.be}$`, `Check: with k = ${word(v.be)}, x = ${word(m)} gives ${word(v.al * m + v.be)} on the left and ${word(v.ga * m + v.de)} on the right.`),
        ],
      ];
    }
    if (v.level === 'foundational') {
      return [[collect, divide('A1')], [step('B1', describe(asIneq(s.op, s.k.toInt())), circles)], [step('B1', word(extreme(v)), s.op === '<' || s.op === '>' ? `Not ${word(s.k.toInt())} itself: the inequality is strict.` : `${word(s.k.toInt())} itself is allowed.`)]];
    }
    if (v.level === 'core') {
      const t = v.de / v.m;
      return [
        [
          step('M1', `$${v.be} - ${-v.al}x ${TEX[v.op]} ${v.de}$, so $${polyTex([v.al, 0])} ${TEX[v.op]} ${v.de - v.be}$`, `Multiply both sides by ${v.m} (every term), then ${v.be > 0 ? `subtract ${v.be}` : `add ${-v.be}`}.`.replace(/-/g, MINUS)),
          step('M1', `$x ${TEX[s.op]} ${fracTex(s.k)}$ and $${ineqTex(v.shown[0])}$`, `Divide by ${MINUS}${-v.al}: dividing by a negative number turns the sign round. Then read the number line.`),
          step('A1', listInts(ints((x) => inI(x, v.shown[0]) && algHolds(v, x))), `The integers that satisfy both. Check one in the original: is it true that the fraction is ${TEX[v.op].replace('\\leqslant', '⩽').replace('\\geqslant', '⩾')} ${word(t)}?`),
        ],
      ];
    }
    const [L, Rr] = [v.shown[0].lo!.at, v.shown[0].hi!.at];
    const { p, q } = pq(v);
    return [
      [
        step('M1', `$x = ${L}$: $${v.de} - ${v.al} \\times ${L < 0 ? `(${L})` : L} = ${q}$`, `The left end of the number line, x = ${word(L)}, gives the BIGGEST value of ${v.de} − ${v.al}x: that is q.`),
        step('M1', `$x = ${Rr}$: $${v.de} - ${v.al} \\times ${Rr < 0 ? `(${Rr})` : Rr} = ${p}$`, `The right end gives the smallest value: that is p. Multiplying by −${v.al} turns the order round.`),
        step('A1', `$p = ${p}$, $q = ${q}$`, `Check the circles: ${v.shown[0].lo!.closed ? 'filled' : 'open'} at ${word(L)} matches ${TEX[v.op2] === '<' ? '<' : '⩽'} q, and ${v.shown[0].hi!.closed ? 'filled' : 'open'} at ${word(Rr)} matches p ${TEX[v.op] === '<' ? '<' : '⩽'}.`),
      ],
    ];
  },

  mistakes(v) {
    const out: Mistake[] = [];
    const ends = 'Check the ends. An open circle (or $<$) means that number is not included; a filled circle (or $\\leqslant$) means it is.';
    const listMistakes = (part: number, test: (x: number, strictAsClosed: boolean, closedAsOpen: boolean) => boolean) => {
      for (const value of [ints((x) => test(x, true, false)), ints((x) => test(x, false, true))]) if (value.length) out.push({ part, value, say: ends });
    };
    /** I with every open end closed, or every closed end open. */
    const swap = (I: Ineq, close: boolean, open: boolean): Ineq => {
      const b = (e?: Bound) => e && { at: e.at, closed: close ? true : open ? false : e.closed };
      return { lo: b(I.lo), hi: b(I.hi) };
    };
    if (v.tier === 'KS3') {
      if (v.level === 'core') listMistakes(1, (x, c, o) => inI(x, swap(v.ask, c, o)));
      if (v.level === 'stretch') listMistakes(0, (x, c, o) => inI(x, swap(v.shown[0], c, o)) && inI(x, swap(v.shown[1], c, o)));
      return out;
    }
    if (v.level === 'core') {
      const s = solved(v);
      const relax = (op: Op, c: boolean, o: boolean): Op => (c ? (op === '<' ? '<=' : op === '>' ? '>=' : op) : o ? (op === '<=' ? '<' : op === '>=' ? '>' : op) : op);
      listMistakes(0, (x, c, o) => inI(x, swap(v.shown[0], c, o)) && holds(x, relax(s.op, c, o), s.k.toNumber()));
      if (higher(v)) {
        // Not turning the sign round when dividing by a negative number.
        const wrong = ints((x) => inI(x, v.shown[0]) && holds(x, flip(s.op), s.k.toNumber()));
        if (wrong.length) out.push({ value: wrong, say: 'When you divide both sides of an inequality by a negative number, the inequality sign turns round.' });
      }
      return out;
    }
    if (v.level === 'stretch' && !higher(v)) {
      const A = v.al - v.ga;
      const m = (v.shown[0].lo ?? v.shown[0].hi)!.at;
      out.push({ value: v.de + A * m, say: `Check the signs: $k$ is taken away from ${v.de}, so $${v.de} - k = ${A * m}$.` });
      out.push({ value: v.de - m, say: `The number line shows $x$, but you have the value of $${A}x$. Multiply by ${A}.` });
      out.push({ value: v.de - v.al * m, say: `There is an $x$ term on the right-hand side too: collect the $x$ terms first.` });
      return out;
    }
    if (v.level === 'stretch') {
      const { p, q } = pq(v);
      out.push({ value: [q, p], say: 'Look at which end gives which value. Multiplying by a negative number turns the order round, so the left end of the number line gives the bigger value.' });
      const [L, R] = [v.shown[0].lo!.at, v.shown[0].hi!.at];
      out.push({ value: [v.de + v.al * L, v.de + v.al * R], say: `Check the sign: the expression is ${v.de} − ${v.al}x, so the $x$ term is taken away.` });
      return out;
    }
    if (higher(v) && v.level === 'foundational') {
      // Not turning the sign round: the extreme integer on the other side.
      const s = solved(v);
      const k = s.k.toInt();
      const op = flip(s.op);
      const wrong = op === '>' ? k + 1 : op === '>=' ? k : op === '<' ? k - 1 : k;
      out.push({ part: 2, value: wrong, say: 'Did you turn the inequality sign round when you divided by a negative number?' });
      const s2 = s.op === '<' || s.op === '>' ? k : s.op === '<=' ? k - 1 : k + 1;
      out.push({ part: 2, value: s2, say: 'Check the end: is the inequality strict (< or >), or does it include the number (⩽ or ⩾)?' });
    }
    return out.filter((k) => !Array.isArray(k.value) || k.value.length > 0);
  },

  check(v, answers) {
    const p: string[] = [];
    const got = (t: string) => t.replace(/−/g, '-').split(',').map((s) => Number(s.trim()));
    const sameList = (t: string, want: number[]) => got(t).join() === want.join();
    // Read an inequality answer back and test it at quarter steps against a membership test.
    const parse = (t: string): ((x: number) => boolean) | null => {
      const s = t.replace(/\$/g, '').replace(/\\leqslant/g, '<=').replace(/\\geqslant/g, '>=');
      const two = /^(-?\d+) (<=|<) x (<=|<) (-?\d+)$/.exec(s);
      if (two) return (x) => holds(Number(two[1]), two[2] as Op, x) && holds(x, two[3] as Op, Number(two[4]));
      const one = /^x (<=|<|>=|>) (-?\d+)(?:\/(\d+))?$/.exec(s.replace(/\\frac\{(-?\d+)\}\{(\d+)\}/, '$1/$2').replace(/-\\frac/, '-'));
      if (one) return (x) => holds(x, one[1] as Op, Number(one[2]) / Number(one[3] ?? 1));
      return null;
    };
    const agrees = (t: string, member: (x: number) => boolean, label: string) => {
      const f = parse(t);
      if (!f) return p.push(`${label}: format`);
      for (let i = -240; i <= 240; i++) if (f(i / 4) !== member(i / 4)) return p.push(`${label}: disagrees at ${i / 4}`);
    };
    // A drawing described in words: the circles must match the ends.
    const drawn = (t: string, member: (x: number) => boolean) => {
      for (const m of t.matchAll(/(open|filled) circle at (−?\d+)/g)) {
        const at = Number(m[2].replace('−', '-'));
        if (member(at) !== (m[1] === 'filled') || member(at - 0.5) === member(at + 0.5)) p.push('drawing');
      }
      if (/right/.test(t) && !member(1000)) p.push('arrow');
      if (/left/.test(t) && !member(-1000)) p.push('arrow');
    };
    if (v.tier === 'KS3') {
      if (v.level === 'foundational') {
        agrees(answers[0].text, (x) => inI(x, v.shown[0]), 'a');
        agrees(answers[1].text, (x) => inI(x, v.shown[1]), 'b');
      } else if (v.level === 'core') {
        drawn(answers[0].text, (x) => inI(x, v.ask));
        if (!sameList(answers[1].text, ints((x) => inI(x, v.ask)))) p.push('list');
      } else if (!sameList(answers[0].text, ints((x) => inI(x, v.shown[0]) && inI(x, v.shown[1])))) p.push('list');
      return p;
    }
    const orig = (x: number) => algHolds(v, x);
    if (!higher(v)) {
      if (v.level === 'foundational') {
        agrees(answers[0].text, (x) => inI(x, v.shown[0]), 'a');
        agrees(answers[1].text, orig, 'b');
        drawn(answers[2].text, orig);
      } else if (v.level === 'core') {
        if (!sameList(answers[0].text, ints((x) => inI(x, v.shown[0]) && orig(x)))) p.push('list');
      } else {
        // With the k shown, the inequality must hold exactly where the number line says.
        const k = Number(answers[0].text.replace(/[^\d-]/g, ''));
        for (let i = -240; i <= 240; i++) {
          const x = i / 4;
          if (holds(v.al * x + k, v.op, v.ga * x + v.de) !== inI(x, v.shown[0])) {
            p.push(`k disagrees at ${x}`);
            break;
          }
        }
      }
      return p;
    }
    if (v.level === 'foundational') {
      agrees(answers[0].text, orig, 'a');
      drawn(answers[1].text, orig);
      const n = Number(answers[2].text.replace('−', '-'));
      const big = solved(v).op === '>' || solved(v).op === '>=';
      if (!orig(n) || orig(big ? n - 1 : n + 1)) p.push('extreme integer');
      return p;
    }
    if (v.level === 'core') {
      // The fraction itself, not the cleared form.
      const frac = (x: number) => holds((v.be + v.al * x) / v.m, v.op, v.de / v.m);
      if (!sameList(answers[0].text, ints((x) => inI(x, v.shown[0]) && frac(x)))) p.push('list');
      return p;
    }
    const m = /p = (-?\d+)\$, \$q = (-?\d+)/.exec(answers[0].text);
    if (!m) return ['format'];
    const [P, Qv] = [Number(m[1]), Number(m[2])];
    for (let i = -240; i <= 240; i++) {
      const x = i / 4;
      const e = v.de - v.al * x;
      if ((holds(P, v.op, e) && holds(e, v.op2, Qv)) !== inI(x, v.shown[0])) {
        p.push(`p and q disagree at ${x}`);
        break;
      }
    }
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${JSON.stringify(v.shown)}|${JSON.stringify(v.ask)}|${v.al}|${v.be}|${v.ga}|${v.de}|${v.op}|${v.op2}|${v.m}`,
});

/** H Practice (c): the integer nearest the end of the solution. */
function extreme(v: V): number {
  const s = solved(v);
  const k = s.k.toInt();
  return s.op === '>' ? k + 1 : s.op === '<' ? k - 1 : k;
}

function generateOnce(rng: Rng, level: V['level'], tier: Tier): V {
  const base: V = { level, tier, shown: [], ask: {}, al: 0, be: 0, ga: 0, de: 0, op: '<', op2: '<', m: 1, x0: -5, x1: 5 };
  const bound = (lo: number, hi: number): Bound => ({ at: rng.int(lo, hi), closed: rng.chance(0.5) });
  const double = (): Ineq => {
    const lo = bound(-5, 2);
    const hi = { at: lo.at + rng.int(2, 5), closed: rng.chance(0.5) };
    return { lo, hi };
  };
  const single = (): Ineq => (rng.chance(0.5) ? { lo: bound(-4, 3) } : { hi: bound(-3, 4) });
  const op = () => rng.pick(['<', '<=', '>', '>='] as const);
  /** Fit the number line round these ends. */
  const fit = (v: V, ends: number[]) => {
    const lo = Math.min(...ends);
    const hi = Math.max(...ends);
    ensure(hi - lo <= 8, 'ends close enough to draw');
    v.x0 = lo - rng.int(1, 9 - (hi - lo));
    v.x1 = v.x0 + 10;
    ensure(v.x1 >= hi + 1, 'room at the right-hand end');
    return v;
  };
  const endsOf = (...I: Ineq[]) => I.flatMap((i) => [i.lo?.at, i.hi?.at]).filter((x): x is number => x !== undefined);
  const count = (test: (x: number) => boolean) => ints(test).length;

  if (tier === 'KS3') {
    if (level === 'foundational') {
      const v = { ...base, shown: [single(), double()] };
      return fit(v, endsOf(...v.shown));
    }
    if (level === 'core') {
      const ask = double();
      ensure(count((x) => inI(x, ask)) >= 2 && count((x) => inI(x, ask)) <= 4, 'a short list');
      return fit({ ...base, ask }, endsOf(ask));
    }
    const a: Ineq = { lo: bound(-4, 2) };
    const b: Ineq = { hi: { at: a.lo!.at + rng.int(2, 5), closed: rng.chance(0.5) } };
    const shown = rng.chance(0.5) ? [a, b] : [b, a];
    const n = count((x) => inI(x, a) && inI(x, b));
    ensure(n >= 2 && n <= 4, 'a short list');
    return fit({ ...base, shown }, endsOf(a, b));
  }

  const H = tier === 'H';
  if (!H && level === 'foundational') {
    // ax + b op c, solution a whole number.
    const al = rng.int(2, 6);
    const k = rng.int(-4, 5);
    const be = nz(rng, -9, 9);
    const v = { ...base, shown: [double()], al, be, de: al * k + be, op: op() };
    ensure(v.de !== 0, 'a number on the right');
    return fit(v, [...endsOf(v.shown[0]), k]);
  }
  if (H && level === 'foundational') {
    // c − ax op bx + d: collecting x on the left gives a negative coefficient.
    const al = -rng.int(1, 5);
    const ga = rng.int(1, 4);
    const k = rng.int(-4, 5);
    const de = nz(rng, -9, 9);
    const be = de + (ga - al) * k;
    ensure(be !== 0 && Math.abs(be) <= 30, 'a sensible constant');
    return fit({ ...base, al, ga, be, de, op: op() }, [k]);
  }
  if (level === 'core') {
    const shown = single();
    let v: V;
    if (!H) {
      const al = rng.int(2, 5);
      const be = nz(rng, -9, 9);
      const de = nz(rng, -12, 20);
      const o = shown.lo ? rng.pick(['<', '<='] as const) : rng.pick(['>', '>='] as const);
      v = { ...base, shown: [shown], al, be, de, op: o };
    } else {
      // (r − qx)/m op t, written with r first; the x term is negative.
      const m = rng.int(2, 4);
      const q = rng.int(2, 5);
      const r = nz(rng, -8, 12);
      const t = nz(rng, -5, 6);
      ensure(gcdInt(gcdInt(Math.abs(r), q), m) === 1, 'a fraction that does not simplify');
      // Dividing by −q turns the sign round, so the solved bound goes the other way from the number line's.
      const o = shown.lo ? rng.pick(['>', '>='] as const) : rng.pick(['<', '<='] as const);
      v = { ...base, shown: [shown], al: -q, be: r, de: m * t, op: o, m };
    }
    const s = solved(v);
    const n = count((x) => inI(x, shown) && algHolds(v, x));
    ensure(n >= 2 && n <= 4, 'a short list');
    ensure(!s.k.isInt() || rng.chance(0.4), 'mostly a fraction to think about');
    return fit(v, [...endsOf(shown), Math.round(s.k.toNumber())]);
  }
  if (!H) {
    // ax + k op bx + c, with a > b: x op m on the number line.
    const ga = rng.int(1, 4);
    const al = ga + rng.int(1, 4);
    const mEnd = rng.int(-4, 5);
    const de = nz(rng, -10, 12);
    const o = op();
    const be = de - (al - ga) * mEnd; // k
    ensure(be !== 0 && Math.abs(be) <= 30, 'a sensible k');
    const shown = asIneq(o, mEnd);
    return fit({ ...base, shown: [shown], al, be, ga, de, op: o }, [mEnd]);
  }
  // p op c − ax op2 q: x from (c − q)/a (closed when op2 is ⩽) to (c − p)/a (closed when op is ⩽).
  const al = rng.int(2, 5);
  const de = nz(rng, -6, 12);
  const L = rng.int(-4, 2);
  const R = L + rng.int(2, 5);
  const o = rng.pick(['<', '<='] as const);
  const o2 = rng.pick(['<', '<='] as const);
  const shown: Ineq = { lo: { at: L, closed: o2 === '<=' }, hi: { at: R, closed: o === '<=' } };
  const v = { ...base, shown: [shown], al, de, op: o, op2: o2 };
  const { p, q } = pq(v);
  ensure(p !== 0 && q !== 0 && Math.abs(p) <= 30 && Math.abs(q) <= 30, 'sensible p and q');
  return fit(v, [L, R]);
}
