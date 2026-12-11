import { defineTemplate, type Tier } from '../../engine/types';
import { part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, fracTex } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Working backwards from a probability to an unknown number of counters (or
 * an unknown probability). Written for this site.
 *
 * - F: two bags, P(both red) given: how many red in the first bag; a spinner
 *   with P(red twice) given; two bags with P(same colour) given (linear).
 * - H: two bags with x and kx red (a square root); a counter moved from one
 *   bag to another, then P(red) given; k more blue than red taken without
 *   replacement, P(both blue) given (a quadratic).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  col: number;
  nA: number; // counters in bag A
  rA: number; // red in bag A (the unknown x for F foundational / H foundational)
  nB: number; // counters in bag B (H core: blue in bag B)
  rB: number; // red in bag B (F stretch: the unknown blue; H core: the unknown red; H stretch: k)
  k: number; // H foundational: bag B has k × x red
  s: Q; // F core: P(red) on the spinner
}

const COLOURS = [
  ['red', 'blue'],
  ['green', 'white'],
  ['yellow', 'black'],
] as const;

const ONE = Q.of(1);
const fr = (n: number, d: number) => `\\frac{${n}}{${d}}`;
const cnt = (n: number, colour: string) => `${n} ${colour} counter${n === 1 ? '' : 's'}`;

/** The probability the question gives. */
function given(v: V): Q {
  const H = v.tier === 'H';
  if (!H && v.level === 'foundational') return Q.of(v.rA * v.rB, v.nA * v.nB);
  if (!H && v.level === 'core') return v.s.mul(v.s);
  if (!H) {
    const bA = v.nA - v.rA;
    return Q.of(v.rA * v.rB + bA * v.k, v.nA * (v.rB + v.k));
  }
  if (v.level === 'foundational') return Q.of(v.rA * v.k * v.rA, v.nA * v.nB);
  if (v.level === 'core') {
    const bA = v.nA - v.rA;
    // A red moved: x + 1 red out of x + blue + 1; a blue moved: x red out of x + blue + 1.
    return Q.of(v.rA * (v.rB + 1) + bA * v.rB, v.nA * (v.rB + v.nB + 1));
  }
  const r = v.rA;
  const k = v.rB;
  return Q.of((r + k) * (r + k - 1), (2 * r + k) * (2 * r + k - 1));
}

/** H stretch: the quadratic A r² + B r + C = 0 (A > 0), in lowest terms. */
function quadratic(v: V): [number, number, number] {
  const P = given(v);
  const u = Number(P.n);
  const w = Number(P.d);
  const k = v.rB;
  let co = [4 * u - w, (2 * k - 1) * (2 * u - w), (u - w) * (k * k - k)];
  const g = co.reduce((a, b) => gcdInt(a, Math.abs(b)), 0);
  co = co.map((c) => c / g);
  return co as [number, number, number];
}
const signed = (c: number, x: string) => (c === 0 ? '' : `${c < 0 ? ' - ' : ' + '}${Math.abs(c) === 1 && x ? '' : Math.abs(c)}${x}`);
const quadTex = ([a, b, c]: [number, number, number]) => `${a === 1 ? '' : a}r^2${signed(b, 'r')}${signed(c, '')} = 0`;

export default defineTemplate<V>({
  id: 'prob-tree-reverse',
  title: 'Tree diagrams: finding the unknown',
  strand: 'Probability',
  subtopic: 'Tree diagrams',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'backwards',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const v: V = { level, tier, name, col: rng.int(0, COLOURS.length - 1), nA: 0, rA: 0, nB: 0, rB: 0, k: 0, s: Q.of(0) };
    const H = tier === 'H';
    if (!H && level === 'foundational') {
      const nA = rng.pick([5, 8, 10, 12]);
      const nB = rng.pick([4, 5, 6, 8, 10]);
      return { ...v, nA, nB, rA: rng.int(1, nA - 1), rB: rng.int(1, nB - 1) };
    }
    if (!H && level === 'core') return { ...v, s: Q.of(rng.pick([2, 3, 4, 6, 7, 8, 9]), 10) };
    if (!H) {
      // Bag A: rA red of nA; bag B: rB red and k blue (k is the unknown).
      const nA = rng.int(4, 8);
      const rA = rng.int(1, nA - 1);
      const rB = rng.int(2, 8);
      const k = rng.int(2, 8);
      const w = { ...v, nA, rA, rB, k };
      const P = given(w);
      ensure(P.d <= 40n, 'a friendly probability');
      ensure(!P.mul(nA).eq(nA - rA), 'the unknown must be fixed by the probability');
      return w;
    }
    if (level === 'foundational') {
      const nA = rng.pick([6, 8, 10, 12]);
      const nB = rng.pick([8, 10, 12, 15]);
      const k = rng.int(2, 3);
      const x = rng.int(2, Math.min(nA - 1, Math.floor((nB - 1) / k)));
      return { ...v, nA, nB, rA: x, k };
    }
    if (level === 'core') {
      const nA = rng.int(4, 8);
      const rA = rng.int(1, nA - 1);
      const blueB = rng.int(2, 7);
      const x = rng.int(1, 8);
      const w = { ...v, nA, rA, nB: blueB, rB: x };
      ensure(given(w).d <= 60n, 'a friendly probability');
      return w;
    }
    const k = rng.int(2, 5);
    const r = rng.int(2, 12);
    const w = { ...v, rA: r, rB: k };
    ensure(given(w).d <= 60n, 'a friendly probability');
    return w;
  },

  validate(v) {
    const P = given(v);
    return P.gt(0) && P.lt(1) ? [] : ['a probability between 0 and 1'];
  },

  render(v) {
    const [red, blue] = COLOURS[v.col];
    const n = v.name;
    const P = frac(given(v));
    const H = v.tier === 'H';
    if (!H && v.level === 'foundational')
      return {
        stem: [text(`Bag A contains ${v.nA} counters. Some of the counters are ${red} and the rest are ${blue}.`), text(`Bag B contains ${cnt(v.rB, red)} and ${cnt(v.nB - v.rB, blue)}.`), text(`${n} takes at random one counter from each bag.`), text(`The probability that both counters are ${red} is ${P}`)],
        parts: [part('a', 3, text(`Work out the number of ${red} counters in bag A.`)), part('b', 2, text(`Work out the probability that neither counter is ${red}.`))],
      };
    if (!H && v.level === 'core')
      return {
        stem: [text(`${n} spins a biased spinner twice. The spinner can land on ${red} or ${blue}.`), text(`The probability that the spinner lands on ${red} both times is ${dec(v.s.mul(v.s))}`)],
        parts: [single(3, text(`Work out the probability that the spinner lands on ${blue} both times.`))],
      };
    if (!H)
      return {
        stem: [text(`Bag A contains ${cnt(v.rA, red)} and ${cnt(v.nA - v.rA, blue)}.`), text(`Bag B contains ${cnt(v.rB, red)} and $x$ ${blue} counters.`), text(`${n} takes at random one counter from each bag.`), text(`The probability that the two counters are the same colour is ${P}`)],
        parts: [single(4, text('Work out the value of $x$.'))],
      };
    if (v.level === 'foundational')
      return {
        stem: [text(`Bag A contains ${v.nA} counters. $x$ of the counters are ${red}.`), text(`Bag B contains ${v.nB} counters. $${v.k}x$ of the counters are ${red}.`), text(`${n} takes at random one counter from each bag.`), text(`The probability that both counters are ${red} is ${P}`)],
        parts: [part('a', 3, text('Work out the value of $x$.')), part('b', 2, text(`Work out the probability that at least one of the counters is ${red}.`))],
      };
    if (v.level === 'core')
      return {
        stem: [text(`Bag A contains ${cnt(v.rA, red)} and ${cnt(v.nA - v.rA, blue)}.`), text(`Bag B contains $x$ ${red} counters and ${cnt(v.nB, blue)}.`), text(`${n} takes at random a counter from bag A and puts it into bag B.`), text(`${n} then takes at random a counter from bag B.`), text(`The probability that this counter is ${red} is ${P}`)],
        parts: [single(4, text('Work out the value of $x$.'))],
      };
    return {
      stem: [text(`A bag contains only ${red} counters and ${blue} counters.`), text(`There are ${v.rB} more ${blue} counters than ${red} counters.`), text(`${n} takes at random two counters from the bag, without replacement.`), text(`The probability that both counters are ${blue} is ${P}`)],
      parts: [single(5, text(`Work out the number of ${red} counters in the bag.`))],
    };
  },

  answer(v) {
    const H = v.tier === 'H';
    if (!H && v.level === 'foundational') return [{ text: String(v.rA) }, { text: frac(Q.of((v.nA - v.rA) * (v.nB - v.rB), v.nA * v.nB)) }];
    if (!H && v.level === 'core') return [{ text: dec(ONE.sub(v.s).pow(2)) }];
    if (!H) return [{ text: `$x = ${v.k}$` }];
    if (v.level === 'foundational') return [{ text: `$x = ${v.rA}$` }, { text: frac(ONE.sub(Q.of((v.nA - v.rA) * (v.nB - v.k * v.rA), v.nA * v.nB))) }];
    if (v.level === 'core') return [{ text: `$x = ${v.rB}$` }];
    return [{ text: `${v.rA} ${COLOURS[v.col][0]} counters` }];
  },

  markScheme(v) {
    const [red, blue] = COLOURS[v.col];
    const P = given(v);
    const Pt = fracTex(P);
    const H = v.tier === 'H';
    if (!H && v.level === 'foundational') {
      const bA = v.nA - v.rA;
      const bB = v.nB - v.rB;
      return [
        [
          step('M1', `$\\frac{x}{${v.nA}} \\times ${fr(v.rB, v.nB)} = ${Pt}$`, `Call the number of ${red} counters in bag A x. Multiply along the ${red}, ${red} path.`),
          step('M1', `$x = ${Pt} \\times ${v.nA} \\times ${v.nB} ${DIV} ${v.rB}$`, 'Undo each operation to get x on its own.'),
          step('A1', `${v.rA}`, `Check: ${v.rA}/${v.nA} × ${v.rB}/${v.nB} = ${v.rA * v.rB}/${v.nA * v.nB}`),
        ],
        [step('M1', `$${fr(bA, v.nA)} \\times ${fr(bB, v.nB)}$`, `Bag A has ${v.nA} ${MINUS} ${v.rA} = ${bA} ${blue}; bag B has ${bB} ${blue}.`), step('A1', frac(Q.of(bA * bB, v.nA * v.nB)), 'Simplify if you can.')],
      ];
    }
    if (!H && v.level === 'core') {
      const ns = ONE.sub(v.s);
      return [[step('M1', `$\\sqrt{${dec(v.s.mul(v.s))}} = ${dec(v.s)}$`, `P(${red}) × P(${red}) = ${dec(v.s.mul(v.s))}, so P(${red}) is the square root.`), step('M1', `1 ${MINUS} ${dec(v.s)} = ${dec(ns)}; ${dec(ns)} ${TIMES} ${dec(ns)}`, `P(${blue}) = 1 − P(${red}), then multiply for two spins.`), step('A1', dec(ns.mul(ns)), `Not 1 − ${dec(v.s.mul(v.s))}: that is “not ${red} both times”, which includes one of each colour.`)]];
    }
    if (!H) {
      const bA = v.nA - v.rA;
      return [
        [
          step('P1', `$${fr(v.rA, v.nA)} \\times \\frac{${v.rB}}{${v.rB} + x}$ or $${fr(bA, v.nA)} \\times \\frac{x}{${v.rB} + x}$`, `Bag B has ${v.rB} + x counters. Multiply along a same-colour path.`),
          step('P1', `$\\frac{${v.rA * v.rB} + ${bA}x}{${v.nA}(${v.rB} + x)} = ${Pt}$`, 'Add the two same-colour paths and set equal to the probability given.'),
          step('P1', `$${P.d}(${v.rA * v.rB} + ${bA}x) = ${Number(P.n) * v.nA}(${v.rB} + x)$`, 'Cross-multiply, then collect the x terms on one side.'),
          step('A1', `$x = ${v.k}$`, `Check: ${v.rA}/${v.nA} × ${v.rB}/${v.rB + v.k} + ${bA}/${v.nA} × ${v.k}/${v.rB + v.k} = ${P.n}/${P.d}`),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const x = v.rA;
      const sq = P.mul(v.nA * v.nB).div(v.k);
      const none = Q.of((v.nA - x) * (v.nB - v.k * x), v.nA * v.nB);
      return [
        [step('M1', `$\\frac{x}{${v.nA}} \\times \\frac{${v.k}x}{${v.nB}} = ${Pt}$`, `Multiply along the ${red}, ${red} path.`), step('M1', `$${v.k}x^2 = ${Pt} \\times ${v.nA * v.nB}$, so $x^2 = ${dec(sq)}$`, 'Rearrange to get x² on its own.'), step('A1', `$x = ${x}$`, 'x is a number of counters, so take the positive square root.')],
        [step('M1', `$1 - ${fr(v.nA - x, v.nA)} \\times ${fr(v.nB - v.k * x, v.nB)}$`, `“At least one ${red}” is everything except “no ${red}”. Bag B has ${v.k * x} ${red}, so ${v.nB - v.k * x} are not ${red}.`), step('A1', frac(ONE.sub(none)), 'Simplify if you can.')],
      ];
    }
    if (v.level === 'core') {
      const bA = v.nA - v.rA;
      const m = v.nB + 1;
      return [
        [
          step('P1', `$${fr(v.rA, v.nA)} \\times \\frac{x + 1}{x + ${m}}$`, `If a ${red} counter is moved, bag B has x + 1 ${red} out of x + ${m}.`),
          step('P1', `$${fr(bA, v.nA)} \\times \\frac{x}{x + ${m}}$`, `If a ${blue} counter is moved, bag B still has x ${red} but x + ${m} counters.`),
          step('P1', `$\\frac{${v.nA}x + ${v.rA}}{${v.nA}(x + ${m})} = ${Pt}$`, 'Add the paths, set equal to the probability given, then cross-multiply and solve.'),
          step('A1', `$x = ${v.rB}$`, `Check by putting x = ${v.rB} back in.`),
        ],
      ];
    }
    const k = v.rB;
    const q = quadratic(v);
    const other = Q.of(q[2], q[0] * v.rA); // the product of the roots is C/A
    return [
      [
        step('P1', `$\\frac{r + ${k}}{2r + ${k}} \\times \\frac{r + ${k - 1}}{2r + ${k - 1}}$`, `With r ${red}, there are r + ${k} ${blue} and 2r + ${k} counters. After one ${blue} is taken, one fewer of each.`),
        step('P1', `$\\frac{(r + ${k})(r + ${k - 1})}{(2r + ${k})(2r + ${k - 1})} = ${Pt}$`, 'Set it equal to the probability given.'),
        step('P1', `$${quadTex(q)}$`, 'Cross-multiply, expand both sides and collect everything on one side.'),
        step('P1', `$r = ${v.rA}$ or $r = ${fracTex(other)}$`, 'Solve the quadratic (factorise or use the formula).'),
        step('A1', `${v.rA}`, 'r must be a positive whole number.'),
      ],
    ];
  },

  check(v, answers) {
    const P = given(v);
    const H = v.tier === 'H';
    const num = (t: string) => Number((/(\d+)/.exec(t) ?? ['', 'NaN'])[1]);
    const hits = (f: (x: number) => Q) => Array.from({ length: 300 }, (_, i) => i).filter((x) => f(x).eq(P));
    let found: number[] = [];
    if (!H && v.level === 'foundational') found = hits((x) => Q.of(x * v.rB, v.nA * v.nB));
    else if (!H && v.level === 'core') {
      const ok = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((t) => Q.of(t * t, 100).eq(P));
      return ok.length === 1 && answers[0].text === dec(Q.of((10 - ok[0]) ** 2, 100)) ? [] : ['spinner'];
    } else if (!H) found = hits((x) => Q.of(v.rA * v.rB + (v.nA - v.rA) * x, v.nA * (v.rB + x)));
    else if (v.level === 'foundational') found = hits((x) => Q.of(v.k * x * x, v.nA * v.nB));
    else if (v.level === 'core') found = hits((x) => Q.of(v.rA * (x + 1) + (v.nA - v.rA) * x, v.nA * (x + v.nB + 1)));
    else found = hits((r) => (r === 0 ? Q.of(-1) : Q.of((r + v.rB) * (r + v.rB - 1), (2 * r + v.rB) * (2 * r + v.rB - 1))));
    if (found.length !== 1 || num(answers[0].text) !== found[0]) return [`unknown: found ${found.join(', ')}`];
    if (H && v.level === 'stretch') {
      // The quadratic must have this root.
      const [a, b, c] = quadratic(v);
      if (a * found[0] ** 2 + b * found[0] + c !== 0) return ['quadratic'];
    }
    return [];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.nA}|${v.rA}|${v.nB}|${v.rB}|${v.k}|${v.s}`,
});
