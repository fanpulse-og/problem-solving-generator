import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, text, TIMES } from '../../engine/blocks';
import { ensure, int, linTex, polyTex } from '../../engine/format';

/**
 * Modelled on Set 23 1F Q17 (rectangle with sides in x: the perimeter is
 * given, find the area), June 2022 1F Q24 / 1H Q5 (a triangle and a square
 * have the same perimeter: work out the area of the square) and Set 24 2F Q20
 * (one perimeter is more than another: compare the areas). check() searches
 * whole-number values of x.
 *
 * KS3 and Higher ask different questions (Foundation is unchanged):
 * - KS3: simplify a triangle's perimeter then solve; an equilateral triangle
 *   and a square with the same perimeter (scaffolded); a rectangle described
 *   in words (length is k times the width plus u), perimeter given, find the area.
 * - Higher: show that a rectangle's area is a quadratic, then use its perimeter;
 *   a square's area is N more than a rectangle's (the x² terms cancel); a
 *   rectangle's area is given, so solve a quadratic with leading coefficient 2.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  area?: number; // Higher stretch: the given area; Higher core: the difference in areas
  x: number; // the solution
  // foundational: rectangle (a x + b) by (x + d)
  a: number;
  b: number;
  d: number;
  // core: triangle sides x + p, 2x + q, 3x − r; square side x + s
  p: number;
  q: number;
  r: number;
  s: number;
  // stretch: rectangle (2x + u) by (x − w); square (x + t); perimeters differ by D
  u: number;
  w: number;
  t: number;
}

const m = (e: string) => `$${e}$`;
const lin = (a: number, b: number) => m(`(${linTex(a, b)})`);

export default defineTemplate<V>({
  id: 'alg-shape-expressions',
  title: 'Forming equations from shapes',
  strand: 'Algebra',
  subtopic: 'Forming & solving equations',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'form-solve',
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    if (tier === 'KS3' || tier === 'H') return generateOther(rng, tier, level);
    const x = rng.int(2, 10);
    const base: V = { level, tier: 'F', x, a: 0, b: 0, d: 0, p: 0, q: 0, r: 0, s: 0, u: 0, w: 0, t: 0 };
    if (level === 'foundational') {
      const a = rng.int(2, 3);
      const b = rng.int(-3, 8);
      const d = rng.int(1, 6);
      ensure(b !== 0 && a * x + b > x + d && x + d > 0, 'length longer than width');
      return { ...base, a, b, d };
    }
    if (level === 'core') {
      const [p, q, r] = [rng.int(1, 9), rng.int(1, 9), rng.int(1, 9)];
      const sides = [x + p, 2 * x + q, 3 * x - r];
      ensure(sides.every((l) => l > 0) && sides.every((l, i) => l < sides[(i + 1) % 3] + sides[(i + 2) % 3]), 'a real triangle');
      const fourS = 2 * x + p + q - r;
      ensure(fourS % 4 === 0 && fourS / 4 >= 1, 'whole-number square side');
      return { ...base, p, q, r, s: fourS / 4 };
    }
    const [u, w, t] = [rng.int(1, 8), rng.int(1, 4), rng.int(1, 6)];
    ensure(x - w > 0, 'positive width');
    ensure(2 * x + 2 * u - 2 * w - 4 * t > 0, 'the rectangle has the longer perimeter');
    ensure((2 * x + u) * (x - w) !== (x + t) ** 2, 'different areas');
    return { ...base, u, w, t };
  },

  validate(v) {
    if (isOther(v)) return validateOther(v);
    return v.x > 0 ? [] : ['x must be positive'];
  },

  render(v) {
    if (isOther(v)) return renderOther(v);
    if (v.level === 'foundational') {
      const P = 2 * ((v.a + 1) * v.x + v.b + v.d);
      return {
        stem: [text(`A rectangle has length ${lin(v.a, v.b)} cm and width ${lin(1, v.d)} cm.`), text(`The perimeter of the rectangle is ${P} cm.`)],
        parts: [part('a', 3, text('Work out the value of $x$')), part('b', 1, text('Work out the area of the rectangle.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`The sides of a triangle are ${lin(1, v.p)} cm, ${lin(2, v.q)} cm and ${lin(3, -v.r)} cm.`), text(`The sides of a square are ${lin(1, v.s)} cm.`), text('The triangle and the square have the same perimeter.')],
        parts: [single(4, text('Work out the area of the square.'))],
      };
    }
    const D = 2 * (3 * v.x + v.u - v.w) - 4 * (v.x + v.t);
    return {
      stem: [text(`A rectangle has length ${lin(2, v.u)} cm and width ${lin(1, -v.w)} cm.`), text(`A square has sides of length ${lin(1, v.t)} cm.`), text(`The perimeter of the rectangle is ${D} cm more than the perimeter of the square.`)],
      parts: [single(5, text('Which shape has the greater area, and by how much?'), text('You must show your working.'))],
    };
  },

  answer(v) {
    if (isOther(v)) return answerOther(v);
    const x = v.x;
    if (v.level === 'foundational') return [{ text: `$x = ${x}$` }, { text: `${int((v.a * x + v.b) * (x + v.d))} cm²` }];
    if (v.level === 'core') return [{ text: `${int((x + v.s) ** 2)} cm²` }];
    const R = (2 * x + v.u) * (x - v.w);
    const S = (x + v.t) ** 2;
    return [{ text: `The ${R > S ? 'rectangle' : 'square'}, by ${int(Math.abs(R - S))} cm²` }];
  },

  markScheme(v) {
    if (isOther(v)) return schemeOther(v);
    const x = v.x;
    if (v.level === 'foundational') {
      const P = 2 * ((v.a + 1) * x + v.b + v.d);
      const k = 2 * (v.b + v.d);
      return [
        [
          step('M1', m(`2(${linTex(v.a, v.b)}) + 2(${linTex(1, v.d)}) = ${P}`), 'Perimeter = all four sides: two lengths and two widths.'),
          step('M1', m(`${linTex(2 * (v.a + 1), k)} = ${P}`), 'Expand the brackets and collect like terms.'),
          step('A1', m(`x = ${x}`), `${k >= 0 ? 'Subtract' : 'Add'} ${Math.abs(k)} from both sides, then divide by ${2 * (v.a + 1)}.`),
        ],
        [step('B1', `${v.a * x + v.b} ${TIMES} ${x + v.d} = ${int((v.a * x + v.b) * (x + v.d))} cm²`, `Put x = ${x} into each side first: length ${v.a * x + v.b} cm, width ${x + v.d} cm.`)],
      ];
    }
    if (v.level === 'core') {
      const k = v.p + v.q - v.r;
      return [
        [
          step('M1', `Triangle: ${m(linTex(6, k))}; square: ${m(`4(${linTex(1, v.s)}) = ${linTex(4, 4 * v.s)}`)}`, 'Add the three sides of the triangle; the square has four equal sides.'),
          step('M1', m(`${linTex(6, k)} = ${linTex(4, 4 * v.s)}`), 'Same perimeter, so set them equal.'),
          step('A1', m(`2x = ${4 * v.s - k}, x = ${x}`), 'Collect x on one side, numbers on the other.'),
          step('A1', `Side ${x + v.s} cm, area ${x + v.s}² = ${int((x + v.s) ** 2)} cm²`, 'The question asks for the AREA of the square, not x.'),
        ],
      ];
    }
    const D = 2 * (3 * x + v.u - v.w) - 4 * (x + v.t);
    const R = (2 * x + v.u) * (x - v.w);
    const S = (x + v.t) ** 2;
    return [
      [
        step('M1', `Rectangle: ${m(`2(${linTex(2, v.u)}) + 2(${linTex(1, -v.w)}) = ${linTex(6, 2 * (v.u - v.w))}`)}; square: ${m(linTex(4, 4 * v.t))}`, 'Write an expression for each perimeter.'),
        step('M1', m(`${linTex(6, 2 * (v.u - v.w))} - (${linTex(4, 4 * v.t)}) = ${D}`), `“${D} cm more” means the difference is ${D}.`),
        step('A1', m(`${linTex(2, 2 * (v.u - v.w) - 4 * v.t)} = ${D}, x = ${x}`), 'Simplify and solve.'),
        step('M1', `Rectangle ${2 * x + v.u} ${TIMES} ${x - v.w} = ${int(R)} cm²; square ${x + v.t}² = ${int(S)} cm²`, 'Substitute x into the side lengths, then find each area.'),
        step('A1', `The ${R > S ? 'rectangle' : 'square'}, by ${int(Math.abs(R - S))} cm²`, 'A longer perimeter does not always mean a bigger area.'),
      ],
    ];
  },

  check(v, answers) {
    if (isOther(v)) return checkOther(v, answers);
    const p: string[] = [];
    // Search for the whole number x that fits the given facts, then recompute.
    const fits = (x: number) =>
      v.level === 'foundational'
        ? 2 * (v.a * x + v.b) + 2 * (x + v.d) === 2 * ((v.a + 1) * v.x + v.b + v.d)
        : v.level === 'core'
          ? x + v.p + 2 * x + v.q + 3 * x - v.r === 4 * (x + v.s)
          : 2 * (2 * x + v.u) + 2 * (x - v.w) - 4 * (x + v.t) === 2 * (3 * v.x + v.u - v.w) - 4 * (v.x + v.t);
    const sols = Array.from({ length: 100 }, (_, i) => i + 1).filter(fits);
    if (sols.length !== 1) return ['x is not unique'];
    const x = sols[0];
    if (v.level === 'foundational') {
      if (answers[0].text !== `$x = ${x}$` || answers[1].text !== `${int((v.a * x + v.b) * (x + v.d))} cm²`) p.push('rectangle');
    } else if (v.level === 'core') {
      if (answers[0].text !== `${int((x + v.s) * (x + v.s))} cm²`) p.push('square area');
    } else {
      const diff = (2 * x + v.u) * (x - v.w) - (x + v.t) * (x + v.t);
      if (!answers[0].text.includes(diff > 0 ? 'rectangle' : 'square') || !answers[0].text.includes(int(Math.abs(diff)))) p.push('comparison');
    }
    return p;
  },

  key: (v) => `${isOther(v) ? `${v.tier}|${v.area}|` : ''}${v.level}|${v.x}|${v.a}|${v.b}|${v.d}|${v.p}|${v.q}|${v.r}|${v.s}|${v.u}|${v.w}|${v.t}`,
});

// ---------------------------------------------------------------- KS3 and Higher versions

const isOther = (v: V) => v.tier === 'KS3' || v.tier === 'H';

function generateOther(rng: Rng, tier: 'KS3' | 'H', level: V['level']): V {
  const base: V = { level, tier, x: 0, a: 0, b: 0, d: 0, p: 0, q: 0, r: 0, s: 0, u: 0, w: 0, t: 0 };
  if (tier === 'KS3') {
    if (level === 'foundational') {
      const [p, q] = [rng.int(1, 9), rng.int(1, 9)];
      ensure(p !== q, 'different sides');
      return { ...base, x: rng.int(2, 9), p, q };
    }
    if (level === 'core') {
      // p = 2j and x with the same parity as j make 2x + 3p a multiple of 4.
      const j = rng.int(1, 4);
      const x = rng.pick([2, 3, 4, 5, 6, 7, 8, 9].filter((n) => n % 2 === j % 2));
      const p = 2 * j;
      return { ...base, x, p, s: (2 * x + 3 * p) / 4 };
    }
    // Width x, length a·x + u.
    return { ...base, x: rng.int(3, 12), a: rng.int(2, 3), u: rng.int(1, 8) };
  }
  if (level === 'foundational') return { ...base, x: rng.int(2, 10), b: rng.int(1, 7), d: rng.int(1, 6) };
  if (level === 'core') {
    // Chosen so that the width is positive and the x terms do not cancel (2t − u + w ≥ 1).
    const x = rng.int(2, 10);
    const t = rng.int(1, 6);
    const w = rng.int(1, Math.min(5, x - 1));
    const u = rng.int(1, Math.min(9, 2 * t + w - 1));
    const N = (x + t) ** 2 - (x + u) * (x - w);
    return { ...base, x, t, u, w, area: N };
  }
  const x = rng.int(3, 10);
  const u = rng.int(1, 7);
  const w = rng.int(1, Math.min(4, x - 2));
  return { ...base, x, u, w, area: (2 * x + u) * (x - w) };
}

function validateOther(v: V): string[] {
  if (v.x <= 0) return ['x must be positive'];
  if (v.tier === 'H' && v.level !== 'foundational' && v.x <= v.w) return ['positive width'];
  return [];
}

const cm = (e: string) => `$${e}$ cm`;

function renderOther(v: V) {
  const x = v.x;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [text(`A triangle has sides of length ${lin(1, v.p)} cm, ${lin(1, v.q)} cm and ${cm('2x')}.`)],
        parts: [part('a', 2, text('Write an expression, in its simplest form, for the perimeter of the triangle.')), part('b', 2, text(`The perimeter of the triangle is ${4 * x + v.p + v.q} cm.`), text('Work out the value of $x$'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`An equilateral triangle has sides of length ${lin(2, v.p)} cm.`), text(`A square has sides of length ${lin(1, v.s)} cm.`), text('The triangle and the square have the same perimeter.')],
        parts: [part('a', 1, text('Write down an expression for the perimeter of the triangle.')), part('b', 3, text('Work out the length of one side of the square.'))],
      };
    }
    const P = 2 * ((v.a + 1) * x + v.u);
    return {
      stem: [text(`The length of a rectangle is ${v.u} cm more than ${v.a === 2 ? 'twice' : 'three times'} its width.`), text(`The perimeter of the rectangle is ${P} cm.`)],
      parts: [single(4, text('Work out the area of the rectangle.'), text('You must show your working.'))],
    };
  }
  if (v.level === 'foundational') {
    const P = 2 * (3 * x + v.b + v.d);
    return {
      stem: [text(`A rectangle has length ${lin(2, v.b)} cm and width ${lin(1, v.d)} cm.`)],
      parts: [
        part('a', 2, text(`Show that the area, $A$ cm², of the rectangle is given by $A = ${polyTex([2, 2 * v.d + v.b, v.b * v.d])}$`)),
        part('b', 3, text(`The perimeter of the rectangle is ${P} cm.`), text('Work out the area of the rectangle.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [text(`A square has sides of length ${lin(1, v.t)} cm.`), text(`A rectangle has length ${lin(1, v.u)} cm and width ${lin(1, -v.w)} cm.`), text(`The area of the square is ${v.area} cm² more than the area of the rectangle.`)],
      parts: [single(5, text('Work out the perimeter of the square.'), text('You must show your working.'))],
    };
  }
  return {
    stem: [text(`A rectangle has length ${lin(2, v.u)} cm and width ${lin(1, -v.w)} cm.`), text(`The area of the rectangle is ${int(v.area!)} cm²`)],
    parts: [single(5, text('Work out the perimeter of the rectangle.'), text('You must show all your working.'))],
  };
}

function answerOther(v: V) {
  const x = v.x;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `$${linTex(4, v.p + v.q)}$` }, { text: `$x = ${x}$` }];
    if (v.level === 'core') return [{ text: `$${linTex(6, 3 * v.p)}$` }, { text: `${x + v.s} cm` }];
    return [{ text: `${int(x * (v.a * x + v.u))} cm²` }];
  }
  if (v.level === 'foundational') return [{ text: `$(${linTex(2, v.b)})(${linTex(1, v.d)}) = ${polyTex([2, 2 * v.d + v.b, v.b * v.d])}$` }, { text: `${int((2 * x + v.b) * (x + v.d))} cm²` }];
  if (v.level === 'core') return [{ text: `${4 * (x + v.t)} cm` }];
  return [{ text: `${2 * (2 * x + v.u) + 2 * (x - v.w)} cm` }];
}

function schemeOther(v: V) {
  const x = v.x;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const k = v.p + v.q;
      const P = 4 * x + k;
      return [
        [step('M1', m(`x + ${v.p} + x + ${v.q} + 2x`), 'Perimeter: add the three sides.'), step('A1', m(linTex(4, k)), 'Collect the x terms and the numbers.')],
        [step('M1', m(`${linTex(4, k)} = ${P}`) + `, so ${m(`4x = ${P - k}`)}`, `Set your expression equal to ${P} and subtract ${k}.`), step('A1', m(`x = ${x}`), 'Divide by 4. Check: the sides add up to the perimeter.')],
      ];
    }
    if (v.level === 'core') {
      const k = 3 * v.p;
      return [
        [step('B1', m(`3(${linTex(2, v.p)}) = ${linTex(6, k)}`), 'All three sides of an equilateral triangle are equal.')],
        [
          step('M1', m(`${linTex(6, k)} = 4(${linTex(1, v.s)}) = ${linTex(4, 4 * v.s)}`), 'Same perimeter: a square has four equal sides.'),
          step('A1', m(`2x = ${4 * v.s - k}, x = ${x}`), 'Collect x on one side and numbers on the other.'),
          step('A1', `${x} + ${v.s} = ${x + v.s} cm`, 'The question asks for the side of the square, not x.'),
        ],
      ];
    }
    const P = 2 * ((v.a + 1) * x + v.u);
    const L = v.a * x + v.u;
    return [
      [
        step('M1', `Width ${m('w')}, length ${m(linTex(v.a, v.u, 'w'))}`, `“${v.u} more than ${v.a === 2 ? 'twice' : 'three times'} the width”: multiply by ${v.a}, then add ${v.u}.`),
        step('M1', m(`2(${linTex(v.a, v.u, 'w')}) + 2w = ${P}`) + `, so ${m(`${linTex(2 * v.a + 2, 2 * v.u, 'w')} = ${P}`)}`, 'Perimeter: two lengths and two widths.'),
        step('A1', `${m(`w = ${x}`)}, length ${L} cm`, `Subtract ${2 * v.u}, then divide by ${2 * v.a + 2}.`),
        step('A1', `${L} ${TIMES} ${x} = ${int(L * x)} cm²`, 'Area = length × width.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const P = 2 * (3 * x + v.b + v.d);
    const k = 2 * (v.b + v.d);
    const quad = polyTex([2, 2 * v.d + v.b, v.b * v.d]);
    return [
      [step('M1', m(`(${linTex(2, v.b)})(${linTex(1, v.d)}) = 2x^2 + ${2 * v.d}x + ${v.b}x + ${v.b * v.d}`), 'Area = length × width: multiply every term in one bracket by every term in the other.'), step('A1', m(`A = ${quad}`), 'Collect the x terms to get the expression you were given.')],
      [
        step('M1', m(`2(${linTex(2, v.b)}) + 2(${linTex(1, v.d)}) = ${P}`) + `, so ${m(`${linTex(6, k)} = ${P}`)}`, 'Perimeter: two lengths and two widths.'),
        step('A1', m(`x = ${x}`), `Subtract ${k}, then divide by 6.`),
        step('A1', `${m(`A = 2 \\times ${x}^2 + ${2 * v.d + v.b} \\times ${x} + ${v.b * v.d}`)} = ${int((2 * x + v.b) * (x + v.d))} cm²`, `Check: ${2 * x + v.b} ${TIMES} ${x + v.d} gives the same area.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const K = 2 * v.t - v.u + v.w;
    const C = v.t * v.t + v.u * v.w;
    return [
      [
        step('M1', m(`(${linTex(1, v.t)})^2 = ${polyTex([1, 2 * v.t, v.t * v.t])}`), 'Area of the square: expand (x + a)(x + a).'),
        step('M1', m(`(${linTex(1, v.u)})(${linTex(1, -v.w)}) = ${polyTex([1, v.u - v.w, -v.u * v.w])}`), 'Area of the rectangle: expand the double brackets.'),
        step('M1', m(`${polyTex([1, 2 * v.t, v.t * v.t])} - (${polyTex([1, v.u - v.w, -v.u * v.w])}) = ${v.area}`) + `, so ${m(`${linTex(K, C)} = ${v.area}`)}`, `“${v.area} more” means the difference is ${v.area}. The x² terms cancel.`),
        step('A1', m(`x = ${x}`), `Subtract ${C}${K === 1 ? '' : `, then divide by ${K}`}.`),
        step('A1', `4 ${TIMES} ${x + v.t} = ${4 * (x + v.t)} cm`, `The side of the square is ${x} + ${v.t} = ${x + v.t} cm.`),
      ],
    ];
  }
  const pCoef = v.u - 2 * v.w;
  const c0 = v.u * v.w + v.area!;
  const r = pCoef + 2 * x;
  return [
    [
      step('M1', m(`(${linTex(2, v.u)})(${linTex(1, -v.w)}) = ${v.area}`), 'Area = length × width.'),
      step('M1', m(`${polyTex([2, pCoef, -c0])} = 0`), `Expand, then subtract ${v.area} so that one side is 0.`),
      step('M1', m(`(${linTex(1, -x)})(${linTex(2, r)}) = 0`), 'Factorise: check the brackets expand back to the quadratic.'),
      step('A1', `${m(`x = ${x}`)} (${m(`x = -\\frac{${r}}{2}`)} is impossible: a length cannot be negative)`, 'Reject the solution that does not make sense.'),
      step('A1', `Length ${2 * x + v.u} cm, width ${x - v.w} cm, perimeter ${2 * (2 * x + v.u) + 2 * (x - v.w)} cm`, `Check: ${2 * x + v.u} ${TIMES} ${x - v.w} = ${v.area}`),
    ],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  // Search whole-number x for the one that fits the facts given in the question.
  const fits = (x: number): boolean => {
    if (v.tier === 'KS3') {
      if (v.level === 'foundational') return x + v.p + x + v.q + 2 * x === 4 * v.x + v.p + v.q;
      if (v.level === 'core') return 3 * (2 * x + v.p) === 4 * (x + v.s);
      return 2 * (v.a * x + v.u) + 2 * x === 2 * ((v.a + 1) * v.x + v.u);
    }
    if (v.level === 'foundational') return 2 * (2 * x + v.b) + 2 * (x + v.d) === 2 * (3 * v.x + v.b + v.d);
    if (v.level === 'core') return x > v.w && (x + v.t) * (x + v.t) - (x + v.u) * (x - v.w) === v.area;
    return x > v.w && (2 * x + v.u) * (x - v.w) === v.area;
  };
  const sols = Array.from({ length: 100 }, (_, i) => i + 1).filter(fits);
  if (sols.length !== 1) return ['x is not unique'];
  const x = sols[0];
  const last = answers[answers.length - 1].text;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational' && (last !== `$x = ${x}$` || answers[0].text !== `$4x + ${v.p + v.q}$`)) p.push('triangle');
    if (v.level === 'core' && last !== `${x + v.s} cm`) p.push('square side');
    if (v.level === 'stretch' && last !== `${int(x * (v.a * x + v.u))} cm²`) p.push('area');
    return p;
  }
  if (v.level === 'foundational') {
    // The quadratic shown must agree with the product at several values of x.
    const m = /= 2x\^2 \+ (\d+)x \+ (\d+)\$$/.exec(answers[0].text);
    if (!m || ![1, 2, 3].every((z) => 2 * z * z + Number(m[1]) * z + Number(m[2]) === (2 * z + v.b) * (z + v.d))) p.push('expansion');
    if (last !== `${int((2 * x + v.b) * (x + v.d))} cm²`) p.push('area');
  } else if (v.level === 'core') {
    if (last !== `${4 * x + 4 * v.t} cm`) p.push('perimeter');
  } else if (last !== `${(2 * x + v.u + x - v.w) * 2} cm`) p.push('perimeter');
  return p;
}
