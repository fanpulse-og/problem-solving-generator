import { defineTemplate, type Tier } from '../../engine/types';
import { part, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Three independent events in a row (a three-stage tree). Written for this site.
 *
 * - F: the same chance each time: all three and none; at least one; then three
 *   different chances (traffic lights): exactly one.
 * - H: exactly two with the same chance; at least two with different chances;
 *   P(all three) given, so the chance each time is a cube root, then exactly two.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  p: Q[]; // probability of success on each of the three trials
}

const SAME = [
  { lead: (n: string) => `${n} takes three penalty kicks.`, chance: (n: string, p: string) => `The probability that ${n} scores with a penalty kick is ${p}`, yes: 'scores', no: 'misses', indep: 'Each penalty kick is independent of the others.', all: (n: string) => `${n} scores all three penalty kicks`, none: (n: string) => `${n} misses all three penalty kicks`, least: (n: string) => `${n} scores at least one of the penalty kicks`, two: (n: string) => `${n} scores with exactly two of the penalty kicks`, allGiven: (n: string, p: string) => `The probability that ${n} scores all three penalty kicks is ${p}` },
  { lead: (n: string) => `${n} plants three seeds.`, chance: (_n: string, p: string) => `The probability that a seed grows is ${p}`, yes: 'grows', no: 'does not grow', indep: 'Whether one seed grows does not depend on the others.', all: () => 'all three seeds grow', none: () => 'none of the seeds grow', least: () => 'at least one of the seeds grows', two: () => 'exactly two of the seeds grow', allGiven: (_n: string, p: string) => `The probability that all three seeds grow is ${p}` },
  { lead: (n: string) => `${n} throws a biased coin three times.`, chance: (_n: string, p: string) => `The probability that the coin lands on heads is ${p}`, yes: 'heads', no: 'tails', indep: 'Each throw is independent of the others.', all: () => 'the coin lands on heads all three times', none: () => 'the coin does not land on heads at all', least: () => 'the coin lands on heads at least once', two: () => 'the coin lands on heads exactly twice', allGiven: (_n: string, p: string) => `The probability that the coin lands on heads all three times is ${p}` },
];

const DIFF = [
  {
    lead: (n: string) => `${n} drives through three sets of traffic lights on the way to work.`,
    chances: (p: string[]) => [`The probability that ${'{n}'} has to stop at the first set is ${p[0]}`, `The probability of stopping at the second set is ${p[1]}`, `The probability of stopping at the third set is ${p[2]}`],
    indep: 'Stopping at one set of lights does not depend on the others.',
    one: (n: string) => `${n} has to stop at exactly one set of traffic lights`,
    two: (n: string) => `${n} has to stop at two or more sets of traffic lights`,
    yes: 'stop',
    no: 'not stop',
  },
  {
    lead: (n: string) => `${n} answers three questions in a quiz.`,
    chances: (p: string[]) => [`The probability that ${'{n}'} gets the first question right is ${p[0]}`, `The probability of getting the second question right is ${p[1]}`, `The probability of getting the third question right is ${p[2]}`],
    indep: 'Getting one question right does not depend on the others.',
    one: (n: string) => `${n} gets exactly one of the three questions right`,
    two: (n: string) => `${n} gets at least two of the three questions right`,
    yes: 'right',
    no: 'wrong',
  },
];

const ONE = Q.of(1);
const same = (v: V) => (v.tier !== 'H' ? v.level !== 'stretch' : v.level !== 'core');
/** P(exactly k successes). */
function exactly(p: Q[], k: number): Q {
  let total = Q.of(0);
  for (let m = 0; m < 8; m++) {
    const bits = [0, 1, 2].map((i) => (m >> i) & 1);
    if (bits.reduce((s, x) => s + x, 0) !== k) continue;
    total = total.add(bits.reduce((s, x, i) => s.mul(x ? p[i] : ONE.sub(p[i])), ONE));
  }
  return total;
}
const prod = (xs: Q[]) => xs.map((x) => dec(x)).join(` ${TIMES} `);

export default defineTemplate<V>({
  id: 'prob-three-events',
  title: 'Three independent events',
  strand: 'Probability',
  subtopic: 'Tree diagrams',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const v: V = { level, tier, name, ctx: 0, p: [] };
    if (same(v)) {
      const p = Q.of(rng.pick([1, 2, 3, 4, 6, 7, 8, 9]), 10);
      ensure(!(tier === 'H' && level === 'stretch' && p.eq(Q.of(1, 10))), 'a cube root that is not too small');
      return { ...v, ctx: rng.int(0, SAME.length - 1), p: [p, p, p] };
    }
    const p = rng.sample([1, 2, 3, 4, 5, 6, 7, 8, 9], 3).map((k) => Q.of(k, 10));
    return { ...v, ctx: rng.int(0, DIFF.length - 1), p };
  },

  validate(v) {
    return v.p.length === 3 ? [] : ['three probabilities'];
  },

  render(v) {
    const n = v.name;
    if (same(v)) {
      const c = SAME[v.ctx];
      const p = dec(v.p[0]);
      const indep = text(c.indep);
      if (v.tier === 'H' && v.level === 'stretch') return { stem: [text(c.lead(n)), text(c.allGiven(n, dec(v.p[0].pow(3)))), indep], parts: [single(4, text(`Work out the probability that ${c.two(n)}.`))] };
      const stem = [text(c.lead(n)), text(c.chance(n, p)), indep];
      if (v.tier !== 'H' && v.level === 'foundational') return { stem, parts: [part('a', 2, text(`Work out the probability that ${c.all(n)}.`)), part('b', 2, text(`Work out the probability that ${c.none(n)}.`))] };
      if (v.tier !== 'H') return { stem, parts: [single(3, text(`Work out the probability that ${c.least(n)}.`))] };
      return { stem, parts: [single(3, text(`Work out the probability that ${c.two(n)}.`))] };
    }
    const c = DIFF[v.ctx];
    const stem = [text(c.lead(n)), ...c.chances(v.p.map((x) => dec(x))).map((s) => text(s.replace('{n}', n))), text(c.indep)];
    return { stem, parts: [single(4, text(`Work out the probability that ${v.tier === 'H' ? c.two(n) : c.one(n)}.`))] };
  },

  answer(v) {
    const p = v.p[0];
    if (same(v)) {
      if (v.tier !== 'H' && v.level === 'foundational') return [{ text: dec(p.pow(3)) }, { text: dec(ONE.sub(p).pow(3)) }];
      if (v.tier !== 'H') return [{ text: dec(ONE.sub(ONE.sub(p).pow(3))) }];
      return [{ text: dec(exactly(v.p, 2)) }];
    }
    return [{ text: dec(v.tier === 'H' ? exactly(v.p, 2).add(exactly(v.p, 3)) : exactly(v.p, 1)) }];
  },

  markScheme(v) {
    const p = v.p[0];
    const np = ONE.sub(p);
    if (same(v)) {
      if (v.tier !== 'H' && v.level === 'foundational')
        return [
          [step('M1', `${prod([p, p, p])}`, 'Independent events: multiply the probabilities.'), step('A1', dec(p.pow(3)), 'Check it is smaller than the probability for one time.')],
          [step('M1', `1 ${MINUS} ${dec(p)} = ${dec(np)}; ${prod([np, np, np])}`, 'First find the probability of NOT happening, then multiply three times.'), step('A1', dec(np.pow(3)), 'Check it is between 0 and 1.')],
        ];
      if (v.tier !== 'H')
        return [[step('M1', `${prod([np, np, np])} = ${dec(np.pow(3))}`, '“At least one” is everything except “none”: find P(none) first.'), step('M1', `1 ${MINUS} ${dec(np.pow(3))}`, 'Take it away from 1.'), step('A1', dec(ONE.sub(np.pow(3))), 'Adding all seven other paths gives the same answer, but takes longer.')]];
      const two = p.mul(p).mul(np);
      const first =
        v.level === 'stretch'
          ? [step('M1', `$\\sqrt[3]{${dec(p.pow(3))}} = ${dec(p)}$`, `All three is p × p × p = ${dec(p.pow(3))}, so p is the cube root.`)]
          : [];
      return [
        [
          ...first,
          step('M1', `${prod([p, p, np])} = ${dec(two)}`, 'One way to get exactly two: yes, yes, no.'),
          step('M1', `3 ${TIMES} ${dec(two)}`, 'The “no” can be first, second or third: three paths with the same probability.'),
          step('A1', dec(two.mul(3)), 'Multiply by 3, or add the three paths.'),
        ],
      ];
    }
    const q = v.p.map((x) => ONE.sub(x));
    if (v.tier !== 'H') {
      const paths = [prod([v.p[0], q[1], q[2]]), prod([q[0], v.p[1], q[2]]), prod([q[0], q[1], v.p[2]])];
      const vals = [v.p[0].mul(q[1]).mul(q[2]), q[0].mul(v.p[1]).mul(q[2]), q[0].mul(q[1]).mul(v.p[2])];
      return [
        [
          step('M1', `${paths[0]} = ${dec(vals[0])}`, 'One path: stop at the first set only. Remember the “not” probabilities.'),
          step('M1', `${paths[1]} = ${dec(vals[1])} and ${paths[2]} = ${dec(vals[2])}`, 'The other two paths: second only, third only.'),
          step('M1', vals.map((x) => dec(x)).join(' + '), 'Add the three paths.'),
          step('A1', dec(exactly(v.p, 1)), 'Check it is between 0 and 1.'),
        ],
      ];
    }
    const vals = [q[0].mul(v.p[1]).mul(v.p[2]), v.p[0].mul(q[1]).mul(v.p[2]), v.p[0].mul(v.p[1]).mul(q[2])];
    const all = v.p[0].mul(v.p[1]).mul(v.p[2]);
    return [
      [
        step('M1', `${prod([q[0], v.p[1], v.p[2]])} = ${dec(vals[0])}`, 'At least two = exactly two or all three. One path for exactly two.'),
        step('M1', `${dec(vals[0])} + ${dec(vals[1])} + ${dec(vals[2])} = ${dec(exactly(v.p, 2))}`, 'All three paths with exactly two.'),
        step('M1', `${prod(v.p)} = ${dec(all)}`, 'All three.'),
        step('A1', dec(exactly(v.p, 2).add(all)), `${dec(exactly(v.p, 2))} + ${dec(all)}`),
      ],
    ];
  },

  mistakes(v) {
    const ps = v.p.map((x) => x.toNumber());
    const p = ps[0];
    const multiply = 'For one event AND another, multiply the probabilities; adding them gives the wrong answer (it can even be more than 1).';
    const ways = 'There is more than one order this can happen in. List the orders (e.g. ✓✓✗, ✓✗✓, ✗✓✓), work out each, then add them.';
    if (same(v)) {
      if (v.tier !== 'H' && v.level === 'foundational') {
        return [
          { value: 3 * p, say: multiply },
          { part: 1, value: 1 - p ** 3, say: `That is the chance they do not ALL happen. "None" means each one fails: multiply ${dec(ONE.sub(v.p[0]))} three times.` },
        ];
      }
      if (v.tier !== 'H') {
        return [
          { value: 1 - p ** 3, say: `That is the chance they do not ALL happen. "At least one" is everything except "none": work out 1 − P(none).` },
          { value: 3 * p * (1 - p) ** 2, say: `That is the chance of EXACTLY one. "At least one" also includes two or three: work out 1 − P(none).` },
          { value: p ** 3, say: `That is the chance of all three. "At least one" is 1 − P(none).` },
        ];
      }
      return [{ value: p * p * (1 - p), say: ways }];
    }
    const [a, b, c] = ps;
    if (v.tier !== 'H') return [{ value: a * (1 - b) * (1 - c), say: ways }];
    const two = a * b * (1 - c) + a * (1 - b) * c + (1 - a) * b * c;
    return [{ value: two, say: `That is the chance of exactly two. "At least two" also includes all three: add P(all three).` }];
  },
  check(v, answers) {
    // Count equally likely outcomes: each trial has 10 slots (probabilities are in tenths).
    const k = v.p.map((x) => x.mul(10).toInt());
    const count: number[] = [0, 0, 0, 0];
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) for (let m = 0; m < 10; m++) count[(i < k[0] ? 1 : 0) + (j < k[1] ? 1 : 0) + (m < k[2] ? 1 : 0)]++;
    const P = (c: number) => dec(Q.of(c, 1000));
    const got = answers.map((a) => a.text);
    let want: string[];
    if (same(v)) {
      if (v.tier !== 'H' && v.level === 'foundational') want = [P(count[3]), P(count[0])];
      else if (v.tier !== 'H') want = [P(1000 - count[0])];
      else {
        // Stretch: recover p from P(all three) by searching tenths.
        if (v.level === 'stretch') {
          const hits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((t) => Q.of(t * t * t, 1000).eq(Q.of(count[3], 1000)));
          if (hits.length !== 1) return ['cube root'];
        }
        want = [P(count[2])];
      }
    } else want = [P(v.tier === 'H' ? count[2] + count[3] : count[1])];
    return JSON.stringify(want) === JSON.stringify(got) ? [] : [`expected ${want.join(', ')}`];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.ctx}|${v.p.join(',')}`,
});
