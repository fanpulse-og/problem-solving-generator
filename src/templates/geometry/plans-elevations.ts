import { defineTemplate, type DiagramSpec, type GenCtx, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { ensure, int, Reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Plans and elevations of solids made from cubes, and of prisms. Written for
 * this site.
 *
 * A solid made of cubes is stored as the height of each stack on a grid of
 * squares (rows from the front to the back, columns from left to right). The
 * plan shows the stacks from above; the front elevation shows the tallest
 * stack in each column, and the side elevation the tallest in each row.
 *
 * Foundation:
 * - Practice: a plan with the number of cubes in each stack: how many cubes,
 *   draw the front elevation, then the area of the side elevation.
 * - Apply: the front and side elevations of an L-shaped prism: its volume and
 *   the area of its plan.
 * - Extend: the plan (a rectangle of squares), front and side elevations of a
 *   solid made of cubes: the greatest number of cubes it could have.
 *
 * Higher:
 * - Practice: a plan with the number of cubes in each stack: draw the side
 *   elevation, then the total surface area (hidden faces between cubes do not
 *   count).
 * - Apply: from the plan and elevations, the greatest AND the least number of
 *   cubes the solid could have.
 * - Extend: the front and side elevations of a prism shaped like a house: its
 *   volume and the area of its roof (Pythagoras).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  /** Stack heights, h[r][c]: row 0 at the front. Practice levels. */
  h: number[][];
  /** Edge of each cube (cm). */
  e: number;
  /** Reverse problems: front elevation (by column, left to right) and side elevation (by row, front to back). */
  F: number[];
  S: number[];
  /** F Apply (L-prism, cm): width W, height Ht, a notch a wide and b high cut from the top right, depth D. */
  W: number;
  Ht: number;
  a: number;
  b: number;
  D: number;
  /** H Extend (house, m): width w, wall height wall, rise to the ridge, roof slope, depth d. */
  w: number;
  wall: number;
  rise: number;
  slope: number;
  d: number;
}

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);
const cubes = (h: number[][]) => sum(h.flat());
const frontOf = (h: number[][]) => h[0].map((_, c) => Math.max(...h.map((row) => row[c])));
const sideOf = (h: number[][]) => h.map((row) => Math.max(...row));
const planCells = (h: number[][]) => h.flat().filter((x) => x > 0).length;
/** Exposed faces of the solid: tops and bottoms of the stacks, and each side face of a stack that sticks up above its neighbour. */
function faces(h: number[][]): number {
  const R = h.length;
  const C = h[0].length;
  const at = (r: number, c: number) => (r < 0 || r >= R || c < 0 || c >= C ? 0 : h[r][c]);
  let n = 2 * planCells(h);
  for (let r = 0; r < R; r++)
    for (let c = 0; c < C; c++)
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) n += Math.max(0, h[r][c] - at(r + dr, c + dc));
  return n;
}
/** Reverse problems: the greatest number of cubes (every stack as tall as both views allow). */
const greatest = (v: V) => sum(v.S.flatMap((s) => v.F.map((f) => Math.min(f, s))));
/** The least number of cubes, by trying every set of stack heights that gives these views (at most 3⁹ of them). */
function least(v: V): number {
  const R = v.S.length;
  const C = v.F.length;
  const cells = R * C;
  const h = new Array(cells).fill(1);
  let best = Infinity;
  const go = (i: number, total: number) => {
    if (total >= best) return;
    if (i === cells) {
      for (let c = 0; c < C; c++) if (Math.max(...Array.from({ length: R }, (_, r) => h[r * C + c])) !== v.F[c]) return;
      for (let r = 0; r < R; r++) if (Math.max(...h.slice(r * C, r * C + C)) !== v.S[r]) return;
      best = total;
      return;
    }
    const top = Math.min(v.F[i % C], v.S[Math.floor(i / C)]);
    for (let k = 1; k <= top; k++) {
      h[i] = k;
      go(i + 1, total + k);
    }
  };
  go(0, 0);
  return best;
}
const lArea = (v: V) => v.W * v.Ht - v.a * v.b;
const houseArea = (v: V) => v.w * v.wall + (v.w * v.rise) / 2;

// ---------------------------------------------------------------- generating

const ROOFS: [number, number, number][] = [
  [3, 4, 5],
  [4, 3, 5],
  [6, 8, 10],
  [8, 6, 10],
  [5, 12, 13],
  [6, 2.5, 6.5],
];

function stacks(rng: Rng, R: number, C: number, top: number): number[][] {
  const h = Array.from({ length: R }, () => Array.from({ length: C }, () => (rng.chance(0.15) ? 0 : rng.int(1, top))));
  ensure(h.every((row) => row.some((x) => x > 0)) && h[0].every((_, c) => h.some((row) => row[c] > 0)), 'no empty row or column');
  return h;
}

function generateOnce({ rng, level, tier }: GenCtx): V {
  const [name] = names(rng, 1);
  const v: V = { level, tier: tier === 'H' ? 'H' : 'F', name, h: [], e: 1, F: [], S: [], W: 0, Ht: 0, a: 0, b: 0, D: 0, w: 0, wall: 0, rise: 0, slope: 0, d: 0 };
  if (level === 'foundational') {
    const R = rng.int(2, 3);
    const C = rng.int(3, 4);
    v.h = stacks(rng, R, C, v.tier === 'H' ? 4 : 3);
    ensure(cubes(v.h) >= 8 && cubes(v.h) <= 24, 'a sensible number of cubes');
    v.e = rng.pick(v.tier === 'H' ? [1, 2, 3] : [1, 2, 3, 5]);
    if (v.tier === 'H') {
      const quick = 2 * (planCells(v.h) + sum(frontOf(v.h)) + sum(sideOf(v.h)));
      ensure(faces(v.h) !== quick || rng.chance(0.3), 'usually a solid where the views alone do not give the surface area');
    } else ensure(new Set(sideOf(v.h)).size > 1, 'a side elevation with some shape');
    return v;
  }
  if ((v.tier === 'F' && level === 'stretch') || (v.tier === 'H' && level === 'core')) {
    const R = rng.int(2, 3);
    const C = rng.int(2, 3);
    const top = v.tier === 'H' ? 4 : 3;
    v.F = Array.from({ length: C }, () => rng.int(1, top));
    v.S = Array.from({ length: R }, () => rng.int(1, top));
    ensure(Math.max(...v.F) === Math.max(...v.S), 'the two views agree on the tallest stack');
    ensure(new Set(v.F).size > 1 || new Set(v.S).size > 1, 'some shape to the views');
    ensure(greatest(v) !== least(v), 'the views do not fix the solid');
    ensure(greatest(v) !== R * C * Math.max(...v.F), 'not a cuboid');
    return v;
  }
  if (v.tier === 'F') {
    v.W = rng.int(6, 14);
    v.Ht = rng.int(5, 12);
    v.a = rng.int(2, v.W - 2);
    v.b = rng.int(2, v.Ht - 2);
    v.D = rng.int(4, 15);
    return v;
  }
  const [half, rise, slope] = rng.pick(ROOFS);
  v.w = 2 * half;
  v.rise = rise;
  v.slope = slope;
  v.wall = rng.int(3, 8);
  v.d = rng.int(5, 15);
  ensure(Number.isInteger(houseArea(v) * v.d) && Number.isInteger(2 * v.slope * v.d), 'whole-number answers');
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

type Path = NonNullable<Extract<DiagramSpec, { type: 'grid' }>['paths']>[number];
const square = (x: number, y: number, label?: string): Path => ({ points: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], closed: true, ...(label ? { label, labelAt: [x + 0.5, y + 0.5] as [number, number] } : {}) });
const caption = (x: number, y: number, label: string): Path => ({ points: [[x, y]], label, labelAt: [x, y] });

/** The plan with the number of cubes in each stack, the front at the bottom. */
function planWithNumbers(v: V): DiagramSpec {
  const R = v.h.length;
  const C = v.h[0].length;
  const paths: Path[] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) if (v.h[r][c] > 0) paths.push(square(1 + c, 2 + r, String(v.h[r][c])));
  paths.push(caption(1 + C / 2, 1.1, 'Front'));
  return { type: 'grid', x: [0, C + 2], y: [0, R + 3], square: true, axes: 'none', paths };
}

/** Plan (a rectangle of squares), front elevation below it, side elevation to the right. */
function views(v: V): DiagramSpec {
  const R = v.S.length;
  const C = v.F.length;
  const top = Math.max(...v.F);
  const paths: Path[] = [];
  const fy = 2; // bottom of the elevations
  const py = fy + top + 2; // bottom of the plan
  const sx = 1 + C + 2; // left of the side elevation
  for (let c = 0; c < C; c++) for (let k = 0; k < v.F[c]; k++) paths.push(square(1 + c, fy + k));
  for (let r = 0; r < R; r++) for (let k = 0; k < v.S[r]; k++) paths.push(square(sx + r, fy + k));
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) paths.push(square(1 + c, py + r));
  paths.push(caption(1 + C / 2, py + R + 0.6, 'Plan'), caption(1 + C / 2, fy - 0.9, 'Front'), caption(sx + R / 2, fy - 0.9, 'Side'));
  return { type: 'grid', x: [0, Math.max(sx + R + 1, 8)], y: [0, py + R + 1.2], square: true, axes: 'none', paths };
}

function lFront(v: V): DiagramSpec {
  const { W, Ht, a, b } = v;
  return {
    type: 'polygon',
    points: [[0, 0], [W, 0], [W, Ht - b], [W - a, Ht - b], [W - a, Ht], [0, Ht]],
    edgeLabels: [
      { edge: 0, text: `${W} cm` },
      { edge: 1, text: `${Ht - b} cm` },
      { edge: 4, text: `${W - a} cm` },
      { edge: 5, text: `${Ht} cm` },
    ],
    notAccurate: true,
  };
}
const rect = (w: number, h: number, wl: string, hl: string, line?: number): DiagramSpec => ({
  type: 'polygon',
  points: [[0, 0], [w, 0], [w, h], [0, h]],
  edgeLabels: [
    { edge: 0, text: wl },
    { edge: 1, text: hl },
  ],
  ...(line !== undefined ? { dashed: [[[0, line], [w, line]]] as [[number, number], [number, number]][] } : {}),
  notAccurate: true,
});
function houseFront(v: V): DiagramSpec {
  return {
    type: 'polygon',
    points: [[0, 0], [v.w, 0], [v.w, v.wall], [v.w / 2, v.wall + v.rise], [0, v.wall]],
    edgeLabels: [
      { edge: 0, text: `${v.w} m` },
      { edge: 1, text: `${v.wall} m` },
    ],
    notAccurate: true,
  };
}
const fmt = (x: number) => String(x);

// ---------------------------------------------------------------- the question

function renderQ(v: V): QuestionContent {
  if (v.level === 'foundational') {
    const intro = [text(`${v.name} makes a solid by stacking cubes with edges of ${v.e} cm.`), text('The plan shows the number of cubes in each stack.'), diagram(planWithNumbers(v))];
    if (v.tier === 'F')
      return {
        stem: intro,
        parts: [
          part('a', 1, text('How many cubes are in the solid?')),
          part('b', 2, text('On squared paper, draw the front elevation of the solid.')),
          part('c', 2, text('Work out the area of the side elevation of the solid.')),
        ],
      };
    return {
      stem: intro,
      parts: [part('a', 2, text('On squared paper, draw the side elevation of the solid, as seen from the right.')), part('b', 3, text('Work out the total surface area of the solid, including the base.'))],
    };
  }
  if ((v.tier === 'F' && v.level === 'stretch') || (v.tier === 'H' && v.level === 'core')) {
    const intro = [
      text('A solid is made from identical cubes.'),
      text('The diagram shows the plan, the front elevation and the side elevation of the solid, drawn on squared paper. Each square is one face of a cube.'),
      diagram(views(v)),
      text('Every square of the plan has at least one cube on it.'),
    ];
    if (v.tier === 'F') return { stem: intro, parts: [single(3, text('Work out the greatest number of cubes the solid could have.'))] };
    return { stem: intro, parts: [part('a', 2, text('Work out the greatest number of cubes the solid could have.')), part('b', 3, text('Work out the least number of cubes the solid could have.'))] };
  }
  if (v.tier === 'F') {
    return {
      stem: [text('Here are the front elevation and the side elevation of a prism.'), text('Front elevation:'), diagram(lFront(v)), text('Side elevation:'), diagram(rect(v.D, v.Ht, `${v.D} cm`, `${v.Ht} cm`))],
      parts: [part('a', 3, text('Work out the volume of the prism.')), part('b', 1, text('Work out the area of the plan of the prism.'))],
    };
  }
  return {
    stem: [
      text(`A garden shed is a prism. Here are its front elevation and its side elevation.`),
      text('Front elevation:'),
      diagram(houseFront(v)),
      text('Side elevation:'),
      diagram(rect(v.d, v.wall + v.rise, `${v.d} m`, `${fmt(v.wall + v.rise)} m`, v.wall)),
      text(`The roof is the two sloping rectangles at the top of the shed.`),
    ],
    parts: [part('a', 3, text('Work out the volume of the shed.')), part('b', 3, text('Work out the total area of the roof.'))],
  };
}

function answersOf(v: V): string[] {
  if (v.level === 'foundational') {
    const F = frontOf(v.h);
    const S = sideOf(v.h);
    if (v.tier === 'F') return [`${cubes(v.h)}`, `Columns of ${F.join(', ')} squares, from left to right`, `${int(sum(S) * v.e * v.e)} cm²`];
    return [`Columns of ${S.join(', ')} squares, from the front (on the left) to the back`, `${int(faces(v.h) * v.e * v.e)} cm²`];
  }
  if ((v.tier === 'F' && v.level === 'stretch') || (v.tier === 'H' && v.level === 'core')) return v.tier === 'F' ? [`${greatest(v)}`] : [`${greatest(v)}`, `${least(v)}`];
  if (v.tier === 'F') return [`${int(lArea(v) * v.D)} cm³`, `${int(v.W * v.D)} cm²`];
  return [`${int(houseArea(v) * v.d)} m³`, `${int(2 * v.slope * v.d)} m²`];
}

function scheme(v: V) {
  if (v.level === 'foundational') {
    const F = frontOf(v.h);
    const S = sideOf(v.h);
    const e2 = v.e * v.e;
    if (v.tier === 'F') {
      return [
        [step('B1', `${v.h.flat().filter((x) => x > 0).join(' + ')} = ${cubes(v.h)}`, 'Add the numbers on the plan.')],
        [step('B1', `${F.length} columns`, 'From the front you see one column for each column of the plan.'), step('B1', `Heights ${F.join(', ')}, from left to right`, 'Each column is as tall as the TALLEST stack in that column of the plan.')],
        [step('M1', `The side elevation has ${S.join(' + ')} = ${sum(S)} squares`, 'From the side, each row of the plan shows as one column, as tall as the tallest stack in that row.'), step('A1', `${sum(S)} ${TIMES} ${v.e} ${TIMES} ${v.e} = ${int(sum(S) * e2)} cm²`, `Each square is a face of a cube: ${v.e} cm by ${v.e} cm.`)],
      ];
    }
    const n = faces(v.h);
    const tops = planCells(v.h);
    return [
      [step('B1', `${S.length} columns`, 'From the side, each row of the plan shows as one column.'), step('B1', `Heights ${S.join(', ')}, from the front to the back`, 'Each column is as tall as the TALLEST stack in that row.')],
      [
        step('M1', `Top and bottom: 2 ${TIMES} ${tops} = ${2 * tops} faces`, 'Each stack shows one face on top and one underneath.'),
        step('M1', `Sides: ${n - 2 * tops} faces; total ${n} faces`, 'Count the side faces of each stack that are not touching another stack: where a stack is taller than its neighbour, the extra cubes show.'),
        step('A1', `${n} ${TIMES} ${e2} = ${int(n * e2)} cm²`, `Each face has an area of ${v.e} ${TIMES} ${v.e} = ${e2} cm².`),
      ],
    ];
  }
  if ((v.tier === 'F' && v.level === 'stretch') || (v.tier === 'H' && v.level === 'core')) {
    const R = v.S.length;
    const C = v.F.length;
    const rows = v.S.map((s) => v.F.map((f) => Math.min(f, s)));
    const great = [
      step('M1', `Each stack is at most as tall as its column in the front elevation and its row in the side elevation`, 'A stack cannot stick up above either view.'),
      step('M1', `Rows (front to back): ${rows.map((r) => r.join(' + ')).join('; ')}`, 'Make every stack the smaller of the two heights.'),
      step('A1', `${greatest(v)}`, 'Add up all the stacks.'),
    ];
    if (v.tier === 'F') return [great];
    const extra = least(v) - R * C;
    return [
      [great[1], great[2]],
      [
        step('M1', `${R * C} squares on the plan, so at least ${R * C} cubes`, 'Every square of the plan has at least one cube.'),
        step('M1', `Each column of the front elevation and each row of the side elevation needs one stack of its full height; one tall stack can do both when the heights match`, 'Put the tall stacks where a column and a row of the same height cross, so one stack shows in both views.'),
        step('A1', `${R * C} + ${extra} = ${least(v)}`, 'Count the extra cubes the tall stacks need above the first layer.'),
      ],
    ];
  }
  if (v.tier === 'F') {
    return [
      [
        step('M1', `Area of the front: ${v.W} ${TIMES} ${v.Ht} ${MINUS} ${v.a} ${TIMES} ${v.b} = ${lArea(v)} cm²`, `The gap in the corner is ${v.W} ${MINUS} ${v.W - v.a} = ${v.a} cm wide and ${v.Ht} ${MINUS} ${v.Ht - v.b} = ${v.b} cm tall. Or split the L-shape into two rectangles.`),
        step('M1', `${lArea(v)} ${TIMES} ${v.D}`, 'The front elevation is the cross-section; the side elevation shows the length of the prism.'),
        step('A1', `${int(lArea(v) * v.D)} cm³`, 'Volume of a prism = area of cross-section × length.'),
      ],
      [step('B1', `${v.W} ${TIMES} ${v.D} = ${int(v.W * v.D)} cm²`, 'From above, the prism looks like a rectangle: as wide as the front and as long as the side.')],
    ];
  }
  return [
    [
      step('M1', `Front: ${v.w} ${TIMES} ${v.wall} + $\\frac{1}{2}$ ${TIMES} ${v.w} ${TIMES} ${fmt(v.rise)} = ${fmt(houseArea(v))} m²`, `A rectangle with a triangle on top: the triangle is ${fmt(v.wall + v.rise)} ${MINUS} ${v.wall} = ${fmt(v.rise)} m tall.`),
      step('M1', `${fmt(houseArea(v))} ${TIMES} ${v.d}`, 'Volume of a prism = area of cross-section × length.'),
      step('A1', `${int(houseArea(v) * v.d)} m³`, 'The side elevation gives the length.'),
    ],
    [
      step('M1', `Slope of the roof = $\\sqrt{${v.w / 2}^2 + ${fmt(v.rise)}^2}$`, `Half the width (${v.w / 2} m) and the height of the triangle make a right-angled triangle.`),
      step('M1', `= ${fmt(v.slope)} m; one side of the roof is ${fmt(v.slope)} ${TIMES} ${v.d} = ${fmt(v.slope * v.d)} m²`, 'Each side of the roof is a rectangle: the slope by the length.'),
      step('A1', `2 ${TIMES} ${fmt(v.slope * v.d)} = ${int(2 * v.slope * v.d)} m²`, 'The roof has two sides.'),
    ],
  ];
}

function mistakesOf(v: V) {
  if (v.level === 'foundational') {
    if (v.tier === 'F') {
      const S = sideOf(v.h);
      return [
        { value: planCells(v.h), say: 'That is the number of squares on the plan. Add up the numbers: each one is the number of cubes in that stack.' },
        { part: 2, value: `${sum(S)} cm²`, say: `Each square of the elevation is a face of a cube with edges of ${v.e} cm, so its area is ${v.e} × ${v.e} cm².` },
        { part: 2, value: `${sum(S) * v.e} cm²`, say: `The area of each square is ${v.e} × ${v.e} cm², not ${v.e} cm².` },
        { part: 2, value: `${cubes(v.h) * v.e * v.e} cm²`, say: 'Not every cube shows in the side elevation: from the side you only see the tallest stack in each row.' },
      ];
    }
    const e2 = v.e * v.e;
    return [
      { part: 1, value: `${int(6 * cubes(v.h) * e2)} cm²`, say: 'Faces where two cubes touch are hidden inside the solid: count only the faces on the outside.' },
      { part: 1, value: `${int(2 * (planCells(v.h) + sum(frontOf(v.h)) + sum(sideOf(v.h))) * e2)} cm²`, say: 'Doubling the plan and the two elevations misses faces you cannot see from those directions, where a short stack sits between taller ones. Count the side faces of each stack.' },
    ];
  }
  if ((v.tier === 'F' && v.level === 'stretch') || (v.tier === 'H' && v.level === 'core')) {
    const R = v.S.length;
    const C = v.F.length;
    const out: { part?: number; value: number; say: string }[] = [{ value: R * C * Math.max(...v.F), say: 'Not every stack can be as tall as the tallest: each stack can be no taller than its column in the front elevation AND its row in the side elevation.' }];
    if (v.tier === 'H') {
      const heights = [...new Set([...v.F, ...v.S])];
      const noBase = sum(heights.map((x) => x * Math.max(v.F.filter((f) => f === x).length, v.S.filter((s) => s === x).length)));
      out.push({ part: 1, value: noBase, say: 'Every square of the plan must have at least one cube on it: start with one cube on every square, then add the tall stacks the views need.' } as (typeof out)[number]);
    }
    return out;
  }
  if (v.tier === 'F')
    return [
      { value: `${int(v.W * v.Ht * v.D)} cm³`, say: 'That is the volume of the whole cuboid. The front has a corner missing: take its area away first.' },
      { value: `${lArea(v)} cm³`, say: 'That is the area of the front elevation. Multiply by the length of the prism, from the side elevation.' },
    ];
  return [
    { value: `${fmt(v.w * (v.wall + v.rise) * v.d)} m³`, say: 'The front is not a rectangle: the top part is a triangle, which is HALF of base × height.' },
    { part: 1, value: `${fmt(v.slope * v.d)} m²`, say: 'The roof has two sloping sides.' },
    { part: 1, value: `${int(v.w * v.d)} m²`, say: 'The roof slopes, so it is wider than half the shed. Find the length of the slope with Pythagoras.' },
  ];
}

export default defineTemplate<V>({
  id: 'geom-plans-elevations',
  title: 'Plans and elevations',
  strand: 'Geometry & Measures',
  subtopic: 'Plans & elevations',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { core: 'backwards', stretch: 'backwards' },
  calculator: 'non-calc',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    if (v.level === 'foundational' && !v.h.length) return ['no solid'];
    return [];
  },

  render: renderQ,
  answer: (v) => answersOf(v).map((text) => ({ text })),
  markScheme: scheme,
  mistakes: mistakesOf,

  check(v, answers) {
    const p: string[] = [];
    const num = (s: string) => Number(s.replace(/[\s ]/g, '').match(/-?[\d.]+/)![0]);
    if (v.level === 'foundational') {
      // Build the solid cube by cube and count again.
      const list: [number, number, number][] = [];
      v.h.forEach((row, r) => row.forEach((n, c) => {
        for (let k = 0; k < n; k++) list.push([r, c, k]);
      }));
      const has = new Set(list.map((q) => q.join(',')));
      const e2 = v.e * v.e;
      if (v.tier === 'F') {
        if (num(answers[0].text) !== list.length) p.push('cubes');
        // Side elevation: the (row, level) pairs that some cube occupies.
        const side = new Set(list.map(([r, , k]) => `${r},${k}`));
        if (num(answers[2].text) !== side.size * e2) p.push('side area');
        return p;
      }
      // Faces: each face of each cube that has no cube next to it.
      let n = 0;
      for (const [r, c, k] of list)
        for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) if (!has.has(`${r + d[0]},${c + d[1]},${k + d[2]}`)) n++;
      if (num(answers[1].text) !== n * e2) p.push('surface area');
      return p;
    }
    if ((v.tier === 'F' && v.level === 'stretch') || (v.tier === 'H' && v.level === 'core')) {
      const R = v.S.length;
      const C = v.F.length;
      // Greatest: a stack can only be as tall as both views allow, cube by cube.
      let g = 0;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (let k = 1; k <= 4; k++) if (k <= v.F[c] && k <= v.S[r]) g++;
      if (num(answers[0].text) !== g) p.push('greatest');
      if (v.tier === 'H') {
        // Least: one cube on every square, then for each height the larger of the number of columns and rows that need it.
        const heights = [...new Set([...v.F, ...v.S])].filter((x) => x > 1);
        const l = R * C + sum(heights.map((x) => (x - 1) * Math.max(v.F.filter((f) => f === x).length, v.S.filter((s) => s === x).length)));
        if (num(answers[1].text) !== l) p.push('least');
      }
      return p;
    }
    if (v.tier === 'F') {
      // Split the L-shape into a bottom rectangle and the top part.
      const vol = (v.W * (v.Ht - v.b) + (v.W - v.a) * v.b) * v.D;
      if (num(answers[0].text) !== vol) p.push('volume');
      if (num(answers[1].text) !== v.W * v.D) p.push('plan');
      return p;
    }
    // Pentagon area by the shoelace formula; roof from the coordinates of the eaves and the ridge.
    const pts = [[0, 0], [v.w, 0], [v.w, v.wall], [v.w / 2, v.wall + v.rise], [0, v.wall]];
    const area = Math.abs(pts.reduce((s, a, i) => s + a[0] * pts[(i + 1) % 5][1] - pts[(i + 1) % 5][0] * a[1], 0)) / 2;
    if (num(answers[0].text) !== area * v.d) p.push('volume');
    if (Math.abs(num(answers[1].text) - 2 * Math.hypot(v.w / 2, v.rise) * v.d) > 1e-9) p.push('roof');
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${JSON.stringify(v.h)}|${v.e}|${v.F}|${v.S}|${v.W},${v.Ht},${v.a},${v.b},${v.D}|${v.w},${v.wall},${v.rise},${v.d}`,
});
