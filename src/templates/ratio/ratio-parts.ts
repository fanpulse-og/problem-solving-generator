import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { Reject, dec, ensure, frac, int, money, ratio } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on June 2022 1F Q25 / 1H Q3 (160 cars and vans in the ratio 3 : 7;
 * ⅛ of the cars use electricity, 25% diesel, the rest petrol), November 2022
 * 1F Q18 (cans in the ratio 5 : 3 : 2, some removed: cola as a percentage of
 * what is left) and June 2022 2H Q15 (pay in the ratio 6 : 5; both rise by
 * £1.50 and the ratio becomes 13 : 11). The examiner reports note that
 * students took the fraction and the percentage one after the other instead
 * of both from the same total.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** KS3, Foundation-stretch and Higher versions (see ALT). */
  e: Record<string, number>;
  ctx: number;
  name: string;
  other: string;
  total: number;
  r: number[]; // ratio parts
  fr: Q; // foundational: fraction of the first group
  pc: number; // foundational: percentage of the first group
  rem: [Q, Q]; // core: fractions removed from parts 2 and 3
  x: number; // stretch: one share (pence or years)
  k: number; // stretch: the increase
  after: [number, number];
}

const SPLIT = [
  { intro: 'A delivery company has a total of {n} cars and vans.', a: 'cars', b: 'vans', f: 'use electricity', p: 'use diesel', rest: 'use petrol', ask: 'cars that use petrol' },
  { intro: 'A cinema sold {n} tickets for a film.', a: 'adult tickets', b: 'child tickets', f: 'were VIP tickets', p: 'were bought online', rest: 'were bought at the cinema', ask: 'adult tickets that were bought at the cinema' },
  { intro: 'A garden centre has {n} trees and shrubs.', a: 'trees', b: 'shrubs', f: 'are apple trees', p: 'are pear trees', rest: 'are cherry trees', ask: 'cherry trees' },
];
const THREE = [
  { what: 'cans of drink', on: 'on a shelf', onThe: 'on the shelf', names: ['cola', 'lemonade', 'orange'], noun: 'cans' },
  { what: 'books', on: 'in a classroom', onThe: 'in the classroom', names: ['fiction', 'non-fiction', 'poetry'], noun: 'books' },
];

export default defineTemplate<V>({
  id: 'ratio-parts',
  title: 'Ratio with fractions, percentages and changes',
  strand: 'Ratio & Proportion',
  subtopic: 'Sharing in a ratio',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    const other_ = ALT[`${tier}.${level}`];
    if (other_) {
      const [name, other] = names(rng, 2);
      return retry(() => other_.gen(rng, { level, tier, e: {}, ctx: 0, name, other, total: 0, r: [], fr: Q.of(0), pc: 0, rem: [Q.of(0), Q.of(0)], x: 0, k: 0, after: [0, 0] }));
    }
    // Foundation Practice/Apply: the same questions, retried on the same stream so a
    // first draw that misses a constraint does not hand back to the engine. Higher stretch is unchanged.
    return level === 'stretch' ? original(rng, level, tier) : retry(() => original(rng, level, tier));
  },

  validate(v) {
    if (alt(v)) return Object.values(v.e).every((x) => x >= 0) ? [] : ['positive values'];
    return v.level === 'stretch' && v.after[0] * v.r[1] === v.after[1] * v.r[0] ? ['ratio unchanged'] : [];
  },

  render(v) {
    if (alt(v)) return alt(v)!.render(v);
    if (v.level === 'foundational') {
      const c = SPLIT[v.ctx];
      return {
        stem: lines(c.intro.replace('{n}', String(v.total)), `the number of ${c.a} : the number of ${c.b} = ${ratio(...v.r)}`, `${frac(v.fr)} of the ${c.a} ${c.f}.`, `${v.pc}% of the ${c.a} ${c.p}.`, `The rest of the ${c.a} ${c.rest}.`),
        parts: [single(4, text(`Work out the number of ${c.ask}.`), text('You must show all your working.'))],
      };
    }
    if (v.level === 'core') {
      const c = THREE[v.ctx];
      const [n1, n2, n3] = c.names;
      return {
        stem: lines(`There are ${v.total} ${c.what} ${c.on}.`, `Each one is ${n1} or ${n2} or ${n3}.`, `the number of ${n1} ${c.noun} : the number of ${n2} ${c.noun} : the number of ${n3} ${c.noun} = ${ratio(...v.r)}`, `${frac(v.rem[0])} of the ${n2} ${c.noun} and ${frac(v.rem[1])} of the ${n3} ${c.noun} are removed.`),
        parts: [single(5, text(`Work out the number of ${n1} ${c.noun} as a percentage of the total number of ${c.noun} left ${c.onThe}.`))],
      };
    }
    const [a, b] = v.r;
    if (v.ctx === 0) {
      return {
        stem: lines(`The ratio of ${v.name}’s hourly pay to ${v.other}’s hourly pay is ${ratio(a, b)}`, `Both ${v.name} and ${v.other} get an increase of ${money(v.k, true)} in their hourly pay.`, `The ratio of ${v.name}’s hourly pay to ${v.other}’s hourly pay is now ${ratio(...v.after)}`),
        parts: [single(4, text(`Work out ${v.name}’s hourly pay before the increase.`))],
      };
    }
    return {
      stem: lines(`The ratio of ${v.name}’s age to ${v.other}’s age is ${ratio(a, b)}`, `In ${v.k} years’ time, the ratio of their ages will be ${ratio(...v.after)}`),
      parts: [single(4, text(`Work out ${v.name}’s age now.`))],
    };
  },

  answer(v) {
    if (alt(v)) return alt(v)!.answer(v);
    if (v.level === 'foundational') {
      const first = (v.total * v.r[0]) / (v.r[0] + v.r[1]);
      return [{ text: `${first - v.fr.mul(first).toInt() - (first * v.pc) / 100}` }];
    }
    if (v.level === 'core') {
      const { parts, left } = coreNums(v);
      return [{ text: `${dec(Q.of(parts[0] * 100, left))}%` }];
    }
    return [{ text: v.ctx === 0 ? money(v.r[0] * v.x, true) : `${v.r[0] * v.x} years` }];
  },

  markScheme(v) {
    if (alt(v)) return alt(v)!.scheme(v);
    if (v.level === 'foundational') {
      const c = SPLIT[v.ctx];
      const s = v.r[0] + v.r[1];
      const first = (v.total * v.r[0]) / s;
      const f = v.fr.mul(first).toInt();
      const p = (first * v.pc) / 100;
      return [
        [
          step('P1', `${v.total} ${DIV} ${s} = ${v.total / s}, ${v.total / s} ${TIMES} ${v.r[0]} = ${first} ${c.a}`, `Share ${v.total} in the ratio ${ratio(...v.r)}: ${s} parts altogether.`),
          step('P1', `${frac(v.fr)} of ${first} = ${f}`, `The fraction is of the ${first} ${c.a}, not of all ${v.total}.`),
          step('P1', `${v.pc}% of ${first} = ${p}`, `The percentage is ALSO of the ${first}: don’t take it from what is left.`),
          step('A1', `${first} − ${f} − ${p} = ${first - f - p}`, 'The rest is what is left.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const c = THREE[v.ctx];
      const [n1, n2, n3] = c.names;
      const { parts, removed, left } = coreNums(v);
      const s = v.r.reduce((x, y) => x + y, 0);
      return [
        [
          step('P1', `${v.total} ${DIV} ${s} = ${v.total / s}; ${n1} ${parts[0]}, ${n2} ${parts[1]}, ${n3} ${parts[2]}`, `${s} parts altogether: find each amount.`),
          step('P1', `${frac(v.rem[0])} ${TIMES} ${parts[1]} = ${removed[0]}, ${frac(v.rem[1])} ${TIMES} ${parts[2]} = ${removed[1]}`, 'Work out how many are removed of each.'),
          step('P1', `${v.total} − ${removed[0]} − ${removed[1]} = ${left}`, `The total ${c.onThe} afterwards. The ${n1} ${c.noun} are all still there.`),
          step('P1', `$\\frac{${parts[0]}}{${left}} \\times 100$`, 'As a percentage of what is LEFT, not of the original total.'),
          step('A1', `${dec(Q.of(parts[0] * 100, left))}%`, 'Check it is less than 100%.'),
        ],
      ];
    }
    const [a, b] = v.r;
    const [c, d] = v.after;
    const k = v.k;
    const unit = v.ctx === 0 ? (n: number) => money(n, true) : (n: number) => `${n}`;
    return [
      [
        step('P1', `${v.name} = ${a}x, ${v.other} = ${b}x`, 'Use x for one share of the first ratio.'),
        step('P1', `$\\frac{${a}x + ${v.ctx === 0 ? dec(Q.of(k, 100)) : k}}{${b}x + ${v.ctx === 0 ? dec(Q.of(k, 100)) : k}} = \\frac{${c}}{${d}}$`, `Add ${unit(k)} to both, then set the new ratio equal to ${ratio(c, d)}.`),
        step('P1', `$${d}(${a}x + ${v.ctx === 0 ? dec(Q.of(k, 100)) : k}) = ${c}(${b}x + ${v.ctx === 0 ? dec(Q.of(k, 100)) : k})$, so $x = ${v.ctx === 0 ? dec(Q.of(v.x, 100)) : v.x}$`, 'Cross-multiply, expand and solve.'),
        step('A1', v.ctx === 0 ? money(a * v.x, true) : `${a * v.x} years`, v.ctx === 0 ? `Check: the new pay is ${unit(a * v.x + k)} and ${unit(b * v.x + k)}, in the ratio ${ratio(c, d)}` : `Check: in ${k} years they will be ${a * v.x + k} and ${b * v.x + k}, in the ratio ${ratio(c, d)}`),
      ],
    ];
  },

  check(v, answers) {
    if (alt(v)) return alt(v)!.check(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      // Count the vehicles one category at a time with exact fractions.
      const first = Q.of(v.total * v.r[0], v.r[0] + v.r[1]);
      const rest = first.mul(Q.of(1).sub(v.fr).sub(Q.of(v.pc, 100)));
      if (!rest.eq(Q.of(answers[0].text))) p.push('rest');
      return p;
    }
    if (v.level === 'core') {
      const s = v.r.reduce((x, y) => x + y, 0);
      const share = (i: number) => Q.of(v.total * v.r[i], s);
      const left = Q.of(v.total).sub(share(1).mul(v.rem[0])).sub(share(2).mul(v.rem[1]));
      if (!share(0).div(left).mul(100).eq(Q.of(answers[0].text.replace('%', '')))) p.push('percentage');
      return p;
    }
    // Search every whole number of pence / years for the first amount.
    const shown = v.ctx === 0 ? Math.round(Number(answers[0].text.replace(/[£,]/g, '')) * 100) : Number(answers[0].text.replace(' years', ''));
    const [a, b] = v.r;
    if (shown % a !== 0) return ['not a multiple of the first part'];
    const B = (shown / a) * b;
    if ((shown + v.k) * v.after[1] !== (B + v.k) * v.after[0]) p.push('new ratio');
    return p;
  },

  key: (v) => (alt(v) ? `${v.tier}|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.ctx}|${v.total}|${v.r}|${v.fr}|${v.pc}|${v.rem}|${v.x}|${v.k}`,
});

function coreNums(v: V) {
  const s = v.r.reduce((x, y) => x + y, 0);
  const parts = v.r.map((p) => (v.total / s) * p);
  const removed = [v.rem[0].mul(parts[1]).toInt(), v.rem[1].mul(parts[2]).toInt()];
  return { parts, removed, left: v.total - removed[0] - removed[1] };
}

// ---------------------------------------------------------------- other tiers
// Foundation keeps foundational and core above; Higher keeps the stretch above
// (from a Higher paper). KS3 is scaffolded and uses a difference, then reasons
// with an unchanged quantity; Foundation stretch works backwards from the rest;
// Higher combines both groups and uses algebra with percentage changes.

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
const alt = (v: V): Alt | undefined => ALT[`${v.tier}.${v.level}`];
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 200) throw e;
    }
  }
}
const FRACS = [Q.of(1, 2), Q.of(1, 3), Q.of(1, 4), Q.of(1, 5), Q.of(2, 3), Q.of(3, 4), Q.of(2, 5), Q.of(3, 5), Q.of(1, 8), Q.of(3, 8)];
const qi = (n: number, d: number) => Q.of(n, d);
const SOME = ['A delivery company has some cars and vans.', 'A cinema sold some tickets for a film.', 'A garden centre has some trees and shrubs.'];
const ALL = ['cars and vans', 'tickets sold', 'trees and shrubs'];
const ADD = [
  { a: 'men', b: 'women', where: 'in a choir', whereThe: 'in the choir', join: (k: number) => `${k} more women join the choir.` },
  { a: 'fiction books', b: 'non-fiction books', where: 'in a library', whereThe: 'in the library', join: (k: number) => `The library buys ${k} more non-fiction books.` },
  { a: 'adults', b: 'children', where: 'at a party', whereThe: 'at the party', join: (k: number) => `${k} more children arrive at the party.` },
];
const TWO = [
  { a: 'Year 10 students', b: 'Year 11 students', all: 'students', intro: 'A school has {n} students in Year 10 and Year 11.', prop: 'walk to school' },
  { a: 'adults', b: 'children', all: 'people', intro: '{n} people went to a concert. Each person was an adult or a child.', prop: 'bought their ticket online' },
];
const GROW = [
  { a: 'members under 30', b: 'members aged 30 or over', all: 'members', intro: 'A gym has members who are under 30 and members who are aged 30 or over.', when: 'One year later' },
  { a: 'red cars', b: 'blue cars', all: 'cars', intro: 'A car dealer has only red cars and blue cars.', when: 'One month later' },
];
const lcmI = (a: number, b: number) => (a * b) / gcdInt(a, b);

const ALT: Record<string, Alt> = {
  // KS3 Practice: share in a ratio, then a fraction of one share.
  'KS3.foundational': {
    gen(rng, v) {
      const r = [rng.int(1, 7), rng.int(1, 9)];
      ensure(gcdInt(r[0], r[1]) === 1 && r[0] !== r[1], 'ratio in simplest form');
      const fr = rng.pick(FRACS.slice(0, 6));
      const unit = rng.int(3, 20);
      const first = unit * r[0];
      ensure(fr.mul(first).isInt() && first >= 12 && unit * (r[0] + r[1]) <= 200, 'whole numbers');
      return { ...v, ctx: rng.int(0, SPLIT.length - 1), r, fr, total: unit * (r[0] + r[1]), e: { u: unit } };
    },
    render(v) {
      const c = SPLIT[v.ctx];
      return {
        stem: lines(c.intro.replace('{n}', String(v.total)), `the number of ${c.a} : the number of ${c.b} = ${ratio(...v.r)}`),
        parts: [part('a', 2, text(`Work out the number of ${c.a}.`)), part('b', 2, text(`${frac(v.fr)} of the ${c.a} ${c.f}.`), text(`Work out how many of the ${c.a} ${c.f}.`))],
      };
    },
    answer(v) {
      const first = v.e.u * v.r[0];
      return [{ text: int(first) }, { text: int(v.fr.mul(first).toInt()) }];
    },
    scheme(v) {
      const c = SPLIT[v.ctx];
      const s = v.r[0] + v.r[1];
      const first = v.e.u * v.r[0];
      return [
        [step('M1', `${v.r[0]} + ${v.r[1]} = ${s} parts; ${v.total} ${DIV} ${s} = ${v.e.u}`, 'Add the parts of the ratio, then find one part.'), step('A1', `${v.r[0]} ${TIMES} ${v.e.u} = ${first}`, `The ${c.a} have ${v.r[0]} part${v.r[0] === 1 ? '' : 's'}.`)],
        [step('M1', `${first} ${DIV} ${v.fr.d} ${TIMES} ${v.fr.n}`, 'To find a fraction of an amount, divide by the bottom and multiply by the top.'), step('A1', int(v.fr.mul(first).toInt()), `This is a fraction of the ${first} ${c.a}, not of all ${v.total}.`)],
      ];
    },
    check(v, a) {
      // Fraction of the total that is in the first group.
      const first = qi(v.total * v.r[0], v.r[0] + v.r[1]);
      return a[0].text === int(first.toInt()) && a[1].text === int(first.mul(v.fr).toInt()) ? [] : ['amounts'];
    },
  },
  // KS3 Apply: a three-part ratio and a difference; find the total.
  'KS3.core': {
    gen(rng, v) {
      const r = [rng.int(1, 7), rng.int(1, 6), rng.int(1, 7)];
      ensure(gcdInt(gcdInt(r[0], r[1]), r[2]) === 1 && r[0] !== r[2] && new Set(r).size === 3, 'ratio in simplest form');
      const u = rng.int(3, 20);
      ensure(u * (r[0] + r[1] + r[2]) <= 300, 'not too many');
      return { ...v, ctx: rng.int(0, THREE.length - 1), r, e: { u } };
    },
    render(v) {
      const c = THREE[v.ctx];
      const [n1, n2, n3] = c.names;
      const [big, small] = v.r[0] > v.r[2] ? [n1, n3] : [n3, n1];
      return {
        stem: lines(`There are some ${c.what} ${c.on}.`, `Each one is ${n1} or ${n2} or ${n3}.`, `the number of ${n1} ${c.noun} : the number of ${n2} ${c.noun} : the number of ${n3} ${c.noun} = ${ratio(...v.r)}`, `There are ${Math.abs(v.r[0] - v.r[2]) * v.e.u} more ${big} ${c.noun} than ${small} ${c.noun}.`),
        parts: [single(3, text(`Work out the total number of ${c.noun} ${c.onThe}.`))],
      };
    },
    answer: (v) => [{ text: int(v.e.u * (v.r[0] + v.r[1] + v.r[2])) }],
    scheme(v) {
      const d = Math.abs(v.r[0] - v.r[2]);
      const s = v.r[0] + v.r[1] + v.r[2];
      return [
        [
          step('M1', `${Math.max(v.r[0], v.r[2])} ${MINUS} ${Math.min(v.r[0], v.r[2])} = ${d} part${d === 1 ? '' : 's'}`, 'The difference is worth this many parts of the ratio.'),
          step('M1', `${d * v.e.u} ${DIV} ${d} = ${v.e.u}, and ${s} parts altogether`, 'Find one part, then count all the parts.'),
          step('A1', `${s} ${TIMES} ${v.e.u} = ${int(s * v.e.u)}`, 'Check the difference with your amounts.'),
        ],
      ];
    },
    check(v, a) {
      // Brute force on the size of one part.
      const d = Math.abs(v.r[0] - v.r[2]) * v.e.u;
      for (let u = 1; u < 1000; u++) if (Math.abs(v.r[0] - v.r[2]) * u === d) return a[0].text === int(u * (v.r[0] + v.r[1] + v.r[2])) ? [] : ['total'];
      return ['no part size'];
    },
  },
  // KS3 Extend: more of one group join; the other group is unchanged.
  'KS3.stretch': {
    gen(rng, v) {
      const a = rng.int(1, 7);
      const b = rng.int(1, 9);
      ensure(gcdInt(a, b) === 1 && a !== b, 'ratio in simplest form');
      const u = rng.int(2, 12);
      const k = rng.int(1, 6) * rng.int(1, 4);
      const A = a * u;
      const B = b * u + k;
      const g = gcdInt(A, B);
      ensure(A / g <= 15 && B / g <= 25 && A / g !== a && B / g !== b, 'a new ratio with small numbers');
      ensure(lcmI(a, A / g) <= 30, 'manageable scaling');
      return { ...v, ctx: rng.int(0, ADD.length - 1), e: { a, b, u, k, m: A / g, n: B / g } };
    },
    render(v) {
      const c = ADD[v.ctx];
      const { a, b, k, m, n } = v.e;
      return {
        stem: lines(`The ratio of the number of ${c.a} to the number of ${c.b} ${c.where} is ${ratio(a, b)}`, c.join(k), `The ratio of the number of ${c.a} to the number of ${c.b} is now ${ratio(m, n)}`),
        parts: [single(4, text(`Work out the number of ${c.a} ${c.whereThe}.`))],
      };
    },
    answer: (v) => [{ text: int(v.e.a * v.e.u) }],
    scheme(v) {
      const c = ADD[v.ctx];
      const { a, b, u, k, m, n } = v.e;
      const L = lcmI(a, m);
      const b1 = (b * L) / a;
      const b2 = (n * L) / m;
      return [
        [
          step('P1', [a === L ? ratio(a, b) : `${ratio(a, b)} = ${ratio(L, b1)}`, m === L ? ratio(m, n) : `${ratio(m, n)} = ${ratio(L, b2)}`].join(' and '), `The number of ${c.a} does not change, so make the numbers of ${c.a} the same in both ratios.`),
          step('P1', `${b2} ${MINUS} ${b1} = ${b2 - b1} part${b2 - b1 === 1 ? '' : 's'}`, `The extra ${c.b} make up the change in parts.`),
          step('P1', `${k} ${DIV} ${b2 - b1} = ${k / (b2 - b1)}`, 'So this is one part.'),
          step('A1', `${L} ${TIMES} ${k / (b2 - b1)} = ${a * u}`, `Check: ${a * u} : ${b * u} is ${ratio(a, b)}, and ${a * u} : ${b * u + k} is ${ratio(m, n)}`),
        ],
      ];
    },
    check(v, a) {
      // Try every size of the first group.
      const { a: ra, b, k, m, n } = v.e;
      const sols: number[] = [];
      for (let A = ra; A <= 2000; A += ra) {
        const B = (A / ra) * b;
        if ((B + k) * m === A * n) sols.push(A);
      }
      return sols.length === 1 && a[0].text === int(sols[0]) ? [] : [`${sols.length} solutions`];
    },
  },
  // Foundation Extend: from the number in "the rest" back to the total.
  'F.stretch': {
    gen(rng, v) {
      const r = [rng.int(1, 7), rng.int(1, 9)];
      ensure(gcdInt(r[0], r[1]) === 1 && r[0] !== r[1], 'ratio in simplest form');
      const fr = rng.pick([Q.of(1, 8), Q.of(1, 4), Q.of(1, 5), Q.of(1, 2), Q.of(2, 5), Q.of(3, 8)]);
      const pc = rng.pick([10, 20, 25, 30, 40, 15]);
      const rest = Q.of(1).sub(fr).sub(Q.of(pc, 100));
      ensure(rest.gt(Q.of(1, 10)), 'some are left over');
      const unit = rng.int(4, 30);
      const total = unit * (r[0] + r[1]);
      const first = unit * r[0];
      ensure(fr.mul(first).isInt() && Q.of(pc * first, 100).isInt() && total <= 400 && first >= 20, 'whole numbers');
      return { ...v, ctx: rng.int(0, SPLIT.length - 1), r, fr, pc, total, e: { u: unit } };
    },
    render(v) {
      const c = SPLIT[v.ctx];
      const first = v.e.u * v.r[0];
      const rest = Q.of(first).mul(Q.of(1).sub(v.fr).sub(Q.of(v.pc, 100))).toInt();
      return {
        stem: lines(SOME[v.ctx], `the number of ${c.a} : the number of ${c.b} = ${ratio(...v.r)}`, `${frac(v.fr)} of the ${c.a} ${c.f}.`, `${v.pc}% of the ${c.a} ${c.p}.`, `The rest of the ${c.a} ${c.rest}.`, `There are ${rest} ${c.ask}.`),
        parts: [single(4, text(`Work out the total number of ${ALL[v.ctx]}.`))],
      };
    },
    answer: (v) => [{ text: int(v.total) }],
    scheme(v) {
      const c = SPLIT[v.ctx];
      const first = v.e.u * v.r[0];
      const restF = Q.of(1).sub(v.fr).sub(Q.of(v.pc, 100));
      const rest = restF.mul(first).toInt();
      const pcRest = restF.mul(100);
      return [
        [
          step('P1', `${frac(v.fr)} = ${dec(v.fr.mul(100))}%; 100% ${MINUS} ${dec(v.fr.mul(100))}% ${MINUS} ${v.pc}% = ${dec(pcRest)}%`, `Write the fraction as a percentage, then find the percentage of the ${c.a} left for “the rest”.`),
          step('P1', `${dec(pcRest)}% of the ${c.a} is ${rest}, so 1% is ${dec(Q.of(rest).div(pcRest))} and 100% is ${first}`, `Work back to all the ${c.a}.`),
          step('P1', `${first} ${DIV} ${v.r[0]} = ${v.e.u}`, `The ${c.a} are ${v.r[0]} part${v.r[0] === 1 ? '' : 's'} of the ratio: find one part.`),
          step('A1', `${v.r[0] + v.r[1]} ${TIMES} ${v.e.u} = ${v.total}`, `${v.r[0]} + ${v.r[1]} = ${v.r[0] + v.r[1]} parts altogether.`),
        ],
      ];
    },
    check(v, a) {
      // Try every total that splits in the ratio; keep the ones that give the stated rest.
      const first = v.e.u * v.r[0];
      const want = Q.of(first).mul(Q.of(1).sub(v.fr).sub(Q.of(v.pc, 100)));
      const s = v.r[0] + v.r[1];
      const sols: number[] = [];
      for (let t = s; t <= 2000; t += s) if (Q.of((t / s) * v.r[0]).mul(Q.of(1).sub(v.fr).sub(Q.of(v.pc, 100))).eq(want)) sols.push(t);
      return sols.length === 1 && a[0].text === int(sols[0]) ? [] : [`${sols.length} totals`];
    },
  },
  // Higher Practice: a fraction of one group and a percentage of the other; percentage of everyone.
  'H.foundational': {
    gen(rng, v) {
      const r = [rng.int(1, 7), rng.int(1, 9)];
      ensure(gcdInt(r[0], r[1]) === 1 && r[0] !== r[1], 'ratio in simplest form');
      const fr = rng.pick(FRACS);
      const pc = rng.pick([10, 20, 25, 30, 40, 50, 60, 75, 15, 35]);
      const unit = rng.int(4, 40);
      const total = unit * (r[0] + r[1]);
      const x = fr.mul(unit * r[0]);
      const y = Q.of(pc * unit * r[1], 100);
      ensure(x.isInt() && y.isInt() && total <= 600 && total >= 60, 'whole numbers');
      ensure(x.add(y).mul(100).div(total).terminatesWithin(1), 'percentage to at most 1 dp');
      return { ...v, ctx: rng.int(0, TWO.length - 1), r, fr, pc, total, e: { u: unit } };
    },
    render(v) {
      const c = TWO[v.ctx];
      return {
        stem: lines(c.intro.replace('{n}', String(v.total)), `the number of ${c.a} : the number of ${c.b} = ${ratio(...v.r)}`, `${frac(v.fr)} of the ${c.a} ${c.prop}.`, `${v.pc}% of the ${c.b} ${c.prop}.`),
        parts: [single(4, text(`What percentage of all the ${c.all} ${c.prop}?`))],
      };
    },
    answer(v) {
      const x = v.fr.mul(v.e.u * v.r[0]);
      const y = Q.of(v.pc * v.e.u * v.r[1], 100);
      return [{ text: `${dec(x.add(y).mul(100).div(v.total))}%` }];
    },
    scheme(v) {
      const c = TWO[v.ctx];
      const A = v.e.u * v.r[0];
      const B = v.e.u * v.r[1];
      const x = v.fr.mul(A).toInt();
      const y = (v.pc * B) / 100;
      return [
        [
          step('P1', `${v.total} ${DIV} ${v.r[0] + v.r[1]} = ${v.e.u}; ${c.a} ${A}, ${c.b} ${B}`, 'Share the total in the ratio.'),
          step('P1', `${frac(v.fr)} of ${A} = ${x}`, `The fraction is of the ${c.a} only.`),
          step('P1', `${v.pc}% of ${B} = ${y}; ${x} + ${y} = ${x + y}`, `The percentage is of the ${c.b} only. Then add the two groups.`),
          step('A1', `$\\frac{${x + y}}{${v.total}} \\times 100$ = ${dec(Q.of((x + y) * 100, v.total))}%`, `As a percentage of all ${v.total}, not of one group.`),
        ],
      ];
    },
    check(v, a) {
      // Weighted average of the two group percentages.
      const s = v.r[0] + v.r[1];
      const pct = v.fr.mul(100).mul(Q.of(v.r[0], s)).add(Q.of(v.pc).mul(Q.of(v.r[1], s)));
      return a[0].text === `${dec(pct)}%` ? [] : ['percentage'];
    },
  },
  // Higher Apply: both groups change by a percentage; from the new total back to the start.
  'H.core': {
    gen(rng, v) {
      const r = [rng.int(1, 7), rng.int(1, 9)];
      ensure(gcdInt(r[0], r[1]) === 1 && r[0] !== r[1], 'ratio in simplest form');
      const p = rng.pick([10, 20, 25, 50, 30, 40]);
      const q = rng.pick([10, 20, 25, 50, 30, 40]);
      const up = rng.chance(0.5);
      const u = rng.int(2, 30) * rng.pick([2, 4, 5, 10]);
      const A = r[0] * u;
      const B = r[1] * u;
      ensure((A * (100 + p)) % 100 === 0 && (B * (100 - q)) % 100 === 0 && A + B <= 500, 'whole numbers after the changes');
      return { ...v, ctx: rng.int(0, GROW.length - 1), r, e: { u, p, q, flip: up ? 0 : 1 } };
    },
    render(v) {
      const c = GROW[v.ctx];
      const { u, p, q } = v.e;
      const after = (v.r[0] * u * (100 + p)) / 100 + (v.r[1] * u * (100 - q)) / 100;
      return {
        stem: lines(c.intro, `the number of ${c.a} : the number of ${c.b} = ${ratio(...v.r)}`, `${c.when}, the number of ${c.a} has increased by ${p}% and the number of ${c.b} has decreased by ${q}%.`, `There are now ${after} ${c.all} altogether.`),
        parts: [single(4, text(`Work out the number of ${c.a} at the start.`))],
      };
    },
    answer: (v) => [{ text: int(v.r[0] * v.e.u) }],
    scheme(v) {
      const c = GROW[v.ctx];
      const { u, p, q } = v.e;
      const ma = Q.of(100 + p, 100);
      const mb = Q.of(100 - q, 100);
      const coef = ma.mul(v.r[0]).add(mb.mul(v.r[1]));
      const after = coef.mul(u);
      return [
        [
          step('P1', `${c.a} = ${v.r[0] === 1 ? '' : v.r[0]}x, ${c.b} = ${v.r[1] === 1 ? '' : v.r[1]}x`, 'Use x for one part of the ratio at the start.'),
          step('P1', `${dec(ma)} ${TIMES} ${v.r[0] === 1 ? '' : v.r[0]}x + ${dec(mb)} ${TIMES} ${v.r[1] === 1 ? '' : v.r[1]}x = ${dec(coef)}x`, `Increase by ${p}%: × ${dec(ma)}. Decrease by ${q}%: × ${dec(mb)}.`),
          step('P1', `${dec(coef)}x = ${dec(after)}, so x = ${u}`, 'This is the new total: solve for x.'),
          step('A1', `${v.r[0]} ${TIMES} ${u} = ${v.r[0] * u}`, `Check: ${v.r[0] * u} + ${p}% and ${v.r[1] * u} − ${q}% make ${dec(after)}`),
        ],
      ];
    },
    check(v, a) {
      // Try every starting size of the first group.
      const { u, p, q } = v.e;
      const after = Q.of(v.r[0] * u * (100 + p), 100).add(Q.of(v.r[1] * u * (100 - q), 100));
      const sols: number[] = [];
      for (let x = 1; x <= 1000; x++) if (Q.of(v.r[0] * x * (100 + p), 100).add(Q.of(v.r[1] * x * (100 - q), 100)).eq(after)) sols.push(v.r[0] * x);
      return sols.length === 1 && a[0].text === int(sols[0]) ? [] : [`${sols.length} solutions`];
    },
  },
};

/** The original Foundation and Higher generation (unchanged). */
function original(rng: Rng, level: V['level'], tier: Tier): V {
  const [name, other] = names(rng, 2);
  const base: V = { level, tier, e: {}, ctx: 0, name, other, total: 0, r: [], fr: Q.of(0), pc: 0, rem: [Q.of(0), Q.of(0)], x: 0, k: 0, after: [0, 0] };
  if (level === 'foundational') {
    const r = [rng.int(1, 7), rng.int(1, 9)];
    ensure(gcdInt(r[0], r[1]) === 1 && r[0] !== r[1], 'ratio in simplest form');
    const fr = rng.pick([Q.of(1, 8), Q.of(1, 4), Q.of(1, 5), Q.of(1, 3), Q.of(2, 5), Q.of(3, 8)]);
    const pc = rng.pick([10, 20, 25, 30, 40, 15]);
    ensure(fr.add(Q.of(pc, 100)).lt(Q.of(9, 10)), 'some are left over');
    const unit = rng.int(4, 30);
    const total = unit * (r[0] + r[1]);
    const first = unit * r[0];
    ensure(fr.mul(first).isInt() && Q.of(pc * first, 100).isInt() && total <= 400, 'whole numbers');
    ensure(first >= 20 && total >= 60, 'big enough to need working');
    return { ...base, ctx: rng.int(0, SPLIT.length - 1), r, fr, pc, total };
  }
  if (level === 'core') {
    const r = [rng.int(2, 7), rng.int(1, 5), rng.int(1, 5)];
    ensure(gcdInt(gcdInt(r[0], r[1]), r[2]) === 1 && r[1] !== r[2], 'ratio in simplest form');
    const rem: [Q, Q] = [rng.pick([Q.of(1, 2), Q.of(1, 3), Q.of(2, 3), Q.of(1, 4), Q.of(3, 4)]), rng.pick([Q.of(1, 2), Q.of(1, 3), Q.of(1, 4), Q.of(1, 5)])];
    const unit = rng.int(5, 40);
    const total = unit * (r[0] + r[1] + r[2]);
    const parts = r.map((p) => p * unit);
    ensure(rem[0].mul(parts[1]).isInt() && rem[1].mul(parts[2]).isInt() && total <= 480, 'whole numbers removed');
    const left = total - rem[0].mul(parts[1]).toInt() - rem[1].mul(parts[2]).toInt();
    ensure(Q.of(parts[0] * 100, left).terminatesWithin(1), 'a percentage to at most 1 dp');
    return { ...base, ctx: rng.int(0, THREE.length - 1), r, rem, total };
  }
  // Stretch: a : b becomes c : d when k is added to both.
  const isPay = rng.chance(0.5);
  const [a, b] = rng.pick([[6, 5], [5, 4], [4, 3], [7, 5], [5, 3], [7, 6], [3, 2], [8, 5]]);
  const x = isPay ? rng.int(150, 400) : rng.int(2, 9); // pence per part, or years per part
  const k = isPay ? rng.step(50, 300, 25) : rng.int(2, 15);
  const A = a * x + k;
  const B = b * x + k;
  const g = gcdInt(A, B);
  const after: [number, number] = [A / g, B / g];
  ensure(after[0] <= 30 && after[1] <= 30 && !(after[0] === a && after[1] === b), 'a new ratio with small numbers');
  if (isPay) ensure((a * x) % 5 === 0 && (b * x) % 5 === 0, 'pay in multiples of 5p');
  return { ...base, ctx: isPay ? 0 : 1, r: [a, b], x, k, after };
}
