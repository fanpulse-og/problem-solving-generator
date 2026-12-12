import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, text } from '../../engine/blocks';
import { ensure, roundFloatDp } from '../../engine/format';

/**
 * Modelled on Set 22 1F Q14 (the bearing of B from A is 070°: work out the
 * bearing of A from B), Set 23 2H Q10 (a ship sails 12 km on a bearing of
 * 050°: how far east?) and Set 24 2H Q18 (two legs at right angles: distance
 * and bearing back to the start). check() works in coordinates.
 *
 * Foundation and Higher ask different questions. Foundational: F finds back
 * bearings; H uses an isosceles triangle (AB = AC) to find the bearing of C
 * from B. Core and stretch keep the Higher questions (Set 23 2H Q10, Set 24 2H
 * Q18); Foundation instead finds angle ABC from two bearings (north lines
 * are parallel), and sails due east/west then due north/south (Pythagoras and
 * tan, then the bearing of C from A).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  b1: number; // bearings in degrees
  b2: number;
  d1: number; // km
  d2: number;
}

const three = (b: number) => String(((b % 360) + 360) % 360).padStart(3, '0');
const rad = (deg: number) => (deg * Math.PI) / 180;
const back = (b: number) => (b + 180) % 360;
/** East and north components of a journey of d on bearing b. */
const en = (d: number, b: number) => [d * Math.sin(rad(b)), d * Math.cos(rad(b))];
const tr = (x: number, dp: number) => (Math.floor(x * 10 ** dp) / 10 ** dp).toFixed(dp);

function stretchVals(v: V) {
  const [e1, n1] = en(v.d1, v.b1);
  const [e2, n2] = en(v.d2, v.b2);
  const E = e1 + e2;
  const N = n1 + n2;
  const dist = Math.hypot(E, N);
  // Bearing of A from C: direction of (−E, −N).
  let brg = (Math.atan2(-E, -N) * 180) / Math.PI;
  if (brg < 0) brg += 360;
  return { dist, brg, angC: (Math.atan(v.d1 / v.d2) * 180) / Math.PI };
}

export default defineTemplate<V>({
  id: 'geom-bearings',
  title: 'Bearings',
  strand: 'Geometry & Measures',
  subtopic: 'Trigonometry',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  calculator: 'calc',

  generate({ rng, level, tier }) {
    if (tier === 'H' && level === 'foundational') return isoTriangle(rng);
    if (tier === 'F' && level !== 'foundational') return foundation(rng, level);
    const base: V = { level, tier, b1: 0, b2: 0, d1: 0, d2: 0 };
    if (level === 'foundational') {
      const b1 = rng.step(10, 170, 5);
      const b2 = rng.step(190, 350, 5);
      ensure(b1 % 90 !== 0 && b2 % 90 !== 0 && b2 !== 270, 'not a compass point');
      return { ...base, b1, b2 };
    }
    if (level === 'core') {
      const b1 = tier === 'H' ? rng.step(5, 355, 1) : rng.int(10, 80);
      ensure(b1 % 90 !== 0, 'not due north, east, south or west');
      const d1 = rng.int(5, 40);
      const [e, n] = en(d1, b1);
      const es = roundFloatDp(Math.abs(e), 1);
      const ns = roundFloatDp(Math.abs(n), 1);
      ensure(!/\.0$/.test(es) && !/\.0$/.test(ns) && Math.abs(e) >= 1 && Math.abs(n) >= 1, 'tidy answers');
      return { ...base, b1, d1 };
    }
    const b1 = rng.step(15, tier === 'H' ? 340 : 75, 5);
    ensure(b1 % 90 !== 0, 'not a compass point');
    const b2 = (b1 + 90) % 360;
    const d1 = rng.int(4, 30);
    const d2 = rng.int(4, 30);
    ensure(d1 !== d2, 'different legs');
    const v = { ...base, b1, b2, d1, d2 };
    const { dist, brg } = stretchVals(v);
    ensure(!/\.0$/.test(roundFloatDp(dist, 1)), 'no trailing zero');
    ensure(Math.abs(brg - Math.round(brg) - 0.5) > 0.01 && Math.abs(brg - Math.round(brg) + 0.5) > 0.01, 'bearing not on a rounding boundary');
    return v;
  },

  validate(v) {
    if (isOther(v)) return [];
    return v.level === 'stretch' && (v.b2 - v.b1 + 360) % 360 !== 90 ? ['legs must be at right angles'] : [];
  },

  render(v) {
    if (isOther(v)) return renderOther(v);
    if (v.level === 'foundational') {
      return {
        stem: [],
        parts: [
          part('a', 2, text(`The bearing of $B$ from $A$ is ${three(v.b1)}°`), text('Work out the bearing of $A$ from $B$.')),
          part('b', 2, text(`The bearing of $Q$ from $P$ is ${three(v.b2)}°`), text('Work out the bearing of $P$ from $Q$.')),
        ],
      };
    }
    if (v.level === 'core') {
      const [e, n] = en(v.d1, v.b1);
      return {
        stem: lines(`A ship sails ${v.d1} km from a port $P$ on a bearing of ${three(v.b1)}° to a point $S$.`),
        parts: [
          part('a', 2, text(`Work out how far ${e > 0 ? 'east' : 'west'} of $P$ the point $S$ is.`), text('Give your answer correct to 1 decimal place.')),
          part('b', 2, text(`Work out how far ${n > 0 ? 'north' : 'south'} of $P$ the point $S$ is.`), text('Give your answer correct to 1 decimal place.')),
        ],
      };
    }
    return {
      stem: lines(`A boat sails ${v.d1} km from $A$ on a bearing of ${three(v.b1)}° to $B$.`, `The boat then sails ${v.d2} km from $B$ on a bearing of ${three(v.b2)}° to $C$.`),
      parts: [
        part('a', 2, text('Work out the distance $AC$.'), text('Give your answer correct to 1 decimal place.')),
        part('b', 3, text('Work out the bearing of $A$ from $C$.'), text('Give your answer to the nearest degree.')),
      ],
    };
  },

  answer(v) {
    if (isOther(v)) return answerOther(v);
    if (v.level === 'foundational') return [{ text: `${three(back(v.b1))}°` }, { text: `${three(back(v.b2))}°` }];
    if (v.level === 'core') {
      const [e, n] = en(v.d1, v.b1);
      return [{ text: `${roundFloatDp(Math.abs(e), 1)} km` }, { text: `${roundFloatDp(Math.abs(n), 1)} km` }];
    }
    const { dist, brg } = stretchVals(v);
    return [{ text: `${roundFloatDp(dist, 1)} km` }, { text: `${three(Math.round(brg) % 360)}°` }];
  },

  markScheme(v) {
    if (isOther(v)) return schemeOther(v);
    if (v.level === 'foundational') {
      const one = (b: number) => [
        step('M1', b < 180 ? `${three(b)} + 180` : `${three(b)} − 180`, 'Draw a north line at the second point: the back bearing differs by 180°.'),
        step('A1', `${three(back(b))}°`, 'Bearings are always written with three figures.'),
      ];
      return [one(v.b1), one(v.b2)];
    }
    if (v.level === 'core') {
      const [e, n] = en(v.d1, v.b1);
      // Angle between the path and the north–south line.
      const ns = v.b1 <= 90 ? v.b1 : v.b1 <= 180 ? 180 - v.b1 : v.b1 <= 270 ? v.b1 - 180 : 360 - v.b1;
      return [
        [step('M1', `${v.d1} ${'×'} sin ${ns}°`, `The angle between the path and the north–south line is ${ns}°; the east–west distance is opposite it.`), step('A1', `${roundFloatDp(Math.abs(e), 1)} km`, 'Calculator in degrees mode.')],
        [step('M1', `${v.d1} ${'×'} cos ${ns}°`, 'The north–south distance is next to (adjacent to) the angle.'), step('A1', `${roundFloatDp(Math.abs(n), 1)} km`, `Check: ${roundFloatDp(Math.abs(e), 1)}² + ${roundFloatDp(Math.abs(n), 1)}² ≈ ${v.d1}²`)],
      ];
    }
    const { dist, brg, angC } = stretchVals(v);
    return [
      [step('M1', `Angle $ABC = 90°$, so $AC^2 = ${v.d1}^2 + ${v.d2}^2$`, `The second bearing is 90° more than the first, so the turn at B is a right angle.`), step('A1', `${roundFloatDp(dist, 1)} km`, `√${v.d1 * v.d1 + v.d2 * v.d2} = ${tr(dist, 3)}…`)],
      [
        step('M1', `Angle $BCA = \\tan^{-1}\\left(\\frac{${v.d1}}{${v.d2}}\\right) = ${tr(angC, 2)}…°$`, 'Use the right-angled triangle ABC to find the angle at C.'),
        step('M1', `Bearing of $B$ from $C$ = ${three(back(v.b2))}°`, 'Back bearing of the second leg.'),
        step('A1', `${three(back(v.b2))}° − ${tr(angC, 2)}…° → ${three(Math.round(brg) % 360)}°`, 'A is anticlockwise from B as seen from C, so subtract (draw a sketch with north lines to check).'),
      ],
    ];
  },

  mistakes(v) {
    if (isOther(v)) return [];
    if (v.level === 'foundational') {
      return [v.b1, v.b2].flatMap((b, part) => [
        { part, value: (360 - b) % 360, say: `The way back points in the opposite direction, so the bearing changes by 180°: add 180° (or take away 180° if the bearing is more than 180°).` },
        { part, value: b, say: `That is the bearing for the way there. The way back is the opposite direction: add or take away 180°.` },
      ]);
    }
    if (v.level === 'core') {
      const [e, n] = en(v.d1, v.b1).map((x) => Math.abs(x));
      const swap = 'The sine and cosine look swapped. Draw the right-angled triangle: the angle is measured from north, so the north side is next to the angle (cos) and the east side is opposite it (sin).';
      return [
        { value: `${roundFloatDp(n, 1)} km`, say: swap },
        { part: 1, value: `${roundFloatDp(e, 1)} km`, say: swap },
      ];
    }
    return [];
  },
  check(v, answers) {
    if (isOther(v)) return checkOther(v, answers);
    const p: string[] = [];
    const num = (s: string) => parseFloat(s);
    if (v.level === 'foundational') {
      // Walk out on the bearing and back: the return direction is the reverse vector.
      for (const [b, ans] of [[v.b1, answers[0].text], [v.b2, answers[1].text]] as const) {
        const [e, n] = en(1, b);
        const [e2, n2] = en(1, num(ans));
        if (Math.abs(e + e2) > 1e-9 || Math.abs(n + n2) > 1e-9 || !/^\d{3}°$/.test(ans)) p.push('back bearing');
      }
      return p;
    }
    if (v.level === 'core') {
      const [e, n] = en(v.d1, v.b1);
      if (Math.abs(num(answers[0].text) - Math.abs(e)) > 0.05 + 1e-9 || Math.abs(num(answers[1].text) - Math.abs(n)) > 0.05 + 1e-9) p.push('components');
      return p;
    }
    const { dist, brg } = stretchVals(v);
    if (Math.abs(num(answers[0].text) - dist) > 0.05 + 1e-9) p.push('distance');
    // Bearing check via the angle at C from the cosine rule on the coordinates.
    const shown = num(answers[1].text);
    const diff = Math.abs(((shown - brg + 540) % 360) - 180);
    if (diff > 0.5 + 1e-9) p.push('bearing');
    return p;
  },

  key: (v) => `${isOther(v) ? v.tier : ''}|${v.b1}|${v.b2}|${v.d1}|${v.d2}`,
});

// ---------------------------------------------------------------- Higher foundational, Foundation core and stretch

const isOther = (v: V) => (v.tier === 'H' && v.level === 'foundational') || (v.tier === 'F' && v.level !== 'foundational');
const mod360 = (x: number) => ((x % 360) + 360) % 360;
/** Bearing of the direction (east e, north n). */
const bearingOf = (e: number, n: number) => mod360((Math.atan2(e, n) * 180) / Math.PI);

/** Higher foundational: AB = AC, bearings of B and C from A are b1 and b2. */
function isoTriangle(rng: Rng): V {
  const b1 = rng.step(10, 200, 5);
  const diff = rng.step(30, 140, 10);
  return { level: 'foundational', tier: 'H', b1, b2: b1 + diff, d1: 0, d2: 0 };
}
const baseAngle = (v: V) => (180 - (v.b2 - v.b1)) / 2;
/** Bearing of C from B: the bearing of A from B, turned anticlockwise by angle ABC. */
const cFromB = (v: V) => mod360(v.b1 + 180 - baseAngle(v));

/** Foundation angle ABC from the bearing of B from A (b1) and of C from B (b2). */
const angleB = (v: V) => {
  const d = mod360(v.b1 + 180 - v.b2);
  return d > 180 ? 360 - d : d;
};

function foundation(rng: Rng, level: V['level']): V {
  if (level === 'core') {
    const b1 = rng.step(20, 160, 5);
    const b2 = rng.step(20, 340, 5);
    const v: V = { level, tier: 'F', b1, b2, d1: 0, d2: 0 };
    ensure(angleB(v) >= 30 && angleB(v) <= 160 && b2 % 90 !== 0, 'a clear angle at B');
    return v;
  }
  // Due east or west for d1 km, then due north or south for d2 km.
  const d1 = rng.int(3, 25);
  const d2 = rng.int(3, 25);
  ensure(d1 !== d2, 'different legs');
  const v: V = { level, tier: 'F', b1: rng.pick([90, 270]), b2: rng.pick([0, 180]), d1, d2 };
  const [e, n] = endPoint(v);
  ensure(!/\.0$/.test(roundFloatDp(Math.hypot(e, n), 1)), 'no trailing zero');
  const b = bearingOf(e, n);
  ensure(Math.abs(b - Math.floor(b) - 0.5) > 0.01, 'bearing not on a rounding boundary');
  return v;
}
const endPoint = (v: V) => [v.d1 * (v.b1 === 90 ? 1 : -1), v.d2 * (v.b2 === 0 ? 1 : -1)];
const compass = (b: number) => ({ 0: 'north', 90: 'east', 180: 'south', 270: 'west' })[b as 0 | 90 | 180 | 270];

function renderOther(v: V) {
  if (v.tier === 'H') {
    return {
      stem: lines('$A$, $B$ and $C$ are three points.', '$AB = AC$', `The bearing of $B$ from $A$ is ${three(v.b1)}°`, `The bearing of $C$ from $A$ is ${three(v.b2)}°`),
      parts: [single(3, text('Work out the bearing of $C$ from $B$.'), text('You must show your working.'))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(`The bearing of $B$ from $A$ is ${three(v.b1)}°`, `The bearing of $C$ from $B$ is ${three(v.b2)}°`),
      parts: [single(3, text('Work out the size of angle $ABC$.'), text('Give a reason for each stage of your working.'))],
    };
  }
  return {
    stem: lines(`A boat sails ${v.d1} km due ${compass(v.b1)} from $A$ to $B$.`, `The boat then sails ${v.d2} km due ${compass(v.b2)} from $B$ to $C$.`),
    parts: [
      part('a', 2, text('Work out the distance $AC$.'), text('Give your answer correct to 1 decimal place.')),
      part('b', 3, text('Work out the bearing of $C$ from $A$.'), text('Give your answer to the nearest degree.')),
    ],
  };
}

function answerOther(v: V) {
  if (v.tier === 'H') return [{ text: `${three(cFromB(v))}°` }];
  if (v.level === 'core') return [{ text: `${angleB(v)}°` }];
  const [e, n] = endPoint(v);
  return [{ text: `${roundFloatDp(Math.hypot(e, n), 1)} km` }, { text: `${three(Math.round(bearingOf(e, n)) % 360)}°` }];
}

function schemeOther(v: V) {
  if (v.tier === 'H') {
    const back = mod360(v.b1 + 180);
    return [
      [
        step('M1', `Angle $BAC$ = ${three(v.b2)}° − ${three(v.b1)}° = ${v.b2 - v.b1}°`, 'The angle between the two directions from A.'),
        step('M1', `Angle $ABC$ = (180° − ${v.b2 - v.b1}°) ÷ 2 = ${baseAngle(v)}°; bearing of $A$ from $B$ = ${three(back)}°`, 'Triangle ABC is isosceles, so the base angles are equal. The back bearing differs by 180°.'),
        step('A1', `${three(back)}° − ${baseAngle(v)}° = ${three(cFromB(v))}°`, 'From B, C is anticlockwise from A: draw a sketch with a north line at B to check.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const back = mod360(v.b1 + 180);
    return [
      [
        step('M1', `Bearing of $A$ from $B$ = ${three(v.b1)}° + 180° = ${three(back)}°`, 'The north lines at A and B are parallel: the back bearing differs by 180° (co-interior angles add up to 180°).'),
        step('M1', `${three(Math.max(back, v.b2))}° − ${three(Math.min(back, v.b2))}° = ${Math.abs(back - v.b2)}°${Math.abs(back - v.b2) > 180 ? `, 360° − ${Math.abs(back - v.b2)}°` : ''}`, 'Angle ABC is the angle between the directions from B to A and from B to C.'),
        step('C1', `Angle $ABC$ = ${angleB(v)}°`, 'Reasons: angles in a full turn add up to 360°; bearings are measured clockwise from north.'),
      ],
    ];
  }
  const [e, n] = endPoint(v);
  const dist = Math.hypot(e, n);
  const theta = (Math.atan(v.d1 / v.d2) * 180) / Math.PI;
  const brg = Math.round(bearingOf(e, n)) % 360;
  const adjust = e > 0 ? (n > 0 ? `${tr(theta, 2)}…°` : `180° − ${tr(theta, 2)}…°`) : n > 0 ? `360° − ${tr(theta, 2)}…°` : `180° + ${tr(theta, 2)}…°`;
  return [
    [step('M1', `$AC^2 = ${v.d1}^2 + ${v.d2}^2 = ${v.d1 * v.d1 + v.d2 * v.d2}$`, 'East–west and north–south are at right angles, so use Pythagoras.'), step('A1', `${roundFloatDp(dist, 1)} km`, `√${v.d1 * v.d1 + v.d2 * v.d2} = ${tr(dist, 3)}…`)],
    [
      step('M1', `$\\tan^{-1}\\left(\\frac{${v.d1}}{${v.d2}}\\right) = ${tr(theta, 2)}…°$`, `The angle at A between the ${n > 0 ? 'north' : 'south'} line and AC: opposite ${v.d1}, adjacent ${v.d2}.`),
      step('M1', `Bearing = ${adjust}`, 'Sketch the north line at A and measure clockwise from north.'),
      step('A1', `${three(brg)}°`, 'Nearest degree, written with three figures.'),
    ],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (s: string) => parseFloat(s);
  if (v.tier === 'H') {
    // Coordinates: B and C at distance 1 from A, then the direction from B to C.
    const [eb, nb] = en(1, v.b1);
    const [ec, nc] = en(1, v.b2);
    const b = bearingOf(ec - eb, nc - nb);
    if (Math.abs(num(answers[0].text) - b) > 1e-6) p.push('bearing of C from B');
    return p;
  }
  if (v.level === 'core') {
    // Angle between the vectors B→A and B→C from the dot product.
    const [ea, na] = en(1, back(v.b1));
    const [ec, nc] = en(1, v.b2);
    const ang = (Math.acos(Math.max(-1, Math.min(1, ea * ec + na * nc))) * 180) / Math.PI;
    if (Math.abs(num(answers[0].text) - ang) > 1e-6) p.push('angle ABC');
    return p;
  }
  // Walk the two legs with the bearing formula, then measure from A.
  const [e1, n1] = en(v.d1, v.b1);
  const [e2, n2] = en(v.d2, v.b2);
  const dist = Math.sqrt((e1 + e2) ** 2 + (n1 + n2) ** 2);
  if (Math.abs(num(answers[0].text) - dist) > 0.05 + 1e-9) p.push('distance');
  const b = mod360(90 - (Math.atan2(n1 + n2, e1 + e2) * 180) / Math.PI);
  if (Math.abs(((num(answers[1].text) - b + 540) % 360) - 180) > 0.5 + 1e-9) p.push('bearing');
  return p;
}
