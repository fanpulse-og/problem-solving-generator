import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { clock, dec, ensure, frac } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on November 2022 3F Q19 (Carly cycles to her friend's house, stays,
 * then cycles home: read the graph, then work out a speed in km/h). The
 * examiner report says students misread the axis scales and forgot to change
 * minutes to hours, so every reading here sits on a grid line and the notes
 * spell out the time conversion.
 *
 * Higher stays with distance–time graphs but asks harder things (speed–time
 * graphs have their own topic, alg-velocity-time): when two people travelling
 * towards each other pass, with one journey drawn and the other described;
 * the speed for the last part of a journey from the average speed including
 * a stop; and, on a curved graph, an average speed from a chord and a speed
 * at an instant from a tangent (A15: the gradient of a curve as a rate).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  h?: HV; // Higher only
  name: string;
  other: string;
  mode: number; // 0 cycles, 1 walks
  start: number; // minutes after midnight
  t1: number; // minutes out
  d: number; // km (may be a half)
  stay: number;
  t3: number; // minutes back
  at: number; // foundational: minutes after the start for the reading
  late: number; // stretch: brother leaves this many minutes after the start
  vb: number; // stretch: brother's speed km/h
}

const MODES = [
  { verb: 'cycles', went: 'cycled', place: 'the sports centre', speeds: [10, 12, 15, 16, 18, 20], dStep: 1 },
  { verb: 'walks', went: 'walked', place: 'the library', speeds: [3, 4, 5, 6], dStep: 0.5 },
];

/** The distance as an exact rational (it may be a half). */
const dQ = (v: V) => Q.of(Math.round(v.d * 2), 2);
const speed = (km: number, min: number) => Q.of(Math.round(km * 2) * 60, 2 * min);

export default defineTemplate<V>({
  id: 'alg-travel-graph',
  title: 'Travel graphs',
  strand: 'Algebra',
  subtopic: 'Straight-line graphs',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { core: 'decide', stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    if (tier === 'H') return generateHigher(rng, level);
    const [name, other] = names(rng, 2);
    const mode = rng.int(0, 1);
    const M = MODES[mode];
    // Pick from the combinations that land on grid lines, rather than retrying.
    const outs: [number, number][] = [];
    for (const sp of M.speeds)
      for (let t = 10; t <= (mode === 0 ? 40 : 60); t += 5) {
        const dd = (sp * t) / 60;
        if (Number.isInteger(dd / M.dStep) && dd >= (mode === 0 ? 3 : 1.5)) outs.push([sp, t]);
      }
    const [v1, t1] = rng.pick(outs);
    const d = (v1 * t1) / 60;
    const backs = M.speeds.map((sp) => (d / sp) * 60).filter((t) => Number.isInteger(t) && t % 5 === 0 && t !== t1);
    ensure(backs.length > 0, 'a return time on a grid line');
    const t3 = rng.pick(backs);
    const stay = rng.step(10, 40, 5);
    ensure(t1 + stay + t3 <= 120, 'fits on the graph');
    const start = rng.step(7 * 60, 15 * 60, 10);
    const v: V = { level, tier, name, other, mode, start, t1, d, stay, t3, at: 0, late: 0, vb: 0 };
    if (level === 'foundational') {
      const ats = Array.from({ length: t1 / 5 - 1 }, (_, i) => (i + 1) * 5).filter((t) => Number.isInteger(((v1 * t) / 60) / M.dStep));
      ensure(ats.length > 0, 'a readable point on the way out');
      v.at = rng.pick(ats);
    }
    if (level === 'stretch') {
      const opts: [number, number][] = [];
      for (let late = 5; late <= t1 + stay; late += 5)
        for (const vb of M.speeds.map((sp) => sp + (mode === 0 ? 4 : 1))) {
          const arrive = late + (d / vb) * 60;
          if (Number.isInteger(arrive) && arrive !== t1 + stay && Math.abs(arrive - (t1 + stay)) <= 20) opts.push([late, vb]);
        }
      ensure(opts.length > 0, 'a close call, in whole minutes');
      const [late, vb] = rng.pick(opts);
      Object.assign(v, { late, vb });
    }
    return v;
  },

  validate(v) {
    if (v.tier === 'H') return v.h ? [] : ['higher values'];
    return v.t1 > 0 && v.t3 > 0 ? [] : ['legs'];
  },

  render(v) {
    if (v.tier === 'H') return renderHigher(v);
    const M = MODES[v.mode];
    const T = v.t1 + v.stay + v.t3;
    const xMax = Math.ceil((T + 5) / 10) * 10;
    const yMax = Math.ceil(v.d + M.dStep * 2);
    const graph = diagram({
      type: 'grid',
      x: [0, xMax],
      y: [0, yMax],
      xStep: 5,
      yStep: M.dStep,
      xLabelEvery: xMax > 60 ? 20 : 10,
      yLabelEvery: yMax > 8 ? 2 : 1,
      xClock: v.start,
      xLabel: 'Time of day',
      yLabel: 'Distance from home (km)',
      paths: [{ points: [[0, 0], [v.t1, v.d], [v.t1 + v.stay, v.d], [T, 0]], dots: false }],
    });
    const intro = [text(`${v.name} ${M.verb} from home to ${M.place}.`), text(`${v.name} stays at ${M.place} for some time and then ${M.verb} home.`), text(`Here is the travel graph for ${v.name}’s journey.`), graph];
    if (v.level === 'foundational') {
      return {
        stem: intro,
        parts: [
          part('a', 1, text(`For how many minutes does ${v.name} stay at ${M.place}?`)),
          part('b', 1, text(`How far from home is ${v.name} at ${clock(v.start + v.at)}?`)),
          part('c', 2, text(`Work out ${v.name}’s average speed on the way to ${M.place}.`), text('Give your answer in kilometres per hour.')),
        ],
      };
    }
    if (v.level === 'core') {
      return { stem: intro, parts: [single(3, text(`Is ${v.name} faster on the way to ${M.place} or on the way home?`), text('You must show how you get your answer.'))] };
    }
    return {
      stem: [...intro, text(`${v.other} leaves ${v.name}’s home at ${clock(v.start + v.late)} and ${M.verb} to ${M.place} at an average speed of ${v.vb} km/h.`)],
      parts: [single(4, text(`Does ${v.other} get to ${M.place} before ${v.name} leaves?`), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerHigher(v);
    const v1 = speed(v.d, v.t1);
    const v3 = speed(v.d, v.t3);
    if (v.level === 'foundational') return [{ text: `${v.stay} minutes` }, { text: `${dec(v1.mul(v.at).div(60))} km` }, { text: `${dec(v1)} km/h` }];
    if (v.level === 'core') return [{ text: `${v1.gt(v3) ? 'On the way there' : 'On the way home'}: ${dec(v1)} km/h there, ${dec(v3)} km/h home` }];
    const arrive = v.late + (v.d / v.vb) * 60;
    const leaves = v.t1 + v.stay;
    return [{ text: `${arrive < leaves ? 'Yes' : 'No'}: ${v.other} arrives at ${clock(v.start + arrive)} and ${v.name} leaves at ${clock(v.start + leaves)}` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeHigher(v);
    const M = MODES[v.mode];
    const v1 = speed(v.d, v.t1);
    const v3 = speed(v.d, v.t3);
    const sp = (t: number, s: Q) => [
      step('M1', `${dec(dQ(v))} km in ${t} minutes: ${dec(dQ(v))} ${DIV} ${t} ${TIMES} 60`, `${t} minutes is ${frac(Q.of(t, 60))} of an hour, so divide by ${t} and multiply by 60 (not just ${dec(dQ(v))} ÷ ${t}).`),
      step('A1', `${dec(s)} km/h`, 'Speed = distance ÷ time, with the time in HOURS.'),
    ];
    if (v.level === 'foundational') {
      return [
        [step('B1', `${clock(v.start + v.t1)} to ${clock(v.start + v.t1 + v.stay)} = ${v.stay} minutes`, 'The flat part of the graph: the distance is not changing.')],
        [step('B1', `${dec(v1.mul(v.at).div(60))} km`, `Go up from ${clock(v.start + v.at)} to the line, then across. Each small square up is ${M.dStep} km.`)],
        sp(v.t1, v1),
      ];
    }
    if (v.level === 'core') {
      const [a, b] = sp(v.t1, v1);
      return [[a, step('M1', `${dec(dQ(v))} ${DIV} ${v.t3} ${TIMES} 60 = ${dec(v3)} km/h`, 'Same for the way home.'), step('C1', `${v1.gt(v3) ? 'Faster on the way there' : 'Faster on the way home'} (${dec(v1)} km/h and ${dec(v3)} km/h)`, `Or compare the steepness: the steeper part of the graph is faster. ${b.note}`)]];
    }
    const travel = (v.d / v.vb) * 60;
    const arrive = v.late + travel;
    const leaves = v.t1 + v.stay;
    return [
      [
        step('P1', `${dec(dQ(v))} ${DIV} ${v.vb} ${TIMES} 60 = ${travel} minutes`, 'Time = distance ÷ speed gives hours; multiply by 60 for minutes.'),
        step('P1', `${clock(v.start + v.late)} + ${travel} minutes = ${clock(v.start + arrive)}`, `${v.other}’s arrival time.`),
        step('P1', `${v.name} leaves at ${clock(v.start + leaves)}`, 'Read the end of the flat section from the graph.'),
        step('C1', `${arrive < leaves ? 'Yes' : 'No'}, ${clock(v.start + arrive)} is ${arrive < leaves ? 'before' : 'after'} ${clock(v.start + leaves)}`, 'Compare the two times and conclude.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level !== 'foundational') return [];
    return [{ part: 2, value: Math.round((v.d / v.t1) * 1000) / 1000, say: `That is the distance per MINUTE. For km/h, change ${v.t1} minutes into hours first (÷ 60), or multiply your answer by 60.` }];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkHigher(v, answers);
    const p: string[] = [];
    // Gradients from the plotted points (km per minute × 60).
    const pts: [number, number][] = [[0, 0], [v.t1, v.d], [v.t1 + v.stay, v.d], [v.t1 + v.stay + v.t3, 0]];
    const grad = (i: number) => Math.abs((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0])) * 60;
    if (v.level === 'foundational') {
      if (answers[0].text !== `${pts[2][0] - pts[1][0]} minutes`) p.push('stay');
      const dist = (pts[1][1] / pts[1][0]) * v.at;
      if (Math.abs(parseFloat(answers[1].text) - dist) > 1e-9) p.push('reading');
      if (Math.abs(parseFloat(answers[2].text) - grad(0)) > 1e-9) p.push('speed');
      return p;
    }
    if (v.level === 'core') {
      if (answers[0].text.startsWith('On the way there') !== grad(0) > grad(2)) p.push('faster');
      return p;
    }
    // Brother's line: distance = vb × (t − late)/60; does it reach d before Carly leaves?
    const reach = v.late + (v.d * 60) / v.vb;
    if (answers[0].text.startsWith('Yes') !== reach < pts[2][0]) p.push('decision');
    return p;
  },

  key: (v) => `${v.h ? `H|${JSON.stringify(v.h)}|` : ''}${v.mode}|${v.start}|${v.t1}|${v.d}|${v.stay}|${v.t3}|${v.at}|${v.late}|${v.vb}`,
});

// ---------------------------------------------------------------- Higher: harder distance–time graphs

/** Higher values: a different kind of question at each level. */
type HV =
  | { kind: 'meet'; from: string; to: string; d: number; vA: number; vB: number; late: number }
  | { kind: 'last'; place: string; v1: number; m1: number; stop: number; D: number; S: number; v3: number; m3: number }
  | { kind: 'curve'; ctx: number; up: boolean; k: number; a1: number; a2: number; a: number };

const PATHS: [string, string][] = [
  ['the station', 'the lake'],
  ['the school', 'the sports centre'],
  ['the library', 'the beach'],
  ['the park', 'the castle'],
];
const CYCLE = [10, 12, 15, 16, 18, 20];

/** Two cyclists heading towards each other on a path: every crossing lands on grid lines. */
const MEETS = (() => {
  const out: { d: number; vA: number; vB: number; late: number }[] = [];
  for (let d = 6; d <= 20; d++)
    for (const vA of CYCLE)
      for (const vB of CYCLE) {
        const tA = (60 * d) / vA;
        const tB = (60 * d) / vB;
        if (vA === vB || !Number.isInteger(tA) || !Number.isInteger(tB) || tA % 5 || tB % 5 || tA > 110) continue;
        for (let late = 0; late <= 30 && late + tB <= 110; late += 5) {
          const tm = (60 * d + vB * late) / (vA + vB);
          const x = (vA * tm) / 60;
          if (Number.isInteger(tm) && tm % 5 === 0 && tm > late && tm < tA && tm < late + tB && Number.isInteger(x) && x > 0 && x < d) out.push({ d, vA, vB, late });
        }
      }
  return out;
})();

const DESTS = ['the airport', 'the coast', 'the city centre'];
const SPEEDS = [40, 45, 48, 50, 60, 64, 72, 80];

/** A drive with a break: the first part is drawn; the average speed gives the speed for the rest. */
const LASTS = (() => {
  const out: { v1: number; m1: number; stop: number; v3: number; m3: number; D: number; S: number }[] = [];
  for (const v1 of SPEEDS)
    for (let m1 = 20; m1 <= 60; m1 += 10) {
      const d1 = (v1 * m1) / 60;
      if (!Number.isInteger(d1) || d1 < 10) continue;
      for (const stop of [10, 20, 30])
        for (const v3 of SPEEDS)
          for (let m3 = 20; m3 <= 80; m3 += 5) {
            const d3 = (v3 * m3) / 60;
            const D = d1 + d3;
            const T = m1 + stop + m3;
            if (v3 === v1 || !Number.isInteger(d3) || D > 120 || T > 180 || (60 * D) % T || d1 % (D > 60 ? 10 : 5)) continue;
            const S = (60 * D) / T;
            // Neither speed may equal the average, or the answer could be guessed.
            if (S !== v3 && S !== v1) out.push({ v1, m1, stop, v3, m3, D, S });
          }
    }
  return out;
})();

const CURVES = [
  { intro: 'A train pulls away from a station.', who: 'the train', up: true, ks: [1, 2] },
  { intro: 'A ball rolls down a long slope, starting from rest.', who: 'the ball', up: true, ks: [1] },
  { intro: 'A car brakes and comes to a stop.', who: 'the car', up: false, ks: [1] },
  { intro: 'A train slows down and stops at a station.', who: 'the train', up: false, ks: [1, 2] },
];
/** Distance (m) after t seconds: speeding up from rest, or slowing to a stop at 10 seconds. */
const curveAt = (h: { up: boolean; k: number }, t: number) => (h.up ? h.k * t * t : h.k * (20 * t - t * t));
const tangentSpeed = (h: { up: boolean; k: number; a: number }) => (h.up ? 2 * h.k * h.a : 2 * h.k * (10 - h.a));
const tolerance = (s: number) => [Math.floor((9 * s) / 10), Math.ceil((11 * s) / 10)];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function generateHigher(rng: Rng, level: V['level']): V {
  const [name, other] = names(rng, 2);
  const start = rng.step(7 * 60, 15 * 60, 10);
  let h: HV;
  if (level === 'foundational') {
    const [from, to] = rng.pick(PATHS);
    h = { kind: 'meet', from, to, ...rng.pick(MEETS) };
  } else if (level === 'core') {
    h = { kind: 'last', place: rng.pick(DESTS), ...rng.pick(LASTS) };
  } else {
    const ctx = rng.int(0, CURVES.length - 1);
    const C = CURVES[ctx];
    const evens = [0, 2, 4, 6, 8, 10];
    const a1 = rng.pick(evens.slice(0, -1));
    const a2 = rng.pick(evens.filter((t) => t > a1));
    const a = rng.int(2, 8);
    ensure(a !== a1 && a !== a2, 'the tangent is not at an end of the chord');
    h = { kind: 'curve', ctx, up: C.up, k: rng.pick(C.ks), a1, a2, a };
  }
  return { level, tier: 'H', name, other, mode: 0, start, t1: 0, d: 0, stay: 0, t3: 0, at: 0, late: 0, vb: 0, h };
}

function renderHigher(v: V) {
  const h = v.h!;
  if (h.kind === 'meet') {
    const tA = (60 * h.d) / h.vA;
    const end = Math.max(tA, h.late + (60 * h.d) / h.vB);
    const xMax = Math.ceil((end + 5) / 10) * 10;
    const graph = diagram({
      type: 'grid',
      x: [0, xMax],
      y: [0, h.d + 1],
      xStep: 5,
      yStep: 1,
      xLabelEvery: xMax > 60 ? 20 : 10,
      yLabelEvery: h.d > 10 ? 2 : 1,
      xClock: v.start,
      xLabel: 'Time of day',
      yLabel: `Distance from ${h.from} (km)`,
      paths: [{ points: [[0, 0], [tA, h.d]], dots: false }],
    });
    return {
      stem: [
        text(`${v.name} cycles along a straight path from ${h.from} to ${h.to}, ${h.d} km away.`),
        text(`The graph shows ${v.name}’s journey.`),
        graph,
        text(`${v.other} leaves ${h.to} at ${clock(v.start + h.late)} and cycles along the same path towards ${h.from} at a constant speed of ${h.vB} km/h.`),
      ],
      parts: [part('a', 3, text(`At what time do ${v.name} and ${v.other} pass each other?`)), part('b', 1, text(`How far from ${h.from} are they when they pass?`))],
    };
  }
  if (h.kind === 'last') {
    const d1 = (h.v1 * h.m1) / 60;
    const T = h.m1 + h.stop + h.m3;
    const yStep = h.D > 60 ? 10 : 5;
    const xMax = Math.ceil((T + 10) / 20) * 20;
    const graph = diagram({
      type: 'grid',
      x: [0, xMax],
      y: [0, Math.ceil(h.D / yStep) * yStep + yStep],
      xStep: 10,
      yStep,
      xLabelEvery: 20,
      yLabelEvery: 2 * yStep,
      xClock: v.start,
      xLabel: 'Time of day',
      yLabel: 'Distance from home (km)',
      paths: [{ points: [[0, 0], [h.m1, d1], [h.m1 + h.stop, d1]], dots: false }],
    });
    return {
      stem: [
        text(`${v.name} drives from home to ${h.place}.`),
        text('The travel graph shows the first part of the journey, including a stop for a break.'),
        graph,
        text(`${v.name} then drives the rest of the way to ${h.place} at a constant speed.`),
        text(`${cap(h.place)} is ${h.D} km from ${v.name}’s home.`),
        text(`${v.name}’s average speed for the whole journey, including the break, is ${h.S} km/h.`),
      ],
      parts: [single(4, text(`Work out ${v.name}’s speed for the last part of the journey.`), text('Give your answer in kilometres per hour.'))],
    };
  }
  const C = CURVES[h.ctx];
  const points = Array.from({ length: 41 }, (_, i) => [i / 4, curveAt(h, i / 4)] as [number, number]);
  const graph = diagram({
    type: 'grid',
    x: [0, 10],
    y: [0, 100 * h.k],
    xStep: 1,
    yStep: 4 * h.k,
    xLabelEvery: 1,
    yLabelEvery: 20 * h.k,
    xLabel: 'Time (seconds)',
    yLabel: 'Distance (metres)',
    paths: [{ points, dots: false }],
  });
  return {
    stem: [text(C.intro), text(`The graph shows the distance ${C.who} travels in 10 seconds.`), graph],
    parts: [
      part('a', 2, text(`Work out the average speed of ${C.who} between ${h.a1} seconds and ${h.a2} seconds.`)),
      part('b', 3, text(`Estimate the speed of ${C.who} at ${h.a} seconds.`)),
      part('c', 1, text(`Is ${C.who} speeding up or slowing down?`), text('Give a reason for your answer.')),
    ],
  };
}

function answerHigher(v: V) {
  const h = v.h!;
  if (h.kind === 'meet') {
    const tm = (60 * h.d + h.vB * h.late) / (h.vA + h.vB);
    return [{ text: clock(v.start + tm) }, { text: `${(h.vA * tm) / 60} km` }];
  }
  if (h.kind === 'last') return [{ text: `${h.v3} km/h` }];
  const s = tangentSpeed(h);
  const [lo, hi] = tolerance(s);
  return [
    { text: `${dec(Q.of(curveAt(h, h.a2) - curveAt(h, h.a1), h.a2 - h.a1))} m/s` },
    { text: `${s} m/s (accept ${lo} to ${hi})` },
    { text: h.up ? 'Speeding up: the graph gets steeper' : 'Slowing down: the graph gets less steep' },
  ];
}

function schemeHigher(v: V) {
  const h = v.h!;
  if (h.kind === 'meet') {
    const tB = (60 * h.d) / h.vB;
    const tm = (60 * h.d + h.vB * h.late) / (h.vA + h.vB);
    return [
      [
        step('P1', `${v.other} takes ${h.d} ${DIV} ${h.vB} ${TIMES} 60 = ${tB} minutes`, 'Time = distance ÷ speed gives hours; multiply by 60 for minutes.'),
        step('P1', `${v.other}’s line goes from ${h.d} km at ${clock(v.start + h.late)} down to 0 km at ${clock(v.start + h.late + tB)}`, `${v.other} starts ${h.d} km from ${h.from} and ends there, so the line slopes down.`),
        step('A1', clock(v.start + tm), 'They pass where the two lines cross: the same place at the same time.'),
      ],
      [step('B1', `${(h.vA * tm) / 60} km`, `Read across from the crossing to the distance axis. Check: ${v.name} has cycled for ${tm} minutes at ${h.vA} km/h.`)],
    ];
  }
  if (h.kind === 'last') {
    const d1 = (h.v1 * h.m1) / 60;
    const T = h.m1 + h.stop + h.m3;
    return [
      [
        step('P1', `Total time = ${h.D} ${DIV} ${h.S} ${TIMES} 60 = ${T} minutes`, 'The average speed includes the break, so it uses the total time from leaving home to arriving.'),
        step('P1', `Time left = ${T} − ${h.m1 + h.stop} = ${h.m3} minutes`, `The break ends at ${clock(v.start + h.m1 + h.stop)}: read it from the graph.`),
        step('P1', `Distance left = ${h.D} − ${d1} = ${h.D - d1} km`, `${v.name} had driven ${d1} km before the break.`),
        step('A1', `${h.D - d1} ${DIV} ${h.m3} ${TIMES} 60 = ${h.v3} km/h`, `Check: ${h.D} km in ${T} minutes is ${h.S} km/h.`),
      ],
    ];
  }
  const C = CURVES[h.ctx];
  const s = tangentSpeed(h);
  const [lo, hi] = tolerance(s);
  const [y1, y2] = [curveAt(h, h.a1), curveAt(h, h.a2)];
  const ya = curveAt(h, h.a);
  return [
    [
      step('M1', `(${y2} − ${y1}) ${DIV} (${h.a2} − ${h.a1})`, 'Average speed = distance ÷ time: the gradient of the straight line joining the two points on the curve.'),
      step('A1', `${dec(Q.of(y2 - y1, h.a2 - h.a1))} m/s`, 'Read the distances where the curve crosses grid lines.'),
    ],
    [
      step('M1', `A tangent drawn to the curve at ${h.a} seconds`, 'A straight line that just touches the curve at that point, without cutting across it.'),
      step('M1', 'Gradient of the tangent = change in distance ÷ change in time', `For example, the tangent goes through (${h.a - 1}, ${ya - s}) and (${h.a + 1}, ${ya + s}).`),
      step('A1', `${s} m/s`, `Accept ${lo} to ${hi}: a tangent drawn by eye is never exact, which is why this is an estimate.`),
    ],
    [step('B1', h.up ? 'Speeding up: the graph gets steeper' : 'Slowing down: the graph gets less steep', h.up ? `The gradient is the speed, and it grows as time goes on.` : `The gradient is the speed: it falls to 0 at 10 seconds, when ${C.who} stops.`)],
  ];
}

function checkHigher(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const h = v.h!;
  const num = (s: string) => parseFloat(s);
  if (h.kind === 'meet') {
    // Step through the minutes until the two positions agree.
    const tA = (60 * h.d) / h.vA;
    let hit = -1;
    for (let t = h.late; t <= tA; t++) if (Q.of(h.vA * t, 60).eq(Q.of(h.d).sub(Q.of(h.vB * (t - h.late), 60)))) hit = t;
    if (hit < 0 || answers[0].text !== clock(v.start + hit)) p.push('meeting time');
    else if (num(answers[1].text) !== (h.d * hit) / tA) p.push('meeting place');
    return p;
  }
  if (h.kind === 'last') {
    // Try every whole-number speed for the last part and keep the ones that give the stated average.
    const d1 = (h.v1 * h.m1) / 60;
    const hits = Array.from({ length: 200 }, (_, i) => i + 1).filter((sp) => Q.of(60 * h.D).div(Q.of(h.m1 + h.stop).add(Q.of(60 * (h.D - d1), sp))).eq(Q.of(h.S)));
    if (hits.length !== 1 || num(answers[0].text) !== hits[0]) p.push('last speed');
    return p;
  }
  // Read the plotted curve: a chord, then a tiny symmetric chord for the tangent (exact for a parabola).
  const at = (t: number) => curveAt(h, t);
  if (Math.abs(num(answers[0].text) - (at(h.a2) - at(h.a1)) / (h.a2 - h.a1)) > 1e-9) p.push('chord');
  if (Math.abs(num(answers[1].text) - (at(h.a + 0.25) - at(h.a - 0.25)) / 0.5) > 1e-9) p.push('tangent');
  if (answers[2].text.startsWith('Speeding') !== at(10) - at(9.75) > at(0.25) - at(0)) p.push('speeding up');
  return p;
}
