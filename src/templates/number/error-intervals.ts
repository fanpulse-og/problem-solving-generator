import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on June 2022 1F Q14 (a length rounded to 1 decimal place: write
 * down the error interval), the truncation questions in Set 23 1F and the
 * "number of people to the nearest 100" questions, where the greatest
 * possible whole number is one less than the upper bound. Stretch combines
 * two roundings of the same whole number. check() searches whole numbers.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier; // 'KS3' and 'H' have their own versions; F (and old vars) use the original ones
  name: string;
  // foundational: a measurement rounded to `unit`, and another truncated to 1 d.p.
  value: Q;
  unit: Q;
  what: number;
  trunc: Q;
  // core: a count to the nearest `unitN`; the weight limit decision
  count: number;
  unitN: number;
  // stretch: N to the nearest s1 is a, and to the nearest s2 is b
  s: [number, number];
  ab: [number, number];
  k?: number; // KS3 core: the sweets share equally between k children
  sfMant?: number; // H foundational: a 2 s.f. value sfMant × 10^sfExp …
  sfExp?: number;
  sides?: [number, number]; // … and a rectangle's sides to the nearest cm
  cap?: number; // H core: seats on each coach
  cut?: number; // H stretch: cm cut off a plank of `value` metres
}

const MEASURES = [
  { noun: 'length', of: 'a piece of wood', sym: 'L', unit: 'cm' },
  { noun: 'mass', of: 'a bag of potatoes', sym: 'M', unit: 'kg' },
  { noun: 'height', of: 'a sunflower', sym: 'h', unit: 'cm' },
  { noun: 'time', of: 'a race', sym: 't', unit: 'seconds' },
];
const COUNTS = [
  { what: 'people at a concert', noun: 'people' },
  { what: 'people at a football match', noun: 'people' },
  { what: 'visitors to a museum on one day', noun: 'visitors' },
  { what: 'runners in a fun run', noun: 'runners' },
];

/** Nearest multiple of s (halves round up), for whole numbers. */
const roundTo = (n: number, s: number) => Math.floor((n + s / 2) / s) * s;
const interval = (lo: string, sym: string, hi: string) => `$${lo} \\le ${sym} < ${hi}$`;
const unitWords = (u: Q) => (u.eq(1) ? 'the nearest whole number' : u.eq(Q.of(1, 10)) ? '1 decimal place' : u.eq(Q.of(1, 100)) ? '2 decimal places' : `the nearest ${dec(u)}`);

/** n ÷ 2, e.g. a bound such as 352.5 */
const half = (n: number) => dec(Q.of(n, 2));

function combined(v: V): number[] {
  const out: number[] = [];
  const [s1, s2] = v.s;
  for (let n = v.ab[1] - s2; n <= v.ab[1] + s2; n++) if (n >= 0 && roundTo(n, s1) === v.ab[0] && roundTo(n, s2) === v.ab[1]) out.push(n);
  return out;
}

export default defineTemplate<V>({
  id: 'num-error-intervals',
  title: 'Error intervals and rounding',
  strand: 'Number',
  subtopic: 'Bounds & accuracy',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'decide', stretch: 'backwards' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    if (tier === 'KS3' || tier === 'H') {
      const [name] = names(rng, 1);
      const base: V = { level, tier, name, value: Q.of(0), unit: Q.of(1), what: 0, trunc: Q.of(0), count: 0, unitN: 0, s: [10, 100], ab: [0, 0] };
      return (tier === 'KS3' ? ks3 : higher).generate(rng, base);
    }
    const [name] = names(rng, 1);
    const base: V = { level, name, value: Q.of(0), unit: Q.of(1), what: 0, trunc: Q.of(0), count: 0, unitN: 0, s: [10, 100], ab: [0, 0] };
    if (level === 'foundational') {
      const what = rng.int(0, MEASURES.length - 1);
      const unit = rng.pick([Q.of(1), Q.of(10), Q.of(1, 10), Q.of(1, 100)]); // KS3 has its own version above
      const steps = unit.gt(1) ? rng.int(3, 40) : unit.eq(1) ? rng.int(12, 95) : unit.eq(Q.of(1, 10)) ? rng.int(12, 950) : rng.int(120, 999);
      const value = unit.mul(steps);
      // A decimal answer ends in a non-zero digit, so the accuracy is visible (7.4, not 7.0).
      ensure(!unit.lt(1) || steps % 10 !== 0, 'last decimal digit not zero');
      const trunc = Q.of(rng.int(12, 99), 10);
      ensure(!trunc.isInt(), 'truncated value has a decimal');
      return { ...base, what, value, unit, trunc };
    }
    if (level === 'core') {
      const unitN = rng.pick([100, 1000]);
      const count = unitN * rng.int(12, 60);
      const value = Q.of(rng.int(150, 249), 10);
      ensure(!value.isInt(), 'mass shows its decimal place');
      return { ...base, count, unitN, what: rng.int(0, COUNTS.length - 1), value };
    }
    const s: [number, number] = rng.pick([[10, 100], [5, 10]] as [number, number][]);
    const n = rng.int(s[1] * 2, s[1] * 40);
    const v = { ...base, s, ab: [roundTo(n, s[0]), roundTo(n, s[1])] as [number, number] };
    const sols = combined(v);
    // The intervals overlap only partly: more than one value, but not all of the narrower interval.
    ensure(sols.length >= 2 && sols.length < s[0], 'a partial overlap');
    return v;
  },

  validate(v) {
    if (version(v)) return [];
    return v.level === 'stretch' && combined(v).length < 2 ? ['needs at least two values'] : [];
  },

  render(v) {
    const alt = version(v);
    if (alt) return alt.render(v);
    if (v.level === 'foundational') {
      const m = MEASURES[v.what];
      return {
        stem: [],
        parts: [
          part('a', 2, text(`The ${m.noun} of ${m.of} is ${m.sym} ${m.unit}.`), text(`${m.sym} rounded to ${unitWords(v.unit)} is ${dec(v.value)}`), text(`Write down the error interval for ${m.sym}.`)),
          part('b', 2, text(`${v.name} truncates a number, $y$, to 1 decimal place.`), text(`The result is ${dec(v.trunc)}`), text('Write down the error interval for $y$.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`The number of ${COUNTS[v.what].what} was ${int(v.count)}, correct to the nearest ${int(v.unitN)}`),
        parts: [
          part('a', 1, text(`Write down the least possible number of ${COUNTS[v.what].noun}.`)),
          part('b', 1, text(`Write down the greatest possible number of ${COUNTS[v.what].noun}.`)),
          part('c', 1, text(`The mass of a suitcase is ${dec(v.value, 1)} kg, correct to 1 decimal place.`), text(`${v.name} says, “The greatest possible mass of the suitcase is ${dec(v.value.add(Q.of(4, 100)), 2)} kg.”`), text(`Is ${v.name} right? Give a reason for your answer.`)),
        ],
      };
    }
    const [s1, s2] = v.s;
    return {
      stem: lines(`$N$ is a whole number.`, `$N$ rounded to the nearest ${int(s1)} is ${int(v.ab[0])}`, `$N$ rounded to the nearest ${int(s2)} is ${int(v.ab[1])}`),
      parts: [single(3, text('Work out all the possible values of $N$'))],
    };
  },

  answer(v) {
    const alt = version(v);
    if (alt) return alt.answer(v);
    if (v.level === 'foundational') {
      const h = v.unit.div(2);
      return [{ text: interval(dec(v.value.sub(h)), MEASURES[v.what].sym, dec(v.value.add(h))) }, { text: interval(dec(v.trunc), 'y', dec(v.trunc.add(Q.of(1, 10)))) }];
    }
    if (v.level === 'core') {
      const h = v.unitN / 2;
      return [{ text: int(v.count - h) }, { text: int(v.count + h - 1) }, { text: `No: the mass could be anything up to (but not including) ${dec(v.value.add(Q.of(5, 100)), 2)} kg, e.g. ${dec(v.value.add(Q.of(45, 1000)), 3)} kg` }];
    }
    return [{ text: combined(v).join(', ') }];
  },

  markScheme(v) {
    const alt = version(v);
    if (alt) return alt.markScheme(v);
    if (v.level === 'foundational') {
      const m = MEASURES[v.what];
      const h = v.unit.div(2);
      return [
        [
          step('B1', `${dec(v.value)} ${MINUS} ${dec(h)} = ${dec(v.value.sub(h))}`, `Half of ${dec(v.unit)} either side. The lower bound is included (it rounds up to ${dec(v.value)}).`),
          step('B1', interval(dec(v.value.sub(h)), m.sym, dec(v.value.add(h))), `${dec(v.value.add(h))} would round up to ${dec(v.value.add(v.unit))}, so use < at the top.`),
        ],
        [
          step('B1', `$y \\ge ${dec(v.trunc)}$`, 'Truncating chops off digits: the number cannot be less than the result.'),
          step('B1', interval(dec(v.trunc), 'y', dec(v.trunc.add(Q.of(1, 10)))), `Anything from ${dec(v.trunc)} up to (not including) ${dec(v.trunc.add(Q.of(1, 10)))} truncates to ${dec(v.trunc)}.`),
        ],
      ];
    }
    if (v.level === 'core') {
      const h = v.unitN / 2;
      return [
        [step('B1', `${int(v.count)} ${MINUS} ${int(h)} = ${int(v.count - h)}`, `Half of ${int(v.unitN)} below: ${int(v.count - h)} rounds up to ${int(v.count)}.`)],
        [step('B1', `${int(v.count + h)} ${MINUS} 1 = ${int(v.count + h - 1)}`, `${int(v.count + h)} would round up, and ${COUNTS[v.what].noun} come in whole numbers, so one less.`)],
        [step('C1', `Upper bound ${dec(v.value.add(Q.of(5, 100)), 2)} kg; ${dec(v.value.add(Q.of(4, 100)), 2)} is not the greatest`, `Masses are not whole numbers: ${dec(v.value.add(Q.of(45, 1000)), 3)} kg also rounds to ${dec(v.value, 1)} kg.`)],
      ];
    }
    const [s1, s2] = v.s;
    const sols = combined(v);
    return [
      [
        step('M1', `${half(2 * v.ab[0] - s1)} ≤ N < ${half(2 * v.ab[0] + s1)}`, `The error interval for the nearest ${int(s1)}.`),
        step('M1', `${half(2 * v.ab[1] - s2)} ≤ N < ${half(2 * v.ab[1] + s2)}`, `The error interval for the nearest ${int(s2)}. N must be in both.`),
        step('A1', sols.join(', '), 'Whole numbers in both intervals: the overlap.'),
      ],
    ];
  },

  check(v, answers) {
    const alt = version(v);
    if (alt) return alt.check(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      // Search a fine grid of values for the smallest and largest that round to the value.
      const fine = v.unit.div(1000);
      const rounds = (x: Q) => x.div(v.unit).add(Q.of(1, 2)).floor() === v.value.div(v.unit).floor();
      let lo = v.value;
      while (rounds(lo.sub(fine))) lo = lo.sub(fine);
      if (!answers[0].text.startsWith(`$${dec(lo)} \\le`)) p.push('lower bound');
      if (!answers[1].text.includes(`${dec(v.trunc)} \\le y < ${dec(v.trunc.add(Q.of(1, 10)))}`)) p.push('truncation');
      return p;
    }
    if (v.level === 'core') {
      const ok: number[] = [];
      for (let n = v.count - v.unitN; n <= v.count + v.unitN; n++) if (Math.floor((n + v.unitN / 2) / v.unitN) * v.unitN === v.count) ok.push(n);
      if (answers[0].text !== int(ok[0]) || answers[1].text !== int(ok[ok.length - 1])) p.push('least / greatest');
      return p;
    }
    const want: number[] = [];
    for (let n = 0; n < 50000; n++) if (Math.round(n / v.s[0] + 1e-9) * v.s[0] === v.ab[0] && Math.round(n / v.s[1] + 1e-9) * v.s[1] === v.ab[1]) want.push(n);
    if (answers[0].text !== want.join(', ')) p.push('values');
    return p;
  },

  key: (v) => `${v.value}|${v.unit}|${v.trunc}|${v.count}|${v.unitN}|${v.s}|${v.ab}` + (version(v) ? `|${v.tier}|${v.k}|${v.sfMant}|${v.sfExp}|${v.sides}|${v.cap}|${v.cut}` : ''),
});

/** A tier's own version of the question (KS3 and Higher); Foundation uses the code above. */
interface Version {
  generate(rng: Rng, base: V): V;
  render(v: V): QuestionContent;
  answer(v: V): PartAnswer[];
  markScheme(v: V): MarkStep[][];
  check(v: V, answers: PartAnswer[]): string[];
}
const version = (v: V): Version | null => (v.tier === 'KS3' ? ks3 : v.tier === 'H' ? higher : null);

const TENTH = Q.of(1, 10);
const HALF_TENTH = Q.of(1, 20);
/** Multiples of k in the whole numbers that round to `count` (nearest 10). */
const multiplesIn = (count: number, k: number) => Array.from({ length: 10 }, (_, i) => count - 5 + i).filter((n) => n % k === 0);

/**
 * KS3: the least value and error interval of a rounded measurement, with a
 * boundary value to reason about (Practice), rounding combined with sharing equally
 * to pin down a whole number (Apply), and a number that is both rounded and
 * truncated to 1 decimal place, so the two intervals overlap (Extend).
 */
const ks3: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      const what = rng.int(0, MEASURES.length - 1);
      const unit = rng.pick([Q.of(1), Q.of(10), TENTH]);
      const steps = unit.gt(1) ? rng.int(3, 40) : unit.eq(1) ? rng.int(12, 95) : rng.int(12, 950);
      ensure(!unit.lt(1) || steps % 10 !== 0, 'last decimal digit not zero');
      return { ...base, what, unit, value: unit.mul(steps) };
    }
    if (base.level === 'core') {
      const count = 10 * rng.int(4, 15);
      const k = rng.pick([6, 7, 8, 9, 11, 12].filter((x) => multiplesIn(count, x).length === 1 && multiplesIn(count, x)[0] !== count));
      ensure(k !== undefined, 'exactly one way to share');
      return { ...base, count, unitN: 10, k };
    }
    const value = Q.of(rng.int(12, 99), 10);
    ensure(!value.isInt(), 'rounded value has a decimal');
    const trunc = rng.chance(0.5) ? value : value.sub(TENTH);
    ensure(!trunc.isInt(), 'truncated value has a decimal');
    return { ...base, value, trunc };
  },
  render(v) {
    if (v.level === 'foundational') {
      const m = MEASURES[v.what];
      const h = v.unit.div(2);
      return {
        stem: lines(`The ${m.noun} of ${m.of} is ${m.sym} ${m.unit}.`, `${m.sym} rounded to ${unitWords(v.unit)} is ${dec(v.value)}`),
        parts: [
          part('a', 1, text(`Write down the least possible value of ${m.sym}.`)),
          part('b', 1, text(`Write down the error interval for ${m.sym}.`)),
          part('c', 1, text(`${v.name} says, “${m.sym} could be ${dec(v.value.add(h))} ${m.unit}.”`), text(`Is ${v.name} right?`), text('Give a reason for your answer.')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines('There are some sweets in a jar.', `The number of sweets, correct to the nearest 10, is ${v.count}`, `The sweets can be shared equally between ${v.k} children with none left over.`),
        parts: [part('a', 1, text('Write down the least possible number of sweets in the jar.')), part('b', 2, text('Work out the number of sweets in the jar.'))],
      };
    }
    return {
      stem: lines(`$x$ rounded to 1 decimal place is ${dec(v.value)}`, `$x$ truncated to 1 decimal place is ${dec(v.trunc)}`),
      parts: [single(3, text('Write down the error interval for $x$'))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const m = MEASURES[v.what];
      const h = v.unit.div(2);
      return [{ text: `${dec(v.value.sub(h))} ${m.unit}` }, { text: interval(dec(v.value.sub(h)), m.sym, dec(v.value.add(h))) }, { text: `No, ${dec(v.value.add(h))} rounds up to ${dec(v.value.add(v.unit))}` }];
    }
    if (v.level === 'core') return [{ text: `${v.count - 5}` }, { text: `${multiplesIn(v.count, v.k!)[0]}` }];
    const [lo, hi] = overlap(v);
    return [{ text: interval(dec(lo), 'x', dec(hi)) }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const m = MEASURES[v.what];
      const h = v.unit.div(2);
      return [
        [step('B1', `${dec(v.value)} ${MINUS} ${dec(h)} = ${dec(v.value.sub(h))}`, `Half of ${dec(v.unit)} below. ${dec(v.value.sub(h))} rounds up to ${dec(v.value)}, so it is included.`)],
        [step('B1', interval(dec(v.value.sub(h)), m.sym, dec(v.value.add(h))), 'Half a unit either side, with ≤ at the bottom and < at the top.')],
        [step('C1', `No, ${dec(v.value.add(h))} rounds up to ${dec(v.value.add(v.unit))}`, `${m.sym} can be as close to ${dec(v.value.add(h))} as you like, but not equal to it.`)],
      ];
    }
    if (v.level === 'core') {
      const n = multiplesIn(v.count, v.k!)[0];
      return [
        [step('B1', `${v.count} ${MINUS} 5 = ${v.count - 5}`, `${v.count - 5} is the smallest whole number that rounds to ${v.count}.`)],
        [step('M1', `${v.count - 5}, ${v.count - 4}, …, ${v.count + 4}`, `List the possible numbers: ${v.count + 5} would round up to ${v.count + 10}.`), step('A1', `${n} = ${v.k} ${TIMES} ${n / v.k!}`, `It must be in the ${v.k} times table. ${n} is the only one in the list.`)],
      ];
    }
    const [lo, hi] = overlap(v);
    return [
      [
        step('M1', interval(dec(v.value.sub(HALF_TENTH)), 'x', dec(v.value.add(HALF_TENTH))), 'Rounding: up to half of 0.1 either side.'),
        step('M1', interval(dec(v.trunc), 'x', dec(v.trunc.add(TENTH))), 'Truncating chops off digits: x is at least the result, and less than 0.1 more.'),
        step('A1', interval(dec(lo), 'x', dec(hi)), 'x must be in both intervals: take the overlap.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      // Search a fine grid down from the value for the smallest that still rounds to it.
      const fine = v.unit.div(1000);
      const rounds = (x: Q) => x.div(v.unit).add(Q.of(1, 2)).floor() === v.value.div(v.unit).floor();
      let lo = v.value;
      while (rounds(lo.sub(fine))) lo = lo.sub(fine);
      return answers[0].text === `${dec(lo)} ${MEASURES[v.what].unit}` && !rounds(v.value.add(v.unit.div(2))) && answers[2].text.startsWith('No') ? [] : ['bounds'];
    }
    if (v.level === 'core') {
      const ok: number[] = [];
      for (let n = 0; n < 1000; n++) if (Math.round(n / 10 + 1e-9) * 10 === v.count && n % v.k! === 0) ok.push(n);
      return ok.length === 1 && answers[1].text === `${ok[0]}` && answers[0].text === `${v.count - 5}` ? [] : ['sweets'];
    }
    // Step through x in thousandths: keep those that round and truncate correctly.
    const ok: number[] = [];
    for (let t = 0; t < 10000; t++) if (Math.floor((t + 50) / 100) === Number(v.value.mul(10).toInt()) && Math.floor(t / 100) === Number(v.trunc.mul(10).toInt())) ok.push(t);
    const want = interval(dec(Q.of(ok[0], 1000)), 'x', dec(Q.of(ok[ok.length - 1] + 1, 1000)));
    return answers[0].text === want ? [] : ['overlap'];
  },
};

/** KS3 stretch: the overlap of the rounding and truncation intervals. */
function overlap(v: V): [Q, Q] {
  const lo = v.value.sub(HALF_TENTH).gt(v.trunc) ? v.value.sub(HALF_TENTH) : v.trunc;
  const hi = v.value.add(HALF_TENTH).lt(v.trunc.add(TENTH)) ? v.value.add(HALF_TENTH) : v.trunc.add(TENTH);
  return [lo, hi];
}

const sfValue = (v: V, offset: Q = Q.of(0)) => Q.of(v.sfMant!).add(offset).mul(Q.of(10).pow(v.sfExp!));

/**
 * Higher: an error interval to 2 significant figures and the upper bound of a
 * perimeter (Practice), the number of coaches needed to be certain everyone has a
 * seat, from the upper bound (Apply), and the lower bound of a difference, with
 * mixed units (Extend).
 */
const higher: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      const sfMant = rng.int(11, 99);
      ensure(sfMant % 10 !== 0, 'both significant figures show');
      const a = rng.int(6, 25);
      const b = rng.int(3, 19);
      ensure(a > b, 'the length is the longer side');
      return { ...base, sfMant, sfExp: rng.pick([-3, -2, 1, 2]), sides: [a, b] };
    }
    if (base.level === 'core') {
      const unitN = rng.pick([10, 100]);
      const count = unitN * (unitN === 10 ? rng.int(12, 60) : rng.int(12, 60));
      const cap = rng.pick(unitN === 10 ? [12, 15, 16, 25] : [25, 40, 50, 75]);
      const upper = count + unitN / 2 - 1;
      ensure(Math.ceil(upper / cap) > Math.ceil(count / cap), 'the upper bound needs another coach');
      return { ...base, count, unitN, cap, what: rng.int(0, 1) };
    }
    const value = Q.of(rng.int(12, 48), 10);
    ensure(!value.isInt(), 'the length shows its decimal place');
    return { ...base, value, cut: rng.int(25, 95) };
  },
  render(v) {
    if (v.level === 'foundational') {
      const [a, b] = v.sides!;
      return {
        stem: [],
        parts: [
          part('a', 2, text(`$y$ rounded to 2 significant figures is ${dec(sfValue(v))}`), text('Write down the error interval for $y$.')),
          part('b', 2, text(`A rectangle has length ${a} cm and width ${b} cm.`), text('Both measurements are correct to the nearest centimetre.'), text('Work out the upper bound for the perimeter of the rectangle.')),
        ],
      };
    }
    if (v.level === 'core') {
      const c = COUNTS[v.what];
      return {
        stem: lines(`The number of ${c.what} was ${int(v.count)}, correct to the nearest ${int(v.unitN)}`, `All the ${c.noun} travel home by coach.`, `Each coach can carry ${v.cap} ${c.noun}.`),
        parts: [part('a', 1, text(`Write down the greatest possible number of ${c.noun}.`)), part('b', 2, text('Work out the least number of coaches needed to be certain that everyone has a seat.'))],
      };
    }
    return {
      stem: lines(`${v.name} has a plank of wood of length ${dec(v.value)} m, correct to 1 decimal place.`, `${v.name} cuts off a piece of length ${v.cut} cm, correct to the nearest centimetre.`),
      parts: [single(3, text('Work out the lower bound for the length of the wood that is left.'), text('Give your answer in centimetres.'))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const [a, b] = v.sides!;
      return [{ text: interval(dec(sfValue(v, Q.of(-1, 2))), 'y', dec(sfValue(v, Q.of(1, 2)))) }, { text: `${2 * (a + b) + 2} cm` }];
    }
    if (v.level === 'core') {
      const upper = v.count + v.unitN / 2 - 1;
      return [{ text: int(upper) }, { text: `${Math.ceil(upper / v.cap!)} coaches` }];
    }
    return [{ text: `${dec(v.value.sub(HALF_TENTH).mul(100).sub(Q.of(2 * v.cut! + 1, 2)))} cm` }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const [a, b] = v.sides!;
      const lo = dec(sfValue(v, Q.of(-1, 2)));
      const hi = dec(sfValue(v, Q.of(1, 2)));
      const place = dec(Q.of(10).pow(v.sfExp!));
      return [
        [step('B1', `${lo} or ${hi}`, `The second significant figure is in the ${place}s place: go half of ${place} either side.`), step('B1', interval(lo, 'y', hi), 'Use ≤ at the bottom and < at the top.')],
        [step('M1', `2 ${TIMES} (${dec(Q.of(2 * a + 1, 2))} + ${dec(Q.of(2 * b + 1, 2))})`, 'Use the upper bound of each side: half a centimetre more.'), step('A1', `${2 * (a + b) + 2} cm`, 'Upper bounds of the sides give the upper bound of the perimeter.')],
      ];
    }
    if (v.level === 'core') {
      const c = COUNTS[v.what];
      const upper = v.count + v.unitN / 2 - 1;
      const n = Math.ceil(upper / v.cap!);
      return [
        [step('B1', `${int(v.count + v.unitN / 2)} ${MINUS} 1 = ${int(upper)}`, `${int(v.count + v.unitN / 2)} would round up, and ${c.noun} come in whole numbers.`)],
        [step('M1', `${int(upper)} ${DIV} ${v.cap} = ${dec(Q.of(upper, v.cap!).terminatesWithin(2) ? Q.of(upper, v.cap!) : Q.of(Q.of(upper * 100, v.cap!).floor(), 100))}${Q.of(upper, v.cap!).terminatesWithin(2) ? '' : '…'}`, 'Plan for the greatest possible number, not the rounded one.'), step('A1', `${n} coaches`, `Round UP. ${int(v.count)} ${DIV} ${v.cap} would only need ${Math.ceil(v.count / v.cap!)}, which might not be enough.`)],
      ];
    }
    const lo = v.value.sub(HALF_TENTH);
    return [
      [
        step('B1', `${dec(lo)} m = ${dec(lo.mul(100))} cm`, 'Lower bound of the plank, changed to centimetres.'),
        step('B1', `${dec(Q.of(2 * v.cut! + 1, 2))} cm`, 'Upper bound of the piece cut off.'),
        step('A1', `${dec(lo.mul(100))} ${MINUS} ${dec(Q.of(2 * v.cut! + 1, 2))} = ${dec(lo.mul(100).sub(Q.of(2 * v.cut! + 1, 2)))} cm`, 'Least left = smallest plank − biggest piece. Subtracting the lower bound would give too much.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      // Bounds from the place value of the 2nd significant figure, written as a decimal.
      const unit = 10 ** v.sfExp!;
      const lo = (v.sfMant! - 0.5) * unit;
      const hi = (v.sfMant! + 0.5) * unit;
      const near = (s: string, x: number) => Math.abs(Number(s.replace(/\s/g, '')) - x) < 1e-9;
      const m = answers[0].text.match(/\$(.+) \\le y < (.+)\$/);
      const [a, b] = v.sides!;
      let per = 0;
      for (const side of [a, a, b, b]) per += side + 0.5;
      return m && near(m[1], lo) && near(m[2], hi) && answers[1].text === `${per} cm` ? [] : ['bounds'];
    }
    if (v.level === 'core') {
      let most = v.count;
      while (Math.floor((most + 1 + v.unitN / 2) / v.unitN) * v.unitN === v.count) most++;
      let coaches = 0;
      while (coaches * v.cap! < most) coaches++;
      return answers[0].text === int(most) && answers[1].text === `${coaches} coaches` ? [] : ['coaches'];
    }
    // In millimetres: the plank is at least 10 × (100 × value − 5) mm; the piece is under 10 × cut + 5 mm.
    const plankMm = Number(v.value.mul(1000).toInt()) - 50;
    const pieceMm = 10 * v.cut! + 5;
    return answers[0].text === `${dec(Q.of(plankMm - pieceMm, 10))} cm` ? [] : ['lower bound'];
  },
};
