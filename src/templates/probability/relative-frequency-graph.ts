import { defineTemplate, type DiagramSpec, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Reading a relative frequency graph: the relative frequency after every 10
 * trials, plotted and joined. Each value is a multiple of 0.05 so it can be read
 * from the grid exactly. Written for this site.
 *
 * - F: read a value and the number of successes; the best estimate and an
 *   expected number; is it fair?
 * - H: the graph stops early, then more results are given (new relative
 *   frequency); successes between two points on the graph; how many successes
 *   are needed next to reach a relative frequency.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  s: number[]; // successes after 10, 20, …, 10·s.length trials
  n0: number; // a number of trials the question asks about
  n1: number; // a second number of trials
  k: number; // more trials / successes / an estimate size
}

const CTX = [
  { act: (n: string) => `${n} throws a coin a number of times.`, ev: 'the coin lands on heads', rel: 'the coin landing on heads', again: 'throws the coin', need: 'the coin need to land on heads', evs: 'heads', trials: 'throws', p0: Q.of(1, 2), fair: 'the coin is fair' },
  { act: (n: string) => `${n} spins a spinner with four equal sections a number of times. One of the sections is red.`, ev: 'the spinner lands on red', rel: 'the spinner landing on red', again: 'spins the spinner', need: 'the spinner need to land on red', evs: 'reds', trials: 'spins', p0: Q.of(1, 4), fair: 'the spinner is fair' },
  { act: (n: string) => `${n} drops a drawing pin a number of times.`, ev: 'the pin lands point up', rel: 'the pin landing point up', again: 'drops the pin', need: 'the pin need to land point up', evs: 'point-up landings', trials: 'drops', p0: null, fair: '' },
  { act: (n: string) => `${n} takes a counter at random from a bag, notes its colour and puts it back, a number of times.`, ev: 'the counter is green', rel: 'taking a green counter', again: 'does this', need: 'the counter need to be green', evs: 'greens', trials: 'goes', p0: null, fair: '' },
] as const;

/** Successes s at n trials so that s/n is a multiple of 0.05, with at most 10 new successes per 10 trials. */
function walk(rng: Rng, p: Q, points: number): number[] {
  const out: number[] = [];
  let prev = 0;
  for (let i = 1; i <= points; i++) {
    const n = 10 * i;
    const step = n / gcd(n, 20);
    const spread = i <= 2 ? 0.25 : i <= 5 ? 0.15 : 0.08;
    const ok: number[] = [];
    for (let s = prev; s <= prev + 10; s++) if (s % step === 0 && Math.abs(s / n - p.toNumber()) <= spread + 1e-9) ok.push(s);
    if (!ok.length) reject('no reading on the grid');
    prev = rng.pick(ok);
    out.push(prev);
  }
  return out;
}
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const rf = (v: V, n: number) => Q.of(v.s[n / 10 - 1], n);
const H = (v: V) => v.tier === 'H';

function graph(v: V) {
  const n = v.s.length * 10;
  const pts = v.s.map((s, i) => [10 * (i + 1), Q.of(s, 10 * (i + 1)).toNumber()] as [number, number]);
  return diagram({
    type: 'grid',
    x: [0, n],
    y: [0, 1],
    xStep: 10,
    yStep: 0.05,
    xLabelEvery: 10,
    yLabelEvery: 0.1,
    xLabel: `Number of ${CTX[v.ctx].trials}`,
    yLabel: 'Relative frequency',
    paths: [{ points: pts, dots: true }],
  } as DiagramSpec);
}

export default defineTemplate<V>({
  id: 'prob-relative-frequency-graph',
  title: 'Relative frequency graphs',
  strand: 'Probability',
  subtopic: 'Experimental probability',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const fairQ = tier !== 'H' && level === 'stretch';
    const ctx = fairQ ? rng.int(0, 1) : rng.int(0, CTX.length - 1);
    const p0 = CTX[ctx].p0;
    // Fair or not: the true chance is well away from the fair value, or equal to it.
    let p = Q.of(rng.int(3, 16), 20);
    if (fairQ && p0) {
      const fair = rng.chance(0.4);
      p = fair ? p0 : Q.of(rng.pick([-6, -5, -4, 4, 5, 6]), 20).add(p0);
      ensure(p.gt(0) && p.lt(1), 'a probability');
    }
    const points = tier === 'H' && level !== 'core' ? rng.pick([5, 6]) : 10;
    const s = walk(rng, p, points);
    const v: V = { level, tier, name, ctx, s, n0: 0, n1: 0, k: 0 };
    if (!H(v)) {
      if (level === 'foundational') return { ...v, n0: rng.pick([20, 30, 40, 50, 60, 80]) };
      if (level === 'core') return { ...v, k: rng.pick([200, 300, 400, 500, 1000]) };
      // Fair: the last relative frequency must be clearly close to, or clearly far from, the fair value.
      const last = rf(v, 100);
      const gap = Math.abs(last.sub(p0!).toNumber());
      ensure(gap <= 0.05 || gap >= 0.15, 'a clear decision');
      return v;
    }
    if (level === 'foundational') {
      const n = points * 10;
      const more = rng.pick([20, 30, 40, 50]);
      const k = rng.int(Math.max(0, Math.round(p.toNumber() * more) - 3), Math.min(more, Math.round(p.toNumber() * more) + 3));
      const total = s[points - 1] + k;
      ensure(Q.of(total, n + more).terminatesWithin(3), 'a decimal answer');
      return { ...v, n1: more, k };
    }
    if (level === 'core') {
      const a = rng.pick([20, 30, 40, 50]);
      const b = rng.pick([60, 70, 80, 90, 100]);
      return { ...v, n0: a, n1: b };
    }
    // Stretch: more trials, and the overall relative frequency must reach a target.
    const n = points * 10;
    const more = rng.pick([20, 40, 50, 60]);
    const now = Q.of(s[points - 1], n);
    const target = rng.pick([-0.1, -0.05, 0.05, 0.1, 0.15].map((d) => now.add(Q.of(Math.round(d * 100), 100))));
    const need = target.mul(n + more).sub(s[points - 1]);
    ensure(target.gt(0) && target.lt(1) && need.isInt() && need.toNumber() >= 0 && need.toNumber() <= more, 'reachable');
    return { ...v, n1: more, k: Math.round(target.mul(100).toNumber()) };
  },

  validate(v) {
    return v.s.every((x, i) => x >= (v.s[i - 1] ?? 0)) ? [] : ['successes never go down'];
  },

  render(v) {
    const c = CTX[v.ctx];
    const n = v.name;
    const intro = [text(c.act(n)), text(`The graph shows the relative frequency of ${c.rel} after every 10 ${c.trials}.`), graph(v)];
    if (!H(v)) {
      if (v.level === 'foundational')
        return { stem: intro, parts: [part('a', 1, text(`Write down the relative frequency after ${v.n0} ${c.trials}.`)), part('b', 2, text(`Work out the number of times ${c.ev} in the first ${v.n0} ${c.trials}.`))] };
      if (v.level === 'core')
        return { stem: intro, parts: [part('a', 1, text(`Which relative frequency gives the best estimate of the probability of ${c.rel}? Give a reason for your answer.`)), part('b', 2, text(`${n} ${c.again} ${v.k} more times.`), text(`Work out an estimate for the number of times ${c.ev}.`))] };
      return { stem: intro, parts: [single(4, text(`${n} says, “The graph shows that ${c.fair}.”`), text(`Is ${n} right? You must give a reason, using the graph.`))] };
    }
    const N = v.s.length * 10;
    if (v.level === 'foundational')
      return {
        stem: intro,
        parts: [part('a', 3, text(`${n} ${c.again} ${v.n1} more times. In these ${v.n1} ${c.trials}, ${c.ev} ${v.k} times.`), text(`Work out the relative frequency of ${c.rel} for all ${N + v.n1} ${c.trials}.`)), part('b', 1, text(`Explain why this relative frequency is a better estimate of the probability than the one after ${N} ${c.trials}.`))],
      };
    if (v.level === 'core') return { stem: intro, parts: [single(4, text(`Work out the number of times ${c.ev} in ${c.trials} ${v.n0 + 1} to ${v.n1}.`))] };
    return {
      stem: intro,
      parts: [single(4, text(`${n} ${c.again} ${v.n1} more times.`), text(`${n} wants the relative frequency of ${c.rel} for all ${N + v.n1} ${c.trials} to be ${dec(Q.of(v.k, 100))}`), text(`In the next ${v.n1} ${c.trials}, how many times does ${c.need}?`))],
    };
  },

  answer(v) {
    const c = CTX[v.ctx];
    if (!H(v)) {
      if (v.level === 'foundational') return [{ text: dec(rf(v, v.n0)) }, { text: String(v.s[v.n0 / 10 - 1]) }];
      if (v.level === 'core') return [{ text: `${dec(rf(v, 100))}, because it is after the most ${c.trials} (100)` }, { text: dec(rf(v, 100).mul(v.k)) }];
      const last = rf(v, 100);
      const fair = Math.abs(last.sub(c.p0!).toNumber()) <= 0.05;
      return [{ text: `${fair ? 'Yes, probably' : 'No, probably not'}: after 100 ${c.trials} the relative frequency is ${dec(last)}, ${fair ? 'close to' : 'not close to'} ${dec(c.p0!)} (${v.s[9]} ${c.evs} compared with ${dec(c.p0!.mul(100))} expected)` }];
    }
    const N = v.s.length * 10;
    if (v.level === 'foundational') return [{ text: dec(Q.of(v.s[v.s.length - 1] + v.k, N + v.n1)) }, { text: `It is based on more ${c.trials} (${N + v.n1})` }];
    if (v.level === 'core') return [{ text: String(v.s[v.n1 / 10 - 1] - v.s[v.n0 / 10 - 1]) }];
    return [{ text: String(Q.of(v.k, 100).mul(N + v.n1).toInt() - v.s[v.s.length - 1]) }];
  },

  markScheme(v) {
    const c = CTX[v.ctx];
    if (!H(v)) {
      if (v.level === 'foundational') return [[step('B1', dec(rf(v, v.n0)), `Go up from ${v.n0} on the horizontal axis to the line, then across.`)], [step('M1', `${dec(rf(v, v.n0))} ${TIMES} ${v.n0}`, 'Relative frequency = number of times ÷ number of trials, so multiply back.'), step('A1', String(v.s[v.n0 / 10 - 1]), 'It must be a whole number.')]];
      if (v.level === 'core')
        return [
          [step('B1', `${dec(rf(v, 100))} (after 100 ${c.trials})`, 'The more trials, the more reliable the estimate.')],
          [step('M1', `${dec(rf(v, 100))} ${TIMES} ${v.k}`, 'Expected number = estimated probability × number of trials.'), step('A1', dec(rf(v, 100).mul(v.k)), 'An estimate.')],
        ];
      const last = rf(v, 100);
      const fair = Math.abs(last.sub(c.p0!).toNumber()) <= 0.05;
      return [
        [
          step('M1', `After 100 ${c.trials}: ${dec(last)}`, 'Use the last point: it is based on the most trials.'),
          step('M1', `If ${c.fair}, P = ${dec(c.p0!)}`, `Work out the probability you would expect if ${c.fair}.`),
          step('A1', `${dec(last)} ${TIMES} 100 = ${v.s[9]} ${c.evs}; ${dec(c.p0!)} ${TIMES} 100 = ${dec(c.p0!.mul(100))} expected`, 'Compare like with like: both as numbers or both as relative frequencies.'),
          step('C1', fair ? `Yes: ${dec(last)} is close to ${dec(c.p0!)}` : `No: ${dec(last)} is not close to ${dec(c.p0!)}`, `A relative frequency is only an estimate, so it does not have to equal ${dec(c.p0!)} exactly, but it should settle near it.`),
        ],
      ];
    }
    const N = v.s.length * 10;
    const sN = v.s[v.s.length - 1];
    if (v.level === 'foundational') {
      const total = sN + v.k;
      return [
        [step('M1', `${dec(rf(v, N))} ${TIMES} ${N} = ${sN}`, `Read the last point on the graph and turn it back into a number of times.`), step('M1', `(${sN} + ${v.k}) ${DIV} (${N} + ${v.n1}) = ${total} ${DIV} ${N + v.n1}`, 'Add the times, and add the trials.'), step('A1', dec(Q.of(total, N + v.n1)), 'Not the mean of the two relative frequencies.')],
        [step('C1', `More ${c.trials} (${N + v.n1} instead of ${N})`, 'More trials give a more reliable estimate.')],
      ];
    }
    if (v.level === 'core') {
      const a = v.s[v.n0 / 10 - 1];
      const b = v.s[v.n1 / 10 - 1];
      return [
        [
          step('M1', `${dec(rf(v, v.n0))} ${TIMES} ${v.n0} = ${a}`, `Times after ${v.n0} ${c.trials}.`),
          step('M1', `${dec(rf(v, v.n1))} ${TIMES} ${v.n1} = ${b}`, `Times after ${v.n1} ${c.trials}.`),
          step('M1', `${b} ${MINUS} ${a}`, `The ones in between are the difference.`),
          step('A1', String(b - a), 'Not the difference of the relative frequencies × the number of trials.'),
        ],
      ];
    }
    const target = Q.of(v.k, 100);
    const need = target.mul(N + v.n1).toInt();
    return [
      [
        step('M1', `${dec(rf(v, N))} ${TIMES} ${N} = ${sN}`, 'How many times so far.'),
        step('M1', `${dec(target)} ${TIMES} ${N + v.n1} = ${need}`, `How many times needed altogether for a relative frequency of ${dec(target)}`),
        step('M1', `${need} ${MINUS} ${sN}`, 'The rest must come from the next trials.'),
        step('A1', String(need - sN), `Check: ${need} ÷ ${N + v.n1} = ${dec(target)}`),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text);
    // Rebuild the trial-by-trial record: successes first in each block of 10.
    const record: boolean[] = [];
    let prev = 0;
    for (const s of v.s) {
      for (let i = 0; i < 10; i++) record.push(i < s - prev);
      prev = s;
    }
    const upTo = (n: number) => record.slice(0, n).filter(Boolean).length;
    const c = CTX[v.ctx];
    if (!H(v)) {
      if (v.level === 'foundational') return got[0] === dec(Q.of(upTo(v.n0), v.n0)) && got[1] === String(upTo(v.n0)) ? [] : ['reading'];
      if (v.level === 'core') return got[1] === dec(Q.of(upTo(100) * v.k, 100)) ? [] : ['estimate'];
      const near = Math.abs(upTo(100) - c.p0!.mul(100).toNumber()) <= 5;
      return got[0].startsWith(near ? 'Yes' : 'No') ? [] : ['fair'];
    }
    const N = record.length;
    if (v.level === 'foundational') return got[0] === dec(Q.of(upTo(N) + v.k, N + v.n1)) ? [] : ['combined'];
    if (v.level === 'core') return got[0] === String(record.slice(v.n0, v.n1).filter(Boolean).length) ? [] : ['between'];
    // Try every possible number of successes.
    const hits = Array.from({ length: v.n1 + 1 }, (_, x) => x).filter((x) => Q.of(upTo(N) + x, N + v.n1).eq(Q.of(v.k, 100)));
    return hits.length === 1 && got[0] === String(hits[0]) ? [] : ['needed'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.s.join(',')}|${v.n0}|${v.n1}|${v.k}`,
});
