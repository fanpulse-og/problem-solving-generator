import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, int, reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on June 2022 2H Q14 (180 fish tagged; 305 caught the next day, 45
 * of them tagged: estimate the number of fish) and November 2022 2H Q15 (rabbits
 * in a park; then a comment on an assumption). The examiner report says the
 * commonest error is a fraction "upside down", and that students should not
 * round the estimate to 1 s.f. just because it is an estimate.
 *
 * That is the Higher version (it is modelled on Higher papers). Foundation asks
 * something different: (Practice) the fraction tagged first, then the estimate;
 * (Apply) the percentage of the second sample that is tagged, then an
 * assumption; (Extend) two second samples of different sizes give two
 * estimates, and a decision about which is more reliable.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  ctx: number;
  M: number; // marked on day 1
  S: number; // caught on day 2
  m: number; // marked in the second sample
  claim: number; // stretch
  tier?: Tier; // F only (Higher vars are unchanged)
  pct?: number; // F core: percentage of the second sample that is tagged
  name2?: string; // F stretch: a second person takes another sample
  S2?: number;
  m2?: number;
}

const CONTEXTS = [
  { animals: 'fish', place: 'a lake', mark: 'puts a tag on each of these fish', back: 'puts them back into the lake', tagged: 'tagged', theseOne: 'fish' },
  { animals: 'rabbits', place: 'a park', mark: 'marks each rabbit with a tag', back: 'releases them back into the park', tagged: 'tagged', theseOne: 'rabbits' },
  { animals: 'ladybirds', place: 'a garden', mark: 'marks each ladybird with a small dot of paint', back: 'releases them back into the garden', tagged: 'marked', theseOne: 'ladybirds' },
  { animals: 'newts', place: 'a pond', mark: 'marks each newt', back: 'puts them back into the pond', tagged: 'marked', theseOne: 'newts' },
];
const DAYS = [
  ['Friday', 'Saturday'],
  ['Monday', 'Tuesday'],
  ['Wednesday', 'Thursday'],
];

const estimate = (v: V) => (v.M * v.S) / v.m;

export default defineTemplate<V>({
  id: 'stats-capture-recapture',
  title: 'Capture–recapture estimates',
  strand: 'Statistics',
  subtopic: 'Sampling & estimation',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'F') return foundation(rng, level, calc === 'calc');
    const [name] = names(rng, 1);
    const ctx = rng.int(0, CONTEXTS.length - 1);
    // Choose the population and the fraction recaptured so the estimate is a whole number.
    const m = rng.int(calc === 'calc' ? 7 : 4, calc === 'calc' ? 60 : 20);
    const M = rng.step(20, 300, calc === 'calc' ? 1 : 5);
    const S = rng.int(Math.max(20, m + 5), calc === 'calc' ? 400 : 120);
    const N = (M * S) / m;
    ensure(Number.isInteger(N) && N > M + S - m && N <= 5000, 'a whole-number estimate bigger than the animals seen');
    ensure(m < M && m < S, 'not every animal recaptured');
    ensure(S <= 0.6 * N && M <= 0.6 * N, 'samples are a small part of the population');
    const v: V = { level, name, ctx, M, S, m, claim: 0 };
    if (level === 'stretch') {
      const factor = rng.pick([0.8, 0.9, 1.1, 1.2]);
      const claim = Math.round((N * factor) / 50) * 50;
      ensure(claim !== N && claim > 0, 'a claim that differs from the estimate');
      v.claim = claim;
    }
    return v;
  },

  validate(v) {
    if (v.tier === 'F' && v.level === 'core') return v.pct! > 0 ? [] : ['no percentage'];
    return v.m > 0 ? [] : ['no marked animals'];
  },

  render(v) {
    if (v.tier === 'F') return renderF(v);
    const c = CONTEXTS[v.ctx];
    const [d1, d2] = DAYS[v.ctx % DAYS.length];
    const story = lines(
      `${v.name} wants to work out an estimate for the total number of ${c.animals} in ${c.place}.`,
      `On ${d1}, ${v.name} catches ${v.M} ${c.animals}. ${v.name} ${c.mark} and ${c.back}.`,
      `On ${d2}, ${v.name} catches ${v.S} ${c.animals}. ${v.m} of these ${c.theseOne} are ${c.tagged}.`,
    );
    if (v.level === 'foundational') return { stem: story, parts: [single(3, text(`Work out an estimate for the total number of ${c.animals} in ${c.place.replace(/^a /, 'the ')}.`))] };
    if (v.level === 'core') {
      return {
        stem: story,
        parts: [part('a', 3, text(`Work out an estimate for the total number of ${c.animals} in ${c.place.replace(/^a /, 'the ')}.`)), part('b', 1, text('Write down one assumption you have made.'))],
      };
    }
    return {
      stem: [...story, text(`${v.name} says, “There are more than ${int(v.claim)} ${c.animals} in ${c.place.replace(/^a /, 'the ')}.”`)],
      parts: [
        part('a', 3, text(`Is ${v.name} right?`), text('You must show how you get your answer.')),
        part('b', 1, text(`Some of the ${c.tagged} ${c.animals} lost their ${c.tagged === 'tagged' ? 'tags' : 'marks'} before ${d2}.`), text('What effect would this have on your estimate?')),
      ],
    };
  },

  answer(v) {
    if (v.tier === 'F') return answerF(v);
    const N = estimate(v);
    const c = CONTEXTS[v.ctx];
    if (v.level === 'foundational') return [{ text: int(N) }];
    if (v.level === 'core') return [{ text: int(N) }, { text: `The number of ${c.animals} does not change between the two days, and the ${c.tagged} ${c.animals} mix evenly with the others` }];
    return [{ text: `${N > v.claim ? 'Yes' : 'No'}: the estimate is ${int(N)}, which is ${N > v.claim ? 'more' : 'less'} than ${int(v.claim)}` }, { text: `The estimate would be too big: fewer ${c.tagged} ${c.animals} would be recognised in the second sample` }];
  },

  markScheme(v) {
    if (v.tier === 'F') return schemeF(v);
    const c = CONTEXTS[v.ctx];
    const N = estimate(v);
    const est = [
      step('M1', `$\\frac{${v.m}}{${v.S}} = \\frac{${v.M}}{N}$`, `In the second sample, ${v.m} out of ${v.S} are ${c.tagged}. That should be the same fraction as ${v.M} out of ALL the ${c.animals}.`),
      step('M1', `$N = \\frac{${v.M} \\times ${v.S}}{${v.m}}$`, 'Rearrange (watch out for the fraction upside down).'),
      step('A1', int(N), 'Don’t round to 1 significant figure just because it is an estimate.'),
    ];
    if (v.level === 'foundational') return [est];
    if (v.level === 'core') return [est, [step('C1', `The population stays the same, and ${c.tagged} ${c.animals} mix evenly`, 'Any sensible assumption: no animals born, die, arrive or leave; tags don’t fall off; the sample is random.')]];
    return [
      [est[0], { ...est[1], code: 'M1' }, step('C1', `${N > v.claim ? 'Yes' : 'No'}, ${int(N)} ${N > v.claim ? '>' : '<'} ${int(v.claim)}`, 'A conclusion with the estimate to support it.')],
      [step('C1', 'The estimate would be too big', `Fewer ${c.tagged} ${c.animals} would be counted, so the fraction ${v.m} / ${v.S} is too small and N comes out too large.`)],
    ];
  },

  mistakes(v) {
    const say = (M: number, S: number, m: number) => `Check the proportion: the fraction of the second sample that is tagged (${m} out of ${S}) should match the fraction of the whole population that is tagged (${M} out of the total). So the total is ${M} × ${S} ÷ ${m}.`;
    if (v.tier === 'F') return v.level === 'foundational' ? [{ part: 1, value: Math.round((v.M * v.m) / v.S), say: say(v.M, v.S, v.m) }, { part: 1, value: v.M * v.S, say: `Multiplying ${v.M} by ${v.S} is the first step. Now divide by ${v.m}, the number in the second sample that were tagged.` }] : [];
    if (v.level !== 'foundational') return [];
    return [
      { value: Math.round((v.M * v.m) / v.S), say: say(v.M, v.S, v.m) },
      { value: v.M + v.S - v.m, say: `Adding the samples only counts the ${CONTEXTS[v.ctx].animals} that were caught. Use the proportion tagged to estimate the whole population: ${v.M} × ${v.S} ÷ ${v.m}.` },
    ];
  },
  check(v, answers) {
    if (v.tier === 'F') return checkF(v, answers);
    const p: string[] = [];
    // Proportion check by cross-multiplying: m × N = M × S.
    const N = v.level === 'stretch' ? Number(/estimate is ([\d\s ]+)/.exec(answers[0].text)?.[1].replace(/[\s ]/g, '')) : Number(answers[0].text.replace(/[\s ]/g, ''));
    if (v.m * N !== v.M * v.S) p.push('estimate');
    if (v.level === 'stretch') {
      if (answers[0].text.startsWith('Yes') !== N > v.claim) p.push('decision');
      if (!/too big/.test(answers[1].text)) p.push('effect of lost tags');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? 'F' : ''}|${v.M}|${v.S}|${v.m}|${v.claim}|${v.pct ?? ''}|${v.S2 ?? ''}|${v.m2 ?? ''}`,
});


// ---------- Foundation versions (Higher is above, unchanged) ----------

function foundation(rng: Rng, level: V['level'], calc: boolean): V {
  const [name, name2] = names(rng, 2);
  const ctx = rng.int(0, CONTEXTS.length - 1);
  for (let t = 0; t < 100; t++) {
    const M = rng.step(calc ? 24 : 20, calc ? 160 : 120, calc ? 2 : 5);
    if (level === 'core') {
      const pct = rng.pick([2, 4, 5, 8, 10, 20, 25]);
      const N = (M * 100) / pct;
      if (!Number.isInteger(N) || N > 5000 || N < 3 * M) continue;
      // A second sample whose size makes pct% a whole number of animals.
      return { level, name, ctx, M, S: 0, m: 0, claim: 0, tier: 'F', pct };
    }
    const k = rng.int(3, calc ? 15 : 10);
    if (M * k > 4000) continue;
    if (level === 'foundational') {
      const m = rng.int(calc ? 3 : 2, calc ? 15 : 9);
      return { level, name, ctx, M, S: m * k, m, claim: 0, tier: 'F' };
    }
    // Stretch: two samples, one at least twice the size of the other, giving different estimates.
    const k2 = k + rng.pick([-2, -1, 1, 2]);
    const m = rng.int(2, 6);
    const m2 = rng.int(2 * m + 1, calc ? 20 : 15);
    if (k2 < 3 || M * k2 > 4000) continue;
    const [S, S2] = [m * k, m2 * k2];
    if (S2 < 2 * S) continue;
    // Either person can have the bigger sample.
    return rng.chance(0.5) ? { level, name, ctx, M, S, m, claim: 0, tier: 'F', name2, S2, m2 } : { level, name: name2, ctx, M, S: S2, m: m2, claim: 0, tier: 'F', name2: name, S2: S, m2: m };
  }
  reject('no capture–recapture numbers');
}

const placeOf = (c: (typeof CONTEXTS)[number]) => c.place.replace(/^a /, 'the ');

function renderF(v: V) {
  const c = CONTEXTS[v.ctx];
  const [d1, d2] = DAYS[v.ctx % DAYS.length];
  const first = [`${v.name} wants to work out an estimate for the total number of ${c.animals} in ${c.place}.`, `On ${d1}, ${v.name} catches ${v.M} ${c.animals}. ${v.name} ${c.mark} and ${c.back}.`];
  const ask = text(`Work out an estimate for the total number of ${c.animals} in ${placeOf(c)}.`);
  if (v.level === 'foundational') {
    return {
      stem: lines(...first, `On ${d2}, ${v.name} catches ${v.S} ${c.animals}. ${v.m} of these ${c.theseOne} are ${c.tagged}.`),
      parts: [part('a', 1, text(`What fraction of the ${c.animals} caught on ${d2} are ${c.tagged}?`), text('Give your answer in its simplest form.')), part('b', 2, ask)],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(...first, `On ${d2}, ${v.name} catches some ${c.animals}. ${v.pct}% of these ${c.theseOne} are ${c.tagged}.`),
      parts: [part('a', 3, ask), part('b', 1, text('Write down one assumption you have made.'))],
    };
  }
  return {
    stem: lines(
      ...first,
      `On ${d2}, ${v.name} catches ${v.S} ${c.animals}. ${v.m} of these ${c.theseOne} are ${c.tagged}. ${v.name} ${c.back}.`,
      `Later on ${d2}, ${v.name2} catches ${v.S2} ${c.animals}. ${v.m2} of these ${c.theseOne} are ${c.tagged}.`,
    ),
    parts: [
      part('a', 4, text(`Work out an estimate for the total number of ${c.animals} using ${v.name}’s sample, and an estimate using ${v.name2}’s sample.`)),
      part('b', 1, text('Which estimate is likely to be more reliable?'), text('Give a reason for your answer.')),
    ],
  };
}

const est = (M: number, S: number, m: number) => (M * S) / m;
const bigger = (v: V) => (v.S2! > v.S ? v.name2! : v.name);

function answerF(v: V) {
  if (v.level === 'foundational') return [{ text: frac(Q.of(v.m, v.S)) }, { text: int(est(v.M, v.S, v.m)) }];
  const c = CONTEXTS[v.ctx];
  if (v.level === 'core') return [{ text: int((v.M * 100) / v.pct!) }, { text: `The number of ${c.animals} does not change between the two days, and the ${c.tagged} ${c.animals} mix evenly with the others` }];
  return [{ text: `${v.name}: ${int(est(v.M, v.S, v.m))}, ${v.name2}: ${int(est(v.M, v.S2!, v.m2!))}` }, { text: `${bigger(v)}’s estimate, because it uses a bigger sample (${Math.max(v.S, v.S2!)} ${c.animals})` }];
}

function schemeF(v: V) {
  const c = CONTEXTS[v.ctx];
  const [, d2] = DAYS[v.ctx % DAYS.length];
  if (v.level === 'foundational') {
    const k = v.S / v.m;
    return [
      [step('B1', `$\\frac{${v.m}}{${v.S}} = ${frac(Q.of(v.m, v.S)).replace(/\$/g, '')}$`, `${v.m} out of the ${v.S} caught on ${d2}. Cancel to the simplest form.`)],
      [
        step('M1', `${v.M} ${TIMES} ${k}`, `About 1 in every ${k} ${c.animals} is ${c.tagged}, so the ${v.M} ${c.tagged} ${c.animals} are about 1 in ${k} of them all.`),
        step('A1', int(est(v.M, v.S, v.m)), 'Don’t round it: give the number you worked out.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const N = (v.M * 100) / v.pct!;
    return [
      [
        step('M1', `${v.pct}% of all the ${c.animals} = ${v.M}`, `Assume the same percentage of ALL the ${c.animals} are ${c.tagged}: that is the ${v.M} from ${DAYS[v.ctx % DAYS.length][0]}.`),
        step('M1', `1% = ${v.M} ${DIV} ${v.pct} = ${dec1(v.M, v.pct!)}`, 'Find 1% first.'),
        step('A1', `100% = ${dec1(v.M, v.pct!)} ${TIMES} 100 = ${int(N)}`, 'Then 100%.'),
      ],
      [step('C1', `The population stays the same, and ${c.tagged} ${c.animals} mix evenly`, 'Any sensible assumption: no animals born, die, arrive or leave; tags don’t fall off; the sample is random.')],
    ];
  }
  const pair = (who: string, S: number, m: number) => step('M1', `${who}: $\\frac{${m}}{${S}} = \\frac{${v.M}}{N}$, N = ${v.M} ${TIMES} ${S} ${DIV} ${m}`, `${m} out of ${S} ${c.tagged} should match ${v.M} out of all of them.`);
  return [
    [
      pair(v.name, v.S, v.m),
      step('A1', int(est(v.M, v.S, v.m)), `${v.name}’s estimate.`),
      pair(v.name2!, v.S2!, v.m2!),
      step('A1', int(est(v.M, v.S2!, v.m2!)), `${v.name2}’s estimate.`),
    ],
    [step('C1', `${bigger(v)}’s, because the sample is bigger`, 'A bigger sample usually gives a more reliable estimate.')],
  ];
}

/** M ÷ pct, shown exactly (1 or 2 decimal places at most here). */
function dec1(M: number, pct: number): string {
  return dec(Q.of(M, pct));
}

function checkF(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (t: string) => Number(t.replace(/[\s ]/g, ''));
  if (v.level === 'foundational') {
    // Cross-multiply: tagged fraction × N = M.
    const m = /\\frac\{(\d+)\}\{(\d+)\}/.exec(answers[0].text);
    if (!m || Number(m[1]) * v.S !== Number(m[2]) * v.m) p.push('fraction');
    if (num(answers[1].text) * v.m !== v.M * v.S) p.push('estimate');
    return p;
  }
  if (v.level === 'core') {
    if (num(answers[0].text) * v.pct! !== v.M * 100) p.push('estimate');
    return p;
  }
  const got = (answers[0].text.match(/\d[\d\s ]*/g) ?? []).map(num);
  if (got[0] * v.m !== v.M * v.S || got[1] * v.m2! !== v.M * v.S2!) p.push('estimates');
  if (!answers[1].text.startsWith(v.S > v.S2! ? v.name : v.name2!)) p.push('reliability');
  return p;
}
