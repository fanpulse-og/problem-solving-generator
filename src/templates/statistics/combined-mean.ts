import { defineTemplate, type Calc, type Tier } from '../../engine/types';
import { Rng } from '../../engine/rng';
import { lines, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, reject, roundDp, Reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { GROUP_MEAN_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 24 2F Q21 (32 students mean 55, 28 students mean 52, find
 * the mean of all 60). Stretch reverses it: the overall mean is known, find
 * the mean of the second group.
 *
 * Higher asks something different: (Practice) the mean of three groups from a
 * table; (Apply) the overall mean is known, find how many are in the second
 * group; (Extend) no group sizes at all: the ratio of the group sizes from the
 * three means, then the size of each group from the total.
 */
type Ctx = (typeof GROUP_MEAN_CONTEXTS)[number];
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: Ctx;
  n1: number;
  n2: number;
  m1: number;
  m2: Q;
  exact: boolean; // answer shown exactly, or to 1 d.p.
  tier?: Tier; // H only (Foundation and KS3 vars are unchanged)
  n3?: number; // H foundational: a third group
  m3?: number;
  T?: number; // H stretch: the total number
}

const overall = (v: V) => Q.of(v.n1 * v.m1).add(v.m2.mul(v.n2)).div(v.n1 + v.n2);

function shown(q: Q, exact: boolean): string {
  return exact ? dec(q) : roundDp(q, 1);
}

export default defineTemplate<V>({
  id: 'stats-combined-mean',
  title: 'Combining the means of two groups',
  strand: 'Statistics',
  subtopic: 'Averages & range',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'averages',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, level, tier, calc }) {
    if (tier === 'H') return higher(rng, level, calc);
    return sameAsBuild(rng, (r) => original({ rng: r, level, tier, calc }));
  },

  validate(v) {
    const p: string[] = [];
    if (v.n1 <= 0 || v.n2 <= 0) p.push('group sizes');
    if (!v.m2.isPositive()) p.push('mean must be positive');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    const { ctx } = v;
    const N = v.n1 + v.n2;
    const [g1, g2] = ctx.groups;
    const intro = `${int(N)} ${ctx.who} ${ctx.intro}`;
    const l1 = `The mean ${ctx.what} for the ${v.n1} ${ctx.who} in ${g1} was ${int(v.m1)} ${ctx.unit}.`;
    const l2 = `The mean ${ctx.what} for the ${v.n2} ${ctx.who} in ${g2} was ${dec(v.m2)} ${ctx.unit}.`;
    const acc = v.exact ? [] : [text('Give your answer correct to 1 decimal place.')];
    if (v.level === 'stretch') {
      return {
        stem: lines(intro, `There are ${v.n1} ${ctx.who} in ${g1} and ${v.n2} ${ctx.who} in ${g2}.`, `The mean ${ctx.what} for all ${int(N)} ${ctx.who} was ${dec(overall(v))} ${ctx.unit}.`, l1),
        parts: [single(3, text(`Work out the mean ${ctx.what} for the ${ctx.who} in ${g2}.`))],
      };
    }
    if (v.level === 'foundational') {
      return {
        stem: lines(intro, l1, l2),
        parts: [part('a', 1, text(`Work out the total ${ctx.total} for the ${ctx.who} in ${g1}.`)), part('b', 2, text(`Find the mean ${ctx.what} for all ${int(N)} ${ctx.who}.`), ...acc)],
      };
    }
    return { stem: lines(intro, l1, l2), parts: [single(3, text(`Find the mean ${ctx.what} for all ${int(N)} ${ctx.who}.`), ...acc)] };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v);
    const u = v.ctx.unit;
    if (v.level === 'stretch') return [{ text: `${dec(v.m2)} ${u}` }];
    const all = `${shown(overall(v), v.exact)} ${u}`;
    if (v.level === 'foundational') return [{ text: `${int(v.n1 * v.m1)} ${u}` }, { text: all }];
    return [{ text: all }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    const N = v.n1 + v.n2;
    const t1 = v.n1 * v.m1;
    const t2 = v.m2.mul(v.n2);
    const u = v.ctx.unit;
    const [, g2] = v.ctx.groups;
    if (v.level === 'stretch') {
      const T = overall(v).mul(N);
      return [
        [
          step('P1', `${int(N)} ${TIMES} ${dec(overall(v))} = ${dec(T)}`, `Total for everyone = mean × number of ${v.ctx.who}.`),
          step('P1', `${dec(T)} ${MINUS} ${v.n1} ${TIMES} ${int(v.m1)} = ${dec(T)} ${MINUS} ${int(t1)} = ${dec(t2)}`, `Take away the total for the first group to leave the total for ${g2}.`),
          step('A1', `${dec(t2)} ${DIV} ${v.n2} = ${dec(v.m2)} ${u}`, `Divide by the number of ${v.ctx.who} in ${g2}.`),
        ],
      ];
    }
    const fin = step('A1', `${int(t1 + t2.toInt())} ${DIV} ${int(N)} = ${shown(overall(v), v.exact)} ${u}`, v.exact ? 'Divide the grand total by the total number.' : 'Divide, then round to 1 decimal place.');
    if (v.level === 'foundational') {
      return [
        [step('B1', `${v.n1} ${TIMES} ${int(v.m1)} = ${int(t1)}`, 'Mean × number = total.')],
        [step('M1', `${int(t1)} + ${v.n2} ${TIMES} ${dec(v.m2)} = ${int(t1 + t2.toInt())}`, 'Find the total for the second group and add the two totals.'), fin],
      ];
    }
    return [
      [
        step('P1', `${v.n1} ${TIMES} ${int(v.m1)} = ${int(t1)} and ${v.n2} ${TIMES} ${dec(v.m2)} = ${dec(t2)}`, 'You cannot just average the two means: the groups are different sizes. Find each total first.'),
        step('P1', `(${int(t1)} + ${dec(t2)}) ${DIV} ${int(N)}`, `Add the totals and divide by all ${int(N)}.`),
        fin,
      ],
    ];
  },

  mistakes(v) {
    const m2 = v.m2.toNumber();
    const meanOfMeans = `adding the means and halving only works when the groups are the same size. Find each group's total (number × mean), add the totals, then divide by the total number of ${v.ctx.who}.`;
    if (v.tier === 'H') {
      if (v.level !== 'foundational' || !v.n3) return [];
      return [{ value: (v.m1 + m2 + v.m3!) / 3, say: `Averaging the three means ignores the size of each group. Find each group's total (number × mean), add the totals, then divide by the total number of ${v.ctx.who}.` }];
    }
    const round = (x: number) => (v.exact ? x : Math.round(x * 10) / 10);
    if (v.level === 'stretch') {
      const all = overall(v).toNumber();
      return [{ value: round(2 * all - v.m1), say: `The overall mean is not halfway between the two means, because the groups are different sizes. Find the total for everyone (${v.n1 + v.n2} × ${dec(overall(v))}), take away the first group's total, then divide by ${v.n2}.` }];
    }
    return [{ part: v.level === 'foundational' ? 1 : 0, value: round((v.m1 + m2) / 2), say: `Careful: ${meanOfMeans}` }];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers);
    const p: string[] = [];
    // Weighted mean via fractions of the whole group (a different formula).
    const w = Q.of(v.n1, v.n1 + v.n2);
    const mean = w.mul(v.m1).add(Q.of(1).sub(w).mul(v.m2));
    if (!mean.eq(overall(v))) p.push('weighted mean mismatch');
    if (v.level === 'stretch') {
      const back = mean.mul(v.n1 + v.n2).sub(v.n1 * v.m1).div(v.n2);
      if (answers[0].text !== `${dec(back)} ${v.ctx.unit}`) p.push('reverse');
    } else if (answers[answers.length - 1].text !== `${shown(mean, v.exact)} ${v.ctx.unit}`) p.push('overall');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : ''}|${v.n1}|${v.n2}|${v.m1}|${v.m2}|${v.n3 ?? ''}|${v.m3 ?? ''}|${v.T ?? ''}`,
});

/** The original (Foundation and KS3) generator, unchanged. */
function original({ rng, level, tier, calc }: { rng: Rng; level: V['level']; tier: Tier; calc: Calc }): V {
  const ctx = rng.pick(GROUP_MEAN_CONTEXTS);
  const friendly = calc === 'non-calc' || tier === 'KS3';
  const n1 = rng.int(tier === 'KS3' ? 5 : 12, tier === 'KS3' ? 20 : 35);
  const n2 = rng.int(tier === 'KS3' ? 5 : 12, tier === 'KS3' ? 20 : 35);
  ensure(n1 !== n2, 'different group sizes');
  if (level === 'stretch') {
    // Constructive: overall mean M first; then n1(M − m1) = n2(m2 − M) gives a whole m2.
    const M = rng.int(ctx.lo + 5, ctx.hi - 5);
    const d1 = rng.pick([-1, 1]) * rng.int(1, 12);
    ensure((n1 * d1) % n2 === 0, 'whole-number mean for the second group');
    const m1 = M - d1;
    const m2 = Q.of(M + (n1 * d1) / n2);
    ensure(m2.gt(0) && m2.toNumber() <= ctx.hi * 1.3 && m1 > 0, 'realistic means');
    return { level, ctx, n1, n2, m1, m2, exact: true };
  }
  if (friendly) {
    // Non-calculator: a friendly total (÷ 20, ÷ 25 …) and a whole-number overall mean, built first.
    const N = rng.pick(tier === 'KS3' ? [10, 12, 15, 16, 20, 25, 30] : [20, 25, 30, 40, 50]);
    const a = rng.int(4, N - 4);
    const b = N - a;
    ensure(a !== b, 'different group sizes');
    const M = rng.int(ctx.lo + 3, ctx.hi - 3);
    const options: [number, number][] = [];
    for (let m1 = ctx.lo; m1 <= ctx.hi; m1++) {
      const rest = N * M - a * m1;
      if (rest % b === 0 && rest / b >= ctx.lo && rest / b <= ctx.hi && rest / b !== m1) options.push([m1, rest / b]);
    }
    ensure(options.length > 0, 'whole-number means for both groups');
    const [m1, m2] = rng.pick(options);
    return { level, ctx, n1: a, n2: b, m1, m2: Q.of(m2), exact: true };
  }
  const m1 = rng.int(ctx.lo, ctx.hi);
  const m2 = Q.of(rng.int(ctx.lo, ctx.hi));
  ensure(!m2.eq(m1), 'different means');
  const v: V = { level, ctx, n1, n2, m1, m2, exact: true };
  const target = overall(v);
  {
    v.exact = target.terminatesWithin(2);
    if (!v.exact) {
      // Exact rationals round unambiguously, but avoid values within 0.001 of a .x5 boundary for clarity.
      const r = target.mul(10).sub(Q.of(target.mul(10).floor()));
      ensure(Math.abs(r.toNumber() - 0.5) > 0.01, 'too close to a rounding boundary');
      ensure(!roundDp(target, 1).endsWith('.0'), 'avoid answers like 61.0');
    }
  }
  return v;
}

/**
 * Retry a rejected draw on the next attempt's seed, exactly as buildQuestion does, so
 * existing codes keep their question while a single call almost always succeeds.
 */
function sameAsBuild<T>(rng: Rng, make: (r: Rng) => T): T {
  const m = /^(.*)#(\d+)$/.exec(rng.seed);
  const base = m ? m[1] : rng.seed;
  let k = m ? Number(m[2]) : 0;
  for (let r = rng; ; r = new Rng(`${base}#${++k}`)) {
    try {
      return make(r);
    } catch (e) {
      if (!(e instanceof Reject) || k >= 499) throw e;
    }
  }
}

// ---------- Higher versions (Foundation and KS3 are above, unchanged) ----------

const THIRD = ['Class C', 'the Pumas', 'Box C', 'the evening group'];
const third = (v: V) => THIRD[GROUP_MEAN_CONTEXTS.indexOf(v.ctx)] ?? 'Group C';
const some = (v: V) => `Some ${v.ctx.who} ${v.ctx.intro}`;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

function higher(rng: Rng, level: V['level'], calc: Calc): V {
  const ctx = rng.pick(GROUP_MEAN_CONTEXTS);
  for (let t = 0; t < 300; t++) {
    const M = rng.int(ctx.lo + 8, ctx.hi - 8);
    if (level === 'foundational') {
      // Three groups; the third mean is chosen so the overall mean is whole.
      const N = calc === 'non-calc' ? rng.pick([20, 25, 30, 40, 50]) : rng.int(30, 60);
      const n1 = rng.int(5, N - 12);
      const n2 = rng.int(5, N - n1 - 5);
      const n3 = N - n1 - n2;
      const m1 = rng.int(ctx.lo, ctx.hi);
      const m2 = rng.int(ctx.lo, ctx.hi);
      const rest = N * M - n1 * m1 - n2 * m2;
      if (rest % n3 !== 0 || new Set([n1, n2, n3]).size < 3) continue;
      const m3 = rest / n3;
      if (m3 < ctx.lo || m3 > ctx.hi || new Set([m1, m2, m3, M]).size < 4) continue;
      return { level, ctx, n1, n2, m1, m2: Q.of(m2), exact: true, tier: 'H', n3, m3 };
    }
    // Group 1 below the overall mean and group 2 above, or the other way round.
    const d1 = rng.int(2, 12);
    const d2 = rng.int(2, 12);
    const sign = rng.pick([1, -1]);
    const [m1, m2] = [M - sign * d1, M + sign * d2];
    if (d1 === d2) continue;
    // n1 × d1 = n2 × d2, so n1 : n2 = d2 : d1.
    const g = gcdInt(d1, d2);
    const [p, q] = [d2 / g, d1 / g];
    if (p + q > 12) continue;
    if (level === 'core') {
      const k = rng.int(2, Math.floor(36 / Math.max(p, q)));
      if (p * k < 6 || q * k < 6) continue;
      return { level, ctx, n1: p * k, n2: q * k, m1, m2: Q.of(m2), exact: true, tier: 'H' };
    }
    const k = rng.int(3, Math.max(3, Math.floor(60 / (p + q))));
    return { level, ctx, n1: p * k, n2: q * k, m1, m2: Q.of(m2), exact: true, tier: 'H', T: (p + q) * k };
  }
  reject('no Higher combined mean');
}

const hMean = (v: V) => (v.n3 ? Q.of(v.n1 * v.m1 + v.m2.toInt() * v.n2 + v.m3! * v.n3, v.n1 + v.n2 + v.n3) : overall(v));
const ratioOf = (v: V) => {
  const g = gcdInt(v.n1, v.n2);
  return [v.n1 / g, v.n2 / g];
};

function renderH(v: V) {
  const { ctx } = v;
  const [g1, g2] = ctx.groups;
  if (v.level === 'foundational') {
    const N = v.n1 + v.n2 + v.n3!;
    return {
      stem: [
        text(`${int(N)} ${ctx.who} ${ctx.intro.replace('two teams', 'three teams').replace('two boxes', 'three boxes')}`),
        text(`The table gives information about the ${ctx.what} for each group.`),
        table({ header: ['', `Number of ${ctx.who}`, `Mean ${ctx.what} (${ctx.unit})`], rows: [[cap(g1), `${v.n1}`, `${v.m1}`], [cap(g2), `${v.n2}`, dec(v.m2)], [cap(third(v)), `${v.n3}`, `${v.m3}`]] }),
      ],
      parts: [single(3, text(`Work out the mean ${ctx.what} for all ${int(N)} ${ctx.who}.`))],
    };
  }
  const M = dec(overall(v));
  const means = [`The mean ${ctx.what} for the ${ctx.who} in ${g1} was ${v.m1} ${ctx.unit}.`, `The mean ${ctx.what} for the ${ctx.who} in ${g2} was ${dec(v.m2)} ${ctx.unit}.`, `The mean ${ctx.what} for all the ${ctx.who} was ${M} ${ctx.unit}.`];
  if (v.level === 'core') {
    return {
      stem: lines(some(v), `There are ${v.n1} ${ctx.who} in ${g1}.`, ...means),
      parts: [single(4, text(`Work out the number of ${ctx.who} in ${g2}.`))],
    };
  }
  return {
    stem: lines(some(v), ...means),
    parts: [
      part('a', 3, text(`Work out the ratio of the number of ${ctx.who} in ${g1} to the number of ${ctx.who} in ${g2}.`), text('Give your answer in its simplest form.')),
      part('b', 1, text(`There are ${v.T} ${ctx.who} altogether.`), text(`Work out the number of ${ctx.who} in ${g1}.`)),
    ],
  };
}

function answerH(v: V) {
  const u = v.ctx.unit;
  if (v.level === 'foundational') return [{ text: `${dec(hMean(v))} ${u}` }];
  if (v.level === 'core') return [{ text: int(v.n2) }];
  const [p, q] = ratioOf(v);
  return [{ text: `${p} : ${q}` }, { text: int(v.n1) }];
}

function schemeH(v: V) {
  const { ctx } = v;
  const u = ctx.unit;
  const [g1, g2] = ctx.groups;
  if (v.level === 'foundational') {
    const N = v.n1 + v.n2 + v.n3!;
    const ts = [v.n1 * v.m1, v.n2 * v.m2.toInt(), v.n3! * v.m3!];
    const T = ts[0] + ts[1] + ts[2];
    return [
      [
        step('P1', `${v.n1} ${TIMES} ${v.m1} = ${int(ts[0])}, ${v.n2} ${TIMES} ${dec(v.m2)} = ${int(ts[1])}, ${v.n3} ${TIMES} ${v.m3} = ${int(ts[2])}`, 'Mean × number gives the total for each group.'),
        step('P1', `${int(ts[0])} + ${int(ts[1])} + ${int(ts[2])} = ${int(T)}`, 'Add the three totals.'),
        step('A1', `${int(T)} ${DIV} ${N} = ${dec(hMean(v))} ${u}`, `Divide by all ${N} ${ctx.who}, not by 3.`),
      ],
    ];
  }
  const M = overall(v).toInt();
  const m2 = v.m2.toInt();
  const [d1, d2] = [Math.abs(M - v.m1), Math.abs(m2 - M)];
  if (v.level === 'core') {
    const t1 = v.n1 * v.m1;
    const collect = m2 > M ? `$${m2 - M}n = ${v.n1 * M - t1}$` : `$${t1 - v.n1 * M} = ${M - m2}n$`;
    return [
      [
        step('P1', `Total for ${g1}: ${v.n1} ${TIMES} ${v.m1} = ${int(t1)}`, 'Mean × number = total.'),
        step('P1', `$${t1} + ${m2}n = ${M}(${v.n1} + n)$`, `Let n be the number in ${g2}. The total for everyone = overall mean × number of ${ctx.who}.`),
        step('P1', `$${t1} + ${m2}n = ${v.n1 * M} + ${M}n$, so ${collect}`, 'Expand the bracket, then collect the n terms on one side.'),
        step('A1', `n = ${v.n2}`, `Check: (${int(t1)} + ${int(v.n2 * m2)}) ÷ ${v.n1 + v.n2} = ${M}`),
      ],
    ];
  }
  const [p, q] = ratioOf(v);
  const below = M > v.m1;
  return [
    [
      step('P1', `${cap(g1)}: ${d1} ${below ? 'below' : 'above'} the overall mean; ${g2}: ${d2} ${below ? 'above' : 'below'} it`, `Compare each group mean with ${M}.`),
      step('P1', `$${d1} \\times n_1 = ${d2} \\times n_2$`, 'The amounts below the overall mean must balance the amounts above it.'),
      step('A1', `$n_1 : n_2 = ${d2} : ${d1} = ${p} : ${q}$`, 'Swap the differences over, then simplify.'),
    ],
    [step('B1', `${v.T} ${DIV} ${p + q} ${TIMES} ${p} = ${v.n1}`, `Share ${v.T} in the ratio ${p} : ${q}.`)],
  ];
}

function checkH(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  if (v.level === 'foundational') {
    // Weighted mean as fractions of the whole group.
    const N = v.n1 + v.n2 + v.n3!;
    const m = Q.of(v.m1 * v.n1, N).add(v.m2.mul(v.n2).div(N)).add(Q.of(v.m3! * v.n3!, N));
    if (answers[0].text !== `${dec(m)} ${v.ctx.unit}`) p.push('mean');
    return p;
  }
  const M = overall(v);
  if (v.level === 'core') {
    // Try every size for the second group.
    const fits: number[] = [];
    for (let n = 1; n <= 500; n++) if (Q.of(v.n1 * v.m1).add(v.m2.mul(n)).div(v.n1 + n).eq(M)) fits.push(n);
    if (fits.length !== 1 || answers[0].text !== `${fits[0]}`) p.push('second group');
    return p;
  }
  // Try every split of the total.
  const fits: number[] = [];
  for (let a = 1; a < v.T!; a++) if (Q.of(a * v.m1).add(v.m2.mul(v.T! - a)).div(v.T!).eq(M)) fits.push(a);
  if (fits.length !== 1) return ['split'];
  const g = gcdInt(fits[0], v.T! - fits[0]);
  if (answers[0].text !== `${fits[0] / g} : ${(v.T! - fits[0]) / g}` || answers[1].text !== `${fits[0]}`) p.push('ratio');
  return p;
}
