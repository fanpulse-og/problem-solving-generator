import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text, MINUS } from '../../engine/blocks';
import { dec, ensure, frac, reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Modelled on Set 22 1F Q18 (50 students, French and Spanish: complete the
 * Venn diagram, then a probability), Set 23 1H Q6 (ξ = {1, …, 15}, A =
 * multiples of 3, B = factors of 12) and Set 24 2H Q17 (the number who drink
 * only tea is 3 times the number who drink both: a conditional probability).
 *
 * Each tier asks something different (Foundation is the original version):
 * - KS3: read a completed diagram; sets given as lists; work out the middle
 *   from the totals and the number in neither.
 * - F: complete from totals; sets given by rules, P(A ∪ B); "k times" with algebra.
 * - H: a Venn diagram of probabilities with set notation; sets by rules with a
 *   conditional probability; the "k times" version with a conditional probability.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  ctx: number;
  // foundational / stretch: region counts
  aOnly: number;
  both: number;
  bOnly: number;
  neither: number;
  ask: 'aOnly' | 'neither' | 'one' | 'union'; // H foundational: 'union' asks for P(A ∪ B)
  k: number; // stretch: A only = k × both
  // core: number sets
  N: number;
  a: number; // A = multiples of a
  setB: number; // index into NUMBER_SETS
}

const SURVEYS = [
  { who: 'students', asked: 'whether they have a dog or a cat', A: 'D', B: 'C', a: 'have a dog', b: 'have a cat', ab: 'have a dog and a cat', aNotB: 'have a dog but not a cat', none: 'have neither a dog nor a cat', a1: 'has a dog', b1: 'has a cat', ab1: 'has a dog and a cat', aOnly1: 'has a dog but not a cat', none1: 'has neither a dog nor a cat', one1: 'has a dog or a cat but not both' },
  { who: 'students', asked: 'whether they study French or Spanish', A: 'F', B: 'S', a: 'study French', b: 'study Spanish', ab: 'study French and Spanish', aNotB: 'study French but not Spanish', none: 'study neither French nor Spanish', a1: 'studies French', b1: 'studies Spanish', ab1: 'studies French and Spanish', aOnly1: 'studies French but not Spanish', none1: 'studies neither French nor Spanish', one1: 'studies French or Spanish but not both' },
  { who: 'people', asked: 'whether they drink tea or coffee', A: 'T', B: 'C', a: 'drink tea', b: 'drink coffee', ab: 'drink tea and coffee', aNotB: 'drink tea but not coffee', none: 'drink neither tea nor coffee', a1: 'drinks tea', b1: 'drinks coffee', ab1: 'drinks tea and coffee', aOnly1: 'drinks tea but not coffee', none1: 'drinks neither tea nor coffee', one1: 'drinks tea or coffee but not both' },
  { who: 'club members', asked: 'whether they play football or tennis', A: 'F', B: 'T', a: 'play football', b: 'play tennis', ab: 'play football and tennis', aNotB: 'play football but not tennis', none: 'play neither football nor tennis', a1: 'plays football', b1: 'plays tennis', ab1: 'plays football and tennis', aOnly1: 'plays football but not tennis', none1: 'plays neither football nor tennis', one1: 'plays football or tennis but not both' },
] as const;

const NUMBER_SETS: { name: (N: number) => string; has: (x: number) => boolean }[] = [
  { name: () => 'odd numbers', has: (x) => x % 2 === 1 },
  { name: () => 'factors of 24', has: (x) => 24 % x === 0 },
  { name: () => 'factors of 36', has: (x) => 36 % x === 0 },
  { name: () => 'prime numbers', has: (x) => x > 1 && Array.from({ length: x - 2 }, (_, i) => i + 2).every((d) => x % d !== 0) },
  { name: () => 'square numbers', has: (x) => Number.isInteger(Math.sqrt(x)) },
];

const sets = (v: V) => {
  const all = Array.from({ length: v.N }, (_, i) => i + 1);
  const inA = (x: number) => x % v.a === 0;
  const inB = NUMBER_SETS[v.setB].has;
  return { aOnly: all.filter((x) => inA(x) && !inB(x)), both: all.filter((x) => inA(x) && inB(x)), bOnly: all.filter((x) => !inA(x) && inB(x)), neither: all.filter((x) => !inA(x) && !inB(x)) };
};
const list = (xs: number[]) => xs.join(', ');
const total = (v: V) => v.aOnly + v.both + v.bOnly + v.neither;
/** H foundational stores the probabilities in hundredths. */
const p100 = (n: number) => dec(Q.of(n, 100));
const universe = (N: number) => Array.from({ length: N }, (_, i) => i + 1);

/** KS3: a filled-in diagram, the sets as lists, or the middle found from the totals. */
function ks3(rng: Rng, base: V): V {
  for (let t = 0; t < 60; t++) {
    if (base.level === 'core') {
      const v = { ...base, N: rng.pick([10, 12, 15, 16]), a: rng.pick([2, 3, 4, 5]), setB: rng.int(0, NUMBER_SETS.length - 1) };
      const s = sets(v);
      if (Object.values(s).every((r) => r.length >= 1) && s.both.length <= 4) return v;
      continue;
    }
    const both = rng.int(2, 12);
    const aOnly = rng.int(3, 20);
    const bOnly = rng.int(3, 20);
    const neither = rng.int(1, 10);
    if (new Set([aOnly, both, bOnly, neither]).size === 4) return { ...base, aOnly, both, bOnly, neither, ask: 'aOnly' };
  }
  reject('no KS3 Venn diagram');
}

/** H: probabilities in hundredths (foundational), or sets by rules with a conditional probability (core). */
function higher(rng: Rng, base: V): V {
  for (let t = 0; t < 60; t++) {
    if (base.level === 'core') {
      const v = { ...base, N: rng.pick([12, 15, 16, 18, 20]), a: rng.pick([2, 3, 4, 5]), setB: rng.int(0, NUMBER_SETS.length - 1) };
      const s = sets(v);
      if (Object.values(s).every((r) => r.length >= 1) && s.neither.length <= 9 && s.bOnly.length <= 9) return v;
      continue;
    }
    const both = rng.step(5, 25, 5);
    const aOnly = rng.step(10, 40, 5);
    const bOnly = rng.step(10, 35, 5);
    const neither = 100 - both - aOnly - bOnly;
    if (neither >= 5 && new Set([aOnly, both, bOnly, neither]).size === 4) return { ...base, aOnly, both, bOnly, neither, ask: rng.pick(['aOnly', 'neither', 'union'] as const) };
  }
  reject('no Higher Venn diagram');
}

export default defineTemplate<V>({
  id: 'prob-venn-diagram',
  title: 'Venn diagrams and probability',
  strand: 'Probability',
  subtopic: 'Venn diagrams',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    const base: V = { level, tier, ctx: rng.int(0, SURVEYS.length - 1), aOnly: 0, both: 0, bOnly: 0, neither: 0, ask: 'aOnly', k: 0, N: 0, a: 0, setB: 0 };
    if (tier === 'KS3') return ks3(rng, base);
    if (tier === 'H' && level !== 'stretch') return higher(rng, base);
    if (level === 'core') {
      const N = rng.pick([12, 15, 16, 18, 20]);
      const a = rng.pick([2, 3, 4, 5]);
      const setB = rng.int(0, NUMBER_SETS.length - 1);
      const v = { ...base, N, a, setB };
      const s = sets(v);
      ensure(Object.values(s).every((r) => r.length >= 1), 'every region has a number');
      ensure(s.neither.length <= 9 && s.bOnly.length <= 9, 'regions small enough to write in');
      return v;
    }
    const both = rng.int(3, 14);
    if (level === 'foundational') {
      const aOnly = rng.int(4, 25);
      const bOnly = rng.int(4, 25);
      const neither = rng.int(2, 12);
      ensure(new Set([aOnly, both, bOnly, neither]).size === 4, 'all regions different');
      return { ...base, aOnly, both, bOnly, neither, ask: rng.pick(['aOnly', 'neither', 'one'] as const) };
    }
    const k = rng.int(2, 4);
    const bOnly = rng.int(4, 30);
    const neither = rng.int(3, 15);
    return { ...base, both, aOnly: k * both, bOnly, neither, k };
  },

  validate(v) {
    if (v.level === 'core') return [];
    return [v.aOnly, v.both, v.bOnly, v.neither].every((x) => x > 0) ? [] : ['empty region'];
  },

  render(v) {
    if (v.tier === 'KS3' || (v.tier === 'H' && v.level !== 'stretch')) return renderOther(v);
    if (v.level === 'core') {
      const blank = diagram({ type: 'venn', sets: ['A', 'B'], regions: { a: '', both: '', b: '', neither: '' } });
      return {
        stem: [text(`ξ = {${Array.from({ length: v.N }, (_, i) => i + 1).join(', ')}}`), text(`A = {multiples of ${v.a}}`), text(`B = {${NUMBER_SETS[v.setB].name(v.N)}}`)],
        parts: [part('a', 4, text('Complete the Venn diagram for this information.'), blank), part('b', 2, text('A number is chosen at random from ξ.'), text('Find the probability that the number is in $A \\cup B$'))],
      };
    }
    const c = SURVEYS[v.ctx];
    const n = total(v);
    const blank = diagram({ type: 'venn', sets: [c.A, c.B], regions: { a: '', both: '', b: '', neither: '' } });
    if (v.level === 'foundational') {
      const asks = { aOnly: c.aOnly1, neither: c.none1, one: c.one1 };
      return {
        stem: [text(`${n} ${c.who} were asked ${c.asked}.`), text(`${v.aOnly + v.both} ${c.a}.`), text(`${v.bOnly + v.both} ${c.b}.`), text(`${v.both} ${c.ab}.`)],
        parts: [part('a', 3, text('Complete the Venn diagram for this information.'), blank), part('b', 2, text(`One of the ${c.who} is chosen at random.`), text(`Find the probability that this person ${asks[v.ask as keyof typeof asks]}.`))],
      };
    }
    return {
      stem: [
        text(`${n} ${c.who} were asked ${c.asked}.`),
        text(`The number who ${c.aNotB} is ${v.k} times the number who ${c.ab}.`),
        text(`${v.bOnly + v.both} ${c.b}.`),
        text(`${v.neither} ${c.none}.`),
        blank,
      ],
      parts: [
        v.tier === 'H'
          ? single(4, text(`One of the ${c.who} who ${c.b} is chosen at random.`), text(`Work out the probability that this person also ${c.a1}.`))
          : single(4, text(`One of the ${c.who} is chosen at random.`), text(`Work out the probability that this person ${c.one1}.`)),
      ],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || (v.tier === 'H' && v.level !== 'stretch')) return answerOther(v);
    if (v.level === 'core') {
      const s = sets(v);
      return [{ text: `A only: ${list(s.aOnly)}; A and B: ${list(s.both)}; B only: ${list(s.bOnly)}; outside: ${list(s.neither)}` }, { text: frac(Q.of(v.N - s.neither.length, v.N)) }];
    }
    const c = SURVEYS[v.ctx];
    const n = total(v);
    if (v.level === 'foundational') {
      const want = v.ask === 'aOnly' ? v.aOnly : v.ask === 'neither' ? v.neither : v.aOnly + v.bOnly;
      return [{ text: `${c.A} only ${v.aOnly}, both ${v.both}, ${c.B} only ${v.bOnly}, neither ${v.neither}` }, { text: frac(Q.of(want, n)) }];
    }
    return [{ text: v.tier === 'H' ? frac(Q.of(v.both, v.both + v.bOnly)) : frac(Q.of(v.aOnly + v.bOnly, n)) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || (v.tier === 'H' && v.level !== 'stretch')) return schemeOther(v);
    if (v.level === 'core') {
      const s = sets(v);
      const inU = v.N - s.neither.length;
      return [
        [
          step('B1', `Middle (in A and B): ${list(s.both)}`, 'Start with the numbers that are in BOTH sets.'),
          step('B1', `A only: ${list(s.aOnly)}`, `The rest of the multiples of ${v.a}.`),
          step('B1', `B only: ${list(s.bOnly)}`, `The rest of the ${NUMBER_SETS[v.setB].name(v.N)}.`),
          step('B1', `Outside both circles: ${list(s.neither)}`, `Every number from 1 to ${v.N} goes somewhere, exactly once.`),
        ],
        [step('M1', `${s.aOnly.length} + ${s.both.length} + ${s.bOnly.length} = ${inU} numbers in $A \\cup B$`, '$A \\cup B$ means in A or B or both: everything inside the circles.'), step('A1', frac(Q.of(inU, v.N)), `Out of the ${v.N} numbers in ξ.`)],
      ];
    }
    const c = SURVEYS[v.ctx];
    const n = total(v);
    if (v.level === 'foundational') {
      const want = v.ask === 'aOnly' ? v.aOnly : v.ask === 'neither' ? v.neither : v.aOnly + v.bOnly;
      return [
        [
          step('B1', `Both: ${v.both}`, 'Put the number in both groups in the middle first.'),
          step('B1', `${c.A} only: ${v.aOnly + v.both} ${MINUS} ${v.both} = ${v.aOnly},  ${c.B} only: ${v.bOnly + v.both} ${MINUS} ${v.both} = ${v.bOnly}`, 'Take the middle away from each total.'),
          step('B1', `Neither: ${n} ${MINUS} ${v.aOnly} ${MINUS} ${v.both} ${MINUS} ${v.bOnly} = ${v.neither}`, `All four numbers must add up to ${n}.`),
        ],
        [step('M1', `${v.ask === 'one' ? `${v.aOnly} + ${v.bOnly} = ${want}` : want} out of ${n}`, v.ask === 'one' ? 'Exactly one: the two outer parts of the circles, not the middle.' : 'Find the right region on your diagram.'), step('A1', frac(Q.of(want, n)), 'Probability = number in the region ÷ total.')],
      ];
    }
    const B = v.bOnly + v.both;
    return [
      [
        step('P1', `Let $x$ = number in both: ${c.A} only $= ${v.k}x$, ${c.B} only $= ${B} - x$`, 'Put x in the middle and write the other regions in terms of x.'),
        step('P1', `$${v.k}x + x + (${B} - x) + ${v.neither} = ${n}$, so $${v.k}x = ${n - B - v.neither}$`, `All four regions add up to ${n}.`),
        step('P1', `$x = ${v.both}$: ${c.A} only ${v.aOnly}, both ${v.both}, ${c.B} only ${v.bOnly}, neither ${v.neither}`, 'Fill in the Venn diagram with numbers.'),
        v.tier === 'H'
          ? step('A1', `${v.both} out of the ${B} who ${c.b}: ${frac(Q.of(v.both, B))}`, `“Given that” they ${c.b}: only look inside the ${c.B} circle.`)
          : step('A1', `(${v.aOnly} + ${v.bOnly}) out of ${n}: ${frac(Q.of(v.aOnly + v.bOnly, n))}`, 'Exactly one: the two outer parts of the circles.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'F' || v.level !== 'foundational') return [];
    const n = total(v);
    if (v.ask === 'aOnly') return [{ part: 1, value: (v.aOnly + v.both) / n, say: `"Only" means in that circle but not in the overlap: leave out the ${v.both} in both.` }];
    if (v.ask === 'one') return [{ part: 1, value: (v.aOnly + v.bOnly + v.both) / n, say: `"Exactly one" leaves out the overlap: the ${v.both} in both have more than one.` }];
    return [{ part: 1, value: (n - v.neither) / n, say: `"Neither" means outside both circles: count only the number outside, ${v.neither}.` }];
  },
  check(v, answers) {
    if (v.tier === 'KS3' || (v.tier === 'H' && v.level !== 'stretch')) return checkOther(v, answers);
    const p: string[] = [];
    if (v.level === 'core') {
      // Count A ∪ B directly from the definitions.
      let inU = 0;
      for (let x = 1; x <= v.N; x++) if (x % v.a === 0 || NUMBER_SETS[v.setB].has(x)) inU++;
      if (answers[1].text !== frac(Q.of(inU, v.N))) p.push('A ∪ B');
      const listed = answers[0].text.match(/\d+/g)!.map(Number).filter((x) => x <= v.N);
      if (listed.length !== v.N || new Set(listed).size !== v.N) p.push('every number exactly once');
      return p;
    }
    const n = total(v);
    if (v.level === 'stretch') {
      // Solve for x by search, from the facts in the question only.
      const B = v.bOnly + v.both;
      const xs = Array.from({ length: n }, (_, i) => i + 1).filter((x) => v.k * x + x + (B - x) + v.neither === n);
      if (xs.length !== 1 || xs[0] !== v.both) p.push('x');
      const want = v.tier === 'H' ? Q.of(xs[0], B) : Q.of(v.k * xs[0] + B - xs[0], n);
      if (answers[0].text !== frac(want)) p.push('probability');
      return p;
    }
    const want = v.ask === 'aOnly' ? v.aOnly : v.ask === 'neither' ? n - (v.aOnly + v.both) - v.bOnly : n - v.both - v.neither;
    if (answers[1].text !== frac(Q.of(want, n))) p.push('probability');
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.aOnly}|${v.both}|${v.bOnly}|${v.neither}|${v.ask}|${v.N}|${v.a}|${v.setB}`,
});


// ---------- KS3 and Higher versions (Foundation is above, unchanged) ----------

const blankVenn = (A: string, B: string) => diagram({ type: 'venn', sets: [A, B], regions: { a: '', both: '', b: '', neither: '' } });

function renderOther(v: V) {
  const c = SURVEYS[v.ctx];
  if (v.level === 'core') {
    const s = sets(v);
    const xi = text(`ξ = {${universe(v.N).join(', ')}}`);
    if (v.tier === 'KS3') {
      return {
        stem: [xi, text(`A = {${list([...s.aOnly, ...s.both].sort((x, y) => x - y))}}`), text(`B = {${list([...s.both, ...s.bOnly].sort((x, y) => x - y))}}`)],
        parts: [part('a', 3, text('Complete the Venn diagram for this information.'), blankVenn('A', 'B')), part('b', 2, text('A number is chosen at random from ξ.'), text('Find the probability that the number is in both A and B.'))],
      };
    }
    return {
      stem: [xi, text(`A = {multiples of ${v.a}}`), text(`B = {${NUMBER_SETS[v.setB].name(v.N)}}`)],
      parts: [part('a', 4, text('Complete the Venn diagram for this information.'), blankVenn('A', 'B')), part('b', 2, text('A number in B is chosen at random.'), text('Find the probability that this number is also in A.'))],
    };
  }
  if (v.tier === 'H') {
    const ask = { aOnly: `$P(${c.A} \\cap ${c.B}')$`, neither: `$P(${c.A}' \\cap ${c.B}')$`, union: `$P(${c.A} \\cup ${c.B})$`, one: '' }[v.ask];
    return {
      stem: [
        text(`Each of the ${c.who} in a group was asked ${c.asked}.`),
        text(`One of the ${c.who} is chosen at random.`),
        text(`${c.A} is the event that this person ${c.a1}. ${c.B} is the event that this person ${c.b1}.`),
        text(`$P(${c.A}) = ${p100(v.aOnly + v.both)}$, $P(${c.B}) = ${p100(v.bOnly + v.both)}$ and $P(${c.A} \\cap ${c.B}) = ${p100(v.both)}$`),
      ],
      parts: [part('a', 3, text('Complete the Venn diagram to show these probabilities.'), blankVenn(c.A, c.B)), part('b', 2, text(`Find ${ask}`))],
    };
  }
  const n = total(v);
  if (v.level === 'foundational') {
    const filled = diagram({ type: 'venn', sets: [c.A, c.B], regions: { a: `${v.aOnly}`, both: `${v.both}`, b: `${v.bOnly}`, neither: `${v.neither}` } });
    return {
      stem: [text(`Some ${c.who} were asked ${c.asked}.`), text(`The Venn diagram shows information about their answers. ${c.A} means they ${c.a}, ${c.B} means they ${c.b}.`), filled],
      parts: [part('a', 1, text(`How many of the ${c.who} ${c.a}?`)), part('b', 2, text(`One of the ${c.who} is chosen at random.`), text(`Find the probability that this person ${c.ab1}.`))],
    };
  }
  return {
    stem: [text(`${n} ${c.who} were asked ${c.asked}.`), text(`${v.aOnly + v.both} ${c.a}.`), text(`${v.bOnly + v.both} ${c.b}.`), text(`${v.neither} ${c.none}.`)],
    parts: [part('a', 3, text('Complete the Venn diagram for this information.'), blankVenn(c.A, c.B)), part('b', 2, text(`One of the ${c.who} is chosen at random.`), text(`Find the probability that this person ${c.aOnly1}.`))],
  };
}

const hWant = (v: V) => (v.ask === 'aOnly' ? v.aOnly : v.ask === 'neither' ? v.neither : v.aOnly + v.both + v.bOnly);

function answerOther(v: V) {
  const c = SURVEYS[v.ctx];
  if (v.level === 'core') {
    const s = sets(v);
    const regions = { text: `A only: ${list(s.aOnly)}; A and B: ${list(s.both)}; B only: ${list(s.bOnly)}; outside: ${list(s.neither)}` };
    return [regions, { text: v.tier === 'KS3' ? frac(Q.of(s.both.length, v.N)) : frac(Q.of(s.both.length, s.both.length + s.bOnly.length)) }];
  }
  if (v.tier === 'H') return [{ text: `${c.A} only ${p100(v.aOnly)}, both ${p100(v.both)}, ${c.B} only ${p100(v.bOnly)}, neither ${p100(v.neither)}` }, { text: p100(hWant(v)) }];
  if (v.level === 'foundational') return [{ text: `${v.aOnly + v.both}` }, { text: frac(Q.of(v.both, total(v))) }];
  return [{ text: `${c.A} only ${v.aOnly}, both ${v.both}, ${c.B} only ${v.bOnly}, neither ${v.neither}` }, { text: frac(Q.of(v.aOnly, total(v))) }];
}

function schemeOther(v: V) {
  const c = SURVEYS[v.ctx];
  if (v.level === 'core') {
    const s = sets(v);
    if (v.tier === 'KS3') {
      return [
        [
          step('B1', `In both lists (the middle): ${list(s.both)}`, 'Look for the numbers that appear in BOTH lists.'),
          step('B1', `A only: ${list(s.aOnly)};  B only: ${list(s.bOnly)}`, 'The rest of each list goes in its own circle, outside the middle.'),
          step('B1', `Outside both circles: ${list(s.neither)}`, `Every number from 1 to ${v.N} goes somewhere, exactly once.`),
        ],
        [step('M1', `${s.both.length} numbers are in both A and B, out of ${v.N}`, 'Count the numbers in the middle of the diagram.'), step('A1', frac(Q.of(s.both.length, v.N)), `Probability = how many in the middle ÷ how many in ξ.`)],
      ];
    }
    const nB = s.both.length + s.bOnly.length;
    return [
      [
        step('B1', `Middle (in A and B): ${list(s.both)}`, 'Start with the numbers that are in BOTH sets.'),
        step('B1', `A only: ${list(s.aOnly)}`, `The rest of the multiples of ${v.a}.`),
        step('B1', `B only: ${list(s.bOnly)}`, `The rest of the ${NUMBER_SETS[v.setB].name(v.N)}.`),
        step('B1', `Outside both circles: ${list(s.neither)}`, `Every number from 1 to ${v.N} goes somewhere, exactly once.`),
      ],
      [step('M1', `${s.both.length} + ${s.bOnly.length} = ${nB} numbers in B, and ${s.both.length} of them ${s.both.length === 1 ? 'is' : 'are'} also in A`, 'The number is chosen from B, so only count inside the B circle.'), step('A1', frac(Q.of(s.both.length, nB)), `Out of the ${nB} numbers in B, not out of ${v.N}.`)],
    ];
  }
  if (v.tier === 'H') {
    const A = v.aOnly + v.both;
    const B = v.bOnly + v.both;
    const want = hWant(v);
    const how = v.ask === 'aOnly' ? `$P(${c.A}) - P(${c.A} \\cap ${c.B})$ = ${p100(A)} ${MINUS} ${p100(v.both)}` : v.ask === 'neither' ? `1 ${MINUS} (${p100(v.aOnly)} + ${p100(v.both)} + ${p100(v.bOnly)})` : `${p100(v.aOnly)} + ${p100(v.both)} + ${p100(v.bOnly)} = ${p100(want)}`;
    return [
      [
        step('B1', `Both: ${p100(v.both)}`, `$P(${c.A} \\cap ${c.B})$ goes in the middle.`),
        step('B1', `${c.A} only: ${p100(A)} ${MINUS} ${p100(v.both)} = ${p100(v.aOnly)},  ${c.B} only: ${p100(B)} ${MINUS} ${p100(v.both)} = ${p100(v.bOnly)}`, 'Take the middle away from each probability.'),
        step('B1', `Neither: 1 ${MINUS} ${p100(v.aOnly)} ${MINUS} ${p100(v.both)} ${MINUS} ${p100(v.bOnly)} = ${p100(v.neither)}`, 'All four probabilities add up to 1.'),
      ],
      [
        step('M1', how, v.ask === 'aOnly' ? `${c.B}′ means NOT in ${c.B}.` : v.ask === 'neither' ? `Not in ${c.A} AND not in ${c.B}.` : '∪ means in either circle, or both.'),
        step('A1', p100(want), 'Check it against your completed diagram.'),
      ],
    ];
  }
  const n = total(v);
  if (v.level === 'foundational') {
    return [
      [step('B1', `${v.aOnly} + ${v.both} = ${v.aOnly + v.both}`, `Everyone inside the ${c.A} circle, including the middle.`)],
      [step('M1', `${v.aOnly} + ${v.both} + ${v.bOnly} + ${v.neither} = ${n} altogether, ${v.both} in the middle`, 'Add ALL four numbers, including the one outside the circles, to get the total.'), step('A1', frac(Q.of(v.both, n)), 'Probability = number in the middle ÷ total.')],
    ];
  }
  const inSome = n - v.neither;
  return [
    [
      step('P1', `${n} ${MINUS} ${v.neither} = ${inSome} are in at least one circle`, 'Take away the people outside both circles.'),
      step('P1', `${v.aOnly + v.both} + ${v.bOnly + v.both} = ${v.aOnly + 2 * v.both + v.bOnly}, and ${v.aOnly + 2 * v.both + v.bOnly} ${MINUS} ${inSome} = ${v.both} in both`, 'Adding the two totals counts the people in the middle twice: the extra is the middle.'),
      step('A1', `${c.A} only ${v.aOnly}, both ${v.both}, ${c.B} only ${v.bOnly}, neither ${v.neither}`, 'Check: the four numbers add up to the total.'),
    ],
    [step('M1', `${v.aOnly} out of ${n}`, `Only the ${c.A} circle, not the middle.`), step('A1', frac(Q.of(v.aOnly, n)), 'Probability = number in the region ÷ total.')],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  if (v.level === 'core') {
    // Count straight from the definitions of the sets.
    let inBoth = 0;
    let inB = 0;
    for (let x = 1; x <= v.N; x++) {
      const b = NUMBER_SETS[v.setB].has(x);
      if (b) inB++;
      if (b && x % v.a === 0) inBoth++;
    }
    if (answers[1].text !== frac(v.tier === 'KS3' ? Q.of(inBoth, v.N) : Q.of(inBoth, inB))) p.push('probability');
    const listed = answers[0].text.match(/\d+/g)!.map(Number);
    if (listed.length !== v.N || new Set(listed).size !== v.N) p.push('every number exactly once');
    return p;
  }
  if (v.tier === 'H') {
    // P(A ∪ B) = P(A) + P(B) − P(A ∩ B); the regions must add to 1.
    const [A, B, AB] = [v.aOnly + v.both, v.bOnly + v.both, v.both];
    const union = A + B - AB;
    const want = v.ask === 'aOnly' ? A - AB : v.ask === 'neither' ? 100 - union : union;
    if (total(v) !== 100) p.push('probabilities add to 1');
    if (!Q.of(answers[1].text).eq(Q.of(want, 100))) p.push('probability');
    return p;
  }
  const n = total(v);
  if (v.level === 'foundational') {
    if (Number(answers[0].text) !== n - v.bOnly - v.neither) p.push('count');
    if (answers[1].text !== frac(Q.of(v.both, n))) p.push('probability');
    return p;
  }
  // Search for the middle from the facts given: A total, B total, neither, everyone.
  const [A, B] = [v.aOnly + v.both, v.bOnly + v.both];
  const xs = universe(n).filter((x) => A - x + x + (B - x) + v.neither === n && x <= Math.min(A, B));
  if (xs.length !== 1 || xs[0] !== v.both) p.push('middle');
  if (answers[1].text !== frac(Q.of(A - xs[0], n))) p.push('probability');
  return p;
}
