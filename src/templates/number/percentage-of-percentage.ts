import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, Reject, roundDp } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 22 1F Q15 (which test did she do better in?), Set 24 2F
 * Q20 (40% of the members are juniors, 35% of the juniors are girls) and
 * Set 23 2H Q4 (percentages of two groups combined). Totals are built first,
 * so every group is a whole number of people.
 *
 * Each tier asks something different. KS3 works FORWARDS (a percentage of a
 * percentage of a number, then the combined percentage). Foundation works
 * BACKWARDS to the total. Higher tests the reasoning: averaging two percentages
 * (a conclusion to justify), a percentage change inside one group with no total
 * given, and finding the unknown split from the overall percentage (algebra).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  scores: [number, number, number, number]; // foundational: a/b and c/d
  total: number; // core / stretch: number of people altogether
  p: number; // % in the first group
  q: number; // core: % of that group; stretch: % of group 1 who did it
  r: number; // stretch: % of group 2 who did it
  t2: number; // H foundational: size of the second group
  x: number; // H core: % change in the group (negative for a decrease)
  s: Q; // H stretch: overall % who did it
  claimOk: boolean; // H foundational: the claim is the true overall % (not the mean of the two)
}

const SUBJECTS = [
  ['maths', 'science'],
  ['French', 'history'],
  ['geography', 'English'],
  ['music', 'computing'],
] as const;

const CORE = [
  { place: 'a sports club', whole: 'members', group: 'juniors', act: 'play netball' },
  { place: 'a school', whole: 'students', group: 'in Year 11', act: 'walk to school', of: 'students in Year 11' },
  { place: 'a choir', whole: 'singers', group: 'adults', act: 'sing in the soprano section' },
] as const;

const STRETCH = [
  { intro: 'people at a concert', g1: 'adults', g2: 'children', n1: 'adults', n2: 'children', act: 'bought a programme', unit: 'people', where: 'at the concert' },
  { intro: 'visitors to a museum on Saturday', g1: 'adults', g2: 'children', n1: 'adults', n2: 'children', act: 'bought a guidebook', unit: 'visitors', where: 'at the museum on Saturday' },
  { intro: 'passengers on a train', g1: 'travelling to work', g2: 'not travelling to work', n1: 'passengers travelling to work', n2: 'other passengers', act: 'had a season ticket', unit: 'passengers', where: 'on the train' },
] as const;

const pctOf = (pct: number, n: number) => Q.of(pct * n, 100);

export default defineTemplate<V>({
  id: 'num-percentage-of-percentage',
  title: 'Comparing and combining percentages',
  strand: 'Number',
  subtopic: 'Fractions, decimals & percentages',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { foundational: 'decide', core: 'backwards', stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    const [name] = names(rng, 1);
    const nice = calc === 'non-calc';
    const base: V = { level, tier, name, ctx: 0, scores: [0, 0, 0, 0], total: 0, p: 0, q: 0, r: 0, t2: 0, x: 0, s: Q.of(0), claimOk: false };
    if (tier === 'KS3') return retry(() => ks3(rng, base, nice));
    if (tier === 'H') return retry(() => higher(rng, base, nice));
    if (level === 'foundational') {
      const outOf = nice ? [20, 25, 50, 40] : [20, 25, 40, 50, 60, 80, 75];
      const [b, d] = rng.sample(outOf, 2);
      const a = rng.int(Math.ceil(b * 0.45), b - 2);
      const c = rng.int(Math.ceil(d * 0.45), d - 2);
      const pa = Q.of(100 * a, b);
      const pc = Q.of(100 * c, d);
      ensure(pa.terminatesWithin(1) && pc.terminatesWithin(1), 'percentages to at most 1 dp');
      ensure(pa.sub(pc).toNumber() ** 2 >= 4, 'percentages differ by at least 2');
      // The trap: the higher raw score is in the test with the lower percentage.
      ensure(a !== c && (a > c) !== pa.gt(pc), 'raw scores mislead');
      return { ...base, ctx: rng.int(0, SUBJECTS.length - 1), scores: [a, b, c, d] };
    }
    const pcts = nice ? [10, 20, 25, 30, 40, 50, 60, 75, 80] : [12, 15, 24, 35, 36, 45, 55, 64, 65, 72, 85];
    if (level === 'core') {
      const [p, q] = [rng.pick(pcts), rng.pick(pcts)];
      const ok = (T: number) => pctOf(p, T).isInt() && pctOf(q, pctOf(p, T).toInt()).isInt();
      const total = rng.int(1, 60) * smallest(ok);
      ensure(total >= 80 && total <= (nice ? 800 : 2000), 'a sensible number of people');
      ensure(ok(total), 'whole numbers of people');
      ensure(pctOf(q, pctOf(p, total).toInt()).toInt() >= 6, 'enough people');
      return { ...base, ctx: rng.int(0, CORE.length - 1), total, p, q };
    }
    const p = rng.pick(nice ? [40, 60, 75, 80, 70, 30] : [35, 45, 55, 65, 62, 58, 72]);
    const [q, r] = rng.sample(nice ? [10, 20, 25, 40, 50, 30] : [12, 15, 18, 22, 35, 42, 28], 2);
    const ok = (T: number) => pctOf(p, T).isInt() && pctOf(q, pctOf(p, T).toInt()).isInt() && pctOf(r, T - pctOf(p, T).toInt()).isInt();
    const total = rng.int(1, 40) * smallest(ok);
    ensure(total >= 100 && total <= (nice ? 2000 : 5000), 'a sensible number of people');
    const g1 = pctOf(p, total);
    const g2 = Q.of(total).sub(g1);
    ensure(g1.isInt() && pctOf(q, g1.toInt()).isInt() && pctOf(r, g2.toInt()).isInt(), 'whole numbers of people');
    return { ...base, ctx: rng.int(0, STRETCH.length - 1), total, p, q, r };
  },

  validate(v) {
    return v.level !== 'foundational' && v.tier !== 'H' && v.total <= 0 ? ['total'] : [];
  },

  render(v) {
    if (v.tier === 'KS3') return renderKs3(v);
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      const [s1, s2] = SUBJECTS[v.ctx];
      const [a, b, c, d] = v.scores;
      return {
        stem: lines(`${v.name} took a ${s1} test and a ${s2} test.`, `In the ${s1} test, ${v.name} scored ${a} out of ${b}`, `In the ${s2} test, ${v.name} scored ${c} out of ${d}`),
        parts: [single(3, text(`In which test did ${v.name} get the higher percentage?`), text('You must show your working.'))],
      };
    }
    if (v.level === 'core') {
      const c = CORE[v.ctx];
      const n = pctOf(v.q, pctOf(v.p, v.total).toInt()).toInt();
      const of = 'of' in c ? c.of : c.group;
      return {
        stem: lines(`At ${c.place}, ${v.p}% of the ${c.whole} are ${c.group}.`, `${v.q}% of the ${of} ${c.act}.`, `${int(n)} of the ${of} ${c.act}.`),
        parts: [single(3, text(`Work out the number of ${c.whole} at ${c.place.replace(/^a /, 'the ')}.`))],
      };
    }
    const c = STRETCH[v.ctx];
    return {
      stem: lines(`Of the ${c.intro}, ${v.p}% were ${c.g1} and the rest were ${c.g2}.`, `${v.q}% of the ${c.n1} ${c.act}.`, `${v.r}% of the ${c.n2} ${c.act}.`, `Altogether, ${int(did(v))} ${c.unit} ${c.act}.`),
      parts: [single(4, text(`Work out the number of ${c.unit} ${c.where}.`))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3') return answerKs3(v);
    if (v.tier === 'H') return answerH(v);
    if (v.level === 'foundational') {
      const [a, b, c, d] = v.scores;
      const [s1, s2] = SUBJECTS[v.ctx];
      const p1 = Q.of(100 * a, b);
      const p2 = Q.of(100 * c, d);
      return [{ text: `${cap(p1.gt(p2) ? s1 : s2)} (${s1} ${dec(p1)}%, ${s2} ${dec(p2)}%)` }];
    }
    return [{ text: int(v.total) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return schemeKs3(v);
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      const [a, b, c, d] = v.scores;
      const [s1, s2] = SUBJECTS[v.ctx];
      const p1 = Q.of(100 * a, b);
      const p2 = Q.of(100 * c, d);
      return [
        [
          step('M1', `${a} ${DIV} ${b} ${TIMES} 100 = ${dec(p1)}%`, `Change the ${s1} score to a percentage.`),
          step('M1', `${c} ${DIV} ${d} ${TIMES} 100 = ${dec(p2)}%`, 'Do the same for the other test.'),
          step('C1', `${cap(p1.gt(p2) ? s1 : s2)}, because ${dec(p1.gt(p2) ? p1 : p2)}% > ${dec(p1.gt(p2) ? p2 : p1)}%`, `The higher score (${Math.max(a, c)}) is not the higher percentage: the tests are out of different totals.`),
        ],
      ];
    }
    if (v.level === 'core') {
      const g = pctOf(v.p, v.total).toInt();
      const n = pctOf(v.q, g).toInt();
      return [
        [
          step('P1', `${int(n)} ${DIV} ${dec(Q.of(v.q, 100))} = ${int(g)}`, `${int(n)} is ${v.q}% of the group, so divide by ${dec(Q.of(v.q, 100))} to find the whole group.`),
          step('P1', `${int(g)} ${DIV} ${dec(Q.of(v.p, 100))}`, `Now ${int(g)} is ${v.p}% of all the ${CORE[v.ctx].whole}: work backwards again.`),
          step('A1', int(v.total), `Check: ${v.p}% of ${int(v.total)} = ${int(g)}, and ${v.q}% of ${int(g)} = ${int(n)}`),
        ],
      ];
    }
    const c = STRETCH[v.ctx];
    const share = Q.of(v.p * v.q + (100 - v.p) * v.r, 100); // % of everyone
    return [
      [
        step('P1', `${dec(Q.of(v.p, 100))} ${TIMES} ${dec(Q.of(v.q, 100))} = ${dec(Q.of(v.p * v.q, 10000))}`, `Fraction of everyone who were ${c.g1} and ${c.act}.`),
        step('P1', `${dec(Q.of(100 - v.p, 100))} ${TIMES} ${dec(Q.of(v.r, 100))} = ${dec(Q.of((100 - v.p) * v.r, 10000))}`, `${100 - v.p}% were ${c.g2}: fraction of everyone who were ${c.g2} and ${c.act}.`),
        step('P1', `${dec(Q.of(v.p * v.q, 10000))} + ${dec(Q.of((100 - v.p) * v.r, 10000))} = ${dec(share.div(100))}, so ${int(did(v))} ${DIV} ${dec(share.div(100))}`, `Altogether ${dec(share)}% ${c.act}: ${int(did(v))} ${c.unit} is ${dec(share)}% of the total.`),
        step('A1', int(v.total), 'Check by working forwards from your answer.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkOther(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      const [a, b, c, d] = v.scores;
      // Cross-multiply instead of using percentages: a/b > c/d ⇔ ad > cb.
      const first = a * d > c * b;
      if (!answers[0].text.toLowerCase().startsWith(SUBJECTS[v.ctx][first ? 0 : 1].toLowerCase())) p.push('decision');
      return p;
    }
    // Work forwards from the answer and compare with the numbers given.
    const T = Number(answers[0].text.replace(/\s/g, ''));
    if (v.level === 'core') {
      const g = (T * v.p) / 100;
      if ((g * v.q) / 100 !== pctOf(v.q, pctOf(v.p, v.total).toInt()).toInt()) p.push('core forwards');
    } else {
      const g1 = (T * v.p) / 100;
      if ((g1 * v.q) / 100 + ((T - g1) * v.r) / 100 !== did(v)) p.push('stretch forwards');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.scores}|${v.total}|${v.p}|${v.q}|${v.r}|${v.t2}|${v.x}|${v.s}`,
});

/** Smallest total that makes every group whole; every multiple of it works too. */
function smallest(ok: (T: number) => boolean): number {
  for (let T = 1; T <= 10000; T++) if (ok(T)) return T;
  return 10001;
}

function did(v: V) {
  const g1 = pctOf(v.p, v.total).toInt();
  return pctOf(v.q, g1).toInt() + pctOf(v.r, v.total - g1).toInt();
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Retry a generator on the same random stream until it gives a valid question. */
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 300) throw e;
    }
  }
}
type R = Rng;
const pd = (n: number) => dec(Q.of(n, 100)); // 35 → 0.35

// ---------------------------------------------------------------- KS3: forwards

function ks3(rng: R, base: V, nice: boolean): V {
  const pcts = nice ? [10, 20, 25, 40, 50, 60, 75, 80] : [15, 20, 24, 30, 35, 45, 60, 65, 72, 85];
  if (base.level === 'stretch') {
    const p = rng.pick(nice ? [40, 60, 75, 80, 30, 70] : [35, 45, 55, 65, 62, 58, 72]);
    const [q, r] = rng.sample(nice ? [10, 20, 25, 40, 50, 30] : [12, 15, 18, 22, 35, 42, 28], 2);
    const ok = (T: number) => pctOf(p, T).isInt() && pctOf(q, pctOf(p, T).toInt()).isInt() && pctOf(r, T - pctOf(p, T).toInt()).isInt();
    const total = rng.int(1, 30) * smallest(ok);
    ensure(total >= 80 && total <= (nice ? 1000 : 3000), 'a sensible number of people');
    return { ...base, ctx: rng.int(0, STRETCH.length - 1), total, p, q, r };
  }
  const [p, q] = [rng.pick(pcts), rng.pick(pcts)];
  const ok = (T: number) => pctOf(p, T).isInt() && pctOf(q, pctOf(p, T).toInt()).isInt();
  const total = rng.int(1, 40) * smallest(ok);
  ensure(total >= 40 && total <= (nice ? 600 : 2000), 'a sensible number of people');
  ensure(pctOf(q, pctOf(p, total).toInt()).toInt() >= 3, 'enough people');
  if (base.level === 'core') ensure(Q.of(p * q, 100).terminatesWithin(1), 'a tidy combined percentage');
  return { ...base, ctx: rng.int(0, CORE.length - 1), total, p, q };
}

const ofName = (c: (typeof CORE)[number]) => ('of' in c ? c.of : c.group);

function renderKs3(v: V) {
  if (v.level === 'stretch') {
    const c = STRETCH[v.ctx];
    return {
      stem: lines(`There were ${int(v.total)} ${c.intro}.`, `${v.p}% of the ${c.unit} were ${c.g1} and the rest were ${c.g2}.`, `${v.q}% of the ${c.n1} ${c.act}.`, `${v.r}% of the ${c.n2} ${c.act}.`),
      parts: [single(4, text(`Work out the total number of ${c.unit} who ${c.act}.`))],
    };
  }
  const c = CORE[v.ctx];
  const of = ofName(c);
  if (v.level === 'foundational') {
    return {
      stem: lines(`There are ${int(v.total)} ${c.whole} ${c.place === 'a choir' ? 'in' : 'at'} ${c.place}.`, `${v.p}% of the ${c.whole} are ${c.group}.`, `${v.q}% of the ${of} ${c.act}.`),
      parts: [part('a', 2, text(`Work out the number of ${of}.`)), part('b', 2, text(`Work out the number of ${of} who ${c.act}.`))],
    };
  }
  return {
    stem: lines(`At ${c.place}, ${v.p}% of the ${c.whole} are ${c.group}.`, `${v.q}% of the ${of} ${c.act}.`),
    parts: [
      part('a', 2, text(`What percentage of all the ${c.whole} are ${c.group} and ${c.act}?`)),
      part('b', 1, text(`There are ${int(v.total)} ${c.whole} ${c.place === 'a choir' ? 'in' : 'at'} ${c.place.replace(/^a /, 'the ')}.`), text(`How many of the ${c.whole} are ${c.group} and ${c.act}?`)),
    ],
  };
}

function ks3Did(v: V) {
  const g = pctOf(v.p, v.total).toInt();
  return { g, n: pctOf(v.q, g).toInt() };
}

function answerKs3(v: V) {
  if (v.level === 'stretch') return [{ text: int(did(v)) }];
  const { g, n } = ks3Did(v);
  if (v.level === 'foundational') return [{ text: int(g) }, { text: int(n) }];
  return [{ text: `${dec(Q.of(v.p * v.q, 100))}%` }, { text: int(n) }];
}

function schemeKs3(v: V) {
  const { g, n } = ks3Did(v);
  if (v.level === 'foundational') {
    const c = CORE[v.ctx];
    return [
      [step('M1', `${pd(v.p)} ${TIMES} ${int(v.total)}`, `${v.p}% means ${v.p} out of every 100: multiply by ${pd(v.p)}.`), step('A1', int(g), `The number of ${ofName(c)}.`)],
      [step('M1', `${pd(v.q)} ${TIMES} ${int(g)}`, `This time the percentage is of the ${int(g)} ${ofName(c)}, not of everyone.`), step('A1', int(n), `Check it is less than ${int(g)}.`)],
    ];
  }
  if (v.level === 'core') {
    const share = Q.of(v.p * v.q, 100);
    return [
      [step('M1', `${pd(v.q)} ${TIMES} ${v.p}%`, `Find ${v.q}% of the ${v.p}%. (Or imagine 100 people: ${v.p} are in the group, then ${v.q}% of those ${v.p}.)`), step('A1', `${dec(share)}%`, 'A percentage of a percentage is smaller than both.')],
      [step('B1', `${dec(share.div(100))} ${TIMES} ${int(v.total)} = ${int(n)}`, `Use the percentage from part (a), or work out ${v.p}% of ${int(v.total)} first.`)],
    ];
  }
  const c = STRETCH[v.ctx];
  const g1 = pctOf(v.p, v.total).toInt();
  const g2 = v.total - g1;
  const d1 = pctOf(v.q, g1).toInt();
  const d2 = pctOf(v.r, g2).toInt();
  return [
    [
      step('P1', `${pd(v.p)} ${TIMES} ${int(v.total)} = ${int(g1)} ${c.n1}`, `Find the size of the first group.`),
      step('P1', `${int(v.total)} ${MINUS} ${int(g1)} = ${int(g2)} ${c.n2}`, 'The rest are in the other group.'),
      step('P1', `${pd(v.q)} ${TIMES} ${int(g1)} = ${int(d1)} and ${pd(v.r)} ${TIMES} ${int(g2)} = ${int(d2)}`, 'Each percentage is of its own group.'),
      step('A1', `${int(d1)} + ${int(d2)} = ${int(did(v))}`, `Add the two groups. You cannot add ${v.q}% and ${v.r}%: the groups are different sizes.`),
    ],
  ];
}

// ---------------------------------------------------------------- Higher: reasoning and algebra

const H_FOUND = [
  {
    lines: (a: string, b: string, p1: number, p2: number) => [`${a} students in Year 10 took a maths test.`, `${p1}% of these students passed the test.`, `${b} students in Year 11 took the same test.`, `${p2}% of these students passed the test.`],
    claim: 'of all the students who took the test passed',
  },
  {
    lines: (a: string, b: string, p1: number, p2: number) => [`${a} adults were asked if they own a bike.`, `${p1}% of the adults said yes.`, `${b} children were asked the same question.`, `${p2}% of the children said yes.`],
    claim: 'of all the people asked said yes',
  },
  {
    lines: (a: string, b: string, p1: number, p2: number) => [`On Saturday, ${a} people visited a castle.`, `${p1}% of these visitors bought a guidebook.`, `On Sunday, ${b} people visited the castle.`, `${p2}% of these visitors bought a guidebook.`],
    claim: 'of all the visitors at the weekend bought a guidebook',
  },
];

const H_CORE = [
  { open: (p: number) => `At a sports club, ${p}% of the members are juniors.`, grp: 'juniors', rest: 'seniors', ask: 'Work out the percentage of the members of the club who are now juniors.' },
  { open: (p: number) => `${p}% of the vans owned by a delivery company are electric.`, grp: 'electric vans', rest: 'other vans', ask: 'Work out the percentage of the company’s vans that are now electric.' },
  { open: (p: number) => `${p}% of the books in a library are fiction.`, grp: 'fiction books', rest: 'other books', ask: 'Work out the percentage of the books in the library that are now fiction.' },
];

const H_STRETCH = [
  { setup: 'Everyone at a concert was either an adult or a child.', n1: 'adults', n2: 'children', act: 'bought a programme', all: 'people at the concert', ask: 'adults' },
  { setup: 'Every visitor to a museum on Saturday was either an adult or a child.', n1: 'adults', n2: 'children', act: 'bought a guidebook', all: 'visitors', ask: 'adults' },
  { setup: 'Every passenger on a train was either travelling to work or not travelling to work.', n1: 'passengers travelling to work', n2: 'other passengers', act: 'had a season ticket', all: 'passengers', ask: 'travelling to work' },
];

function higher(rng: R, base: V, nice: boolean): V {
  if (base.level === 'foundational') {
    // Two groups of different sizes: the overall percentage is NOT the mean of the two.
    const ctx = rng.int(0, H_FOUND.length - 1);
    const [p, r] = rng.sample(nice ? [20, 30, 40, 45, 50, 60, 70, 75, 80, 90] : [24, 31, 36, 42, 48, 55, 63, 68, 74, 86], 2);
    const unit = (k: number) => 100 / gcdInt(k, 100); // smallest group with a whole k%
    const total = nice ? rng.pick([200, 250, 400, 500, 600, 800]) : 0;
    const t1 = nice ? rng.step(40, total - 40, 20) : rng.step(60, 500, unit(p));
    const t2 = nice ? total - t1 : rng.step(60, 500, unit(r));
    ensure(t1 !== t2 && Math.abs(t1 - t2) >= (t1 + t2) / 10, 'groups of clearly different sizes');
    ensure(pctOf(p, t1).isInt() && pctOf(r, t2).isInt(), 'whole numbers of people');
    const all = Q.of(100 * (pctOf(p, t1).toInt() + pctOf(r, t2).toInt()), t1 + t2);
    ensure(all.terminatesWithin(1) && Q.of(p + r, 2).terminatesWithin(1), 'tidy percentages');
    return { ...base, ctx, total: t1, t2, p, r, claimOk: rng.int(0, 2) === 0 };
  }
  if (base.level === 'core') {
    // A convenient total of 100: the group changes by x%, the rest stays the same.
    const ctx = rng.int(0, H_CORE.length - 1);
    const p = nice ? rng.step(10, 90, 5) : rng.int(12, 88);
    const x = (rng.int(0, 1) ? 1 : -1) * rng.pick(nice ? [10, 20, 25, 30, 40, 50, 60, 75, 80] : [8, 12, 15, 18, 22, 35, 45, 65]);
    const pctNow = newShare(p, x);
    ensure(!pctNow.eq(p), 'the percentage changes');
    if (nice) ensure(pctNow.terminatesWithin(1), 'exact without a calculator');
    else ensure(!roundDp(pctNow, 1).endsWith('.0') && !pctNow.terminatesWithin(1), 'needs rounding to 1 dp');
    return { ...base, ctx, p, x };
  }
  // q% of group 1 and r% of group 2 did it; s% of everyone did. Find the % in group 1.
  const ctx = rng.int(0, H_STRETCH.length - 1);
  const [q, r] = rng.sample(nice ? [10, 20, 25, 30, 40, 50, 60, 70, 80] : [12, 15, 18, 22, 28, 35, 42, 46, 54, 64], 2);
  const p = nice ? rng.step(20, 80, 5) : rng.int(15, 85);
  const s = Q.of(p * q + (100 - p) * r, 100);
  ensure(s.terminatesWithin(1), 'overall percentage to at most 1 dp');
  ensure(p !== 50, 'not an even split');
  return { ...base, ctx, p, q, r, s };
}

/** % of everything in the group after the group changes by x% and the rest stays the same. */
const newShare = (p: number, x: number) => {
  const g = Q.of(p * (100 + x), 100);
  return g.div(g.add(100 - p)).mul(100);
};
const hShown = (q: Q) => (q.terminatesWithin(1) ? dec(q) : roundDp(q, 1));

function renderH(v: V) {
  if (v.level === 'foundational') {
    const c = H_FOUND[v.ctx];
    return {
      stem: [...lines(...c.lines(int(v.total), int(v.t2), v.p, v.r)), text(`${v.name} says, “${dec(claimOf(v))}% ${c.claim}.”`)],
      parts: [single(3, text(`Is ${v.name} right?`), text('You must show your working.'))],
    };
  }
  if (v.level === 'core') {
    const c = H_CORE[v.ctx];
    const exact = newShare(v.p, v.x).terminatesWithin(1);
    return {
      stem: lines(c.open(v.p), `The number of ${c.grp} ${v.x > 0 ? 'increases' : 'decreases'} by ${Math.abs(v.x)}%.`, `The number of ${c.rest} stays the same.`),
      parts: [single(4, text(c.ask), ...(exact ? [] : [text('Give your answer correct to 1 decimal place.')]))],
    };
  }
  const c = H_STRETCH[v.ctx];
  return {
    stem: lines(c.setup, `${v.q}% of the ${c.n1} ${c.act}.`, `${v.r}% of the ${c.n2} ${c.act}.`, `Altogether, ${dec(v.s)}% of the ${c.all} ${c.act}.`),
    parts: [single(4, text(`Work out the percentage of the ${c.all} who were ${c.ask}.`))],
  };
}

function hFound(v: V) {
  const a = pctOf(v.p, v.total).toInt();
  const b = pctOf(v.r, v.t2).toInt();
  const all = Q.of(100 * (a + b), v.total + v.t2);
  return { a, b, all, claim: Q.of(v.p + v.r, 2) };
}

/** The percentage in the claim: either the true overall % or the (wrong) mean of the two. */
const claimOf = (v: V) => (v.claimOk ? hFound(v).all : Q.of(v.p + v.r, 2));

function answerH(v: V) {
  if (v.level === 'foundational') {
    const { a, b, all } = hFound(v);
    return [{ text: `${v.claimOk ? 'Yes' : 'No'}: ${int(a + b)} out of ${int(v.total + v.t2)} is ${dec(all)}%` }];
  }
  if (v.level === 'core') return [{ text: `${hShown(newShare(v.p, v.x))}%` }];
  return [{ text: `${v.p}%` }];
}

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const { a, b, all, claim } = hFound(v);
    return [
      [
        step('P1', `${pd(v.p)} ${TIMES} ${int(v.total)} = ${int(a)} and ${pd(v.r)} ${TIMES} ${int(v.t2)} = ${int(b)}`, 'Work out the actual number in each group.'),
        step('P1', `${int(a + b)} ${DIV} ${int(v.total + v.t2)} ${TIMES} 100 = ${dec(all)}%`, 'Combine the groups: total who did it over total altogether.'),
        v.claimOk
          ? step('C1', `Yes, ${dec(all)}% of them altogether`, `Not ${dec(claim)}%: averaging ${v.p}% and ${v.r}% would only work if the two groups were the same size.`)
          : step('C1', `No, because ${dec(all)}% is not ${dec(claim)}%`, `Averaging ${v.p}% and ${v.r}% only works when the two groups are the same size; the group of ${int(Math.max(v.total, v.t2))} counts for more.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const c = H_CORE[v.ctx];
    const m = Q.of(100 + v.x, 100);
    const g = Q.of(v.p).mul(m);
    const now = newShare(v.p, v.x);
    return [
      [
        step('P1', `Take 100: ${v.p} ${c.grp} and ${100 - v.p} ${c.rest}`, 'No total is given, so choose a convenient one. The percentage will be the same whatever total you choose.'),
        step('P1', `${v.p} ${TIMES} ${dec(m)} = ${dec(g)}`, `A ${Math.abs(v.x)}% ${v.x > 0 ? 'increase' : 'decrease'}: multiply by ${dec(m)}.`),
        step('P1', `${dec(g)} ${DIV} (${dec(g)} + ${100 - v.p}) ${TIMES} 100`, `The total has changed too: it is now ${dec(g.add(100 - v.p))}, not 100.`),
        step('A1', `${now.terminatesWithin(1) ? dec(now) : `${approx1(now)} = ${roundDp(now, 1)}`}%`, now.terminatesWithin(1) ? 'Check: it should have moved the same way as the group.' : 'Correct to 1 decimal place.'),
      ],
    ];
  }
  const c = H_STRETCH[v.ctx];
  return [
    [
      step('P1', `Let $x$% of the ${c.all} be ${c.ask}: $${pd(v.q)}x + ${pd(v.r)}(100 - x) = ${dec(v.s)}$`, `Each percentage is of its own group, and the two parts add up to ${dec(v.s)}% of everyone.`),
      step('P1', `$${pd(v.q)}x + ${v.r} - ${pd(v.r)}x = ${dec(v.s)}$`, 'Expand the bracket.'),
      step('P1', v.q > v.r ? `$${dec(Q.of(v.q - v.r, 100))}x = ${dec(v.s.sub(v.r))}$` : `$${dec(Q.of(v.r - v.q, 100))}x = ${dec(Q.of(v.r).sub(v.s))}$`, 'Collect the $x$ terms on one side and the numbers on the other.'),
      step('A1', `$x = ${v.p}$, so ${v.p}%`, `Check: ${pd(v.q)} ${TIMES} ${v.p} + ${pd(v.r)} ${TIMES} ${100 - v.p} = ${dec(v.s)}`),
    ],
  ];
}

/** A value cut (not rounded) to 3 dp with "…", for working before rounding to 1 dp. */
const approx1 = (q: Q) => `${dec(Q.of(q.mul(1000).floor(), 1000), 3)}…`;

/** KS3 and Higher: re-solve by a different route (whole-number counts, substitution). */
function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (s: string) => Number(s.replace(/[\s ]/g, '').replace(/[^\d.]/g, ''));
  if (v.tier === 'KS3') {
    // Count person by person: of every 100 people, p are in the group, and so on.
    const g = (v.total * v.p) / 100;
    if (v.level === 'stretch') {
      const want = (g * v.q) / 100 + ((v.total - g) * v.r) / 100;
      if (num(answers[0].text) !== want) p.push('KS3 total');
    } else {
      const n = (g * v.q) / 100;
      if (v.level === 'foundational' && (num(answers[0].text) !== g || num(answers[1].text) !== n)) p.push('KS3 counts');
      if (v.level === 'core') {
        if (Math.abs(num(answers[0].text) - (100 * n) / v.total) > 1e-9) p.push('KS3 combined %');
        if (num(answers[1].text) !== n) p.push('KS3 count');
      }
    }
    return p;
  }
  if (v.level === 'foundational') {
    // Cross-multiplied: the claim is right only if 200(a + b) = (p + r)(t1 + t2).
    const a = (v.p * v.total) / 100;
    const b = (v.r * v.t2) / 100;
    if (200 * (a + b) === (v.p + v.r) * (v.total + v.t2)) p.push('the mean would be right');
    const right = Math.abs(claimOf(v).toNumber() * (v.total + v.t2) - 100 * (a + b)) < 1e-9;
    if (!answers[0].text.startsWith(right ? 'Yes' : 'No')) p.push('decision');
    if (Math.abs(num(answers[0].text.split(' is ')[1]) - (100 * (a + b)) / (v.total + v.t2)) > 1e-9) p.push('overall %');
    return p;
  }
  if (v.level === 'core') {
    // A real-sized example: 10 000 things, change the group, recount.
    const g = (10000 * v.p) / 100;
    const after = g + (g * v.x) / 100;
    const share = (100 * after) / (after + 10000 - g);
    if (Math.abs(num(answers[0].text) - share) > 0.05 + 1e-9) p.push('new share');
    return p;
  }
  // Substitute the answer back: q% of x plus r% of (100 − x) must be s.
  const x = Q.of(answers[0].text.replace('%', ''));
  if (!x.mul(v.q).add(Q.of(100).sub(x).mul(v.r)).div(100).eq(v.s)) p.push('split');
  return p;
}
