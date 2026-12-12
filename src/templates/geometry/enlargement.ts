import { defineTemplate, type DiagramSpec, type GenCtx, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, step, text, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, fracTex, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';

/**
 * Enlargement with fractional (Foundation and Higher) and negative (Higher)
 * scale factors, worked with coordinates. Written for this site. The type
 * "Describing transformations" (geom-transformations) asks students to name a
 * transformation from a picture; this one works out images, centres, scale
 * factors, perimeters and areas.
 *
 * Foundation (fractional scale factors):
 * - Practice: a shape and a centre on a grid; the image of one corner, draw the
 *   image, then its perimeter.
 * - Apply: no grid. The scale factor and one corner and its image are given:
 *   find the centre, then the image of another corner.
 * - Extend: two corners and their images: find the scale factor, the centre
 *   and the image of a third corner.
 *
 * Higher (negative scale factors):
 * - Practice: a shape and a centre on a grid; the image of one corner, draw the
 *   image, then its area (area factor k²).
 * - Apply: the areas of a shape and of its image (which is upside down, on the
 *   other side of the centre) give the scale factor; then the image of a corner.
 * - Extend: two enlargements one after the other: the single enlargement that
 *   does both (its scale factor and its centre).
 *
 * Every point is worked exactly with fractions; check() works the other way
 * round, testing that the centre, the point and its image are in line with the
 * right ratio of distances.
 */
type Pt = [number, number];
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Scale factor k = kn / kd (kd > 0). Extend (H): the first enlargement. */
  kn: number;
  kd: number;
  /** Second enlargement (H Extend). */
  k2n: number;
  k2d: number;
  /** Centre (and second centre for H Extend). */
  C: Pt;
  C2: Pt;
  /** The object's corners; P is A[0] and is labelled; Q is A[1] and R is A[2] when they are used. */
  A: Pt[];
  /** H Apply: the area of A (half squares allowed). */
  unit: 'cm' | 'm';
}

const kOf = (n: number, d: number) => Q.of(n, d);
const k1 = (v: V) => kOf(v.kn, v.kd);
const k2 = (v: V) => kOf(v.k2n, v.k2d);
/** The image of p in the enlargement with scale factor k and centre c. */
const enlarge = (k: Q, c: Pt, p: Pt): [Q, Q] => [k.mul(p[0] - c[0]).add(c[0]), k.mul(p[1] - c[1]).add(c[1])];
const toPt = (q: [Q, Q]): Pt => [q[0].toNumber(), q[1].toNumber()];
const img = (v: V, p: Pt): Pt => toPt(enlarge(k1(v), v.C, p));
/** H Extend: the image after both enlargements. */
const img2 = (v: V, p: Pt): Pt => toPt(enlarge(k2(v), v.C2, img(v, p)));
/** H Extend: the single enlargement, x → kx + t with k = k1 k2; its centre is t / (1 − k). */
const kAll = (v: V) => k1(v).mul(k2(v));
function centreAll(v: V): [Q, Q] {
  const t = [0, 1].map((i) => k2(v).mul(Q.of(1).sub(k1(v))).mul(v.C[i]).add(Q.of(1).sub(k2(v)).mul(v.C2[i])));
  return [t[0].div(Q.of(1).sub(kAll(v))), t[1].div(Q.of(1).sub(kAll(v)))];
}

const kTex = (k: Q) => `$${fracTex(k)}$`;
const ptTex = ([x, y]: Pt) => `$(${x}, ${y})$`;
const num = (n: number) => (n < 0 ? `(${MINUS}${-n})` : `${n}`);
const signed = (n: number) => (n < 0 ? `${MINUS}${-n}` : `${n}`);
/** Shoelace area (a multiple of ½). */
const area = (pts: Pt[]) => Q.of(Math.abs(pts.reduce((s, p, i) => s + p[0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * p[1], 0)), 2);
const perimeter = (pts: Pt[]) => pts.reduce((s, p, i) => s + Math.abs(pts[(i + 1) % pts.length][0] - p[0]) + Math.abs(pts[(i + 1) % pts.length][1] - p[1]), 0);

/** Base shapes (unit squares). Rectilinear shapes have whole-number perimeters on the grid. */
const RECTILINEAR: Pt[][] = [
  [[0, 0], [2, 0], [2, 1], [0, 1]],
  [[0, 0], [3, 0], [3, 1], [0, 1]],
  [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2]],
  [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [0, 2]],
  [[0, 0], [2, 0], [2, 2], [1, 2], [1, 1], [0, 1]],
];
const TRIANGLES: Pt[][] = [
  [[0, 0], [2, 0], [0, 1]],
  [[0, 0], [2, 0], [1, 2]],
  [[0, 0], [1, 0], [0, 2]],
  [[0, 0], [3, 0], [0, 2]],
];

/** Turn a base shape a random quarter-turn, stretch it and move it. */
function place(rng: Rng, base: Pt[], m: number, off: Pt): Pt[] {
  let pts = base.map(([x, y]) => [x * m, y * m] as Pt);
  for (let i = rng.int(0, 3); i > 0; i--) pts = pts.map(([x, y]) => [-y, x] as Pt);
  // Start at a random corner, so P is not always the same corner of the shape.
  const s = rng.int(0, pts.length - 1);
  pts = [...pts.slice(s), ...pts.slice(0, s)];
  return pts.map(([x, y]) => [x + off[0], y + off[1]] as Pt);
}

const isInt = (q: [Q, Q]) => q[0].isInt() && q[1].isInt();
const within = (pts: Pt[], lo: number, hi: number) => pts.every(([x, y]) => x >= lo && x <= hi && y >= lo && y <= hi);
const bbox = (ps: Pt[]) => [Math.min(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[1]))];
const apart = (p: Pt[], q: Pt[]) => {
  const [a0, a1, a2, a3] = bbox(p);
  const [b0, b1, b2, b3] = bbox(q);
  return a1 <= b0 || b1 <= a0 || a3 <= b2 || b3 <= a2;
};
/** Strictly inside or on the edge of the bounding box: keeps the centre visibly outside the shape. */
const nearBox = (p: Pt, ps: Pt[]) => {
  const [x0, x1, y0, y1] = bbox(ps);
  return p[0] >= x0 && p[0] <= x1 && p[1] >= y0 && p[1] <= y1;
};

const F_LIM = 12;
const H_LIM = 8;

function generateOnce({ rng, level, tier }: GenCtx): V {
  const H = tier === 'H';
  const v: V = { level, tier: H ? 'H' : 'F', kn: 1, kd: 2, k2n: 1, k2d: 1, C: [0, 0], C2: [0, 0], A: [], unit: rng.pick(['cm', 'm'] as const) };
  if (!H) {
    [v.kn, v.kd] = level === 'stretch' ? rng.pick([[1, 2], [1, 3], [1, 4], [2, 3], [3, 2], [3, 4]]) : rng.pick([[1, 2], [1, 2], [1, 3]]);
    const base = level === 'foundational' ? rng.pick(RECTILINEAR) : rng.pick([...RECTILINEAR, ...TRIANGLES]);
    const m = v.kd * (v.kd >= 3 || v.kn > v.kd ? 1 : rng.int(1, 2));
    v.C = [rng.int(1, F_LIM - 1), rng.int(1, F_LIM - 1)];
    // Corners a whole number of scale-factor denominators from C, so the image has whole-number corners.
    v.A = place(rng, base, m, [v.C[0] + v.kd * rng.int(-Math.ceil(11 / v.kd), Math.ceil(11 / v.kd)), v.C[1] + v.kd * rng.int(-Math.ceil(11 / v.kd), Math.ceil(11 / v.kd))]);
    const B = v.A.map((p) => enlarge(k1(v), v.C, p));
    ensure(B.every(isInt), 'whole-number image');
    const Bp = B.map(toPt);
    ensure(within(v.A, 1, F_LIM - 1) && within(Bp, 0, F_LIM) && within([v.C], 1, F_LIM - 1), 'on the grid, with room for the labels');
    ensure(!nearBox(v.C, v.A) && apart(v.A, Bp), 'centre outside, image apart');
    if (level !== 'foundational') {
      // The given points must not make the centre obvious: P and its image differ in both coordinates.
      ensure(v.A[0][0] !== v.C[0] && v.A[0][1] !== v.C[1], 'a diagonal line from the centre');
    }
    if (level === 'stretch') ensure(v.A[0][0] !== v.A[1][0], 'P and Q differ in x, so the scale factor can be read');
    return v;
  }
  if (level === 'stretch') {
    const ks: [number, number][] = [[2, 1], [3, 1], [-2, 1], [-1, 1], [1, 2], [-1, 2], [-3, 1]];
    [v.kn, v.kd] = rng.pick(ks);
    [v.k2n, v.k2d] = rng.pick(ks);
    ensure(!kAll(v).eq(1), 'the result is an enlargement');
    ensure(!(v.kn === v.k2d && v.kd === v.k2n), 'not undoing itself');
    v.C = [rng.int(-5, 5), rng.int(-5, 5)];
    v.C2 = [rng.int(-5, 5), rng.int(-5, 5)];
    ensure(v.C[0] !== v.C2[0] || v.C[1] !== v.C2[1], 'two different centres');
    const c = centreAll(v);
    ensure(isInt(c), 'a whole-number centre');
    ensure(!(c[0].eq(v.C[0]) && c[1].eq(v.C[1])) && !(c[0].eq(v.C2[0]) && c[1].eq(v.C2[1])), 'a new centre');
    ensure(Math.abs(c[0].toNumber()) <= 12 && Math.abs(c[1].toNumber()) <= 12, 'a sensible centre');
    v.A = place(rng, rng.pick(TRIANGLES), 1, [rng.int(-6, 6), rng.int(-6, 6)]);
    const B = v.A.map((p) => enlarge(k1(v), v.C, p));
    ensure(B.every(isInt) && B.map(toPt).map((p) => enlarge(k2(v), v.C2, p)).every(isInt), 'whole-number images');
    return v;
  }
  [v.kn, v.kd] = level === 'foundational' ? rng.pick([[-2, 1], [-1, 2], [-3, 1], [-1, 3]]) : rng.pick([[-2, 1], [-3, 1], [-1, 2], [-1, 3], [-3, 2], [-2, 3]]);
  const base = rng.pick([...RECTILINEAR, ...TRIANGLES]);
  const m = v.kd * rng.int(1, level === 'foundational' ? 1 : 2);
  v.C = [rng.int(-H_LIM + 2, H_LIM - 2), rng.int(-H_LIM + 2, H_LIM - 2)];
  v.A = place(rng, base, m, [v.C[0] + v.kd * rng.int(-Math.ceil(13 / v.kd), Math.ceil(13 / v.kd)), v.C[1] + v.kd * rng.int(-Math.ceil(13 / v.kd), Math.ceil(13 / v.kd))]);
  const B = v.A.map((p) => enlarge(k1(v), v.C, p));
  ensure(B.every(isInt), 'whole-number image');
  const Bp = B.map(toPt);
  ensure(within(v.A, -H_LIM + 1, H_LIM - 1) && within(Bp, -H_LIM, H_LIM), 'on the grid, with room for the labels');
  ensure(v.A.every(([x, y]) => x !== 0 && y !== 0) || level !== 'foundational', 'shape A clear of the axes');
  ensure(!nearBox(v.C, v.A) && apart(v.A, Bp), 'centre outside, image apart');
  if (level === 'core') ensure(v.A[0][0] !== v.C[0] && v.A[0][1] !== v.C[1], 'a diagonal line from the centre');
  return v;
}

/** Try again on the same random stream until the numbers work, so one call almost always succeeds (and stays deterministic). */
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

/** Is the point strictly inside the polygon? (ray casting) */
function inPoly([x, y]: [number, number], pts: Pt[]): boolean {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i];
    const [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/** A point well inside the shape for its letter: the middle of the grid square nearest the centre. */
function interior(pts: Pt[]): [number, number] {
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const [x0, x1, y0, y1] = bbox(pts);
  let best: [number, number] = [mx, my];
  let bd = Infinity;
  for (let x = x0; x < x1; x++)
    for (let y = y0; y < y1; y++) {
      const c: [number, number] = [x + 0.5, y + 0.5];
      const d = Math.hypot(c[0] - mx, c[1] - my);
      if (inPoly(c, pts) && d < bd) [best, bd] = [c, d];
    }
  return best;
}

function grid(v: V): DiagramSpec {
  const lim = v.tier === 'H' ? H_LIM : F_LIM;
  const lo = v.tier === 'H' ? -lim : 0;
  const P = v.A[0];
  const inside = interior(v.A);
  // Put the label P just outside the shape, away from its middle.
  const d = Math.hypot(P[0] - inside[0], P[1] - inside[1]) || 1;
  const at: [number, number] = [P[0] + (0.6 * (P[0] - inside[0])) / d, P[1] + (0.6 * (P[1] - inside[1])) / d - 0.2];
  return {
    type: 'grid',
    x: [lo, lim],
    y: [lo, lim],
    square: true,
    paths: [
      { points: v.A, closed: true, label: 'A', labelAt: inside, shaded: true },
      { points: [P], dots: true, label: 'P', labelAt: at },
      { points: [v.C], dots: true, label: 'C', labelAt: [v.C[0] + (v.C[0] < 0 ? -0.45 : 0.45), v.C[1] + 0.3] },
    ],
  };
}

function renderQ(v: V): QuestionContent {
  const k = k1(v);
  const [P, Qp, R] = v.A;
  const u = v.unit;
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      return {
        stem: [text('Shape A and the point C are drawn on the grid.'), diagram(grid(v)), text(`Shape A is to be enlarged by scale factor ${kTex(k)} with centre C.`)],
        parts: [
          part('a', 2, text('Write down the coordinates of the image of the corner P.')),
          part('b', 2, text('On the grid, draw the image of shape A. Label it B.')),
          part('c', 1, text(`Each square of the grid is 1 ${u} long. The perimeter of shape A is ${perimeter(v.A)} ${u}.`), text('Write down the perimeter of shape B.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [
          text(`Shape A has a corner at P${ptTex(P)} and a corner at Q${ptTex(Qp)}.`),
          text(`Shape A is enlarged by scale factor ${kTex(k)} to give shape B.`),
          text(`The image of P is the point ${ptTex(img(v, P))}.`),
        ],
        parts: [part('a', 3, text('Work out the coordinates of the centre of the enlargement.')), part('b', 2, text('Work out the coordinates of the image of Q.'))],
      };
    }
    return {
      stem: [
        text(`Triangle T has corners P${ptTex(P)}, Q${ptTex(Qp)} and R${ptTex(R)}.`),
        text('Triangle T is enlarged to give triangle U.'),
        text(`The image of P is ${ptTex(img(v, P))} and the image of Q is ${ptTex(img(v, Qp))}.`),
      ],
      parts: [part('a', 2, text('Work out the scale factor of the enlargement.')), part('b', 2, text('Work out the coordinates of the centre of the enlargement.')), part('c', 1, text('Work out the coordinates of the image of R.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [text('Shape A and the point C are drawn on the grid.'), diagram(grid(v)), text(`Shape A is to be enlarged by scale factor ${kTex(k)} with centre C.`)],
      parts: [
        part('a', 2, text('Write down the coordinates of the image of the corner P.')),
        part('b', 2, text('On the grid, enlarge shape A by scale factor ' + kTex(k) + ' with centre C. Label the image B.')),
        part('c', 2, text(`Each square of the grid is 1 ${u} long, so the area of shape A is ${dec(area(v.A))} ${u}².`), text('Work out the area of shape B.')),
      ],
    };
  }
  if (v.level === 'core') {
    const B = v.A.map((p) => img(v, p));
    return {
      stem: [
        text(`Shape B is an enlargement of shape A with centre C${ptTex(v.C)}.`),
        text('Shape B is on the other side of C from shape A, and is upside down.'),
        text(`The area of shape A is ${dec(area(v.A))} ${u}² and the area of shape B is ${dec(area(B))} ${u}².`),
      ],
      parts: [part('a', 2, text('Work out the scale factor of the enlargement.')), part('b', 2, text(`P${ptTex(P)} is a corner of shape A.`), text('Work out the coordinates of the image of P.'))],
    };
  }
  return {
    stem: [
      text(`Triangle A has corners P${ptTex(v.A[0])}, Q${ptTex(v.A[1])} and R${ptTex(v.A[2])}.`),
      text(`Triangle A is enlarged by scale factor ${kTex(k1(v))} with centre ${ptTex(v.C)} to give triangle B.`),
      text(`Triangle B is enlarged by scale factor ${kTex(k2(v))} with centre ${ptTex(v.C2)} to give triangle C.`),
      text('Triangle C is an enlargement of triangle A.'),
    ],
    parts: [part('a', 1, text('Write down the scale factor of the enlargement that maps triangle A onto triangle C.')), part('b', 3, text('Work out the coordinates of the centre of this enlargement.'))],
  };
}

// ---------------------------------------------------------------- answers and working

const vec = (from: Pt, to: Pt): Pt => [to[0] - from[0], to[1] - from[1]];
const vecTex = ([x, y]: Pt | [Q, Q]) => `$\\begin{pmatrix} ${typeof x === 'number' ? x : fracTex(x)} \\\\ ${typeof y === 'number' ? y : fracTex(y as Q)} \\end{pmatrix}$`;
/** F core / stretch: the centre found from P and its image. */
const centre = (v: V): Pt => v.C;
/** H core: the scale factor from the areas. */
const areaFactor = (v: V) => area(v.A.map((p) => img(v, p))).div(area(v.A));

function answersOf(v: V): string[] {
  const [P, Qp, R] = v.A;
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      const B = v.A.map((p) => img(v, p));
      return [ptTex(B[0]), `Shape B with corners at ${B.map(ptTex).join(', ')}`, `${dec(k1(v).mul(perimeter(v.A)))} ${v.unit}`];
    }
    if (v.level === 'core') return [ptTex(centre(v)), ptTex(img(v, Qp))];
    return [kTex(k1(v)), ptTex(centre(v)), ptTex(img(v, R))];
  }
  if (v.level === 'foundational') {
    const B = v.A.map((p) => img(v, p));
    return [ptTex(B[0]), `Shape B with corners at ${B.map(ptTex).join(', ')}`, `${dec(area(B))} ${v.unit}²`];
  }
  if (v.level === 'core') return [kTex(k1(v)), ptTex(img(v, P))];
  const c = centreAll(v);
  return [kTex(kAll(v)), ptTex([c[0].toNumber(), c[1].toNumber()])];
}

function scheme(v: V) {
  const k = k1(v);
  const kt = kTex(k);
  const [P, Qp, R] = v.A;
  const Pi = img(v, P);
  const CP = vec(v.C, P);
  const imageOf = (p: Pt) => {
    const cp = vec(v.C, p);
    const kcp: Pt = [k.mul(cp[0]).toNumber(), k.mul(cp[1]).toNumber()];
    return {
      m: step('M1', `From C to the corner: ${vecTex(cp)}; ${kt} ${TIMES} ${vecTex(cp)} = ${vecTex(kcp)}`, k.lt(0) ? 'Multiply the steps from the centre by the scale factor. A negative scale factor sends the image to the other side of the centre.' : 'Multiply the steps from the centre to the corner by the scale factor.'),
      a: step('A1', `${ptTex(v.C)} + ${vecTex(kcp)} gives ${ptTex(img(v, p))}`, 'Count the new steps from the centre, not from the origin.'),
    };
  };
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      const B = v.A.map((p) => img(v, p));
      const s = imageOf(P);
      return [
        [s.m, s.a],
        [step('B1', `Shape B the same shape as A, with each side ${kt} of the length`, 'An enlargement keeps the shape; every length is multiplied by the scale factor.'), step('B1', `Corners at ${B.map(ptTex).join(', ')}`, 'Draw each corner the same way you found the image of P, measuring from C.')],
        [step('B1', `${kt} ${TIMES} ${perimeter(v.A)} = ${dec(k.mul(perimeter(v.A)))} ${v.unit}`, 'Every length is multiplied by the scale factor, so the perimeter is too.')],
      ];
    }
    const below = k.lt(1);
    const gap = below ? vec(Pi, P) : vec(P, Pi);
    const part = below ? Q.of(1).sub(k) : k.sub(1);
    const centreSteps = [
      step('M1', below ? `From the image of P to P: ${vecTex(gap)}` : `From P to its image: ${vecTex(gap)}`, 'The centre, P and the image of P lie on one straight line.'),
      step(
        'M1',
        below
          ? `C to the image is ${kt} of C to P, so the image to P is ${kTex(part)} of C to P: C to P = ${vecTex(gap)} ÷ ${kTex(part)} = ${vecTex(CP)}`
          : `C to the image is ${kt} of C to P, so P to the image is ${kTex(part)} of C to P: C to P = ${vecTex(gap)} ÷ ${kTex(part)} = ${vecTex(CP)}`,
        below ? 'The image is between the centre and P: the gap from the image to P is the rest of the distance.' : 'The image is beyond P: the gap from P to the image is the extra part of the distance.',
      ),
      step('A1', `C = ${ptTex(P)} ${MINUS} ${vecTex(CP)} = ${ptTex(v.C)}`, 'Step back from P to the centre.'),
    ];
    if (v.level === 'core') {
      const s = imageOf(Qp);
      return [centreSteps, [s.m, s.a]];
    }
    const dObj = Qp[0] - P[0];
    const dImg = img(v, Qp)[0] - Pi[0];
    return [
      [step('M1', `Across from P to Q: ${signed(dObj)}; across from the image of P to the image of Q: ${signed(dImg)}`, 'Compare a length on the image with the same length on the object.'), step('A1', `${signed(dImg)} ÷ ${num(dObj)} = ${kt}`, 'Scale factor = image length ÷ object length.')],
      [
        step('M1', `${below ? 'From the image of P to P' : 'From P to its image'}: ${vecTex(gap)}, which is ${kTex(part)} of C to P, so C to P = ${vecTex(CP)}`, below ? 'The centre, the image and P are in a line, with the image between the centre and P.' : 'The centre, P and its image are in a line, with P between the centre and the image.'),
        centreSteps[2],
      ],
      [step('B1', `${ptTex(v.C)} + ${kt} ${TIMES} ${vecTex(vec(v.C, R))} = ${ptTex(img(v, R))}`, 'Use the centre and the scale factor you found.')],
    ];
  }
  if (v.level === 'foundational') {
    const B = v.A.map((p) => img(v, p));
    const s = imageOf(P);
    const k2t = kTex(k.mul(k));
    return [
      [s.m, s.a],
      [step('B1', 'Shape B on the other side of C, upside down', 'A negative scale factor turns the shape through 180° about the centre as well as changing its size.'), step('B1', `Corners at ${B.map(ptTex).join(', ')}`, 'Draw each corner the same way you found the image of P.')],
      [step('M1', `Area scale factor = (${kt})² = ${k2t}`, 'Areas are multiplied by the square of the scale factor. The square of a negative number is positive.'), step('A1', `${dec(area(v.A))} ${TIMES} ${k2t} = ${dec(area(B))} ${v.unit}²`, 'An area is never negative.')],
    ];
  }
  if (v.level === 'core') {
    const s = imageOf(P);
    const af = areaFactor(v);
    return [
      [step('M1', `Area scale factor = ${dec(area(v.A.map((p) => img(v, p))))} ÷ ${dec(area(v.A))} = ${kTex(af)}, so the lengths are multiplied by $\\sqrt{${fracTex(af)}}$ = ${kTex(k.lt(0) ? k.neg() : k)}`, 'Area scale factor = (length scale factor)², so take the square root.'), step('A1', `Scale factor ${kt}`, 'Negative, because the image is on the other side of the centre and upside down.')],
      [s.m, s.a],
    ];
  }
  // H Extend
  const kk = kAll(v);
  const c = centreAll(v);
  const B = img(v, P);
  const Cc = img2(v, P);
  const B2 = img(v, Qp);
  const C2 = img2(v, Qp);
  return [
    [step('B1', `$${fracTex(k)} \\times ${k2(v).lt(0) ? `(${fracTex(k2(v))})` : fracTex(k2(v))} = ${fracTex(kk)}$`, 'Lengths are multiplied by the first scale factor, then by the second.')],
    [
      step('M1', `P${ptTex(P)} → ${ptTex(B)} → ${ptTex(Cc)}`, 'Follow one corner through both enlargements.'),
      step('M1', `Q${ptTex(Qp)} → ${ptTex(B2)} → ${ptTex(C2)}; the centre is where the lines from each corner of A to its image in C meet`, 'Or use: image = centre + scale factor × (corner − centre) with one corner and its image, and solve for the centre.'),
      step('A1', ptTex([c[0].toNumber(), c[1].toNumber()]), 'Check: from this centre, each corner of C is the scale factor times as far as the matching corner of A.'),
    ],
  ];
}

function mistakesOf(v: V) {
  const k = k1(v);
  const [P, Qp] = v.A;
  const at = (kk: Q, c: Pt, p: Pt) => toPt(enlarge(kk, c, p));
  const out: { part?: number; value: number[] | number | string; say: string }[] = [];
  const pt = (p: Pt) => [p[0], p[1]];
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      out.push({ value: pt(at(k, [0, 0], P)), say: 'That enlarges from the origin. Measure the steps from the centre C to P, multiply those by the scale factor, then count them from C.' });
      out.push({ value: pt(at(k.pow(-1), v.C, P)), say: `A scale factor of ${kTex(k)} makes the shape smaller: the image is closer to C than P is, not further away.` });
      out.push({ part: 2, value: perimeter(v.A), say: 'An enlargement changes every length, so the perimeter changes too. Multiply it by the scale factor.' });
      out.push({ part: 2, value: Number(k.pow(-1).mul(perimeter(v.A)).toNumber()), say: `Multiply by the scale factor ${kTex(k)}, so the image is smaller.` });
      return out;
    }
    const Pi = img(v, P);
    out.push({ value: [(P[0] + Pi[0]) / 2, (P[1] + Pi[1]) / 2], say: 'That is halfway between P and its image. The image is between the centre and P, so the centre is further along the line, beyond the image.' });
    out.push({ value: pt(at(Q.of(-1), Pi, P)), say: 'Check the distances: C to the image must be the scale factor times C to P. Work out how many times the gap from P to its image fits into C to P.' });
    if (v.level === 'core') out.push({ part: 1, value: pt(at(k, [0, 0], Qp)), say: 'That enlarges Q from the origin. Use the centre you found in part (a).' });
    else out.push({ value: Q.of(P[0] - v.C[0], img(v, P)[0] - v.C[0]).toNumber(), say: 'Image length ÷ object length: divide the length on the image by the matching length on the object, not the other way round.' });
    return out;
  }
  if (v.level === 'foundational') {
    const B = v.A.map((p) => img(v, p));
    out.push({ value: pt(at(k.neg(), v.C, P)), say: 'The scale factor is negative, so the image goes through the centre and out the other side. Reverse the steps from C to P before counting them from C.' });
    out.push({ value: pt(at(k, [0, 0], P)), say: 'That enlarges from the origin. Measure the steps from the centre C.' });
    out.push({ part: 2, value: `${dec(area(v.A).mul(k.lt(0) ? k.neg() : k))} ${v.unit}²`, say: 'Areas are multiplied by the scale factor SQUARED, not by the scale factor.' });
    out.push({ part: 2, value: `${dec(area(B).mul(-1))} ${v.unit}²`, say: 'An area cannot be negative: the area scale factor is the scale factor squared, which is positive.' });
    return out;
  }
  if (v.level === 'core') {
    const af = areaFactor(v);
    out.push({ value: k.neg().toNumber(), say: 'The image is upside down on the other side of the centre, so the scale factor is negative.' });
    out.push({ value: af.toNumber(), say: 'That is the AREA scale factor. Lengths are multiplied by its square root.' });
    out.push({ part: 1, value: pt(at(k.neg(), v.C, P)), say: 'Use the negative scale factor: the image of P is on the other side of the centre.' });
    return out;
  }
  out.push({ value: k.add(k2(v)).toNumber(), say: 'The lengths are multiplied by one scale factor and then by the other, so multiply the scale factors.' });
  return out;
}

export default defineTemplate<V>({
  id: 'geom-enlargement',
  title: 'Enlargement: fractional and negative scale factors',
  strand: 'Geometry & Measures',
  subtopic: 'Transformations',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { core: 'backwards', stretch: 'multi-step' },
  calculator: 'non-calc',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    const p: string[] = [];
    if (k1(v).eq(1) || k1(v).eq(0)) p.push('scale factor 0 or 1');
    if (v.tier !== 'H' && k1(v).lt(0)) p.push('Foundation scale factors are positive');
    return p;
  },

  render: renderQ,
  answer: (v) => answersOf(v).map((text) => ({ text })),
  markScheme: scheme,
  mistakes: mistakesOf,

  check(v, answers) {
    const p: string[] = [];
    const nums = (s: string) => (s.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    const fracOf = (s: string) => {
      const m = /(-?)\\frac\{(\d+)\}\{(\d+)\}/.exec(s);
      return m ? ((m[1] ? -1 : 1) * Number(m[2])) / Number(m[3]) : nums(s)[0];
    };
    /** Is q the image of p, with centre c and scale factor k? Test the steps from c (cross-multiplied, no division). */
    const maps = (c: Pt, k: number, a: Pt, b: Pt) => Math.abs(b[0] - c[0] - k * (a[0] - c[0])) < 1e-9 && Math.abs(b[1] - c[1] - k * (a[1] - c[1])) < 1e-9;
    const k = k1(v).toNumber();
    const [P, Qp, R] = v.A;
    const pt = (s: string) => nums(s).slice(0, 2) as Pt;
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        if (!maps(v.C, k, P, pt(answers[0].text))) p.push('image of P');
        const corners = nums(answers[1].text);
        v.A.forEach((a, i) => maps(v.C, k, a, [corners[2 * i], corners[2 * i + 1]]) || p.push(`corner ${i}`));
        // Perimeter of the drawn image, side by side.
        const B: Pt[] = v.A.map((_, i) => [corners[2 * i], corners[2 * i + 1]]);
        if (nums(answers[2].text)[0] !== perimeter(B)) p.push('perimeter');
        return p;
      }
      const shown = v.level === 'core' ? answers : answers.slice(1);
      const c = pt(shown[0].text);
      const kk = v.level === 'core' ? k : fracOf(answers[0].text);
      if (v.level === 'stretch' && Math.abs(kk - k) > 1e-9) p.push('scale factor');
      // The centre must send P to its image and Q to its image.
      if (!maps(c, kk, P, img(v, P))) p.push('centre (P)');
      if (v.level === 'stretch' && !maps(c, kk, Qp, img(v, Qp))) p.push('centre (Q)');
      const last = pt(shown[1].text);
      if (!maps(c, kk, v.level === 'core' ? Qp : R, last)) p.push('image');
      return p;
    }
    if (v.level === 'foundational') {
      if (!maps(v.C, k, P, pt(answers[0].text))) p.push('image of P');
      const corners = nums(answers[1].text);
      const B: Pt[] = v.A.map((_, i) => [corners[2 * i], corners[2 * i + 1]]);
      v.A.forEach((a, i) => maps(v.C, k, a, B[i]) || p.push(`corner ${i}`));
      // Area of the image by counting: the shoelace on the drawn corners.
      if (Math.abs(nums(answers[2].text)[0] - area(B).toNumber()) > 1e-9) p.push('area');
      return p;
    }
    if (v.level === 'core') {
      const kk = fracOf(answers[0].text);
      const B = v.A.map((a) => img(v, a));
      if (Math.abs(kk * kk * area(v.A).toNumber() - area(B).toNumber()) > 1e-9 || kk >= 0) p.push('scale factor');
      if (!maps(v.C, kk, P, pt(answers[1].text))) p.push('image of P');
      return p;
    }
    // H Extend: the single enlargement must send every corner of A to the matching corner of C.
    const kk = fracOf(answers[0].text);
    const c = pt(answers[1].text);
    v.A.forEach((a, i) => maps(c, kk, a, img2(v, a)) || p.push(`corner ${i}`));
    return p;
  },

  key: (v) => `${v.tier}|${v.kn}/${v.kd}|${v.k2n}/${v.k2d}|${v.C}|${v.C2}|${v.A.map((q) => q.join(',')).join(' ')}`,
});
