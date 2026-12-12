import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { clock, dec, ensure, hoursMinutes, int, Reject } from '../../engine/format';
import { Q, lcmInt } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 23 1F Q15 (out for a walk from 16 35 to 20 15), Set 24 2F Q6
 * (three TV programmes from 10 50 am to 2 20 pm: how long was the third?) and
 * Set 22 2F Q15 (a machine makes a bolt every 8 seconds from 09 30 to 16 10).
 *
 * KS3: the 12- and 24-hour clocks, reading a bus timetable, and batches done
 * one after another. Higher: times in decimal hours, a flight across time
 * zones (and midnight), and two machines working together towards a total.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  start: number; // minutes after midnight
  duration: number; // minutes
  start2: number; // foundational (b)
  programmes: [string, number][]; // core: known programmes
  unknown: string; // core
  seconds: number; // stretch: one item every `seconds`
  product: string;
  times: number[]; // KS3 core: minutes from the first stop to each stop
  buses: number[]; // KS3 core: departure times from the first stop
  k: number; // KS3 stretch: which batch; H core: hours ahead (+) or behind (−)
  end: number; // KS3 stretch: must finish by (minutes after midnight)
  seconds2: number; // H stretch: second machine
  n: number; // H stretch: items wanted; H core: day of the week (0 = Monday)
  city: string; // H core
}

const PROGRAMMES = ['a comedy programme', 'a sports programme', 'a cooking programme', 'a quiz show', 'a nature documentary', 'a film'];
const UNKNOWN = ['a history programme', 'a science programme', 'a music programme'];
const PRODUCTS = [
  ['A machine', 'bolt', 'bolts', 'produce'],
  ['A machine', 'bottle', 'bottles', 'fill'],
  ['A printer', 'poster', 'posters', 'print'],
  ['A robot', 'parcel', 'parcels', 'pack'],
] as const;

/** 12-hour clock in the style of the papers: "10 50 am", "2 20 pm". */
function clock12(m: number): string {
  const h24 = Math.floor(m / 60) % 24;
  const mm = String(m % 60).padStart(2, '0');
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h} ${mm} ${h24 < 12 ? 'am' : 'pm'}`;
}

export default defineTemplate<V>({
  id: 'num-time-intervals',
  title: 'Time intervals',
  strand: 'Number',
  subtopic: 'Measures, time & money',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'backwards' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    const [name] = names(rng, 1);
    const base: V = { level, tier, name, start: 0, duration: 0, start2: 0, programmes: [], unknown: '', seconds: 0, product: '', times: [], buses: [], k: 0, end: 0, seconds2: 0, n: 0, city: '' };
    if (tier === 'KS3') return retry(() => ks3(rng, base));
    if (tier === 'H') return retry(() => higher(rng, base, calc === 'non-calc'));
    if (level === 'foundational') {
      const start = rng.step(8 * 60, 17 * 60, 5);
      const duration = rng.step(65, 290, 5);
      ensure(start % 60 > (start + duration) % 60, 'crossing an hour boundary in the minutes makes it a real problem');
      const start2 = rng.step(8 * 60, 15 * 60, 5);
      return { ...base, start, duration, start2 };
    }
    if (level === 'core') {
      const start = rng.step(9 * 60, 11 * 60 + 45, 5);
      const n = 2;
      const progs = rng.sample(PROGRAMMES, n).map((p) => [p, rng.step(25, 95, 5)] as [string, number]);
      const third = rng.step(20, 90, 5);
      const duration = progs.reduce((s, [, d]) => s + d, 0) + third;
      ensure(start + duration > 12 * 60 + 10, 'finishes in the afternoon (crosses noon)');
      return { ...base, start, duration, programmes: progs, unknown: rng.pick(UNKNOWN) };
    }
    // Stretch: one item every `seconds`, whole number of items.
    const seconds = rng.pick(calc === 'non-calc' ? [5, 6, 8, 10, 12, 15, 20, 30] : [6, 7, 8, 9, 12, 15, 18, 24, 45]);
    const start = rng.step(7 * 60, 10 * 60, 5);
    const duration = rng.step(150, 480, 5);
    ensure((duration * 60) % seconds === 0, 'a whole number of items');
    ensure(start % 60 > (start + duration) % 60, 'minutes cross the hour, as in the paper');
    const p = rng.pick(PRODUCTS);
    return { ...base, start, duration, seconds, product: p.join('|') };
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier !== 'F') return p; // checked as they are generated; a flight may land the next day
    if (v.duration <= 0) p.push('duration');
    if (v.start + v.duration >= 24 * 60) p.push('must finish the same day');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3') return renderKs3(v);
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      return {
        stem: lines(`${v.name} goes out for a walk.`, `${v.name} leaves home at ${clock(v.start)}`, `${v.name} arrives back home at ${clock(v.start + v.duration)} on the same day.`),
        parts: [
          part('a', 2, text(`Work out for how much time ${v.name} is out for the walk.`)),
          part('b', 1, text(`The next day, ${v.name} leaves home at ${clock(v.start2)} and is out for the same amount of time.`), text(`At what time does ${v.name} arrive back home?`)),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(
          `${v.name} started watching television at ${clock12(v.start)}.`,
          `${v.name} watched`,
          ...v.programmes.map(([p, d]) => `${p} lasting ${hoursMinutes(d)}`),
          v.unknown,
          'There were no breaks and no advertisements between the programmes.',
          `${v.name} finished watching television at ${clock12(v.start + v.duration)}.`,
        ),
        parts: [single(3, text(`How long did ${v.unknown.replace(/^a /, 'the ')} last?`), text('Give your answer in minutes.'))],
      };
    }
    const [who, one, many, verb] = v.product.split('|');
    return {
      stem: lines(`${who} takes ${v.seconds} seconds to ${verb} a ${one}.`, `Each day, the ${who.toLowerCase().replace(/^a /, '')} starts at ${clock(v.start)}`, `It works continuously, one ${one} every ${v.seconds} seconds, until it stops at ${clock(v.start + v.duration)} on the same day.`),
      parts: [single(4, text(`Work out how many ${many} it can ${verb} each day.`))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerOther(v);
    if (v.level === 'foundational') return [{ text: hoursMinutes(v.duration) }, { text: clock(v.start2 + v.duration) }];
    if (v.level === 'core') {
      const known = v.programmes.reduce((s, [, d]) => s + d, 0);
      return [{ text: `${v.duration - known} minutes` }];
    }
    return [{ text: int((v.duration * 60) / v.seconds) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return schemeKs3(v);
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      const toHour = 60 - (v.start % 60);
      return [
        [
          step('M1', `${clock(v.start)} to ${clock(v.start + toHour)} is ${toHour} minutes, then to ${clock(v.start + v.duration)} is ${hoursMinutes(v.duration - toHour)}`, 'Count on to the next whole hour, then on to the end time.'),
          step('A1', hoursMinutes(v.duration), 'Add the pieces together. Time is not decimal: 60 minutes make an hour.'),
        ],
        [step('B1', `${clock(v.start2)} + ${hoursMinutes(v.duration)} = ${clock(v.start2 + v.duration)}`, 'Add the same length of time to the new start time.')],
      ];
    }
    if (v.level === 'core') {
      const known = v.programmes.reduce((s, [, d]) => s + d, 0);
      return [
        [
          step('P1', `${clock12(v.start)} to ${clock12(v.start + v.duration)} is ${hoursMinutes(v.duration)} = ${v.duration} minutes`, 'Find the total time, counting through 12 noon.'),
          step('P1', `${v.programmes.map(([, d]) => d).join(' + ')} = ${known} minutes`, 'Add up the programmes you know (in minutes).'),
          step('A1', `${v.duration} ${MINUS} ${known} = ${v.duration - known} minutes`, 'The rest of the time is the missing programme.'),
        ],
      ];
    }
    const secs = v.duration * 60;
    return [
      [
        step('P1', `${clock(v.start)} to ${clock(v.start + v.duration)} = ${hoursMinutes(v.duration)}`, 'Find how long it works for.'),
        step('P1', `${hoursMinutes(v.duration)} = ${v.duration} minutes = ${v.duration} ${TIMES} 60 = ${int(secs)} seconds`, 'Change it to seconds, to match the rate.'),
        step('P1', `${int(secs)} ${DIV} ${v.seconds}`, `One item every ${v.seconds} seconds.`),
        step('A1', int(secs / v.seconds), 'A whole number of items.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'F' || v.level !== 'foundational') return [];
    const hhmm = (t: number) => Math.floor(t / 60) * 100 + (t % 60);
    const say = 'There are 60 minutes in an hour, not 100, so you cannot work with times like ordinary numbers. Count on from the start time to the next hour, then on to the end time.';
    const out = [];
    const d = hhmm(v.start + v.duration) - hhmm(v.start);
    if (d % 100 >= 60) out.push({ value: `${Math.floor(d / 100)} hours ${d % 100} minutes`, say });
    const s = hhmm(v.start2) + hhmm(v.duration);
    if (s % 100 >= 60) out.push({ part: 1, value: `${Math.floor(s / 100)} ${s % 100}`, say: `${s % 100} minutes is more than an hour: 60 minutes make 1 hour. Add the hours and the minutes separately, then change every 60 minutes into an hour.` });
    return out;
  },
  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkOther(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      // Tick through the day second by second in steps.
      let t = v.start * 60;
      let n = 0;
      while (t + v.seconds <= (v.start + v.duration) * 60) {
        t += v.seconds;
        n++;
      }
      if (answers[0].text !== int(n)) p.push('count');
    } else if (v.level === 'core') {
      const known = v.programmes.reduce((s, [, d]) => s + d, 0);
      // Recompute the interval from the displayed 12-hour times.
      const parse = (s: string) => {
        const [h, m, ap] = s.split(' ');
        return ((Number(h) % 12) + (ap === 'pm' ? 12 : 0)) * 60 + Number(m);
      };
      const total = parse(clock12(v.start + v.duration)) - parse(clock12(v.start));
      if (answers[0].text !== `${total - known} minutes` || total - known <= 0) p.push('missing programme');
    } else {
      const parse = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
      const d = parse(clock(v.start + v.duration)) - parse(clock(v.start));
      if (answers[0].text !== hoursMinutes(d)) p.push('walk');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.times}|${v.buses}|${v.k}|${v.end}|${v.seconds2}|${v.n}|${v.city}|${v.start}|${v.duration}|${v.start2}|${v.seconds}|${JSON.stringify(v.programmes)}`,
});

/** Retry a generator on the same random stream until it gives a valid question. */
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 300) throw e;
    }
  }
}
const STOPS = [
  ['Bus station', 'Market Square', 'Hospital', 'Railway station'],
  ['Town centre', 'Park Road', 'Library', 'Leisure centre'],
  ['High Street', 'Church Lane', 'College', 'Airport'],
];
const BATCHES = [
  ['bakes', 'batches of bread', 'batch of bread', 'bake'],
  ['washes', 'loads of washing', 'load of washing', 'wash'],
  ['fires', 'batches of pottery', 'batch of pottery', 'fire'],
] as const;
const CITIES = [
  ['New York', -5],
  ['Dubai', 4],
  ['Tokyo', 9],
  ['Los Angeles', -8],
  ['Singapore', 8],
  ['Mexico City', -6],
] as const;
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// ---------------------------------------------------------------- KS3

function ks3(rng: Rng, base: V): V {
  if (base.level === 'foundational') {
    // 12-hour to 24-hour clock, then add a duration.
    const start = rng.step(13 * 60, 20 * 60, 5);
    const duration = rng.step(75, 170, 5);
    ensure(start % 60 + (duration % 60) >= 60, 'the minutes cross an hour');
    ensure(start + duration < 23 * 60 + 30, 'finishes before midnight');
    return { ...base, start, duration, product: `${rng.int(0, 2)}` };
  }
  if (base.level === 'core') {
    // A bus timetable: three buses, four stops.
    const legs = [rng.step(6, 20, 1), rng.step(8, 25, 1), rng.step(5, 18, 1)];
    const times = [0, legs[0], legs[0] + legs[1], legs[0] + legs[1] + legs[2]];
    const first = rng.step(7 * 60, 10 * 60, 5);
    const gap = rng.pick([20, 25, 30, 35, 40, 45]);
    const buses = [first, first + gap, first + 2 * gap];
    // Arrive at the first stop between the first and second bus (or the second and third).
    const after = rng.int(0, 1);
    const start = buses[after] + rng.int(2, gap - 3);
    ensure((first % 60) + times[3] >= 60, 'the journey crosses an hour');
    return { ...base, times, buses, start, start2: rng.int(0, STOPS.length - 1) };
  }
  // Batches one after another.
  const duration = rng.step(25, 55, 5);
  const start = rng.step(8 * 60, 10 * 60 + 30, 5);
  const k = rng.int(3, 5);
  const end = rng.step(start + 5 * duration, start + 11 * duration, 15);
  ensure((end - start) % duration !== 0, 'the last batch would not fit exactly');
  ensure(end < 19 * 60, 'finishes in the day');
  return { ...base, start, duration, k, end, product: `${rng.int(0, BATCHES.length - 1)}` };
}

function renderKs3(v: V) {
  if (v.level === 'foundational') {
    const what = [['A film', 'film'], ['A concert', 'concert'], ['A football match, including half-time,', 'match']][Number(v.product)];
    return {
      stem: lines(`${what[0]} starts at ${clock12(v.start)}.`, `It lasts ${hoursMinutes(v.duration)}.`),
      parts: [part('a', 1, text(`Write ${clock12(v.start)} using the 24-hour clock.`)), part('b', 2, text(`At what time does the ${what[1]} finish?`), text('Give your answer using the 24-hour clock.'))],
    };
  }
  if (v.level === 'core') {
    const stops = STOPS[v.start2];
    return {
      stem: [text('Here is part of a bus timetable.'), table({ header: ['', 'Bus A', 'Bus B', 'Bus C'], rows: stops.map((s, i) => [s, ...v.buses.map((b) => clock(b + v.times[i]))]), rowHeaders: true })],
      parts: [
        part('a', 1, text(`How many minutes does Bus A take to go from ${stops[0]} to ${stops[3]}?`)),
        part('b', 2, text(`${v.name} gets to ${stops[0]} at ${clock(v.start)}`), text(`${v.name} gets on the next bus to ${stops[2]}.`), text(`At what time does ${v.name} arrive at ${stops[2]}?`)),
      ],
    };
  }
  const [verb, many, one] = BATCHES[Number(v.product)];
  return {
    stem: lines(`${v.name} ${verb} ${many}, one after another, with no gaps.`, `Each ${one} takes ${v.duration} minutes.`, `${v.name} starts the first ${one} at ${clock12(v.start)}.`),
    parts: [
      part('a', 2, text(`At what time does the ${ORD[v.k]} ${one} finish?`)),
      part('b', 2, text(`${v.name} must finish by ${clock12(v.end)}.`), text(`What is the greatest number of ${many} ${v.name} can finish by then?`)),
    ],
  };
}
const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth'];

function nextBus(v: V) {
  return v.buses.find((b) => b >= v.start)!;
}

function schemeKs3(v: V) {
  if (v.level === 'foundational') {
    return [
      [step('B1', clock(v.start), `Add 12 to the hours for a pm time: ${Math.floor(v.start / 60) - 12} + 12 = ${Math.floor(v.start / 60)}`)],
      [
        step('M1', `${clock(v.start)} + ${hoursMinutes(v.duration)}`, 'Add the hours, then the minutes. Remember 60 minutes make 1 hour.'),
        step('A1', clock(v.start + v.duration), 'Written with 4 digits, as the 24-hour clock is.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const b = nextBus(v);
    return [
      [step('B1', `${clock(v.buses[0])} to ${clock(v.buses[0] + v.times[3])} = ${v.times[3]} minutes`, 'Count on to the next hour, then on to the arrival time.')],
      [
        step('M1', `The next bus leaves ${STOPS[v.start2][0]} at ${clock(b)}`, `The bus before it has already gone by ${clock(v.start)}.`),
        step('A1', clock(b + v.times[2]), `Read down that bus’s column to ${STOPS[v.start2][2]}.`),
      ],
    ];
  }
  const fit = Math.floor((v.end - v.start) / v.duration);
  return [
    [
      step('M1', `${v.k} ${TIMES} ${v.duration} = ${v.k * v.duration} minutes = ${hoursMinutes(v.k * v.duration)}`, `${v.k} ${BATCHES[Number(v.product)][1]} take ${v.k} lots of ${v.duration} minutes.`),
      step('A1', clock12(v.start + v.k * v.duration), `${clock12(v.start)} + ${hoursMinutes(v.k * v.duration)}`),
    ],
    [
      step('M1', `${clock12(v.start)} to ${clock12(v.end)} = ${hoursMinutes(v.end - v.start)} = ${v.end - v.start} minutes; ${v.end - v.start} ${DIV} ${v.duration} = ${fit} remainder ${(v.end - v.start) % v.duration}`, 'Find the time available in minutes, then see how many fit.'),
      step('A1', `${fit}`, 'Round DOWN: a batch that is not finished does not count.'),
    ],
  ];
}

// ---------------------------------------------------------------- Higher

function higher(rng: Rng, base: V, nice: boolean): V {
  if (base.level === 'foundational') {
    // Decimal hours ↔ hours and minutes.
    const start = rng.step(8 * 60, 15 * 60, 5);
    const tenths = rng.pick(nice ? [Q.of(1, 4), Q.of(3, 4), Q.of(1, 5), Q.of(2, 5), Q.of(3, 5), Q.of(4, 5), Q.of(1, 10), Q.of(7, 10)] : [Q.of(1, 4), Q.of(3, 4), Q.of(1, 5), Q.of(2, 5), Q.of(3, 5), Q.of(4, 5), Q.of(1, 10), Q.of(3, 10), Q.of(7, 10), Q.of(9, 10), Q.of(3, 20), Q.of(7, 20)]);
    const duration = rng.int(1, 4) * 60 + tenths.mul(60).toInt();
    const second = rng.int(1, 3) * 60 + rng.pick([15, 45, 12, 36, 24, 48, 6, 18, 30]);
    ensure(start + duration < 21 * 60 && second !== duration, 'back the same day');
    return { ...base, start, duration, start2: second };
  }
  if (base.level === 'core') {
    // A flight from London across time zones.
    const [city, k] = rng.pick(CITIES);
    const start = rng.step(6 * 60, 23 * 60 + 30, 5);
    const duration = rng.step(Math.abs(k) * 60 + 60, Math.abs(k) * 60 + 360, 5);
    const local = start + duration + k * 60;
    ensure(local >= 0 && local < 48 * 60, 'arrives today or tomorrow');
    ensure(start % 60 + (duration % 60) >= 60, 'the minutes cross an hour');
    ensure(local >= 24 * 60 || start + duration >= 24 * 60, 'midnight is crossed in one of the two times');
    return { ...base, start, duration, k, n: rng.int(0, 6), city };
  }
  // Two machines together: when have they made n items?
  const [a, b] = rng.sample(nice ? [4, 5, 6, 8, 10, 12, 15, 20] : [4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24], 2);
  const L = lcmInt(a, b);
  const per = L / a + L / b;
  const blocks = rng.int(1, 400) * (60 / gcd60(L));
  const secs = blocks * L;
  ensure(secs % 60 === 0 && secs >= 90 * 60 && secs <= 9 * 3600, 'a whole number of minutes, a few hours');
  ensure(L <= 60, 'a short repeating pattern');
  const start = rng.step(7 * 60, 10 * 60, 5);
  return { ...base, start, seconds: a, seconds2: b, n: blocks * per, product: rng.pick(PRODUCTS).join('|') };
}
const gcd60 = (x: number) => {
  let [p, q] = [x, 60];
  while (q) [p, q] = [q, p % q];
  return p;
};

function renderH(v: V) {
  if (v.level === 'foundational') {
    return {
      stem: lines(`${v.name} goes out for a walk.`, `${v.name} leaves home at ${clock(v.start)}`, `${v.name} is out for ${dec(Q.of(v.duration, 60))} hours.`),
      parts: [
        part('a', 2, text(`At what time does ${v.name} get back home?`)),
        part('b', 1, text(`The next day, ${v.name} is out for ${hoursMinutes(v.start2)}.`), text('Write this time in hours as a decimal.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(`A plane leaves London at ${clock(v.start)} on ${DAYS[v.n]}.`, `The flight to ${v.city} takes ${hoursMinutes(v.duration)}.`, `The time in ${v.city} is ${Math.abs(v.k)} hours ${v.k > 0 ? 'ahead of' : 'behind'} the time in London.`),
      parts: [single(3, text(`Work out the time and the day in ${v.city} when the plane lands.`), text('Use the 24-hour clock.'))],
    };
  }
  const [, one, many, verb] = v.product.split('|');
  return {
    stem: lines(`Two machines, A and B, ${verb} ${many}.`, `Machine A takes ${v.seconds} seconds to ${verb} each ${one}.`, `Machine B takes ${v.seconds2} seconds to ${verb} each ${one}.`, `Both machines start at ${clock(v.start)} and work without stopping.`),
    parts: [single(4, text(`At what time will the two machines have ${verb.endsWith('e') ? `${verb}d` : `${verb}ed`} a total of ${int(v.n)} ${many}?`))],
  };
}

function arrival(v: V) {
  const local = v.start + v.duration + v.k * 60;
  return { time: clock(local % (24 * 60)), day: DAYS[(v.n + Math.floor(local / (24 * 60))) % 7] };
}

function answerOther(v: V) {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: clock(v.start) }, { text: clock(v.start + v.duration) }];
    if (v.level === 'core') return [{ text: `${v.times[3]} minutes` }, { text: clock(nextBus(v) + v.times[2]) }];
    return [{ text: clock12(v.start + v.k * v.duration) }, { text: `${Math.floor((v.end - v.start) / v.duration)}` }];
  }
  if (v.level === 'foundational') return [{ text: clock(v.start + v.duration) }, { text: `${dec(Q.of(v.start2, 60))} hours` }];
  if (v.level === 'core') {
    const a = arrival(v);
    return [{ text: `${a.time} on ${a.day}` }];
  }
  return [{ text: clock(v.start + hHours(v)) }];
}
const hHours = (v: V) => {
  const L = lcmInt(v.seconds, v.seconds2);
  return ((v.n / (L / v.seconds + L / v.seconds2)) * L) / 60;
};

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const h = Math.floor(v.duration / 60);
    const fr = Q.of(v.duration % 60, 60);
    const m2 = v.start2 % 60;
    return [
      [
        step('M1', `${dec(fr)} of an hour = ${dec(fr)} ${TIMES} 60 = ${v.duration % 60} minutes, so ${dec(Q.of(v.duration, 60))} hours = ${hoursMinutes(v.duration)}`, `${dec(Q.of(v.duration, 60))} hours is NOT ${h} hours ${dec(fr.mul(100))} minutes: change the decimal part to minutes.`),
        step('A1', clock(v.start + v.duration), `${clock(v.start)} + ${hoursMinutes(v.duration)}`),
      ],
      [step('B1', `${m2} ${DIV} 60 = ${dec(Q.of(m2, 60))}, so ${dec(Q.of(v.start2, 60))} hours`, 'Minutes are a fraction of 60, not of 100.')],
    ];
  }
  if (v.level === 'core') {
    const london = v.start + v.duration;
    const a = arrival(v);
    const lDay = DAYS[(v.n + Math.floor(london / (24 * 60))) % 7];
    return [
      [
        step('P1', `${clock(v.start)} + ${hoursMinutes(v.duration)} = ${clock(london % (24 * 60))} London time${london >= 24 * 60 ? ` on ${lDay}` : ''}`, 'First find the landing time as it is in London.'),
        step('P1', `${clock(london % (24 * 60))} ${v.k > 0 ? '+' : MINUS} ${Math.abs(v.k)} hours`, `${v.city} is ${v.k > 0 ? 'ahead, so add' : 'behind, so subtract'} ${Math.abs(v.k)} hours.`),
        step('A1', `${a.time} on ${a.day}`, 'Check whether you have gone past midnight: the day changes too.'),
      ],
    ];
  }
  const L = lcmInt(v.seconds, v.seconds2);
  const per = L / v.seconds + L / v.seconds2;
  const mins = hHours(v);
  return [
    [
      step('P1', `In ${L} seconds, A makes ${L / v.seconds} and B makes ${L / v.seconds2}: ${per} altogether`, `${L} seconds is the lowest common multiple of ${v.seconds} and ${v.seconds2}, so both machines finish an item together.`),
      step('P1', `${int(v.n)} ${DIV} ${per} = ${int(v.n / per)}`, `How many lots of ${L} seconds are needed.`),
      step('P1', `${int(v.n / per)} ${TIMES} ${L} = ${int(mins * 60)} seconds = ${mins} minutes = ${hoursMinutes(mins)}`, 'Change the seconds to hours and minutes.'),
      step('A1', clock(v.start + mins), `${clock(v.start)} + ${hoursMinutes(mins)}`),
    ],
  ];
}

/** KS3 and Higher: count through the times minute by minute or second by second. */
function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const hm = (s: string) => {
    const m = /(\d{1,2})[ :](\d{2})(?: (am|pm))?/.exec(s)!;
    return ((Number(m[1]) % (m[3] ? 12 : 24)) + (m[3] === 'pm' ? 12 : 0)) * 60 + Number(m[2]);
  };
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      if (hm(answers[0].text) !== hm(clock12(v.start))) p.push('24-hour');
      let t = v.start;
      for (let i = 0; i < v.duration; i++) t++;
      if (hm(answers[1].text) !== t) p.push('finish');
    } else if (v.level === 'core') {
      if (Number(answers[0].text.split(' ')[0]) !== hm(clock(v.buses[0] + v.times[3])) - hm(clock(v.buses[0]))) p.push('journey');
      // Wait at the stop minute by minute until a bus leaves.
      let t = v.start;
      while (!v.buses.includes(t)) t++;
      if (hm(answers[1].text) !== t + v.times[2]) p.push('next bus');
    } else {
      if (hm(answers[0].text) !== v.start + v.k * v.duration) p.push('kth batch');
      let n = 0;
      for (let t = v.start + v.duration; t <= v.end; t += v.duration) n++;
      if (answers[1].text !== `${n}`) p.push('batches');
    }
    return p;
  }
  if (v.level === 'foundational') {
    if (hm(answers[0].text) !== v.start + Math.round((Number(dec(Q.of(v.duration, 60))) * 60))) p.push('back home');
    if (Math.abs(Number(answers[1].text.split(' ')[0]) * 60 - v.start2) > 1e-9) p.push('decimal hours');
  } else if (v.level === 'core') {
    // Step through the flight in London time, then shift the clock.
    let day = v.n;
    let t = v.start;
    for (let i = 0; i < v.duration + v.k * 60; i++) {
      t++;
      if (t === 24 * 60) [t, day] = [0, day + 1];
    }
    if (answers[0].text !== `${clock(t)} on ${DAYS[day % 7]}`) p.push('arrival');
  } else {
    let made = 0;
    let s = 0;
    while (made < v.n) {
      s++;
      if (s % v.seconds === 0) made++;
      if (s % v.seconds2 === 0) made++;
    }
    if (made !== v.n || hm(answers[0].text) !== v.start + s / 60) p.push('machines');
  }
  return p;
}
