import { defineTemplate, type Tier } from '../../engine/types';
import { part, sentence, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import { SPINNER_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 22 2F Q11 / 1H Q1 (biased spinner: P(red or yellow), then
 * an estimate for purple in 300 spins). Stretch has two missing probabilities
 * linked by "twice as likely".
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  ctx: (typeof SPINNER_CONTEXTS)[number];
  name: string;
  p: number[]; // hundredths, sum 100
  missing: number[]; // indices hidden in the table
  mult: number; // stretch: p[missing[0]] = mult × p[missing[1]]
  trials: number;
  ask: number; // index of the outcome asked about in the expected-frequency part
  orPair: [number, number]; // core (a)
  tier?: Tier;
  E?: number; // KS3 core / H core: an expected number given in the question
  orWith?: number; // KS3 stretch: P(missing[0] or orWith) is given
  n?: number; // KS3 core: the number of trials to find
}

const P = (h: number) => dec(Q.of(h, 100));

export default defineTemplate<V>({
  id: 'prob-missing-expected',
  title: 'Missing probability and expected frequency',
  strand: 'Probability',
  subtopic: 'Probability tables',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    const t: Tier = tier;
    if (t === 'KS3' || t === 'H') return otherGenerate(rng, level, t, calc);
    const ctx = rng.pick(SPINNER_CONTEXTS);
    const [name] = names(rng, 1);
    const friendly = calc === 'non-calc' || tier === 'KS3';
    const stepP = tier === 'KS3' ? 10 : friendly ? 5 : 1;
    const idx = rng.shuffle([0, 1, 2, 3]);
    let p: number[];
    let missing: number[];
    let mult = 0;
    if (level === 'stretch') {
      mult = rng.int(2, 4);
      const known = [rng.step(5, 40, stepP), rng.step(5, 40, stepP)];
      const rest = 100 - known[0] - known[1];
      ensure(rest > 0 && rest % (mult + 1) === 0, 'rest must split');
      const x = rest / (mult + 1);
      p = [0, 0, 0, 0];
      p[idx[0]] = known[0];
      p[idx[1]] = known[1];
      p[idx[2]] = mult * x;
      p[idx[3]] = x;
      missing = [idx[2], idx[3]];
    } else {
      const known = [rng.step(5, 40, stepP), rng.step(5, 40, stepP), rng.step(5, 40, stepP)];
      const last = 100 - known.reduce((a, b) => a + b, 0);
      ensure(last >= 5, 'missing probability must be positive');
      p = [0, 0, 0, 0];
      known.forEach((k, i) => (p[idx[i]] = k));
      p[idx[3]] = last;
      missing = [idx[3]];
    }
    ensure(new Set(p).size >= 3, 'mostly different probabilities');
    const ask = level === 'foundational' ? idx[0] : missing[0];
    const trialChoices = [50, 80, 120, 150, 200, 250, 300, 400, 500, 600];
    const usable = trialChoices.filter((n) => (n * p[ask]) % 100 === 0 && (!friendly || n % 50 === 0 || n % 20 === 0));
    ensure(usable.length > 0, 'expected frequency must be whole');
    const trials = rng.pick(usable);
    const orPair = [idx[0], idx[1]].sort() as [number, number];
    return { level, ctx, name, p, missing, mult, trials, ask, orPair };
  },

  validate(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherValidate(v);
    const p: string[] = [];
    if (v.p.reduce((a, b) => a + b, 0) !== 100) p.push('probabilities must sum to 1');
    if (v.p.some((x) => x <= 0 || x >= 100)) p.push('each probability strictly between 0 and 1');
    if ((v.trials * v.p[v.ask]) % 100 !== 0) p.push('expected count not whole');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherRender(v);
    const o = v.ctx.outcomes;
    const known = o.filter((_, i) => !v.missing.includes(i));
    const cells = v.p.map((x, i) => (v.missing.includes(i) ? '' : P(x)));
    const stem = [
      text(v.ctx.intro),
      text(`${v.ctx.once} ${known.join(' or ')} are given in the table.`),
      table({ header: [v.ctx.header, ...o], rows: [['Probability', ...cells]], rowHeaders: true }),
    ];
    const trials = text(v.ctx.trials(v.name, int(v.trials)));
    if (v.level === 'stretch') {
      const [a, b] = v.missing;
      stem.push(text(sentence(`The probability that ${v.ctx.event(o[a])} is ${mult(v.mult)} the probability that ${v.ctx.event(o[b])}`)));
      return { stem, parts: [single(4, trials, text(sentence(`Work out an estimate for the number of times ${v.ctx.event(o[a])}`)))] };
    }
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [
          part('a', 2, text(sentence(`Work out the probability that ${v.ctx.event(o[v.missing[0]])}`))),
          part('b', 2, trials, text(sentence(`Work out an estimate for the number of times ${v.ctx.event(o[v.ask])}`))),
        ],
      };
    }
    const [i, j] = v.orPair;
    return {
      stem,
      parts: [
        part('a', 1, text(sentence(`Work out the probability that ${v.ctx.event(o[i])} or ${o[j]}`))),
        part('b', 3, trials, text(sentence(`Work out an estimate for the number of times ${v.ctx.event(o[v.ask])}`))),
      ],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherAnswer(v);
    const expected = int((v.trials * v.p[v.ask]) / 100);
    if (v.level === 'stretch') return [{ text: expected }];
    if (v.level === 'foundational') return [{ text: P(v.p[v.missing[0]]) }, { text: expected }];
    return [{ text: P(v.p[v.orPair[0]] + v.p[v.orPair[1]]) }, { text: expected }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherScheme(v);
    const o = v.ctx.outcomes;
    const knownIdx = [0, 1, 2, 3].filter((i) => !v.missing.includes(i));
    const knownSum = knownIdx.reduce((s, i) => s + v.p[i], 0);
    const sumStep = `${knownIdx.map((i) => P(v.p[i])).join(' + ')} = ${P(knownSum)}`;
    const expected = (v.trials * v.p[v.ask]) / 100;
    const expStep = step('A1', `${P(v.p[v.ask])} ${TIMES} ${int(v.trials)} = ${int(expected)}`, 'Expected number = probability × number of trials.');
    if (v.level === 'stretch') {
      const [a, b] = v.missing;
      const rest = 100 - knownSum;
      return [
        [
          step('P1', `${sumStep}, so 1 ${MINUS} ${P(knownSum)} = ${P(rest)} for ${o[a]} and ${o[b]} together`, 'All the probabilities add up to 1.'),
          step('P1', `${o[b]} = $x$, ${o[a]} = ${v.mult}$x$, so ${v.mult + 1}$x$ = ${P(rest)}`, `“${mult(v.mult)[0].toUpperCase() + mult(v.mult).slice(1)}” means ${v.mult} lots of the other probability.`),
          step('P1', `$x$ = ${P(v.p[b])}, so P(${o[a]}) = ${v.mult} ${TIMES} ${P(v.p[b])} = ${P(v.p[a])}`, 'Solve, then find the probability you need.'),
          expStep,
        ],
      ];
    }
    if (v.level === 'foundational') {
      return [
        [step('M1', `1 ${MINUS} (${sumStep})`, 'The probabilities of all the outcomes add up to 1.'), step('A1', P(v.p[v.missing[0]]), '')].map((s) => (s.note ? s : { ...s, note: 'Check all four now add to 1.' })),
        [step('M1', `${P(v.p[v.ask])} ${TIMES} ${int(v.trials)}`, 'Multiply the probability by the number of trials.'), { ...expStep, working: `= ${int(expected)}`, note: 'This is an estimate, so it won’t always happen exactly.' }],
      ];
    }
    const [i, j] = v.orPair;
    return [
      [step('B1', `${P(v.p[i])} + ${P(v.p[j])} = ${P(v.p[i] + v.p[j])}`, '“Or” means add the probabilities.')],
      [step('P1', sumStep, 'Add the probabilities you know.'), step('P1', `1 ${MINUS} ${P(knownSum)} = ${P(v.p[v.ask])}`, 'The missing probability makes the total up to 1.'), expStep],
    ];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherCheck(v, answers);
    const p: string[] = [];
    // Recover the hidden probabilities from the table and the rule only.
    const known = v.p.map((x, i) => (v.missing.includes(i) ? null : Q.of(x, 100)));
    const rest = Q.of(1).sub(known.reduce<Q>((s, x) => (x ? s.add(x) : s), Q.of(0)));
    let target: Q;
    if (v.level === 'stretch') target = rest.mul(v.mult).div(v.mult + 1);
    else target = v.ask === v.missing[0] ? rest : known[v.ask]!;
    const exp = target.mul(v.trials);
    if (!exp.isInt()) p.push('expected not whole');
    if (answers[answers.length - 1].text !== int(exp.toInt())) p.push('expected answer');
    if (v.level === 'foundational' && answers[0].text !== dec(rest)) p.push('missing probability');
    if (v.level === 'core' && answers[0].text !== dec(Q.of(v.p[v.orPair[0]] + v.p[v.orPair[1]], 100))) p.push('or answer');
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.E}|${v.orWith}|${v.n}|` : ''}${v.p.join(',')}|${v.missing.join(',')}|${v.trials}|${v.ask}`,
});

function mult(k: number): string {
  return k === 2 ? 'twice' : k === 3 ? 'three times' : 'four times';
}

// ---------------------------------------------------------------- KS3 and Higher versions
//
// KS3:  foundational finds the missing probability and a "not" probability; core
//       works backwards from an expected number to the number of trials; stretch
//       is given P(one or another) to unlock two missing probabilities.
// H:    foundational adds two independent trials (multiply); core is given an
//       expected number for one missing outcome; stretch is given P(the same
//       outcome twice) and takes a square root.

type Ctx = V['ctx'];
const not = (ctx: Ctx, o: string) => ctx.event(o).replace(' lands on ', ' does not land on ').replace(' is ', ' is not ');
const toDo = (ctx: Ctx, o: string) => ctx.event(o).replace(' lands on ', ' to land on ').replace(' is ', ' to be ');
const twice = (ctx: Ctx) => (ctx.intro.includes('bag') ? 'A counter is taken at random from the bag and put back. A second counter is then taken at random.' : ctx.intro.includes('dice') ? 'The dice is thrown twice.' : 'The spinner is spun twice.');

function otherGenerate(rng: Rng, level: V['level'], tier: Tier, calc: string): V {
  const ctx = rng.pick(SPINNER_CONTEXTS);
  const [name] = names(rng, 1);
  const stepP = tier === 'KS3' ? 10 : calc === 'non-calc' ? 5 : 1;
  for (let tries = 0; tries < 300; tries++) {
    const idx = rng.shuffle([0, 1, 2, 3]);
    const p = [0, 0, 0, 0];
    const v: V = { level, tier, ctx, name, p, missing: [idx[3]], mult: 0, trials: 0, ask: idx[3], orPair: [idx[0], idx[1]].sort() as [number, number] };
    if (tier === 'H' && level === 'stretch') p[idx[2]] = rng.step(10, 50, 10);
    else p[idx[2]] = rng.step(10, 40, stepP);
    p[idx[0]] = rng.step(5, 40, stepP);
    p[idx[1]] = rng.step(5, 40, stepP);
    p[idx[3]] = 100 - p[idx[0]] - p[idx[1]] - p[idx[2]];
    if (p[idx[3]] < 5 || new Set(p).size < 4) continue;
    if (level !== 'foundational') v.missing = [idx[2], idx[3]];
    if (tier === 'KS3' && level === 'stretch') v.orWith = idx[0];
    if (level === 'foundational' && tier === 'KS3') v.ask = idx[0];
    const usable = [20, 40, 50, 60, 80, 100, 120, 150, 200, 250, 300, 400, 500].filter((n) => (n * p[idx[3]]) % 100 === 0 && (n * p[idx[2]]) % 100 === 0);
    if (!usable.length) continue;
    const n = rng.pick(usable);
    if (tier === 'KS3' && level === 'core') {
      v.missing = [idx[3]];
      return { ...v, n, E: (n * p[idx[3]]) / 100 };
    }
    if (level === 'foundational') return v;
    if (tier === 'H' && level === 'core') return { ...v, trials: n, E: (n * p[idx[2]]) / 100 };
    return { ...v, trials: n };
  }
  reject('no tidy spinner');
}

function otherValidate(v: V): string[] {
  const p: string[] = [];
  if (v.p.reduce((a, b) => a + b, 0) !== 100) p.push('probabilities must sum to 1');
  if (v.p.some((x) => x <= 0 || x >= 100)) p.push('each probability strictly between 0 and 1');
  if (v.trials && (v.trials * v.p[v.ask]) % 100 !== 0) p.push('expected count not whole');
  return p;
}

function otherRender(v: V) {
  const { ctx } = v;
  const o = ctx.outcomes;
  const known = o.filter((_, i) => !v.missing.includes(i));
  const stem = [text(ctx.intro), text(`${ctx.once} ${known.join(' or ')} are given in the table.`), table({ header: [ctx.header, ...o], rows: [['Probability', ...v.p.map((x, i) => (v.missing.includes(i) ? '' : P(x)))]], rowHeaders: true })];
  const [a, b] = v.missing;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return { stem, parts: [part('a', 2, text(sentence(`Work out the probability that ${ctx.event(o[a])}`))), part('b', 1, text(sentence(`Work out the probability that ${not(ctx, o[v.ask])}`)))] };
    if (v.level === 'core') {
      return {
        stem,
        parts: [
          part('a', 2, text(sentence(`Work out the probability that ${ctx.event(o[a])}`))),
          part('b', 2, text(ctx.trials(v.name, '#').replace('# times', 'a number of times')), text(sentence(`${v.name} expects ${toDo(ctx, o[a])} a total of ${int(v.E!)} times`)), text('Work out how many times.')),
        ],
      };
    }
    stem.push(text(sentence(`The probability that ${ctx.event(o[a])} or ${o[v.orWith!]} is ${P(v.p[a] + v.p[v.orWith!])}`)));
    return { stem, parts: [single(4, text(ctx.trials(v.name, int(v.trials))), text(sentence(`Work out an estimate for the number of times ${ctx.event(o[b])}`)))] };
  }
  if (v.level === 'foundational') return { stem, parts: [part('a', 2, text(sentence(`Work out the probability that ${ctx.event(o[a])}`))), part('b', 2, text(twice(ctx)), text(`Work out the probability of getting ${o[a]} both times.`))] };
  if (v.level === 'core') {
    return { stem, parts: [single(4, text(ctx.trials(v.name, int(v.trials))), text(sentence(`${v.name} expects ${toDo(ctx, o[a])} a total of ${int(v.E!)} times`)), text(sentence(`Work out an estimate for the number of times ${ctx.event(o[b])}`)))] };
  }
  stem.push(text(twice(ctx)), text(sentence(`The probability of getting ${o[a]} both times is ${dec(Q.of(v.p[a] * v.p[a], 10000))}`)));
  return { stem, parts: [single(4, text(ctx.trials(v.name, int(v.trials))), text(sentence(`Work out an estimate for the number of times ${ctx.event(o[b])}`)))] };
}

function otherAnswer(v: V) {
  const [a, b] = v.missing;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: P(v.p[a]) }, { text: P(100 - v.p[v.ask]) }];
    if (v.level === 'core') return [{ text: P(v.p[a]) }, { text: int(v.n!) }];
    return [{ text: int((v.trials * v.p[b]) / 100) }];
  }
  if (v.level === 'foundational') return [{ text: P(v.p[a]) }, { text: dec(Q.of(v.p[a] * v.p[a], 10000)) }];
  return [{ text: int((v.trials * v.p[b]) / 100) }];
}

function otherScheme(v: V) {
  const o = v.ctx.outcomes;
  const [a, b] = v.missing;
  const knownIdx = [0, 1, 2, 3].filter((i) => !v.missing.includes(i));
  const knownSum = knownIdx.reduce((s, i) => s + v.p[i], 0);
  const sumStep = `${knownIdx.map((i) => P(v.p[i])).join(' + ')} = ${P(knownSum)}`;
  const expB = () => step('A1', `${P(v.p[b])} ${TIMES} ${int(v.trials)} = ${int((v.trials * v.p[b]) / 100)}`, 'Expected number = probability × number of trials.');
  const missingOne = [step('M1', `${sumStep}; 1 ${MINUS} ${P(knownSum)}`, 'The probabilities of all the outcomes add up to 1.'), step('A1', P(v.p[a]), 'Check all four now add to 1.')];
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [missingOne, [step('B1', `1 ${MINUS} ${P(v.p[v.ask])} = ${P(100 - v.p[v.ask])}`, 'P(not happening) = 1 − P(happening).')]];
    if (v.level === 'core') return [missingOne, [step('M1', `${int(v.E!)} ${DIV} ${P(v.p[a])}`, 'Expected number = probability × trials, so trials = expected number ÷ probability.'), step('A1', int(v.n!), `Check: ${P(v.p[a])} × ${int(v.n!)} = ${int(v.E!)}.`)]];
    const c = v.orWith!;
    const d = knownIdx.find((i) => i !== c)!;
    return [
      [
        step('P1', `P(${o[a]}) = ${P(v.p[a] + v.p[c])} ${MINUS} ${P(v.p[c])} = ${P(v.p[a])}`, '“Or” means add, so take away the probability you know.'),
        step('P1', `P(${o[b]}) = 1 ${MINUS} (${P(v.p[a])} + ${P(v.p[c])} + ${P(v.p[d])}) = ${P(v.p[b])}`, 'All four probabilities add up to 1.'),
        step('M1', `${P(v.p[b])} ${TIMES} ${int(v.trials)}`, 'Multiply the probability by the number of trials.'),
        { ...expB(), working: `= ${int((v.trials * v.p[b]) / 100)}`, note: 'This is an estimate, so it won’t always happen exactly.' },
      ],
    ];
  }
  if (v.level === 'foundational') return [missingOne, [step('M1', `${P(v.p[a])} ${TIMES} ${P(v.p[a])}`, 'The two results are independent, so multiply the probabilities.'), step('A1', dec(Q.of(v.p[a] * v.p[a], 10000)), 'Check it is smaller than the probability for one go.')]];
  if (v.level === 'core') {
    return [
      [
        step('P1', `P(${o[a]}) = ${int(v.E!)} ${DIV} ${int(v.trials)} = ${P(v.p[a])}`, 'Expected number = probability × trials, so divide.'),
        step('P1', `P(${o[b]}) = 1 ${MINUS} (${sumStep} + ${P(v.p[a])}) = ${P(v.p[b])}`.replace(` = ${P(knownSum)} + `, ' + '), 'All the probabilities add up to 1.'),
        step('M1', `${P(v.p[b])} ${TIMES} ${int(v.trials)}`, 'Multiply the probability by the number of trials.'),
        { ...expB(), working: `= ${int((v.trials * v.p[b]) / 100)}`, note: 'This is an estimate, so it won’t always happen exactly.' },
      ],
    ];
  }
  return [
    [
      step('P1', `P(${o[a]}) ${TIMES} P(${o[a]}) = ${dec(Q.of(v.p[a] * v.p[a], 10000))}, so P(${o[a]}) = √${dec(Q.of(v.p[a] * v.p[a], 10000))} = ${P(v.p[a])}`, 'Getting it twice means multiplying the probability by itself, so square root.'),
      step('P1', `P(${o[b]}) = 1 ${MINUS} (${knownIdx.map((i) => P(v.p[i])).join(' + ')} + ${P(v.p[a])}) = ${P(v.p[b])}`, 'All the probabilities add up to 1.'),
      step('M1', `${P(v.p[b])} ${TIMES} ${int(v.trials)}`, 'Multiply the probability by the number of trials.'),
      { ...expB(), working: `= ${int((v.trials * v.p[b]) / 100)}`, note: 'This is an estimate, so it won’t always happen exactly.' },
    ],
  ];
}

function otherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  // Rebuild the missing probabilities from what the question shows only.
  const shown = (i: number) => Q.of(dec(Q.of(v.p[i], 100)));
  const [a, b] = v.missing;
  const knownIdx = [0, 1, 2, 3].filter((i) => !v.missing.includes(i));
  const known = knownIdx.reduce((s, i) => s.add(shown(i)), Q.of(0));
  let pa: Q;
  if (v.tier === 'KS3' && v.level === 'stretch') pa = Q.of(v.p[a] + v.p[v.orWith!], 100).sub(shown(v.orWith!));
  else if (v.tier === 'H' && v.level === 'core') pa = Q.of(v.E!, v.trials);
  else if (v.tier === 'H' && v.level === 'stretch') {
    // Search tenths and hundredths for the square root.
    let r = Q.of(-1);
    for (let k = 1; k < 100; k++) if (Q.of(k * k, 10000).eq(Q.of(v.p[a] * v.p[a], 10000))) r = Q.of(k, 100);
    pa = r;
  } else pa = Q.of(1).sub(known);
  if (v.level === 'foundational') {
    if (answers[0].text !== dec(pa)) p.push('missing');
    const want = v.tier === 'KS3' ? Q.of(1).sub(shown(v.ask)) : pa.mul(pa);
    if (answers[1].text !== dec(want)) p.push('second part');
    return p;
  }
  if (v.tier === 'KS3' && v.level === 'core') {
    if (answers[0].text !== dec(pa)) p.push('missing');
    if (!Q.of(v.E!).div(pa).eq(Q.of(v.n!)) || answers[1].text !== int(v.n!)) p.push('trials');
    return p;
  }
  const pb = Q.of(1).sub(known).sub(pa);
  if (!pb.eq(Q.of(v.p[b], 100)) || answers[0].text !== int(pb.mul(v.trials).toInt())) p.push('expected');
  return p;
}
