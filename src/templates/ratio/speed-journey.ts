import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { clock, dec, ensure, frac, hoursMinutes, reject, roundDp } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 23 2H Q8 (90 km/h in m/s), Set 22 2H Q18 (average speeds
 * of two journeys) and the time questions in the Foundation papers. Core asks
 * for an arrival time; stretch combines two stages into one average speed.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  name: string;
  other?: string; // KS3 core / stretch: a second person
  mode: (typeof MODES)[number];
  speed: number; // foundational/core: average speed
  minutes: number; // foundational (a) / core: travel time in minutes
  minutes2: number; // foundational (b)
  start: number; // core: minutes after midnight
  stop: number; // core: minutes stopped
  // stretch: two stages
  s1: number;
  t1: number;
  s2: number;
  t2: number;
  // KS3 stretch: km/h against m/s
  kmh?: number;
  ms?: number;
  // H core: there and back; H stretch: second stage from the overall average
  d?: number;
  avg?: number;
}

const MODES = [
  { verb: 'cycles', noun: 'bike ride', unit: 'km', speedUnit: 'km/h', lo: 12, hi: 24 },
  { verb: 'drives', noun: 'car journey', unit: 'miles', speedUnit: 'mph', lo: 30, hi: 65 },
  { verb: 'travels by train', noun: 'train journey', unit: 'km', speedUnit: 'km/h', lo: 60, hi: 120 },
  { verb: 'walks', noun: 'walk', unit: 'km', speedUnit: 'km/h', lo: 3, hi: 6 },
] as const;

const dist = (speed: number, minutes: number) => Q.of(speed * minutes, 60);

export default defineTemplate<V>({
  id: 'ratio-speed-journey',
  title: 'Speed, distance and time journeys',
  strand: 'Ratio & Proportion',
  subtopic: 'Compound measures & best buys',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'KS3') return ks3Generate(rng, level, calc);
    if (tier === 'H') return higherGenerate(rng, level, calc);
    const [name] = names(rng, 1);
    const mode = rng.pick(MODES);
    const friendly = calc === 'non-calc';
    const base: V = { level, tier, name, mode, speed: 0, minutes: 0, minutes2: 0, start: 0, stop: 0, s1: 0, t1: 0, s2: 0, t2: 0 };
    const minuteStep = friendly ? 15 : 5;
    // Stretch retries its numbers in place (the first try draws exactly as before, so old links that worked first time are unchanged).
    if (level === 'stretch' && friendly) {
      for (let tries = 0; tries < 80; tries++) {
        // Non-calculator: whole-number average built first, then split into two stages.
        const avg = rng.int(mode.lo, mode.hi);
        const T = rng.pick([120, 180, 240]);
        const t1 = rng.step(30, T - 30, 15);
        const t2 = T - t1;
        const s1 = rng.int(mode.lo, mode.hi);
        if (t1 === t2 || s1 === avg) continue; // different times and speeds
        if (!dist(s1, t1).isInt()) continue; // stage 1 distance whole
        const d2 = dist(avg, T).sub(dist(s1, t1));
        const s2q = d2.mul(60).div(t2);
        if (!(s2q.isInt() && s2q.toInt() >= mode.lo && s2q.toInt() <= mode.hi)) continue; // stage 2 speed realistic and whole
        return { ...base, s1, t1, s2: s2q.toInt(), t2 };
      }
      reject('no realistic two-stage journey');
    }
    if (level === 'stretch') {
      for (let tries = 0; tries < 80; tries++) {
        const s1 = rng.int(mode.lo, mode.hi);
        const s2 = rng.int(mode.lo, mode.hi);
        const t1 = rng.step(20, 150, minuteStep);
        const t2 = rng.step(20, 150, minuteStep);
        if (s1 === s2) continue; // different speeds
        if (t1 === t2) continue; // different times, so averaging the two speeds gives the wrong answer
        const v = { ...base, s1, t1, s2, t2 };
        if (!(dist(s1, t1).isInt() && dist(s2, t2).isInt())) continue; // whole-number distances
        const avg = dist(s1, t1).add(dist(s2, t2)).div(Q.of(t1 + t2, 60));
        if (!(avg.terminatesWithin(1) || Math.abs(avg.mul(10).sub(Q.of(avg.mul(10).floor())).toNumber() - 0.5) > 0.01)) continue; // not a rounding boundary
        if (!avg.terminatesWithin(1) && roundDp(avg, 1).endsWith('.0')) continue; // avoid answers like 45.0
        return v;
      }
      reject('no two-stage journey with a tidy average');
    }
    const speed = rng.int(mode.lo, mode.hi);
    const minutes = rng.step(30, 240, minuteStep);
    ensure(dist(speed, minutes).isInt(), 'whole-number distance');
    if (level === 'foundational') {
      const minutes2 = rng.step(30, 240, minuteStep);
      ensure(minutes2 !== minutes && dist(speed, minutes2).isInt(), 'second distance whole');
      return { ...base, speed, minutes, minutes2 };
    }
    const start = rng.step(7 * 60, 15 * 60, 5);
    const stop = rng.step(10, 45, 5);
    return { ...base, speed, minutes, start, stop };
  },

  validate(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherValidate(v);
    const p: string[] = [];
    if (v.level !== 'stretch' && v.speed <= 0) p.push('speed');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3') return ks3Render(v);
    if (v.tier === 'H') return higherRender(v);
    const { mode, name } = v;
    if (v.level === 'foundational') {
      return {
        stem: [text(`${name} ${mode.verb} ${dec(dist(v.speed, v.minutes))} ${mode.unit} in ${hoursMinutes(v.minutes)}.`)],
        parts: [
          part('a', 2, text(`Work out ${name}’s average speed in ${mode.speedUnit}.`)),
          part('b', 2, text(`${name} ${mode.verb} ${dec(dist(v.speed, v.minutes2))} ${mode.unit} at the same average speed.`), text('How long does this take?'), text('Give your answer in hours and minutes.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(
          `${name} ${mode.verb} ${dec(dist(v.speed, v.minutes))} ${mode.unit}.`,
          `${name}’s average speed while moving is ${v.speed} ${mode.speedUnit}.`,
          `${name} sets off at ${clock(v.start)} and stops for a break of ${v.stop} minutes on the way.`,
        ),
        parts: [single(3, text(`At what time does ${name} arrive?`))],
      };
    }
    return {
      stem: lines(
        `${name} goes on a ${mode.noun} in two stages.`,
        `Stage 1: ${name} travels ${dec(dist(v.s1, v.t1))} ${mode.unit} in ${hoursMinutes(v.t1)}.`,
        `Stage 2: ${name} travels for ${hoursMinutes(v.t2)} at an average speed of ${v.s2} ${mode.speedUnit}.`,
      ),
      parts: [
        single(
          4,
          text(`Work out ${name}’s average speed for the whole ${mode.noun}.`),
          ...(dist(v.s1, v.t1).add(dist(v.s2, v.t2)).div(Q.of(v.t1 + v.t2, 60)).terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')]),
        ),
      ],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherAnswer(v);
    const u = v.mode.speedUnit;
    if (v.level === 'foundational') return [{ text: `${v.speed} ${u}` }, { text: hoursMinutes(v.minutes2) }];
    if (v.level === 'core') return [{ text: clock(v.start + v.minutes + v.stop) }];
    const avg = dist(v.s1, v.t1).add(dist(v.s2, v.t2)).div(Q.of(v.t1 + v.t2, 60));
    return [{ text: `${avg.terminatesWithin(1) ? dec(avg) : roundDp(avg, 1)} ${u}` }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return ks3Scheme(v);
    if (v.tier === 'H') return higherScheme(v);
    const { mode } = v;
    if (v.level === 'foundational') {
      const d1 = dist(v.speed, v.minutes);
      const d2 = dist(v.speed, v.minutes2);
      const h1 = Q.of(v.minutes, 60);
      return [
        [
          step('M1', `${hoursMinutes(v.minutes)} = ${h1.terminatesWithin(3) ? dec(h1) : `${v.minutes}/60`} hours, ${dec(d1)} ${DIV} ${h1.terminatesWithin(3) ? dec(h1) : `(${v.minutes}/60)`}`, 'Speed = distance ÷ time, with the time in hours.'),
          step('A1', `${v.speed} ${mode.speedUnit}`, 'Check it is sensible for this kind of journey.'),
        ],
        [
          step('M1', `${dec(d2)} ${DIV} ${v.speed} = ${Q.of(v.minutes2, 60).terminatesWithin(3) ? dec(Q.of(v.minutes2, 60)) : `${v.minutes2}/60`} hours`, 'Time = distance ÷ speed.'),
          step('A1', hoursMinutes(v.minutes2), 'Change the decimal part of the hours into minutes (× 60).'),
        ],
      ];
    }
    if (v.level === 'core') {
      const d = dist(v.speed, v.minutes);
      return [
        [
          step('P1', `${dec(d)} ${DIV} ${v.speed} = ${Q.of(v.minutes, 60).terminatesWithin(3) ? dec(Q.of(v.minutes, 60)) : `${v.minutes}/60`} hours = ${hoursMinutes(v.minutes)}`, 'Time = distance ÷ speed, then change to hours and minutes.'),
          step('P1', `${hoursMinutes(v.minutes)} + ${v.stop} minutes = ${hoursMinutes(v.minutes + v.stop)}`, 'Add on the break: the clock keeps going while stopped.'),
          step('A1', `${clock(v.start)} + ${hoursMinutes(v.minutes + v.stop)} = ${clock(v.start + v.minutes + v.stop)}`, 'Count on from the start time.'),
        ],
      ];
    }
    const d1 = dist(v.s1, v.t1);
    const d2 = dist(v.s2, v.t2);
    const total = d1.add(d2);
    const avg = total.div(Q.of(v.t1 + v.t2, 60));
    return [
      [
        step('P1', `Stage 2 distance = ${v.s2} ${TIMES} ${Q.of(v.t2, 60).terminatesWithin(3) ? dec(Q.of(v.t2, 60)) : `${v.t2}/60`} = ${dec(d2)} ${mode.unit}`, 'Distance = speed × time (time in hours).'),
        step('P1', `Total distance = ${dec(d1)} + ${dec(d2)} = ${dec(total)} ${mode.unit}`, 'Add the distances of both stages.'),
        step('P1', `Total time = ${hoursMinutes(v.t1 + v.t2)}${(v.t1 + v.t2) % 60 ? ` = ${Q.of(v.t1 + v.t2, 60).terminatesWithin(3) ? dec(Q.of(v.t1 + v.t2, 60)) : `${v.t1 + v.t2}/60`} hours` : ''}; ${dec(total)} ${DIV} ${Q.of(v.t1 + v.t2, 60).terminatesWithin(3) ? dec(Q.of(v.t1 + v.t2, 60)) : `(${v.t1 + v.t2}/60)`}`, 'Average speed = total distance ÷ total time. Don’t average the two speeds.'),
        step('A1', `${avg.terminatesWithin(1) ? dec(avg) : roundDp(avg, 1)} ${mode.speedUnit}`, avg.terminatesWithin(1) ? 'Give the units.' : 'Round to 1 decimal place.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return [];
    if (v.level === 'foundational') {
      const d = dist(v.speed, v.minutes).toNumber();
      const h = Math.floor(v.minutes2 / 60);
      const tenths = Math.round(((v.minutes2 / 60) % 1) * 100);
      return [
        { value: d / v.minutes, say: `That divides by the time in minutes. The speed is per hour, so change the time to hours first (${v.minutes} minutes = ${v.minutes} ÷ 60 hours).` },
        ...(h > 0 && tenths > 0 && tenths < 60 ? [{ part: 1, value: `${h} hours ${tenths} minutes`, say: `${h}.${String(tenths).padStart(2, '0')} hours is not ${h} hours ${tenths} minutes: the part after the point is a fraction of an hour. Multiply it by 60 to get minutes.` }] : []),
      ];
    }
    if (v.level === 'core') return [{ value: clock(v.start + v.minutes), say: `Remember the ${v.stop}-minute stop: add it to the journey time.` }];
    const avg = (v.s1 + v.s2) / 2;
    return [{ value: `${Number.isInteger(avg * 10) ? avg : Math.round(avg * 10) / 10} ${v.mode.speedUnit}`, say: 'The average speed is not the mean of the two speeds when the times are different. Work out the total distance and the total time, then divide.' }];
  },
  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherCheck(v, answers);
    const p: string[] = [];
    if (v.level === 'core') {
      // Simulate the clock minute by minute.
      let t = v.start;
      const d = dist(v.speed, v.minutes);
      let travelled = Q.of(0);
      while (travelled.lt(d)) {
        travelled = travelled.add(Q.of(v.speed, 60));
        t++;
      }
      t += v.stop;
      if (answers[0].text !== clock(t)) p.push('arrival');
      return p;
    }
    if (v.level === 'foundational') {
      const s = dist(v.speed, v.minutes).mul(60).div(v.minutes);
      const m2 = dist(v.speed, v.minutes2).div(s).mul(60);
      if (answers[0].text !== `${dec(s)} ${v.mode.speedUnit}` || answers[1].text !== hoursMinutes(m2.toInt())) p.push('foundational');
      return p;
    }
    // Average speed in units per minute, then × 60.
    const perMin = Q.of(v.s1 * v.t1 + v.s2 * v.t2, 60).div(v.t1 + v.t2);
    const avg = perMin.mul(60);
    const shown = parseFloat(answers[0].text);
    if (Math.abs(shown - avg.toNumber()) > (avg.terminatesWithin(1) ? 1e-9 : 0.05)) p.push('average');
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.kmh}|${v.ms}|${v.d}|${v.avg}|` : ''}${v.mode.verb}|${v.speed}|${v.minutes}|${v.minutes2}|${v.start}|${v.stop}|${v.s1}|${v.t1}|${v.s2}|${v.t2}`,
});

// ---------------------------------------------------------------- KS3 and Higher versions
//
// KS3:  foundational distance = speed × time, then a time in minutes;
//       core compares two people's average speeds; stretch compares km/h with m/s.
// H:    foundational time in minutes and km/h → m/s; core there and back (the
//       average is not the mean of the two speeds); stretch works backwards from
//       the average speed for the whole journey to the speed for one stage.

type Mode = (typeof MODES)[number];
const KM_MODES = MODES.filter((m) => m.unit === 'km' && m.verb !== 'walks');
const hrs = (minutes: number) => (Q.of(minutes, 60).terminatesWithin(3) ? dec(Q.of(minutes, 60)) : frac(Q.of(minutes, 60)));
/** m/s from km/h, exactly. */
const toMs = (kmh: number) => Q.of(kmh * 5, 18);
/** "2.5 hours = 2 hours 30 minutes", or just "3 hours". */
const hrsAnd = (minutes: number) => (minutes % 60 === 0 ? hoursMinutes(minutes) : `${hrs(minutes)} hours = ${hoursMinutes(minutes)}`);
const blank = (level: V['level'], tier: Tier, name: string, mode: Mode): V => ({ level, tier, name, mode, speed: 0, minutes: 0, minutes2: 0, start: 0, stop: 0, s1: 0, t1: 0, s2: 0, t2: 0 });
const sp = (v: V, x: Q | number) => `${typeof x === 'number' ? x : x.terminatesWithin(1) ? dec(x) : roundDp(x, 1)} ${v.mode.speedUnit}`;
/** The H core and stretch answers: exact when they terminate within 1 dp, otherwise rounded. */
const tidy = (x: Q) => (x.terminatesWithin(1) ? dec(x) : roundDp(x, 1));
const roundingOk = (x: Q) => x.terminatesWithin(1) || (!roundDp(x, 1).endsWith('.0') && Math.abs(x.mul(10).sub(Q.of(x.mul(10).floor())).toNumber() - 0.5) > 0.01);

function ks3Generate(rng: Rng, level: V['level'], calc: string): V {
  const [name, other] = names(rng, 2);
  if (level === 'stretch') {
    const mode = rng.pick(KM_MODES);
    const bike = mode.verb === 'cycles';
    for (let tries = 0; tries < 60; tries++) {
      const kmh = bike ? rng.pick([9, 18, 27]) : rng.step(63, 117, 9);
      const ms = bike ? rng.int(3, 8) : rng.int(16, 34);
      if (Q.of(ms).eq(toMs(kmh))) continue;
      const t = rng.pick([5, 10, 15, 20, 30]);
      return { ...blank(level, 'KS3', name, mode), other, kmh, ms, minutes: t };
    }
    reject('no speeds to compare');
  }
  const mode = rng.pick(MODES);
  const step = calc === 'non-calc' ? 30 : 15;
  for (let tries = 0; tries < 80; tries++) {
    if (level === 'foundational') {
      const speed = rng.int(mode.lo, mode.hi);
      const minutes = rng.step(60, 240, 30);
      const minutes2 = rng.step(15, 90, 15);
      if (!dist(speed, minutes).isInt() || !dist(speed, minutes2).isInt()) continue;
      return { ...blank(level, 'KS3', name, mode), speed, minutes, minutes2 };
    }
    // core: two journeys; the one who goes further is not the faster one.
    const s1 = rng.int(mode.lo, mode.hi);
    const s2 = rng.int(mode.lo, mode.hi);
    const t1 = rng.step(30, 180, step);
    const t2 = rng.step(30, 180, step);
    if (s1 === s2 || t1 === t2 || !dist(s1, t1).isInt() || !dist(s2, t2).isInt()) continue;
    if (dist(s1, t1).gt(dist(s2, t2)) === s1 > s2) continue;
    return { ...blank(level, 'KS3', name, mode), other, s1, t1, s2, t2 };
  }
  reject('no tidy journey');
}

function higherGenerate(rng: Rng, level: V['level'], calc: string): V {
  const [name] = names(rng, 1);
  const friendly = calc === 'non-calc';
  if (level === 'foundational') {
    const mode = rng.pick(KM_MODES);
    const speed = mode.verb === 'cycles' ? rng.pick([9, 18, 27]) : rng.step(63, 117, 9);
    const minutes = rng.pick([20, 40, 80, 100, 140, 160]); // not a whole number of hours
    return { ...blank(level, 'H', name, mode), speed, minutes };
  }
  const mode = rng.pick(MODES);
  if (level === 'core') {
    for (let tries = 0; tries < 300; tries++) {
      const s1 = rng.int(mode.lo, mode.hi);
      const s2 = rng.int(mode.lo, mode.hi);
      if (Math.abs(s1 - s2) < 4 && mode.lo > 6) continue;
      if (s1 === s2) continue;
      const d = rng.int(Math.ceil(mode.lo / 2), mode.hi * 2);
      const t1 = Q.of(d * 60, s1);
      const t2 = Q.of(d * 60, s2);
      if (!t1.isInt() || !t2.isInt()) continue;
      if (friendly && (t1.toInt() + t2.toInt()) % 30 !== 0) continue;
      const avg = Q.of(2 * d * 60, t1.toInt() + t2.toInt());
      if (friendly ? !avg.isInt() : !roundingOk(avg)) continue;
      return { ...blank(level, 'H', name, mode), s1, s2, t1: t1.toInt(), t2: t2.toInt(), d };
    }
    reject('no there-and-back journey with a tidy average');
  }
  // stretch: overall average given; find the stage 2 speed.
  const friendlyAvg = [3, 4, 5, 6, 12, 15, 16, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120].filter((x) => x >= mode.lo && x <= mode.hi);
  for (let tries = 0; tries < 300; tries++) {
    const avg = friendly ? rng.pick(friendlyAvg) : rng.int(mode.lo, mode.hi);
    const T = friendly ? rng.step(90, 300, 30) : rng.step(60, 300, 10);
    const D = Q.of(avg * T, 60);
    const t1 = friendly ? rng.step(30, T - 30, 30) : rng.step(20, T - 20, 10);
    const s1 = rng.int(mode.lo, mode.hi);
    if (!D.isInt() || !dist(s1, t1).isInt() || s1 === avg) continue;
    const d2 = D.toInt() - dist(s1, t1).toInt();
    if (d2 <= 0) continue;
    const s2 = Q.of(d2 * 60, T - t1);
    if (s2.lt(mode.lo) || s2.gt(mode.hi) || s2.eq(avg) || s2.eq(s1)) continue;
    if (friendly ? !s2.isInt() : !roundingOk(s2)) continue;
    return { ...blank(level, 'H', name, mode), s1, t1, t2: T - t1, avg, d: D.toInt() };
  }
  reject('no tidy stage 2 speed');
}

function otherValidate(v: V): string[] {
  const p: string[] = [];
  if (v.tier === 'KS3' && v.level === 'stretch' && !(v.kmh! > 0 && v.ms! > 0)) p.push('speeds');
  if (v.tier === 'KS3' && v.level === 'core' && !(v.s1 > 0 && v.s2 > 0 && v.s1 !== v.s2)) p.push('speeds');
  if (v.tier === 'H' && v.level !== 'foundational' && !(v.t1 > 0 && v.t2 > 0)) p.push('times');
  if (v.level === 'foundational' && v.speed <= 0) p.push('speed');
  return p;
}

/** H stretch: the stage 2 speed. */
const stage2 = (v: V) => Q.of((v.d! - dist(v.s1, v.t1).toInt()) * 60, v.t2);
/** H core: the average speed there and back. */
const roundTrip = (v: V) => Q.of(2 * v.d! * 60, v.t1 + v.t2);

function ks3Render(v: V) {
  const { mode, name } = v;
  if (v.level === 'foundational') {
    return {
      stem: [text(`${name} ${mode.verb} for ${hoursMinutes(v.minutes)} at an average speed of ${v.speed} ${mode.speedUnit}.`)],
      parts: [
        part('a', 2, text(`Work out how far ${name} travels.`)),
        part('b', 2, text(`On another day, ${name} goes on a ${mode.noun} of ${dec(dist(v.speed, v.minutes2))} ${mode.unit} at the same average speed.`), text('Work out how many minutes this takes.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(`${name} goes on a ${mode.noun} of ${dec(dist(v.s1, v.t1))} ${mode.unit}. It takes ${hoursMinutes(v.t1)}.`, `${v.other} goes on a ${mode.noun} of ${dec(dist(v.s2, v.t2))} ${mode.unit}. It takes ${hoursMinutes(v.t2)}.`),
      parts: [single(3, text('Who has the greater average speed?'), text('You must show your working.'))],
    };
  }
  return {
    stem: lines(`${name} ${mode.verb} at an average speed of ${v.kmh} km/h.`, `${v.other} ${mode.verb} at an average speed of ${v.ms} metres per second (m/s).`),
    parts: [
      part('a', 3, text('Who is faster?'), text('You must show your working.')),
      part('b', 2, text(`${v.other} travels at ${v.ms} m/s for ${v.minutes} minutes.`), text(`Work out how far ${v.other} travels.`), text('Give your answer in kilometres.')),
    ],
  };
}

function higherRender(v: V) {
  const { mode, name } = v;
  const u = mode.speedUnit;
  if (v.level === 'foundational') {
    return {
      stem: [text(`${name} ${mode.verb} ${dec(dist(v.speed, v.minutes))} km at an average speed of ${v.speed} km/h.`)],
      parts: [part('a', 2, text('Work out the time this takes.'), text('Give your answer in minutes.')), part('b', 2, text(`Change ${v.speed} km/h into metres per second.`))],
    };
  }
  if (v.level === 'core') {
    const avg = roundTrip(v);
    return {
      stem: lines(`${name} goes on a ${mode.noun} of ${v.d} ${mode.unit} to visit a friend.`, `On the way there, ${name}’s average speed is ${v.s1} ${u}.`, `${name} comes back by the same route at an average speed of ${v.s2} ${u}.`),
      parts: [single(4, text(`Work out ${name}’s average speed for the whole journey, there and back.`), ...(avg.terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')]))],
    };
  }
  const s2 = stage2(v);
  return {
    stem: lines(
      `${name} goes on a ${mode.noun} of ${v.d} ${mode.unit} in two stages.`,
      `Stage 1: ${name} travels ${dec(dist(v.s1, v.t1))} ${mode.unit} in ${hoursMinutes(v.t1)}.`,
      `Stage 2: ${name} travels the rest of the way.`,
      `${name}’s average speed for the whole ${mode.noun} is ${v.avg} ${u}.`,
    ),
    parts: [single(4, text(`Work out ${name}’s average speed for stage 2.`), ...(s2.terminatesWithin(1) ? [] : [text('Give your answer correct to 1 decimal place.')]))],
  };
}

function otherAnswer(v: V) {
  const { mode } = v;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `${dec(dist(v.speed, v.minutes))} ${mode.unit}` }, { text: `${v.minutes2} minutes` }];
    if (v.level === 'core') {
      const [fast, slow] = v.s1 > v.s2 ? [[v.name, v.s1], [v.other, v.s2]] : [[v.other, v.s2], [v.name, v.s1]];
      return [{ text: `${fast[0]}: ${fast[1]} ${mode.speedUnit}, but ${slow[0]} only ${slow[1]} ${mode.speedUnit}` }];
    }
    const a = toMs(v.kmh!);
    const faster = a.gt(v.ms!) ? v.name : v.other;
    return [{ text: `${faster}: ${v.kmh} km/h = ${dec(a)} m/s, ${a.gt(v.ms!) ? 'more' : 'less'} than ${v.ms} m/s` }, { text: `${dec(Q.of(v.ms! * 60 * v.minutes, 1000))} km` }];
  }
  if (v.level === 'foundational') return [{ text: `${v.minutes} minutes` }, { text: `${dec(toMs(v.speed))} m/s` }];
  if (v.level === 'core') return [{ text: sp(v, roundTrip(v)) }];
  return [{ text: sp(v, stage2(v)) }];
}

function ks3Scheme(v: V) {
  const { mode } = v;
  if (v.level === 'foundational') {
    const d = dist(v.speed, v.minutes);
    const d2 = dist(v.speed, v.minutes2);
    return [
      [step('M1', `${hoursMinutes(v.minutes)} = ${hrs(v.minutes)} hours, ${v.speed} ${TIMES} ${hrs(v.minutes)}`, 'Distance = speed × time, with the time in hours.'), step('A1', `${dec(d)} ${mode.unit}`, 'Give the units.')],
      [step('M1', `${dec(d2)} ${DIV} ${v.speed} = ${hrs(v.minutes2)} hours`, 'Time = distance ÷ speed.'), step('A1', `${hrs(v.minutes2)} ${TIMES} 60 = ${v.minutes2} minutes`, 'There are 60 minutes in an hour.')],
    ];
  }
  if (v.level === 'core') {
    const fast = v.s1 > v.s2 ? v.name : v.other;
    return [
      [
        step('M1', `${v.name}: ${dec(dist(v.s1, v.t1))} ${DIV} ${hrs(v.t1)} = ${v.s1} ${mode.speedUnit}`, 'Average speed = distance ÷ time, with the time in hours.'),
        step('M1', `${v.other}: ${dec(dist(v.s2, v.t2))} ${DIV} ${hrs(v.t2)} = ${v.s2} ${mode.speedUnit}`, 'Do the same for the other journey.'),
        step('C1', `${fast} has the greater average speed (${Math.max(v.s1, v.s2)} > ${Math.min(v.s1, v.s2)})`, 'Going further does not mean going faster: compare the speeds.'),
      ],
    ];
  }
  const a = toMs(v.kmh!);
  const perMin = Q.of(v.kmh! * 1000, 60);
  const m = v.ms! * 60 * v.minutes;
  const faster = a.gt(v.ms!) ? v.name : v.other;
  return [
    [
      step('M1', `${v.kmh} km/h = ${v.kmh! * 1000} m in 60 minutes; ${v.kmh! * 1000} ${DIV} 60 = ${dec(perMin)} m per minute`, '1 km = 1000 m, and 1 hour = 60 minutes.'),
      step('M1', `${dec(perMin)} ${DIV} 60 = ${dec(a)} m/s`, '1 minute = 60 seconds.'),
      step('C1', a.gt(v.ms!) ? `${faster} is faster: ${dec(a)} m/s > ${v.ms} m/s` : `${faster} is faster: ${v.ms} m/s > ${dec(a)} m/s`, 'Compare the speeds in the same units.'),
    ],
    [step('M1', `${v.minutes} minutes = ${v.minutes * 60} seconds; ${v.ms} ${TIMES} ${v.minutes * 60} = ${m} m`, 'Distance = speed × time, with the time in seconds.'), step('A1', `${m} ${DIV} 1000 = ${dec(Q.of(m, 1000))} km`, 'Divide by 1000 to change metres to kilometres.')],
  ];
}

function higherScheme(v: V) {
  const { mode } = v;
  const u = mode.speedUnit;
  if (v.level === 'foundational') {
    const d = dist(v.speed, v.minutes);
    const perMin = Q.of(v.speed * 1000, 60);
    return [
      [step('M1', `${dec(d)} ${DIV} ${v.speed} = ${frac(Q.of(v.minutes, 60))} hours`, 'Time = distance ÷ speed. Keep it as a fraction: it is not a whole number of hours.'), step('A1', `${frac(Q.of(v.minutes, 60))} ${TIMES} 60 = ${v.minutes} minutes`, 'Multiply by 60 to change hours to minutes.')],
      [step('M1', `${v.speed} km/h = ${v.speed * 1000} m per hour; ${v.speed * 1000} ${DIV} 60 = ${dec(perMin)} m per minute`, 'Change km to m (× 1000), then hours to minutes (÷ 60).'), step('A1', `${dec(perMin)} ${DIV} 60 = ${dec(toMs(v.speed))} m/s`, 'Then minutes to seconds (÷ 60 again).')],
    ];
  }
  if (v.level === 'core') {
    const T = v.t1 + v.t2;
    const avg = roundTrip(v);
    return [
      [
        step('P1', `There: ${v.d} ${DIV} ${v.s1} = ${hrsAnd(v.t1)}`, 'Time = distance ÷ speed for each way.'),
        step('P1', `Back: ${v.d} ${DIV} ${v.s2} = ${hrsAnd(v.t2)}`, 'The distance back is the same, but the time is not.'),
        step('P1', `Total distance ${2 * v.d!} ${mode.unit}, total time ${T % 60 === 0 ? hoursMinutes(T) : `${hoursMinutes(T)} = ${hrs(T)} hours`}; ${2 * v.d!} ${DIV} ${hrs(T)}`, 'Average speed = total distance ÷ total time.'),
        step('A1', sp(v, avg), `Not (${v.s1} + ${v.s2}) ÷ 2 = ${dec(Q.of(v.s1 + v.s2, 2))}: more time is spent at the slower speed.`),
      ],
    ];
  }
  const T = v.t1 + v.t2;
  const d1 = dist(v.s1, v.t1).toInt();
  const s2 = stage2(v);
  return [
    [
      step('P1', `Total time = ${v.d} ${DIV} ${v.avg} = ${hrsAnd(T)}`, 'Time = distance ÷ speed, for the whole journey.'),
      step('P1', `Stage 2 time = ${hoursMinutes(T)} ${MINUS} ${hoursMinutes(v.t1)} = ${hoursMinutes(v.t2)}`, 'Take away the time for stage 1.'),
      step('P1', `Stage 2 distance = ${v.d} ${MINUS} ${d1} = ${v.d! - d1} ${mode.unit}; ${v.d! - d1} ${DIV} ${hrs(v.t2)}`, 'Speed = distance ÷ time, for stage 2 only.'),
      step('A1', `${tidy(s2)} ${u}`, s2.terminatesWithin(1) ? 'Give the units.' : 'Round to 1 decimal place.'),
    ],
  ];
}

function otherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (t: string) => parseFloat(t.replace(/[^\d.]/g, ' ').trim().split(/\s+/)[0]);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      // Distance travelled minute by minute; then count minutes for the second distance.
      let d = Q.of(0);
      for (let i = 0; i < v.minutes; i++) d = d.add(Q.of(v.speed, 60));
      let m = 0;
      for (let t = Q.of(0); t.lt(dist(v.speed, v.minutes2)); t = t.add(Q.of(v.speed, 60))) m++;
      if (answers[0].text !== `${dec(d)} ${v.mode.unit}` || answers[1].text !== `${m} minutes`) p.push('ks3 foundational');
    } else if (v.level === 'core') {
      // Cross-multiply: d1/t1 > d2/t2  ⇔  d1·t2 > d2·t1.
      const first = dist(v.s1, v.t1).mul(v.t2).gt(dist(v.s2, v.t2).mul(v.t1));
      if (!answers[0].text.startsWith(`${first ? v.name : v.other}:`)) p.push('faster');
    } else {
      // Compare in km/h instead: m/s × 3.6.
      const otherKmh = Q.of(v.ms! * 36, 10);
      const first = Q.of(v.kmh!).gt(otherKmh);
      if (!answers[0].text.startsWith(`${first ? v.name : v.other}:`)) p.push('faster');
      if (Math.abs(num(answers[1].text) - Q.of(v.ms! * 36, 10).mul(v.minutes).div(60).toNumber()) > 1e-9) p.push('distance');
    }
    return p;
  }
  if (v.level === 'foundational') {
    if (num(answers[0].text) !== Q.of(v.speed * v.minutes, 60).div(v.speed).mul(60).toNumber()) p.push('minutes');
    if (Math.abs(num(answers[1].text) - v.speed / 3.6) > 1e-9) p.push('m/s');
    return p;
  }
  // Core: harmonic mean of the two speeds; stretch: speeds × times must add up to the whole journey.
  const want = v.level === 'core' ? Q.of(2).div(Q.of(1, v.s1).add(Q.of(1, v.s2))) : Q.of(v.avg! * (v.t1 + v.t2) - v.s1 * v.t1, v.t2);
  const shown = num(answers[0].text);
  if (Math.abs(shown - want.toNumber()) > (want.terminatesWithin(1) ? 1e-9 : 0.05)) p.push('average');
  return p;
}
