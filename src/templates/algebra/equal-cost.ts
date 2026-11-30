import { defineTemplate, type Tier } from '../../engine/types';
import { box, lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, money, Reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { Q, lcmInt } from '../../engine/rational';
import { names, possessive } from '../../contexts/names';

/**
 * Modelled on Set 24 2F Q9 (Divya and Yuan pay the same special-offer price,
 * find k) and Set 23 2F Q18 (deposit plus monthly payments). Foundational
 * compares two price plans and finds when they cost the same.
 *
 * Higher asks something different at each level: the least number of months
 * for which one plan is cheaper (an inequality), k% off followed by a further
 * j% off (compound percentages), and two discounts k% and 2k% giving the same
 * price (an equation in k).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  a: string;
  b: string;
  item: { noun: string; lo: number; hi: number };
  // core / stretch: a pays normal price P with k% off
  P: number; // pounds
  k: number;
  // core: b pays normal price R with fraction f off
  R: number;
  f: Q;
  // stretch: b pays deposit + n monthly payments
  deposit: number;
  months: number;
  monthly: number;
  // foundational plans
  plan: { what: string; fee: number; perA: number; perB: number; same: number; ask: number };
  j: number; // H core: a further j% off
}

const ITEMS = [
  { noun: 'holiday', lo: 600, hi: 3000 },
  { noun: 'laptop', lo: 300, hi: 1500 },
  { noun: 'sofa', lo: 400, hi: 2000 },
  { noun: 'bike', lo: 200, hi: 1200 },
];
const FRACTIONS = [Q.of(1, 4), Q.of(1, 5), Q.of(1, 3), Q.of(2, 5), Q.of(1, 10), Q.of(3, 10)];
const PLANS = ['gym membership', 'phone contract', 'swimming club membership', 'music streaming plan'];

const paidA = (v: V) => Q.of(v.P).mul(Q.of(100 - v.k, 100));

export default defineTemplate<V>({
  id: 'alg-equal-cost',
  title: 'Equal costs: find the unknown',
  strand: 'Algebra',
  subtopic: 'Forming & using formulae',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'form-solve',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    const [a, b] = names(rng, 2);
    const item = rng.pick(ITEMS);
    const v: V = {
      level, tier, a, b, item, P: 0, k: 0, R: 0, f: Q.of(0), deposit: 0, months: 0, monthly: 0,
      plan: { what: rng.pick(PLANS), fee: 0, perA: 0, perB: 0, same: 0, ask: 0 },
      j: 0,
    };
    if (tier === 'H') return retry(() => higher(rng, v, calc === 'non-calc'));
    if (level === 'foundational') {
      const perA = rng.int(tier === 'KS3' ? 8 : 12, 40);
      const perB = perA + rng.int(2, tier === 'KS3' ? 6 : 12);
      const same = rng.int(4, 12);
      v.plan = { ...v.plan, perA, perB, same, fee: (perB - perA) * same, ask: rng.int(2, 12) };
      ensure(v.plan.ask !== same, 'ask about a different month');
      return v;
    }
    const friendly = calc === 'non-calc' || tier === 'KS3';
    if (level === 'stretch') {
      // Build the payments first, then choose a k that gives a whole-pound normal price.
      v.months = rng.pick([6, 10, 12, 18, 24]);
      v.monthly = friendly ? rng.step(10, 120, 5) : rng.int(8, 120);
      v.deposit = friendly ? rng.step(50, 600, 10) : rng.int(50, 600);
      const X = v.deposit + v.months * v.monthly;
      ensure(X >= item.lo * 0.5 && X <= item.hi, 'total out of range for this item');
      const ks = rng.shuffle(friendly ? [5, 10, 15, 20, 25, 30, 35, 40, 45] : Array.from({ length: 39 }, (_, i) => i + 6));
      const k = ks.find((kk) => (X * 100) % (100 - kk) === 0);
      ensure(k !== undefined, 'no k gives a whole normal price');
      v.k = k;
      v.P = (X * 100) / (100 - k);
      return v;
    }
    v.k = friendly ? rng.step(5, 45, 5) : rng.int(6, 44);
    // Price paid X: a whole number of pounds that gives whole-pound normal prices.
    const kq = Q.of(100 - v.k, 100);
    let unit = Number(kq.n); // X must be a multiple of the numerator of (1 − k/100)
    if (level === 'core') {
      v.f = rng.pick(FRACTIONS);
      unit = lcmInt(unit, Number(Q.of(1).sub(v.f).n));
    }
    const lo = Math.ceil((item.lo * 0.6) / unit);
    const hi = Math.floor((item.hi * 0.9) / unit);
    ensure(hi >= lo, 'no price fits');
    const X = rng.int(lo, hi) * unit;
    if (calc === 'non-calc') ensure(X % 5 === 0 || X % 3 === 0, 'keep prices friendly');
    v.P = Q.of(X).div(kq).toInt();
    v.R = Q.of(X).div(Q.of(1).sub(v.f)).toInt();
    ensure(v.R !== v.P, 'normal prices must differ');
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'H') return v.level === 'foundational' || paidH(v).isInt() ? p : ['A pays a non-whole amount'];
    if (v.level === 'foundational') {
      if (v.plan.fee <= 0 || v.plan.perB <= v.plan.perA) p.push('plan B must cost more per month');
      return p;
    }
    if (!paidA(v).isInt()) p.push('A pays a non-whole amount');
    if (v.k <= 0 || v.k >= 100) p.push('k out of range');
    if (v.level === 'core' && !Q.of(v.R).mul(Q.of(1).sub(v.f)).eq(paidA(v))) p.push('prices do not match');
    if (v.level === 'stretch' && v.deposit + v.months * v.monthly !== paidA(v).toInt()) p.push('payments do not match');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      const { what, fee, perA, perB, ask } = v.plan;
      return {
        stem: [
          ...lines(`${v.a} is choosing between two plans for a ${what}.`),
          box(`Plan A: joining fee ${money(fee * 100)}, then ${money(perA * 100)} each month`),
          box(`Plan B: no joining fee, ${money(perB * 100)} each month`),
        ],
        parts: [
          part('a', 2, text(`Work out the total cost of Plan A for ${ask} months.`)),
          part('b', 2, text(`After how many months will the total cost of Plan A be the same as the total cost of Plan B?`)),
        ],
      };
    }
    const offerA = box(`${possessive(v.a)} ${v.item.noun}`, `Normal price ${money(v.P * 100)}`, 'Special offer: $k$% off the normal price');
    const offerB =
      v.level === 'core'
        ? box(`${possessive(v.b)} ${v.item.noun}`, `Normal price ${money(v.R * 100)}`, `Special offer: ${frac(v.f)} off the normal price`)
        : box(`${possessive(v.b)} ${v.item.noun}`, `Deposit of ${money(v.deposit * 100)}`, `plus ${v.months} monthly payments of ${money(v.monthly * 100)}`);
    const intro = v.level === 'core' ? `${v.a} and ${v.b} each pay for a ${v.item.noun} at a special offer price.` : `${v.a} and ${v.b} each pay for a ${v.item.noun}.`;
    return {
      stem: [text(intro), offerA, offerB, text(`The amount that ${v.a} pays is the same as the amount that ${v.b} pays.`)],
      parts: [single(4, text('Work out the value of $k$'))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v);
    if (v.level === 'foundational') {
      const { fee, perA, ask, same } = v.plan;
      return [{ text: money((fee + perA * ask) * 100) }, { text: `${same} months` }];
    }
    return [{ text: `$k$ = ${v.k}` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      const { fee, perA, perB, ask, same } = v.plan;
      return [
        [
          step('M1', `${money(fee * 100)} + ${ask} ${TIMES} ${money(perA * 100)}`, 'Pay the joining fee once, plus the monthly cost for every month.'),
          step('A1', `= ${money((fee + perA * ask) * 100)}`, 'Include the £ sign.'),
        ],
        [
          step('M1', `Plan B costs ${money((perB - perA) * 100)} more each month; ${money(fee * 100)} ${DIV} ${money((perB - perA) * 100)}`, 'Plan B catches up by the difference every month, until it has made up the joining fee. (A table of totals works too.)'),
          step('A1', `${same} months`, `Check: Plan A ${money((fee + perA * same) * 100)}, Plan B ${money(perB * same * 100)}`),
        ],
      ];
    }
    const X = paidA(v).toInt();
    const first =
      v.level === 'core'
        ? step('P1', `${frac(v.f)} of ${money(v.R * 100)} = ${money(v.f.mul(v.R).mul(100).toInt())}, so ${v.b} pays ${money(v.R * 100)} ${MINUS} ${money(v.f.mul(v.R).mul(100).toInt())} = ${money(X * 100)}`, `Work out what ${v.b} actually pays.`)
        : step('P1', `${money(v.deposit * 100)} + ${v.months} ${TIMES} ${money(v.monthly * 100)} = ${money(X * 100)}`, `${v.b} pays the deposit plus all of the monthly payments.`);
    return [
      [
        first,
        step('P1', `${money(v.P * 100)} ${MINUS} ${money(X * 100)} = ${money((v.P - X) * 100)} off`, `So ${v.a} must also pay ${money(X * 100)}. Find how much was taken off.`),
        step('P1', `${money((v.P - X) * 100)} ${DIV} ${money(v.P * 100)} ${TIMES} 100`, 'Write the reduction as a percentage of the normal price.'),
        step('A1', `$k$ = ${v.k}`, `Check: ${v.k}% off ${money(v.P * 100)} gives ${money(X * 100)}`),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      // Brute force: first month where the totals are equal.
      const { fee, perA, perB } = v.plan;
      let m = 1;
      while (fee + perA * m !== perB * m && m < 100) m++;
      if (answers[1].text !== `${m} months`) p.push('months');
      return p;
    }
    const bPays = v.level === 'core' ? Q.of(v.R).sub(v.f.mul(v.R)) : Q.of(v.deposit + v.months * v.monthly);
    // Solve P(1 − k/100) = bPays for k.
    const k = Q.of(1).sub(bPays.div(v.P)).mul(100);
    if (!k.eq(v.k)) p.push(`k recomputed as ${k}`);
    if (answers[0].text !== `$k$ = ${k.toString()}`) p.push('answer text');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? `H|${v.j}` : ''}|${v.k}|${v.P}|${v.R}|${v.f}|${v.deposit}|${v.monthly}|${JSON.stringify(v.plan)}`,
});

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
const pd = (n: number) => dec(Q.of(n, 100)); // 85 → 0.85

/** What A pays at Higher: k% off then j% off (core), or k% off (stretch). */
const paidH = (v: V) => Q.of(v.P).mul(Q.of(100 - v.k, 100)).mul(Q.of(100 - v.j, 100));
/** What B pays at Higher stretch: 2k% off R. */
const paidB2 = (v: V) => Q.of(v.R).mul(Q.of(100 - 2 * v.k, 100));

function higher(rng: Rng, v: V, nice: boolean): V {
  const item = v.item;
  if (v.level === 'foundational') {
    // Plan A has a joining fee; when is it CHEAPER than Plan B? An inequality.
    const perA = rng.int(12, 40);
    const perB = perA + rng.int(3, 12);
    const fee = rng.step(30, 200, 5);
    ensure(fee / (perB - perA) >= 3 && fee / (perB - perA) <= 30, 'a sensible number of months');
    return { ...v, plan: { ...v.plan, perA, perB, fee, same: 0, ask: 0 } };
  }
  if (v.level === 'core') {
    // k% off, then a further j% off, costs the same as f off R.
    const k = nice ? rng.step(10, 40, 5) : rng.int(6, 40);
    const j = rng.pick([5, 10, 20, 25]);
    const f = rng.pick(FRACTIONS);
    const unitP = Number(Q.of(10000, (100 - k) * (100 - j)).n); // P must be a multiple of this for whole pounds
    ensure(item.hi >= item.lo + unitP, 'a whole-pound price fits');
    const P = rng.int(Math.ceil(item.lo / unitP), Math.floor(item.hi / unitP)) * unitP;
    const vv = { ...v, k, j, P, f };
    const X = paidH(vv);
    ensure(X.isInt(), 'a whole number of pounds');
    const R = X.div(Q.of(1).sub(f));
    ensure(R.isInt() && R.toInt() !== P, 'a whole, different normal price for B');
    return { ...vv, R: R.toInt() };
  }
  // k% off P costs the same as 2k% off R.
  const k = nice ? rng.step(5, 30, 5) : rng.int(4, 32);
  const unit = lcmInt(Number(Q.of(100 - 2 * k, 100 - k).n), Number(Q.of(100, 100 - k).n));
  ensure(item.hi >= item.lo + unit, 'a whole-pound price fits');
  const P = rng.int(Math.ceil(item.lo / unit), Math.floor(item.hi / unit)) * unit;
  const R = Q.of(P * (100 - k), 100 - 2 * k);
  ensure(R.isInt() && R.toInt() <= item.hi * 1.6, 'a whole normal price');
  ensure(Q.of(P * (100 - k), 100).isInt(), 'whole pounds paid');
  return { ...v, k, P, R: R.toInt() };
}

function renderH(v: V) {
  if (v.level === 'foundational') {
    const { what, fee, perA, perB } = v.plan;
    return {
      stem: [
        ...lines(`${v.a} is choosing between two plans for a ${what}.`),
        box(`Plan A: joining fee ${money(fee * 100)}, then ${money(perA * 100)} each month`),
        box(`Plan B: no joining fee, ${money(perB * 100)} each month`),
      ],
      parts: [
        part('a', 1, text('Write an expression for the total cost, in pounds, of Plan A for $m$ months.')),
        part('b', 3, text(`${v.a} says, “Plan A will be cheaper than Plan B if I keep it for long enough.”`), text(`Work out the least number of whole months for which Plan A is cheaper than Plan B.`)),
      ],
    };
  }
  if (v.level === 'core') {
    const offerA = box(`${possessive(v.a)} ${v.item.noun}`, `Normal price ${money(v.P * 100)}`, 'Sale: $k$% off the normal price', `Today only: a further ${v.j}% off the sale price`);
    const offerB = box(`${possessive(v.b)} ${v.item.noun}`, `Normal price ${money(v.R * 100)}`, `Special offer: ${frac(v.f)} off the normal price`);
    return {
      stem: [text(`${v.a} and ${v.b} each buy a ${v.item.noun}.`), offerA, offerB, text(`The amount that ${v.a} pays is the same as the amount that ${v.b} pays.`)],
      parts: [single(4, text('Work out the value of $k$'))],
    };
  }
  const offerA = box(`${possessive(v.a)} ${v.item.noun}`, `Normal price ${money(v.P * 100)}`, 'Special offer: $k$% off the normal price');
  const offerB = box(`${possessive(v.b)} ${v.item.noun}`, `Normal price ${money(v.R * 100)}`, 'Special offer: $2k$% off the normal price');
  return {
    stem: [text(`${v.a} and ${v.b} each buy a ${v.item.noun}.`), offerA, offerB, text(`The amount that ${v.a} pays is the same as the amount that ${v.b} pays.`)],
    parts: [single(4, text('Work out the value of $k$'), text('You must show your working.'))],
  };
}

const leastMonths = (v: V) => Math.floor(v.plan.fee / (v.plan.perB - v.plan.perA)) + 1;

function answerH(v: V) {
  if (v.level === 'foundational') return [{ text: `$${v.plan.fee} + ${v.plan.perA}m$` }, { text: `${leastMonths(v)} months` }];
  return [{ text: `$k$ = ${v.k}` }];
}

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const { fee, perA, perB } = v.plan;
    const n = leastMonths(v);
    const exact = fee % (perB - perA) === 0;
    return [
      [step('B1', `$${fee} + ${perA}m$`, 'The fee once, plus the monthly cost $m$ times.')],
      [
        step('M1', `$${fee} + ${perA}m < ${perB}m$`, 'Plan A cheaper: its cost is LESS than the cost of Plan B.'),
        step('M1', `$${fee} < ${perB - perA}m$, so $m > ${exact ? fee / (perB - perA) : `\\frac{${fee}}{${perB - perA}}`}$`, `Take ${perA}m from both sides, then divide by ${perB - perA}.`),
        step('A1', `${n} months`, exact ? `After exactly ${fee / (perB - perA)} months they cost the same, so one more month is needed.` : `The next whole number. Check: ${n} months costs ${money((fee + perA * n) * 100)} on Plan A and ${money(perB * n * 100)} on Plan B.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const X = paidH(v).toInt();
    const afterK = Q.of(X).div(Q.of(100 - v.j, 100));
    return [
      [
        step('P1', `${frac(v.f)} of ${money(v.R * 100)} = ${money(v.f.mul(v.R).mul(100).toInt())}, so ${v.b} pays ${money(X * 100)}`, `Work out what ${v.b} pays: ${v.a} pays the same.`),
        step('P1', `${money(X * 100)} ${DIV} ${pd(100 - v.j)} = ${money(afterK.mul(100).toInt())}`, `${money(X * 100)} is the sale price after a further ${v.j}% off, so divide by ${pd(100 - v.j)} to get the sale price.`),
        step('P1', `${money(afterK.mul(100).toInt())} ${DIV} ${money(v.P * 100)} = ${dec(afterK.div(v.P))}`, 'The sale price as a fraction of the normal price.'),
        step('A1', `$k$ = ${v.k}`, `${dec(afterK.div(v.P))} is ${100 - v.k}% of the normal price, so ${v.k}% off. (Not ${v.k + v.j}%: the two reductions do not add.)`),
      ],
    ];
  }
  return [
    [
      step('M1', `$${v.P}(1 - \\frac{k}{100}) = ${v.R}(1 - \\frac{2k}{100})$`, 'Write what each person pays and make them equal.'),
      step('M1', `$${v.P * 100} - ${v.P}k = ${v.R * 100} - ${2 * v.R}k$`, 'Multiply both sides by 100 and expand.'),
      step('M1', `$${2 * v.R - v.P}k = ${(v.R - v.P) * 100}$`, 'Collect the $k$ terms on one side and the numbers on the other.'),
      step('A1', `$k$ = ${v.k}`, `Check: ${v.k}% off ${money(v.P * 100)} and ${2 * v.k}% off ${money(v.R * 100)} both give ${money(paidB2(v).mul(100).toInt())}`),
    ],
  ];
}

function checkH(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  if (v.level === 'foundational') {
    // Month by month: the first month where Plan A costs less.
    const { fee, perA, perB } = v.plan;
    let m = 1;
    while (fee + perA * m >= perB * m) m++;
    if (answers[1].text !== `${m} months`) p.push('months');
    return p;
  }
  // Try every whole k from 1 to 49.
  const ks: number[] = [];
  for (let k = 1; k < 50; k++) {
    const a = Q.of(v.P).mul(100 - k).mul(v.level === 'core' ? 100 - v.j : 100);
    const b = v.level === 'core' ? Q.of(v.R).sub(v.f.mul(v.R)).mul(10000) : Q.of(v.R).mul(100 - 2 * k).mul(100);
    if (a.eq(b)) ks.push(k);
  }
  if (ks.length !== 1 || answers[0].text !== `$k$ = ${ks[0]}`) p.push(`k by search ${ks}`);
  return p;
}
