import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { approx, dec, ensure, frac, hoursMinutes, reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on June 2022 2H Q11 (6 workers take 14½ days: show that 13 workers
 * can finish in less than 7 days) and November 2022 2F Q16 (4 pipes fill a lake
 * in 12 hours: how long for 6 pipes to fill a quarter of it?). The examiner
 * reports say most errors come from treating these as DIRECT proportion, so the
 * notes ask "should the answer be bigger or smaller?".
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** KS3 and Higher versions (see ALT). */
  e: Record<string, number>;
  name: string;
  ctx: number;
  n1: number; // workers / pipes
  t1: Q; // time for n1
  n2: number;
  part: Q; // core: fraction of the job
  limit: number; // stretch: deadline
}

const JOBS = [
  { who: 'builders', job: 'build a wall', unit: 'days' },
  { who: 'painters', job: 'paint all the classrooms in a school', unit: 'days' },
  { who: 'workers', job: 'pick all the apples in an orchard', unit: 'hours' },
];
const TANKS = [
  { what: 'pipes', job: 'fill a swimming pool', partJob: (f: string) => `fill ${f} of the swimming pool` },
  { what: 'pumps', job: 'empty a flooded car park', partJob: (f: string) => `empty ${f} of the car park` },
  { what: 'hoses', job: 'fill a garden pond', partJob: (f: string) => `fill ${f} of the pond` },
];

/** "14½ days" style: show halves and quarters as fractions. */
const timeText = (t: Q, unit: string) => (t.isInt() ? `${t.toInt()} ${unit}` : `${dec(t)} ${unit}`);

export default defineTemplate<V>({
  id: 'ratio-inverse-work',
  title: 'Inverse proportion: workers and time',
  strand: 'Ratio & Proportion',
  subtopic: 'Direct & inverse proportion',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier !== 'F') {
      const [name] = names(rng, 1);
      return ALT[`${tier}.${level}`].gen(rng, { level, tier, e: {}, name, ctx: 0, n1: 0, t1: Q.of(0), n2: 0, part: Q.of(1), limit: 0 });
    }
    const [name] = names(rng, 1);
    const base: V = { level, tier, e: {}, name, ctx: 0, n1: 0, t1: Q.of(0), n2: 0, part: Q.of(1), limit: 0 };
    if (level === 'foundational') {
      const n1 = rng.int(2, 12);
      const n2 = rng.int(2, 15);
      const t1 = Q.of(rng.int(2, 30));
      ensure(n1 !== n2, 'a different number of workers');
      const t2 = t1.mul(n1).div(n2);
      ensure(t2.terminatesWithin(calc === 'calc' ? 2 : 1) && t2.mul(2).isInt(), 'the new time is a whole or half number');
      return { ...base, ctx: rng.int(0, JOBS.length - 1), n1, n2, t1 };
    }
    if (level === 'core') {
      const n1 = rng.int(2, 8);
      const n2 = rng.int(2, 10);
      const t1 = Q.of(rng.int(3, 24));
      const part = rng.pick([Q.of(1, 2), Q.of(1, 4), Q.of(3, 4), Q.of(1, 3), Q.of(2, 3)]);
      ensure(n1 !== n2, 'different numbers of pipes');
      const t2 = t1.mul(n1).div(n2).mul(part);
      // Whole minutes.
      ensure(t2.mul(60).isInt() && t2.toNumber() >= 0.5, 'a time in whole minutes');
      return { ...base, ctx: rng.int(0, TANKS.length - 1), n1, n2, t1, part };
    }
    // Stretch: the fewest workers needed to finish within a deadline.
    const n1 = rng.int(3, 10);
    const t1 = Q.of(rng.int(8, 40) * 2 + 1, 2); // e.g. 14½
    const total = t1.mul(n1); // worker-days
    const limit = rng.int(3, Math.max(4, Math.floor(t1.toNumber()) - 1));
    const need = Math.ceil(total.div(limit).toNumber() - 1e-9);
    ensure(!total.div(limit).isInt() && need > n1 && need <= 40, 'a deadline that needs more workers, not a whole number');
    return { ...base, ctx: rng.int(0, JOBS.length - 1), n1, t1, limit };
  },

  validate(v) {
    if (v.tier !== 'F') return Object.values(v.e).every((x) => x >= 0) ? [] : ['positive values'];
    return v.n1 > 0 ? [] : ['workers'];
  },

  render(v) {
    if (v.tier !== 'F') return alt(v).render(v);
    if (v.level === 'core') {
      const c = TANKS[v.ctx];
      return {
        stem: lines(`It takes ${v.n1} ${c.what} ${timeText(v.t1, 'hours')} to ${c.job}.`, `The ${c.what} all work at the same rate.`),
        parts: [single(3, text(`How long would it take ${v.n2} ${c.what} to ${c.partJob(frac(v.part))}?`), text('Give your answer in hours and minutes.'))],
      };
    }
    const c = JOBS[v.ctx];
    if (v.level === 'foundational') {
      return {
        stem: lines(`It takes ${v.n1} ${c.who} ${timeText(v.t1, c.unit)} to ${c.job}.`, `All the ${c.who} work at the same rate.`),
        parts: [single(3, text(`How long would it take ${v.n2} ${c.who} to ${c.job.replace(' a ', ' the ')}?`))],
      };
    }
    return {
      stem: lines(`It takes ${v.n1} ${c.who} ${timeText(v.t1, c.unit)} to ${c.job}.`, `All the ${c.who} work at the same rate.`, `${v.name} wants the job done in ${v.limit} ${c.unit} or less.`),
      parts: [single(3, text(`What is the least number of ${c.who} ${v.name} needs?`), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    if (v.tier !== 'F') return alt(v).answer(v);
    if (v.level === 'foundational') return [{ text: timeText(v.t1.mul(v.n1).div(v.n2), JOBS[v.ctx].unit) }];
    if (v.level === 'core') return [{ text: hoursMinutes(v.t1.mul(v.n1).div(v.n2).mul(v.part).mul(60).toInt()) }];
    const need = Math.ceil(v.t1.mul(v.n1).div(v.limit).toNumber() - 1e-9);
    return [{ text: `${need} ${JOBS[v.ctx].who}` }];
  },

  markScheme(v) {
    if (v.tier !== 'F') return alt(v).scheme(v);
    const total = v.t1.mul(v.n1);
    if (v.level === 'foundational') {
      const c = JOBS[v.ctx];
      const t2 = total.div(v.n2);
      return [
        [
          step('M1', `${v.n1} ${TIMES} ${dec(v.t1)} = ${dec(total)} ${c.unit} for 1 ${c.who.replace(/s$/, '')}`, `One worker on their own would take ${v.n1} times as long.`),
          step('M1', `${dec(total)} ${DIV} ${v.n2}`, `More ${c.who} means LESS time: divide, don't multiply.`),
          step('A1', timeText(t2, c.unit), v.n2 > v.n1 ? 'More workers, so the answer should be smaller: check it is.' : 'Fewer workers, so the answer should be bigger: check it is.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const c = TANKS[v.ctx];
      const whole = total.div(v.n2);
      const t = whole.mul(v.part);
      return [
        [
          step('P1', `${v.n1} ${TIMES} ${dec(v.t1)} = ${dec(total)} hours with 1 ${c.what.replace(/s$/, '')}; ${dec(total)} ${DIV} ${v.n2} = ${approx(whole)} hours with ${v.n2}`, `Inverse proportion: more ${c.what}, less time. Should your answer be bigger or smaller? Check it is.`),
          step('P1', `${frac(v.part)} ${TIMES} ${approx(whole)}`, `Only ${frac(v.part)} of the job is needed.`),
          step('A1', hoursMinutes(t.mul(60).toInt()), `${dec(t.mul(60))} minutes, written in hours and minutes.`),
        ],
      ];
    }
    const c = JOBS[v.ctx];
    const need = Math.ceil(total.div(v.limit).toNumber() - 1e-9);
    return [
      [
        step('P1', `${v.n1} ${TIMES} ${dec(v.t1)} = ${dec(total)} ${c.unit} for 1 ${c.who.replace(/s$/, '')}`, 'Find the total amount of work: number of workers × time.'),
        step('P1', `${dec(total)} ${DIV} ${v.limit} = ${approx(total.div(v.limit))}`, `Number of ${c.who} needed to finish in ${v.limit} ${c.unit}.`),
        step('A1', `${need} ${c.who}`, `Round UP: ${need - 1} ${c.who} would take ${approx(total.div(need - 1))} ${c.unit}, which is too long.`),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'F') return [];
    const j = JOBS[v.ctx];
    if (v.level === 'foundational') {
      return [{ value: Math.round(v.t1.mul(v.n2).div(v.n1).toNumber() * 100) / 100, say: `With more ${j.who}, the job should take less time, not more. Find the time for one first (multiply by ${v.n1}), then share it between ${v.n2}.` }];
    }
    if (v.level === 'stretch') {
      const exact = v.t1.mul(v.n1).div(v.limit).toNumber();
      return [{ value: `${Math.floor(exact)} ${j.who}`, say: `With that many the job would not be finished in time. You need a whole number of ${j.who}, so round UP.` }];
    }
    return [];
  },
  check(v, answers) {
    if (v.tier !== 'F') return alt(v).check(v, answers);
    const p: string[] = [];
    // Work rate per worker per unit time = 1 / (n1 × t1). Simulate the job.
    const rate = Q.of(1).div(v.t1.mul(v.n1));
    if (v.level === 'foundational') {
      const t = Q.of(1).div(rate.mul(v.n2));
      if (answers[0].text !== timeText(t, JOBS[v.ctx].unit)) p.push('time');
      return p;
    }
    if (v.level === 'core') {
      const t = v.part.div(rate.mul(v.n2));
      const m = /(?:(\d+) hours?)?\s*(?:(\d+) minutes?)?/.exec(answers[0].text)!;
      const mins = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
      if (!t.mul(60).eq(mins)) p.push('time');
      return p;
    }
    let n = 1;
    while (rate.mul(n).mul(v.limit).lt(1)) n++;
    if (answers[0].text !== `${n} ${JOBS[v.ctx].who}`) p.push(`expected ${n}`);
    return p;
  },

  key: (v) => (v.tier !== 'F' ? `${v.tier}|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.ctx}|${v.n1}|${v.t1}|${v.n2}|${v.part}|${v.limit}`,
});

// ---------------------------------------------------------------- KS3 and Higher
// Foundation keeps the questions above. KS3 builds up from one worker, finds the
// number of workers for a time, and has workers joining part-way through. Higher
// has two factors (workers and hours a day), extra workers after a delay to meet
// a deadline, and two kinds of pump working together.

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
const alt = (v: V) => ALT[`${v.tier}.${v.level}`];
const range = (lo: number, hi: number) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, i) => lo + i);
const one = (who: string) => who.replace(/s$/, '');
const the = (job: string) => job.replace(' a ', ' the ');
const PUMPS = [
  { big: 'large pumps', small: 'small pumps', job: 'empty a flooded basement' },
  { big: 'large hoses', small: 'small hoses', job: 'fill a paddling pool' },
  { big: 'large pipes', small: 'small pipes', job: 'fill a water tank' },
];

const ALT: Record<string, Alt> = {
  // KS3 Practice: one worker first, then the new number of workers.
  'KS3.foundational': {
    gen(rng, v) {
      const n1 = rng.int(2, 8);
      const t1 = rng.int(3, 15);
      const ok = range(2, 12).filter((n) => n !== n1 && (n1 * t1 * 2) % n === 0 && n <= n1 * t1);
      ensure(ok.length > 0, 'a whole or half number of days');
      const n2 = rng.pick(ok);
      return { ...v, e: { c: rng.int(0, JOBS.length - 1), n1, t1, n2 } };
    },
    render(v) {
      const { c, n1, t1, n2 } = v.e;
      const j = JOBS[c];
      return {
        stem: lines(`It takes ${n1} ${j.who} ${t1} ${j.unit} to ${j.job}.`, `All the ${j.who} work at the same rate.`),
        parts: [part('a', 1, text(`How long would it take 1 ${one(j.who)} to ${the(j.job)}?`)), part('b', 2, text(`How long would it take ${n2} ${j.who} to ${the(j.job)}?`))],
      };
    },
    answer: (v) => [{ text: `${v.e.n1 * v.e.t1} ${JOBS[v.e.c].unit}` }, { text: timeText(Q.of(v.e.n1 * v.e.t1, v.e.n2), JOBS[v.e.c].unit) }],
    scheme(v) {
      const { c, n1, t1, n2 } = v.e;
      const j = JOBS[c];
      return [
        [step('B1', `${n1} ${TIMES} ${t1} = ${n1 * t1} ${j.unit}`, `One ${one(j.who)} on their own takes ${n1} times as long.`)],
        [step('M1', `${n1 * t1} ${DIV} ${n2}`, `${n2} ${j.who} share the work, so it takes less time than 1 ${one(j.who)}.`), step('A1', timeText(Q.of(n1 * t1, n2), j.unit), 'Should it be more or less than before? Check it is.')],
      ];
    },
    check(v, a) {
      // Work rate: each worker does 1/(n1 t1) of the job per unit of time.
      const rate = Q.of(1, v.e.n1 * v.e.t1);
      const u = JOBS[v.e.c].unit;
      return a[0].text === timeText(Q.of(1).div(rate), u) && a[1].text === timeText(Q.of(1).div(rate.mul(v.e.n2)), u) ? [] : ['times'];
    },
  },
  // KS3 Apply: how many workers are needed to finish in a given time?
  'KS3.core': {
    gen(rng, v) {
      const n1 = rng.int(2, 10);
      const t1 = rng.int(3, 24);
      const ok = range(2, 20).filter((t) => t !== t1 && (n1 * t1) % t === 0 && (n1 * t1) / t <= 30);
      ensure(ok.length > 0, 'a whole number of workers');
      const t2 = rng.pick(ok);
      return { ...v, e: { c: rng.int(0, JOBS.length - 1), n1, t1, t2 } };
    },
    render(v) {
      const { c, n1, t1, t2 } = v.e;
      const j = JOBS[c];
      return {
        stem: lines(`It takes ${n1} ${j.who} ${t1} ${j.unit} to ${j.job}.`, `All the ${j.who} work at the same rate.`, `${v.name} wants the job done in ${t2} ${j.unit}.`),
        parts: [single(3, text(`How many ${j.who} are needed?`))],
      };
    },
    answer: (v) => [{ text: `${(v.e.n1 * v.e.t1) / v.e.t2} ${JOBS[v.e.c].who}` }],
    scheme(v) {
      const { c, n1, t1, t2 } = v.e;
      const j = JOBS[c];
      const need = (n1 * t1) / t2;
      return [
        [
          step('M1', `${n1} ${TIMES} ${t1} = ${n1 * t1} ${j.unit} for 1 ${one(j.who)}`, 'The total amount of work: number of workers × time.'),
          step('M1', `${n1 * t1} ${DIV} ${t2}`, `Share the work out so that it fits into ${t2} ${j.unit}.`),
          step('A1', `${need} ${j.who}`, t2 < t1 ? 'Less time, so more workers: check your answer is bigger.' : 'More time, so fewer workers: check your answer is smaller.'),
        ],
      ];
    },
    check(v, a) {
      // Try 1, 2, 3, … workers until the job fits exactly.
      const { c, n1, t1, t2 } = v.e;
      let n = 1;
      while (n * t2 < n1 * t1) n++;
      return a[0].text === `${n} ${JOBS[c].who}` && n * t2 === n1 * t1 ? [] : ['workers'];
    },
  },
  // KS3 Extend: more workers join part-way through the job.
  'KS3.stretch': {
    gen(rng, v) {
      const n1 = rng.int(2, 8);
      const t1 = rng.int(6, 24);
      const d = rng.int(1, t1 - 3);
      const ok = range(1, 6).filter((k) => (n1 * (t1 - d) * 2) % (n1 + k) === 0);
      ensure(ok.length > 0, 'a whole or half number of days at the end');
      const k = rng.pick(ok);
      return { ...v, e: { c: rng.int(0, JOBS.length - 1), n1, t1, d, k } };
    },
    render(v) {
      const { c, n1, t1, d, k } = v.e;
      const j = JOBS[c];
      return {
        stem: lines(`It would take ${n1} ${j.who} ${t1} ${j.unit} to ${j.job}.`, `All the ${j.who} work at the same rate.`, `The ${n1} ${j.who} start the job.`, `After ${d} ${d === 1 ? j.unit.replace(/s$/, '') : j.unit}, ${k} more ${k === 1 ? one(j.who) : j.who} join them.`),
        parts: [single(4, text(`How long does the whole job take?`))],
      };
    },
    answer(v) {
      const { c, n1, t1, d, k } = v.e;
      return [{ text: timeText(Q.of(n1 * (t1 - d), n1 + k).add(d), JOBS[c].unit) }];
    },
    scheme(v) {
      const { c, n1, t1, d, k } = v.e;
      const j = JOBS[c];
      const W = n1 * t1;
      const rest = Q.of(n1 * (t1 - d), n1 + k);
      return [
        [
          step('P1', `${n1} ${TIMES} ${t1} = ${W} ${j.unit} of work for 1 ${one(j.who)}`, 'The total amount of work.'),
          step('P1', `${n1} ${TIMES} ${d} = ${n1 * d} done, ${W} ${MINUS} ${n1 * d} = ${W - n1 * d} left`, `Work done in the first ${d} ${j.unit}, and what is still to do.`),
          step('P1', `${W - n1 * d} ${DIV} ${n1 + k} = ${dec(rest)}`, `Now there are ${n1} + ${k} = ${n1 + k} ${j.who} sharing the rest.`),
          step('A1', `${d} + ${dec(rest)} = ${timeText(rest.add(d), j.unit)}`, 'Add on the time before the others joined.'),
        ],
      ];
    },
    check(v, a) {
      // Simulate: fraction of the job done per unit of time, before and after.
      const { c, n1, t1, d, k } = v.e;
      const done = Q.of(n1 * d, n1 * t1);
      const after = Q.of(1).sub(done).div(Q.of(n1 + k, n1 * t1));
      return a[0].text === timeText(after.add(d), JOBS[c].unit) ? [] : ['time'];
    },
  },
  // Higher Practice: two factors, workers and hours worked each day.
  'H.foundational': {
    gen(rng, v) {
      // Work backwards from the answer, so the days come out whole (a few tries before giving up).
      for (let i = 0; i < 20; i++) {
        const n2 = rng.int(3, 15);
        const h2 = rng.int(5, 10);
        const W = n2 * h2 * rng.int(3, 30);
        const ok = range(3, 12).flatMap((n) => range(5, 9).map((h) => [n, h])).filter(([n, h]) => h !== h2 && n !== n2 && W % (n * h) === 0 && W / (n * h) >= 4 && W / (n * h) <= 30 && W / (n * h) !== W / (n2 * h2));
        if (!ok.length) continue;
        const [n1, h1] = rng.pick(ok);
        return { ...v, e: { n1, h1, d1: W / (n1 * h1), n2, h2, c: rng.int(0, 1) } };
      }
      return reject('a whole number of days');
    },
    render(v) {
      const { n1, h1, d1, n2, h2, c } = v.e;
      const j = JOBS[c];
      return {
        stem: lines(`${n1} ${j.who} each work ${h1} hours a day.`, `It takes them ${d1} days to ${j.job}.`, `All the ${j.who} work at the same rate.`),
        parts: [single(3, text(`How many days would it take ${n2} ${j.who}, each working ${h2} hours a day, to ${the(j.job)}?`))],
      };
    },
    answer: (v) => [{ text: `${(v.e.n1 * v.e.h1 * v.e.d1) / (v.e.n2 * v.e.h2)} days` }],
    scheme(v) {
      const { n1, h1, d1, n2, h2, c } = v.e;
      const W = n1 * h1 * d1;
      return [
        [
          step('P1', `${n1} ${TIMES} ${h1} ${TIMES} ${d1} = ${W} hours of work`, `The whole job is ${W} hours for 1 ${one(JOBS[c].who)}.`),
          step('P1', `${n2} ${TIMES} ${h2} = ${n2 * h2} hours of work each day; ${W} ${DIV} ${n2 * h2}`, 'Hours of work done each day by the new team.'),
          step('A1', `${W / (n2 * h2)} days`, 'More workers or longer days means fewer days: check the direction.'),
        ],
      ];
    },
    check(v, a) {
      // Scale one factor at a time: days ∝ 1/workers and ∝ 1/hours.
      const { n1, h1, d1, n2, h2 } = v.e;
      const d = Q.of(d1).mul(Q.of(n1, n2)).mul(Q.of(h1, h2));
      return a[0].text === `${dec(d)} days` ? [] : ['days'];
    },
  },
  // Higher Apply: after a delay, how many extra workers to meet a deadline?
  'H.core': {
    gen(rng, v) {
      const n1 = rng.int(3, 10);
      const t1 = rng.int(10, 30);
      const d = rng.int(2, Math.floor(t1 / 2));
      const rest = n1 * (t1 - d);
      const ok = range(d + 2, t1 - 2).filter((T) => rest % (T - d) !== 0 && Math.ceil(rest / (T - d)) - n1 <= 25);
      ensure(ok.length > 0, 'needs rounding up, and extra workers');
      const T = rng.pick(ok);
      return { ...v, e: { c: rng.int(0, JOBS.length - 1), n1, t1, d, T } };
    },
    render(v) {
      const { c, n1, t1, d, T } = v.e;
      const j = JOBS[c];
      return {
        stem: lines(`${n1} ${j.who} would take ${t1} ${j.unit} to ${j.job}.`, `All the ${j.who} work at the same rate.`, `The ${n1} ${j.who} work for ${d} ${j.unit}.`, `${v.name} then decides the whole job must be finished within ${T} ${j.unit} of the start.`, `More ${j.who} join for the rest of the job.`),
        parts: [single(4, text(`Work out the least number of extra ${j.who} needed.`)), ],
      };
    },
    answer(v) {
      const { c, n1, t1, d, T } = v.e;
      return [{ text: `${Math.ceil((n1 * (t1 - d)) / (T - d)) - n1} ${JOBS[c].who}` }];
    },
    scheme(v) {
      const { c, n1, t1, d, T } = v.e;
      const j = JOBS[c];
      const rest = n1 * (t1 - d);
      const need = Math.ceil(rest / (T - d));
      return [
        [
          step('P1', `${n1} ${TIMES} (${t1} ${MINUS} ${d}) = ${rest} ${j.unit} of work left`, `After ${d} ${j.unit}, the ${n1} ${j.who} would still need ${t1 - d} more ${j.unit}.`),
          step('P1', `${T} ${MINUS} ${d} = ${T - d} ${j.unit} left; ${rest} ${DIV} ${T - d} = ${approx(Q.of(rest, T - d))}`, 'The number of workers needed for the time that is left.'),
          step('P1', `${need} ${j.who} needed`, `Round UP: ${need - 1} would not finish in time.`),
          step('A1', `${need} ${MINUS} ${n1} = ${need - n1} extra ${j.who}`, `The ${n1} already there count towards the total.`),
        ],
      ];
    },
    check(v, a) {
      // Try 1, 2, 3, … extra workers until the remaining work fits.
      const { c, n1, t1, d, T } = v.e;
      let x = 0;
      while ((n1 + x) * (T - d) < n1 * (t1 - d)) x++;
      return a[0].text === `${x} ${JOBS[c].who}` ? [] : [`expected ${x}`];
    },
  },
  // Higher Extend: two kinds of pump working together (adding rates).
  'H.stretch': {
    gen(rng, v) {
      const a = rng.int(2, 6);
      const ta = rng.int(2, 12);
      const b = rng.int(2, 8);
      const tb = rng.int(3, 16);
      const time = (c: number, d: number) => Q.of(1).div(Q.of(c, a * ta).add(Q.of(d, b * tb)));
      const ok = range(1, 4).flatMap((c) => range(1, 5).map((d) => [c, d])).filter(([c, d]) => time(c, d).mul(60).isInt() && !time(c, d).isInt() && time(c, d).gt(1) && (c !== a || d !== b));
      ensure(a * ta < b * tb && ok.length > 0, 'a time in whole minutes');
      const [c, d] = rng.pick(ok);
      return { ...v, e: { k: rng.int(0, PUMPS.length - 1), a, ta, b, tb, c, d } };
    },
    render(v) {
      const { k, a, ta, b, tb, c, d } = v.e;
      const p = PUMPS[k];
      return {
        stem: lines(`${a} ${p.big} can ${p.job} in ${ta} hours.`, `${b} ${p.small} can ${the(p.job)} in ${tb} hours.`, `All the ${p.big} work at the same rate, and all the ${p.small} work at the same rate.`),
        parts: [single(4, text(`How long would it take ${c} ${c === 1 ? one(p.big) : p.big} and ${d} ${d === 1 ? one(p.small) : p.small}, working together, to ${the(p.job)}?`), text('Give your answer in hours and minutes.'))],
      };
    },
    answer(v) {
      const { a, ta, b, tb, c, d } = v.e;
      return [{ text: hoursMinutes(Q.of(1).div(Q.of(c, a * ta).add(Q.of(d, b * tb))).mul(60).toInt()) }];
    },
    scheme(v) {
      const { k, a, ta, b, tb, c, d } = v.e;
      const p = PUMPS[k];
      const rate = Q.of(c, a * ta).add(Q.of(d, b * tb));
      return [
        [
          step('P1', `1 ${one(p.big)} takes ${a} ${TIMES} ${ta} = ${a * ta} hours, so does ${frac(Q.of(1, a * ta))} of the job each hour`, 'Find how much ONE of them does in an hour.'),
          step('P1', `1 ${one(p.small)} takes ${b} ${TIMES} ${tb} = ${b * tb} hours, so does ${frac(Q.of(1, b * tb))} of the job each hour`, 'The same for the other kind.'),
          step('P1', `${c} ${TIMES} ${frac(Q.of(1, a * ta))} + ${d} ${TIMES} ${frac(Q.of(1, b * tb))} = ${frac(rate)} of the job each hour`, 'Working together, add what each one does in an hour.'),
          step('A1', `1 ${DIV} ${frac(rate)} = ${frac(Q.of(1).div(rate))} hours = ${hoursMinutes(Q.of(1).div(rate).mul(60).toInt())}`, 'The whole job takes 1 ÷ (fraction done each hour).'),
        ],
      ];
    },
    check(v, a) {
      // Minute by minute in "pump-minutes": count the minutes until the job is done.
      const { a: na, ta, b, tb, c, d } = v.e;
      const L = na * ta * 60 * b * tb; // job size in units where a large pump does b*tb units a minute
      const perMin = c * b * tb + d * na * ta;
      return L % perMin === 0 && a[0].text === hoursMinutes(L / perMin) ? [] : ['time'];
    },
  },
};
