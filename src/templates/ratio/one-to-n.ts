import { defineTemplate, type GenCtx, type QuestionContent, type Tier } from '../../engine/types';
import { part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, Reject } from '../../engine/format';
import { lcmInt, Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Ratios in the form 1 : n, used to compare. Written for this site.
 *
 * KS3 and Foundation (KS3 with smaller numbers):
 * - Practice: two groups (boys and girls in two classes…): write one as 1 : n,
 *   then compare with the other.
 * - Apply: which of two drinks is stronger? One is described part : part, the
 *   other part : total, so the water must be worked out first.
 * - Extend: two schools (or clubs) with different 1 : n ratios join together:
 *   the new ratio as 1 : n (the ratios cannot just be averaged).
 *
 * Higher:
 * - Practice: a model's scale from lengths in different units, as 1 : n, then
 *   compare with a model made to a given scale.
 * - Apply: two mixtures in the ratios 1 : a and 1 : b are poured together.
 * - Extend: the ratio changes from 1 : m to 1 : n when people join: form and
 *   solve an equation for the number at the start.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  ctx: number;
  name: string;
  name2: string;
  /** Practice (KS3/F): the two groups' counts [first kind, second kind]. */
  g0: [number, number];
  g1: [number, number];
  /** Apply (KS3/F): drink A c ml with w ml of water; drink B c ml to make t ml in all. */
  cA: number;
  wA: number;
  cB: number;
  tB: number;
  /** Extend (KS3/F): school A has sA students at 1 : nA; school B has tB2 teachers at 1 : nB. */
  sA: number;
  nA: Q;
  tB2: number;
  nB: Q;
  /** H Practice: given scale 1 : k; real length L m, model length l10 mm (shown in cm). */
  k: number;
  L: number;
  l10: number;
  /** H Apply: va ml of 1 : a mixed with vb ml of 1 : b. */
  a: number;
  b: number;
  va: number;
  vb: number;
  /** H Extend: x of the first kind at the start, ratio 1 : m; then p and q join, ratio 1 : n. */
  x: number;
  m: Q;
  p: number;
  q: number;
}

const GROUPS = [
  { kinds: ['boys', 'girls'], places: ['class P', 'class Q'], caps: ['Class P', 'Class Q'], n: [1, 1.8], x: [8, 18], line: 'In {g} there are {x} boys and {y} girls.', ask: 'Which class has more girls for each boy?' },
  { kinds: ['adults', 'children'], places: ['the Saturday session', 'the Sunday session'], caps: ['The Saturday session', 'The Sunday session'], n: [1.5, 4], x: [6, 16], line: 'At a climbing wall, {g} had {x} adults and {y} children.', ask: 'At which session were there more children for each adult?' },
  { kinds: ['electric cars', 'other cars'], places: ['car park A', 'car park B'], caps: ['Car park A', 'Car park B'], n: [2, 6], x: [8, 30], line: 'In {g} there are {x} electric cars and {y} other cars.', ask: 'Which car park has more other cars for each electric car?' },
] as const;

const DRINKS = [
  { what: 'orange squash', conc: 'squash', mix: 'water', made: 'drink' },
  { what: 'plant food', conc: 'plant food', mix: 'water', made: 'mixture' },
  { what: 'blackcurrant cordial', conc: 'cordial', mix: 'water', made: 'drink' },
] as const;

const SCHOOLS = [
  { places: ['School A', 'School B'], few: 'teachers', many: 'students', n: [12, 22], t: [20, 70], joined: 'The two schools join together to make one school.', whole: 'the new school' },
  { places: ['Club A', 'Club B'], few: 'coaches', many: 'players', n: [6, 15], t: [4, 20], joined: 'The two clubs join together to make one club.', whole: 'the new club' },
  { places: ['Nursery A', 'Nursery B'], few: 'staff', many: 'children', n: [3, 8], t: [6, 20], joined: 'The two nurseries join together to make one nursery.', whole: 'the new nursery' },
] as const;

const MODELS = [
  { thing: 'train carriage', unit: 'm', verb: 'long' },
  { thing: 'ship', unit: 'm', verb: 'long' },
  { thing: 'aeroplane', unit: 'm', verb: 'long' },
] as const;

const CLUBS = [
  { kinds: ['boys', 'girls'], where: 'a chess club' },
  { kinds: ['adults', 'children'], where: 'a choir' },
  { kinds: ['men', 'women'], where: 'a running club' },
] as const;

const oneTo = (n: Q) => `1 : ${dec(n)}`;
const ratioOf = (x: number, y: number) => Q.of(y, x);

function genF(rng: Rng, v: V, ks3: boolean): V {
  if (v.level === 'foundational') {
    const c = GROUPS[v.ctx];
    const make = (): [number, number] => {
      const x = ks3 ? rng.pick([8, 10, 16, 20, 25].filter((k) => k >= c.x[0] && k <= c.x[1])) : rng.int(c.x[0], c.x[1]);
      const y = rng.int(Math.ceil(x * c.n[0]) + 1, Math.floor(x * c.n[1]));
      return [x, y];
    };
    const g0 = make();
    const g1 = make();
    const [n0, n1] = [ratioOf(...g0), ratioOf(...g1)];
    ensure(n0.terminatesWithin(2) && n1.terminatesWithin(2) && !n0.eq(n1) && !n0.isInt(), 'two different terminating ratios');
    ensure(Math.abs(n0.toNumber() - n1.toNumber()) <= 0.6, 'close enough to need working');
    // Some of the time, the group with more of the second kind has fewer of them for each one of the first.
    ensure((g1[1] > g0[1]) !== n1.gt(n0) || rng.chance(0.5), 'mix in a trap');
    return { ...v, g0, g1 };
  }
  if (v.level === 'core') {
    // A: cA with wA water. B: cB to make tB in all. n = water ÷ concentrate.
    const cA = rng.step(ks3 ? 20 : 15, ks3 ? 50 : 60, 5);
    const nA = Q.of(rng.int(ks3 ? 3 : 4, ks3 ? 6 : 9) * 4 + rng.pick([0, 1, 2, 3]), 4);
    const wA = nA.mul(cA);
    const cB = rng.step(ks3 ? 20 : 15, ks3 ? 50 : 60, 5);
    const nB = Q.of(rng.int(ks3 ? 3 : 4, ks3 ? 6 : 9) * 4 + rng.pick([0, 1, 2, 3]), 4);
    const tB = nB.add(1).mul(cB);
    ensure(wA.isInt() && tB.isInt() && !nA.eq(nB), 'whole numbers of ml and a difference');
    ensure(Math.abs(nA.toNumber() - nB.toNumber()) <= 1.5, 'close enough to need working');
    // Often the trap works: total ÷ concentrate for B would give the wrong answer.
    if (rng.chance(0.6)) ensure(nB.lt(nA) && nB.add(1).gt(nA), 'part : total trap');
    return { ...v, cA, wA: wA.toInt(), cB, tB: tB.toInt() };
  }
  const sc = SCHOOLS[v.ctx];
  const nA = Q.of(rng.int(sc.n[0], sc.n[1]));
  const nB = Q.of(rng.int(sc.n[0], sc.n[1]));
  ensure(!nA.eq(nB), 'two different ratios');
  const tMax = ks3 ? Math.ceil(sc.t[1] / 2) : sc.t[1];
  const tA = rng.int(sc.t[0], tMax);
  const sA = nA.mul(tA).toInt();
  const tB2 = rng.int(sc.t[0], tMax);
  ensure(tA !== tB2, 'different-sized groups');
  const n = Q.of(sA + nB.mul(tB2).toInt(), tA + tB2);
  ensure(n.terminatesWithin(2) && !n.isInt(), 'a terminating, non-whole n');
  ensure(!n.eq(nA.add(nB).div(2)), 'averaging the ratios must not work');
  return { ...v, sA, nA, tB2, nB };
}

function genH(rng: Rng, v: V): V {
  if (v.level === 'foundational') {
    const L = rng.pick([12, 15, 16, 18, 20, 24, 25, 30, 36, 40, 45, 48, 60, 75]);
    const SCALES = [50, 72, 76, 80, 100, 120, 144, 150, 160, 200, 250, 300, 400, 500];
    const n = rng.pick(SCALES);
    const l = Q.of(100 * L, n);
    ensure(l.terminatesWithin(1) && l.toNumber() >= 6 && l.toNumber() <= 60, 'a model length in cm to 1 dp');
    const k = rng.pick(SCALES.filter((x) => x !== n && x / n > 0.6 && x / n < 1.6));
    return { ...v, L, l10: l.mul(10).toInt(), k };
  }
  if (v.level === 'core') {
    const a = rng.int(2, 7);
    const b = rng.int(2, 9);
    ensure(a !== b, 'two different mixtures');
    // Amounts that are multiples of 10 ml and split exactly into the parts of each mixture.
    const amount = (k: number) => {
      const unit = lcmInt(k + 1, 10);
      return unit * rng.int(Math.ceil(100 / unit), Math.floor(500 / unit));
    };
    const va = amount(a);
    const vb = amount(b);
    const n = Q.of(va * a * (b + 1) + vb * b * (a + 1), va * (b + 1) + vb * (a + 1));
    ensure(n.terminatesWithin(2) && !n.isInt(), 'a terminating, non-whole n');
    ensure(!n.eq(Q.of(a + b, 2)), 'averaging must not work');
    return { ...v, a, b, va, vb };
  }
  const m = rng.pick([Q.of(5, 4), Q.of(3, 2), Q.of(7, 4), Q.of(2), Q.of(5, 2), Q.of(3, 4), Q.of(4, 5)]);
  const x = rng.int(8, 40);
  ensure(m.mul(x).isInt(), 'a whole number of the second kind');
  const p = rng.int(2, 12);
  const q = rng.int(0, 12);
  const n = m.mul(x).add(q).div(x + p);
  ensure(n.terminatesWithin(2) && !n.eq(m) && !n.isInt(), 'a new ratio in tidy decimals');
  return { ...v, x, m, p, q };
}

/** H Apply: concentrate and water in each mixture, and the totals. */
function mixParts(v: V) {
  const ca = v.va / (v.a + 1);
  const cb = v.vb / (v.b + 1);
  return { ca, wa: ca * v.a, cb, wb: cb * v.b, c: ca + cb, w: ca * v.a + cb * v.b };
}
/** H Extend: the new ratio. */
const newN = (v: V) => v.m.mul(v.x).add(v.q).div(v.x + v.p);

function renderQ(v: V): QuestionContent {
  if (v.tier !== 'H') {
    if (v.level === 'foundational') {
      const c = GROUPS[v.ctx];
      const line = (i: number, g: [number, number]) => text(c.line.replace('{g}', c.places[i]).replace('{x}', String(g[0])).replace('{y}', String(g[1])));
      return {
        stem: [line(0, v.g0), line(1, v.g1)],
        parts: [
          part('a', 2, text(`Write the ratio of ${c.kinds[0]} to ${c.kinds[1]} in ${c.places[0]} in the form 1 : $n$`)),
          part('b', 2, text(c.ask), text('You must show your working.')),
        ],
      };
    }
    if (v.level === 'core') {
      const d = DRINKS[v.ctx];
      return {
        stem: [
          text(`${v.name} and ${v.name2} each make some ${d.what}.`),
          text(`${v.name} mixes ${v.cA} ml of ${d.conc} with ${v.wA} ml of ${d.mix}.`),
          text(`${v.name2} uses ${v.cB} ml of ${d.conc} to make ${v.tB} ml of ${d.made} altogether.`),
        ],
        parts: [single(3, text(`Whose ${d.made} is stronger?`), text(`You must use ratios in the form 1 : $n$ to explain your answer.`))],
      };
    }
    const s = SCHOOLS[v.ctx];
    return {
      stem: [
        text(`${s.places[0]} has ${int(v.sA)} ${s.many}. The ratio of ${s.few} to ${s.many} is 1 : ${dec(v.nA)}`),
        text(`${s.places[1]} has ${v.tB2} ${s.few}. The ratio of ${s.few} to ${s.many} is 1 : ${dec(v.nB)}`),
        text(s.joined),
      ],
      parts: [single(4, text(`Work out the ratio of ${s.few} to ${s.many} in ${s.whole}.`), text('Give your answer in the form 1 : $n$'))],
    };
  }
  if (v.level === 'foundational') {
    const md = MODELS[v.ctx];
    return {
      stem: [
        text(`${v.name} and ${v.name2} each have a model of the same ${md.thing}.`),
        text(`${v.name}’s model is made to a scale of 1 : ${v.k}`),
        text(`The real ${md.thing} is ${v.L} m long. ${v.name2}’s model is ${dec(Q.of(v.l10, 10))} cm long.`),
      ],
      parts: [part('a', 2, text(`Write the scale of ${v.name2}’s model in the form 1 : $n$`)), part('b', 1, text(`Whose model is longer?`), text('Give a reason for your answer.'))],
    };
  }
  if (v.level === 'core') {
    const d = DRINKS[v.ctx];
    return {
      stem: [
        text(`${v.name} has two bottles of ${d.what} mixed with ${d.mix}.`),
        text(`In bottle A, the ratio of ${d.conc} to ${d.mix} is 1 : ${v.a}`),
        text(`In bottle B, the ratio of ${d.conc} to ${d.mix} is 1 : ${v.b}`),
        text(`${v.name} pours ${v.va} ml from bottle A and ${v.vb} ml from bottle B into a jug.`),
      ],
      parts: [single(4, text(`Work out the ratio of ${d.conc} to ${d.mix} in the jug.`), text('Give your answer in the form 1 : $n$'))],
    };
  }
  const c = CLUBS[v.ctx];
  return {
    stem: [
      text(`In ${c.where}, the ratio of ${c.kinds[0]} to ${c.kinds[1]} is 1 : ${dec(v.m)}`),
      text(`${v.p} more ${c.kinds[0]}${v.q ? ` and ${v.q} more ${c.kinds[1]}` : ''} join the ${c.where.replace(/^a /, '')}.`),
      text(`The ratio of ${c.kinds[0]} to ${c.kinds[1]} is now 1 : ${dec(newN(v))}`),
    ],
    parts: [single(4, text(`How many ${c.kinds[1]} were in the ${c.where.replace(/^a /, '')} at the start?`))],
  };
}

function generateOnce({ rng, level, tier }: GenCtx): V {
  const [name, name2] = names(rng, 2);
  const ctx = rng.int(0, 2);
  const base: V = { level, tier, ctx, name, name2, g0: [0, 0], g1: [0, 0], cA: 0, wA: 0, cB: 0, tB: 0, sA: 0, nA: Q.of(0), tB2: 0, nB: Q.of(0), k: 0, L: 0, l10: 0, a: 0, b: 0, va: 0, vb: 0, x: 0, m: Q.of(0), p: 0, q: 0 };
  return tier === 'H' ? genH(rng, base) : genF(rng, base, tier === 'KS3');
}

/** Try again on the same random stream until the numbers work, so one call almost always succeeds (and stays deterministic). */
function retry<T>(make: () => T): T {
  for (let i = 0; i < 400; i++) {
    try {
      return make();
    } catch (e) {
      if (!(e instanceof Reject)) throw e;
    }
  }
  return make();
}

export default defineTemplate<V>({
  id: 'ratio-one-to-n',
  title: 'Comparing ratios in the form 1 : n',
  strand: 'Ratio & Proportion',
  subtopic: 'Sharing in a ratio',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  styleByLevel: { core: 'decide', stretch: 'multi-step' },
  calculator: 'either',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    return v.name !== v.name2 ? [] : ['two different people'];
  },

  render: renderQ,

  answer(v) {
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        const c = GROUPS[v.ctx];
        const [n0, n1] = [ratioOf(...v.g0), ratioOf(...v.g1)];
        const win = n1.gt(n0) ? 1 : 0;
        return [{ text: oneTo(n0) }, { text: `${c.caps[win]}: ${oneTo(win ? n1 : n0)} compared with ${oneTo(win ? n0 : n1)}` }];
      }
      if (v.level === 'core') {
        const [nA, nB] = [Q.of(v.wA, v.cA), Q.of(v.tB - v.cB, v.cB)];
        const win = nB.lt(nA) ? v.name2 : v.name;
        return [{ text: `${win}’s: ${oneTo(nA)} for ${v.name} and ${oneTo(nB)} for ${v.name2}, and less ${DRINKS[v.ctx].mix} for each ml of ${DRINKS[v.ctx].conc} is stronger` }];
      }
      return [{ text: oneTo(fNew(v)) }];
    }
    if (v.level === 'foundational') {
      const n = Q.of(100 * v.L).div(Q.of(v.l10, 10));
      return [{ text: oneTo(n) }, { text: `${n.lt(v.k) ? v.name2 : v.name}’s, because 1 : ${n.lt(v.k) ? dec(n) : v.k} is a larger scale than 1 : ${n.lt(v.k) ? v.k : dec(n)}` }];
    }
    if (v.level === 'core') {
      const mp = mixParts(v);
      return [{ text: oneTo(Q.of(mp.w, mp.c)) }];
    }
    return [{ text: `${int(v.m.mul(v.x).toInt())}` }];
  },

  markScheme(v) {
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        const c = GROUPS[v.ctx];
        const [n0, n1] = [ratioOf(...v.g0), ratioOf(...v.g1)];
        const win = n1.gt(n0) ? 1 : 0;
        return [
          [step('M1', `${v.g0[0]} : ${v.g0[1]} = 1 : ${v.g0[1]} ${DIV} ${v.g0[0]}`, `Divide both sides by ${v.g0[0]} to make the first number 1.`), step('A1', oneTo(n0), 'The other number can be a decimal.')],
          [
            step('M1', `${c.caps[1]}: ${v.g1[0]} : ${v.g1[1]} = ${oneTo(n1)}`, 'Write the other group in the same form, so the two can be compared.'),
            step('C1', `${c.caps[win]}, because ${dec(win ? n1 : n0)} > ${dec(win ? n0 : n1)}`, `In the form 1 : $n$, $n$ is the number of ${c.kinds[1]} for each one of the ${c.kinds[0]}. Compare the $n$s, not the totals.`),
          ],
        ];
      }
      if (v.level === 'core') {
        const d = DRINKS[v.ctx];
        const [nA, nB] = [Q.of(v.wA, v.cA), Q.of(v.tB - v.cB, v.cB)];
        return [
          [
            step('M1', `${v.name}: ${v.cA} : ${v.wA} = ${oneTo(nA)}`, `Divide both by the amount of ${d.conc}.`),
            step('M1', `${v.name2}: ${d.mix} = ${v.tB} ${MINUS} ${v.cB} = ${v.tB - v.cB} ml, so ${v.cB} : ${v.tB - v.cB} = ${oneTo(nB)}`, `${v.tB} ml is the whole ${d.made}, not the ${d.mix}: take away the ${d.conc} first.`),
            step('C1', `${nB.lt(nA) ? v.name2 : v.name}’s, because ${dec(nB.lt(nA) ? nB : nA)} < ${dec(nB.lt(nA) ? nA : nB)}`, `Less ${d.mix} for each ml of ${d.conc} makes a stronger ${d.made}.`),
          ],
        ];
      }
      const s = SCHOOLS[v.ctx];
      const tA = Q.of(v.sA).div(v.nA).toInt();
      const sB = v.nB.mul(v.tB2).toInt();
      return [
        [
          step('P1', `${s.places[0]}: ${int(v.sA)} ${DIV} ${dec(v.nA)} = ${tA} ${s.few}`, `For every 1 of the ${s.few} there are ${dec(v.nA)} ${s.many}.`),
          step('P1', `${s.places[1]}: ${v.tB2} ${TIMES} ${dec(v.nB)} = ${int(sB)} ${s.many}`, `Each of the ${v.tB2} ${s.few} goes with ${dec(v.nB)} ${s.many}.`),
          step('P1', `${tA} + ${v.tB2} = ${tA + v.tB2} ${s.few} and ${int(v.sA)} + ${int(sB)} = ${int(v.sA + sB)} ${s.many}`, 'Add to find the totals in the new group.'),
          step('A1', `${tA + v.tB2} : ${int(v.sA + sB)} = ${oneTo(fNew(v))}`, `Divide both by ${tA + v.tB2}.`),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const lcm = Q.of(v.l10, 10);
      const n = Q.of(100 * v.L).div(lcm);
      return [
        [step('M1', `${v.L} m = ${int(100 * v.L)} cm, so ${dec(lcm)} : ${int(100 * v.L)}`, 'Change both lengths to the same units first.'), step('A1', `${int(100 * v.L)} ${DIV} ${dec(lcm)} = ${dec(n)}, so ${oneTo(n)}`, 'Divide both by the model length.')],
        [step('C1', `${n.lt(v.k) ? v.name2 : v.name}’s: ${dec(n)} ${n.lt(v.k) ? '<' : '>'} ${v.k}`, 'The smaller $n$ is, the bigger the model (1 cm on it stands for less of the real thing).')],
      ];
    }
    if (v.level === 'core') {
      const d = DRINKS[v.ctx];
      const mp = mixParts(v);
      return [
        [
          step('P1', `A: ${v.va} ${DIV} ${v.a + 1} = ${mp.ca} ml of ${d.conc} and ${mp.wa} ml of ${d.mix}`, `In bottle A there are ${v.a + 1} parts altogether.`),
          step('P1', `B: ${v.vb} ${DIV} ${v.b + 1} = ${mp.cb} ml of ${d.conc} and ${mp.wb} ml of ${d.mix}`, `In bottle B there are ${v.b + 1} parts altogether.`),
          step('P1', `${d.conc}: ${mp.ca} + ${mp.cb} = ${mp.c} ml, ${d.mix}: ${mp.wa} + ${mp.wb} = ${mp.w} ml`, 'Add the amounts from each bottle.'),
          step('A1', `${mp.c} : ${mp.w} = ${oneTo(Q.of(mp.w, mp.c))}`, `Divide both by ${mp.c}.`),
        ],
      ];
    }
    const c = CLUBS[v.ctx];
    const n = newN(v);
    const lhs = v.m.sub(n);
    const rhs = n.mul(v.p).sub(v.q);
    return [
      [
        step('P1', `$x$ ${c.kinds[0]} and ${dec(v.m)}$x$ ${c.kinds[1]} at the start`, `In the form 1 : ${dec(v.m)}, there are ${dec(v.m)} ${c.kinds[1]} for every one of the ${c.kinds[0]}.`),
        step('P1', `${dec(v.m)}$x$${v.q ? ` + ${v.q}` : ''} = ${dec(n)}($x$ + ${v.p})`, 'After they join, the second number is still n times the first.'),
        step('M1', `${dec(v.m)}$x$ ${MINUS} ${dec(n)}$x$ = ${dec(n.mul(v.p))}${v.q ? ` ${MINUS} ${v.q}` : ''}, so ${dec(lhs)}$x$ = ${dec(rhs)}, $x$ = ${v.x}`, 'Expand the bracket and collect the x terms on one side.'),
        step('A1', `${dec(v.m)} ${TIMES} ${v.x} = ${int(v.m.mul(v.x).toInt())}`, `The question asks for the ${c.kinds[1]}, not the ${c.kinds[0]}.`),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        const c = GROUPS[v.ctx];
        return [{ value: [1, Q.of(v.g0[0], v.g0[1]).toNumber()], say: `That is ${c.kinds[1]} to ${c.kinds[0]}. Keep the order the question asks for, then divide both numbers by the first one.` }];
      }
      if (v.level === 'stretch') return [{ value: [1, v.nA.add(v.nB).div(2).toNumber()], say: 'You cannot just average the two ratios: the groups are different sizes. Work out how many of each there are, then add.' }];
      return [];
    }
    if (v.level === 'foundational') return [{ value: [1, Q.of(v.L).div(Q.of(v.l10, 10)).toNumber()], say: 'The lengths are in different units. Change metres to centimetres (× 100) before you divide.' }];
    if (v.level === 'core') return [{ value: [1, (v.a + v.b) / 2], say: 'You cannot just average the ratios unless the same amount of concentrate comes from each bottle. Work out how much of each liquid comes from each bottle.' }];
    return [{ value: v.x, say: `That is how many ${CLUBS[v.ctx].kinds[0]} there were. The question asks for the ${CLUBS[v.ctx].kinds[1]}.` }];
  },

  check(v, answers) {
    const p: string[] = [];
    const nOf = (s: string) => Number(/1 : ([\d.]+)/.exec(s)?.[1]);
    if (v.tier !== 'H') {
      if (v.level === 'foundational') {
        if (Math.abs(nOf(answers[0].text) * v.g0[0] - v.g0[1]) > 1e-9) p.push('1 : n');
        // Compare by cross-multiplying, not by dividing.
        const firstWins = v.g0[1] * v.g1[0] > v.g1[1] * v.g0[0];
        if (!answers[1].text.toLowerCase().startsWith(GROUPS[v.ctx].places[firstWins ? 0 : 1].toLowerCase())) p.push('decision');
      } else if (v.level === 'core') {
        // Stronger = larger share of concentrate in the whole drink.
        const aShare = v.cA / (v.cA + v.wA);
        const bShare = v.cB / v.tB;
        if (!answers[0].text.startsWith(`${bShare > aShare ? v.name2 : v.name}’s`)) p.push('decision');
      } else {
        const tA = v.sA / v.nA.toNumber();
        const sB = v.tB2 * v.nB.toNumber();
        if (Math.abs(nOf(answers[0].text) - (v.sA + sB) / (tA + v.tB2)) > 1e-9) p.push('combined ratio');
      }
      return p;
    }
    if (v.level === 'foundational') {
      if (Math.abs((nOf(answers[0].text) * v.l10) / 10 - 100 * v.L) > 1e-6) p.push('scale');
      // The longer model is the one whose real length per cm is smaller: compare model lengths directly.
      const lengthGiven = (100 * v.L) / v.k;
      if (!answers[1].text.startsWith(`${v.l10 / 10 > lengthGiven ? v.name2 : v.name}’s`)) p.push('longer');
    } else if (v.level === 'core') {
      // Fractions of each bottle that are concentrate.
      const c = v.va / (v.a + 1) + v.vb / (v.b + 1);
      const total = v.va + v.vb;
      if (Math.abs(nOf(answers[0].text) - (total - c) / c) > 1e-9) p.push('mixture');
    } else {
      // Search for the starting number of the first kind.
      let found = -1;
      for (let x = 1; x <= 200; x++) {
        const y = v.m.mul(x);
        if (y.isInt() && y.add(v.q).eq(newN(v).mul(x + v.p))) found = y.toInt();
      }
      if (answers[0].text !== String(found)) p.push('start');
    }
    return p;
  },

  key: (v) => `${v.tier}|${v.level}|${v.g0}|${v.g1}|${v.cA}|${v.wA}|${v.cB}|${v.tB}|${v.sA}|${v.nA}|${v.tB2}|${v.nB}|${v.k}|${v.L}|${v.l10}|${v.a}|${v.b}|${v.va}|${v.vb}|${v.x}|${v.m}|${v.p}|${v.q}`,
});

/** KS3/F Extend: the combined ratio. */
function fNew(v: V) {
  const tA = Q.of(v.sA).div(v.nA);
  const sB = v.nB.mul(v.tB2);
  return sB.add(v.sA).div(tA.add(v.tB2));
}
