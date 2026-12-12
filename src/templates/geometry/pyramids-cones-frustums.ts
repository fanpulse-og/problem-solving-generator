import { defineTemplate, type GenCtx, type DiagramSpec, type QuestionContent, type Tier } from '../../engine/types';
import { box, diagram, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, money, roundFloatSf, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Volumes of prisms (Foundation) and of pyramids, cones and frustums (Higher),
 * in problem-solving contexts. Written for this site.
 *
 * Foundation (prisms):
 * - Practice: a trough with a trapezium cross-section: area, volume, litres.
 * - Apply: a cuboid bar is melted down and recast as triangular prisms: how many?
 * - Extend: concrete for a step (a prism) is mixed from bags: how much does it cost?
 *   Needs cm³ → m³ and rounding the number of bags up.
 *
 * Higher:
 * - Practice: a square-based pyramid paperweight; the cost of the glass for a batch.
 * - Apply: the volume of a frustum (of a cone, or of a square-based pyramid);
 *   the height of the whole cone or pyramid comes from similar triangles.
 * - Extend: a solid frustum is melted down and recast as discs (π cancels).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  // F Practice: trough (top a, bottom b, depth h, length L). F Extend: step (top a, bottom b, height h, width L).
  a: number;
  b: number;
  h: number;
  L: number;
  // F Apply: bar (l × w × t) and prism (legs p, q, length s)
  bar: [number, number, number];
  p: number;
  q: number;
  s: number;
  // F Extend: bag of mix (makes bagM3 m³), price in pence. H Practice: price per 100 cm³ and how many.
  bagM3: Q;
  priceP: number;
  count: number;
  // H Apply / Extend: frustum with bottom R, top r (radii, or square sides), height d; discs radius e, thickness f.
  shape: 'cone' | 'pyramid';
  R: number;
  r: number;
  d: number;
  e: number;
  f: number;
  ctx: number;
}

const FRUSTUM_THINGS = ['plant pot', 'bucket', 'concrete post base'];

// ---------------------------------------------------------------- diagrams

/** A prism in oblique projection from its front face (anticlockwise, y up); hidden edges dashed. */
function prism(front: [number, number][], depth: number, labels: { a: string; b: string; text: string }[], right: number[] = []): DiagramSpec {
  const xs = front.map((p) => p[0]);
  const ys = front.map((p) => p[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const len = Math.min(Math.max(depth, 0.7 * size), 1.3 * size) * 0.55;
  const dv: [number, number] = [len * 0.82, len * 0.57];
  const n = front.length;
  const points: Record<string, [number, number]> = {};
  front.forEach((p, i) => {
    points[`_f${i}`] = p;
    points[`_b${i}`] = [p[0] + dv[0], p[1] + dv[1]];
  });
  // Side face i (edge i → i+1) faces the viewer if its outward normal points along the depth direction.
  const faceSeen = front.map((p, i) => {
    const q = front[(i + 1) % n];
    return (q[1] - p[1]) * dv[0] - (q[0] - p[0]) * dv[1] > 0;
  });
  const segments: [string, string][] = [];
  const dashed: [string, string][] = [];
  front.forEach((_, i) => {
    const j = (i + 1) % n;
    segments.push([`_f${i}`, `_f${j}`]);
    (faceSeen[i] ? segments : dashed).push([`_b${i}`, `_b${j}`]);
    (faceSeen[i] || faceSeen[(i + n - 1) % n] ? segments : dashed).push([`_f${i}`, `_b${i}`]);
  });
  const rightAngles = right.map((i) => ({ at: `_f${i}`, from: `_f${(i + 1) % n}`, to: `_f${(i + n - 1) % n}` }));
  return { type: 'figure', points, segments, dashed, edgeLabels: labels, rightAngles, labelled: [], notAccurate: true };
}

/** Side view of a cone or pyramid with its top cut off: the removed part dashed. */
function frustumView(v: V): DiagramSpec {
  const unit = 'cm';
  const half = v.shape === 'cone' ? 1 : 0.5;
  const R = v.R * half;
  const r = v.r * half;
  // Not to scale: squash or stretch the heights so a tall or flat cone still fits, keeping d : H.
  const H = Math.min(Math.max(bigH(v), 1.6 * R), 3 * R);
  const d = (v.d * H) / bigH(v);
  const points: Record<string, [number, number]> = { _V: [0, H], _O: [0, 0], _L: [-R, 0], _R: [R, 0], _M: [0, d], _P: [-r, d], _Q: [r, d] };
  // Unlabelled copies of the apex pull the label centre up, so the radius labels sit below their lines.
  for (let i = 0; i < 9; i++) points[`_v${i}`] = [0, H];
  const labels =
    v.shape === 'cone'
      ? [
          { a: '_O', b: '_R', text: `${v.R} ${unit}` },
          { a: '_M', b: '_Q', text: `${v.r} ${unit}` },
        ]
      : [
          { a: '_L', b: '_R', text: `${v.R} ${unit}` },
          { a: '_P', b: '_Q', text: `${v.r} ${unit}` },
        ];
  return {
    type: 'figure',
    points,
    segments: [
      ['_L', '_R'],
      ['_L', '_P'],
      ['_R', '_Q'],
      ['_P', '_Q'],
    ],
    dashed: [
      ['_P', '_V'],
      ['_Q', '_V'],
      ['_V', '_O'],
    ],
    edgeLabels: labels,
    rightAngles: [{ at: '_O', from: '_R', to: '_M' }],
    labelled: [],
    notAccurate: true,
  };
}

function pyramidView(v: V): DiagramSpec {
  const a = v.a;
  const [dx, dy] = [0.5 * a, 0.35 * a];
  const ht = Math.min(Math.max(v.h, 0.8 * a), 1.6 * a);
  const O: [number, number] = [(a + dx) / 2, dy / 2];
  return {
    type: 'figure',
    points: { _A: [0, 0], _B: [a, 0], _C: [a + dx, dy], _D: [dx, dy], _E: [O[0], O[1] + ht], _O: O },
    segments: [
      ['_A', '_B'],
      ['_B', '_C'],
      ['_E', '_A'],
      ['_E', '_B'],
      ['_E', '_C'],
    ],
    dashed: [
      ['_A', '_D'],
      ['_D', '_C'],
      ['_E', '_D'],
      ['_E', '_O'],
    ],
    edgeLabels: [
      { a: '_A', b: '_B', text: `${v.a} cm` },
      { a: '_B', b: '_C', text: `${v.a} cm` },
    ],
    labelled: [],
    notAccurate: true,
  };
}

// ---------------------------------------------------------------- the maths

const trap = (v: V) => Q.of((v.a + v.b) * v.h, 2); // trapezium area
const prismVol = (v: V) => Q.of(v.p * v.q * v.s, 2); // right-angled triangle prism
const barVol = (v: V) => v.bar[0] * v.bar[1] * v.bar[2];
const pyrVol = (v: V) => Q.of(v.a * v.a * v.h, 3);
/** Height of the whole cone or pyramid, by similar triangles: H / R = (H − d) / r. */
const bigH = (v: V) => (v.R * v.d) / (v.R - v.r);
const smallH = (v: V) => bigH(v) - v.d;
/** Frustum volume without the π (cone) or exactly (pyramid): (R²H − r²h) / 3. */
const frustum = (v: V) => Q.of(v.R * v.R * bigH(v) - v.r * v.r * smallH(v), 3);
const fullCone = (v: V) => Q.of(v.R * v.R * bigH(v), 3);
const discs = (v: V) => frustum(v).div(v.e * v.e * v.f);
const piTimes = (q: Q) => q.toNumber() * Math.PI;
/** An exact volume in working: 408π, or $\frac{10192}{3}$π (π left off for a pyramid). */
const exact = (q: Q, pi: boolean) => (q.isInt() ? int(q.toInt()) : `$\\frac{${q.n}}{${q.d}}$`) + (pi ? 'π' : '');
/** F Extend: volume in m³ and the bags needed. */
const stepM3 = (v: V) => trap(v).mul(v.L).div(1_000_000);
const bags = (v: V) => Number(stepM3(v).div(v.bagM3).ceil());

const VOL_BOX = (v: V) => (v.shape === 'cone' ? box('Volume of a cone $= \\frac{1}{3}\\pi r^2 h$') : box('Volume of a pyramid $= \\frac{1}{3} \\times$ area of base $\\times$ height'));

function renderQ(v: V): QuestionContent {
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      const top = v.a;
      const off = (v.a - v.b) / 2;
      const front: [number, number][] = [
        [off, 0],
        [off + v.b, 0],
        [top, v.h],
        [0, v.h],
      ];
      const fig = prism(front, v.L, [
        { a: '_b3', b: '_b2', text: `${v.a} cm` },
        { a: '_f0', b: '_f1', text: `${v.b} cm` },
        { a: '_f1', b: '_b1', text: `${v.L} cm` },
      ]) as Extract<DiagramSpec, { type: 'figure' }>;
      fig.points._h0 = [v.a / 2, v.h];
      fig.points._h1 = [v.a / 2, 0];
      fig.dashed = [...(fig.dashed ?? []), ['_h0', '_h1']];
      fig.edgeLabels = [...(fig.edgeLabels ?? []), { a: '_h0', b: '_h1', text: `${v.h} cm` }];
      fig.rightAngles = [{ at: '_h1', from: '_f1', to: '_h0' }];
      return {
        stem: [text(`${v.name} has a water trough in the shape of a prism.`), text('The cross-section of the trough is a trapezium.'), diagram(fig)],
        parts: [
          part('a', 2, text('Work out the area of the cross-section of the trough.')),
          part('b', 1, text('Work out the volume of the trough.')),
          part('c', 1, text('The trough is filled with water.'), text('1 litre = 1000 cm³'), text('How many litres of water are in the trough?')),
        ],
      };
    }
    if (v.level === 'core') {
      const [l, w, t] = v.bar;
      return {
        stem: [
          text(`A metal bar is a cuboid measuring ${l} cm by ${w} cm by ${t} cm.`),
          text('The bar is melted down and all the metal is used to make some triangular prisms.'),
          text(`Each prism has a cross-section that is a right-angled triangle with shorter sides ${v.p} cm and ${v.q} cm, and has a length of ${v.s} cm.`),
          diagram(
            prism(
              [
                [0, 0],
                [v.p, 0],
                [0, v.q],
              ],
              v.s,
              [
                { a: '_f0', b: '_f1', text: `${v.p} cm` },
                { a: '_f2', b: '_f0', text: `${v.q} cm` },
                { a: '_f1', b: '_b1', text: `${v.s} cm` },
              ],
              [0],
            ),
          ),
        ],
        parts: [single(4, text('Work out the greatest number of these prisms that can be made.'))],
      };
    }
    const fig = prism(
      [
        [0, 0],
        [v.b, 0],
        [v.a, v.h],
        [0, v.h],
      ],
      v.L,
      [
        { a: '_b3', b: '_b2', text: `${v.a} cm` },
        { a: '_f0', b: '_f1', text: `${v.b} cm` },
        { a: '_f0', b: '_f3', text: `${v.h} cm` },
        { a: '_f1', b: '_b1', text: `${dec(Q.of(v.L, 100))} m` },
      ],
      [0, 3],
    );
    return {
      stem: [
        text(`${v.name} is going to make a concrete step.`),
        text('The step is a prism. Its cross-section is a trapezium.'),
        diagram(fig),
        text(`Each bag of concrete mix makes ${dec(v.bagM3)} m³ of concrete.`),
        text(`Each bag costs ${money(v.priceP, true)}`),
      ],
      parts: [single(5, text(`Work out the cost of the bags of concrete mix ${v.name} needs to make the step.`))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [
        text('A glass paperweight is a solid square-based pyramid.'),
        text(`The base is a square of side ${v.a} cm and the vertical height is ${v.h} cm.`),
        diagram(pyramidView(v)),
        box('Volume of a pyramid $= \\frac{1}{3} \\times$ area of base $\\times$ height'),
      ],
      parts: [
        part('a', 2, text('Work out the volume of the paperweight.')),
        part('b', 3, text(`The glass for the paperweights costs ${money(v.priceP, true)} for every 100 cm³.`), text(`Work out the cost of the glass for ${v.count} of these paperweights.`)),
      ],
    };
  }
  const thing = FRUSTUM_THINGS[v.ctx];
  const solid = v.shape === 'cone' ? 'a cone' : 'a square-based pyramid';
  const intro = [
    text(v.level === 'core' ? `A ${thing} is in the shape of a frustum of ${solid}.` : `A solid metal frustum of a cone is melted down.`),
    text(`The frustum is made by removing a small ${v.shape} from the top of a large ${v.shape}, as shown in the diagram.`),
    text(
      v.shape === 'cone'
        ? `The radius of the base of the frustum is ${v.R} cm, the radius of the top is ${v.r} cm and its height is ${v.d} cm.`
        : `The base of the frustum is a square of side ${v.R} cm, the top is a square of side ${v.r} cm and its height is ${v.d} cm.`,
    ),
    diagram(frustumView(v)),
    VOL_BOX(v),
  ];
  if (v.level === 'core') {
    return {
      stem: intro,
      parts: [single(5, text(`Work out the volume of the ${thing}.`), ...(v.shape === 'cone' ? [text('Give your answer correct to 3 significant figures.')] : []))],
    };
  }
  return {
    stem: [...intro, text(`All of the metal is used to make solid cylindrical discs, each of radius ${v.e} cm and thickness ${v.f} cm.`)],
    parts: [single(5, text('Work out the greatest number of discs that can be made.'))],
  };
}

// ---------------------------------------------------------------- generators

function genF(rng: Rng, v: V): V {
  if (v.level === 'foundational') {
    const b = rng.step(20, 50, 5);
    const a = b + rng.step(10, 30, 10);
    const h = rng.step(10, 40, 5);
    const L = rng.step(80, 200, 10);
    const out = { ...v, a, b, h, L };
    ensure(trap(out).mul(L).div(1000).terminatesWithin(1), 'litres to at most 1 dp');
    return out;
  }
  if (v.level === 'core') {
    const bar: [number, number, number] = [rng.step(20, 60, 5), rng.int(6, 15), rng.int(4, 12)];
    const p = rng.int(3, 8);
    const q = rng.int(3, 8);
    const s = rng.step(10, 25, 5);
    const out = { ...v, bar, p, q, s };
    const n = Q.of(barVol(out)).div(prismVol(out));
    ensure(n.toNumber() >= 6 && n.toNumber() <= 80, 'a sensible number of prisms');
    ensure(!n.isInt() || rng.chance(0.3), 'usually some metal left over');
    return out;
  }
  const b = rng.step(60, 120, 10);
  const a = rng.step(20, b - 20, 10);
  const h = rng.step(15, 40, 5);
  const L = rng.pick([80, 100, 120, 150, 200, 250]);
  const bagM3 = rng.pick([Q.of(1, 50), Q.of(1, 40), Q.of(1, 25), Q.of(1, 20)]);
  const priceP = rng.step(350, 900, 5);
  const out = { ...v, a, b, h, L, bagM3, priceP };
  const need = stepM3(out).div(bagM3);
  ensure(need.toNumber() >= 3 && need.toNumber() <= 40, 'a sensible number of bags');
  ensure(!need.isInt(), 'the bags must be rounded up');
  ensure(stepM3(out).terminatesWithin(4), 'a tidy volume in m³');
  return out;
}

function genH(rng: Rng, v: V): V {
  if (v.level === 'foundational') {
    const a = rng.int(4, 10);
    const h = rng.int(4, 12);
    const out = { ...v, a, h, priceP: rng.pick([150, 180, 200, 240, 250, 300, 360, 450]), count: rng.pick([20, 25, 40, 50, 60, 100]) };
    ensure(pyrVol(out).isInt(), 'a whole number of cm³');
    const cost = pyrVol(out).mul(out.count).mul(out.priceP).div(100);
    ensure(cost.isInt(), 'a whole number of pence');
    return out;
  }
  const shape = v.level === 'stretch' ? 'cone' : rng.pick(['cone', 'pyramid'] as const);
  const R = rng.int(5, 20) * (shape === 'pyramid' ? 2 : 1);
  const r = rng.int(2, R - 2);
  const d = rng.int(4, 30);
  const out = { ...v, shape, R, r, d, ctx: shape === 'pyramid' ? 2 : rng.int(0, 1) };
  ensure(Number.isInteger(bigH(out)) && bigH(out) <= 60, 'a whole-number height for the large solid');
  ensure(r * 3 >= R, 'a frustum that looks like one');
  ensure(2 * r !== R || rng.chance(0.25), 'not always half the radius');
  if (v.level === 'core') {
    if (shape === 'cone') {
      const vol = roundFloatSf(piTimes(frustum(out)), 3);
      ensure(!/\.0$/.test(vol), 'no trailing zero');
    } else ensure(frustum(out).isInt(), 'a whole-number volume');
    return out;
  }
  const e = rng.int(1, 4);
  const f = rng.pick([1, 2]);
  const sol = { ...out, e, f };
  const n = discs(sol);
  ensure(n.toNumber() >= 8 && n.toNumber() <= 300 && !n.isInt(), 'a sensible, non-whole number of discs');
  return sol;
}

const fv = (v: V) => Number(Q.of(barVol(v)).div(prismVol(v)).floor());

function generateOnce({ rng, level, tier }: GenCtx): V {
  const [name] = names(rng, 1);
  const base: V = { level, tier: tier === 'H' ? 'H' : 'F', name, a: 0, b: 0, h: 0, L: 0, bar: [0, 0, 0], p: 0, q: 0, s: 0, bagM3: Q.of(0), priceP: 0, count: 0, shape: 'cone', R: 0, r: 0, d: 0, e: 0, f: 0, ctx: 0 };
  return base.tier === 'H' ? genH(rng, base) : genF(rng, base);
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

export default defineTemplate<V>({
  id: 'geom-pyramids-cones-frustums',
  title: 'Volume problems: prisms, pyramids, cones and frustums',
  strand: 'Geometry & Measures',
  subtopic: 'Volume & surface area',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  styleByLevel: { stretch: 'multi-step' },
  calculator: 'calc',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    if (v.tier === 'H' && v.level !== 'foundational' && !(v.R > v.r && v.r > 0)) return ['frustum radii'];
    return [];
  },

  render: renderQ,

  answer(v) {
    if (v.tier !== 'H') {
      if (v.level === 'foundational') return [{ text: `${dec(trap(v))} cm²` }, { text: `${int(trap(v).mul(v.L).toInt())} cm³` }, { text: `${dec(trap(v).mul(v.L).div(1000))} litres` }];
      if (v.level === 'core') return [{ text: `${fv(v)}` }];
      return [{ text: money(bags(v) * v.priceP) }];
    }
    if (v.level === 'foundational') return [{ text: `${int(pyrVol(v).toInt())} cm³` }, { text: money(pyrVol(v).mul(v.count).mul(v.priceP).div(100).toInt()) }];
    if (v.level === 'core') return [{ text: v.shape === 'cone' ? `${roundFloatSf(piTimes(frustum(v)), 3)} cm³` : `${int(frustum(v).toInt())} cm³` }];
    return [{ text: `${Number(discs(v).floor())}` }];
  },

  markScheme(v) {
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        const A = trap(v);
        const vol = A.mul(v.L);
        return [
          [step('M1', `$\\frac{1}{2}$ × (${v.a} + ${v.b}) × ${v.h}`, 'Area of a trapezium = half the sum of the parallel sides, times the distance between them.'), step('A1', `${dec(A)} cm²`, 'Area is in square units.')],
          [step('B1', `${dec(A)} ${TIMES} ${v.L} = ${int(vol.toInt())} cm³`, 'Volume of a prism = area of cross-section × length.')],
          [step('B1', `${int(vol.toInt())} ${DIV} 1000 = ${dec(vol.div(1000))} litres`, 'There are 1000 cm³ in a litre.')],
        ];
      }
      if (v.level === 'core') {
        const [l, w, t] = v.bar;
        const P = prismVol(v);
        const n = Q.of(barVol(v)).div(P);
        return [
          [
            step('M1', `Bar: ${l} ${TIMES} ${w} ${TIMES} ${t} = ${int(barVol(v))} cm³`, 'Volume of a cuboid = length × width × height.'),
            step('M1', `Prism: $\\frac{1}{2}$ × ${v.p} × ${v.q} × ${v.s} = ${dec(P)} cm³`, 'Area of the triangle (half base × height), times the length.'),
            step('M1', `${int(barVol(v))} ${DIV} ${dec(P)} = ${n.isInt() ? int(n.toInt()) : `${dec(Q.of(n.mul(100).floor(), 100))}…`}`, 'The volume of metal stays the same when it is melted and recast.'),
            step('A1', `${fv(v)}`, n.isInt() ? 'All of the metal is used exactly.' : 'Round DOWN: there is not enough metal for another whole prism.'),
          ],
        ];
      }
      const A = trap(v);
      const cm3 = A.mul(v.L);
      const m3 = stepM3(v);
      const need = m3.div(v.bagM3);
      return [
        [
          step('M1', `$\\frac{1}{2}$ × (${v.a} + ${v.b}) × ${v.h} = ${dec(A)} cm²`, 'Area of the trapezium cross-section.'),
          step('M1', `${dec(A)} ${TIMES} ${v.L} = ${int(cm3.toInt())} cm³`, `Change ${dec(Q.of(v.L, 100))} m to ${v.L} cm so that all the lengths are in the same units.`),
          step('M1', `${int(cm3.toInt())} ${DIV} 1 000 000 = ${dec(m3)} m³`, '1 m³ = 100 × 100 × 100 = 1 000 000 cm³.'),
          step('M1', `${dec(m3)} ${DIV} ${dec(v.bagM3)} = ${dec(Q.of(need.mul(100).floor(), 100))}…, so ${bags(v)} bags`, 'Round UP: with fewer bags there is not enough concrete.'),
          step('A1', `${bags(v)} ${TIMES} ${money(v.priceP, true)} = ${money(bags(v) * v.priceP)}`, 'Cost of all the bags.'),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const vol = pyrVol(v);
      const total = vol.mul(v.count);
      return [
        [step('M1', `$\\frac{1}{3}$ × ${v.a} × ${v.a} × ${v.h}`, 'Area of the square base, times the height, divided by 3.'), step('A1', `${int(vol.toInt())} cm³`, 'Volume is in cubic units.')],
        [
          step('M1', `${int(vol.toInt())} ${TIMES} ${v.count} = ${int(total.toInt())} cm³`, 'The volume of glass for all the paperweights.'),
          step('M1', `${int(total.toInt())} ${DIV} 100 = ${dec(total.div(100))}`, 'How many lots of 100 cm³.'),
          step('A1', `${dec(total.div(100))} ${TIMES} ${money(v.priceP, true)} = ${money(total.mul(v.priceP).div(100).toInt())}`, 'Multiply by the cost of each 100 cm³.'),
        ],
      ];
    }
    const H = bigH(v);
    const h = smallH(v);
    const sq = (x: number) => (v.shape === 'cone' ? `π × ${x}²` : `${x}²`);
    const third = (x: number, y: number) => `$\\frac{1}{3}$ × ${sq(x)} × ${y}`;
    const sim = step('P1', `$\\frac{H}{${v.R}} = \\frac{H - ${v.d}}{${v.r}}$, so ${v.r}$H$ = ${v.R}$H$ ${MINUS} ${v.R * v.d}, $H$ = ${H}`, 'The small and large solids are similar: their heights are in the same ratio as their ' + (v.shape === 'cone' ? 'radii.' : 'base sides.'));
    const small = step('P1', `Small ${v.shape}: height ${H} ${MINUS} ${v.d} = ${h} cm`, 'The height of the part that was removed.');
    const vols = step('M1', `${third(v.R, H)} ${MINUS} ${third(v.r, h)}`, 'Volume of the large solid minus the volume of the small one.');
    if (v.level === 'core') {
      if (v.shape === 'cone') {
        const fr = frustum(v);
        return [[sim, small, vols, step('M1', `${exact(fullCone(v), true)} ${MINUS} ${exact(Q.of(v.r * v.r * h, 3), true)} = ${exact(fr, true)} = ${(Math.floor(piTimes(fr) * 100) / 100).toFixed(2)}…`, 'Keep π until the end, so nothing is rounded too early.'), step('A1', `${roundFloatSf(piTimes(fr), 3)} cm³`, 'Correct to 3 significant figures.')]];
      }
      return [[sim, small, vols, step('M1', `${exact(fullCone(v), false)} ${MINUS} ${exact(Q.of(v.r * v.r * h, 3), false)}`, 'Work out each volume.'), step('A1', `${int(frustum(v).toInt())} cm³`, 'The volume of the frustum.')]];
    }
    const n = discs(v);
    return [
      [
        sim,
        step('M1', `${third(v.R, H)} ${MINUS} ${third(v.r, h)} = ${exact(frustum(v), true)} cm³`, `The small cone has height ${H} ${MINUS} ${v.d} = ${h} cm. Leave the answer in terms of π.`),
        step('M1', `Disc: π × ${v.e}² × ${v.f} = ${v.e * v.e * v.f}π cm³`, 'A disc is a cylinder: πr²h.'),
        step('M1', `${exact(frustum(v), true)} ${DIV} ${v.e * v.e * v.f}π = ${dec(Q.of(n.mul(100).floor(), 100))}…`, 'The π cancels: the volume of metal stays the same.'),
        step('A1', `${Number(n.floor())}`, 'Round DOWN: there is not enough metal for another whole disc.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'H') {
      if (v.level === 'foundational') return [{ value: `${dec(trap(v).mul(2))} cm²`, say: 'Add the parallel sides and multiply by the height, then HALVE it: a trapezium is half of a parallelogram.' }];
      if (v.level === 'core')
        return [
          { value: Number(Q.of(barVol(v)).div(prismVol(v).mul(2)).floor()), say: 'The cross-section is a triangle, so its area is HALF of base × height.' },
          { value: Number(Q.of(barVol(v)).div(prismVol(v)).ceil()), say: 'You can only count whole prisms: is there enough metal for that last one?' },
        ];
      return [{ value: money((bags(v) - 1) * v.priceP), say: 'With that many bags there is not quite enough concrete: round the number of bags UP.' }];
    }
    if (v.level === 'foundational') return [{ value: `${int(v.a * v.a * v.h)} cm³`, say: 'That is the volume of a cuboid with the same base and height. A pyramid is one third of it.' }];
    if (v.level === 'core') {
      return v.shape === 'cone'
        ? [{ value: `${roundFloatSf(piTimes(fullCone(v)), 3)} cm³`, say: 'That is the volume of the whole cone. Subtract the small cone that was removed from the top.' }]
        : fullCone(v).isInt()
          ? [{ value: `${int(fullCone(v).toInt())} cm³`, say: 'That is the volume of the whole pyramid. Subtract the small pyramid that was removed from the top.' }]
          : [];
    }
    return [
      { value: Number(fullCone(v).div(v.e * v.e * v.f).floor()), say: 'That uses the whole cone. Only the frustum is melted down: subtract the small cone first.' },
      { value: Number(discs(v).ceil()), say: 'You can only count whole discs: is there enough metal for that last one?' },
    ];
  },

  check(v, answers) {
    const p: string[] = [];
    const num = (s: string) => Number(s.replace(/[£,\s]/g, '').match(/[\d.]+/)![0]);
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        // Split the trapezium into a rectangle and two triangles.
        const area = v.b * v.h + ((v.a - v.b) * v.h) / 2;
        if (num(answers[0].text) !== area) p.push('area');
        if (num(answers[1].text) !== area * v.L) p.push('volume');
        if (Math.abs(num(answers[2].text) - (area * v.L) / 1000) > 1e-9) p.push('litres');
      } else if (v.level === 'core') {
        // Count prisms by repeated subtraction.
        let left = barVol(v) * 2;
        let n = 0;
        while (left >= v.p * v.q * v.s) {
          left -= v.p * v.q * v.s;
          n++;
        }
        if (num(answers[0].text) !== n) p.push('prisms');
      } else {
        // Work in litres: 1 m³ = 1000 litres; add bags until there is enough.
        const litres = ((v.b * v.h + ((v.a - v.b) * v.h) / 2) * v.L) / 1000;
        const perBag = v.bagM3.toNumber() * 1000;
        let n = 0;
        while (n * perBag < litres - 1e-9) n++;
        if (Math.round(num(answers[0].text) * 100) !== n * v.priceP) p.push('cost');
      }
      return p;
    }
    if (v.level === 'foundational') {
      const vol = (v.a * v.a * v.h) / 3;
      if (num(answers[0].text) !== vol) p.push('volume');
      if (Math.round(num(answers[1].text) * 100) !== Math.round((vol * v.count * v.priceP) / 100)) p.push('cost');
      return p;
    }
    // Frustum by the formula V = (h/3)(A1 + A2 + √(A1 A2)) for the areas of the two ends.
    const ends = v.shape === 'cone' ? [Math.PI * v.R * v.R, Math.PI * v.r * v.r] : [v.R * v.R, v.r * v.r];
    const vol = (v.d / 3) * (ends[0] + ends[1] + Math.sqrt(ends[0] * ends[1]));
    if (v.level === 'core') {
      const shown = num(answers[0].text);
      if (v.shape === 'cone' ? Math.abs(shown - vol) > 0.5 * 10 ** (Math.floor(Math.log10(vol)) - 2) + 1e-6 : Math.abs(shown - vol) > 1e-6) p.push('frustum volume');
    } else if (num(answers[0].text) !== Math.floor(vol / (Math.PI * v.e * v.e * v.f) + 1e-9)) p.push('discs');
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${v.a}|${v.b}|${v.h}|${v.L}|${v.bar}|${v.p}|${v.q}|${v.s}|${v.bagM3}|${v.priceP}|${v.count}|${v.shape}|${v.R}|${v.r}|${v.d}|${v.e}|${v.f}`,
});
