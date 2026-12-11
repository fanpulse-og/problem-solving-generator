import { defineTemplate, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, MINUS } from '../../engine/blocks';
import { ensure, frac, fracRaw } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Venn diagrams with three sets. Written for this site.
 *
 * - F: read a completed diagram (a pair total, then exactly one); complete the
 *   diagram from a description, then exactly two; complete it, then decide a
 *   claim about "at least two".
 * - H: complete it, then a conditional probability; set notation with three
 *   sets; the number in all three is unknown (work it out from the totals).
 */
type Region = 'a' | 'b' | 'c' | 'ab' | 'ac' | 'bc' | 'abc' | 'none';
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  r: Record<Region, number>;
  ask: number; // which set / pair a part asks about (0, 1 or 2)
}

const CTX = [
  { who: 'students', few: 'students', what: 'which languages they study', sets: ['French', 'German', 'Spanish'], L: ['F', 'G', 'S'], v: 'study', v1: 'studies', all: 'study all three languages', all1: 'studies all three languages', none: 'study none of these languages', one: 'student', three: 'the three languages' },
  { who: 'people', few: 'people', what: 'which pets they have', sets: ['a dog', 'a cat', 'a rabbit'], L: ['D', 'C', 'R'], v: 'have', v1: 'has', all: 'have all three pets', all1: 'has all three pets', none: 'have none of these pets', one: 'person', three: 'the three pets' },
  { who: 'members of a sports club', few: 'members', what: 'which sports they play', sets: ['tennis', 'badminton', 'squash'], L: ['T', 'B', 'S'], v: 'play', v1: 'plays', all: 'play all three sports', all1: 'plays all three sports', none: 'play none of these sports', one: 'member', three: 'the three sports' },
];

const REGIONS: Region[] = ['a', 'b', 'c', 'ab', 'ac', 'bc', 'abc', 'none'];
const total = (r: V['r']) => REGIONS.reduce((s, k) => s + r[k], 0);
/** Regions inside set i (0 = A, 1 = B, 2 = C). */
const inSet = (i: number): Region[] => REGIONS.filter((k) => k !== 'none' && k.includes('abc'[i]));
const sum = (r: V['r'], ks: Region[]) => ks.reduce((s, k) => s + r[k], 0);
const pairs: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 2],
];
const pairRegion = (p: [number, number]) => ('abc'[p[0]] + 'abc'[p[1]]) as Region;
const both = (r: V['r'], p: [number, number]) => r[pairRegion(p)] + r.abc;
const and = (xs: string[]) => (xs.length === 2 ? `${xs[0]} and ${xs[1]}` : xs.join(', '));

const H = (v: V) => v.tier === 'H';
/** Kinds: read a diagram, complete from a description, or the unknown centre. */
const reads = (v: V) => (!H(v) && v.level === 'foundational') || (H(v) && v.level === 'core');
const unknownCentre = (v: V) => H(v) && v.level === 'stretch';

function description(v: V): string[] {
  const c = CTX[v.ctx];
  const r = v.r;
  const out = [`${total(r)} ${c.who} were asked ${c.what}.`];
  if (!unknownCentre(v)) out.push(`${r.abc} ${c.all}.`);
  for (const p of pairs) out.push(`${both(r, p)} ${c.v} ${and([c.sets[p[0]], c.sets[p[1]]])}.`);
  for (let i = 0; i < 3; i++) out.push(`${sum(r, inSet(i))} ${c.v} ${c.sets[i]}.`);
  if (unknownCentre(v)) out.push(`${r.none} ${c.none}.`);
  return out;
}

function figure(v: V, filled: boolean) {
  const c = CTX[v.ctx];
  const s = (k: Region) => (filled ? String(v.r[k]) : '');
  return diagram({ type: 'venn3', sets: c.L as [string, string, string], regions: { a: s('a'), b: s('b'), c: s('c'), ab: s('ab'), ac: s('ac'), bc: s('bc'), abc: s('abc'), none: s('none') } });
}

function filledAnswer(v: V): string {
  const [A, B, C] = CTX[v.ctx].L;
  const r = v.r;
  return `${A} only ${r.a}, ${B} only ${r.b}, ${C} only ${r.c}; ${A} and ${B} only ${r.ab}, ${A} and ${C} only ${r.ac}, ${B} and ${C} only ${r.bc}; all three ${r.abc}; none ${r.none}`;
}

/** Mark steps for completing the diagram from the description (4 marks). */
function completeSteps(v: V) {
  const c = CTX[v.ctx];
  const [A, B, C] = c.L;
  const r = v.r;
  const pairWork = pairs.map((p) => `${both(r, p)} ${MINUS} ${r.abc} = ${r[pairRegion(p)]}`).join(', ');
  const singleWork = [0, 1, 2].map((i) => `${sum(r, inSet(i))} ${MINUS} ${inSet(i).filter((k) => k.length > 1).map((k) => r[k]).join(` ${MINUS} `)} = ${r['abc'[i] as Region]}`).join(', ');
  return [
    step('B1', `${r.abc} in the middle`, 'Always start in the middle: the number in all three sets.'),
    step('B1', `${A}${B}: ${pairWork.split(', ')[0]}; ${A}${C}: ${pairWork.split(', ')[1]}; ${B}${C}: ${pairWork.split(', ')[2]}`, 'Each pair total includes the middle, so take it away.'),
    step('B1', `${A}: ${singleWork.split(', ')[0]}; ${B}: ${singleWork.split(', ')[1]}; ${C}: ${singleWork.split(', ')[2]}`, 'Each set total includes three inner regions: take them all away.'),
    step('B1', `${total(r)} ${MINUS} ${total(r) - r.none} = ${r.none}`, 'Everyone else goes outside the circles.'),
  ];
}

export default defineTemplate<V>({
  id: 'prob-venn-three-sets',
  title: 'Venn diagrams with three sets',
  strand: 'Probability',
  subtopic: 'Venn diagrams',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const r: V['r'] = { a: rng.int(2, 12), b: rng.int(2, 12), c: rng.int(2, 12), ab: rng.int(1, 8), ac: rng.int(1, 8), bc: rng.int(1, 8), abc: rng.int(2, 6), none: rng.int(1, 9) };
    const v: V = { level, tier, name, ctx: rng.int(0, CTX.length - 1), r, ask: rng.int(0, 2) };
    const N = total(r);
    ensure(N >= 25 && N <= 70, 'a sensible number of people');
    ensure(new Set(REGIONS.map((k) => r[k])).size >= 6, 'mostly different numbers');
    if (!H(v) && level === 'stretch') {
      // Bigger overlaps, so that the claim is true about half the time.
      r.ab += 2;
      r.ac += 2;
      r.bc += 2;
      const atLeast2 = r.ab + r.ac + r.bc + r.abc;
      const N2 = total(r);
      ensure(Math.abs(2 * atLeast2 - N2) >= 2 && N2 <= 70, 'a clear decision');
      ensure(2 * atLeast2 > N2 === rng.chance(0.5), 'either answer');
    }
    return v;
  },

  validate(v) {
    return REGIONS.every((k) => v.r[k] >= 0) ? [] : ['regions'];
  },

  render(v) {
    const c = CTX[v.ctx];
    const r = v.r;
    const N = total(r);
    const pick = `One of the ${c.who} is chosen at random.`;
    if (reads(v)) {
      const intro = [text(`${N} ${c.who} were asked ${c.what}.`), text(`The Venn diagram shows information about their answers. ${c.L.map((l, i) => `${l} means they ${c.v} ${c.sets[i]}`).join(', ')}.`), figure(v, true)];
      const p = pairs[v.ask];
      if (!H(v))
        return {
          stem: intro,
          parts: [part('a', 1, text(`How many of the ${c.who} ${c.v} ${c.sets[p[0]]} and ${c.sets[p[1]]}?`)), part('b', 2, text(pick), text(`Find the probability that this ${c.one} ${c.v1} exactly one of ${c.three}.`))],
        };
      const [A, B, C] = c.L;
      const sets = [A, B, C];
      const i = v.ask;
      const j = (v.ask + 1) % 3;
      const k = (v.ask + 2) % 3;
      return {
        stem: intro,
        parts: [
          part('a', 1, text(`Find $n(${sets[i]} \\cap ${sets[j]})$`)),
          part('b', 2, text(pick), text(`Find $P(${sets[j]}' \\cap ${sets[k]}')$`)),
          part('c', 2, text(`Find $P(${sets[k]} \\mid ${sets[i]})$`)),
        ],
      };
    }
    if (unknownCentre(v)) {
      return {
        stem: description(v).map(text),
        parts: [single(5, text(`One of the ${c.few} who ${c.v} ${c.sets[v.ask]} is chosen at random.`), text(`Work out the probability that this ${c.one} ${c.all1}.`))],
      };
    }
    const stem = description(v).map(text);
    const fill = text('Complete the Venn diagram for this information.');
    if (!H(v) && v.level === 'core') return { stem, parts: [part('a', 4, fill, figure(v, false)), part('b', 2, text(pick), text(`Find the probability that this ${c.one} ${c.v1} exactly two of ${c.three}.`))] };
    if (!H(v)) {
      const n = v.name;
      return { stem: [...stem, figure(v, false)], parts: [single(5, text(`${n} says, “More than half of the ${c.who} ${c.v} at least two of the three.”`), text(`Is ${n} right?`), text('You must show how you get your answer.'))] };
    }
    const p = pairs[v.ask];
    return {
      stem,
      parts: [part('a', 4, fill, figure(v, false)), part('b', 2, text(`One of the ${c.few} who ${c.v} ${c.sets[p[0]]} is chosen at random.`), text(`Find the probability that they also ${c.v} ${c.sets[p[1]]}.`))],
    };
  },

  answer(v) {
    const r = v.r;
    const N = total(r);
    if (reads(v)) {
      if (!H(v)) return [{ text: String(both(r, pairs[v.ask])) }, { text: frac(Q.of(r.a + r.b + r.c, N)) }];
      const i = v.ask;
      const j = (v.ask + 1) % 3;
      const k = (v.ask + 2) % 3;
      const inI = inSet(i);
      const both2 = inI.filter((x) => x.includes('abc'[j]));
      const outside = REGIONS.filter((x) => x === 'none' || (!x.includes('abc'[j]) && !x.includes('abc'[k])));
      const kGivenI = inI.filter((x) => x.includes('abc'[k]));
      return [{ text: String(sum(r, both2)) }, { text: frac(Q.of(sum(r, outside), N)) }, { text: frac(Q.of(sum(r, kGivenI), sum(r, inI))) }];
    }
    if (unknownCentre(v)) return [{ text: frac(Q.of(r.abc, sum(r, inSet(v.ask)))) }];
    if (!H(v) && v.level === 'core') return [{ text: filledAnswer(v) }, { text: frac(Q.of(r.ab + r.ac + r.bc, N)) }];
    if (!H(v)) {
      const k2 = r.ab + r.ac + r.bc + r.abc;
      return [{ text: `${2 * k2 > N ? 'Yes' : 'No'}: ${k2} out of ${N} ${CTX[v.ctx].v} at least two, which is ${2 * k2 > N ? 'more' : 'less'} than half` }];
    }
    const p = pairs[v.ask];
    return [{ text: filledAnswer(v) }, { text: frac(Q.of(both(r, p), sum(r, inSet(p[0])))) }];
  },

  markScheme(v) {
    const c = CTX[v.ctx];
    const r = v.r;
    const N = total(r);
    const [A, B, C] = c.L;
    if (reads(v)) {
      if (!H(v)) {
        const p = pairs[v.ask];
        return [
          [step('B1', `${r[pairRegion(p)]} + ${r.abc} = ${both(r, p)}`, `“${c.sets[p[0]]} and ${c.sets[p[1]]}” includes the ${r.abc} in the middle, who ${c.v} all three.`)],
          [step('M1', `${r.a} + ${r.b} + ${r.c} = ${r.a + r.b + r.c}`, 'Exactly one: add the three regions that are in one circle only.'), step('A1', fracRaw(r.a + r.b + r.c, N), `Out of everyone: ${N}.`)],
        ];
      }
      const sets = [A, B, C];
      const i = v.ask;
      const j = (v.ask + 1) % 3;
      const k = (v.ask + 2) % 3;
      const inI = inSet(i);
      const both2 = inI.filter((x) => x.includes('abc'[j]));
      const outside = REGIONS.filter((x) => x === 'none' || (!x.includes('abc'[j]) && !x.includes('abc'[k])));
      const kGivenI = inI.filter((x) => x.includes('abc'[k]));
      return [
        [step('B1', `${both2.map((x) => r[x]).join(' + ')} = ${sum(r, both2)}`, `In both ${sets[i]} and ${sets[j]}: two regions, including the middle.`)],
        [step('M1', `${outside.map((x) => r[x]).join(' + ')} = ${sum(r, outside)}`, `Not in ${sets[j]} and not in ${sets[k]}: the ${sets[i]}-only region and the outside.`), step('A1', fracRaw(sum(r, outside), N), `Out of ${N}.`)],
        [step('M1', `${kGivenI.map((x) => r[x]).join(' + ')} = ${sum(r, kGivenI)} out of ${sum(r, inI)}`, `“Given ${sets[i]}”: only the ${sum(r, inI)} in ${sets[i]} count.`), step('A1', fracRaw(sum(r, kGivenI), sum(r, inI)), 'Simplify if you can.')],
      ];
    }
    if (unknownCentre(v)) {
      const t = [0, 1, 2].map((i) => sum(r, inSet(i)));
      const pt = pairs.map((p) => both(r, p));
      const s3 = t[0] + t[1] + t[2] - pt[0] - pt[1] - pt[2];
      return [
        [
          step('P1', `${A} only $= ${t[0]} - ${pt[0]} - ${pt[1]} + x$ (and the same for ${B} and ${C}); ${A}${B} only $= ${pt[0]} - x$ …`, 'Let x be the number in all three. Write every region in terms of x, starting from the middle.'),
          step('P1', `$${s3} + x + ${r.none} = ${N}$`, 'All eight regions add up to the total. The x terms mostly cancel.'),
          step('A1', `$x = ${r.abc}$`, `Check: ${REGIONS.map((x) => r[x]).join(' + ')} = ${N}`),
          step('M1', `${r.abc} out of ${t[v.ask]}`, `Only the ${t[v.ask]} who ${c.v} ${c.sets[v.ask]} count.`),
          step('A1', fracRaw(r.abc, t[v.ask]), 'Simplify if you can.'),
        ],
      ];
    }
    if (!H(v) && v.level === 'core')
      return [completeSteps(v), [step('M1', `${r.ab} + ${r.ac} + ${r.bc} = ${r.ab + r.ac + r.bc}`, 'Exactly two: the three regions where just two circles overlap (not the middle).'), step('A1', fracRaw(r.ab + r.ac + r.bc, N), `Out of ${N}.`)]];
    if (!H(v)) {
      const k2 = r.ab + r.ac + r.bc + r.abc;
      const steps = completeSteps(v);
      return [
        [
          step('P1', `${steps[0].working}; ${steps[1].working}`, 'Fill in the middle, then the pair regions.'),
          step('P1', steps[2].working, 'Then the one-set regions.'),
          step('P1', `${r.ab} + ${r.ac} + ${r.bc} + ${r.abc} = ${k2}`, 'At least two: the three pair regions and the middle.'),
          step('A1', `${k2} out of ${N}`, `Half of ${N} is ${N / 2}.`),
          step('C1', `${2 * k2 > N ? 'Yes' : 'No'}, ${k2} ${2 * k2 > N ? '>' : '<'} ${N / 2}`, 'Compare with half and say what it means.'),
        ],
      ];
    }
    const p = pairs[v.ask];
    return [completeSteps(v), [step('M1', `${both(r, p)} out of ${sum(r, inSet(p[0]))}`, `Only the people in ${c.L[p[0]]} count. Of them, the ones also in ${c.L[p[1]]} are in two regions.`), step('A1', fracRaw(both(r, p), sum(r, inSet(p[0]))), 'Simplify if you can.')]];
  },

  check(v, answers) {
    // Rebuild a list of people from the region counts, then count by membership.
    const people: [boolean, boolean, boolean][] = [];
    for (const k of REGIONS) for (let i = 0; i < v.r[k]; i++) people.push(k === 'none' ? [false, false, false] : [k.includes('a'), k.includes('b'), k.includes('c')]);
    const count = (f: (p: [boolean, boolean, boolean]) => boolean) => people.filter(f).length;
    const N = people.length;
    const P = (a: number, b: number) => frac(Q.of(a, b));
    const nIn = (p: [boolean, boolean, boolean]) => p.filter(Boolean).length;
    let want: string[] = [];
    if (reads(v) && !H(v)) {
      const [x, y] = pairs[v.ask];
      want = [String(count((p) => p[x] && p[y])), P(count((p) => nIn(p) === 1), N)];
    } else if (reads(v)) {
      const i = v.ask;
      const j = (i + 1) % 3;
      const k = (i + 2) % 3;
      want = [String(count((p) => p[i] && p[j])), P(count((p) => !p[j] && !p[k]), N), P(count((p) => p[i] && p[k]), count((p) => p[i]))];
    } else if (unknownCentre(v)) {
      // Inclusion–exclusion gives the middle from the totals.
      const t = [0, 1, 2].map((i) => count((p) => p[i]));
      const pr = pairs.map(([x, y]) => count((p) => p[x] && p[y]));
      const none = count((p) => nIn(p) === 0);
      const x = N - none - (t[0] + t[1] + t[2]) + pr[0] + pr[1] + pr[2];
      want = [P(x, t[v.ask])];
    } else if (!H(v) && v.level === 'core') want = [filledAnswer(v), P(count((p) => nIn(p) === 2), N)];
    else if (!H(v)) {
      const k2 = count((p) => nIn(p) >= 2);
      return answers[0].text.startsWith(2 * k2 > N ? 'Yes' : 'No') ? [] : ['decision'];
    } else {
      const [x, y] = pairs[v.ask];
      want = [filledAnswer(v), P(count((p) => p[x] && p[y]), count((p) => p[x]))];
    }
    return JSON.stringify(want) === JSON.stringify(answers.map((a) => a.text)) ? [] : [`expected ${want.join(' | ')}`];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.ask}|${REGIONS.map((k) => v.r[k]).join(',')}`,
});
