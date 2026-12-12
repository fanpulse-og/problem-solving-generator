import { defineTemplate, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, lines, part, single, step, text } from '../../engine/blocks';
import { ensure, reject, roundFloatDp, roundFloatSf } from '../../engine/format';
import { names } from '../../contexts/names';

/**
 * Right-angled trigonometry in context. Foundational: one side and one angle
 * from a labelled triangle; core: a ladder safety rule (decide); stretch: an
 * angle of elevation seen from two points, which needs the height first.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  // foundational
  hyp: number;
  angle: number; // degrees
  adj2: number; // (b): adjacent
  opp2: number; // (b): opposite
  // core: ladder
  L: number; // metres, 1 d.p.
  d: number;
  rule: [number, number];
  // stretch
  dist: number;
  back: number;
  elev: number;
  thing: string;
  tier?: Tier;
  // H core: P to Q is d1 km on bearing brg, then Q to R is d2 km on bearing brg + 90
  brg?: number;
  d1?: number;
  d2?: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const t4 = (x: number) => `${(Math.floor(x * 1e4) / 1e4).toFixed(4)}…`;
const ladderAngle = (v: V) => deg(Math.acos(v.d / v.L));

export default defineTemplate<V>({
  id: 'geom-right-trig',
  title: 'Right-angled trigonometry in context',
  strand: 'Geometry & Measures',
  subtopic: 'Trigonometry',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { core: 'decide' },
  calculator: 'calc',

  generate({ rng, level, tier }) {
    const [name] = names(rng, 1);
    if (tier === 'H') return higher(rng, level, name);
    const base: V = { level, name, hyp: 0, angle: 0, adj2: 0, opp2: 0, L: 0, d: 0, rule: [70, 80], dist: 0, back: 0, elev: 0, thing: '' };
    if (level === 'foundational') {
      const hyp = rng.int(6, 25);
      const angle = rng.int(20, 70);
      const adj2 = rng.int(4, 15);
      const opp2 = rng.int(4, 15);
      ensure(adj2 !== opp2, 'not a 45° triangle');
      const v = { ...base, hyp, angle, adj2, opp2 };
      const a = roundFloatSf(hyp * Math.sin(rad(angle)), 3);
      const b = roundFloatDp(deg(Math.atan(opp2 / adj2)), 1);
      ensure(!/\.0$/.test(a) && !/\.0$/.test(b), 'avoid trailing zeros');
      return v;
    }
    if (level === 'core') {
      const L = rng.int(35, 90) / 10;
      const d = rng.int(5, 30) / 10;
      const v = { ...base, L, d, rule: [rng.pick([65, 70]), rng.pick([75, 80])] as [number, number] };
      const ang = ladderAngle(v);
      ensure(ang > 55 && ang < 88, 'a realistic ladder');
      ensure(Math.abs(ang - v.rule[0]) > 0.3 && Math.abs(ang - v.rule[1]) > 0.3, 'not borderline');
      ensure(!roundFloatDp(ang, 1).endsWith('.0'), 'avoid trailing zero');
      return v;
    }
    const dist = rng.int(15, 60);
    const back = rng.int(10, 40);
    const elev = rng.int(25, 60);
    const v = { ...base, dist, back, elev, thing: rng.pick(['tree', 'tower', 'flagpole', 'lighthouse']) };
    const h = dist * Math.tan(rad(elev));
    const beta = deg(Math.atan(h / (dist + back)));
    ensure(!roundFloatDp(beta, 1).endsWith('.0'), 'avoid trailing zero');
    roundFloatSf(h, 3);
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.level === 'core' && v.tier !== 'H' && v.d >= v.L) p.push('ladder foot too far');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      const s = Math.sin(rad(v.angle));
      const c = Math.cos(rad(v.angle));
      const tri1 = diagram({
        type: 'figure',
        points: { A: [0, 0], B: [v.hyp * c, 0], C: [v.hyp * c, v.hyp * s] },
        segments: [['A', 'B'], ['B', 'C'], ['C', 'A']],
        rightAngles: [{ at: 'B', from: 'A', to: 'C' }],
        angles: [{ at: 'A', from: 'B', to: 'C', text: `${v.angle}°` }],
        edgeLabels: [{ a: 'A', b: 'C', text: `${v.hyp} cm` }, { a: 'B', b: 'C', text: 'x cm' }],
        notAccurate: true,
      });
      const tri2 = diagram({
        type: 'figure',
        points: { P: [0, 0], Q: [v.adj2, 0], R: [v.adj2, v.opp2] },
        segments: [['P', 'Q'], ['Q', 'R'], ['R', 'P']],
        rightAngles: [{ at: 'Q', from: 'P', to: 'R' }],
        angles: [{ at: 'P', from: 'Q', to: 'R', text: 'y°' }],
        edgeLabels: [{ a: 'P', b: 'Q', text: `${v.adj2} cm` }, { a: 'Q', b: 'R', text: `${v.opp2} cm` }],
        notAccurate: true,
      });
      return {
        stem: [],
        parts: [
          part('a', 2, text('ABC is a right-angled triangle.'), tri1, text('Work out the value of $x$'), text('Give your answer correct to 3 significant figures.')),
          part('b', 2, text('PQR is a right-angled triangle.'), tri2, text('Work out the value of $y$'), text('Give your answer correct to 1 decimal place.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [
          ...lines(`${v.name} leans a ladder of length ${v.L} m against a vertical wall.`, `The foot of the ladder is on horizontal ground, ${v.d} m from the bottom of the wall.`, `For the ladder to be safe, the angle between the ladder and the ground must be between ${v.rule[0]}° and ${v.rule[1]}°.`),
          diagram({ type: 'figure', points: { _F: [0, 0], _W: [v.d, 0], _T: [v.d, Math.sqrt(v.L * v.L - v.d * v.d)] }, segments: [['_F', '_W'], ['_W', '_T'], ['_T', '_F']], rightAngles: [{ at: '_W', from: '_F', to: '_T' }], edgeLabels: [{ a: '_F', b: '_T', text: `${v.L} m` }, { a: '_F', b: '_W', text: `${v.d} m` }], notAccurate: true }),
        ],
        parts: [single(3, text(`Is ${v.name}’s ladder safe?`), text('You must show how you get your answer.'))],
      };
    }
    const h = v.dist * Math.tan(rad(v.elev));
    return {
      stem: [
        ...lines(`A ${v.thing} stands on horizontal ground.`, `From point P, ${v.dist} m from the foot of the ${v.thing}, the angle of elevation of the top of the ${v.thing} is ${v.elev}°.`, `Point Q is a further ${v.back} m from the ${v.thing}, in a straight line with P and the foot of the ${v.thing}.`),
        diagram({
          type: 'figure',
          points: { Q: [0, 0], P: [v.back, 0], F: [v.back + v.dist, 0], T: [v.back + v.dist, h] },
          segments: [['Q', 'F'], ['F', 'T'], ['T', 'P'], ['T', 'Q']],
          rightAngles: [{ at: 'F', from: 'P', to: 'T' }],
          angles: [{ at: 'P', from: 'F', to: 'T', text: `${v.elev}°` }],
          edgeLabels: [{ a: 'Q', b: 'P', text: `${v.back} m` }, { a: 'P', b: 'F', text: `${v.dist} m` }],
          notAccurate: true,
        }),
      ],
      parts: [single(4, text(`Work out the angle of elevation of the top of the ${v.thing} from point Q.`), text('Give your answer correct to 1 decimal place.'))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v).map((t) => ({ text: t }));
    if (v.level === 'foundational') return [{ text: `$x$ = ${roundFloatSf(v.hyp * Math.sin(rad(v.angle)), 3)}` }, { text: `$y$ = ${roundFloatDp(deg(Math.atan(v.opp2 / v.adj2)), 1)}` }];
    if (v.level === 'core') {
      const a = ladderAngle(v);
      const safe = a > v.rule[0] && a < v.rule[1];
      return [{ text: `${safe ? 'Yes' : 'No'}: the angle is ${roundFloatDp(a, 1)}°, which is ${safe ? '' : 'not '}between ${v.rule[0]}° and ${v.rule[1]}°` }];
    }
    const h = v.dist * Math.tan(rad(v.elev));
    return [{ text: `${roundFloatDp(deg(Math.atan(h / (v.dist + v.back))), 1)}°` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      return [
        [step('M1', `$\\sin ${v.angle}° = \\frac{x}{${v.hyp}}$, so $x = ${v.hyp} \\sin ${v.angle}°$`, 'x is opposite the angle and the hypotenuse is given: use SOH.'), step('A1', roundFloatSf(v.hyp * Math.sin(rad(v.angle)), 3), 'Round to 3 significant figures.')],
        [step('M1', `$\\tan y = \\frac{${v.opp2}}{${v.adj2}}$, so $y = \\tan^{-1}\\left(\\frac{${v.opp2}}{${v.adj2}}\\right)$`, 'Opposite and adjacent are given: use TOA, then the inverse.'), step('A1', roundFloatDp(deg(Math.atan(v.opp2 / v.adj2)), 1), 'Round to 1 decimal place.')],
      ];
    }
    if (v.level === 'core') {
      const a = ladderAngle(v);
      const safe = a > v.rule[0] && a < v.rule[1];
      return [
        [
          step('M1', `$\\cos \\theta = \\frac{${v.d}}{${v.L}}$`, 'The distance from the wall is adjacent to the angle; the ladder is the hypotenuse.'),
          step('A1', `$\\theta = \\cos^{-1}\\left(\\frac{${v.d}}{${v.L}}\\right)$ = ${roundFloatDp(a, 1)}°`, 'Use the inverse cosine.'),
          step('C1', `${roundFloatDp(a, 1)}° is ${safe ? '' : 'not '}between ${v.rule[0]}° and ${v.rule[1]}°, so the ladder is ${safe ? '' : 'not '}safe`, 'Compare with the rule and give a clear conclusion.'),
        ],
      ];
    }
    const h = v.dist * Math.tan(rad(v.elev));
    const beta = deg(Math.atan(h / (v.dist + v.back)));
    return [
      [
        step('M1', `height = ${v.dist} × tan ${v.elev}°`, 'In the triangle at P, the height is opposite and the distance is adjacent.'),
        step('A1', `height = ${t4(h)} m`, 'Keep the full value in your calculator.'),
        step('M1', `$\\tan \\beta = \\frac{${t4(h).replace('…', '')}…}{${v.dist + v.back}}$`, `From Q the adjacent side is ${v.dist} + ${v.back} = ${v.dist + v.back} m.`),
        step('A1', `$\\beta$ = ${roundFloatDp(beta, 1)}°`, 'Use the inverse tangent and round at the end.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level !== 'foundational') return [];
    const radians = 'Check your calculator is in degrees mode (it should show D or DEG), not radians.';
    const ratio = (y: number) => Math.round(y * 10) / 10;
    return [
      { value: Number(roundFloatSf(v.hyp * Math.cos(rad(v.angle)), 3)), say: `$x$ is opposite the ${v.angle}° angle and you know the hypotenuse, so use sin (SOH), not cos.` },
      { value: Number((v.hyp * Math.sin(v.angle)).toPrecision(3)), say: radians },
      { value: Number(roundFloatSf(v.hyp / Math.sin(rad(v.angle)), 3)), say: `$\\sin ${v.angle}° = \\frac{x}{${v.hyp}}$, so multiply: $x = ${v.hyp} \\times \\sin ${v.angle}°$.` },
      { part: 1, value: ratio(deg(Math.atan(v.adj2 / v.opp2))), say: `The fraction looks upside down. $\\tan y = \\frac{\\text{opposite}}{\\text{adjacent}}$: the opposite side is across from the angle $y$.` },
      { part: 1, value: ratio(Math.atan(v.opp2 / v.adj2)), say: radians },
    ];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers.map((a) => a.text));
    const p: string[] = [];
    const near = (shown: string, x: number, tol: number) => Math.abs(parseFloat(shown.replace(/[^\d.]/g, '')) - x) <= tol;
    if (v.level === 'foundational') {
      // Use the cosine of the other angle / Pythagoras instead.
      const x = v.hyp * Math.cos(rad(90 - v.angle));
      const y = 90 - deg(Math.atan(v.adj2 / v.opp2));
      if (!near(answers[0].text, x, 0.05 * 10 ** (Math.floor(Math.log10(x)) - 1) * 10 + 1e-9) || !near(answers[1].text, y, 0.05 + 1e-9)) p.push('foundational');
    } else if (v.level === 'core') {
      const a = 90 - deg(Math.asin(v.d / v.L)); // angle at the top, subtracted from 90
      const safe = a > v.rule[0] && a < v.rule[1];
      if (!answers[0].text.startsWith(safe ? 'Yes' : 'No')) p.push('decision');
    } else {
      // Height by sine rule in triangle PQT: angle PTQ = elev − beta.
      const h = v.dist * Math.tan(rad(v.elev));
      const QT = Math.hypot(v.dist + v.back, h);
      const beta = deg(Math.asin(h / QT));
      if (!near(answers[0].text, beta, 0.05 + 1e-9)) p.push('beta');
    }
    return p;
  },

  key: (v) => `${v.tier === 'H' ? `H|${v.level}|${v.brg}|${v.d1}|${v.d2}|` : ''}${v.hyp}|${v.angle}|${v.adj2}|${v.opp2}|${v.L}|${v.d}|${v.rule}|${v.dist}|${v.back}|${v.elev}`,
});

// ---------------------------------------------------------------- Higher versions
// H asks its own questions (KS3 and F keep the originals): exact sides from the exact values of
// sin, cos and tan of 30°, 45° and 60° (surd answers); a two-leg journey on bearings 90° apart
// (Pythagoras, then trigonometry for the bearing); and the ladder rule with lengths given to 1 dp,
// using upper and lower bounds to decide whether the ladder is certainly safe.

/** Exact sin and cos of 30°, 45° and 60° as [rational part, surd], value = a/2 · √b. */
const EXACT: Record<number, { sin: [number, number]; cos: [number, number] }> = {
  30: { sin: [1, 1], cos: [1, 3] },
  45: { sin: [1, 2], cos: [1, 2] },
  60: { sin: [1, 3], cos: [1, 1] },
};
const surdLen = (k: number, b: number) => (b === 1 ? `${k}` : `${k === 1 ? '' : k}\\sqrt{${b}}`);
const pad3 = (n: number) => String(n).padStart(3, '0');
const bounds = (v: V) => {
  const [Lmin, Lmax, dmin, dmax] = [v.L - 0.05, v.L + 0.05, v.d - 0.05, v.d + 0.05];
  return { Lmin, Lmax, dmin, dmax, lo: deg(Math.acos(dmax / Lmin)), hi: deg(Math.acos(dmin / Lmax)) };
};
const journey = (v: V) => {
  const pr = Math.hypot(v.d1!, v.d2!);
  const qpr = deg(Math.atan(v.d2! / v.d1!));
  return { pr, qpr, bearing: v.brg! + qpr };
};

function higher(rng: Rng, level: V['level'], name: string): V {
  const base: V = { level, tier: 'H', name, hyp: 0, angle: 0, adj2: 0, opp2: 0, L: 0, d: 0, rule: [70, 80], dist: 0, back: 0, elev: 0, thing: '' };
  if (level === 'foundational') return { ...base, angle: rng.pick([30, 45, 60]), hyp: 2 * rng.int(2, 9) };
  if (level === 'core') {
    for (let tries = 0; tries < 100; tries++) {
      const v = { ...base, brg: rng.int(2, 25) * 10, d1: rng.int(5, 20), d2: rng.int(4, 18) };
      const j = journey(v);
      if (v.d1 === v.d2 || v.brg + 90 >= 360 || j.bearing >= 355) continue;
      if (/\.0$/.test(roundFloatSf(j.pr, 3))) continue;
      roundFloatDp(j.bearing, 0); // rejects a bearing on a rounding boundary
      return v;
    }
    return reject('no tidy journey');
  }
  for (let tries = 0; tries < 200; tries++) {
    const v = { ...base, L: rng.int(35, 90) / 10, d: rng.int(8, 30) / 10, rule: [rng.pick([65, 70]), rng.pick([75, 80])] as [number, number] };
    const b = bounds(v);
    const far = (x: number) => Math.abs(x - v.rule[0]) > 0.3 && Math.abs(x - v.rule[1]) > 0.3;
    // Mostly near the rule, so the bounds decide the answer.
    if (b.lo < v.rule[0] - 6 || b.hi > v.rule[1] + 6 || !far(b.lo) || !far(b.hi)) continue;
    if (/\.0$/.test(roundFloatDp(b.lo, 1)) || /\.0$/.test(roundFloatDp(b.hi, 1))) continue;
    return v;
  }
  return reject('no ladder near the rule');
}

function renderH(v: V): QuestionContent {
  if (v.level === 'foundational') {
    const a = rad(v.angle);
    return {
      stem: [
        text('ABC is a right-angled triangle.'),
        diagram({
          type: 'figure',
          points: { A: [0, 0], B: [v.hyp * Math.cos(a), 0], C: [v.hyp * Math.cos(a), v.hyp * Math.sin(a)] },
          segments: [['A', 'B'], ['B', 'C'], ['C', 'A']],
          rightAngles: [{ at: 'B', from: 'A', to: 'C' }],
          angles: [{ at: 'A', from: 'B', to: 'C', text: `${v.angle}°` }],
          edgeLabels: [{ a: 'A', b: 'C', text: `${v.hyp} cm` }],
          notAccurate: true,
        }),
      ],
      parts: [
        part('a', 2, text('Work out the exact length of BC.'), text('Give your answer in its simplest form.')),
        part('b', 2, text('Work out the exact perimeter of triangle ABC.'), text('Give your answer in the form $a + b\\sqrt{c}$, where $a$, $b$ and $c$ are integers.')),
      ],
    };
  }
  if (v.level === 'core') {
    const t1 = rad(v.brg!);
    const t2 = rad(v.brg! + 90);
    const Q: [number, number] = [v.d1! * Math.sin(t1), v.d1! * Math.cos(t1)];
    const R: [number, number] = [Q[0] + v.d2! * Math.sin(t2), Q[1] + v.d2! * Math.cos(t2)];
    return {
      stem: [
        ...lines(`A ship sails ${v.d1} km from a port P on a bearing of ${pad3(v.brg!)}° to a buoy Q.`, `The ship then sails ${v.d2} km on a bearing of ${pad3(v.brg! + 90)}° to a lighthouse R.`),
        diagram({
          type: 'figure',
          points: { P: [0, 0], Q, R, N: [0, Math.max(v.d1!, v.d2!) * 0.45] },
          segments: [['P', 'Q'], ['Q', 'R'], ['P', 'N']],
          dashed: [['P', 'R']],
          edgeLabels: [{ a: 'P', b: 'Q', text: `${v.d1} km` }, { a: 'Q', b: 'R', text: `${v.d2} km` }],
          notAccurate: true,
        }),
      ],
      parts: [
        part('a', 2, text('Work out the distance PR.'), text('Give your answer correct to 3 significant figures.')),
        part('b', 3, text('Work out the bearing of R from P.'), text('Give your answer correct to the nearest degree.')),
      ],
    };
  }
  return {
    stem: lines(
      `${v.name} leans a ladder against a vertical wall. The foot of the ladder is on horizontal ground.`,
      `The length of the ladder is ${v.L} m, correct to 1 decimal place.`,
      `The foot of the ladder is ${v.d} m from the bottom of the wall, correct to 1 decimal place.`,
      `For the ladder to be safe, the angle between the ladder and the ground must be between ${v.rule[0]}° and ${v.rule[1]}°.`,
    ),
    parts: [single(5, text(`Can ${v.name} be sure that the ladder is safe?`), text('You must show all your working.'))],
  };
}

function exactSides(v: V) {
  const k = v.hyp / 2;
  const e = EXACT[v.angle];
  return { k, opp: e.sin, adj: e.cos };
}

function answerH(v: V): string[] {
  if (v.level === 'foundational') {
    const { k, opp, adj } = exactSides(v);
    const rational = 2 * k + (opp[1] === 1 ? k : 0) + (adj[1] === 1 ? k : 0);
    const surdCoef = (opp[1] > 1 ? k : 0) + (adj[1] > 1 ? k : 0);
    const b = opp[1] > 1 ? opp[1] : adj[1];
    return [opp[1] === 1 ? `${k} cm` : `$${surdLen(k, opp[1])}$ cm`, `$${rational} + ${surdCoef}\\sqrt{${b}}$ cm`];
  }
  if (v.level === 'core') {
    const j = journey(v);
    return [`${roundFloatSf(j.pr, 3)} km`, `${pad3(Number(roundFloatDp(j.bearing, 0)))}°`];
  }
  const b = bounds(v);
  const sure = b.lo > v.rule[0] && b.hi < v.rule[1];
  return [`${sure ? 'Yes' : 'No'}: the angle could be anywhere from ${roundFloatDp(b.lo, 1)}° to ${roundFloatDp(b.hi, 1)}°, which is ${sure ? 'all' : 'not all'} between ${v.rule[0]}° and ${v.rule[1]}°`];
}

function schemeH(v: V): MarkStep[][] {
  if (v.level === 'foundational') {
    const { k, opp, adj } = exactSides(v);
    const word = (x: [number, number]) => (x[1] === 1 ? '\\frac{1}{2}' : `\\frac{\\sqrt{${x[1]}}}{2}`);
    const [ans1, ans2] = answerH(v);
    return [
      [step('M1', `$BC = ${v.hyp} \\times \\sin ${v.angle}° = ${v.hyp} \\times ${word(opp)}$`, `Use the exact value of sin ${v.angle}°.`), step('A1', ans1, opp[1] === 1 ? 'sin 30° is exactly a half, so BC is a whole number.' : 'Leave the surd in: “exact” means no rounding.')],
      [step('M1', `$AB = ${v.hyp} \\times \\cos ${v.angle}° = ${v.hyp} \\times ${word(adj)} = ${surdLen(k, adj[1])}$`, `Use the exact value of cos ${v.angle}°.`), step('A1', `$${v.hyp} + ${surdLen(k, opp[1])} + ${surdLen(k, adj[1])}$ = ${ans2.replace(' cm', '')} cm`, 'Collect the whole numbers and the surds separately.')],
    ];
  }
  if (v.level === 'core') {
    const j = journey(v);
    return [
      [
        step('M1', `Angle PQR = 90°, so $PR^2 = ${v.d1}^2 + ${v.d2}^2 = ${v.d1! ** 2 + v.d2! ** 2}$`, `The bearings ${pad3(v.brg!)}° and ${pad3(v.brg! + 90)}° differ by 90°, so the ship turns through a right angle at Q.`),
        step('A1', `PR = ${roundFloatSf(j.pr, 3)} km`, 'Square root and round to 3 significant figures.'),
      ],
      [
        step('M1', `$\\tan QPR = \\frac{${v.d2}}{${v.d1}}$`, 'In the right-angled triangle, QR is opposite the angle at P and PQ is adjacent.'),
        step('A1', `Angle QPR = ${t4(j.qpr)}°`, 'Use the inverse tangent. Keep the unrounded value.'),
        step('B1', `${v.brg} + ${t4(j.qpr)} = ${pad3(Number(roundFloatDp(j.bearing, 0)))}°`, 'R is clockwise from Q as seen from P, so add the angle to the first bearing. Bearings have 3 figures.'),
      ],
    ];
  }
  const b = bounds(v);
  const sure = b.lo > v.rule[0] && b.hi < v.rule[1];
  const [lo, hi] = [roundFloatDp(b.lo, 1), roundFloatDp(b.hi, 1)];
  const f2 = (x: number) => x.toFixed(2);
  return [
    [
      step('B1', `Ladder: ${f2(b.Lmin)} m to ${f2(b.Lmax)} m; distance: ${f2(b.dmin)} m to ${f2(b.dmax)} m`, 'Each length could be up to half of 0.1 m either side of the value given.'),
      step('M1', `Largest angle: $\\cos^{-1}\\left(\\frac{${f2(b.dmin)}}{${f2(b.Lmax)}}\\right)$`, 'The angle is largest when the foot is nearest the wall and the ladder is longest.'),
      step('M1', `Smallest angle: $\\cos^{-1}\\left(\\frac{${f2(b.dmax)}}{${f2(b.Lmin)}}\\right)$`, 'The angle is smallest when the foot is furthest away and the ladder is shortest.'),
      step('A1', `${lo}° and ${hi}°`, 'Both bounds for the angle.'),
      step('C1', sure ? `Both are between ${v.rule[0]}° and ${v.rule[1]}°, so yes, the ladder is certainly safe` : `${b.lo < v.rule[0] ? `${lo}° is less than ${v.rule[0]}°` : `${hi}° is more than ${v.rule[1]}°`}, so ${v.name} cannot be sure the ladder is safe`, 'Compare BOTH bounds with the rule and write a conclusion.'),
    ],
  ];
}

function checkH(v: V, ans: string[]): string[] {
  const nums = (t: string) => (t.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  const p: string[] = [];
  if (v.level === 'foundational') {
    // Compare the surd answers with the decimal sides from the calculator functions.
    const value = (t: string) => {
      const m = t.match(/(?:(\d+) \+ )?(\d*)(?:\\sqrt\{(\d+)\})?/);
      return Number(m?.[1] ?? 0) + Number(m?.[2] || 1) * (m?.[3] ? Math.sqrt(Number(m[3])) : 1);
    };
    const bc = v.hyp * Math.sin(rad(v.angle));
    const ab = Math.sqrt(v.hyp ** 2 - bc ** 2); // Pythagoras
    if (Math.abs(value(ans[0].replace(/\$/g, '')) - bc) > 1e-9) p.push('BC');
    if (Math.abs(value(ans[1].replace(/\$/g, '')) - (v.hyp + bc + ab)) > 1e-9) p.push('perimeter');
    return p;
  }
  if (v.level === 'core') {
    // Coordinates east/north of P, then the bearing from atan2.
    const [t1, t2] = [rad(v.brg!), rad(v.brg! + 90)];
    const x = v.d1! * Math.sin(t1) + v.d2! * Math.sin(t2);
    const y = v.d1! * Math.cos(t1) + v.d2! * Math.cos(t2);
    const brg = (deg(Math.atan2(x, y)) + 360) % 360;
    if (Math.abs(nums(ans[0])[0] - Math.hypot(x, y)) > 0.5 * 10 ** (Math.floor(Math.log10(Math.hypot(x, y))) - 2) + 1e-9) p.push('PR');
    if (nums(ans[1])[0] !== Math.round(brg)) p.push('bearing');
    return p;
  }
  // Sample the whole rectangle of possible lengths for the extreme angles.
  let lo = 90;
  let hi = 0;
  for (let i = 0; i <= 20; i++)
    for (let j = 0; j <= 20; j++) {
      const L = v.L - 0.05 + i * 0.005;
      const d = v.d - 0.05 + j * 0.005;
      const a = 90 - deg(Math.asin(d / L));
      lo = Math.min(lo, a);
      hi = Math.max(hi, a);
    }
  const sure = lo > v.rule[0] && hi < v.rule[1];
  if (!ans[0].startsWith(sure ? 'Yes' : 'No')) p.push('decision');
  if (Math.abs(nums(ans[0])[0] - lo) > 0.05 + 1e-9 || Math.abs(nums(ans[0])[1] - hi) > 0.05 + 1e-9) p.push('bounds');
  return p;
}
