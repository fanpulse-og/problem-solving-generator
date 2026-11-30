import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, TIMES, DIV, MINUS } from '../../engine/blocks';
import { dec, ensure, frac, int, money, ratio, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import { TICKET_EVENTS } from '../../contexts/scenarios';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 2F Q1 (Sandeep's tickets): find the price of a child
 * ticket from the total takings, a fraction of child tickets and the adult price.
 * Stretch works backwards: the child ticket is £d cheaper, find the adult price.
 *
 * KS3 works forwards (the takings; a ratio of tickets against a target) and
 * finishes with the number of child tickets from the total. Higher uses
 * algebra: an expression for the takings, simultaneous equations from two
 * groups, and a child ticket that is p% cheaper.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  event: string;
  total: number; // tickets
  childShare: Q; // fraction of tickets that are child tickets
  usePercent: boolean;
  child: number;
  adult: number;
  adultP: number; // pence
  childP: number; // pence
  takingsP: number; // pence
  ra: number; // KS3 core: adult : child = ra : rb
  rb: number;
  targetP: number; // KS3 core: the amount to raise (pence)
  groups: [number, number, number][]; // H core: [adults, children, cost in pence]
  cheaper: number; // H stretch: child ticket is this % cheaper
}

const FRACTIONS_F = [Q.of(1, 4), Q.of(1, 5), Q.of(3, 4), Q.of(2, 5), Q.of(3, 10), Q.of(1, 3)];
const PERCENTS = [20, 25, 30, 35, 40, 45, 60];

export default defineTemplate<V>({
  id: 'num-ticket-price',
  title: 'Ticket prices from total takings',
  strand: 'Number',
  subtopic: 'Fractions, decimals & percentages',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    const [name] = names(rng, 1);
    const extra = { tier, ra: 0, rb: 0, targetP: 0, groups: [] as [number, number, number][], cheaper: 0 };
    if (tier === 'KS3') return retry(() => ks3(rng, level, name, calc === 'non-calc', extra));
    if (tier === 'H') return retry(() => higher(rng, level, name, calc === 'non-calc', extra));
    const usePercent = level === 'stretch';
    const childShare = usePercent ? Q.of(rng.pick(PERCENTS), 100) : rng.pick(FRACTIONS_F);
    const d = Number(childShare.d);
    const total = rng.step(200, 800, d * (calc === 'non-calc' ? 10 : 2));
    const child = childShare.mul(total).toInt();
    const adult = total - child;
    let adultP: number;
    let childP: number;
    if (calc === 'non-calc') {
      adultP = rng.step(600, 2000, 50);
      childP = rng.step(300, adultP - 150, 50);
    } else {
      adultP = rng.step(800, 2500, 10);
      childP = rng.step(300, adultP - 150, 10);
    }
    ensure(childP < adultP && childP > 0, 'child must be cheaper');
    const takingsP = adult * adultP + child * childP;
    return { level, name, event: rng.pick(TICKET_EVENTS), total, childShare, usePercent, child, adult, adultP, childP, takingsP, ...extra };
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'H' && v.level === 'core') return v.childP < v.adultP ? p : ['child must be cheaper'];
    if (v.child <= 0 || v.adult <= 0) p.push('need both ticket types');
    if (!Number.isInteger(v.child)) p.push('child count not whole');
    if (v.childP >= v.adultP) p.push('child price must be lower');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3') return renderKs3(v);
    if (v.tier === 'H') return renderH(v);
    const share = v.usePercent ? `${int(v.childShare.mul(100).toInt())}%` : frac(v.childShare);
    const stem = lines(
      `${v.name} sells ${int(v.total)} tickets for ${v.event}.`,
      `${v.name} receives a total of ${money(v.takingsP)} from selling the tickets.`,
      `${share} of the tickets sold are child tickets.`,
      'The rest of the tickets sold are adult tickets.',
    );
    if (v.level === 'stretch') {
      stem.push(text(`A child ticket costs ${money(v.adultP - v.childP)} less than an adult ticket.`));
      return { stem, parts: [single(4, text('Work out the cost of an adult ticket.'))] };
    }
    stem.push(text(`The cost of an adult ticket is ${money(v.adultP)}`));
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [
          part('a', 1, text('Work out the number of child tickets sold.')),
          part('b', 3, text('Work out the cost of a child ticket.')),
        ],
      };
    }
    return { stem, parts: [single(4, text('Work out the cost of a child ticket.'))] };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerOther(v);
    if (v.level === 'stretch') return [{ text: money(v.adultP) }];
    if (v.level === 'foundational') return [{ text: `${int(v.child)}` }, { text: money(v.childP) }];
    return [{ text: money(v.childP) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return schemeKs3(v);
    if (v.tier === 'H') return schemeH(v);
    const share = v.usePercent ? `${int(v.childShare.mul(100).toInt())}%` : frac(v.childShare);
    const counts = step(
      'P1',
      `${share} ${TIMES} ${int(v.total)} = ${int(v.child)} child tickets, so ${int(v.total)} ${MINUS} ${int(v.child)} = ${int(v.adult)} adult tickets`,
      'First find how many of each type of ticket were sold.',
    );
    const adultMoney = v.adult * v.adultP;
    const childMoney = v.child * v.childP;
    if (v.level === 'stretch') {
      const diff = v.adultP - v.childP;
      return [
        [
          counts,
          step(
            'P1',
            `If every ticket were an adult ticket the total would be ${money(v.takingsP)} + ${int(v.child)} ${TIMES} ${money(diff)} = ${money(v.takingsP + v.child * diff)}`,
            'Each child ticket is cheaper, so add the “missing” amount back on for every child ticket.',
          ),
          step('P1', `${money(v.takingsP + v.child * diff)} ${DIV} ${int(v.total)}`, 'Now share that total equally over all the tickets.'),
          step('A1', `= ${money(v.adultP)}`, 'Check: the adult price minus the difference gives the child price.'),
        ],
      ];
    }
    const adultStep = step('P1', `${int(v.adult)} ${TIMES} ${money(v.adultP)} = ${money(adultMoney)}`, 'Money taken from the adult tickets.');
    const restStep = step(
      'P1',
      `${money(v.takingsP)} ${MINUS} ${money(adultMoney)} = ${money(childMoney)}`,
      'Whatever is left must have come from the child tickets.',
    );
    const final = step('A1', `${money(childMoney)} ${DIV} ${int(v.child)} = ${money(v.childP)}`, 'Share the child money between the child tickets.');
    if (v.level === 'foundational') {
      return [
        [step('B1', `${share} ${TIMES} ${int(v.total)} = ${int(v.child)}`, 'Find the fraction of the total number of tickets.')],
        [
          step('P1', `${int(v.total)} ${MINUS} ${int(v.child)} = ${int(v.adult)} adult tickets, ${int(v.adult)} ${TIMES} ${money(v.adultP)} = ${money(adultMoney)}`, 'Work out the money from adult tickets.'),
          restStep,
          final,
        ],
      ];
    }
    return [[counts, adultStep, restStep, final]];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkOther(v, answers);
    // Substitute the answer back into the story.
    const p: string[] = [];
    if (v.childShare.mul(v.total).toInt() !== v.child) p.push('child count');
    if (v.adult + v.child !== v.total) p.push('ticket total');
    if (v.adult * v.adultP + v.child * v.childP !== v.takingsP) p.push('takings do not match');
    if (v.level === 'stretch') {
      const diff = v.adultP - v.childP;
      const a = Q.of(v.takingsP + v.child * diff, v.total);
      if (!a.eq(v.adultP)) p.push('stretch adult price');
      if (answers[0].text !== money(a.toInt())) p.push('stretch answer text');
    } else {
      const c = Q.of(v.takingsP - v.adult * v.adultP, v.child);
      if (!c.eq(v.childP)) p.push('child price');
      if (answers[answers.length - 1].text !== money(c.toInt())) p.push('answer text');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.ra}|${v.rb}|${v.targetP}|${JSON.stringify(v.groups)}|${v.cheaper}|${v.total}|${v.childShare}|${v.adultP}|${v.childP}`,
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
type Extra = Pick<V, 'tier' | 'ra' | 'rb' | 'targetP' | 'groups' | 'cheaper'>;
type Lvl = V['level'];
const FRIENDLY = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 15, 16, 25, 75, 125];
/** Easy to divide by without a calculator: 1–12, 15, 16, 25, 75 or 125 times a power of 10. */
const friendly = (n: number) => FRIENDLY.includes(Number(String(n).replace(/0+$/, '')));

// ---------------------------------------------------------------- KS3

function ks3(rng: Rng, level: Lvl, name: string, nice: boolean, extra: Extra): V {
  const event = rng.pick(TICKET_EVENTS);
  const adultP = nice ? rng.step(400, 1200, 50) : rng.step(400, 1500, 10);
  const childP = nice ? rng.step(200, adultP - 100, 50) : rng.step(200, adultP - 100, 10);
  const base = { level, name, event, usePercent: false, adultP, childP, ...extra };
  if (level === 'foundational') {
    // Forwards: the number of child tickets, then the total taken.
    const childShare = rng.pick([Q.of(1, 2), Q.of(1, 4), Q.of(1, 5), Q.of(1, 10), Q.of(3, 10), Q.of(3, 4)]);
    const total = rng.step(40, 300, Number(childShare.d) * 10);
    const child = childShare.mul(total).toInt();
    const adult = total - child;
    return { ...base, total, childShare, child, adult, takingsP: adult * adultP + child * childP };
  }
  if (level === 'core') {
    // A ratio of adult to child tickets, and a target to beat.
    const [ra, rb] = rng.pick([[2, 1], [3, 1], [3, 2], [4, 1], [5, 3], [5, 2], [4, 3]] as const);
    const total = (ra + rb) * rng.int(nice ? 4 : 6, nice ? 30 : 60) * (nice ? 2 : 1);
    const adult = (total / (ra + rb)) * ra;
    const child = total - adult;
    const takingsP = adult * adultP + child * childP;
    const targetP = Math.round((takingsP * rng.pick([0.9, 0.94, 0.97, 1.03, 1.06, 1.1])) / 5000) * 5000;
    ensure(targetP !== takingsP && targetP > 0, 'the target is not met exactly');
    return { ...base, total, childShare: Q.of(rb, ra + rb), child, adult, takingsP, ra, rb, targetP };
  }
  // Backwards: how many child tickets, from the number of tickets and the total.
  const total = rng.int(nice ? 40 : 60, nice ? 200 : 400);
  const child = rng.int(Math.ceil(total * 0.15), Math.floor(total * 0.6));
  const adult = total - child;
  if (nice) ensure(friendly((adultP - childP) / 10) || friendly(adultP - childP), 'an easy price difference to divide by');
  return { ...base, total, childShare: Q.of(child, total), child, adult, takingsP: adult * adultP + child * childP };
}

function renderKs3(v: V) {
  if (v.level === 'foundational') {
    return {
      stem: lines(`${v.name} sells ${int(v.total)} tickets for ${v.event}.`, `${frac(v.childShare)} of the tickets sold are child tickets.`, 'The rest of the tickets sold are adult tickets.', `An adult ticket costs ${money(v.adultP)}`, `A child ticket costs ${money(v.childP)}`),
      parts: [part('a', 1, text('Work out the number of child tickets sold.')), part('b', 3, text(`Work out the total amount of money ${v.name} receives from selling the tickets.`))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(`${v.name} sells ${int(v.total)} tickets for ${v.event}.`, `The ratio of adult tickets sold to child tickets sold is ${ratio(v.ra, v.rb)}`, `An adult ticket costs ${money(v.adultP)}`, `A child ticket costs ${money(v.childP)}`, `${v.name} wants to receive more than ${money(v.targetP)} from selling the tickets.`),
      parts: [single(4, text(`Does ${v.name} receive more than ${money(v.targetP)}?`), text('You must show how you get your answer.'))],
    };
  }
  return {
    stem: lines(`${v.name} sells adult tickets and child tickets for ${v.event}.`, `An adult ticket costs ${money(v.adultP)}`, `A child ticket costs ${money(v.childP)}`, `${v.name} sells ${int(v.total)} tickets altogether and receives ${money(v.takingsP)}`),
    parts: [single(4, text('Work out the number of child tickets sold.'))],
  };
}

function schemeKs3(v: V) {
  const adultMoney = v.adult * v.adultP;
  const childMoney = v.child * v.childP;
  if (v.level === 'foundational') {
    return [
      [step('B1', `${frac(v.childShare)} ${TIMES} ${int(v.total)} = ${int(v.child)}`, `Divide by ${v.childShare.d}${v.childShare.n === 1n ? '' : ` and multiply by ${v.childShare.n}`}.`)],
      [
        step('P1', `${int(v.total)} ${MINUS} ${int(v.child)} = ${int(v.adult)} adult tickets`, 'The rest are adult tickets.'),
        step('P1', `${int(v.adult)} ${TIMES} ${money(v.adultP)} = ${money(adultMoney)} and ${int(v.child)} ${TIMES} ${money(v.childP)} = ${money(childMoney)}`, 'Money from each type of ticket.'),
        step('A1', `${money(adultMoney)} + ${money(childMoney)} = ${money(v.takingsP)}`, 'Add them together.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const share = v.total / (v.ra + v.rb);
    const more = v.takingsP > v.targetP;
    return [
      [
        step('P1', `${v.ra} + ${v.rb} = ${v.ra + v.rb} parts; ${int(v.total)} ${DIV} ${v.ra + v.rb} = ${share}`, 'Find the value of one part of the ratio.'),
        step('P1', `${share} ${TIMES} ${v.ra} = ${int(v.adult)} adult, ${share} ${TIMES} ${v.rb} = ${int(v.child)} child`, 'Multiply up to get each number of tickets.'),
        step('P1', `${money(adultMoney)} + ${money(childMoney)} = ${money(v.takingsP)}`, `${int(v.adult)} ${TIMES} ${money(v.adultP)} and ${int(v.child)} ${TIMES} ${money(v.childP)}`),
        step('C1', `${more ? 'Yes' : 'No'}, ${money(v.takingsP)} ${more ? '>' : '<'} ${money(v.targetP)}`, 'Compare with the target and give a clear answer.'),
      ],
    ];
  }
  const allAdult = v.total * v.adultP;
  const diff = v.adultP - v.childP;
  return [
    [
      step('P1', `${int(v.total)} ${TIMES} ${money(v.adultP)} = ${money(allAdult)}`, 'Suppose every ticket were an adult ticket.'),
      step('P1', `${money(allAdult)} ${MINUS} ${money(v.takingsP)} = ${money(allAdult - v.takingsP)}`, 'That is too much: the extra comes from the child tickets.'),
      step('P1', `${money(allAdult - v.takingsP)} ${DIV} ${money(diff)}`, `Each child ticket is ${money(diff)} cheaper than an adult ticket.`),
      step('A1', int(v.child), `Check: ${int(v.adult)} ${TIMES} ${money(v.adultP)} + ${int(v.child)} ${TIMES} ${money(v.childP)} = ${money(v.takingsP)}`),
    ],
  ];
}

// ---------------------------------------------------------------- Higher

const pounds = (p: number) => dec(Q.of(p, 100), p % 100 === 0 ? 0 : 2);

function higher(rng: Rng, level: Lvl, name: string, nice: boolean, extra: Extra): V {
  const event = rng.pick(TICKET_EVENTS);
  if (level === 'foundational') {
    // The child ticket is £d less than the adult ticket £x: form and solve.
    const adultP = nice ? rng.step(600, 2000, 50) : rng.step(600, 2500, 10);
    const diffP = nice ? rng.step(150, adultP - 300, 50) : rng.step(150, adultP - 300, 10);
    const adult = rng.int(nice ? 20 : 30, nice ? 120 : 300);
    const child = rng.int(nice ? 10 : 20, nice ? 100 : 250);
    const total = adult + child;
    if (nice) ensure(friendly(total), 'an easy number to divide by');
    const childP = adultP - diffP;
    return { level, name, event, usePercent: false, adultP, childP, total, childShare: Q.of(child, total), child, adult, takingsP: adult * adultP + child * childP, ...extra };
  }
  if (level === 'core') {
    // Two groups give simultaneous equations.
    const adultP = nice ? rng.step(600, 2000, 50) : rng.step(600, 2500, 10);
    const childP = nice ? rng.step(300, adultP - 150, 50) : rng.step(300, adultP - 150, 10);
    const a1 = rng.int(2, 5);
    const c1 = rng.int(1, 5);
    const a2 = rng.int(1, 5);
    const c2 = rng.int(2, 6);
    ensure(a1 * c2 !== a2 * c1 && (a1 !== a2 || c1 !== c2), 'independent equations');
    ensure(a1 !== c1 || a2 !== c2, 'not symmetric');
    ensure(c1 !== c2, 'the child terms need matching first');
    const groups: [number, number, number][] = [
      [a1, c1, a1 * adultP + c1 * childP],
      [a2, c2, a2 * adultP + c2 * childP],
    ];
    return { level, name, event, usePercent: false, adultP, childP, total: 0, childShare: Q.of(0), child: 0, adult: 0, takingsP: 0, ...extra, groups };
  }
  // The child ticket is p% cheaper; a fraction of the tickets are child tickets.
  const childShare = rng.pick([Q.of(1, 4), Q.of(1, 3), Q.of(2, 5), Q.of(3, 8), Q.of(3, 5), Q.of(3, 10)]);
  const cheaper = rng.pick(nice ? [20, 25, 40, 50] : [15, 20, 25, 30, 35, 40, 45]);
  const total = rng.step(120, 1200, Number(childShare.d) * (nice ? 20 : 4));
  const child = childShare.mul(total).toInt();
  const adult = total - child;
  const eff = Q.of(adult * 100 + child * (100 - cheaper), 100); // adult tickets' worth
  ensure(eff.isInt(), 'a whole number of adult-ticket equivalents');
  if (nice) ensure(friendly(eff.toInt()), 'an easy number to divide by');
  const adultP = nice ? rng.step(800, 2400, 100) : rng.step(800, 2500, 20);
  const childP = Q.of(adultP * (100 - cheaper), 100);
  ensure(childP.isInt(), 'a child price in whole pence');
  return { level, name, event, usePercent: false, adultP, childP: childP.toInt(), total, childShare, child, adult, takingsP: adult * adultP + child * childP.toInt(), ...extra, cheaper };
}

/** A coefficient, with 1 left out: 1a → a. */
const co = (n: number) => (n === 1 ? '' : `${n}`);

function renderH(v: V) {
  if (v.level === 'foundational') {
    const d = v.adultP - v.childP;
    return {
      stem: lines(`${v.name} sells tickets for ${v.event}.`, `An adult ticket costs £$x$`, `A child ticket costs ${money(d)} less than an adult ticket.`, `${v.name} sells ${int(v.adult)} adult tickets and ${int(v.child)} child tickets.`),
      parts: [
        part('a', 2, text(`Write an expression, in terms of $x$, for the total amount of money, in pounds, ${v.name} receives.`), text('Give your expression in its simplest form.')),
        part('b', 2, text(`${v.name} receives a total of ${money(v.takingsP)}`), text('Work out the cost of an adult ticket.')),
      ],
    };
  }
  if (v.level === 'core') {
    const [[a1, c1, t1], [a2, c2, t2]] = v.groups;
    const t = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
    return {
      stem: lines(`Adult tickets and child tickets are sold for ${v.event}.`, `${t(a1, 'adult ticket')} and ${t(c1, 'child ticket')} cost a total of ${money(t1)}`, `${t(a2, 'adult ticket')} and ${t(c2, 'child ticket')} cost a total of ${money(t2)}`),
      parts: [single(4, text('Work out the cost of an adult ticket and the cost of a child ticket.'))],
    };
  }
  return {
    stem: lines(`${v.name} sells ${int(v.total)} tickets for ${v.event}.`, `${frac(v.childShare)} of the tickets sold are child tickets.`, 'The rest of the tickets sold are adult tickets.', `A child ticket costs ${v.cheaper}% less than an adult ticket.`, `${v.name} receives a total of ${money(v.takingsP)} from selling the tickets.`),
    parts: [single(4, text('Work out the cost of an adult ticket.'))],
  };
}

function hExpr(v: V) {
  const d = Q.of(v.adultP - v.childP, 100);
  return `$${v.total}x - ${dec(d.mul(v.child))}$`;
}

function answerOther(v: V) {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: int(v.child) }, { text: money(v.takingsP) }];
    if (v.level === 'core') return [{ text: `${v.takingsP > v.targetP ? 'Yes' : 'No'}: ${v.name} receives ${money(v.takingsP)}` }];
    return [{ text: int(v.child) }];
  }
  if (v.level === 'foundational') return [{ text: hExpr(v) }, { text: money(v.adultP) }];
  if (v.level === 'core') return [{ text: `Adult ${money(v.adultP)}, child ${money(v.childP)}` }];
  return [{ text: money(v.adultP) }];
}

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const d = pounds(v.adultP - v.childP);
    const dc = dec(Q.of((v.adultP - v.childP) * v.child, 100));
    const T = pounds(v.takingsP);
    return [
      [step('M1', `$${v.adult}x + ${v.child}(x - ${d})$`, `Each child ticket costs £$(x - ${d})$.`), step('A1', hExpr(v), 'Expand the bracket and collect the $x$ terms.')],
      [step('M1', `$${v.total}x - ${dc} = ${T}$, so $${v.total}x = ${dec(Q.of(v.takingsP, 100).add(Q.of((v.adultP - v.childP) * v.child, 100)))}$`, 'Make your expression equal to the total, then add to both sides.'), step('A1', `$x = ${pounds(v.adultP)}$, so ${money(v.adultP)}`, `Divide by ${v.total}. Check: the child ticket is then ${money(v.childP)}`)],
    ];
  }
  if (v.level === 'core') {
    const [[a1, c1, t1], [a2, c2, t2]] = v.groups;
    // Eliminate the child price: scale both equations to the LCM of the child coefficients.
    const g = (x: number, y: number): number => (y ? g(y, x % y) : x);
    const L = (c1 * c2) / g(c1, c2);
    const [m1, m2] = [L / c1, L / c2];
    const A = a1 * m1 - a2 * m2;
    const T = t1 * m1 - t2 * m2;
    const sign = A > 0 ? 1 : -1;
    const scaled = (m: number, a: number, t: number) => `${m === 1 ? '' : `${TIMES} ${m}: `}$${a * m}a + ${L}c = ${pounds(t * m)}$`;
    return [
      [
        step('M1', `$${co(a1)}a + ${co(c1)}c = ${pounds(t1)}$ and $${co(a2)}a + ${co(c2)}c = ${pounds(t2)}$`, 'Write the two facts as equations, with $a$ for an adult ticket and $c$ for a child ticket (in pounds).'),
        step('M1', `${scaled(m1, a1, t1)}; ${scaled(m2, a2, t2)}`, 'Make the $c$ terms match so they can be eliminated.'),
        step('M1', `$${sign * A}a = ${pounds(sign * T)}$, so $a = ${pounds(v.adultP)}$`, 'Subtract the equations, then divide.'),
        step('A1', `$${a1} \\times ${pounds(v.adultP)} + ${c1}c = ${pounds(t1)}$, so $c = ${pounds(v.childP)}$`, 'Substitute back to find the other price. Check it in the second equation.'),
      ],
    ];
  }
  const m = dec(Q.of(100 - v.cheaper, 100));
  const eff = Q.of(v.adult * 100 + v.child * (100 - v.cheaper), 100);
  return [
    [
      step('P1', `${frac(v.childShare)} ${TIMES} ${int(v.total)} = ${int(v.child)} child, ${int(v.total)} ${MINUS} ${int(v.child)} = ${int(v.adult)} adult`, 'The number of each type of ticket.'),
      step('P1', `child ticket $= ${m}x$ where £$x$ is the adult price`, `${v.cheaper}% less: multiply by ${m}.`),
      step('P1', `$${v.adult}x + ${v.child} \\times ${m}x = ${dec(eff)}x = ${pounds(v.takingsP)}$`, 'Write the total takings in terms of $x$.'),
      step('A1', `$x = ${pounds(v.takingsP)} \\div ${dec(eff)} = ${pounds(v.adultP)}$, so ${money(v.adultP)}`, `Check: a child ticket is then ${money(v.childP)}`),
    ],
  ];
}

/** KS3 and Higher: substitute the answer back into the story, in whole pence. */
function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const pence = (s: string) => Math.round(Number(s.replace(/[^\d.]/g, '')) * 100);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const child = Number(answers[0].text.replace(/\D/g, ''));
      if (child * Number(v.childShare.d) !== v.total * Number(v.childShare.n)) p.push('child count');
      if (pence(answers[1].text) !== (v.total - child) * v.adultP + child * v.childP) p.push('takings');
    } else if (v.level === 'core') {
      // Count the tickets out in groups of ra + rb.
      let a = 0;
      let c = 0;
      while (a + c < v.total) {
        a += v.ra;
        c += v.rb;
      }
      const got = a * v.adultP + c * v.childP;
      if (!answers[0].text.startsWith(got > v.targetP ? 'Yes' : 'No') || pence(answers[0].text.split('receives ')[1]) !== got) p.push('decision');
    } else {
      // Try every possible number of child tickets.
      const n = [...Array(v.total + 1).keys()].filter((c) => c * v.childP + (v.total - c) * v.adultP === v.takingsP);
      if (n.length !== 1 || answers[0].text !== int(n[0])) p.push('child tickets');
    }
    return p;
  }
  if (v.level === 'foundational') {
    // The expression at the adult price must give the takings.
    const m = /\$(\d+)x - ([\d.]+)\$/.exec(answers[0].text);
    const x = pence(answers[1].text);
    if (!m || Number(m[1]) * x - Math.round(Number(m[2]) * 100) !== v.takingsP) p.push('expression');
    if (v.adult * x + v.child * (x - (v.adultP - v.childP)) !== v.takingsP) p.push('adult price');
  } else if (v.level === 'core') {
    const [a, c] = answers[0].text.split(', ').map(pence);
    for (const [na, nc, t] of v.groups) if (na * a + nc * c !== t) p.push('does not fit a group');
  } else {
    const a = pence(answers[0].text);
    if (Math.abs(v.adult * a + (v.child * a * (100 - v.cheaper)) / 100 - v.takingsP) > 1e-6) p.push('takings');
  }
  return p;
}
