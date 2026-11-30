import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, fracRaw, int, reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';
import { SURVEY_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 23 2H Q4 (library survey: probabilities 0.24, 0.40, 3x, x;
 * 48 answered comedy; how many answered mystery?) and Set 24 2H Q8 (counters
 * x + 7, x − 11, 3x, P(red) = 1/4, find P(yellow)).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: (typeof SURVEY_CONTEXTS)[number];
  N: number;
  counts: number[]; // four counts, sum N (survey) — order matches ctx.options
  k: number; // count[2] = k × count[3] (core); 1 for foundational
  // stretch (counters)
  name: string;
  T: number;
  redFrac: Q;
  a: number; // red = x + a
  b: number; // blue = x − b
  m: number; // green = m x
  x: number;
  tier?: Tier;
  // KS3 and Foundation versions
  h?: number[]; // probabilities in hundredths, in the order of ctx.options
  d?: number; // F core: P(option 3) = x + d (hundredths)
  mi?: number; // KS3 foundational: the missing count
  ask?: number; // KS3 foundational: the option asked about
}

export default defineTemplate<V>({
  id: 'prob-algebra-table',
  title: 'Probability tables with an unknown',
  strand: 'Probability',
  subtopic: 'Probability tables',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'form-solve',
  calculator: 'either',

  generate({ rng, tier, level }) {
    // Higher keeps the original questions (modelled on Higher papers); KS3 and Foundation have their own.
    const t: Tier = tier;
    if (t === 'KS3') return ks3Generate(rng, level);
    if (t === 'F') return foundationGenerate(rng, level);
    const ctx = rng.pick(SURVEY_CONTEXTS);
    const [name] = names(rng, 1);
    const base: V = { level, tier, ctx, N: 0, counts: [], k: 1, name, T: 0, redFrac: Q.of(0), a: 0, b: 0, m: 0, x: 0 };
    if (level === 'stretch') {
      const redFrac = rng.pick([Q.of(1, 4), Q.of(1, 5), Q.of(3, 10), Q.of(1, 3), Q.of(2, 5)]);
      const T = rng.step(40, 150, Number(redFrac.d));
      const red = redFrac.mul(T).toInt();
      const a = rng.int(2, 12);
      const x = red - a;
      const b = rng.int(1, 12);
      const m = rng.int(2, 3);
      ensure(x - b >= 2, 'blue must be positive');
      const yellow = T - red - (x - b) - m * x;
      ensure(yellow >= 2, 'yellow must be positive');
      return { ...base, T, redFrac, a, b, m, x };
    }
    const N = rng.pick(tier === 'KS3' ? [50, 100, 200] : [50, 100, 150, 200, 250, 300, 400, 500]);
    const g = N / gcdInt(N, 100); // counts must be multiples of g for 2 d.p. probabilities
    const U = N / g;
    const k = level === 'foundational' ? 1 : rng.int(2, 4);
    const xu = rng.int(1, Math.floor(U / (k + 3)));
    // x appears once in the foundational table, k + 1 times otherwise.
    const rest = U - (level === 'foundational' ? 1 : k + 1) * xu;
    ensure(rest >= (level === 'foundational' ? 6 : 4), 'room for the known options');
    const c1u = rng.int(2, rest - 2);
    const c2u = rest - c1u;
    let counts: number[];
    if (level === 'foundational') {
      // Three known, one unknown x.
      ensure(c2u >= 2, 'room for a third known option');
      const third = rng.int(1, c2u - 1);
      counts = [c1u, c2u - third, third, xu].map((u) => u * g);
    } else counts = [c1u, c2u, k * xu, xu].map((u) => u * g);
    ensure(new Set(counts).size === 4, 'four different counts');
    return { ...base, N, counts, k };
  },

  validate(v) {
    if (v.tier === 'KS3' || v.tier === 'F') return otherValidate(v);
    const p: string[] = [];
    if (v.level === 'stretch') {
      const red = v.redFrac.mul(v.T);
      if (!red.isInt() || !red.eq(v.x + v.a)) p.push('red count');
      return p;
    }
    if (v.counts.reduce((s, c) => s + c, 0) !== v.N) p.push('counts must sum to N');
    if (v.counts.some((c) => !Q.of(c, v.N).terminatesWithin(2))) p.push('probability not 2 d.p.');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'F') return otherRender(v);
    if (v.level === 'stretch') {
      const { T, a, b, m, redFrac } = v;
      return {
        stem: lines(
          'In a bag, there are only red counters, blue counters, green counters and yellow counters.',
          `The total number of counters in the bag is ${T}`,
          'In the bag',
          `the number of red counters is $x + ${a}$`,
          `the number of blue counters is $x - ${b}$`,
          `the number of green counters is $${m}x$`,
          `${v.name} takes at random a counter from the bag.`,
          `The probability that the counter is red is ${frac(redFrac)}`,
        ),
        parts: [single(4, text(`Work out the probability that ${v.name} takes a yellow counter.`))],
      };
    }
    const opts = v.ctx.options;
    const prob = (i: number) => dec(Q.of(v.counts[i], v.N));
    const row = v.level === 'foundational' ? [prob(0), prob(1), prob(2), '$x$'] : [prob(0), prob(1), `$${v.k}x$`, '$x$'];
    const stem = [
      text(v.ctx.who),
      text(`One of the ${v.ctx.group} is chosen at random.`),
      text(`The table shows information about the probability of the ${v.ctx.header.toLowerCase()} that this person ${v.ctx.verb}.`),
      table({ header: [v.ctx.header, ...opts], rows: [['Probability', ...row]], rowHeaders: true }),
    ];
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [
          part('a', 2, text('Work out the value of $x$')),
          part('b', 2, text(`${int(v.N)} ${v.ctx.group} were asked altogether.`), text(`Work out how many of the ${v.ctx.group} ${v.ctx.verb} ${opts[3]}.`)),
        ],
      };
    }
    stem.push(text(`${int(v.counts[0])} ${v.ctx.group} ${v.ctx.verb} ${opts[0]}.`));
    return { stem, parts: [single(4, text(`Work out how many of the ${v.ctx.group} ${v.ctx.verb} ${opts[2]}.`))] };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'F') return otherAnswer(v);
    if (v.level === 'stretch') {
      const yellow = v.T - (v.x + v.a) - (v.x - v.b) - v.m * v.x;
      return [{ text: frac(Q.of(yellow, v.T)) }];
    }
    if (v.level === 'foundational') return [{ text: `$x$ = ${dec(Q.of(v.counts[3], v.N))}` }, { text: int(v.counts[3]) }];
    return [{ text: int(v.counts[2]) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'F') return otherScheme(v);
    if (v.level === 'stretch') {
      const { T, a, b, m, x } = v;
      const red = x + a;
      const blue = x - b;
      const green = m * x;
      const yellow = T - red - blue - green;
      return [
        [
          step('P1', `${frac(v.redFrac)} ${TIMES} ${T} = ${red} red counters`, 'Use the probability to find how many red counters there are.'),
          step('P1', `$x + ${a} = ${red}$, so $x = ${x}$`, 'Set the red expression equal to the number of red counters.'),
          step('P1', `blue = ${x} ${MINUS} ${b} = ${blue}, green = ${m} ${TIMES} ${x} = ${green}, yellow = ${T} ${MINUS} ${red} ${MINUS} ${blue} ${MINUS} ${green} = ${yellow}`, 'Substitute $x$ to find the other colours; yellow is what is left.'),
          step('A1', `${fracRaw(yellow, T)}${gcdInt(yellow, T) > 1 ? ` = ${frac(Q.of(yellow, T))}` : ''}`, 'Probability = yellow counters ÷ total counters.'),
        ],
      ];
    }
    const prob = (i: number) => dec(Q.of(v.counts[i], v.N));
    if (v.level === 'foundational') {
      const knownSum = Q.of(v.counts[0] + v.counts[1] + v.counts[2], v.N);
      return [
        [step('M1', `$x$ = 1 ${MINUS} (${prob(0)} + ${prob(1)} + ${prob(2)})`, 'The probabilities add up to 1.'), step('A1', `$x$ = 1 ${MINUS} ${dec(knownSum)} = ${prob(3)}`, '')].map((s) => (s.note ? s : { ...s, note: 'Check: all four add to 1.' })),
        [step('M1', `${prob(3)} ${TIMES} ${int(v.N)}`, 'Probability × number of people asked.'), step('A1', `= ${int(v.counts[3])}`, 'The answer must be a whole number of people.')],
      ];
    }
    const known = Q.of(v.counts[0] + v.counts[1], v.N);
    const x = Q.of(v.counts[3], v.N);
    return [
      [
        step('P1', `${v.k}$x$ + $x$ = 1 ${MINUS} ${prob(0)} ${MINUS} ${prob(1)} = ${dec(Q.of(1).sub(known))}`, 'All the probabilities add up to 1, and $x$ appears ' + `${v.k + 1} times altogether.`),
        step('P1', `$x$ = ${dec(Q.of(1).sub(known))} ${DIV} ${v.k + 1} = ${dec(x)}, so P(${v.ctx.options[2]}) = ${v.k} ${TIMES} ${dec(x)} = ${prob(2)}`, `Find $x$, then the probability for ${v.ctx.options[2]}.`),
        step('P1', `${int(v.counts[0])} ${DIV} ${prob(0)} = ${int(v.N)} ${v.ctx.group} altogether`, `${int(v.counts[0])} is the ${prob(0)} share, so divide to find the total.`),
        step('A1', `${prob(2)} ${TIMES} ${int(v.N)} = ${int(v.counts[2])}`, 'Probability × total gives the number of people.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'F') return otherCheck(v, answers);
    const p: string[] = [];
    if (v.level === 'stretch') {
      // Brute force x over a range: the only x giving P(red) as stated.
      const sols: number[] = [];
      for (let x = 1; x < v.T; x++) if (Q.of(x + v.a, v.T).eq(v.redFrac)) sols.push(x);
      if (sols.length !== 1 || sols[0] !== v.x) p.push('x not unique');
      const counts = [v.x + v.a, v.x - v.b, v.m * v.x];
      const y = v.T - counts.reduce((s, c) => s + c, 0);
      if (counts.some((c) => c <= 0) || y <= 0) p.push('non-positive count');
      if (answers[0].text !== frac(Q.of(y, v.T))) p.push('yellow');
      return p;
    }
    // Solve from the displayed decimals only.
    const p0 = Q.of(dec(Q.of(v.counts[0], v.N)));
    const p1 = Q.of(dec(Q.of(v.counts[1], v.N)));
    if (v.level === 'foundational') {
      const p2 = Q.of(dec(Q.of(v.counts[2], v.N)));
      const x = Q.of(1).sub(p0).sub(p1).sub(p2);
      if (answers[0].text !== `$x$ = ${dec(x)}`) p.push('x');
      if (answers[1].text !== int(x.mul(v.N).toInt())) p.push('count');
      return p;
    }
    const x = Q.of(1).sub(p0).sub(p1).div(v.k + 1);
    const total = Q.of(v.counts[0]).div(p0);
    const want = x.mul(v.k).mul(total);
    if (!want.isInt() || answers[0].text !== int(want.toInt())) p.push('count');
    return p;
  },

  key: (v) => (v.tier === 'KS3' || v.tier === 'F' ? `${v.tier}|${v.N}|${v.counts}|${v.h}|${v.d}|${v.mi}|${v.ask}|${v.T}|${v.x}|${v.a}|${v.m}` : v.level === 'stretch' ? `${v.T}|${v.redFrac}|${v.a}|${v.b}|${v.m}` : `${v.N}|${v.counts.join(',')}|${v.k}`),
});


// ---------------------------------------------------------------- KS3 and Foundation versions
//
// KS3:  foundational is a frequency table with a missing count; core finds the
//       missing probability and then the total from one count; stretch has two
//       equally likely options and compares two counts.
// F:    foundational has $x$ twice (find $x$, then the total from a count); core
//       has $x$ and $x$ + d; stretch writes the counts in a bag as expressions
//       that add up to the total.
// (H keeps the original: one $x$ then a count; $kx$ and $x$; P(red) gives $x$.)

const P = (h: number) => dec(Q.of(h, 100));
const blankV = (level: V['level'], tier: Tier, ctx: V['ctx'], name: string): V => ({ level, tier, ctx, N: 0, counts: [], k: 1, name, T: 0, redFrac: Q.of(0), a: 0, b: 0, m: 0, x: 0 });

function ks3Generate(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(SURVEY_CONTEXTS);
  const [name] = names(rng, 1);
  const v = blankV(level, 'KS3', ctx, name);
  for (let tries = 0; tries < 200; tries++) {
    if (level === 'foundational') {
      const N = rng.pick([20, 25, 30, 40, 50, 60]);
      const cuts = rng.sample(Array.from({ length: N - 1 }, (_, i) => i + 1), 3).sort((a, b) => a - b);
      const counts = [cuts[0], cuts[1] - cuts[0], cuts[2] - cuts[1], N - cuts[2]];
      if (counts.some((c) => c < 2) || new Set(counts).size < 4) continue;
      const mi = rng.int(0, 3);
      const ask = rng.pick([0, 1, 2, 3].filter((i) => i !== mi));
      return { ...v, N, counts, mi, ask };
    }
    // Probabilities in tenths and twentieths.
    const h = [rng.step(5, 40, 5), rng.step(5, 40, 5), 0, 0];
    const rest = 100 - h[0] - h[1];
    if (level === 'core') {
      h[2] = rng.step(5, 40, 5);
      h[3] = rest - h[2];
      if (h[3] < 5 || new Set(h).size < 4) continue;
      const N = rng.pick([20, 40, 50, 60, 80, 100, 120, 200]);
      if (h.some((x) => (x * N) % 100 !== 0)) continue;
      return { ...v, h, N };
    }
    // stretch: options 2 and 3 equally likely.
    if (rest % 10 !== 0 || rest < 10) continue;
    h[2] = h[3] = rest / 2;
    if (h[0] <= h[3] || h[1] === h[3] || h[0] === h[1]) continue; // more chose option 0, so the difference is positive
    const N = rng.pick([40, 60, 80, 100, 120, 200, 300]);
    if (h.some((x) => (x * N) % 100 !== 0)) continue;
    return { ...v, h, N };
  }
  reject('no tidy table');
}

function foundationGenerate(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(SURVEY_CONTEXTS);
  const [name] = names(rng, 1);
  const v = blankV(level, 'F', ctx, name);
  for (let tries = 0; tries < 200; tries++) {
    if (level === 'stretch') {
      // red x, blue kx, green x + a; total T.
      const x = rng.int(3, 20);
      const m = rng.int(2, 4);
      const a = rng.int(2, 15);
      const T = (m + 2) * x + a;
      if (T > 150) continue;
      return { ...v, x, m, a, T };
    }
    const h = [rng.step(5, 45, 5), rng.step(5, 45, 5), 0, 0];
    const rest = 100 - h[0] - h[1];
    let d = 0;
    if (level === 'foundational') {
      // two options are equally likely: x and x
      if (rest < 10 || rest % 2 !== 0) continue;
      h[2] = h[3] = rest / 2;
    } else {
      d = rng.pick([5, 10, 15, 20]);
      if ((rest - d) % 2 !== 0 || rest - d < 10) continue;
      h[2] = (rest - d) / 2;
      h[3] = h[2] + d;
    }
    if (h[0] === h[1] || h[0] === h[2] || h[1] === h[2]) continue;
    const N = rng.pick([40, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500]);
    if (h.some((x) => (x * N) % 100 !== 0)) continue;
    return { ...v, h, d, N };
  }
  reject('no tidy table');
}

function otherValidate(v: V): string[] {
  const p: string[] = [];
  if (v.tier === 'F' && v.level === 'stretch') {
    if ((v.m + 2) * v.x + v.a !== v.T) p.push('counts must add to the total');
    return p;
  }
  if (v.tier === 'KS3' && v.level === 'foundational') {
    if (v.counts.reduce((s, c) => s + c, 0) !== v.N) p.push('counts must sum to N');
    return p;
  }
  if (v.h!.reduce((s, x) => s + x, 0) !== 100) p.push('probabilities must sum to 1');
  if (v.h!.some((x) => x <= 0 || (x * v.N) % 100 !== 0)) p.push('whole counts');
  return p;
}

const count = (v: V, i: number) => (v.h![i] * v.N) / 100;

function otherRender(v: V) {
  const { ctx } = v;
  const opts = ctx.options;
  if (v.tier === 'F' && v.level === 'stretch') {
    return {
      stem: lines(
        'In a bag, there are only red counters, blue counters and green counters.',
        `The total number of counters in the bag is ${v.T}`,
        'In the bag',
        'the number of red counters is $x$',
        `the number of blue counters is $${v.m}x$`,
        `the number of green counters is $x + ${v.a}$`,
        `${v.name} takes at random a counter from the bag.`,
      ),
      parts: [single(4, text(`Work out the probability that ${v.name} takes a blue counter.`))],
    };
  }
  const intro = [text(ctx.who), text(`One of the ${ctx.group} is chosen at random.`)];
  const probTable = (row: string[]) => [
    text(`The table shows information about the probability of the ${ctx.header.toLowerCase()} that this person ${ctx.verb}.`),
    table({ header: [ctx.header, ...opts], rows: [['Probability', ...row]], rowHeaders: true }),
  ];
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [
          text(ctx.who.replace(/^Some/, `${v.N}`)),
          text(`The table shows how many of them ${ctx.verb} each ${ctx.header.toLowerCase()}.`),
          table({ header: [ctx.header, ...opts], rows: [['Frequency', ...v.counts.map((c, i) => (i === v.mi ? '' : String(c)))]], rowHeaders: true }),
        ],
        parts: [
          part('a', 1, text(`Work out how many of the ${ctx.group} ${ctx.verb} ${opts[v.mi!]}.`)),
          part('b', 2, text(`One of the ${v.N} ${ctx.group} is chosen at random.`), text(`Work out the probability that this person did not answer ${opts[v.ask!]}.`)),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [...intro, ...probTable([P(v.h![0]), P(v.h![1]), P(v.h![2]), '']), text(`${int(count(v, 0))} of the ${ctx.group} ${ctx.verb} ${opts[0]}.`)],
        parts: [single(3, text(`Work out how many of the ${ctx.group} ${ctx.verb} ${opts[3]}.`))],
      };
    }
    return {
      stem: [...intro, ...probTable([P(v.h![0]), P(v.h![1]), '', '']), text(`The probability for ${opts[2]} is the same as the probability for ${opts[3]}.`)],
      parts: [single(4, text(`${int(v.N)} ${ctx.group} were asked altogether.`), text(`How many more of the ${ctx.group} ${ctx.verb} ${opts[0]} than ${opts[3]}?`))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [...intro, ...probTable([P(v.h![0]), P(v.h![1]), '$x$', '$x$'])],
      parts: [part('a', 2, text('Work out the value of $x$')), part('b', 2, text(`${int(count(v, 0))} of the ${ctx.group} ${ctx.verb} ${opts[0]}.`), text(`Work out how many ${ctx.group} were asked altogether.`))],
    };
  }
  return {
    stem: [...intro, ...probTable([P(v.h![0]), P(v.h![1]), '$x$', `$x + ${P(v.d!)}$`])],
    parts: [single(4, text(`${int(v.N)} ${ctx.group} were asked altogether.`), text(`Work out how many of the ${ctx.group} ${ctx.verb} ${opts[3]}.`))],
  };
}

function otherAnswer(v: V) {
  if (v.tier === 'F' && v.level === 'stretch') return [{ text: frac(Q.of(v.m * v.x, v.T)) }];
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: int(v.counts[v.mi!]) }, { text: frac(Q.of(v.N - v.counts[v.ask!], v.N)) }];
    if (v.level === 'core') return [{ text: int(count(v, 3)) }];
    return [{ text: int(count(v, 0) - count(v, 3)) }];
  }
  if (v.level === 'foundational') return [{ text: `$x$ = ${P(v.h![2])}` }, { text: int(v.N) }];
  return [{ text: int(count(v, 3)) }];
}

function otherScheme(v: V) {
  const { ctx } = v;
  const opts = ctx.options;
  if (v.tier === 'F' && v.level === 'stretch') {
    const { x, m, a, T } = v;
    const blue = m * x;
    return [
      [
        step('P1', `$x + ${m}x + x + ${a} = ${T}$`, 'All the counters add up to the total.'),
        step('P1', `$${m + 2}x = ${T - a}$, so $x = ${x}$`, `Collect the $x$ terms and subtract ${a} from both sides.`),
        step('P1', `blue = ${m} ${TIMES} ${x} = ${blue}`, 'Substitute $x$ into the expression for blue.'),
        step('A1', `${fracRaw(blue, T)}${gcdInt(blue, T) > 1 ? ` = ${frac(Q.of(blue, T))}` : ''}`, 'Probability = blue counters ÷ total counters.'),
      ],
    ];
  }
  const h = v.h ?? [];
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const known = v.counts.filter((_, i) => i !== v.mi);
      const not = v.N - v.counts[v.ask!];
      return [
        [step('B1', `${v.N} ${MINUS} (${known.join(' + ')}) = ${v.counts[v.mi!]}`, 'The frequencies add up to the number of people asked.')],
        [step('M1', `${v.N} ${MINUS} ${v.counts[v.ask!]} = ${not} did not answer ${opts[v.ask!]}`, `Count everyone except the ${opts[v.ask!]} answers.`), step('A1', `${fracRaw(not, v.N)}${gcdInt(not, v.N) > 1 ? ` = ${frac(Q.of(not, v.N))}` : ''}`, `Probability = number of ways ÷ ${v.N}.`)],
      ];
    }
    if (v.level === 'core') {
      return [
        [
          step('P1', `P(${opts[3]}) = 1 ${MINUS} (${P(h[0])} + ${P(h[1])} + ${P(h[2])}) = ${P(h[3])}`, 'The probabilities add up to 1.'),
          step('P1', `${int(count(v, 0))} ${DIV} ${P(h[0])} = ${int(v.N)} ${ctx.group} altogether`, `${int(count(v, 0))} is the ${P(h[0])} share of everyone.`),
          step('A1', `${P(h[3])} ${TIMES} ${int(v.N)} = ${int(count(v, 3))}`, 'Probability × total gives the number of people.'),
        ],
      ];
    }
    const rest = h[2] + h[3];
    return [
      [
        step('P1', `1 ${MINUS} (${P(h[0])} + ${P(h[1])}) = ${P(rest)}`, `${opts[2][0].toUpperCase() + opts[2].slice(1)} and ${opts[3]} share what is left.`),
        step('P1', `${P(rest)} ${DIV} 2 = ${P(h[3])}`, 'They are equally likely, so halve it.'),
        step('P1', `${opts[0]}: ${P(h[0])} ${TIMES} ${int(v.N)} = ${int(count(v, 0))}; ${opts[3]}: ${P(h[3])} ${TIMES} ${int(v.N)} = ${int(count(v, 3))}`, 'Probability × number asked.'),
        step('A1', `${int(count(v, 0))} ${MINUS} ${int(count(v, 3))} = ${int(count(v, 0) - count(v, 3))}`, 'Find the difference.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const rest = h[2] + h[3];
    return [
      [step('M1', `$2x$ = 1 ${MINUS} (${P(h[0])} + ${P(h[1])}) = ${P(rest)}`, 'The probabilities add up to 1, and $x$ appears twice.'), step('A1', `$x$ = ${P(rest)} ${DIV} 2 = ${P(h[2])}`, 'Check: all four add to 1.')],
      [step('M1', `${int(count(v, 0))} ${DIV} ${P(h[0])}`, `${int(count(v, 0))} ${ctx.group} are the ${P(h[0])} share of everyone, so divide.`), step('A1', `= ${int(v.N)}`, `Check: ${P(h[0])} × ${int(v.N)} = ${int(count(v, 0))}.`)],
    ];
  }
  const rest = h[2] + h[3];
  return [
    [
      step('P1', `$x + x + ${P(v.d!)}$ = 1 ${MINUS} ${P(h[0])} ${MINUS} ${P(h[1])} = ${P(rest)}`, 'All the probabilities add up to 1.'),
      step('P1', `$2x$ = ${P(rest)} ${MINUS} ${P(v.d!)} = ${P(rest - v.d!)}, so $x$ = ${P(h[2])}`, `Take ${P(v.d!)} from both sides, then halve.`),
      step('P1', `P(${opts[3]}) = ${P(h[2])} + ${P(v.d!)} = ${P(h[3])}`, `Remember to add ${P(v.d!)} for ${opts[3]}.`),
      step('A1', `${P(h[3])} ${TIMES} ${int(v.N)} = ${int(count(v, 3))}`, 'Probability × number asked.'),
    ],
  ];
}

function otherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  if (v.tier === 'F' && v.level === 'stretch') {
    // Try every x: only one makes the bag add up.
    const xs: number[] = [];
    for (let x = 1; x < v.T; x++) if (x + v.m * x + x + v.a === v.T) xs.push(x);
    if (xs.length !== 1) return ['x not unique'];
    if (answers[0].text !== frac(Q.of(v.m * xs[0], v.T))) p.push('blue');
    return p;
  }
  if (v.tier === 'KS3' && v.level === 'foundational') {
    let known = 0;
    v.counts.forEach((c, i) => (known += i === v.mi ? 0 : c));
    if (answers[0].text !== int(v.N - known)) p.push('missing count');
    if (answers[1].text !== frac(Q.of(1).sub(Q.of(v.counts[v.ask!], v.N)))) p.push('not');
    return p;
  }
  // Solve from the shown decimals only.
  const sh = (i: number) => Q.of(dec(Q.of(v.h![i], 100)));
  const left = Q.of(1).sub(sh(0)).sub(sh(1));
  let want: Q;
  if (v.tier === 'KS3') {
    if (v.level === 'core') want = left.sub(sh(2)).mul(Q.of(count(v, 0)).div(sh(0)));
    else want = sh(0).sub(left.div(2)).mul(v.N);
  } else if (v.level === 'foundational') {
    const x = left.div(2);
    if (answers[0].text !== `$x$ = ${dec(x)}`) p.push('x');
    want = Q.of(count(v, 0)).div(sh(0));
  } else want = left.sub(Q.of(v.d!, 100)).div(2).add(Q.of(v.d!, 100)).mul(v.N);
  if (!want.isInt() || answers[answers.length - 1].text !== int(want.toInt())) p.push('count');
  return p;
}
