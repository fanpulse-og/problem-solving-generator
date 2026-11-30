import { defineTemplate, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { ensure, reject, Reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 2F Q15 / 2H Q3 (a pentagon with angles in terms of x:
 * work out x). Foundational: a quadrilateral with one unknown angle. Stretch:
 * a hexagon, asking for the largest angle.
 *
 * KS3 and Higher ask different questions (Foundation is the original):
 * - KS3: a quadrilateral with two equal angles x; a pentagon with one unknown,
 *   after showing the angle sum is 540°; a quadrilateral with every angle in
 *   x, asking for the smallest angle.
 * - H: "show that" the pentagon equation, then the largest angle; a
 *   quadrilateral with an x² angle (a quadratic, rejecting the negative root);
 *   a pentagon with angles in x and y and angle A = angle C (simultaneous
 *   equations).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  sides: number;
  x: number;
  // each angle is k·x + c (k = 0 for a plain number)
  angles: [number, number][];
  points: [number, number][];
  sq?: number; // H core: index of the x² angle
  y?: number; // H stretch
  ky?: number[]; // H stretch: y coefficient of each angle
}

const angleSum = (n: number) => (n - 2) * 180;
const value = (v: V, [k, c]: [number, number]) => k * v.x + c;
/** Every angle of the polygon, including the KS3/H forms (x², terms in y). */
const values = (v: V) => v.angles.map(([k, c], i) => (v.sq === i ? v.x * v.x : k * v.x + c) + (v.ky?.[i] ?? 0) * (v.y ?? 0));

function label([k, c]: [number, number], x?: number): string {
  if (k === 0) return `${c}°`;
  if (x !== undefined) return `${k * x + c}°`;
  const kx = `${k === 1 ? '' : k}x`;
  return c === 0 ? `${kx}°` : `(${kx} ${c > 0 ? '+' : '-'} ${Math.abs(c)})°`;
}

/** A convex polygon with roughly even angles, jittered so it looks hand-drawn. */
function shape(rng: Rng, n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n + Math.PI / 2 + (rng.next() - 0.5) * 0.35;
    const r = 1 + (rng.next() - 0.5) * 0.25;
    return [r * Math.cos(t), r * Math.sin(t)] as [number, number];
  });
}

/** The original (Foundation) question. */
function foundation(rng: Rng, level: V['level']): V {
  const sides = level === 'foundational' ? 4 : level === 'core' ? 5 : 6;
  const S = angleSum(sides);
  const x = level === 'foundational' ? rng.int(55, 140) : rng.int(12, 45);
  const nAlg = level === 'foundational' ? 1 : level === 'core' ? 3 : 4;
  const angles: [number, number][] = [];
  if (level === 'foundational') angles.push([1, 0]);
  else
    for (let i = 0; i < nAlg; i++) {
      const k = rng.int(1, 4);
      const c = rng.pick([0, 10, 15, 20, 25, 30, -10, -15, -20]);
      angles.push([k, c]);
    }
  // Fill the rest with whole-number angles so the total is right.
  const used = angles.reduce((s, a) => s + a[0] * x + a[1], 0);
  let rest = S - used;
  const nNum = sides - angles.length;
  for (let i = 0; i < nNum - 1; i++) {
    const a = rng.int(70, 170);
    angles.push([0, a]);
    rest -= a;
  }
  angles.push([0, rest]);
  const vals = angles.map(([k, c]) => k * x + c);
  ensure(vals.every((a) => a >= 45 && a < 180), 'convex, sensible angles');
  ensure(new Set(vals).size === vals.length, 'all angles different');
  const order = rng.shuffle(angles);
  return { level, sides, x, angles: order, points: shape(rng, sides) };
}

/** Run a generator again (same random stream) when it rejects, so one stream nearly always gives a question. */
function retry(make: () => V, n = 40): V {
  for (let i = 0; ; i++) {
    try {
      return make();
    } catch (e) {
      if (!(e instanceof Reject) || i >= n) throw e;
    }
  }
}

export default defineTemplate<V>({
  id: 'geom-polygon-algebra',
  title: 'Angles in polygons with algebra',
  strand: 'Geometry & Measures',
  subtopic: 'Angles & polygons',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'form-solve',
  calculator: 'either',

  generate({ rng, level, tier }) {
    if (newTier(tier)) return retry(() => (tier === 'KS3' ? ks3(rng, level) : higher(rng, level)));
    // Foundation stretch rarely fits at the first try: keep trying with the same stream (first tries are unchanged).
    return level === 'stretch' ? retry(() => foundation(rng, level)) : foundation(rng, level);
  },

  validate(v) {
    const p: string[] = [];
    const total = values(v).reduce((s, a) => s + a, 0);
    if (total !== angleSum(v.sides)) p.push('angles must add up to the angle sum');
    if (values(v).some((a) => a >= 180 || a <= 0)) p.push('convex polygon');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return renderNew(v);
    const name = v.sides === 4 ? 'quadrilateral' : v.sides === 5 ? 'pentagon' : 'hexagon';
    const d = diagram({ type: 'polygon', points: v.points, angleLabels: v.angles.map((a) => label(a)), notAccurate: true });
    if (v.level === 'foundational') {
      return {
        stem: [text(`The diagram shows a ${name}.`), d],
        parts: [part('a', 2, text('Work out the value of $x$')), part('b', 1, text('Give a reason for your answer.'))],
      };
    }
    if (v.level === 'core') return { stem: [text(`The diagram shows a ${name}.`), d], parts: [single(3, text('Work out the value of $x$'))] };
    return { stem: [text(`The diagram shows a ${name}.`), d], parts: [single(4, text(`Work out the size of the largest angle of the ${name}.`))] };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerNew(v).map((t) => ({ text: t }));
    if (v.level === 'foundational') return [{ text: `$x$ = ${v.x}` }, { text: 'Angles in a quadrilateral add up to 360°' }];
    if (v.level === 'core') return [{ text: `$x$ = ${v.x}` }];
    return [{ text: `${Math.max(...v.angles.map((a) => value(v, a)))}°` }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return schemeNew(v);
    const S = angleSum(v.sides);
    const sumStep = (code: 'M1' | 'P1') => step(code, `(${v.sides} ${MINUS} 2) ${TIMES} 180 = ${S}°`, `Split the ${v.sides}-sided shape into ${v.sides - 2} triangles from one corner.`);
    const ks = v.angles.reduce((s, [k]) => s + k, 0);
    const cs = v.angles.reduce((s, [, c]) => s + c, 0);
    const eq = `$${ks === 1 ? '' : ks}x + ${cs} = ${S}$`;
    const solve = `$${ks === 1 ? '' : ks}x = ${S - cs}$, so $x = ${v.x}$`;
    if (v.level === 'foundational') {
      const known = v.angles.filter(([k]) => k === 0).map(([, c]) => c);
      return [
        [step('M1', `360 ${MINUS} (${known.join(' + ')})`, 'All four angles add up to 360°.'), step('A1', `$x$ = ${v.x}`, 'Check: the four angles now total 360°.')],
        [step('C1', 'Angles in a quadrilateral add up to 360°', 'Write the angle fact in words.')],
      ];
    }
    if (v.level === 'core') {
      return [[sumStep('M1'), step('M1', `${eq}  (collect the $x$ terms and the numbers)`, 'Add all five angles and set them equal to the angle sum.'), step('A1', solve, `Check: substitute $x$ = ${v.x} and the angles total ${S}°.`)]];
    }
    const largest = v.angles.reduce((a, b) => (value(v, b) > value(v, a) ? b : a));
    return [
      [
        sumStep('P1'),
        step('P1', eq, 'Add all the angles and set them equal to the angle sum.'),
        step('P1', solve, 'Solve the equation.'),
        step('A1', `Largest: ${largest[0] === 0 ? '' : `${largest[0]} ${TIMES} ${v.x} ${largest[1] >= 0 ? '+' : MINUS} ${Math.abs(largest[1])} = `}${value(v, largest)}°`, 'Substitute to find every angle, then pick the largest.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkNew(v, answers.map((a) => a.text));
    const p: string[] = [];
    // Try every whole x and keep those giving the right angle sum.
    const sols: number[] = [];
    for (let x = -200; x <= 400; x++) if (v.angles.reduce((s, [k, c]) => s + k * x + c, 0) === angleSum(v.sides)) sols.push(x);
    if (sols.length !== 1 || sols[0] !== v.x) p.push('x not unique');
    const want = v.level === 'stretch' ? `${Math.max(...v.angles.map(([k, c]) => k * sols[0] + c))}°` : `$x$ = ${sols[0]}`;
    if (answers[0].text !== want) p.push('answer');
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.level}|${v.sq}|${v.y}|${v.ky}|` : ''}${v.sides}|${v.x}|${JSON.stringify(v.angles)}`,
});

// ---------------------------------------------------------------- KS3 and Higher versions

/** KS3 and H have their own questions; Foundation keeps the original ones. */
const newTier = (t: Tier): boolean => t === 'KS3' || t === 'H';
const NAME: Record<number, string> = { 4: 'quadrilateral', 5: 'pentagon', 6: 'hexagon' };
const okAngles = (vals: number[], distinct = true) => vals.every((a) => a >= 45 && a < 180) && (!distinct || new Set(vals).size === vals.length);
const CONSTS = [0, 10, 15, 20, 25, 30, -10, -15, -20];

function ks3(rng: Rng, level: V['level']): V {
  if (level === 'foundational') {
    // Two equal angles x and two given angles.
    const x = rng.int(50, 140);
    const c1 = rng.int(60, 170);
    const c2 = 360 - 2 * x - c1;
    ensure(okAngles([x, c1, c2]), 'convex, sensible angles');
    const angles: [number, number][] = rng.shuffle([[1, 0], [1, 0], [0, c1], [0, c2]] as [number, number][]);
    return { level, tier: 'KS3', sides: 4, x, angles, points: shape(rng, 4) };
  }
  if (level === 'core') {
    const x = rng.int(60, 170);
    const known = [rng.int(70, 170), rng.int(70, 170), rng.int(70, 170)];
    const last = 540 - x - known.reduce((a, b) => a + b, 0);
    ensure(okAngles([x, ...known, last]), 'convex, sensible, different angles');
    const angles: [number, number][] = rng.shuffle([[1, 0], ...[...known, last].map((c) => [0, c] as [number, number])]);
    return { level, tier: 'KS3', sides: 5, x, angles, points: shape(rng, 5) };
  }
  for (let tries = 0; tries < 100; tries++) {
    const angles: [number, number][] = Array.from({ length: 4 }, () => [rng.int(1, 3), rng.pick(CONSTS)]);
    const K = angles.reduce((s, [k]) => s + k, 0);
    const C = angles.reduce((s, [, c]) => s + c, 0);
    if ((360 - C) % K !== 0) continue;
    const x = (360 - C) / K;
    if (!okAngles(angles.map(([k, c]) => k * x + c))) continue;
    return { level, tier: 'KS3', sides: 4, x, angles, points: shape(rng, 4) };
  }
  return reject('no tidy quadrilateral');
}

function higher(rng: Rng, level: V['level']): V {
  if (level === 'foundational') {
    // A pentagon with three angles in x (as Foundation core), asking for a "show that" and the largest angle.
    for (let tries = 0; tries < 100; tries++) {
      const x = rng.int(12, 45);
      const angles: [number, number][] = Array.from({ length: 3 }, () => [rng.int(1, 4), rng.pick(CONSTS)]);
      const used = angles.reduce((s, [k, c]) => s + k * x + c, 0);
      const a = rng.int(70, 170);
      angles.push([0, a], [0, 540 - used - a]);
      if (!okAngles(angles.map(([k, c]) => k * x + c))) continue;
      return { level, tier: 'H', sides: 5, x, angles: rng.shuffle(angles), points: shape(rng, 5) };
    }
    return reject('no tidy pentagon');
  }
  if (level === 'core') {
    // x² + kx + c = 0 with roots r and −s: k = s − r, c = −rs.
    for (let tries = 0; tries < 100; tries++) {
      const r = rng.int(6, 12);
      const sRoot = rng.int(r + 1, r + 20);
      const k = sRoot - r;
      const rest = 360 - r * sRoot; // the two given angles
      const c1 = rng.int(45, 179);
      const c2 = rest - c1;
      if (!okAngles([r * r, k * r, c1, c2])) continue;
      const order = rng.shuffle([0, 1, 2, 3]);
      const all: [number, number][] = [[1, 0], [k, 0], [0, c1], [0, c2]];
      const angles = order.map((i) => all[i]);
      return { level, tier: 'H', sides: 4, x: r, angles, sq: order.indexOf(0), points: shape(rng, 4) };
    }
    return reject('no quadratic');
  }
  // Pentagon ABCDE: A = (p1x + q1y), B = q2y, C = (p3x + c3), D = p4x, E = number; A = C.
  for (let tries = 0; tries < 400; tries++) {
    const x = rng.int(10, 40);
    const y = rng.int(10, 40);
    if (x === y) continue;
    const [p1, q1, q2, p3, p4] = [rng.int(1, 3), rng.int(1, 3), rng.int(2, 5), rng.int(2, 5), rng.int(2, 4)];
    const A = p1 * x + q1 * y;
    const c3 = A - p3 * x;
    if (c3 === 0 || Math.abs(c3) > 60 || c3 % 5 !== 0) continue;
    const E = 540 - 2 * A - q2 * y - p4 * x;
    const vals = [A, q2 * y, A, p4 * x, E];
    if (!okAngles(vals, false) || new Set(vals).size !== 4 || Math.max(...vals) === E) continue;
    // Unique solution: the angle-sum equation and A = C are independent.
    const det = (p1 + p3 + p4) * q1 - (q1 + q2) * (p1 - p3);
    if (det === 0) continue;
    return { level, tier: 'H', sides: 5, x, y, angles: [[p1, 0], [0, 0], [p3, c3], [p4, 0], [0, E]], ky: [q1, q2, 0, 0, 0], points: shape(rng, 5) };
  }
  return reject('no simultaneous pentagon');
}

/** Label such as "(2x + y)°", "3y°", "(4x − 20)°", "x²°" or "95°". */
function labelNew(v: V, i: number): string {
  const [k, c] = v.angles[i];
  const ky = v.ky?.[i] ?? 0;
  const terms = [v.sq === i ? 'x²' : k ? `${k === 1 ? '' : k}x` : '', ky ? `${ky === 1 ? '' : ky}y` : ''].filter(Boolean);
  if (!terms.length) return `${c}°`;
  const body = terms.join(' + ') + (c ? ` ${c > 0 ? '+' : '-'} ${Math.abs(c)}` : '');
  return terms.length === 1 && !c ? `${body}°` : `(${body})°`;
}

function renderNew(v: V): QuestionContent {
  const name = NAME[v.sides];
  const d = diagram({
    type: 'polygon',
    points: v.points,
    angleLabels: v.angles.map((_, i) => labelNew(v, i)),
    vertexLabels: v.ky ? ['A', 'B', 'C', 'D', 'E'] : undefined,
    notAccurate: true,
  });
  const intro = text(`The diagram shows a ${name}.`);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return { stem: [intro, d], parts: [part('a', 1, text('Write down the sum of the angles in a quadrilateral.')), part('b', 2, text('Work out the value of $x$'))] };
    if (v.level === 'core') return { stem: [intro, d], parts: [part('a', 2, text('Show that the angles in a pentagon add up to 540°')), part('b', 2, text('Work out the value of $x$'))] };
    return { stem: [intro, d], parts: [single(4, text('Work out the size of the smallest angle of the quadrilateral.'))] };
  }
  if (v.level === 'foundational') {
    return { stem: [intro, d], parts: [part('a', 2, text(`Show that $${eqTex(v)}$`)), part('b', 2, text('Work out the size of the largest angle of the pentagon.'))] };
  }
  if (v.level === 'core') return { stem: [intro, d], parts: [single(4, text('Work out the value of $x$'), text('You must show all your working.'))] };
  return { stem: [text('ABCDE is a pentagon.'), d, text('Angle A is equal to angle C.')], parts: [single(6, text('Work out the size of the largest angle of the pentagon.'), text('You must show all your working.'))] };
}

/** The angle-sum equation with like terms collected, e.g. "9x + 190 = 540". */
function eqTex(v: V): string {
  const ks = v.angles.reduce((s, [k]) => s + k, 0);
  const cs = v.angles.reduce((s, [, c]) => s + c, 0);
  return `${ks === 1 ? '' : ks}x ${cs >= 0 ? '+' : '-'} ${Math.abs(cs)} = ${angleSum(v.sides)}`;
}

function answerNew(v: V): string[] {
  const vals = values(v);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return ['360°', `$x$ = ${v.x}`];
    if (v.level === 'core') return ['3 triangles: 3 × 180° = 540°', `$x$ = ${v.x}`];
    return [`${Math.min(...vals)}°`];
  }
  if (v.level === 'foundational') return [`(5 − 2) × 180 = 540, and the angles add up to $${eqTex(v)}$`, `${Math.max(...vals)}°`];
  if (v.level === 'core') return [`$x$ = ${v.x}`];
  return [`${Math.max(...vals)}° ($x$ = ${v.x}, $y$ = ${v.y})`];
}

function schemeNew(v: V): MarkStep[][] {
  const vals = values(v);
  const known = v.angles.filter(([k], i) => k === 0 && !(v.ky?.[i])).map(([, c]) => c);
  const sub = (i: number) => {
    const [k, c] = v.angles[i];
    return `${k === 1 ? '' : `${k} ${TIMES} `}${v.x} ${c >= 0 ? '+' : MINUS} ${Math.abs(c)} = ${vals[i]}°`.replace(/ \+ 0 = /, ' = ');
  };
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return [
        [step('B1', '360°', 'Split a quadrilateral into 2 triangles: 2 × 180° = 360°.')],
        [step('M1', `$2x = 360 - ${known[0]} - ${known[1]} = ${2 * v.x}$`, 'The two angles marked x are equal, so together they are 2x.'), step('A1', `$x$ = ${2 * v.x} ÷ 2 = ${v.x}`, 'Halve to find one of them.')],
      ];
    }
    if (v.level === 'core') {
      return [
        [step('M1', 'A pentagon splits into 3 triangles from one corner', 'Draw the diagonals from one vertex.'), step('A1', `3 ${TIMES} 180° = 540°`, 'The angles of the 3 triangles make up the angles of the pentagon.')],
        [step('M1', `540 ${MINUS} (${known.join(' + ')})`, 'Take the four known angles away from 540°.'), step('A1', `$x$ = ${v.x}`, 'Check: all five angles now add up to 540°.')],
      ];
    }
    const iMin = vals.indexOf(Math.min(...vals));
    return [
      [
        step('M1', `$${eqTex(v)}$`, 'Add the four angles (collect the x terms and the numbers) and set the total equal to 360°.'),
        step('M1', `$${v.angles.reduce((s, [k]) => s + k, 0)}x = ${360 - v.angles.reduce((s, [, c]) => s + c, 0)}$`, 'Take the number term away from both sides.'),
        step('A1', `$x = ${v.x}$`, 'Divide to find x.'),
        step('A1', `Smallest angle: ${sub(iMin)}`, 'Work out all four angles, then pick the smallest.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const iMax = vals.indexOf(Math.max(...vals));
    return [
      [step('M1', `(5 ${MINUS} 2) ${TIMES} 180 = 540°`, 'A pentagon splits into 3 triangles.'), step('A1', `Adding the five angles and collecting like terms gives $${eqTex(v)}$`, 'Show the x terms and the numbers being collected.')],
      [step('M1', `$x = ${v.x}$`, 'Solve the equation from part (a).'), step('A1', `Largest: ${v.angles[iMax][0] ? sub(iMax) : `${vals[iMax]}°`}`, 'Find every angle, including the ones given as numbers, and pick the largest.')],
    ];
  }
  if (v.level === 'core') {
    const k = v.angles.find((_, i) => i !== v.sq && v.angles[i][0] > 0)![0];
    const c = known.reduce((a, b) => a + b, 0);
    const s2 = c - 360;
    const other = k + v.x;
    return [
      [
        step('M1', `$x^2 + ${k === 1 ? '' : k}x + ${known.join(' + ')} = 360$`, 'The angles of a quadrilateral add up to 360°.'),
        step('M1', `$x^2 + ${k === 1 ? '' : k}x ${s2 >= 0 ? '+' : '-'} ${Math.abs(s2)} = 0$`, 'Rearrange so the quadratic equals 0.'),
        step('M1', `$(x - ${v.x})(x + ${other}) = 0$`, `Find two numbers that multiply to ${s2 < 0 ? '−' : ''}${Math.abs(s2)} and add to ${k}.`),
        step('A1', `$x = ${v.x}$`, `x = −${other} is not possible: the angle ${k === 1 ? '' : k}x would be negative.`),
      ],
    ];
  }
  const [p1] = v.angles[0];
  const q1 = v.ky![0];
  const q2 = v.ky![1];
  const [p3, c3] = v.angles[2];
  const [p4] = v.angles[3];
  const E = v.angles[4][1];
  const sx = p1 + p3 + p4;
  const syy = q1 + q2;
  const rhs = 540 - c3 - E;
  const dx = p1 - p3;
  const iMax = vals.indexOf(Math.max(...vals));
  const t = (c: number, l: string) => (c === 1 ? l : c === -1 ? `-${l}` : `${c}${l}`);
  const qy = t(q1, 'y');
  const lhs2 = dx > 0 ? `${t(dx, 'x')} + ${qy}` : dx < 0 ? `${qy} - ${t(-dx, 'x')}` : qy;
  const all = v.angles.map((_, i) => labelNew(v, i).replace('°', '')).join(' + ');
  return [
    [
      step('M1', `$${all} = 540$, so $${t(sx, 'x')} + ${t(syy, 'y')} = ${rhs}$`, 'Add all five angles and set the total equal to 540°, the angle sum of a pentagon.'),
      step('M1', `$${t(p1, 'x')} + ${t(q1, 'y')} = ${t(p3, 'x')} ${c3 > 0 ? '+' : '-'} ${Math.abs(c3)}$, so $${lhs2} = ${c3}$`, 'Angle A = angle C gives a second equation.'),
      step('M1', 'Solve the two equations simultaneously', 'Multiply one equation so a letter has the same coefficient in both, then add or subtract.'),
      step('A1', `$x = ${v.x}$`, 'Substitute back to find the other letter.'),
      step('A1', `$y = ${v.y}$`, 'Check both values in both equations.'),
      step('A1', `Angles: ${vals.map((a) => `${a}°`).join(', ')}; largest ${vals[iMax]}°`, 'Work out every angle, then pick the largest.'),
    ],
  ];
}

function checkNew(v: V, ans: string[]): string[] {
  const p: string[] = [];
  const first = (t: string) => Number((t.match(/\d+/) ?? ['NaN'])[0]);
  const S = angleSum(v.sides);
  // Brute force the unknowns from the angle facts alone.
  const angleAt = (i: number, x: number, y: number) => (v.sq === i ? x * x : v.angles[i][0] * x + v.angles[i][1]) + (v.ky?.[i] ?? 0) * y;
  const sols: [number, number][] = [];
  const kyTotal = (v.ky ?? []).reduce((a, b) => a + b, 0);
  for (let x = -100; x <= 400; x++) {
    // With a y term, the angle sum fixes y for each x.
    const rest = S - v.angles.reduce((t, _, i) => t + angleAt(i, x, 0), 0);
    const y = kyTotal ? rest / kyTotal : 0;
    if (!Number.isInteger(y) || (!kyTotal && rest !== 0)) continue;
    const angs = v.angles.map((_, i) => angleAt(i, x, y));
    if (v.ky && angs[0] !== angs[2]) continue;
    if (v.sq !== undefined && angs.some((a) => a <= 0)) continue;
    sols.push([x, y]);
  }
  if (sols.length !== 1 || sols[0][0] !== v.x) return ['unknowns not unique'];
  const angs = v.angles.map((_, i) => angleAt(i, sols[0][0], sols[0][1]));
  if (v.tier === 'KS3') {
    if (v.level === 'stretch' && first(ans[0]) !== Math.min(...angs)) p.push('smallest');
    if (v.level !== 'stretch' && ans[1] !== `$x$ = ${sols[0][0]}`) p.push('x');
    return p;
  }
  if (v.level === 'core' && ans[0] !== `$x$ = ${sols[0][0]}`) p.push('x');
  if (v.level === 'foundational' && first(ans[1]) !== Math.max(...angs)) p.push('largest');
  if (v.level === 'stretch' && (first(ans[0]) !== Math.max(...angs) || !ans[0].includes(`$y$ = ${sols[0][1]}`))) p.push('largest');
  return p;
}
