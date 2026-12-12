import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, fracTex } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Tree diagrams where the second event DEPENDS on the first (the second-stage
 * probabilities are different on each pair of branches), e.g. the chance of
 * being late depends on the weather. Written for this site.
 *
 * - F: complete the tree and P(A and B); P(B) from both paths; an estimate of
 *   how many days (matches) out of N.
 * - H: P(B), then P(A | B); P(B) given, work back to a missing branch;
 *   P(B) on each of two independent days, then exactly one of the two.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  pA: Q; // P(A)
  a: Q; // P(B | A)
  b: Q; // P(B | not A)
  n: number; // F stretch: number of days / matches
}

const CTX = [
  {
    stages: ['Weather', 'School'] as [string, string],
    A: 'Rain', nA: 'No rain', B: 'Late', nB: 'Not late', late: true,
    intro: (n: string) => `${n} walks to school.`,
    pA: (p: string) => `The probability that it rains on a school day is ${p}`,
    ifA: (n: string, p: string) => `If it rains, the probability that ${n} is late for school is ${p}`,
    ifNotA: (n: string, p: string) => `If it does not rain, the probability that ${n} is late for school is ${p}`,
    both: (n: string) => `it rains and ${n} is late for school`,
    ev: (n: string) => `${n} is late for school`,
    pB: (n: string, p: string) => `The probability that ${n} is late for school on a day chosen at random is ${p}`,
    given: (n: string) => `Given that ${n} was late for school one day, work out the probability that it rained that day.`,
    findB: (n: string) => `Work out the probability that ${n} is late for school on a day when it does not rain.`,
    many: (n: string, k: number) => `There are ${k} school days in a term. Work out an estimate for the number of days in the term that ${n} is late for school.`,
    two: (n: string) => `Work out the probability that ${n} is late for school on exactly one of the next two school days.`,
    unit: 'days',
  },
  {
    stages: ['Venue', 'Result'] as [string, string],
    A: 'Home', nA: 'Away', B: 'Win', nB: 'Not win', late: false,
    intro: (n: string) => `${n} plays for a hockey team.`,
    pA: (p: string) => `The probability that the team’s next match is at home is ${p}`,
    ifA: (_n: string, p: string) => `If the match is at home, the probability that the team wins is ${p}`,
    ifNotA: (_n: string, p: string) => `If the match is away, the probability that the team wins is ${p}`,
    both: () => 'the match is at home and the team wins',
    ev: () => 'the team wins',
    pB: (_n: string, p: string) => `The probability that the team wins a match chosen at random is ${p}`,
    given: () => 'Given that the team won a match, work out the probability that the match was at home.',
    findB: () => 'Work out the probability that the team wins a match that is away.',
    many: (_n: string, k: number) => `The team plays ${k} matches this season. Work out an estimate for the number of matches the team wins.`,
    two: () => 'Each match is at home or away at random. Work out the probability that the team wins exactly one of its next two matches.',
    unit: 'matches',
  },
  {
    stages: ['Travel', 'Arrival'] as [string, string],
    A: 'Bus', nA: 'Cycle', B: 'Late', nB: 'Not late', late: true,
    intro: (n: string) => `${n} goes to work by bus or cycles.`,
    pA: (p: string) => `The probability that ${'{n}'} takes the bus on a working day is ${p}`,
    ifA: (n: string, p: string) => `If ${n} takes the bus, the probability that ${n} is late for work is ${p}`,
    ifNotA: (n: string, p: string) => `If ${n} cycles, the probability that ${n} is late for work is ${p}`,
    both: (n: string) => `${n} takes the bus and is late for work`,
    ev: (n: string) => `${n} is late for work`,
    pB: (n: string, p: string) => `The probability that ${n} is late for work on a day chosen at random is ${p}`,
    given: (n: string) => `Given that ${n} was late for work one day, work out the probability that ${n} took the bus that day.`,
    findB: (n: string) => `Work out the probability that ${n} is late for work on a day when ${n} cycles.`,
    many: (n: string, k: number) => `${n} works on ${k} days. Work out an estimate for the number of days that ${n} is late for work.`,
    two: (n: string) => `Work out the probability that ${n} is late for work on exactly one of the next two working days.`,
    unit: 'days',
  },
];

const ONE = Q.of(1);
const pB = (v: V) => v.pA.mul(v.a).add(ONE.sub(v.pA).mul(v.b));

function pick(rng: Rng, tier: Tier, level: V['level']): V {
  const [name] = names(rng, 1);
  const ctx = rng.int(0, CTX.length - 1);
  const c = CTX[ctx];
  const pA = Q.of(rng.int(2, 8), 10);
  // H core finds a branch in twentieths; elsewhere tenths keep P(B) to 2 decimal places.
  const fine = tier === 'H' && level === 'core';
  const lo = c.late ? 1 : 2;
  const hi = c.late ? 4 : 9;
  const a = fine ? Q.of(rng.int(lo * 2, hi * 2), 20) : Q.of(rng.int(lo, hi), 10);
  const b = fine ? Q.of(rng.int(lo * 2, hi * 2), 20) : Q.of(rng.int(lo, hi), 10);
  ensure(!a.eq(b) && !a.eq(pA) && !b.eq(pA), 'different probabilities');
  // More likely to be late in the rain, and to win at home.
  ensure(ctx === 2 || a.gt(b), 'a believable direction');
  let n = 0;
  if (tier !== 'H' && level === 'stretch') {
    const P = pB({ level, tier, name, ctx, pA, a, b, n: 0 });
    const ok = (c.unit === 'days' ? [50, 60, 80, 100, 120, 150, 200] : [20, 25, 30, 40, 50]).filter((k) => P.mul(k).isInt());
    ensure(ok.length > 0, 'a whole-number estimate');
    n = rng.pick(ok);
  }
  return { level, tier, name, ctx, pA, a, b, n };
}


function tree(v: V, fill: boolean) {
  const c = CTX[v.ctx];
  const d = (q: Q) => dec(q);
  return diagram({
    type: 'tree',
    stages: c.stages,
    first: [
      { label: c.A, p: d(v.pA) },
      { label: c.nA, p: fill ? d(ONE.sub(v.pA)) : '' },
    ],
    second: [
      [
        { label: c.B, p: d(v.a) },
        { label: c.nB, p: fill ? d(ONE.sub(v.a)) : '' },
      ],
      [
        { label: c.B, p: d(v.b) },
        { label: c.nB, p: fill ? d(ONE.sub(v.b)) : '' },
      ],
    ],
  });
}

export default defineTemplate<V>({
  id: 'prob-tree-dependent',
  title: 'Tree diagrams for dependent events',
  strand: 'Probability',
  subtopic: 'Tree diagrams',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const v = pick(rng, tier, level);
    if (tier === 'H' && level === 'stretch') ensure(!pB(v).eq(Q.of(1, 2)), 'not one half');
    return v;
  },

  validate(v) {
    const P = pB(v);
    return P.gt(0) && P.lt(1) ? [] : ['P(B) between 0 and 1'];
  },

  render(v) {
    const c = CTX[v.ctx];
    const n = v.name;
    const intro = [text(c.intro(n)), text(c.pA(dec(v.pA)).replace('{n}', n)), text(c.ifA(n, dec(v.a))), text(c.ifNotA(n, dec(v.b)))];
    if (v.tier !== 'H') {
      if (v.level === 'foundational')
        return { stem: intro, parts: [part('a', 2, text('Complete the probability tree diagram.'), tree(v, false)), part('b', 2, text(`Work out the probability that ${c.both(n)}.`))] };
      if (v.level === 'core') return { stem: [...intro, tree(v, true)], parts: [single(3, text(`Work out the probability that ${c.ev(n)}.`))] };
      return { stem: intro, parts: [single(4, text(c.many(n, v.n)))] };
    }
    if (v.level === 'foundational')
      return { stem: [...intro, tree(v, false)], parts: [part('a', 3, text(`Work out the probability that ${c.ev(n)}.`)), part('b', 2, text(c.given(n)))] };
    if (v.level === 'core') return { stem: [text(c.intro(n)), text(c.pA(dec(v.pA)).replace('{n}', n)), text(c.ifA(n, dec(v.a))), text(c.pB(n, dec(pB(v))))], parts: [single(3, text(c.findB(n)))] };
    return { stem: intro, parts: [single(4, text(c.two(n)))] };
  },

  answer(v) {
    const c = CTX[v.ctx];
    const P = pB(v);
    if (v.tier !== 'H') {
      if (v.level === 'foundational')
        return [{ text: `${c.nA} ${dec(ONE.sub(v.pA))}; after ${c.A.toLowerCase()}: ${c.nB.toLowerCase()} ${dec(ONE.sub(v.a))}; after ${c.nA.toLowerCase()}: ${c.nB.toLowerCase()} ${dec(ONE.sub(v.b))}` }, { text: dec(v.pA.mul(v.a)) }];
      if (v.level === 'core') return [{ text: dec(P) }];
      return [{ text: `${P.mul(v.n).toInt()} ${c.unit}` }];
    }
    if (v.level === 'foundational') return [{ text: dec(P) }, { text: frac(v.pA.mul(v.a).div(P)) }];
    if (v.level === 'core') return [{ text: dec(v.b) }];
    return [{ text: dec(P.mul(ONE.sub(P)).mul(2)) }];
  },

  markScheme(v) {
    const c = CTX[v.ctx];
    const P = pB(v);
    const pa = dec(v.pA);
    const na = dec(ONE.sub(v.pA));
    const path1 = `${pa} ${TIMES} ${dec(v.a)} = ${dec(v.pA.mul(v.a))}`;
    const path2 = `${na} ${TIMES} ${dec(v.b)} = ${dec(ONE.sub(v.pA).mul(v.b))}`;
    const total = `${dec(v.pA.mul(v.a))} + ${dec(ONE.sub(v.pA).mul(v.b))}`;
    if (v.tier !== 'H') {
      if (v.level === 'foundational')
        return [
          [step('B1', `${c.nA}: 1 ${MINUS} ${pa} = ${na}`, 'The two branches from the start add up to 1.'), step('B1', `${c.nB}: 1 ${MINUS} ${dec(v.a)} = ${dec(ONE.sub(v.a))} and 1 ${MINUS} ${dec(v.b)} = ${dec(ONE.sub(v.b))}`, 'Each pair of branches adds up to 1. The two pairs are different, because the second event depends on the first.')],
          [step('M1', `${pa} ${TIMES} ${dec(v.a)}`, `Follow the path ${c.A.toLowerCase()} then ${c.B.toLowerCase()}: multiply along the branches.`), step('A1', dec(v.pA.mul(v.a)), 'Check it is between 0 and 1.')],
        ];
      if (v.level === 'core')
        return [[step('M1', `${path1} or ${path2}`, `There are two paths that end in “${c.B.toLowerCase()}”. Multiply along each one.`), step('M1', total, 'Add the two paths.'), step('A1', dec(P), 'Check it is between the two branch probabilities.')]];
      return [
        [
          step('M1', `${path1} or ${path2}`, `Draw a tree diagram. Two paths end in “${c.B.toLowerCase()}”.`),
          step('M1', `${total} = ${dec(P)}`, `Add the paths: this is the probability that ${c.ev(v.name)} on any one of the ${c.unit}.`),
          step('M1', `${dec(P)} ${TIMES} ${v.n}`, 'Expected number = probability × number of trials.'),
          step('A1', `${P.mul(v.n).toInt()}`, 'An estimate, so a whole number.'),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const both = v.pA.mul(v.a);
      return [
        [step('M1', `${path1} or ${path2}`, 'Fill in the missing branches, then multiply along each path that ends in the event.'), step('M1', total, 'Add the two paths.'), step('A1', dec(P), 'Check it is between 0 and 1.')],
        [step('M1', `$\\frac{${dec(both)}}{${dec(P)}}$`, `Only the ${c.B.toLowerCase()} paths are possible now. The answer is the ${c.A.toLowerCase()} path as a fraction of them.`), step('A1', frac(both.div(P)), 'Write it as a fraction in its simplest form.')],
      ];
    }
    if (v.level === 'core')
      return [
        [
          step('M1', path1, `The path ${c.A.toLowerCase()} then ${c.B.toLowerCase()}.`),
          step('M1', `(${dec(P)} ${MINUS} ${dec(v.pA.mul(v.a))}) ${DIV} ${na}`, `The other path is ${na} × p and it makes up the rest of ${dec(P)}: ${na}p = ${dec(P.sub(v.pA.mul(v.a)))}`),
          step('A1', dec(v.b), `Check: ${total} = ${dec(P)}`),
        ],
      ];
    const notP = ONE.sub(P);
    return [
      [
        step('M1', `${path1} or ${path2}`, 'First find the probability for one day: two paths end in the event.'),
        step('M1', `${total} = ${dec(P)}`, 'Add the paths.'),
        step('M1', `${dec(P)} ${TIMES} ${dec(notP)} + ${dec(notP)} ${TIMES} ${dec(P)}`, 'Exactly one: yes then no, or no then yes.'),
        step('A1', dec(P.mul(notP).mul(2)), 'Both orders give the same product, so it is twice one of them.'),
      ],
    ];
  },

  mistakes(v) {
    const pA = v.pA.toNumber();
    const a = v.a.toNumber();
    const b = v.b.toNumber();
    const P = pB(v).toNumber();
    const c = CTX[v.ctx];
    const routes = `There are two routes to that outcome on the tree. Multiply along each route, then add the two results.`;
    if (v.tier !== 'H') {
      if (v.level === 'foundational') return [{ part: 1, value: pA + a, say: 'Multiply along the branches for one thing AND another; adding them gives the wrong answer.' }];
      if (v.level === 'core') return [{ value: pA * a, say: routes }, { value: (1 - pA) * b, say: routes }];
      return [{ value: `${Math.round(pA * a * v.n)} ${c.unit}`, say: `That counts only one route. ${routes} Then multiply by ${v.n}.` }];
    }
    if (v.level === 'foundational') {
      return [
        { value: pA * a, say: routes },
        { part: 1, value: pA * a, say: `That is P(both). "Given that" means you already know the second thing happened, so divide by its probability, ${dec(pB(v))}.` },
      ];
    }
    if (v.level === 'stretch') return [{ value: P * (1 - P), say: `It could happen the first time and not the second, or the other way round. Count both orders: multiply by 2.` }];
    return [];
  },
  check(v, answers) {
    // Count equally likely outcomes: 20 first-stage slots × 20 second-stage slots.
    const A = v.pA.mul(20).toInt();
    const a = v.a.mul(20).toInt();
    const b = v.b.mul(20).toInt();
    let late = 0;
    let both = 0;
    for (let i = 0; i < 20; i++)
      for (let j = 0; j < 20; j++) {
        const isB = i < A ? j < a : j < b;
        if (isB) late++;
        if (isB && i < A) both++;
      }
    const P = Q.of(late, 400);
    const last = answers[answers.length - 1].text;
    const p: string[] = [];
    if (v.tier !== 'H') {
      if (v.level === 'foundational' && last !== dec(Q.of(both, 400))) p.push('both');
      if (v.level === 'core' && last !== dec(P)) p.push('P(B)');
      if (v.level === 'stretch' && !last.startsWith(`${P.mul(v.n).toInt()} `)) p.push('estimate');
      return p;
    }
    if (v.level === 'foundational' && (answers[0].text !== dec(P) || last !== `$${fracTex(Q.of(both, late))}$`)) p.push('conditional');
    if (v.level === 'core') {
      // Search for the missing branch in twentieths.
      const hits = Array.from({ length: 21 }, (_, k) => k).filter((k) => v.pA.mul(v.a).add(ONE.sub(v.pA).mul(Q.of(k, 20))).eq(P));
      if (hits.length !== 1 || last !== dec(Q.of(hits[0], 20))) p.push('missing branch');
    }
    if (v.level === 'stretch') {
      // Two days: count pairs of days out of 400 × 400.
      const one = late * (400 - late) * 2;
      if (last !== dec(Q.of(one, 160000))) p.push('exactly one');
    }
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.ctx}|${v.pA}|${v.a}|${v.b}|${v.n}`,
});
