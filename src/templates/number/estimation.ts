import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, int, money } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Estimating by rounding each number to 1 significant figure: a calculation
 * (Practice), an estimate in context with "overestimate or underestimate?"
 * (Apply), and using an estimate to make a decision (Extend).
 * check() rounds with its own digit-by-digit method and, for the decision,
 * confirms the exact cost agrees with the estimate.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  // All values in hundredths, so 3.87 is 387.
  a: number;
  b: number;
  c: number;
  budget: number; // pounds (stretch); H stretch: minutes
  claim?: number; // KS3 core: a wrong answer to check
  n?: [number, number]; // KS3 stretch: how many of each item…
  p?: [number, number]; // …and the price of each, in pence
}

const CORE: { intro: () => string; thing: string; ask: string }[] = [
  { intro: () => 'A cinema sells {a} tickets in one day.', thing: 'Each ticket costs {b}', ask: 'the total amount paid for the tickets' },
  { intro: () => 'A club sells {a} programmes at a football match.', thing: 'Each programme costs {b}', ask: 'the total amount paid for the programmes' },
  { intro: () => 'A café sells {a} sandwiches in one week.', thing: 'Each sandwich costs {b}', ask: 'the total amount paid for the sandwiches' },
  { intro: () => 'A ferry carries {a} cars in one day.', thing: 'The charge for each car is {b}', ask: 'the total amount charged for the cars' },
];
const FLOORS = ['a rectangular patio', 'a rectangular kitchen floor', 'a rectangular lawn', 'a rectangular hall floor'];
const COVER = ['paving', 'tiles', 'turf', 'carpet'];

/** Round a positive number of hundredths to 1 significant figure (still in hundredths). */
function oneSf(h: number): number {
  let unit = 1;
  while (h / unit >= 10) unit *= 10;
  return Math.round(h / unit) * unit;
}
const show = (h: number) => dec(Q.of(h, 100));
const r = (h: number) => Q.of(oneSf(h), 100);
const estimate = (v: V) => (v.level === 'foundational' ? r(v.a).mul(r(v.b)).div(r(v.c)) : v.level === 'core' ? r(v.a).mul(r(v.b)) : r(v.a).mul(r(v.b)).mul(r(v.c)));
const exact = (v: V) => Q.of(v.a, 100).mul(Q.of(v.b, 100)).mul(Q.of(v.c, 100));
const up = (h: number) => oneSf(h) > h;

export default defineTemplate<V>({
  id: 'num-estimation',
  title: 'Estimating by rounding',
  strand: 'Number',
  subtopic: 'Bounds & accuracy',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    const [name] = names(rng, 1);
    const off = (lo: number, hi: number) => rng.int(lo, hi) * rng.pick([1, -1]);
    const base = { level, tier, name, ctx: 0, budget: 0 };
    if (tier === 'KS3' || tier === 'H') return (tier === 'KS3' ? ks3 : higher).generate(rng, { ...base, a: 0, b: 0, c: 0 });
    if (level === 'foundational') {
      const a = rng.int(2, 9) * 1000 + off(1, 49) * 10;
      const b = rng.int(2, 9) * 100 + off(3, 45);
      const [c0, lo, hi] = rng.pick([[50, 1, 4], [20, 1, 3], [200, 8, 24], [500, 8, 45]]); // KS3 and H have their own versions above
      const v = { ...base, a, b, c: c0 + off(lo, hi) };
      ensure(b % 10 !== 0 && estimate(v).isInt() && estimate(v).toInt() >= 10, 'a whole-number estimate');
      return v;
    }
    if (level === 'core') {
      const dir = rng.pick([1, -1]);
      const a = (rng.int(2, 9) * 100 + dir * rng.int(4, 45)) * 100;
      const b = rng.int(2, 9) * 100 + dir * rng.int(5, 45);
      ensure(b % 10 !== 0, 'a price in pounds and pence');
      return { ...base, ctx: rng.int(0, CORE.length - 1), a, b, c: 0 };
    }
    // Length × width × price per square metre against a budget.
    const a = rng.int(3, 9) * 100 + off(1, 4) * 10;
    const b = rng.int(2, 6) * 100 + off(1, 4) * 10;
    const c = rng.int(1, 4) * 1000 + off(5, 45) * 10 + rng.pick([0, 5]);
    const v = { ...base, ctx: rng.int(0, FLOORS.length - 1), a, b, c };
    const est = estimate(v).toInt();
    const budget = Math.round((est * (1 + rng.pick([-1, 1]) * rng.pick([0.12, 0.15, 0.2, 0.25]))) / 10) * 10;
    ensure(a > b && Math.abs(budget - est) >= 0.1 * est, 'a clear decision');
    // The exact cost must lead to the same decision, comfortably.
    const real = exact(v).toNumber();
    ensure(real < budget === est < budget && Math.abs(real - budget) >= 0.05 * budget, 'the estimate and the exact cost agree');
    return { ...v, budget };
  },

  validate(v) {
    if (v.tier === 'KS3' && v.level === 'stretch') return v.n!.every((x) => x > 0) ? [] : ['positive values'];
    return v.a > 0 && v.b > 0 ? [] : ['positive values'];
  },

  render(v) {
    const alt = version(v);
    if (alt) return alt.render(v);
    if (v.level === 'foundational') {
      return { stem: [], parts: [single(3, text(`Work out an estimate for the value of  $\\dfrac{${show(v.a)} \\times ${show(v.b)}}{${show(v.c)}}$`))] };
    }
    if (v.level === 'core') {
      const c = CORE[v.ctx];
      const fill = (s: string) => s.replace('{a}', int(v.a / 100)).replace('{b}', money(v.b, true));
      return {
        stem: [text(fill(c.intro())), text(fill(c.thing))],
        parts: [part('a', 2, text(`Work out an estimate for ${c.ask}.`)), part('b', 1, text('Is your answer to part (a) an underestimate or an overestimate?'), text('Give a reason for your answer.'))],
      };
    }
    return {
      stem: [
        text(`${v.name} is going to cover ${FLOORS[v.ctx]} with ${COVER[v.ctx]}.`),
        text(`The ${FLOORS[v.ctx].replace('a rectangular ', '')} is ${show(v.a)} m long and ${show(v.b)} m wide.`),
        text(`The ${COVER[v.ctx]} costs ${money(v.c, true)} per square metre.`),
        text(`${v.name} has ${money(v.budget * 100)} to spend.`),
      ],
      parts: [single(4, text(`By estimating, decide whether ${v.name} is likely to have enough money.`), text('You must show all your working.'))],
    };
  },

  answer(v) {
    const alt = version(v);
    if (alt) return alt.answer(v);
    if (v.level === 'foundational') return [{ text: int(estimate(v).toInt()) }];
    if (v.level === 'core') {
      return [{ text: money(estimate(v).mul(100).toInt()) }, { text: `${up(v.a) ? 'Overestimate' : 'Underestimate'}, because both numbers were rounded ${up(v.a) ? 'up' : 'down'}` }];
    }
    const est = estimate(v).toInt();
    return [{ text: `${est < v.budget ? 'Yes' : 'No'}, the estimated cost is ${money(est * 100)}, which is ${est < v.budget ? 'less' : 'more'} than ${money(v.budget * 100)}` }];
  },

  markScheme(v) {
    const alt = version(v);
    if (alt) return alt.markScheme(v);
    const R = (h: number) => show(oneSf(h));
    if (v.level === 'foundational') {
      const topv = r(v.a).mul(r(v.b));
      return [
        [
          step('M1', `${R(v.a)} or ${R(v.b)} or ${R(v.c)}`, 'Round each number to 1 significant figure.'),
          step('M1', `$\\dfrac{${R(v.a)} \\times ${R(v.b)}}{${R(v.c)}} = \\dfrac{${dec(topv)}}{${R(v.c)}}$`, 'Use all three rounded values.'),
          step('A1', int(estimate(v).toInt()), oneSf(v.c) < 100 ? `Dividing by ${R(v.c)} is the same as multiplying by ${dec(Q.of(100, oneSf(v.c)))}.` : 'Now divide.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const tot = estimate(v);
      const calc = `${R(v.a)} ${TIMES} ${R(v.b)}`;
      return [
        [step('M1', calc, `Round to 1 significant figure: ${int(v.a / 100)} is about ${R(v.a)}, and ${money(v.b, true)} is about £${R(v.b)}.`), step('A1', money(tot.mul(100).toInt()), 'An estimate uses the rounded values, not the exact ones.')],
        [step('C1', `${up(v.a) ? 'Overestimate' : 'Underestimate'}, because both numbers were rounded ${up(v.a) ? 'up' : 'down'}`, 'Say which way you rounded. Just writing the word is not enough for the mark.')],
      ];
    }
    const est = estimate(v).toInt();
    const areaEst = r(v.a).mul(r(v.b)).toInt();
    return [
      [
        step('M1', `${R(v.a)}, ${R(v.b)} and ${R(v.c)}`, 'Round each number to 1 significant figure.'),
        step('M1', `${R(v.a)} ${TIMES} ${R(v.b)} = ${areaEst} m²`, 'Estimate the area: length × width.'),
        step('M1', `${areaEst} ${TIMES} ${R(v.c)} = ${int(est)}`, 'Estimate the cost: area × cost per square metre.'),
        step('C1', `${est < v.budget ? 'Yes' : 'No'}, ${money(est * 100)} is ${est < v.budget ? 'less' : 'more'} than ${money(v.budget * 100)}`, 'Give a decision AND the figures you compared.'),
      ],
    ];
  },

  check(v, answers) {
    const alt = version(v);
    if (alt) return alt.check(v, answers);
    // Round each value with JavaScript's own significant-figure rounding.
    const sf = (h: number) => Number((h / 100).toPrecision(1));
    const near = (x: number, y: number) => Math.abs(x - y) < 1e-6;
    const first = Number(answers[0].text.replace(/[^\d.]/g, ''));
    if (v.level === 'foundational') return near(first, (sf(v.a) * sf(v.b)) / sf(v.c)) ? [] : ['estimate'];
    if (v.level === 'core') {
      const want = sf(v.a) * sf(v.b);
      const dirs = [sf(v.a) > v.a / 100, sf(v.b) > v.b / 100];
      if (dirs[0] !== dirs[1]) return ['mixed rounding'];
      return near(first, want) && answers[1].text.startsWith(dirs[0] ? 'Over' : 'Under') ? [] : ['estimate or direction'];
    }
    const est = sf(v.a) * sf(v.b) * sf(v.c);
    const real = (v.a * v.b * v.c) / 1e6;
    const yes = answers[0].text.startsWith('Yes');
    return yes === est < v.budget && yes === real < v.budget && answers[0].text.includes(money(Math.round(est) * 100)) ? [] : ['decision'];
  },

  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.budget}` + (version(v) ? `|${v.tier}|${v.claim}|${v.n}|${v.p}` : ''),
});

/** A tier's own version of the question (KS3 and Higher); Foundation uses the code above. */
interface Version {
  generate(rng: Rng, base: V): V;
  render(v: V): QuestionContent;
  answer(v: V): PartAnswer[];
  markScheme(v: V): MarkStep[][];
  check(v: V, answers: PartAnswer[]): string[];
}
const version = (v: V): Version | null => (v.tier === 'KS3' ? ks3 : v.tier === 'H' ? higher : null);

/** A value in hundredths that rounds to `r` (hundredths) at 1 s.f., with 2 or 3 significant figures. */
function near(rng: Rng, r: number, dir: number): number {
  let unit = 1;
  while (r / unit >= 10) unit *= 10;
  const out = r + dir * (unit >= 100 ? rng.int(1, 4) * (unit / 10) + rng.int(1, 9) * (unit / 100) : rng.int(1, 4));
  ensure(oneSf(out) === r, 'rounds back to the chosen value');
  return out;
}
const sign = (rng: Rng) => rng.pick([1, -1]);
const SHOP = [
  { intro: '{name} is buying food for a picnic.', items: ['sandwiches', 'drinks'] },
  { intro: '{name} is buying things for a class party.', items: ['packets of crisps', 'cartons of juice'] },
  { intro: '{name} is buying stationery.', items: ['notebooks', 'pens'] },
];

/**
 * KS3: rounding to 1 significant figure, then estimating a product (Practice),
 * checking someone's calculation with an estimate (Apply), and an estimated shopping
 * bill against a budget (Extend).
 */
const ks3: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      const a = (rng.int(2, 9) * 100 + rng.int(5, 45) * sign(rng)) * 100;
      const b = rng.int(2, 9) * 100 + rng.int(3, 45) * sign(rng);
      ensure(b % 10 !== 0 && (a / 100) % 10 !== 0, 'numbers that need rounding');
      return { ...base, a, b };
    }
    if (base.level === 'core') {
      const a = (rng.int(2, 9) * 10 + rng.int(1, 4) * sign(rng)) * 100;
      const b = (rng.int(2, 9) * 100 + rng.int(5, 45) * sign(rng)) * 100;
      ensure((b / 100) % 10 !== 0, 'numbers that need rounding');
      const exactProduct = (a / 100) * (b / 100);
      // The claim drops a digit (or adds one): an order-of-magnitude slip.
      const claim = rng.chance(0.5) ? Math.round(exactProduct / 10) : exactProduct * 10 + rng.int(1, 9);
      return { ...base, a, b, claim, ctx: 0 };
    }
    const n: [number, number] = [rng.int(12, 38), rng.int(12, 38)];
    const p: [number, number] = [rng.int(2, 9) * 100 + rng.int(5, 45) * sign(rng), rng.int(3, 9) * 10 + rng.int(1, 4) * sign(rng)];
    ensure(n.every((x) => x % 10 !== 0) && p[0] % 10 !== 0, 'values that need rounding');
    const est = (oneSf(n[0] * 100) * oneSf(p[0])) / 10000 + (oneSf(n[1] * 100) * oneSf(p[1])) / 10000; // pounds
    const exact = (n[0] * p[0] + n[1] * p[1]) / 100;
    const budget = Math.round((est * (1 + sign(rng) * rng.pick([0.15, 0.2, 0.25]))) / 5) * 5;
    ensure(Math.abs(budget - est) >= 0.1 * est && exact < budget === est < budget && Math.abs(exact - budget) >= 0.05 * budget, 'the estimate and the exact cost agree');
    return { ...base, n, p, budget, ctx: rng.int(0, SHOP.length - 1) };
  },
  render(v) {
    if (v.level === 'foundational') {
      return { stem: [], parts: [part('a', 1, text(`Round ${int(v.a / 100)} to 1 significant figure.`)), part('b', 2, text(`Work out an estimate for the value of  $${int(v.a / 100)} \\times ${show(v.b)}$`))] };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`${v.name} works out  $${int(v.a / 100)} \\times ${int(v.b / 100)}$`), text(`${v.name} gets the answer ${int(v.claim!)}`)],
        parts: [single(3, text(`Use estimation to show that ${v.name}’s answer must be wrong.`))],
      };
    }
    const sh = SHOP[v.ctx];
    return {
      stem: [
        text(sh.intro.replace('{name}', v.name)),
        text(`${v.name} buys ${v.n![0]} ${sh.items[0]} at ${money(v.p![0], true)} each and ${v.n![1]} ${sh.items[1]} at ${v.p![1]}p each.`),
        text(`${v.name} has ${money(v.budget * 100)} to spend.`),
      ],
      parts: [single(4, text(`By estimating, decide whether ${v.name} has enough money.`), text('You must show all your working.'))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') return [{ text: int(oneSf(v.a) / 100) }, { text: int(r(v.a).mul(r(v.b)).toInt()) }];
    if (v.level === 'core') {
      const est = r(v.a).mul(r(v.b)).toInt();
      return [{ text: `The estimate is ${int(est)}, so ${int(v.claim!)} is far too ${v.claim! < est ? 'small' : 'big'}` }];
    }
    const est = shopEstimate(v);
    return [{ text: `${est < v.budget ? 'Yes' : 'No'}, the estimated cost is ${money(est * 100)}, which is ${est < v.budget ? 'less' : 'more'} than ${money(v.budget * 100)}` }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      return [
        [step('B1', int(oneSf(v.a) / 100), 'Look at the second digit to decide whether to round up or down.')],
        [step('M1', `${int(oneSf(v.a) / 100)} ${TIMES} ${show(oneSf(v.b))}`, 'Round both numbers to 1 significant figure.'), step('A1', int(r(v.a).mul(r(v.b)).toInt()), 'Multiply the rounded numbers.')],
      ];
    }
    if (v.level === 'core') {
      const est = r(v.a).mul(r(v.b)).toInt();
      return [
        [
          step('M1', `${int(oneSf(v.a) / 100)} and ${int(oneSf(v.b) / 100)}`, 'Round each number to 1 significant figure.'),
          step('A1', `${int(oneSf(v.a) / 100)} ${TIMES} ${int(oneSf(v.b) / 100)} = ${int(est)}`, 'Multiply the rounded numbers.'),
          step('C1', `${int(v.claim!)} is nowhere near ${int(est)}`, `The answer should be about ${int(est)}: ${v.name}’s answer is about ten times too ${v.claim! < est ? 'small' : 'big'}.`),
        ],
      ];
    }
    const sh = SHOP[v.ctx];
    const [n1, n2] = v.n!.map((x) => int(oneSf(x * 100) / 100));
    const [p1, p2] = [`£${show(oneSf(v.p![0]))}`, `${oneSf(v.p![1])}p`];
    const c1 = (oneSf(v.n![0] * 100) * oneSf(v.p![0])) / 10000;
    const c2 = (oneSf(v.n![1] * 100) * oneSf(v.p![1])) / 10000;
    const est = shopEstimate(v);
    return [
      [
        step('M1', `${n1}, ${p1}, ${n2} and ${p2}`, 'Round each number to 1 significant figure.'),
        step('M1', `${n1} ${TIMES} ${p1} = ${money(c1 * 100)}, ${n2} ${TIMES} ${p2} = ${money(c2 * 100)}`, `Estimate the cost of the ${sh.items[0]} and of the ${sh.items[1]}.`),
        step('M1', `${money(c1 * 100)} + ${money(c2 * 100)} = ${money(est * 100)}`, 'Add to estimate the total.'),
        step('C1', `${est < v.budget ? 'Yes' : 'No'}, ${money(est * 100)} is ${est < v.budget ? 'less' : 'more'} than ${money(v.budget * 100)}`, 'Give a decision AND the figures you compared.'),
      ],
    ];
  },
  check(v, answers) {
    // Round with JavaScript's own significant-figure rounding.
    const sf = (x: number) => Number(x.toPrecision(1));
    const lead = (t: string) => Number(t.replace(/[^\d.]/g, ''));
    if (v.level === 'foundational') return lead(answers[0].text) === sf(v.a / 100) && Math.abs(lead(answers[1].text) - sf(v.a / 100) * sf(v.b / 100)) < 1e-9 ? [] : ['estimate'];
    if (v.level === 'core') {
      const est = sf(v.a / 100) * sf(v.b / 100);
      const exact = (v.a / 100) * (v.b / 100);
      const ratio = v.claim! / exact;
      return answers[0].text.includes(int(est)) && (ratio < 0.2 || ratio > 5) && answers[0].text.endsWith(v.claim! < est ? 'small' : 'big') ? [] : ['claim'];
    }
    const est = sf(v.n![0]) * sf(v.p![0] / 100) + sf(v.n![1]) * sf(v.p![1] / 100);
    const real = (v.n![0] * v.p![0] + v.n![1] * v.p![1]) / 100;
    const yes = answers[0].text.startsWith('Yes');
    return yes === est < v.budget && yes === real < v.budget && answers[0].text.includes(money(Math.round(est * 100))) ? [] : ['decision'];
  },
};
const shopEstimate = (v: V) => (oneSf(v.n![0] * 100) * oneSf(v.p![0]) + oneSf(v.n![1] * 100) * oneSf(v.p![1])) / 10000;

/** Estimated time to fill the tank, in minutes: 3 × r² × h ÷ rate. */
const tankEstimate = (v: V) => Q.of(3).mul(r(v.a)).mul(r(v.a)).mul(r(v.b)).div(r(v.c));
const fuelEstimate = (v: V) => r(v.a).div(r(v.b)).mul(r(v.c));

/**
 * Higher: estimating a square root of a fraction (Practice), a cost that divides
 * by a rounded value, so the over/under reasoning has to think about the divisor
 * (Apply), and using π ≈ 3 to estimate a cylinder's volume and decide whether it
 * fills in time (Extend).
 */
const higher: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      // Rounded values (hundredths) whose a × b ÷ c is a square number.
      const options: [number, number, number][] = [];
      for (const ra of [2000, 3000, 4000, 5000, 6000, 8000, 20000, 30000, 40000, 50000])
        for (const rb of [200, 300, 400, 500, 600, 800, 900])
          for (const rc of [20, 30, 40, 50, 80, 200, 300, 400, 500, 800]) {
            const val = Q.of(ra * rb, rc * 100);
            if (val.isInt() && val.toInt() >= 16 && val.toInt() <= 10000 && Number.isInteger(Math.sqrt(val.toInt()))) options.push([ra, rb, rc]);
          }
      const [ra, rb, rc] = rng.pick(options);
      return { ...base, a: near(rng, ra, sign(rng)), b: near(rng, rb, sign(rng)), c: near(rng, rc, sign(rng)) };
    }
    if (base.level === 'core') {
      const options: [number, number][] = [];
      for (const rd of [200, 300, 400, 500, 600, 800, 900]) for (const re of [4, 5, 6, 8, 10]) if (rd % re === 0) options.push([rd, re]);
      const [rd, re] = rng.pick(options);
      const dir = sign(rng); // +1: everything pushes the estimate up
      const d = rd * 100 - dir * rng.int(4, 45) * 100;
      const e = re * 100 + dir * rng.int(1, re === 10 ? 4 : 4) * 10 + dir * rng.int(0, 9);
      const c = dir > 0 ? rng.int(150, 190) : rng.int(110, 145);
      ensure(oneSf(d) === rd * 100 && oneSf(e) === re * 100 && e % 10 !== 0 && c % 10 !== 0, 'values round to the chosen ones');
      return { ...base, a: d, b: e, c, ctx: rng.int(0, 1) };
    }
    const ra = rng.pick([100, 200, 300]);
    const rh = rng.pick([200, 300, 400, 500, 600, 800]);
    const rf = rng.pick([20, 30, 40, 50, 200, 300, 400, 500]);
    const v = { ...base, a: near(rng, ra, sign(rng)), b: near(rng, rh, sign(rng)), c: near(rng, rf, sign(rng)) };
    const est = tankEstimate(v);
    ensure(est.isInt() && est.toInt() >= 10 && est.toInt() <= 600, 'a whole number of minutes');
    const T = Math.round((est.toInt() * (1 + sign(rng) * rng.pick([0.2, 0.25, 0.3]))) / 5) * 5;
    const exact = (Math.PI * (v.a / 100) ** 2 * (v.b / 100)) / (v.c / 100);
    ensure(exact < T === est.toInt() < T && Math.abs(exact - T) >= 0.08 * T, 'the estimate and the exact time agree');
    return { ...v, budget: T };
  },
  render(v) {
    if (v.level === 'foundational') return { stem: [], parts: [single(3, text(`Work out an estimate for the value of  $\\sqrt{\\dfrac{${show(v.a)} \\times ${show(v.b)}}{${show(v.c)}}}$`))] };
    if (v.level === 'core') {
      const vehicle = v.ctx === 0 ? 'a van' : 'a lorry';
      return {
        stem: [text(`${v.name} drives ${vehicle} ${int(v.a / 100)} miles.`), text(`The ${vehicle.slice(2)} uses 1 litre of fuel for every ${show(v.b)} miles.`), text(`Fuel costs ${money(v.c, true)} per litre.`)],
        parts: [part('a', 3, text('Work out an estimate for the cost of the fuel for the journey.')), part('b', 1, text('Is your answer to part (a) an underestimate or an overestimate?'), text('Give a reason for your answer.'))],
      };
    }
    return {
      stem: [text('A water tank is in the shape of a cylinder.'), text(`The radius of the tank is ${show(v.a)} m and its height is ${show(v.b)} m.`), text(`The empty tank is filled with water at a rate of ${show(v.c)} m³ per minute.`)],
      parts: [single(4, text(`By estimating, decide whether the tank will be full within ${v.budget} minutes.`), text('You must show all your working.'))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') return [{ text: `${Math.sqrt(r(v.a).mul(r(v.b)).div(r(v.c)).toInt())}` }];
    if (v.level === 'core') {
      const over = oneSf(v.a) > v.a;
      return [{ text: money(fuelEstimate(v).mul(100).toInt()) }, { text: over ? 'Overestimate, because the distance and the price were rounded up and the miles per litre was rounded down' : 'Underestimate, because the distance and the price were rounded down and the miles per litre was rounded up' }];
    }
    const est = tankEstimate(v).toInt();
    return [{ text: `${est <= v.budget ? 'Yes' : 'No'}, it takes about ${est} minutes, which is ${est <= v.budget ? 'less' : 'more'} than ${v.budget} minutes` }];
  },
  markScheme(v) {
    const R = (h: number) => show(oneSf(h));
    if (v.level === 'foundational') {
      const inside = r(v.a).mul(r(v.b)).div(r(v.c)).toInt();
      return [
        [
          step('M1', `${R(v.a)}, ${R(v.b)} and ${R(v.c)}`, 'Round each number to 1 significant figure.'),
          step('M1', `$\\dfrac{${R(v.a)} \\times ${R(v.b)}}{${R(v.c)}} = \\dfrac{${dec(r(v.a).mul(r(v.b)))}}{${R(v.c)}} = ${inside}$`, 'Work out the fraction first.'),
          step('A1', `$\\sqrt{${inside}} = ${Math.sqrt(inside)}$`, 'The rounding has been chosen so the square root is exact.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const over = oneSf(v.a) > v.a;
      const litres = r(v.a).div(r(v.b));
      return [
        [
          step('M1', `${R(v.a)}, ${R(v.b)} and £${R(v.c)}`, 'Round each number to 1 significant figure.'),
          step('M1', `${R(v.a)} ${DIV} ${R(v.b)} = ${dec(litres)} litres`, 'Estimate the fuel used: distance ÷ miles per litre.'),
          step('A1', `${dec(litres)} ${TIMES} £${R(v.c)} = ${money(fuelEstimate(v).mul(100).toInt())}`, 'Then multiply by the price per litre.'),
        ],
        [step('C1', over ? 'Overestimate: distance and price rounded up, miles per litre rounded down' : 'Underestimate: distance and price rounded down, miles per litre rounded up', over ? 'Dividing by a smaller number gives a bigger answer, so every rounding makes the estimate bigger.' : 'Dividing by a bigger number gives a smaller answer, so every rounding makes the estimate smaller.')],
      ];
    }
    const vol = Q.of(3).mul(r(v.a)).mul(r(v.a)).mul(r(v.b));
    const est = tankEstimate(v).toInt();
    return [
      [
        step('M1', `π ≈ 3, r ≈ ${R(v.a)}, h ≈ ${R(v.b)}, rate ≈ ${R(v.c)}`, 'Round each number to 1 significant figure.'),
        step('M1', `3 ${TIMES} ${R(v.a)}² ${TIMES} ${R(v.b)} = ${dec(vol)} m³`, 'Volume of a cylinder = πr²h.'),
        step('M1', `${dec(vol)} ${DIV} ${R(v.c)} = ${est} minutes`, 'Time = volume ÷ rate.'),
        step('C1', `${est <= v.budget ? 'Yes' : 'No'}, ${est} minutes is ${est <= v.budget ? 'less' : 'more'} than ${v.budget} minutes`, 'Give a decision AND the figures you compared.'),
      ],
    ];
  },
  check(v, answers) {
    const sf = (x: number) => Number(x.toPrecision(1));
    const lead = (t: string) => Number(t.replace(/[^\d.]/g, ''));
    if (v.level === 'foundational') {
      const inside = (sf(v.a / 100) * sf(v.b / 100)) / sf(v.c / 100);
      const root = Math.round(Math.sqrt(inside));
      return root * root === Math.round(inside) && Math.abs(root * root - inside) < 1e-9 && lead(answers[0].text) === root ? [] : ['root'];
    }
    if (v.level === 'core') {
      const est = (sf(v.a / 100) / sf(v.b / 100)) * sf(v.c / 100);
      const exact = ((v.a / 100) / (v.b / 100)) * (v.c / 100);
      const over = est > exact;
      return Math.abs(lead(answers[0].text) - est) < 1e-9 && answers[1].text.startsWith(over ? 'Over' : 'Under') ? [] : ['estimate or direction'];
    }
    const est = (3 * sf(v.a / 100) ** 2 * sf(v.b / 100)) / sf(v.c / 100);
    const real = (Math.PI * (v.a / 100) ** 2 * (v.b / 100)) / (v.c / 100);
    const yes = answers[0].text.startsWith('Yes');
    return yes === est <= v.budget && yes === real <= v.budget && answers[0].text.includes(`about ${Math.round(est)} minutes`) ? [] : ['decision'];
  },
};
