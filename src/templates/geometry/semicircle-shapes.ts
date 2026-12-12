import { defineTemplate, type Tier } from '../../engine/types';
import { diagram, lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, roundFloatDp, roundFloatSf } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 22 2F Q23 / 2H Q9 (square ABCD with four semicircles on
 * its sides, square area 36 cm², total area to 1 d.p.). Stretch: a plate with
 * a semicircle cut from each end, area and perimeter to 3 s.f.
 *
 * Higher works backwards and in algebra: the square's side from the area of a
 * semicircle, then the exact area as a + bπ (Practice); the area from the
 * perimeter given as a multiple of π (Apply); and a plate 2x cm wide and nx cm
 * long: show its area is x²(2n − π), then find its perimeter from its area (Extend).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  n: number; // H Extend: length is n x
  A: number; // H Extend: area of the plate (cm²)
  side: number; // square side (foundational/core)
  L: number; // plate length (stretch)
  W: number; // plate width (stretch)
}

const PI = Math.PI;
const trunc = (x: number) => `${(Math.floor(x * 1e4) / 1e4).toFixed(4)}…`;

const semicircle = (v: V) => 0.5 * PI * (v.side / 2) ** 2;
const totalArea = (v: V) => v.side ** 2 + 4 * semicircle(v);
const plateArea = (v: V) => v.L * v.W - PI * (v.W / 2) ** 2;
const platePerimeter = (v: V) => 2 * v.L + PI * v.W;

export default defineTemplate<V>({
  id: 'geom-semicircle-shapes',
  title: 'Shapes made from squares and semicircles',
  strand: 'Geometry & Measures',
  subtopic: 'Area & perimeter problems',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  calculator: 'calc',

  generate({ rng, level, tier }) {
    if (tier === 'H') return higher(rng, level);
    if (level === 'stretch') {
      const W = rng.int(4, 20);
      const L = rng.int(Math.ceil(W * 1.5), W * 3);
      const v = { level, tier, n: 0, A: 0, side: 0, L, W };
      // Guard both rounded answers against rounding boundaries.
      ensure(!/\.0+$/.test(roundFloatSf(plateArea(v), 3)), 'avoid trailing zero answers');
      ensure(!/\.0+$/.test(roundFloatSf(platePerimeter(v), 3)), 'avoid trailing zero answers');
      return v;
    }
    const side = rng.int(3, 15);
    const v = { level, tier, n: 0, A: 0, side, L: 0, W: 0 };
    ensure(!roundFloatDp(totalArea(v), 1).endsWith('.0'), 'avoid answers like 126.0');
    ensure(!roundFloatDp(semicircle(v), 1).endsWith('.0'), 'avoid answers like 77.0');
    ensure(side % 2 === 0 || side > 4, 'avoid tiny odd squares');
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'H' && v.level === 'stretch') return v.n >= 3 && v.A > 0 ? [] : ['plate'];
    if (v.level === 'stretch' && v.W >= v.L) p.push('cut-outs would overlap');
    if (v.level !== 'stretch' && v.side <= 0) p.push('side');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return higherRender(v);
    if (v.level === 'stretch') {
      return {
        stem: [
          ...lines(`A metal plate is made from a rectangle ${int(v.L)} cm long and ${int(v.W)} cm wide.`, 'A semicircle is cut from each end of the rectangle.', 'Each semicircle has the width of the rectangle as its diameter.'),
          diagram({ type: 'plateCutouts', lengthLabel: `${int(v.L)} cm`, widthLabel: `${int(v.W)} cm`, notAccurate: true }),
        ],
        parts: [
          part('a', 3, text('Work out the area of the plate.'), text('Give your answer correct to 3 significant figures.')),
          part('b', 2, text('Work out the perimeter of the plate.'), text('Give your answer correct to 3 significant figures.')),
        ],
      };
    }
    const stem = [
      text('The diagram shows a shape made from a square ABCD and 4 identical semicircles.'),
      diagram({ type: 'squareSemicircles', label: 'ABCD', notAccurate: true }),
      ...lines('As shown in the diagram, the semicircles have AB, BC, CD and DA as diameters.', `The area of the square is ${int(v.side ** 2)} cm²`),
    ];
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [part('a', 1, text('Work out the length of AB.')), part('b', 2, text('Work out the area of one of the semicircles.'), text('Give your answer correct to one decimal place.'))],
      };
    }
    return { stem, parts: [{ label: null, marks: 4, blocks: [text('Calculate the total area of the shape.'), text('Give your answer correct to one decimal place.')] }] };
  },

  answer(v) {
    if (v.tier === 'H') return higherAnswer(v);
    if (v.level === 'stretch') return [{ text: `${roundFloatSf(plateArea(v), 3)} cm²` }, { text: `${roundFloatSf(platePerimeter(v), 3)} cm` }];
    if (v.level === 'foundational') return [{ text: `${int(v.side)} cm` }, { text: `${roundFloatDp(semicircle(v), 1)} cm²` }];
    return [{ text: `${roundFloatDp(totalArea(v), 1)} cm²` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return higherScheme(v);
    if (v.level === 'stretch') {
      const r = v.W / 2;
      return [
        [
          step('P1', `Rectangle: ${int(v.L)} ${TIMES} ${int(v.W)} = ${int(v.L * v.W)} cm²`, 'Start with the whole rectangle before anything is cut out.'),
          step('P1', `Two semicircles make one circle of radius ${r} cm: π ${TIMES} ${r}² = ${trunc(PI * r * r)}`, 'Halve the diameter to get the radius.'),
          step('A1', `${int(v.L * v.W)} ${MINUS} ${trunc(PI * r * r)} = ${roundFloatSf(plateArea(v), 3)} cm²`, 'Subtract the cut-out, then round to 3 s.f.'),
        ],
        [
          step('M1', `2 ${TIMES} ${int(v.L)} + π ${TIMES} ${int(v.W)}`, 'The two long edges stay. Each curved edge is half a circle, so the two together make one full circumference (π × diameter).'),
          step('A1', `= ${roundFloatSf(platePerimeter(v), 3)} cm`, 'The short straight ends were cut away, so don’t include them.'),
        ],
      ];
    }
    const r = v.side / 2;
    const sideStep = (code: 'B1' | 'P1') => step(code, `$\\sqrt{${v.side ** 2}}$ = ${int(v.side)} cm`, 'The side of a square is the square root of its area.');
    if (v.level === 'foundational') {
      return [
        [sideStep('B1')],
        [step('M1', `radius = ${int(v.side)} ${DIV} 2 = ${r}, ½ ${TIMES} π ${TIMES} ${r}²`, 'A semicircle is half of a circle: ½ × π × r².'), step('A1', `= ${roundFloatDp(semicircle(v), 1)} cm²`, 'Round to one decimal place.')],
      ];
    }
    return [
      [
        sideStep('P1'),
        step('P1', `radius = ${int(v.side)} ${DIV} 2 = ${r} cm`, 'Each semicircle has a side of the square as its diameter.'),
        step('P1', `4 semicircles = 2 circles: 2 ${TIMES} π ${TIMES} ${r}² = ${trunc(4 * semicircle(v))}`, 'Four halves make two whole circles.'),
        step('A1', `${int(v.side ** 2)} + ${trunc(4 * semicircle(v))} = ${roundFloatDp(totalArea(v), 1)} cm²`, 'Add the square. Round only at the end.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level !== 'foundational') return [];
    return [
      { part: 1, value: `${roundFloatDp(0.5 * PI * v.side ** 2, 1)} cm²`, say: `${v.side} cm is the diameter of the semicircle. The radius is half of it: ${v.side / 2} cm.` },
      { part: 1, value: `${roundFloatDp(PI * (v.side / 2) ** 2, 1)} cm²`, say: 'That is the area of a whole circle. A semicircle is half of it.' },
    ];
  },
  check(v, answers) {
    if (v.tier === 'H') return higherCheck(v, answers);
    const p: string[] = [];
    // Closed forms, written differently from the step-by-step route.
    if (v.level === 'stretch') {
      const area = v.W * (v.L - (PI * v.W) / 4);
      const per = PI * v.W + v.L + v.L;
      const a = parseFloat(answers[0].text);
      const b = parseFloat(answers[1].text);
      if (Math.abs(a - area) / area > 0.005) p.push(`area ${a} vs ${area}`);
      if (Math.abs(b - per) / per > 0.005) p.push(`perimeter ${b} vs ${per}`);
    } else {
      const total = v.side ** 2 * (1 + PI / 2);
      const shown = parseFloat(answers[answers.length - 1].text);
      const expect = v.level === 'core' ? total : (PI * v.side ** 2) / 8;
      if (Math.abs(shown - expect) > 0.05 + 1e-9) p.push(`area ${shown} vs ${expect}`);
    }
    return p;
  },

  key: (v) => `${v.tier === 'H' ? `H${v.level}|${v.n}|${v.A}` : ''}|${v.side}|${v.L}|${v.W}`,
});

// ---------------------------------------------------------------- Higher

/** H Practice: area of one semicircle as a multiple of π (s²/8). */
const semiK = (v: V) => Q.of(v.side * v.side, 8);
/** H Extend: x from the plate's area, x²(2n − π) = A. */
const xOf = (v: V) => Math.sqrt(v.A / (2 * v.n - PI));
const hPerimeter = (v: V) => 2 * xOf(v) * (v.n + PI);
const squareStem = (extra: string) => [
  text('The diagram shows a shape made from a square ABCD and 4 identical semicircles.'),
  diagram({ type: 'squareSemicircles', label: 'ABCD', notAccurate: true }),
  ...lines('As shown in the diagram, the semicircles have AB, BC, CD and DA as diameters.', extra),
];

function higher(rng: Rng, level: V['level']): V {
  const base: V = { level, tier: 'H', n: 0, A: 0, side: 0, L: 0, W: 0 };
  if (level === 'foundational') return { ...base, side: rng.step(4, 20, 2) };
  if (level === 'core') {
    const v = { ...base, side: rng.int(3, 15) };
    roundFloatSf(totalArea(v), 3);
    ensure(!/\.0+$/.test(roundFloatSf(totalArea(v), 3)), 'avoid trailing zero answers');
    return v;
  }
  const v = { ...base, n: rng.int(3, 6), A: rng.step(50, 600, 10) };
  ensure(!/\.0+$/.test(roundFloatSf(hPerimeter(v), 3)), 'avoid trailing zero answers');
  return v;
}

function higherRender(v: V) {
  if (v.level === 'foundational') {
    return {
      stem: squareStem(`Each semicircle has an area of $${dec(semiK(v))}\\pi$ cm²`),
      parts: [part('a', 2, text('Work out the length of AB.')), part('b', 2, text('Work out the total area of the shape.'), text('Give your answer in the form $a + b\\pi$'))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: squareStem(`The perimeter of the shape is $${2 * v.side}\\pi$ cm`),
      parts: [single(4, text('Work out the total area of the shape.'), text('Give your answer correct to 3 significant figures.'))],
    };
  }
  return {
    stem: [
      ...lines('A metal plate is made from a rectangle.', 'A semicircle is cut from each end of the rectangle.', 'Each semicircle has the width of the rectangle as its diameter.', `The rectangle is ${v.n}x cm long and 2x cm wide.`),
      diagram({ type: 'plateCutouts', lengthLabel: `${v.n}x cm`, widthLabel: '2x cm', notAccurate: true }),
    ],
    parts: [
      part('a', 2, text(`Show that the area of the plate is $x^2(${2 * v.n} - \\pi)$ cm²`)),
      part('b', 3, text(`The area of the plate is ${int(v.A)} cm²`), text('Work out the perimeter of the plate.'), text('Give your answer correct to 3 significant figures.')),
    ],
  };
}

function higherAnswer(v: V) {
  if (v.level === 'foundational') return [{ text: `${v.side} cm` }, { text: `$${v.side * v.side} + ${v.side * v.side / 2}\\pi$ cm²` }];
  if (v.level === 'core') return [{ text: `${roundFloatSf(totalArea(v), 3)} cm²` }];
  return [{ text: `$x^2(${2 * v.n} - \\pi)$ cm²` }, { text: `${roundFloatSf(hPerimeter(v), 3)} cm` }];
}

function higherScheme(v: V) {
  const s = v.side;
  if (v.level === 'foundational') {
    const k = semiK(v);
    return [
      [step('M1', `$\\frac{1}{2}\\pi r^2 = ${dec(k)}\\pi$, so $r^2 = ${dec(k.mul(2))}$`, 'Area of a semicircle = ½πr². Divide both sides by π, then double.'), step('A1', `r = ${s / 2}, AB = 2 ${TIMES} ${s / 2} = ${s} cm`, 'AB is a diameter: twice the radius.')],
      [step('M1', `${s}² + 4 ${TIMES} ${dec(k)}π`, 'The square plus four semicircles.'), step('A1', `$${s * s} + ${(s * s) / 2}\\pi$ cm²`, 'Keep π exact: do not use a decimal for it.')],
    ];
  }
  if (v.level === 'core') {
    const r = s / 2;
    return [
      [
        step('P1', `Perimeter = 4 ${TIMES} ½ ${TIMES} π ${TIMES} AB = 2π ${TIMES} AB`, 'The perimeter is the four curved edges only. Each is half a circle with diameter AB.'),
        step('P1', `2π ${TIMES} AB = ${2 * s}π, so AB = ${s} cm`, 'Divide both sides by 2π.'),
        step('P1', `${s}² + 2 ${TIMES} π ${TIMES} ${r}² = ${s * s} + ${trunc(2 * PI * r * r)}`, 'Four semicircles of radius ' + `${r} cm make two whole circles.`),
        step('A1', `${roundFloatSf(totalArea(v), 3)} cm²`, 'Round to 3 significant figures at the end.'),
      ],
    ];
  }
  const x = xOf(v);
  return [
    [
      step('M1', `Rectangle: ${v.n}x ${TIMES} 2x = ${2 * v.n}x²; two semicircles of radius x make a circle: πx²`, 'The radius is half the width: 2x ÷ 2 = x.'),
      step('A1', `${2 * v.n}x² ${MINUS} πx² = $x^2(${2 * v.n} - \\pi)$`, 'Take out the common factor x².'),
    ],
    [
      step('M1', `$x^2 = \\frac{${v.A}}{${2 * v.n} - \\pi}$, x = ${trunc(x)}`, 'Solve the equation from part (a). Keep x unrounded.'),
      step('M1', `2 ${TIMES} ${v.n}x + π ${TIMES} 2x = (${2 * v.n} + 2π) ${TIMES} ${trunc(x)}`, 'The two long edges, plus two semicircular arcs: one full circumference, π × 2x.'),
      step('A1', `${roundFloatSf(hPerimeter(v), 3)} cm`, 'The short ends were cut away, so they are not part of the perimeter.'),
    ],
  ];
}

function higherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (t: string) => parseFloat(t.replace(/\s/g, ''));
  if (v.level === 'foundational') {
    // Back from AB: one semicircle is π(AB/2)²/2, and the total is AB² + 2π(AB/2)².
    const ab = num(answers[0].text);
    if (Math.abs((PI * (ab / 2) ** 2) / 2 - semiK(v).toNumber() * PI) > 1e-9) p.push('AB');
    const m = /^\$(\d+) \+ (\d+)\\pi\$ cm²$/.exec(answers[1].text);
    if (!m || Number(m[1]) !== ab * ab || Number(m[2]) * 2 !== ab * ab) p.push('exact area');
    return p;
  }
  if (v.level === 'core') {
    // Side from the perimeter, then the closed form s²(1 + π/2).
    const side = (2 * v.side * PI) / (2 * PI);
    const want = side * side * (1 + PI / 2);
    if (Math.abs(num(answers[0].text) - want) / want > 0.005) p.push('area');
    return p;
  }
  // Rebuild the plate from x: area must come back to A, perimeter must match.
  const x = Math.sqrt(v.A / (2 * v.n - PI));
  if (Math.abs(v.n * x * 2 * x - PI * x * x - v.A) > 1e-6) p.push('x');
  const per = v.n * x + v.n * x + 2 * PI * x;
  if (Math.abs(num(answers[1].text) - per) / per > 0.005) p.push('perimeter');
  return p;
}
