import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { box, lines, part, single, step, table, text, TIMES, DIV, MINUS } from '../../engine/blocks';
import { dec, ensure, fracTex, hoursMinutes, int } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import { HIRE_RULES } from '../../contexts/scenarios';

/**
 * Modelled on Set 22 2F Q4 (Jakub's chicken) and Set 23 2F Q6 (cement mixer):
 * a rule in words used forwards, then backwards. Core adds a unit conversion
 * (hours and minutes) or rounding in context; stretch finds the rule from two
 * known cases first.
 *
 * KS3 and Higher ask different questions (Foundation is unchanged):
 * - KS3: complete a table then reverse; write the rule as a formula and solve;
 *   find the rule from two cases one scaffolded step at a time.
 * - Higher: make w the subject of a cooking-time formula; two hire shops and
 *   an inequality (least number of days for which one is cheaper); a formula
 *   T = aw + b with unknown constants from two cases, then used backwards.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  table?: number[]; // KS3 foundational: inputs in the table
  rateB?: number; // Higher core: shop B
  fixedB?: number;
  kind: 'cook' | 'hire';
  name: string;
  name2: string;
  food: string;
  hire: { item: string; unit: string; units: string };
  currency: '£' | 'euros';
  rate: number; // minutes per kg, or cost per unit
  fixed: number;
  x1: Q; // forward input (kg or units)
  x2: Q; // reverse input (the answer)
  budget: number; // hire core: money available (answer = floor)
  known: [Q, Q]; // stretch: two inputs with known outputs
}

const out = (v: V, x: Q) => x.mul(v.rate).add(v.fixed);

function cost(v: V, amount: Q | number): string {
  const s = amount instanceof Q ? dec(amount) : int(amount);
  return v.currency === '£' ? `£${s}` : `${s} euros`;
}

export default defineTemplate<V>({
  id: 'alg-rule-reverse',
  title: 'Using a rule forwards and backwards',
  strand: 'Algebra',
  subtopic: 'Forming & using formulae',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'backwards',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if (tier === 'KS3' || tier === 'H') return generateOther(rng, tier, level, calc);
    const [name, name2] = names(rng, 2);
    const kind = rng.chance(0.5) ? 'cook' : 'hire';
    let rate: number, fixed: number, x1: Q, x2: Q;
    if (kind === 'cook') {
      rate = calc === 'non-calc' ? rng.pick([30, 40, 50]) : rng.pick([35, 40, 45, 50]);
      fixed = rng.pick([15, 20, 25, 30]);
      const tenth = () => Q.of(rng.int(12, 35), 10);
      x1 = tenth();
      x2 = tenth();
    } else {
      rate = rng.int(6, 28);
      fixed = rng.int(3, 20);
      x1 = Q.of(0); // set below once the hire item is known
      x2 = Q.of(0);
    }
    const hire = rng.pick(HIRE_RULES);
    if (kind === 'hire') {
      const max = hire.unit === 'hour' ? 8 : 12;
      x1 = Q.of(rng.int(2, Math.min(6, max)));
      x2 = Q.of(rng.int(3, max));
    }
    ensure(!x1.eq(x2), 'use two different inputs');
    const v: V = {
      level,
      kind,
      name,
      name2,
      food: rng.pick(['chicken', 'turkey', 'joint of beef', 'leg of lamb']),
      hire,
      currency: rng.pick(['£', 'euros'] as const),
      rate,
      fixed,
      x1,
      x2,
      budget: 0,
      known: [Q.of(0), Q.of(0)],
    };
    ensure(out(v, x1).isInt() && out(v, x2).isInt(), 'outputs must be whole');
    if (kind === 'cook' && level !== 'foundational') ensure(out(v, x2).toInt() >= 70, 'time should be over an hour');
    if (kind === 'hire' && level === 'core') {
      // Budget that is NOT an exact number of days, so rounding down matters.
      v.budget = out(v, x2).toInt() + rng.int(1, rate - 1);
    }
    if (level === 'stretch') {
      const a = kind === 'cook' ? Q.of(rng.int(2, 3)) : Q.of(rng.int(2, 4));
      const b = a.add(kind === 'cook' ? rng.pick([1, 2]) : rng.int(2, 4));
      v.known = [a, b];
      ensure(![a, b].some((k) => k.eq(x2)), 'asked input must be new');
    }
    return { ...v, tier: 'F' };
  },

  validate(v) {
    const p: string[] = [];
    if (isOther(v)) return validateOther(v);
    if (v.rate <= 0 || v.fixed <= 0) p.push('rule must be positive');
    if (!out(v, v.x2).isInt()) p.push('non-integer output');
    if (v.kind === 'hire' && v.level === 'core' && Q.of(v.budget - v.fixed).div(v.rate).isInt()) p.push('budget divides exactly');
    return p;
  },

  render(v) {
    if (isOther(v)) return renderOther(v);
    if (v.kind === 'cook') {
      const rule = box(`Cooking time: ${v.rate} minutes for each kilogram`, `plus an extra ${v.fixed} minutes`);
      if (v.level === 'stretch') {
        const [a, b] = v.known;
        return {
          stem: lines(
            `${v.name} uses a rule of this form to work out the time it takes to cook a ${v.food}.`,
          ).concat(
            box('Cooking time: … minutes for each kilogram', 'plus an extra … minutes'),
            ...lines(
              `Using the rule, a ${v.food} of weight ${dec(a)} kg takes ${hoursMinutes(out(v, a).toInt())} to cook.`,
              `Using the rule, a ${v.food} of weight ${dec(b)} kg takes ${hoursMinutes(out(v, b).toInt())} to cook.`,
            ),
          ),
          parts: [single(4, text(`Work out how long it will take to cook a ${v.food} of weight ${dec(v.x2)} kg.`), text('Give your answer in hours and minutes.'))],
        };
      }
      const stem = [text(`${v.name} is going to use this rule to work out the number of minutes it will take to cook a ${v.food}.`), rule];
      const t2 = out(v, v.x2).toInt();
      return {
        stem,
        parts: [
          part('a', 2, text(`The weight of ${v.name}’s ${v.food} is ${dec(v.x1)} kg`), text(`Use the rule to work out the number of minutes it will take to cook ${v.name}’s ${v.food}.`)),
          v.level === 'foundational'
            ? part('b', 2, text(`${v.name2} uses the rule and works out that it will take ${int(t2)} minutes to cook a ${v.food}.`), text(`Work out the weight of ${v.name2}’s ${v.food}.`))
            : part('b', 3, text(`${v.name2} uses the rule and works out that it will take ${hoursMinutes(t2)} to cook a ${v.food}.`), text(`Work out the weight of ${v.name2}’s ${v.food}.`)),
        ],
      };
    }
    const { item, unit, units } = v.hire;
    const rule = box(`Total cost = ${cost(v, v.rate)} per ${unit} plus ${cost(v, v.fixed)}`);
    if (v.level === 'stretch') {
      const [a, b] = v.known;
      return {
        stem: lines(
          `A shop uses a rule of this form to work out the total cost of hiring ${item}.`,
        ).concat(
          box(`Total cost = … per ${unit} plus …`),
          ...lines(
            `Hiring ${item} for ${dec(a)} ${units} costs ${cost(v, out(v, a))}`,
            `Hiring ${item} for ${dec(b)} ${units} costs ${cost(v, out(v, b))}`,
          ),
        ),
        parts: [single(4, text(`${v.name} hires ${item} for ${dec(v.x2)} ${units}.`), text('Work out the total cost.'))],
      };
    }
    const stem = [text(`The following rule is used to work out the total cost of hiring ${item}.`), rule];
    return {
      stem,
      parts: [
        part('a', 2, text(`${v.name} hires ${item} for ${dec(v.x1)} ${units}.`), text(`Work out the total cost.`)),
        v.level === 'foundational'
          ? part('b', 2, text(`The total cost to ${v.name2} of hiring ${item} is ${cost(v, out(v, v.x2))}`), text(`For how many ${units} does ${v.name2} hire ${item}?`))
          : part('b', 3, text(`${v.name2} has ${cost(v, v.budget)} to spend on hiring ${item}.`), text(`Work out the greatest number of ${units} for which ${v.name2} can hire ${item}.`)),
      ],
    };
  },

  answer(v) {
    if (isOther(v)) return answerOther(v);
    const unitWord = v.kind === 'cook' ? 'kg' : v.hire.units;
    if (v.level === 'stretch') {
      return [{ text: v.kind === 'cook' ? hoursMinutes(out(v, v.x2).toInt()) : cost(v, out(v, v.x2)) }];
    }
    const a = v.kind === 'cook' ? `${int(out(v, v.x1).toInt())} minutes` : cost(v, out(v, v.x1));
    const b = v.kind === 'hire' && v.level === 'core' ? `${Q.of(v.budget - v.fixed).div(v.rate).floor()} ${unitWord}` : `${dec(v.x2)} ${unitWord}`;
    return [{ text: a }, { text: b }];
  },

  markScheme(v) {
    if (isOther(v)) return schemeOther(v);
    const o1 = out(v, v.x1);
    const o2 = out(v, v.x2).toInt();
    const fmtOut = (q: Q | number) => (q instanceof Q ? dec(q) : int(q));
    if (v.level === 'stretch') {
      const [a, b] = v.known;
      const oa = out(v, a).toInt();
      const ob = out(v, b).toInt();
      const diffX = b.sub(a);
      const per = v.kind === 'cook' ? 'kilogram' : v.hire.unit;
      return [
        [
          step('P1', `${fmtOut(ob)} ${MINUS} ${fmtOut(oa)} = ${fmtOut(ob - oa)} for ${dec(diffX)} extra ${v.kind === 'cook' ? 'kg' : v.hire.units}, so ${fmtOut(v.rate)} for each ${per}`, v.kind === 'cook' ? 'Change the times to minutes first. The difference comes only from the extra weight.' : 'The difference in cost comes only from the extra time.'),
          step('P1', `${fmtOut(oa)} ${MINUS} ${dec(a)} ${TIMES} ${fmtOut(v.rate)} = ${fmtOut(v.fixed)} extra`, 'Use one of the cases to find the fixed part of the rule.'),
          step('P1', `${dec(v.x2)} ${TIMES} ${fmtOut(v.rate)} + ${fmtOut(v.fixed)} = ${fmtOut(o2)}${v.kind === 'cook' ? ' minutes' : ''}`, 'Now use the rule forwards.'),
          step('A1', v.kind === 'cook' ? `${int(o2)} minutes = ${hoursMinutes(o2)}` : cost(v, o2), v.kind === 'cook' ? 'Divide by 60 for the hours; the remainder is the minutes.' : 'Remember the currency.'),
        ],
      ];
    }
    const partA = [
      step('M1', `${dec(v.x1)} ${TIMES} ${fmtOut(v.rate)} + ${fmtOut(v.fixed)}`, 'Multiply first, then add on the extra.'),
      step('A1', `= ${v.kind === 'cook' ? `${dec(o1)} minutes` : cost(v, o1)}`, v.kind === 'cook' ? 'Give the units: minutes.' : 'Remember the currency.'),
    ];
    if (v.kind === 'hire' && v.level === 'core') {
      const avail = v.budget - v.fixed;
      const exact = Q.of(avail, v.rate);
      return [
        partA,
        [
          step('P1', `${fmtOut(v.budget)} ${MINUS} ${fmtOut(v.fixed)} = ${fmtOut(avail)}`, 'Take off the fixed charge first: it is paid only once.'),
          step('P1', `${int(avail)} ${DIV} ${v.rate} = ${exact.isInt() ? int(exact.toInt()) : `${exact.floor()} remainder ${avail - Number(exact.floor()) * v.rate}`}`, `Each ${v.hire.unit} costs ${fmtOut(v.rate)}.`),
          step('A1', `${exact.floor()} ${v.hire.units}`, `Round DOWN: there isn’t enough money for another full ${v.hire.unit}.`),
        ],
      ];
    }
    const partB = [
      ...(v.level === 'core'
        ? [step('P1', `${hoursMinutes(o2)} = ${int(o2)} minutes`, 'Change the time into minutes, because the rule uses minutes.')]
        : []),
      step('M1', `${fmtOut(o2)} ${MINUS} ${fmtOut(v.fixed)} = ${fmtOut(o2 - v.fixed)}, then ${DIV} ${fmtOut(v.rate)}`, 'Work backwards: undo “add” by subtracting, undo “multiply” by dividing.'),
      step('A1', `= ${dec(v.x2)} ${v.kind === 'cook' ? 'kg' : v.hire.units}`, 'Check it forwards using the rule.'),
    ];
    if (v.level === 'core') partB[1] = { ...partB[1], code: 'P1' };
    return [partA, partB];
  },

  check(v, answers) {
    if (isOther(v)) return checkOther(v, answers);
    const p: string[] = [];
    // Forwards: the answer fed through the rule must reproduce the given output.
    if (v.level === 'stretch') {
      // Recover the rule from the two known cases by solving simultaneously.
      const [a, b] = v.known;
      const rate = out(v, b).sub(out(v, a)).div(b.sub(a));
      const fixed = out(v, a).sub(rate.mul(a));
      if (!rate.eq(v.rate) || !fixed.eq(v.fixed)) p.push('rule not recovered');
      const o = v.x2.mul(rate).add(fixed);
      const expect = v.kind === 'cook' ? hoursMinutes(o.toInt()) : cost(v, o);
      if (answers[0].text !== expect) p.push('stretch answer');
      return p;
    }
    if (v.kind === 'hire' && v.level === 'core') {
      // Brute force: the largest n whose cost fits the budget.
      let n = 0;
      while (out(v, Q.of(n + 1)).toNumber() <= v.budget) n++;
      if (answers[1].text !== `${n} ${v.hire.units}`) p.push('budget days');
      return p;
    }
    const given = out(v, v.x2);
    const back = given.sub(v.fixed).div(v.rate);
    if (!back.eq(v.x2)) p.push('reverse mismatch');
    if (!answers[1].text.startsWith(dec(back) + ' ')) p.push('answer b');
    return p;
  },

  key: (v) => `${isOther(v) ? v.tier : ''}|${v.rateB ?? ''}|${v.fixedB ?? ''}|${v.kind}|${v.rate}|${v.fixed}|${v.x1}|${v.x2}|${v.budget}|${v.known}`,
});

// ---------------------------------------------------------------- KS3 and Higher versions

const isOther = (v: V) => v.tier === 'KS3' || v.tier === 'H';
const FOODS = ['chicken', 'turkey', 'joint of beef', 'leg of lamb'];
const pounds = (n: number) => `£${int(n)}`;
/** Mixed number for an inequality bound, e.g. 26/3 -> 8⅔ as KaTeX. */
function mixedTex(q: Q): string {
  const w = q.floor();
  const r = q.sub(Q.of(w));
  return r.eq(0) ? `${w}` : `${w === 0n ? '' : w}${fracTex(r)}`;
}

function generateOther(rng: Rng, tier: 'KS3' | 'H', level: V['level'], calc: string): V {
  const [name, name2] = names(rng, 2);
  const hire = rng.pick(HIRE_RULES);
  const base: V = { level, tier, kind: 'hire', name, name2, food: rng.pick(FOODS), hire, currency: '£', rate: 0, fixed: 0, x1: Q.of(0), x2: Q.of(0), budget: 0, known: [Q.of(0), Q.of(0)] };
  const max = hire.unit === 'hour' ? 8 : 12;
  if (tier === 'KS3') {
    const rate = rng.int(4, 12);
    const fixed = rng.int(5, 20);
    const v: V = { ...base, rate, fixed };
    if (level === 'foundational') {
      const k = rng.int(5, 8);
      v.table = [1, 2, 3, k];
      v.x2 = Q.of(rng.int(4, max));
      ensure(!v.table.includes(v.x2.toInt()), 'reverse input not in the table');
    } else if (level === 'core') {
      v.x2 = Q.of(rng.int(4, max));
    } else {
      const a = rng.int(2, 4);
      const b = a + rng.int(2, 4);
      v.known = [Q.of(a), Q.of(b)];
      v.x2 = Q.of(rng.int(b + 1, max + 2));
    }
    return v;
  }
  // Higher
  const nonCalc = calc === 'non-calc';
  if (level === 'core') {
    const rate = rng.int(5, 20);
    const gap = rng.int(2, 8);
    const k = rng.int(3, max - 1);
    const rem = rng.int(1, gap - 1);
    const fixedB = rng.int(3, 15);
    const fixed = fixedB + gap * k + rem;
    return { ...base, rate, fixed, rateB: rate + gap, fixedB };
  }
  const rate = nonCalc ? rng.pick([30, 40, 50]) : rng.pick([35, 40, 45, 50]);
  const fixed = rng.step(15, 30, 5);
  const x2 = Q.of(rng.int(12, 45), 10);
  const v: V = { ...base, kind: 'cook', rate, fixed, x2 };
  ensure(out(v, x2).isInt() && out(v, x2).toInt() >= 70, 'a whole number of minutes, over an hour');
  if (level === 'stretch') {
    const a = Q.of(rng.int(2, 5), 2);
    const b = a.add(Q.of(rng.int(1, 3), 2));
    v.known = [a, b];
    ensure([a, b].every((w) => out(v, w).isInt()) && ![a, b].some((w) => w.eq(x2)), 'whole-minute cases, a new weight');
    ensure(out(v, x2).toInt() % 60 !== 0, 'hours and minutes');
  }
  return v;
}

function validateOther(v: V): string[] {
  const p: string[] = [];
  if (v.rate <= 0 || v.fixed <= 0) p.push('rule must be positive');
  if (v.tier === 'H' && v.level === 'core') {
    if (!(v.rateB! > v.rate && v.fixedB! < v.fixed)) p.push('shop A must start dearer and get cheaper');
    if (Q.of(v.fixed - v.fixedB!, v.rateB! - v.rate).isInt()) p.push('the costs must never be equal');
  } else if (!out(v, v.x2).isInt()) p.push('non-integer output');
  return p;
}

function renderOther(v: V) {
  const { item, unit, units } = v.hire;
  const intro = text(`The following rule is used to work out the total cost of hiring ${item}.`);
  const rule = box(`Total cost = ${pounds(v.rate)} per ${unit} plus ${pounds(v.fixed)}`);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [intro, rule],
        parts: [
          part('a', 2, text('Complete the table.'), table({ header: [`Number of ${units}`, ...v.table!.map((n) => String(n))], rows: [['Total cost (£)', ...v.table!.map(() => '')]], rowHeaders: true })),
          part('b', 2, text(`${v.name2} pays ${pounds(out(v, v.x2).toInt())} to hire ${item}.`), text(`For how many ${units} does ${v.name2} hire ${item}?`)),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [intro, rule],
        parts: [
          part('a', 2, text(`Write down a formula for the total cost, £$C$, of hiring ${item} for $n$ ${units}.`)),
          part('b', 2, text(`Use your formula to work out the value of $n$ when $C = ${out(v, v.x2).toInt()}$`)),
        ],
      };
    }
    const [a, b] = v.known;
    return {
      stem: [
        text(`A shop uses a rule of this form to work out the total cost of hiring ${item}.`),
        box(`Total cost = £… per ${unit} plus £…`),
        ...lines(`Hiring ${item} for ${dec(a)} ${units} costs ${pounds(out(v, a).toInt())}`, `Hiring ${item} for ${dec(b)} ${units} costs ${pounds(out(v, b).toInt())}`),
      ],
      parts: [
        part('a', 2, text(`Work out the cost for each ${unit}.`)),
        part('b', 1, text('Work out the extra amount that is added on.')),
        part('c', 2, text(`${v.name} hires ${item} for ${dec(v.x2)} ${units}.`), text('Work out the total cost.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [text(`Two shops hire out ${item}.`), box(`Shop A: ${pounds(v.rate)} per ${unit} plus ${pounds(v.fixed)}`, `Shop B: ${pounds(v.rateB!)} per ${unit} plus ${pounds(v.fixedB!)}`)],
      parts: [single(4, text(`Work out the least number of ${units} for which hiring from Shop A is cheaper than hiring from Shop B.`), text('You must show your working.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [text(`The time, $T$ minutes, it takes to cook a ${v.food} of weight $w$ kg is given by the formula`), text(`$T = ${v.rate}w + ${v.fixed}$`)],
      parts: [part('a', 2, text('Make $w$ the subject of the formula.')), part('b', 2, text(`${v.name}’s ${v.food} takes ${hoursMinutes(out(v, v.x2).toInt())} to cook.`), text(`Work out the weight of ${v.name}’s ${v.food}.`))],
    };
  }
  const [a, b] = v.known;
  return {
    stem: [
      text(`The time, $T$ minutes, it takes to cook a ${v.food} of weight $w$ kg is given by the formula $T = aw + b$, where $a$ and $b$ are constants.`),
      ...lines(`A ${v.food} of weight ${dec(a)} kg takes ${hoursMinutes(out(v, a).toInt())} to cook.`, `A ${v.food} of weight ${dec(b)} kg takes ${hoursMinutes(out(v, b).toInt())} to cook.`),
    ],
    parts: [single(5, text(`${v.name}’s ${v.food} takes ${hoursMinutes(out(v, v.x2).toInt())} to cook.`), text(`Work out the weight of ${v.name}’s ${v.food}.`))],
  };
}

/** Least whole number of units for which shop A is cheaper (Higher core). */
const leastA = (v: V) => Number(Q.of(v.fixed - v.fixedB!, v.rateB! - v.rate).floor()) + 1;

function answerOther(v: V) {
  const units = v.hire.units;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: v.table!.map((n) => pounds(out(v, Q.of(n)).toInt())).join(', ') }, { text: `${dec(v.x2)} ${units}` }];
    if (v.level === 'core') return [{ text: `$C = ${v.rate}n + ${v.fixed}$` }, { text: `$n = ${dec(v.x2)}$` }];
    return [{ text: pounds(v.rate) }, { text: pounds(v.fixed) }, { text: pounds(out(v, v.x2).toInt()) }];
  }
  if (v.level === 'core') return [{ text: `${leastA(v)} ${units}` }];
  if (v.level === 'foundational') return [{ text: `$w = \\frac{T - ${v.fixed}}{${v.rate}}$` }, { text: `${dec(v.x2)} kg` }];
  return [{ text: `${dec(v.x2)} kg` }];
}

function schemeOther(v: V) {
  const { unit, units } = v.hire;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const t = out(v, v.x2).toInt();
      return [
        [
          step('M1', `1 ${TIMES} ${v.rate} + ${v.fixed} = ${out(v, Q.of(1))}, 2 ${TIMES} ${v.rate} + ${v.fixed} = ${out(v, Q.of(2))}`, `Multiply the number of ${units} by ${pounds(v.rate)}, then add ${pounds(v.fixed)}.`),
          step('A1', v.table!.map((n) => pounds(out(v, Q.of(n)).toInt())).join(', '), `Each extra ${unit} adds ${pounds(v.rate)}: a quick check on the table.`),
        ],
        [
          step('M1', `${pounds(t)} ${MINUS} ${pounds(v.fixed)} = ${pounds(t - v.fixed)}, then ${DIV} ${v.rate}`, 'Work backwards: take off the extra amount, then divide by the cost of each one.'),
          step('A1', `${dec(v.x2)} ${units}`, `Check: ${dec(v.x2)} ${TIMES} ${v.rate} + ${v.fixed} = ${t}`),
        ],
      ];
    }
    if (v.level === 'core') {
      const t = out(v, v.x2).toInt();
      return [
        [step('M1', `$${v.rate}n$`, `${pounds(v.rate)} for each ${unit}, so ${v.rate} ${TIMES} $n$ for $n$ ${units}.`), step('A1', `$C = ${v.rate}n + ${v.fixed}$`, `Add the ${pounds(v.fixed)} that is paid once. Write it as a formula starting “$C$ =”.`)],
        [step('M1', `$${t} = ${v.rate}n + ${v.fixed}$, so $${v.rate}n = ${t - v.fixed}$`, 'Substitute C into the formula and subtract to get the n term on its own.'), step('A1', `$n = ${t - v.fixed} ${DIV} ${v.rate} = ${dec(v.x2)}$`, 'Divide both sides by the number in front of n.')],
      ];
    }
    const [a, b] = v.known;
    const oa = out(v, a).toInt();
    const ob = out(v, b).toInt();
    const t = out(v, v.x2).toInt();
    return [
      [step('P1', `${pounds(ob)} ${MINUS} ${pounds(oa)} = ${pounds(ob - oa)} for ${dec(b.sub(a))} more ${units}`, 'The extra amount is the same in both, so the difference comes only from the extra time.'), step('A1', `${pounds(ob - oa)} ${DIV} ${dec(b.sub(a))} = ${pounds(v.rate)}`, `Share the difference between the extra ${units}.`)],
      [step('B1', `${pounds(oa)} ${MINUS} ${dec(a)} ${TIMES} ${v.rate} = ${pounds(v.fixed)}`, 'Take the cost of the time away from one of the totals.')],
      [step('M1', `${dec(v.x2)} ${TIMES} ${v.rate} + ${v.fixed}`, 'Now use the rule forwards.'), step('A1', pounds(t), 'Check that the rule also gives the other total.')],
    ];
  }
  if (v.level === 'core') {
    const n = leastA(v);
    const d = Q.of(v.fixed - v.fixedB!, v.rateB! - v.rate);
    const cost = (r: number, f: number, k: number) => r * k + f;
    return [
      [
        step('P1', `Shop A: $${v.rate}n + ${v.fixed}$, Shop B: $${v.rateB}n + ${v.fixedB}$`, `Let $n$ be the number of ${units}. Write the cost at each shop.`),
        step('P1', `$${v.rate}n + ${v.fixed} < ${v.rateB}n + ${v.fixedB}$`, 'Shop A is cheaper when its cost is less than Shop B’s.'),
        step('P1', `$${v.fixed - v.fixedB!} < ${v.rateB! - v.rate}n$, so $n > ${fracTex(d)} = ${mixedTex(d)}$`, 'Collect the n terms on one side and the numbers on the other.'),
        step('A1', `${n} ${units}`, `n must be a whole number bigger than $${mixedTex(d)}$. Check: ${n} ${units} cost ${pounds(cost(v.rate, v.fixed, n))} at A and ${pounds(cost(v.rateB!, v.fixedB!, n))} at B.`),
      ],
    ];
  }
  const t = out(v, v.x2).toInt();
  if (v.level === 'foundational') {
    return [
      [step('M1', `$T - ${v.fixed} = ${v.rate}w$`, `Undo the + ${v.fixed} first: subtract ${v.fixed} from both sides.`), step('A1', `$w = \\frac{T - ${v.fixed}}{${v.rate}}$`, `Then divide both sides by ${v.rate}.`)],
      [step('M1', `${hoursMinutes(t)} = ${t} minutes, so $w = \\frac{${t} - ${v.fixed}}{${v.rate}}$`, 'The formula uses minutes: change the time first, then substitute into your answer to (a).'), step('A1', `$w = ${t - v.fixed} ${DIV} ${v.rate} = ${dec(v.x2)}$, so ${dec(v.x2)} kg`, 'Check it in the original formula.')],
    ];
  }
  const [a, b] = v.known;
  const ta = out(v, a).toInt();
  const tb = out(v, b).toInt();
  return [
    [
      step('P1', `$${dec(a)}a + b = ${ta}$ and $${dec(b)}a + b = ${tb}$`, 'Change both times into minutes, then substitute each case into the formula.'),
      step('P1', `$${dec(b.sub(a))}a = ${tb - ta}$, so $a = ${v.rate}$`, 'Subtract the equations to eliminate b.'),
      step('P1', `$b = ${ta} - ${dec(a)} \\times ${v.rate} = ${v.fixed}$`, 'Substitute a back into one of the equations.'),
      step('P1', `${hoursMinutes(t)} = ${t} minutes: $${v.rate}w + ${v.fixed} = ${t}$`, 'Now use the formula backwards.'),
      step('A1', `$w = ${t - v.fixed} \\div ${v.rate} = ${dec(v.x2)}$, so ${dec(v.x2)} kg`, `Check: ${v.rate} ${TIMES} ${dec(v.x2)} + ${v.fixed} = ${t}`),
    ],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (s: string) => Number(s.replace(/[^\d.]/g, ''));
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      // Build the table by repeated addition from the extra amount.
      const vals = v.table!.map((n) => {
        let c = v.fixed;
        for (let i = 0; i < n; i++) c += v.rate;
        return pounds(c);
      });
      if (answers[0].text !== vals.join(', ')) p.push('table');
    } else if (v.level === 'stretch') {
      // Solve the two cases by Cramer's rule.
      const [a, b] = v.known;
      const [oa, ob] = [out(v, a), out(v, b)];
      const det = a.sub(b);
      const r = oa.sub(ob).div(det);
      const f = a.mul(ob).sub(b.mul(oa)).div(det);
      if (answers[0].text !== pounds(r.toInt()) || answers[1].text !== pounds(f.toInt())) p.push('rule');
      if (num(answers[2].text) !== v.x2.mul(r).add(f).toNumber()) p.push('total');
      return p;
    }
    // Reverse: the shown answer, fed forwards, must give the stated total.
    const n = Q.of(answers[1].text.replace(/[^\d.]/g, ''));
    if (!n.mul(v.rate).add(v.fixed).eq(out(v, v.x2))) p.push('reverse');
    if (v.level === 'core' && answers[0].text !== `$C = ${v.rate}n + ${v.fixed}$`) p.push('formula');
    return p;
  }
  if (v.level === 'core') {
    // Brute force: first n where A's total is strictly less than B's.
    let n = 1;
    while (v.rate * n + v.fixed >= v.rateB! * n + v.fixedB! && n < 100) n++;
    if (answers[0].text !== `${n} ${v.hire.units}`) p.push('least days');
    return p;
  }
  const t = out(v, v.x2);
  let rate = Q.of(v.rate);
  let fixed = Q.of(v.fixed);
  if (v.level === 'stretch') {
    const [a, b] = v.known;
    const [oa, ob] = [out(v, a), out(v, b)];
    const det = a.sub(b);
    rate = oa.sub(ob).div(det);
    fixed = a.mul(ob).sub(b.mul(oa)).div(det);
  } else {
    // The rearranged formula, read from the answer, must give back the weight.
    const m = /T - (\d+)\}\{(\d+)\}/.exec(answers[0].text);
    if (!m || !t.sub(Number(m[1])).div(Number(m[2])).eq(v.x2)) p.push('subject');
  }
  // Search tenths of a kilogram for the weight that takes exactly t minutes.
  const hits: number[] = [];
  for (let k = 1; k <= 100; k++) if (Q.of(k, 10).mul(rate).add(fixed).eq(t)) hits.push(k);
  if (hits.length !== 1 || answers[answers.length - 1].text !== `${dec(Q.of(hits[0], 10))} kg`) p.push('weight');
  return p;
}
