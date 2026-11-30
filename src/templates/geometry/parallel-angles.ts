import { defineTemplate, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, lines, part, single, step, text, MINUS } from '../../engine/blocks';
import { ensure, reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 2F Q12 and Set 22 1F Q18 (angles with parallel lines,
 * "give a reason for each stage of your working"). APRB and CQD are parallel
 * with triangle PQR between them. With a = angle APQ and b = angle RQD:
 *   angle QPR = 180 − a (angles on a straight line)
 *   angle PRQ = b       (alternate angles)
 *   angle PQR = a − b   (angles in a triangle)
 * Stretch gives the angles as expressions in x.
 *
 * KS3 and Higher ask different questions (Foundation is the original):
 * - KS3: angle PRQ from the triangle, then RQD (alternate); RQD from APQ and
 *   PQR (working the chain backwards); angles kx and mx in the triangle, to
 *   find angle APQ.
 * - H: prove that angle PQR = a − b; PR = QR (isosceles) to find APQ from
 *   RQD; angles in x and y, solved as simultaneous equations.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  a: number;
  b: number;
  // stretch: a = 3x + c1, b = x + c2, PQR = x + c3
  x: number;
  c1: number;
  c2: number;
  c3: number;
  // KS3 stretch: QPR = kx, PQR = mx. H stretch: APQ, QPR, RQD = p·x + q·y
  k?: number;
  m?: number;
  y?: number;
  co?: [number, number][];
}

const REASONS = {
  line: 'angles on a straight line add up to 180°',
  alt: 'alternate angles are equal',
  tri: 'angles in a triangle add up to 180°',
};

const expr = (k: number, c: number) => `(${k === 1 ? '' : k}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)})°`;

export default defineTemplate<V>({
  id: 'geom-parallel-angles',
  title: 'Angles in parallel lines with reasons',
  strand: 'Geometry & Measures',
  subtopic: 'Angles & polygons',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'either',

  generate({ rng, level, tier }) {
    if (newTier(tier)) return tier === 'KS3' ? ks3(rng, level) : higher(rng, level);
    if (level === 'stretch') {
      const x = rng.int(15, 35);
      const c1 = rng.int(-20, 40);
      const c2 = rng.int(-10, 30);
      const a = 3 * x + c1;
      const b = x + c2;
      const c3 = a - b - x;
      ensure(a >= 100 && a <= 150 && b >= 25 && a - b >= 25, 'a drawable triangle');
      ensure(c1 !== 0 && c2 !== 0 && c3 !== 0, 'every expression has a constant');
      return { level, a, b, x, c1, c2, c3 };
    }
    const a = rng.int(100, 150);
    const b = rng.int(25, a - 25);
    return { level, a, b, x: 0, c1: 0, c2: 0, c3: 0 };
  },

  validate(v) {
    const p: string[] = [];
    if (!(v.a > 90 && v.a < 180)) p.push('angle APQ must be obtuse');
    if (!(v.b > 0 && v.b < v.a)) p.push('triangle must exist');
    if (v.level === 'stretch' && !v.tier?.match(/KS3|H/) && v.x + v.c3 !== v.a - v.b) p.push('expressions inconsistent');
    if (v.tier === 'H' && v.level === 'core' && v.a - v.b !== 180 - v.a) p.push('PR = QR needs angle PQR = angle QPR');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return renderNew(v);
    const intro = lines('APRB and CQD are parallel straight lines.', 'PQR is a triangle.');
    if (v.level === 'stretch') {
      return {
        stem: [...intro, diagram({ type: 'parallelTriangle', a: v.a, b: v.b, labels: { APQ: expr(3, v.c1), RQD: expr(1, v.c2), PQR: expr(1, v.c3) }, notAccurate: true })],
        parts: [single(5, text('Work out the size of angle PQR.'), text('You must show all your working.'))],
      };
    }
    if (v.level === 'foundational') {
      return {
        stem: [...intro, diagram({ type: 'parallelTriangle', a: v.a, b: v.b, labels: { APQ: `${v.a}°`, RQD: `${v.b}°`, QPR: 'x', PRQ: 'y' }, notAccurate: true })],
        parts: [
          part('a(i)', 1, text('Work out the value of $x$')),
          part('a(ii)', 1, text('Give a reason for your answer.')),
          part('b(i)', 1, text('Work out the value of $y$')),
          part('b(ii)', 1, text('Give a reason for your answer.')),
        ],
      };
    }
    return {
      stem: [...intro, diagram({ type: 'parallelTriangle', a: v.a, b: v.b, labels: { APQ: `${v.a}°`, RQD: `${v.b}°`, PQR: 'x' }, notAccurate: true })],
      parts: [single(4, text('Work out the value of $x$'), text('Give a reason for each stage of your working.'))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerNew(v).map((t) => ({ text: t }));
    if (v.level === 'foundational') {
      return [{ text: `$x$ = ${180 - v.a}` }, { text: `Angles on a straight line add up to 180°` }, { text: `$y$ = ${v.b}` }, { text: 'Alternate angles are equal' }];
    }
    if (v.level === 'core') return [{ text: `$x$ = ${v.a - v.b}` }];
    return [{ text: `Angle PQR = ${v.a - v.b}° ($x$ = ${v.x})` }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return schemeNew(v);
    if (v.level === 'foundational') {
      return [
        [step('B1', `$x$ = 180 ${MINUS} ${v.a} = ${180 - v.a}`, 'APR is a straight line.')],
        [step('C1', cap(REASONS.line), 'Use the proper wording of the angle fact.')],
        [step('B1', `$y$ = ${v.b}`, 'Look for the Z shape between the parallel lines.')],
        [step('C1', cap(REASONS.alt), 'Use the proper wording of the angle fact.')],
      ];
    }
    if (v.level === 'core') {
      return [
        [
          step('M1', `Angle QPR = 180 ${MINUS} ${v.a} = ${180 - v.a}°`, `Because ${REASONS.line}.`),
          step('M1', `Angle PRQ = ${v.b}°`, `Because ${REASONS.alt} (the Z shape between the parallel lines).`),
          step('A1', `$x$ = 180 ${MINUS} ${180 - v.a} ${MINUS} ${v.b} = ${v.a - v.b}`, `Because ${REASONS.tri}.`),
          step('C1', `Reasons: ${REASONS.line}; ${REASONS.alt}; ${REASONS.tri}`, 'Every stage needs its reason, in words.'),
        ],
      ];
    }
    const s = (k: number, c: number) => `${k === 1 ? '' : k}x ${c >= 0 ? '+' : '-'} ${Math.abs(c)}`;
    return [
      [
        step('M1', `Angle QPR = $180 - (${s(3, v.c1)}) = ${180 - v.c1} - 3x$`, `${cap(REASONS.line)}.`),
        step('M1', `Angle PRQ = $${s(1, v.c2)}$`, `${cap(REASONS.alt)}.`),
        step('M1', `$${180 - v.c1} - 3x + ${s(1, v.c2)} + ${s(1, v.c3)} = 180$`, `${cap(REASONS.tri)}, so set up an equation.`),
        step('A1', `$${180 - v.c1 + v.c2 + v.c3} - x = 180$, so $x = ${v.x}$`, 'Collect the x terms and the numbers.'),
        step('A1', `Angle PQR = ${v.x} ${v.c3 >= 0 ? '+' : MINUS} ${Math.abs(v.c3)} = ${v.a - v.b}°`, 'Substitute x back in. The question asks for the angle, not x.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkNew(v, answers.map((a) => a.text));
    const p: string[] = [];
    // Angle sum of triangle PQR from first principles.
    const qpr = 180 - v.a;
    const prq = v.b;
    const pqr = 180 - qpr - prq;
    if (qpr + prq + pqr !== 180 || pqr <= 0) p.push('triangle');
    if (v.level === 'stretch') {
      // Solve 180 − (3x + c1) + (x + c2) + (x + c3) = 180 by trying every x.
      const sols: number[] = [];
      for (let x = -100; x <= 200; x++) if (180 - (3 * x + v.c1) + (x + v.c2) + (x + v.c3) === 180) sols.push(x);
      if (sols.length !== 1 || sols[0] !== v.x || answers[0].text !== `Angle PQR = ${pqr}° ($x$ = ${v.x})`) p.push('stretch');
    } else if (v.level === 'core' && answers[0].text !== `$x$ = ${pqr}`) p.push('x');
    else if (v.level === 'foundational' && (answers[0].text !== `$x$ = ${qpr}` || answers[2].text !== `$y$ = ${prq}`)) p.push('x and y');
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.level}|${v.k}|${v.m}|${v.y}|${JSON.stringify(v.co ?? '')}|` : ''}${v.a}|${v.b}|${v.x}|${v.c1}|${v.c2}`,
});

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------- KS3 and Higher versions

/** KS3 and H have their own questions; Foundation keeps the original ones. */
const newTier = (t: Tier): boolean => t === 'KS3' || t === 'H';
/** A drawable triangle: APQ obtuse, RQD and PQR not too small. */
const drawable = (a: number, b: number) => a >= 100 && a <= 150 && b >= 25 && a - b >= 25;
const xy = ([p, q]: [number, number]) => `${p === 1 ? '' : p}x + ${q === 1 ? '' : q}y`;

function ks3(rng: Rng, level: V['level']): V {
  const base: V = { level, tier: 'KS3', a: 0, b: 0, x: 0, c1: 0, c2: 0, c3: 0 };
  if (level !== 'stretch') {
    const a = rng.int(100, 150);
    return { ...base, a, b: rng.int(25, a - 25) };
  }
  for (let tries = 0; tries < 80; tries++) {
    const k = rng.int(1, 3);
    const m = rng.int(1, 4);
    const x = rng.int(10, 40);
    const a = 180 - k * x;
    const b = 180 - (k + m) * x;
    if (k !== m && drawable(a, b)) return { ...base, a, b, x, k, m };
  }
  return reject('no drawable triangle');
}

function higher(rng: Rng, level: V['level']): V {
  const base: V = { level, tier: 'H', a: 0, b: 0, x: 0, c1: 0, c2: 0, c3: 0 };
  if (level === 'foundational') {
    const a = rng.int(100, 150);
    return { ...base, a, b: rng.int(25, a - 25) };
  }
  if (level === 'core') {
    // PR = QR: angle PQR = angle QPR = 180 − a, so b = 2a − 180.
    const b = rng.step(30, 100, 2);
    return { ...base, a: 90 + b / 2, b };
  }
  // APQ = p1x + q1y, QPR = p2x + q2y (on a straight line), RQD = p3x + q3y (= PRQ).
  for (let tries = 0; tries < 400; tries++) {
    const x = rng.int(5, 30);
    const y = rng.int(5, 30);
    if (x === y) continue;
    const co: [number, number][] = [[rng.int(1, 5), rng.int(1, 5)], [rng.int(1, 4), 0], [rng.int(1, 4), rng.int(1, 4)]];
    const a = co[0][0] * x + co[0][1] * y;
    const rest = 180 - a - co[1][0] * x;
    if (rest <= 0 || rest % y !== 0 || rest / y > 4 || co[0][0] === co[0][1] || co[1][0] === rest / y) continue;
    co[1][1] = rest / y;
    const b = co[2][0] * x + co[2][1] * y;
    const det = (co[0][0] + co[1][0]) * (co[1][1] + co[2][1]) - (co[0][1] + co[1][1]) * (co[1][0] + co[2][0]);
    if (!drawable(a, b) || det === 0) continue;
    return { ...base, a, b, x, y, co };
  }
  return reject('no simultaneous equations');
}

function renderNew(v: V): QuestionContent {
  const intro = lines('APRB and CQD are parallel straight lines.', 'PQR is a triangle.');
  const draw = (labels: Partial<Record<'APQ' | 'QPR' | 'PRQ' | 'PQR' | 'RQD', string>>) => diagram({ type: 'parallelTriangle', a: v.a, b: v.b, labels, notAccurate: true });
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [...intro, ...lines(`Angle QPR = ${180 - v.a}°`, `Angle PQR = ${v.a - v.b}°`), draw({ QPR: `${180 - v.a}°`, PQR: `${v.a - v.b}°` })],
        parts: [part('a', 2, text('Work out the size of angle PRQ.'), text('Give a reason for your answer.')), part('b', 2, text('Work out the size of angle RQD.'), text('Give a reason for your answer.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [...intro, draw({ APQ: `${v.a}°`, PQR: `${v.a - v.b}°` })],
        parts: [part('a', 2, text('Work out the size of angle QPR.'), text('Give a reason for your answer.')), part('b', 3, text('Work out the size of angle RQD.'), text('Give a reason for each stage of your working.'))],
      };
    }
    const kx = `${v.k === 1 ? '' : v.k}x°`;
    const mx = `${v.m === 1 ? '' : v.m}x°`;
    return {
      stem: [...intro, ...lines(`Angle QPR = ${kx}`, `Angle PQR = ${mx}`, `Angle RQD = ${v.b}°`), draw({ QPR: kx, PQR: mx, RQD: `${v.b}°` })],
      parts: [single(5, text('Work out the size of angle APQ.'), text('You must show all your working.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [...intro, draw({ APQ: 'a°', RQD: 'b°' })],
      parts: [
        part('a', 3, text('Show that angle PQR = $(a - b)$°'), text('Give a reason for each stage of your working.')),
        part('b', 1, text(`Angle APQ = ${v.a}° and angle PQR = ${v.a - v.b}°`), text('Work out the size of angle RQD.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [...intro, text('PR = QR'), draw({ APQ: 'x°', RQD: `${v.b}°` })],
      parts: [single(5, text('Work out the value of $x$'), text('Give a reason for each stage of your working.'))],
    };
  }
  const co = v.co!;
  return {
    stem: [...intro, draw({ APQ: `(${xy(co[0])})°`, QPR: `(${xy(co[1])})°`, RQD: `(${xy(co[2])})°`, PQR: `${v.a - v.b}°` })],
    parts: [single(6, text('Work out the size of angle PRQ.'), text('You must show all your working.'))],
  };
}

const R = {
  line: 'Angles on a straight line add up to 180°',
  alt: 'Alternate angles are equal',
  tri: 'Angles in a triangle add up to 180°',
  iso: 'Base angles of an isosceles triangle are equal',
};

function answerNew(v: V): string[] {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [`${v.b}° (${R.tri.toLowerCase()})`, `${v.b}° (${R.alt.toLowerCase()})`];
    if (v.level === 'core') return [`${180 - v.a}° (${R.line.toLowerCase()})`, `${v.b}°`];
    return [`Angle APQ = ${v.a}° ($x$ = ${v.x})`];
  }
  if (v.level === 'foundational') return ['QPR = 180° − a (straight line), PRQ = b (alternate), so PQR = 180° − (180° − a) − b = a − b (triangle)', `${v.b}°`];
  if (v.level === 'core') return [`$x$ = ${v.a}`];
  return [`Angle PRQ = ${v.b}° ($x$ = ${v.x}, $y$ = ${v.y})`];
}

function schemeNew(v: V): MarkStep[][] {
  const pqr = v.a - v.b;
  const qpr = 180 - v.a;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return [
        [step('B1', `Angle PRQ = 180 ${MINUS} ${qpr} ${MINUS} ${pqr} = ${v.b}°`, 'Take the two angles you know away from 180°.'), step('C1', R.tri, 'Use the proper wording of the angle fact.')],
        [step('B1', `Angle RQD = ${v.b}°`, 'Angle PRQ and angle RQD make a Z shape between the parallel lines.'), step('C1', R.alt, 'Use the proper wording of the angle fact.')],
      ];
    }
    if (v.level === 'core') {
      return [
        [step('B1', `Angle QPR = 180 ${MINUS} ${v.a} = ${qpr}°`, 'APR is a straight line.'), step('C1', R.line, 'Use the proper wording of the angle fact.')],
        [
          step('M1', `Angle PRQ = 180 ${MINUS} ${qpr} ${MINUS} ${pqr} = ${v.b}°`, 'Use your answer to part (a) and the angle at Q.'),
          step('A1', `Angle RQD = ${v.b}°`, 'It is equal to angle PRQ: a Z shape between the parallel lines.'),
          step('C1', `${R.tri}; ${R.alt.toLowerCase()}`, 'Give a reason for each stage, in words.'),
        ],
      ];
    }
    const k = v.k!;
    const m = v.m!;
    return [
      [
        step('B1', `Angle PRQ = ${v.b}°`, `${R.alt}: angle PRQ and angle RQD make a Z shape.`),
        step('M1', `$${k === 1 ? '' : k}x + ${m === 1 ? '' : m}x + ${v.b} = 180$`, `${R.tri}.`),
        step('A1', `$${k + m}x = ${180 - v.b}$, so $x = ${v.x}$`, 'Collect the x terms, then divide.'),
        step('M1', `Angle QPR = ${k === 1 ? '' : `${k} × ${v.x} = `}${qpr}°, so angle APQ = 180 ${MINUS} ${qpr}`, `${R.line}.`),
        step('A1', `Angle APQ = ${v.a}°`, 'The question asks for the angle, not x.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    return [
      [
        step('M1', 'Angle QPR = 180° − $a$', `${R.line}.`),
        step('M1', 'Angle PRQ = $b$', `${R.alt}.`),
        step('C1', 'Angle PQR = 180° − (180° − $a$) − $b$ = $a - b$', `${R.tri}. Give all three reasons.`),
      ],
      [step('B1', `Angle RQD = ${v.a} ${MINUS} ${pqr} = ${v.b}°`, 'Use part (a) backwards: angle RQD = angle APQ − angle PQR.')],
    ];
  }
  if (v.level === 'core') {
    return [
      [
        step('M1', `Angle PRQ = ${v.b}°`, `${R.alt}.`),
        step('M1', `Angle QPR + angle PQR = 180 ${MINUS} ${v.b} = ${180 - v.b}°`, `${R.tri}.`),
        step('M1', `Angle QPR = ${180 - v.b} ÷ 2 = ${qpr}°`, `PR = QR, so the triangle is isosceles: ${R.iso.toLowerCase()}.`),
        step('A1', `$x$ = 180 ${MINUS} ${qpr} = ${v.a}`, `${R.line}.`),
        step('C1', `${R.alt}; ${R.tri.toLowerCase()}; ${R.iso.toLowerCase()}; ${R.line.toLowerCase()}`, 'Every stage needs its reason.'),
      ],
    ];
  }
  const [c0, c1, c2] = v.co!;
  const e1: [number, number, number] = [c0[0] + c1[0], c0[1] + c1[1], 180];
  const e2: [number, number, number] = [c1[0] + c2[0], c1[1] + c2[1], 180 - pqr];
  const lin = ([p, q, r]: [number, number, number]) => `${p === 1 ? '' : p}x + ${q === 1 ? '' : q}y = ${r}`;
  return [
    [
      step('M1', `$(${xy(c0)}) + (${xy(c1)}) = 180$, so $${lin(e1)}$`, `${R.line} (APR is a straight line).`),
      step('M1', `Angle PRQ = $${xy(c2)}$`, `${R.alt} (angle PRQ = angle RQD).`),
      step('M1', `$(${xy(c1)}) + (${xy(c2)}) + ${pqr} = 180$, so $${lin(e2)}$`, `${R.tri}.`),
      step('M1', `Solve $${lin(e1)}$ and $${lin(e2)}$ together`, 'Make the coefficients of x (or y) the same, then subtract to eliminate it.'),
      step('A1', `$x = ${v.x}$, $y = ${v.y}$`, 'Check both values in both equations.'),
      step('A1', `Angle PRQ = ${c2[0] === 1 ? '' : `${c2[0]} × `}${v.x} + ${c2[1] === 1 ? '' : `${c2[1]} × `}${v.y} = ${v.b}°`, 'Substitute back: the question asks for the angle.'),
    ],
  ];
}

function checkNew(v: V, ans: string[]): string[] {
  const p: string[] = [];
  const first = (t: string) => Number((t.match(/\d+/) ?? ['NaN'])[0]);
  // Angles in triangle PQR from first principles: QPR from the straight line, PRQ alternate with RQD.
  const qpr = 180 - v.a;
  const prq = v.b;
  const pqr = 180 - qpr - prq;
  if (pqr <= 0) p.push('triangle');
  if (v.tier === 'KS3') {
    if (v.level === 'foundational' && (first(ans[0]) !== prq || first(ans[1]) !== prq)) p.push('PRQ and RQD');
    if (v.level === 'core' && (first(ans[0]) !== qpr || first(ans[1]) !== prq)) p.push('QPR and RQD');
    if (v.level === 'stretch') {
      // Try every x: kx + mx + RQD = 180.
      const sols = [];
      for (let x = 1; x < 180; x++) if (v.k! * x + v.m! * x + v.b === 180) sols.push(x);
      if (sols.length !== 1 || first(ans[0]) !== 180 - v.k! * sols[0]) p.push('APQ');
    }
    return p;
  }
  if (v.level === 'foundational') {
    if (first(ans[1]) !== v.a - pqr) p.push('RQD');
    return p;
  }
  if (v.level === 'core') {
    // Isosceles: try every APQ until the base angles at P and Q match.
    let x = 0;
    for (let t = 91; t < 180; t++) if (180 - t === 180 - (180 - t) - v.b) x = t;
    if (ans[0] !== `$x$ = ${x}`) p.push('x');
    return p;
  }
  // Brute force (x, y) for the straight-line and triangle facts.
  const [c0, c1, c2] = v.co!;
  const sols: [number, number][] = [];
  for (let x = 1; x < 90; x++)
    for (let y = 1; y < 90; y++) {
      const apq = c0[0] * x + c0[1] * y;
      const q = c1[0] * x + c1[1] * y;
      const r = c2[0] * x + c2[1] * y;
      if (apq + q === 180 && q + r + (v.a - v.b) === 180) sols.push([x, y]);
    }
  if (sols.length !== 1) p.push('not a unique solution');
  else if (first(ans[0]) !== c2[0] * sols[0][0] + c2[1] * sols[0][1]) p.push('PRQ');
  return p;
}
