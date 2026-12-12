import { defineTemplate, type DiagramSpec, type GenCtx, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { ensure, int, roundFloatDp, Reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Loci and constructions in context, written for this site. Drawing the loci
 * is marked by the student against the description in the answer; the
 * distances, equations and areas are marked automatically.
 *
 * Foundation:
 * - Practice: a garden on squared paper: the locus of points a set distance
 *   from a tree; the region at least d m from every edge, and its area.
 * - Apply: a map with points A, B and C: the line of points the same distance
 *   from A and B, the region closer to A than to B and within r km of C, and
 *   whether a given point is in it.
 * - Extend: a dog on a lead that slides along a straight wire: the region it
 *   can reach (a rectangle with a semicircle at each end) and its area.
 *
 * Higher:
 * - Practice: two goats tied at the corners of a field: the area neither goat
 *   can reach.
 * - Apply: the points equidistant from A and B and within r km of C lie on a
 *   piece of a line: how long is it? (Pythagoras.)
 * - Extend: a rail along a wall: the region is a rectangle and two quarter
 *   circles; the lead length that gives a set area (a quadratic).
 */
type Pt = [number, number];
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  /** Garden or field: W by H (metres); F Practice tree at T with locus radius r; region at least d from the edges. */
  W: number;
  H: number;
  T: Pt;
  r: number;
  d: number;
  /** H Practice: second rope length. */
  s: number;
  /** Apply: A and B (on one grid line), C and, for F, the point P to test. */
  A: Pt;
  B: Pt;
  C: Pt;
  P: Pt;
  /** Extend: wire or rail length L, lead d; H Extend target area. */
  L: number;
  target: number;
}

const dist = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const horizontal = (v: V) => v.A[1] === v.B[1];
/** The perpendicular bisector of AB: x = c (A, B on a horizontal line) or y = c. */
const bisector = (v: V) => (horizontal(v) ? (v.A[0] + v.B[0]) / 2 : (v.A[1] + v.B[1]) / 2);
const bisTex = (v: V) => `$${horizontal(v) ? 'x' : 'y'} = ${bisector(v)}$`;
const ptTex = ([x, y]: Pt) => `$(${x}, ${y})$`;
/** F Practice: the region at least d from every edge. */
const inner = (v: V) => (v.W - 2 * v.d) * (v.H - 2 * v.d);
/** H Practice: the area neither goat can reach. */
const neither = (v: V) => v.W * v.H - (Math.PI * (v.r * v.r + v.s * v.s)) / 4;
/** F Extend: the region within d of a segment of length L. */
const stadium = (v: V) => 2 * v.d * v.L + Math.PI * v.d * v.d;
/** H Extend: rectangle L × d and two quarter circles; solve (π/2)d² + L d − A = 0. */
const leadFor = (v: V) => (-v.L + Math.sqrt(v.L * v.L + 2 * Math.PI * v.target)) / Math.PI;
/** H Apply: the half-length of the piece of the bisector inside the circle (Pythagoras). */
const offset = (v: V) => Math.abs((horizontal(v) ? v.C[0] : v.C[1]) - bisector(v));
const halfChord = (v: V) => Math.sqrt(v.r * v.r - offset(v) ** 2);

// ---------------------------------------------------------------- generating

const PAIRS: [number, number][] = [
  [5, 3],
  [5, 4],
  [10, 6],
  [10, 8],
  [13, 5],
  [13, 12],
  [15, 9],
  [15, 12],
  [17, 8],
];

function fCore(rng: Rng, v: V): V {
  const along = rng.chance(0.5);
  const m = rng.int(2, 4);
  const a = rng.int(1, 10 - 2 * m);
  const fixed = rng.int(2, 10);
  v.A = along ? [a, fixed] : [fixed, a];
  v.B = along ? [a + 2 * m, fixed] : [fixed, a + 2 * m];
  if (rng.chance(0.5)) [v.A, v.B] = [v.B, v.A];
  v.r = rng.int(2, 4);
  v.C = [rng.int(1, 11), rng.int(1, 11)];
  ensure(dist(v.C, v.A) > 1 && dist(v.C, v.B) > 1, 'C apart from A and B');
  ensure(v.C.every((t) => t - v.r >= 0 && t + v.r <= 12), 'the circle fits on the grid');
  // The region must exist and be cut by the bisector, so both conditions matter.
  const c = bisector(v);
  const cc = horizontal(v) ? v.C[0] : v.C[1];
  ensure(Math.abs(cc - c) < v.r, 'the bisector cuts the circle');
  // P: on the same grid line as C (a whole-number distance), not on the circle or the bisector.
  const k = rng.int(1, 6) * (rng.chance(0.5) ? 1 : -1);
  v.P = rng.chance(0.5) ? [v.C[0] + k, v.C[1]] : [v.C[0], v.C[1] + k];
  ensure(v.P.every((t) => t >= 0 && t <= 12), 'P on the grid');
  ensure(Math.abs(k) !== v.r, 'P not on the circle');
  ensure((horizontal(v) ? v.P[0] : v.P[1]) !== c, 'P not on the bisector');
  ensure([v.A, v.B, v.C].every((q) => dist(q, v.P) > 0), 'P is a new point');
  return v;
}

function generateOnce({ rng, level, tier }: GenCtx): V {
  const [name] = names(rng, 1);
  const v: V = { level, tier: tier === 'H' ? 'H' : 'F', name, W: 0, H: 0, T: [0, 0], r: 0, d: 0, s: 0, A: [0, 0], B: [0, 0], C: [0, 0], P: [0, 0], L: 0, target: 0 };
  if (v.tier === 'F') {
    if (level === 'foundational') {
      v.W = rng.int(8, 12);
      v.H = rng.int(6, 9);
      v.r = rng.int(2, 3);
      v.T = [rng.int(v.r, v.W - v.r), rng.int(v.r, v.H - v.r)];
      v.d = rng.int(1, 2);
      ensure(v.W - 2 * v.d >= 3 && v.H - 2 * v.d >= 2, 'a region left in the middle');
      return v;
    }
    if (level === 'core') return fCore(rng, v);
    v.L = rng.int(6, 20);
    v.d = rng.int(2, 6);
    ensure(v.L > v.d, 'a long wire');
    roundFloatDp(stadium(v), 1);
    return v;
  }
  if (level === 'foundational') {
    v.W = rng.int(10, 16);
    v.H = rng.int(6, 10);
    v.r = rng.int(3, v.H);
    v.s = rng.int(3, v.H);
    ensure(v.r + v.s <= v.W - 1 && v.r !== v.s, 'the goats cannot reach each other’s area');
    roundFloatDp(neither(v), 1);
    return v;
  }
  if (level === 'core') {
    const [r, off] = rng.pick(PAIRS);
    v.r = r;
    const along = rng.chance(0.5);
    const m = rng.int(3, 12);
    const a = rng.int(1, 20);
    const fixed = rng.int(1, 30);
    v.A = along ? [a, fixed] : [fixed, a];
    v.B = along ? [a + 2 * m, fixed] : [fixed, a + 2 * m];
    if (rng.chance(0.5)) [v.A, v.B] = [v.B, v.A];
    const c = a + m;
    const cc = c + off * (rng.chance(0.5) ? 1 : -1);
    const other = rng.int(1, 30);
    v.C = along ? [cc, other] : [other, cc];
    ensure(v.C.every((t) => t >= 1), 'positive coordinates');
    ensure(dist(v.C, v.A) > 2 && dist(v.C, v.B) > 2, 'C apart from A and B');
    return v;
  }
  v.L = rng.int(4, 15);
  v.target = rng.step(30, 300, 5);
  const d = leadFor(v);
  ensure(d >= 2 && d <= 10 && d < v.L, 'a sensible lead');
  roundFloatDp(d, 2);
  return v;
}

function retry<T>(make: () => T): T {
  for (let i = 0; i < 400; i++) {
    try {
      return make();
    } catch (e) {
      if (!(e instanceof Reject)) throw e;
    }
  }
  return make();
}

// ---------------------------------------------------------------- diagrams

/** A rectangle on squared paper with a margin of one square. */
function plot(v: V, extra: NonNullable<Extract<DiagramSpec, { type: 'grid' }>['paths']>): DiagramSpec {
  const [W, H] = [v.W, v.H];
  return {
    type: 'grid',
    x: [0, W + 2],
    y: [0, H + 2],
    square: true,
    axes: 'none',
    paths: [{ points: [[1, 1], [W + 1, 1], [W + 1, H + 1], [1, H + 1]], closed: true }, ...extra],
  };
}

function map(v: V): DiagramSpec {
  const lab = (p: Pt, name: string) => ({ points: [p], dots: true, label: name, labelAt: [p[0] + 0.4, p[1] + 0.35] as Pt });
  return { type: 'grid', x: [0, 12], y: [0, 12], square: true, paths: [lab(v.A, 'A'), lab(v.B, 'B'), lab(v.C, 'C')] };
}

function wire(v: V, wall: boolean): DiagramSpec {
  if (!wall) {
    return {
      type: 'figure',
      points: { A: [0, 0], B: [v.L, 0], _t: [v.L / 2, -0.25 * v.L] },
      segments: [['A', 'B']],
      dots: ['A', 'B'],
      labelled: ['A', 'B'],
      edgeLabels: [{ a: 'A', b: 'B', text: `${v.L} m` }],
      notAccurate: true,
    };
  }
  // The wall is a long line with hatching on the far side; A and B are labelled below the rail's ends.
  const L = v.L;
  const h = 0.06 * L;
  const pts: Record<string, Pt> = { _a: [0, 0], _b: [L, 0], A: [0, -0.1 * L], B: [L, -0.1 * L], _W0: [-0.35 * L, 0], _W1: [1.35 * L, 0], wall: [1.3 * L, 0.16 * L], _lo: [L / 2, -0.3 * L] };
  const segments: [string, string][] = [['_W0', '_W1']];
  for (let i = 0; i <= 12; i++) {
    const x = -0.33 * L + (i * 1.62 * L) / 12;
    pts[`_h${i}`] = [x, 0];
    pts[`_k${i}`] = [x + h, h];
    segments.push([`_h${i}`, `_k${i}`]);
  }
  return { type: 'figure', points: pts, segments, dots: ['_a', '_b'], labelled: ['A', 'B', 'wall'], edgeLabels: [{ a: '_a', b: '_b', text: `${L} m` }], notAccurate: true };
}

// ---------------------------------------------------------------- the question

function renderQ(v: V): QuestionContent {
  if (v.tier === 'F') {
    if (v.level === 'foundational') {
      const T: Pt = [v.T[0] + 1, v.T[1] + 1];
      return {
        stem: [
          text(`The diagram shows a plan of ${v.name}’s garden. The garden is a rectangle.`),
          text('The scale is: 1 square represents 1 m. The point T is a tree.'),
          diagram(plot(v, [{ points: [T], dots: true, label: 'T', labelAt: [T[0] + 0.35, T[1] + 0.35] }])),
        ],
        parts: [
          part('a', 2, text(`On the plan, draw the locus of all the points in the garden that are ${v.r} m from the tree.`)),
          part('b', 1, text(`${v.name} is going to plant a bush. The bush must be at least ${v.d} m from every edge of the garden.`), text('On the plan, shade the region where the bush can be planted.')),
          part('c', 2, text('Work out the area of the region you shaded.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text('The grid shows the positions of three villages, A, B and C. The scale is: 1 unit represents 1 km.'), diagram(map(v)), text(`A phone mast is to be put up. It must be closer to A than to B, and no more than ${v.r} km from C.`)],
        parts: [
          part('a', 1, text('The points that are the same distance from A and from B lie on a straight line. Write down the equation of this line.')),
          part('b', 3, text('On the grid, shade the region where the mast can be put up.')),
          part('c', 2, text(`Can the mast be put up at the point P${ptTex(v.P)}? You must give a reason for your answer.`)),
        ],
      };
    }
    return {
      stem: [
        text(`A wire AB of length ${v.L} m is fixed above the ground in a field.`),
        text(`${v.name}’s dog is on a lead ${v.d} m long. The end of the lead is on a ring that slides along the wire, from A to B.`),
        diagram(wire(v, false)),
      ],
      parts: [part('a', 2, text('Sketch the region the dog can reach. (Treat the dog and the ring as points.)')), part('b', 3, text('Work out the area of this region.'), text('Give your answer correct to 1 decimal place.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [
        text(`A field ABCD is a rectangle ${v.W} m long and ${v.H} m wide, with AB = ${v.W} m.`),
        text(`One goat is tied to a post at corner A with a rope ${v.r} m long. Another goat is tied to a post at corner B with a rope ${v.s} m long.`),
        diagram(plot(v, [
          { points: [[1, 1]], label: 'A', labelAt: [0.55, 0.55] },
          { points: [[v.W + 1, 1]], label: 'B', labelAt: [v.W + 1.45, 0.55] },
          { points: [[v.W + 1, v.H + 1]], label: 'C', labelAt: [v.W + 1.45, v.H + 1.45] },
          { points: [[1, v.H + 1]], label: 'D', labelAt: [0.55, v.H + 1.45] },
        ])),
        text('The scale is: 1 square represents 1 m.'),
      ],
      parts: [part('a', 2, text('On the diagram, shade the region that neither goat can reach.')), part('b', 3, text('Work out the area of the region that neither goat can reach.'), text('Give your answer correct to 1 decimal place.'))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [
        text(`On a map, the points A${ptTex(v.A)}, B${ptTex(v.B)} and C${ptTex(v.C)} are three towns. Distances are in kilometres.`),
        text(`A radio mast must be the same distance from A as from B, and no more than ${v.r} km from C.`),
      ],
      parts: [
        part('a', 1, text('The points that are the same distance from A and from B lie on a straight line. Write down the equation of this line.')),
        part('b', 3, text('The mast can be put up anywhere on part of this line. Work out the length of that part of the line.')),
      ],
    };
  }
  return {
    stem: [
      text(`A rail AB of length ${v.L} m is fixed along the bottom of a long straight wall.`),
      text(`A dog’s lead is fixed to a ring that slides along the rail from A to B. The dog stays on one side of the wall.`),
      diagram(wire(v, true)),
      text(`The owner wants the dog to be able to reach an area of ${v.target} m²`),
    ],
    parts: [single(5, text('Work out the length of lead needed. (Treat the dog and the ring as points.)'), text('Give your answer correct to 2 decimal places.'))],
  };
}

function reason(v: V): string {
  const pc = dist(v.P, v.C);
  const closerA = dist(v.P, v.A) < dist(v.P, v.B);
  const inCircle = pc < v.r;
  const ok = closerA && inCircle;
  const near = closerA ? 'P is closer to A than to B' : 'P is closer to B than to A';
  const far = `P is ${pc} km from C, which is ${inCircle ? 'less' : 'more'} than ${v.r} km`;
  if (ok) return `Yes: ${near}, and ${far}`;
  return `No: ${!closerA ? near : far}`;
}

function answersOf(v: V): string[] {
  if (v.tier === 'F') {
    if (v.level === 'foundational') return [`A circle with centre T and radius ${v.r} squares`, `A rectangle ${v.W - 2 * v.d} squares by ${v.H - 2 * v.d} squares, ${v.d} squares in from each edge`, `${inner(v)} m²`];
    if (v.level === 'core') return [bisTex(v), `The region on A’s side of ${bisTex(v)} and inside the circle with centre C and radius ${v.r} units`, reason(v)];
    return [`A rectangle ${v.L} m by ${2 * v.d} m around the wire, with a semicircle of radius ${v.d} m at each end`, `${roundFloatDp(stadium(v), 1)} m²`];
  }
  if (v.level === 'foundational') return [`The field outside a quarter circle of radius ${v.r} m at A and a quarter circle of radius ${v.s} m at B`, `${roundFloatDp(neither(v), 1)} m²`];
  if (v.level === 'core') return [bisTex(v), `${int(2 * halfChord(v))} km`];
  return [`${roundFloatDp(leadFor(v), 2)} m`];
}

function scheme(v: V) {
  if (v.tier === 'F') {
    if (v.level === 'foundational') {
      return [
        [step('B1', 'A circle with centre T', 'Points the same distance from one point lie on a circle.'), step('B1', `Radius ${v.r} squares (${v.r} m)`, 'Use the scale: each square is 1 m.')],
        [step('B1', `A rectangle ${v.d} squares in from each edge`, 'The points a set distance from a straight edge lie on a line parallel to it.')],
        [step('M1', `(${v.W} ${MINUS} 2 ${TIMES} ${v.d}) ${TIMES} (${v.H} ${MINUS} 2 ${TIMES} ${v.d}) = ${v.W - 2 * v.d} ${TIMES} ${v.H - 2 * v.d}`, `The region loses ${v.d} m at BOTH ends of each side.`), step('A1', `${inner(v)} m²`, 'Or count the squares in the region.')],
      ];
    }
    if (v.level === 'core') {
      const pc = dist(v.P, v.C);
      return [
        [step('B1', bisTex(v), 'The points the same distance from A and B lie on the perpendicular bisector of AB, halfway between them.')],
        [
          step('B1', `The perpendicular bisector of AB, ${bisTex(v)}, drawn`, 'Construct it with compasses: arcs of the same radius from A and from B.'),
          step('B1', `A circle with centre C and radius ${v.r} units`, `Points no more than ${v.r} km from C are on or inside this circle.`),
          step('B1', 'The part of the circle on the same side of the line as A shaded', 'Points closer to A are on A’s side of the bisector. Shade where both conditions are true.'),
        ],
        [step('M1', `P to C = ${pc} km; P is on ${dist(v.P, v.A) < dist(v.P, v.B) ? 'A' : 'B'}’s side of ${bisTex(v)}`, 'Test each condition: count the squares to C, and see which side of the bisector P is on.'), step('C1', reason(v), 'Give your decision with the reason.')],
      ];
    }
    const area = stadium(v);
    return [
      [step('B1', `A rectangle ${v.L} m by ${2 * v.d} m with the wire along its middle`, `Along the wire, the dog can go ${v.d} m either side.`), step('B1', `A semicircle of radius ${v.d} m at each end`, 'Beyond A and B the region is rounded: points within the lead length of the end of the wire.')],
      [
        step('M1', `Rectangle: ${v.L} ${TIMES} ${2 * v.d} = ${2 * v.L * v.d} m²`, 'The middle part of the region.'),
        step('M1', `Two semicircles make one circle: π ${TIMES} ${v.d}² = ${roundFloatDp(Math.PI * v.d * v.d, 2)}… m²`, 'The two ends fit together into one whole circle.'),
        step('A1', `${2 * v.L * v.d} + ${roundFloatDp(Math.PI * v.d * v.d, 2)}… = ${roundFloatDp(area, 1)} m²`, 'Correct to 1 decimal place.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const q = (x: number) => `$\\frac{1}{4}$ ${TIMES} π ${TIMES} ${x}²`;
    return [
      [step('B1', `A quarter circle of radius ${v.r} m at A and one of radius ${v.s} m at B`, 'Each goat can reach the points inside a circle around its post, but only the quarter inside the field.'), step('B1', 'The rest of the field shaded', 'The quarter circles do not meet, since the ropes add up to less than AB.')],
      [
        step('M1', `${q(v.r)} = ${roundFloatDp((Math.PI * v.r * v.r) / 4, 2)}… and ${q(v.s)} = ${roundFloatDp((Math.PI * v.s * v.s) / 4, 2)}…`, 'Area of a quarter circle = ¼πr².'),
        step('M1', `${v.W} ${TIMES} ${v.H} = ${v.W * v.H} m²`, 'The area of the whole field.'),
        step('A1', `${v.W * v.H} ${MINUS} ${roundFloatDp((Math.PI * (v.r * v.r + v.s * v.s)) / 4, 2)}… = ${roundFloatDp(neither(v), 1)} m²`, 'Take away the areas the goats can reach.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const h = halfChord(v);
    const c = bisector(v);
    return [
      [step('B1', bisTex(v), 'The perpendicular bisector of AB goes through the midpoint of AB at right angles to it.')],
      [
        step('M1', `The distance from C to the line is ${offset(v)} km`, `Compare the ${horizontal(v) ? 'x' : 'y'}-coordinate of C with ${c}.`),
        step('M1', `$\\sqrt{${v.r}^2 - ${offset(v)}^2}$ = $\\sqrt{${v.r * v.r - offset(v) ** 2}}$ = ${h} km`, 'The line is cut by a circle of radius ' + v.r + ' km around C: the radius is the hypotenuse of a right-angled triangle.'),
        step('A1', `2 ${TIMES} ${h} = ${int(2 * h)} km`, 'The line goes the same distance either side of the point nearest to C.'),
      ],
    ];
  }
  const d = leadFor(v);
  return [
    [
      step('M1', `Area = ${v.L}$d$ + 2 ${TIMES} $\\frac{1}{4}$π$d^2$ = ${v.L}$d$ + $\\frac{1}{2}$π$d^2$`, 'A rectangle along the rail, and a quarter circle at each end (the wall cuts each semicircle in half).'),
      step('M1', `$\\frac{1}{2}$π$d^2$ + ${v.L}$d$ ${MINUS} ${v.target} = 0`, 'Set the area equal to the target and rearrange into a quadratic.'),
      step('M1', `$d = \\frac{-${v.L} + \\sqrt{${v.L}^2 + 4 \\times \\frac{1}{2}\\pi \\times ${v.target}}}{2 \\times \\frac{1}{2}\\pi}$`, 'Use the quadratic formula with a = ½π, b = ' + v.L + ', c = −' + v.target + '.'),
      step('M1', `$d$ = ${roundFloatDp(d, 4)}…`, 'The other solution is negative, so it is not a length.'),
      step('A1', `${roundFloatDp(d, 2)} m`, 'Correct to 2 decimal places.'),
    ],
  ];
}

function mistakesOf(v: V) {
  if (v.tier === 'F') {
    if (v.level === 'foundational')
      return [
        { part: 2, value: (v.W - v.d) * (v.H - v.d), say: `The region is ${v.d} m in from BOTH ends of each side, so take away 2 × ${v.d} from each length.` },
        { part: 2, value: v.W * v.H - inner(v), say: 'That is the strip near the edges. The bush must be at least that far from the edges, so it goes in the middle part.' },
      ];
    if (v.level === 'core') {
      const along = horizontal(v) ? v.A[1] : v.A[0];
      return along === bisector(v) ? [] : [{ value: along, say: 'That is the line through A and B. The points the same distance from A and B lie on the perpendicular bisector of AB, which crosses AB at right angles halfway along.' }];
    }
    return [
      { part: 1, value: Number(roundFloatDp(2 * v.d * v.L + 2 * Math.PI * v.d * v.d, 1)), say: 'The two rounded ends are semicircles, which together make ONE circle.' },
      { part: 1, value: Number(roundFloatDp(v.d * v.L + Math.PI * v.d * v.d, 1)), say: `The dog can be ${v.d} m on either side of the wire, so the rectangle is ${2 * v.d} m wide.` },
      { part: 1, value: 2 * v.d * v.L, say: 'The dog can also go past each end of the wire: add the rounded ends.' },
    ];
  }
  if (v.level === 'foundational')
    return [
      { part: 1, value: Number(roundFloatDp(v.W * v.H - Math.PI * (v.r * v.r + v.s * v.s), 1)), say: 'Each goat is tied at a corner of the field, so it can only reach a QUARTER of a circle.' },
      { part: 1, value: Number(roundFloatDp((Math.PI * (v.r * v.r + v.s * v.s)) / 4, 1)), say: 'That is the area the goats CAN reach. Take it away from the area of the field.' },
    ];
  if (v.level === 'core')
    return [
      { part: 1, value: halfChord(v), say: 'That is only one side of the point nearest to C. The line goes the same distance on the other side too.' },
      { part: 1, value: 2 * v.r, say: 'That is the diameter of the circle. The line does not go through C, so the part inside the circle is shorter: use Pythagoras.' },
    ];
  const wrong = (-v.L + Math.sqrt(v.L * v.L + 4 * Math.PI * v.target)) / (2 * Math.PI);
  const both = (-2 * v.L + Math.sqrt(4 * v.L * v.L + 4 * Math.PI * v.target)) / (2 * Math.PI);
  return [
    { value: Number(roundFloatDp(wrong, 2)), say: 'The wall cuts off half of each end, so each end is a QUARTER circle and together they make a semicircle: ½πd².' },
    { value: Number(roundFloatDp(both, 2)), say: 'The dog stays on one side of the wall, so the rectangle is L × d, not L × 2d.' },
  ];
}

export default defineTemplate<V>({
  id: 'geom-loci',
  title: 'Loci and constructions',
  strand: 'Geometry & Measures',
  subtopic: 'Constructions & loci',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { core: 'decide', stretch: 'measures' },
  calculator: 'calc',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    if (v.level === 'core' && v.A[0] !== v.B[0] && v.A[1] !== v.B[1]) return ['A and B on one grid line'];
    return [];
  },

  render: renderQ,
  answer: (v) => answersOf(v).map((text) => ({ text })),
  markScheme: scheme,
  mistakes: mistakesOf,

  check(v, answers) {
    const p: string[] = [];
    const nums = (s: string) => (s.replace(/[  ]/g, '').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    /** Simpson's rule, for areas under curves. */
    const simpson = (f: (x: number) => number, a: number, b: number, n = 400) => {
      const h = (b - a) / n;
      let s = f(a) + f(b);
      for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
      return (s * h) / 3;
    };
    const near = (shown: number, exact: number, dp: number) => Math.abs(shown - exact) <= 0.5 * 10 ** -dp + 1e-6;
    if (v.tier === 'F') {
      if (v.level === 'foundational') {
        // Count the unit squares whose centres are at least d from every edge (the region is made of whole squares).
        let n = 0;
        for (let x = 0; x < v.W; x++) for (let y = 0; y < v.H; y++) if (Math.min(x + 0.5, v.W - x - 0.5, y + 0.5, v.H - y - 0.5) >= v.d) n++;
        if (nums(answers[2].text)[0] !== n) p.push('area');
        return p;
      }
      if (v.level === 'core') {
        // The line must be the same distance from A and from B.
        const c = nums(answers[0].text)[0];
        const i = horizontal(v) ? 0 : 1;
        if (Math.abs(v.A[i] - c) !== Math.abs(v.B[i] - c) || v.A[i] === c) p.push('bisector');
        const ok = (v.P[i] - c) * (v.A[i] - c) > 0 && dist(v.P, v.C) <= v.r;
        if (!answers[2].text.startsWith(ok ? 'Yes' : 'No')) p.push('decision');
        return p;
      }
      // Height of the region above each point of a line through the wire, integrated.
      const h = (x: number) => (x < 0 ? 2 * Math.sqrt(Math.max(0, v.d * v.d - x * x)) : x > v.L ? 2 * Math.sqrt(Math.max(0, v.d * v.d - (x - v.L) ** 2)) : 2 * v.d);
      const area = simpson(h, -v.d, 0) + 2 * v.d * v.L + simpson(h, v.L, v.L + v.d);
      if (!near(nums(answers[1].text)[0], area, 1)) p.push('area');
      return p;
    }
    if (v.level === 'foundational') {
      const quarter = (r: number) => simpson((x) => Math.sqrt(Math.max(0, r * r - x * x)), 0, r, 2000);
      if (!near(nums(answers[1].text)[0], v.W * v.H - quarter(v.r) - quarter(v.s), 1)) p.push('area');
      return p;
    }
    if (v.level === 'core') {
      const c = nums(answers[0].text)[0];
      const i = horizontal(v) ? 0 : 1;
      if (Math.abs(v.A[i] - c) !== Math.abs(v.B[i] - c)) p.push('bisector');
      // Walk along the line in small steps and measure how much of it is within r of C.
      const j = 1 - i;
      let inside = 0;
      const step = 1 / 64;
      for (let t = v.C[j] - v.r - 1; t <= v.C[j] + v.r + 1; t += step) {
        const q: Pt = i === 0 ? [c, t + step / 2] : [t + step / 2, c];
        if (dist(q, v.C) <= v.r) inside += step;
      }
      if (Math.abs(nums(answers[1].text)[0] - inside) > 0.05) p.push('length');
      return p;
    }
    // Substitute the lead length back: rectangle L × d and a semicircle's worth of quarter circles.
    const d = nums(answers[0].text)[0];
    const area = (x: number) => v.L * x + (Math.PI * x * x) / 2;
    if (!(area(d - 0.005) < v.target && area(d + 0.005) > v.target)) p.push('lead');
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${v.W},${v.H},${v.T},${v.r},${v.d},${v.s}|${v.A}|${v.B}|${v.C}|${v.P}|${v.L},${v.target}`,
});
