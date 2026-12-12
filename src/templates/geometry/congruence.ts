import { defineTemplate, type DiagramSpec, type GenCtx, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, step, text, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, roundFloatDp, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Congruent triangles and short geometric proofs. Written for this site.
 * Proofs are marked by the student against the worked solution; every
 * question has a numeric part that is marked automatically.
 *
 * Foundation:
 * - Practice: two triangles with sides and angles marked: which condition
 *   (SSS, SAS, ASA or RHS) shows they are congruent, then use it to find an
 *   angle, a length (Pythagoras for RHS) or a perimeter.
 * - Apply: a kite with a diagonal: prove the two halves congruent (SSS), then
 *   find an angle of the kite.
 * - Extend: an isosceles triangle with its height drawn: prove the two halves
 *   congruent (RHS), then find the area.
 *
 * Higher:
 * - Practice: congruent triangles with sides given as expressions in x: match
 *   the sides, solve for x, then find a perimeter.
 * - Apply: a quadrilateral with two right angles and two equal sides: prove
 *   the halves congruent (RHS), then find its area.
 * - Extend: a square with BE = CF: prove two triangles congruent (SAS), prove
 *   that two lines are perpendicular, then find a length from the right angle.
 */
type Kind = 'SSS' | 'SAS' | 'ASA' | 'RHS';
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  kind: Kind;
  /** Triangle angles at A, B, C (degrees, whole numbers) and AB. F Practice. */
  angA: number;
  angB: number;
  c: number;
  /** Pythagorean triple (legs p, q; hypotenuse r), for RHS and the Extend questions. */
  p: number;
  q: number;
  r: number;
  /** How the second triangle is drawn: turned by this many degrees, and reflected. */
  turn: number;
  flip: boolean;
  /** F Apply (kite): angle ABC and angle BAD. */
  x: number;
  y: number;
  /** H Practice: AB = a1 x + b1, PQ = a3 x + b3, BC = a2 x + b2, RP = rp. */
  a1: number;
  b1: number;
  a2: number;
  b2: number;
  a3: number;
  b3: number;
  rp: number;
  xVal: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const angC = (v: V) => 180 - v.angA - v.angB;
/** Sides of the F Practice triangle from its angles and AB = c (sine rule). */
const sideBC = (v: V) => (v.c * Math.sin(rad(v.angA))) / Math.sin(rad(angC(v)));
const sideCA = (v: V) => (v.c * Math.sin(rad(v.angB))) / Math.sin(rad(angC(v)));
const len = (x: number) => roundFloatDp(x, 1).replace(/\.0$/, '');
const deg = (d: number) => `${d}°`;

// ---------------------------------------------------------------- drawing

type Pt = [number, number];
/** Turn (degrees) and optionally reflect a set of points. */
function move(pts: Pt[], turn: number, flip: boolean): Pt[] {
  const t = rad(turn);
  return pts.map(([x, y]) => {
    const fx = flip ? -x : x;
    return [fx * Math.cos(t) - y * Math.sin(t), fx * Math.sin(t) + y * Math.cos(t)];
  });
}

/** Triangle with corners in order, the vertex names, side labels (edge i from corner i to i+1) and corner labels. */
function tri(pts: Pt[], names: string[], edges: string[], angles: string[], right?: number): DiagramSpec {
  return {
    type: 'polygon',
    points: pts,
    vertexLabels: names,
    edgeLabels: edges.map((t, i) => ({ edge: i, text: t })).filter((e) => e.text),
    angleLabels: angles.map((a, i) => (i === right ? '' : a)),
    rightAngles: right === undefined ? [] : [right],
    notAccurate: true,
  };
}

/** The F Practice triangle ABC: A at the origin, B along the x-axis. */
function abc(v: V): Pt[] {
  if (v.kind === 'RHS') return [[0, v.p], [0, 0], [v.q, 0]]; // right angle at B: AB = p, BC = q, AC = r
  const b = sideCA(v);
  return [[0, 0], [v.c, 0], [b * Math.cos(rad(v.angA)), b * Math.sin(rad(v.angA))]];
}

// ---------------------------------------------------------------- generating

const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [6, 8, 10],
  [5, 12, 13],
  [9, 12, 15],
  [8, 15, 17],
  [12, 16, 20],
  [7, 24, 25],
  [20, 21, 29],
];
/** Triples whose legs give a terminating ab/c (c has only the factors 2 and 5). */
const TIDY: [number, number, number][] = [
  [3, 4, 5],
  [6, 8, 10],
  [9, 12, 15],
  [12, 16, 20],
  [15, 20, 25],
  [7, 24, 25],
  [18, 24, 30],
];

function generateOnce({ rng, level, tier }: GenCtx): V {
  const v: V = { level, tier: tier === 'H' ? 'H' : 'F', kind: 'SAS', angA: 0, angB: 0, c: 0, p: 0, q: 0, r: 0, turn: rng.int(0, 11) * 30 + rng.int(-10, 10), flip: rng.chance(0.5), x: 0, y: 0, a1: 0, b1: 0, a2: 0, b2: 0, a3: 0, b3: 0, rp: 0, xVal: 0 };
  const triple = (list: [number, number, number][]) => {
    const [a, b, c] = rng.pick(list);
    [v.p, v.q, v.r] = rng.chance(0.5) ? [a, b, c] : [b, a, c];
  };
  if (v.tier === 'F') {
    if (level === 'foundational') {
      v.kind = rng.pick(['SSS', 'SAS', 'ASA', 'RHS'] as const);
      if (v.kind === 'RHS') {
        triple(TRIPLES);
        return v;
      }
      v.angA = rng.int(35, 85);
      v.angB = rng.int(35, 85);
      v.c = rng.int(5, 15);
      ensure(angC(v) >= 30 && angC(v) <= 100, 'a triangle that looks like one');
      ensure(new Set([v.angA, v.angB, angC(v)]).size === 3, 'no equal angles, so the matching corners are clear');
      // Sides to 1 dp that are not too close to each other.
      const s = [v.c, sideBC(v), sideCA(v)];
      ensure(s.every((a, i) => s.every((b, j) => i === j || Math.abs(a - b) > 0.6)), 'sides clearly different');
      len(sideBC(v));
      len(sideCA(v));
      return v;
    }
    if (level === 'core') {
      v.x = rng.int(55, 130);
      v.y = rng.step(30, 120, 2);
      const z = 360 - v.y - 2 * v.x;
      ensure(z >= 30 && z <= 160 && z !== v.y && v.x !== 90, 'a convex kite that is not a rhombus');
      return v;
    }
    triple(TRIPLES);
    return v;
  }
  if (level === 'foundational') {
    // AB = a1 x + b1 and PQ = a3 x + b3 meet at a whole number x.
    v.xVal = rng.int(3, 12);
    v.a1 = rng.int(2, 5);
    v.a3 = rng.int(1, 4);
    ensure(v.a1 !== v.a3, 'an equation to solve');
    v.b1 = rng.int(-6, 9);
    v.b3 = v.a1 * v.xVal + v.b1 - v.a3 * v.xVal;
    ensure(v.b1 !== 0 && v.b3 !== 0 && Math.abs(v.b3) <= 30, 'tidy expressions');
    v.a2 = rng.int(1, 4);
    v.b2 = rng.int(-5, 9);
    ensure(v.b2 !== 0, 'tidy expression');
    v.rp = rng.int(4, 30);
    const AB = v.a1 * v.xVal + v.b1;
    const BC = v.a2 * v.xVal + v.b2;
    ensure(AB >= 4 && BC >= 4, 'positive lengths');
    ensure(AB + BC > v.rp + 2 && AB + v.rp > BC + 2 && BC + v.rp > AB + 2, 'a real triangle');
    ensure(new Set([AB, BC, v.rp]).size === 3, 'scalene');
    // The angles marked at A and B, from the sides (cosine rule), to the nearest degree.
    const [A, B] = hAngles(v);
    ensure(Math.abs(A - B) >= 8 && A >= 25 && B >= 25 && 180 - A - B >= 25, 'clearly different angles');
    return v;
  }
  if (level === 'core') {
    triple(TRIPLES);
    return v;
  }
  triple(TIDY);
  ensure(v.q < v.p, 'BE shorter than the side of the square');
  return v;
}

/** H Practice: the angles at A and B of triangle ABC (sides AB, BC, CA), to the nearest degree. */
function hAngles(v: V): [number, number] {
  const c = v.a1 * v.xVal + v.b1;
  const a = v.a2 * v.xVal + v.b2;
  const b = v.rp;
  const A = (Math.acos((b * b + c * c - a * a) / (2 * b * c)) * 180) / Math.PI;
  const B = (Math.acos((a * a + c * c - b * b) / (2 * a * c)) * 180) / Math.PI;
  return [Math.round(A), Math.round(B)];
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

// ---------------------------------------------------------------- the question

/** "3x - 2" (KaTeX) */
const lin = (a: number, b: number) => `${a === 1 ? '' : a}x ${b < 0 ? '-' : '+'} ${Math.abs(b)}`;
const coefX = (a: number) => (a === 1 ? 'x' : `${a}x`);
/** "(3x − 2) cm" */
const expr = (a: number, b: number) => `$(${a === 1 ? '' : a}x ${b < 0 ? '-' : '+'} ${Math.abs(b)})$ cm`;

function fPractice(v: V): { first: DiagramSpec; second: DiagramSpec; ask: string } {
  const P = abc(v);
  const Q2 = move(P, v.turn, v.flip);
  const AB = v.kind === 'RHS' ? `${v.p} cm` : `${v.c} cm`;
  const BC = v.kind === 'RHS' ? '' : `${len(sideBC(v))} cm`;
  const CA = v.kind === 'RHS' ? `${v.r} cm` : `${len(sideCA(v))} cm`;
  const [a, b, c] = [deg(v.angA), deg(v.angB), deg(angC(v))];
  switch (v.kind) {
    case 'SSS':
      return { first: tri(P, ['A', 'B', 'C'], [AB, BC, CA], ['', '', '']), second: tri(Q2, ['D', 'E', 'F'], [AB, BC, CA], ['', b, c]), ask: 'Work out the size of angle BAC.' };
    case 'SAS':
      return { first: tri(P, ['A', 'B', 'C'], [AB, BC, ''], ['', b, '']), second: tri(Q2, ['D', 'E', 'F'], [AB, BC, ''], ['', b, c]), ask: 'Work out the size of angle BAC.' };
    case 'ASA':
      return { first: tri(P, ['A', 'B', 'C'], [AB, '', ''], [a, b, '']), second: tri(Q2, ['D', 'E', 'F'], [AB, BC, CA], [a, b, '']), ask: 'Work out the perimeter of triangle ABC.' };
    default:
      return { first: tri(P, ['A', 'B', 'C'], [AB, '', CA], ['', '', ''], 1), second: tri(Q2, ['D', 'E', 'F'], [AB, '', CA], ['', '', ''], 1), ask: 'Work out the length of EF.' };
  }
}

/** Kite ABCD (F Apply), A at the top, C at the bottom, with diagonal AC. */
function kite(v: V): DiagramSpec {
  const z = 360 - v.y - 2 * v.x;
  // Triangle ABC: angle BAC = y/2, ABC = x, BCA = z/2. Take AB = 1, BC by the sine rule.
  const AC = Math.sin(rad(v.x)) / Math.sin(rad(z / 2));
  const B: Pt = [Math.sin(rad(v.y / 2)), AC - Math.cos(rad(v.y / 2))];
  return {
    type: 'figure',
    points: { A: [0, AC], B, C: [0, 0], D: [-B[0], B[1]] },
    segments: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'], ['A', 'C']],
    angles: [
      { at: 'B', from: 'A', to: 'C', text: `${v.x}°` },
    ],
    notAccurate: true,
  };
}

/** Isosceles triangle ABC with AB = AC and its height AM (F Extend). */
function iso(v: V): DiagramSpec {
  return {
    type: 'figure',
    points: { A: [0, v.q], B: [-v.p, 0], C: [v.p, 0], M: [0, 0] },
    segments: [['A', 'B'], ['B', 'C'], ['C', 'A'], ['A', 'M']],
    rightAngles: [{ at: 'M', from: 'C', to: 'A' }],
    notAccurate: true,
  };
}

/** Quadrilateral ABCD with right angles at B and D and diagonal AC (H Apply). */
function rightKite(v: V): DiagramSpec {
  // A on the left, C on the right; AB = AD = p, BC = DC = q, AC = r.
  const t = Math.atan2(v.q, v.p);
  const B: Pt = [v.p * Math.cos(t), v.p * Math.sin(t)];
  return {
    type: 'figure',
    points: { A: [0, 0], B, C: [v.r, 0], D: [B[0], -B[1]] },
    segments: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'], ['A', 'C']],
    rightAngles: [
      { at: 'B', from: 'A', to: 'C' },
      { at: 'D', from: 'A', to: 'C' },
    ],
    notAccurate: true,
  };
}

/** Square ABCD with E on BC, F on CD, BE = CF, and the lines AE and BF crossing at X (H Extend). */
function square(v: V): DiagramSpec {
  const a = v.p;
  const b = v.q;
  // A top left, B bottom left, C bottom right, D top right.
  const A: Pt = [0, a];
  const B: Pt = [0, 0];
  const E: Pt = [b, 0];
  const F: Pt = [a, b];
  // X: where AE meets BF.
  const s = (a * b) / (a * a + b * b);
  const X: Pt = [s * F[0], s * F[1]];
  return {
    type: 'figure',
    points: { A, B, C: [a, 0], D: [a, a], E, F, X },
    segments: [['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'A'], ['A', 'E'], ['B', 'F']],
    dots: ['X'],
    notAccurate: true,
  };
}

function renderQ(v: V): QuestionContent {
  if (v.tier === 'F') {
    if (v.level === 'foundational') {
      const d = fPractice(v);
      return {
        stem: [text('Here are two triangles, ABC and DEF.'), diagram(d.first), diagram(d.second)],
        parts: [part('a', 1, text('Explain why triangle ABC is congruent to triangle DEF. Give the condition for congruence (SSS, SAS, ASA or RHS).')), part('b', 2, text(d.ask))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text('ABCD is a kite with AB = AD and CB = CD.'), text(`Angle BAD = ${v.y}°`), diagram(kite(v))],
        parts: [part('a', 3, text('Prove that triangle ABC is congruent to triangle ADC.')), part('b', 2, text('Work out the size of angle BCD.'))],
      };
    }
    return {
      stem: [text('ABC is an isosceles triangle with AB = AC.'), text('M is the point on BC such that AM is perpendicular to BC.'), diagram(iso(v))],
      parts: [
        part('a', 3, text('Prove that triangle ABM is congruent to triangle ACM.')),
        part('b', 3, text(`AB = ${v.r} cm and BC = ${2 * v.p} cm.`), text('Use your answer to part (a) to work out the area of triangle ABC.')),
      ],
    };
  }
  if (v.level === 'foundational') {
    const [A, B] = hAngles(v);
    const P: Pt[] = triangleFromSides(v);
    const Q2 = move(P, v.turn, v.flip);
    return {
      stem: [
        text('Triangle ABC is congruent to triangle PQR.'),
        diagram(tri(P, ['A', 'B', 'C'], [expr(v.a1, v.b1), expr(v.a2, v.b2), ''], [deg(A), deg(B), ''])),
        diagram(tri(Q2, ['P', 'Q', 'R'], [expr(v.a3, v.b3), '', `${v.rp} cm`], [deg(A), deg(B), ''])),
      ],
      parts: [part('a', 2, text('Work out the value of $x$')), part('b', 2, text('Work out the perimeter of triangle PQR.'))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [text('ABCD is a quadrilateral.'), text('Angle ABC = angle ADC = 90° and AB = AD.'), diagram(rightKite(v))],
      parts: [
        part('a', 3, text('Prove that triangle ABC is congruent to triangle ADC.')),
        part('b', 3, text(`AB = ${v.p} cm and AC = ${v.r} cm.`), text('Work out the area of ABCD.')),
      ],
    };
  }
  return {
    stem: [text('ABCD is a square.'), text('E is a point on BC and F is a point on CD such that BE = CF.'), text('AE and BF meet at X.'), diagram(square(v))],
    parts: [
      part('a', 3, text('Prove that triangle ABE is congruent to triangle BCF.')),
      part('b', 2, text('Prove that AE is perpendicular to BF.')),
      part('c', 3, text(`The square has sides of ${v.p} cm and BE = ${v.q} cm.`), text('Work out the length of BX.')),
    ],
  };
}

/** H Practice: triangle ABC from its three sides, A at the origin, B along the x-axis. */
function triangleFromSides(v: V): Pt[] {
  const c = v.a1 * v.xVal + v.b1;
  const b = v.rp;
  const [A] = hAngles(v);
  return [[0, 0], [c, 0], [b * Math.cos(rad(A)), b * Math.sin(rad(A))]];
}

// ---------------------------------------------------------------- answers

const fAngle = (v: V) => 180 - v.angB - angC(v);
const fPerimeter = (v: V) => Q.of(v.c).add(Q.of(Number(len(sideBC(v))) * 10, 10)).add(Q.of(Number(len(sideCA(v))) * 10, 10));
const hAB = (v: V) => v.a1 * v.xVal + v.b1;
const hBC = (v: V) => v.a2 * v.xVal + v.b2;
const hPerimeter = (v: V) => hAB(v) + hBC(v) + v.rp;
const bx = (v: V) => Q.of(v.p * v.q, v.r);

const CONDITION: Record<Kind, string> = {
  SSS: 'SSS: all three pairs of sides are equal',
  SAS: 'SAS: two pairs of sides and the angle between them are equal',
  ASA: 'ASA: two pairs of angles and the side between them are equal',
  RHS: 'RHS: both have a right angle, equal hypotenuses and another pair of equal sides',
};

function answersOf(v: V): string[] {
  if (v.tier === 'F') {
    if (v.level === 'foundational') {
      const b = v.kind === 'ASA' ? `${dec(fPerimeter(v))} cm` : v.kind === 'RHS' ? `${v.q} cm` : `${fAngle(v)}°`;
      return [CONDITION[v.kind], b];
    }
    if (v.level === 'core') return ['AB = AD and CB = CD (given), and AC is a side of both triangles, so the triangles are congruent (SSS)', `${360 - v.y - 2 * v.x}°`];
    return ['Angle AMB = angle AMC = 90°, AB = AC (given) and AM is a side of both triangles, so the triangles are congruent (RHS)', `${int(v.p * v.q)} cm²`];
  }
  if (v.level === 'foundational') return [`$x = ${v.xVal}$`, `${hPerimeter(v)} cm`];
  if (v.level === 'core') return ['Angle ABC = angle ADC = 90°, AC is the hypotenuse of both triangles, and AB = AD, so the triangles are congruent (RHS)', `${int(v.p * v.q)} cm²`];
  return [
    'AB = BC (sides of a square), angle ABE = angle BCF = 90°, and BE = CF (given), so the triangles are congruent (SAS)',
    'Angle BAE = angle CBF, so angle XBE + angle XEB = angle BAE + angle AEB = 90°, so angle BXE = 90°',
    `${dec(bx(v))} cm`,
  ];
}

function scheme(v: V) {
  if (v.tier === 'F') {
    if (v.level === 'foundational') {
      const reason = step('B1', CONDITION[v.kind], 'Match the corners using the marked sides and angles: the triangle may be turned over or round.');
      switch (v.kind) {
        case 'SSS':
        case 'SAS':
          return [
            [reason],
            [step('M1', `Angle BCA = angle EFD = ${angC(v)}°`, 'Matching angles in congruent triangles are equal.'), step('A1', `Angle BAC = 180° ${MINUS} ${v.angB}° ${MINUS} ${angC(v)}° = ${fAngle(v)}°`, 'Angles in a triangle add up to 180°.')],
          ];
        case 'ASA':
          return [[reason], [step('M1', `BC = EF = ${len(sideBC(v))} cm and CA = FD = ${len(sideCA(v))} cm`, 'Matching sides in congruent triangles are equal.'), step('A1', `${v.c} + ${len(sideBC(v))} + ${len(sideCA(v))} = ${dec(fPerimeter(v))} cm`, 'Add the three sides.')]];
        default:
          return [[reason], [step('M1', `EF² = ${v.r}² ${MINUS} ${v.p}² = ${v.r * v.r} ${MINUS} ${v.p * v.p} = ${v.q * v.q}`, 'EF is a shorter side: subtract the squares (Pythagoras).'), step('A1', `EF = $\\sqrt{${v.q * v.q}}$ = ${v.q} cm`, 'Square root to finish.')]];
      }
    }
    if (v.level === 'core') {
      const z = 360 - v.y - 2 * v.x;
      return [
        [
          step('B1', 'AB = AD and CB = CD (given)', 'Write down each pair of equal sides with a reason.'),
          step('B1', 'AC = AC (common side)', 'The diagonal is a side of both triangles.'),
          step('C1', 'So triangle ABC is congruent to triangle ADC (SSS)', 'Finish with the condition for congruence.'),
        ],
        [step('M1', `Angle ADC = angle ABC = ${v.x}°`, 'Matching angles of the congruent triangles are equal.'), step('A1', `360° ${MINUS} ${v.y}° ${MINUS} ${v.x}° ${MINUS} ${v.x}° = ${z}°`, 'Angles in a quadrilateral add up to 360°.')],
      ];
    }
    return [
      [
        step('B1', 'Angle AMB = angle AMC = 90° (AM is perpendicular to BC)', 'Both triangles have a right angle.'),
        step('B1', 'AB = AC (given, the hypotenuses) and AM = AM (common side)', 'The hypotenuses are equal and another pair of sides is equal.'),
        step('C1', 'So triangle ABM is congruent to triangle ACM (RHS)', 'Finish with the condition for congruence.'),
      ],
      [
        step('M1', `BM = CM, so BM = ${2 * v.p} ÷ 2 = ${v.p} cm`, 'The triangles are congruent, so M is the midpoint of BC.'),
        step('M1', `AM = $\\sqrt{${v.r}^2 - ${v.p}^2}$ = $\\sqrt{${v.r * v.r - v.p * v.p}}$ = ${v.q} cm`, 'Pythagoras in triangle ABM.'),
        step('A1', `$\\frac{1}{2}$ ${TIMES} ${2 * v.p} ${TIMES} ${v.q} = ${int(v.p * v.q)} cm²`, 'Area = ½ × base × height.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    return [
      [step('M1', `AB = PQ, so $${lin(v.a1, v.b1)} = ${lin(v.a3, v.b3)}$`, 'Match the sides using the equal angles: AB is between the angles at A and B, and PQ is between the same angles at P and Q.'), step('A1', v.a1 > v.a3 ? `$${coefX(v.a1 - v.a3)} = ${v.b3 - v.b1}$, so $x = ${v.xVal}$` : `$${v.b1 - v.b3} = ${coefX(v.a3 - v.a1)}$, so $x = ${v.xVal}$`, 'Collect the x terms on one side and the numbers on the other.')],
      [
        step('M1', `QR = BC = ${v.a2} ${TIMES} ${v.xVal} ${v.b2 < 0 ? MINUS : '+'} ${Math.abs(v.b2)} = ${hBC(v)} cm, and PQ = ${hAB(v)} cm`, 'QR matches BC: both join the second marked angle to the unmarked corner.'),
        step('A1', `${hAB(v)} + ${hBC(v)} + ${v.rp} = ${hPerimeter(v)} cm`, 'Add the three sides of PQR.'),
      ],
    ];
  }
  if (v.level === 'core') {
    return [
      [
        step('B1', 'Angle ABC = angle ADC = 90° (given)', 'Both triangles have a right angle.'),
        step('B1', 'AC = AC (common hypotenuse) and AB = AD (given)', 'The hypotenuses are equal and another pair of sides is equal.'),
        step('C1', 'So triangle ABC is congruent to triangle ADC (RHS)', 'Finish with the condition for congruence.'),
      ],
      [
        step('M1', `BC = $\\sqrt{${v.r}^2 - ${v.p}^2}$ = $\\sqrt{${v.r * v.r - v.p * v.p}}$ = ${v.q} cm`, 'Pythagoras in triangle ABC: AC is the hypotenuse.'),
        step('M1', `Area of ABC = $\\frac{1}{2}$ ${TIMES} ${v.p} ${TIMES} ${v.q} = ${dec(Q.of(v.p * v.q, 2))} cm²`, 'AB and BC are at right angles: use them as base and height.'),
        step('A1', `ABCD = 2 ${TIMES} ${dec(Q.of(v.p * v.q, 2))} = ${int(v.p * v.q)} cm²`, 'The triangles are congruent, so they have the same area.'),
      ],
    ];
  }
  return [
    [
      step('B1', 'AB = BC (sides of a square) and BE = CF (given)', 'Write down each pair of equal sides with a reason.'),
      step('B1', 'Angle ABE = angle BCF = 90° (angles of a square)', 'The angle between the two pairs of sides.'),
      step('C1', 'So triangle ABE is congruent to triangle BCF (SAS)', 'Finish with the condition for congruence.'),
    ],
    [
      step('M1', 'Angle BAE = angle CBF (matching angles of congruent triangles), and angle BAE + angle AEB = 90° (triangle ABE)', 'Use the congruence, then the angles in triangle ABE.'),
      step('C1', 'In triangle BXE, angle XBE + angle XEB = 90°, so angle BXE = 180° − 90° = 90°', 'The third angle of triangle BXE is a right angle.'),
    ],
    [
      step('M1', `AE = $\\sqrt{${v.p}^2 + ${v.q}^2}$ = ${v.r} cm`, 'Pythagoras in triangle ABE.'),
      step('M1', `Area of ABE = $\\frac{1}{2}$ ${TIMES} ${v.p} ${TIMES} ${v.q} = $\\frac{1}{2}$ ${TIMES} ${v.r} ${TIMES} BX`, 'BX is perpendicular to AE, so it is the height of triangle ABE on the base AE.'),
      step('A1', `BX = ${v.p * v.q} ÷ ${v.r} = ${dec(bx(v))} cm`, 'Solve for BX.'),
    ],
  ];
}

function mistakesOf(v: V) {
  if (v.tier === 'F') {
    if (v.level === 'foundational') {
      if (v.kind === 'RHS') return [{ part: 1, value: Math.sqrt(v.r * v.r + v.p * v.p), say: 'EF is one of the shorter sides, not the hypotenuse: SUBTRACT the squares.' }];
      if (v.kind === 'ASA') return [{ part: 1, value: Number(dec(fPerimeter(v).sub(v.c))), say: 'The perimeter is all three sides added together. Use the matching sides of triangle DEF for the two you are missing.' }];
      return [{ part: 1, value: 180 - angC(v), say: 'Angles in a triangle add up to 180°: subtract BOTH of the other two angles.' }];
    }
    if (v.level === 'core') return [{ part: 1, value: 360 - v.y - v.x, say: 'Angle ADC is equal to angle ABC (the triangles are congruent), so subtract it as well.' }, { part: 1, value: 180 - v.y / 2 - v.x, say: 'That is only half of angle BCD (in triangle ABC). Double it, or use the angles of the whole kite.' }];
    return [
      { part: 1, value: 2 * v.p * v.q, say: 'The area of a triangle is HALF of base × height.' },
      { part: 1, value: v.p * v.r, say: 'Use the perpendicular height AM, not the sloping side AB. Find AM with Pythagoras first.' },
    ];
  }
  if (v.level === 'foundational') return [{ part: 1, value: hAB(v) + v.rp, say: 'The perimeter needs all three sides. QR is not given, but it matches a side of triangle ABC.' }];
  if (v.level === 'core')
    return [
      { part: 1, value: Number(dec(Q.of(v.p * v.q, 2))), say: 'That is the area of one triangle. ABCD is made of two congruent triangles.' },
      { part: 1, value: v.p * v.r, say: 'AC is the hypotenuse, so AB and AC are not at right angles. Find BC first and use AB and BC.' },
    ];
  return [
    { part: 2, value: Number(dec(Q.of(v.r, 2))), say: 'X is not the midpoint of AE. BX is the height of triangle ABE on the base AE: use the area of the triangle two ways.' },
    { part: 2, value: v.q, say: 'BX is the perpendicular from B to AE, which is shorter than BE.' },
  ];
}

export default defineTemplate<V>({
  id: 'geom-congruence',
  title: 'Congruent triangles and geometric proof',
  strand: 'Geometry & Measures',
  subtopic: 'Congruence & proof',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { core: 'decide', stretch: 'decide' },
  calculator: 'either',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    if (v.p && v.q && v.p * v.p + v.q * v.q !== v.r * v.r) return ['not a Pythagorean triple'];
    return [];
  },

  render: renderQ,
  answer: (v) => answersOf(v).map((text) => ({ text })),
  markScheme: scheme,
  mistakes: mistakesOf,

  check(v, answers) {
    const p: string[] = [];
    const num = (s: string) => Number(s.replace(/[\s ]/g, '').match(/-?[\d.]+/)![0]);
    const pts = (d: DiagramSpec) => (d.type === 'polygon' ? d.points : []);
    if (v.tier === 'F') {
      if (v.level === 'foundational') {
        if (!answers[0].text.startsWith(v.kind)) p.push('condition');
        const d = fPractice(v);
        if (v.kind === 'RHS') {
          // Measure EF on the drawn (turned) triangle.
          const [, E, F] = pts(d.second);
          if (Math.abs(num(answers[1].text) - Math.hypot(E[0] - F[0], E[1] - F[1])) > 1e-6) p.push('EF');
        } else if (v.kind === 'ASA') {
          // Add up the side labels shown on triangle DEF.
          const labels = d.second.type === 'polygon' ? (d.second.edgeLabels ?? []).map((e) => num(e.text)) : [];
          if (Math.abs(num(answers[1].text) - labels.reduce((a, b) => a + b, 0)) > 1e-9) p.push('perimeter');
        } else {
          // Measure angle A on the drawn triangle.
          const [A, B, C] = pts(d.first);
          const ang = (Math.abs(Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(C[1] - A[1], C[0] - A[0])) * 180) / Math.PI;
          if (Math.abs(num(answers[1].text) - ang) > 1e-6) p.push('angle A');
        }
        return p;
      }
      if (v.level === 'core') {
        // Measure angle BCD on the drawn kite.
        const d = kite(v);
        if (d.type !== 'figure') return ['diagram'];
        const { B, C, D } = d.points;
        const ang = (Math.acos(((B[0] - C[0]) * (D[0] - C[0]) + (B[1] - C[1]) * (D[1] - C[1])) / (Math.hypot(B[0] - C[0], B[1] - C[1]) * Math.hypot(D[0] - C[0], D[1] - C[1]))) * 180) / Math.PI;
        if (Math.abs(num(answers[1].text) - ang) > 1e-6) p.push('angle BCD');
        if (!answers[0].text.endsWith('(SSS)')) p.push('condition');
        return p;
      }
      // Heron's formula on sides AB, AC and BC.
      const [a, b, c] = [v.r, v.r, 2 * v.p];
      const s = (a + b + c) / 2;
      if (Math.abs(num(answers[1].text) - Math.sqrt(s * (s - a) * (s - b) * (s - c))) > 1e-6) p.push('area');
      if (!answers[0].text.endsWith('(RHS)')) p.push('condition');
      return p;
    }
    if (v.level === 'foundational') {
      const x = num(answers[0].text.replace('x', ''));
      if (v.a1 * x + v.b1 !== v.a3 * x + v.b3) p.push('x');
      if (num(answers[1].text) !== v.a1 * x + v.b1 + v.a2 * x + v.b2 + v.rp) p.push('perimeter');
      return p;
    }
    if (v.level === 'core') {
      // Shoelace on the drawn quadrilateral.
      const d = rightKite(v);
      if (d.type !== 'figure') return ['diagram'];
      const q = ['A', 'B', 'C', 'D'].map((n) => d.points[n]);
      const area = Math.abs(q.reduce((s, a, i) => s + a[0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * a[1], 0)) / 2;
      if (Math.abs(num(answers[1].text) - area) > 1e-6) p.push('area');
      if (!answers[0].text.endsWith('(RHS)')) p.push('condition');
      return p;
    }
    // Measure BX on the drawn square, and test the right angle at X.
    const d = square(v);
    if (d.type !== 'figure') return ['diagram'];
    const { A, B, E, F, X } = d.points;
    if (Math.abs(num(answers[2].text) - Math.hypot(X[0] - B[0], X[1] - B[1])) > 1e-6) p.push('BX');
    if (Math.abs((E[0] - A[0]) * (F[0] - B[0]) + (E[1] - A[1]) * (F[1] - B[1])) > 1e-6) p.push('not perpendicular');
    if (!answers[0].text.endsWith('(SAS)')) p.push('condition');
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${v.kind}|${v.angA},${v.angB},${v.c}|${v.p},${v.q},${v.r}|${v.x},${v.y}|${v.a1},${v.b1},${v.a2},${v.b2},${v.a3},${v.b3},${v.rp},${v.xVal}`,
});

