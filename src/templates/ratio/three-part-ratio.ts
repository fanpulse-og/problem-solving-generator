import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { ensure, frac, int, ratio, reject } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';
import { THREE_WAY_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 24 2F Q20 / 2H Q6 (C grams of chocolate shared 2 : 5 : 8,
 * largest − smallest = 390 g). Stretch gives the ratio as "twice as much"
 * statements that must be turned into a ratio first.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  people: string[];
  ctx: (typeof THREE_WAY_CONTEXTS)[number];
  r: [number, number, number];
  unit: number;
  ask: 'total' | 'middle';
  // stretch multipliers: A = m × B, C = n × A
  m: number;
  n: number;
  // foundational (a)
  fr: [number, number, number];
  fUnit: number;
  tier?: Tier;
  // H foundational: A gets fraction f; B and C share the rest p : q (scale k)
  f?: Q;
  k?: number;
  // H core / stretch: C gives g to A (core, then equal) or to B (stretch, then B : C = p : q)
  g?: number;
  p?: number;
  q?: number;
}

const sum = (r: number[]) => r.reduce((a, b) => a + b, 0);
const q = (v: V, x: number) => `${int(x)} ${v.ctx.unit}`;

function pickRatio(rng: { int(a: number, b: number): number }, max: number): [number, number, number] {
  for (;;) {
    const r: [number, number, number] = [rng.int(1, max), rng.int(1, max), rng.int(1, max)];
    if (new Set(r).size === 3 && gcdInt(gcdInt(r[0], r[1]), r[2]) === 1) return r;
  }
}

export default defineTemplate<V>({
  id: 'ratio-three-part',
  title: 'Three-part ratio from a difference',
  strand: 'Ratio & Proportion',
  subtopic: 'Sharing in a ratio',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  calculator: 'either',

  generate({ rng, tier, level }) {
    const t: Tier = tier;
    if (t === 'KS3') return ks3Generate(rng, level);
    if (t === 'H') return higherGenerate(rng, level);
    const people = names(rng, 3);
    const ctx = rng.pick(THREE_WAY_CONTEXTS);
    const max = tier === 'KS3' ? 6 : 9;
    let r = pickRatio(rng, max);
    let m = 0,
      n = 0;
    if (level === 'stretch') {
      m = rng.int(2, 4);
      n = rng.int(2, 3);
      r = [m, 1, m * n];
    }
    const unit = ctx.unitShort === 'g' ? rng.step(5, 80, 5) : rng.int(2, tier === 'KS3' ? 10 : 20);
    const v: V = { level, people, ctx, r, unit, ask: level === 'core' && rng.chance(0.3) ? 'middle' : 'total', m, n, fr: [1, 1, 1], fUnit: 0 };
    if (level === 'foundational') {
      v.fr = pickRatio(rng, 5);
      v.fUnit = ctx.unitShort === 'g' ? rng.step(10, 50, 10) : rng.int(2, 10);
      ensure(v.fr.join() !== r.join(), 'different ratio for (a)');
    }
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.tier === 'H' && v.level === 'foundational') return v.f!.gt(0) && v.f!.lt(1) && v.k! > 0 ? [] : ['fraction'];
    if (Math.max(...v.r) === Math.min(...v.r)) p.push('no difference');
    if (v.unit <= 0) p.push('unit');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherRender(v);
    const [A, B, C] = v.people;
    const between = `${A}, ${B} and ${C}`;
    const D = (Math.max(...v.r) - Math.min(...v.r)) * v.unit;
    const totalAsk = `Work out the total amount of ${v.ctx.what} shared.`;
    if (v.level === 'stretch') {
      const big = v.people[v.r.indexOf(Math.max(...v.r))];
      const small = v.people[v.r.indexOf(Math.min(...v.r))];
      return {
        stem: lines(
          `Some ${v.ctx.what} is shared between ${between}.`,
          `${A} gets ${times(v.m)} as much ${v.ctx.what} as ${B}.`,
          `${C} gets ${times(v.n)} as much ${v.ctx.what} as ${A}.`,
          `${big} gets ${q(v, D)} more ${v.ctx.what} than ${small}.`,
        ),
        parts: [single(4, text(totalAsk))],
      };
    }
    const stemLine = `${v.ctx.symbol} ${v.ctx.unit} of ${v.ctx.what} is shared between ${between} in the ratio ${ratio(...v.r)}`;
    const diffLine = `The difference between the largest share and the smallest share is ${q(v, D)}.`;
    if (v.level === 'foundational') {
      const T = sum(v.fr) * v.fUnit;
      return {
        stem: [],
        parts: [
          part('a', 2, text(`${int(T)} ${v.ctx.unit} of ${v.ctx.what} is shared between ${between} in the ratio ${ratio(...v.fr)}`), text(`Work out the largest share.`)),
          part('b', 2, text(stemLine), text(diffLine), text(`Work out the value of ${v.ctx.symbol}`)),
        ],
      };
    }
    return {
      stem: lines(stemLine, diffLine),
      parts: [single(3, text(v.ask === 'total' ? `Work out the value of ${v.ctx.symbol}` : `Work out the amount of ${v.ctx.what} that ${B} gets.`))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherAnswer(v);
    const total = sum(v.r) * v.unit;
    if (v.level === 'foundational') return [{ text: q(v, Math.max(...v.fr) * v.fUnit) }, { text: `${v.ctx.symbol} = ${int(total)}` }];
    if (v.level === 'stretch') return [{ text: q(v, total) }];
    return [{ text: v.ask === 'total' ? `${v.ctx.symbol} = ${int(total)}` : q(v, v.r[1] * v.unit) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherScheme(v);
    const hi = Math.max(...v.r);
    const lo = Math.min(...v.r);
    const D = (hi - lo) * v.unit;
    const total = sum(v.r) * v.unit;
    const onePart = step('P1', `${hi} ${MINUS} ${lo} = ${hi - lo} parts, ${int(D)} ${DIV} ${hi - lo} = ${int(v.unit)}`, `The difference is ${hi - lo} parts of the ratio, so find one part.`);
    const scale = step('P1', `${v.r.join(' + ')} = ${sum(v.r)} parts, ${sum(v.r)} ${TIMES} ${int(v.unit)}`, 'All the parts together make the total.');
    if (v.level === 'foundational') {
      const T = sum(v.fr) * v.fUnit;
      const fh = Math.max(...v.fr);
      return [
        [step('M1', `${int(T)} ${DIV} ${sum(v.fr)} = ${int(v.fUnit)}`, 'Add up the ratio to get the number of parts, then find one part.'), step('A1', `${fh} ${TIMES} ${int(v.fUnit)} = ${q(v, fh * v.fUnit)}`, 'The largest share has the most parts.')],
        [step('M1', `${int(D)} ${DIV} (${hi} ${MINUS} ${lo}) = ${int(v.unit)}`, 'One part is the difference divided by the difference in parts.'), step('A1', `${sum(v.r)} ${TIMES} ${int(v.unit)} = ${int(total)}`, '')],
      ].map((ps) => ps.map((s) => (s.note ? s : { ...s, note: 'Multiply one part by the total number of parts.' })));
    }
    if (v.level === 'stretch') {
      const [A, B, C] = v.people;
      return [
        [
          step('P1', `${B} = 1 part, ${A} = ${v.m} parts, ${C} = ${v.m} ${TIMES} ${v.n} = ${v.m * v.n} parts, so ${A} : ${B} : ${C} = ${ratio(...v.r)}`, `Let the person who gets the least have 1 part.`),
          onePart,
          scale,
          step('A1', q(v, total), 'Check the difference using your shares.'),
        ],
      ];
    }
    if (v.ask === 'middle') {
      return [[onePart, step('P1', `${v.people[1]} gets ${v.r[1]} parts: ${v.r[1]} ${TIMES} ${int(v.unit)}`, `${v.people[1]} is the second number in the ratio.`), step('A1', q(v, v.r[1] * v.unit), '')].map((s) => (s.note ? s : { ...s, note: 'Remember the units.' }))];
    }
    return [[onePart, scale, step('A1', `${v.ctx.symbol} = ${int(total)}`, 'Check: the largest share minus the smallest share should give the difference.')]];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return otherCheck(v, answers);
    const p: string[] = [];
    const shares = v.r.map((x) => x * v.unit);
    const D = Math.max(...shares) - Math.min(...shares);
    // Recover the unit from the difference by trial (independent of the formula).
    let u = 0;
    for (let t = 1; t <= 10000; t++) if ((Math.max(...v.r) - Math.min(...v.r)) * t === D) u = t;
    if (u !== v.unit) p.push('unit not recovered');
    if (v.level === 'stretch') {
      const [a, b, c] = shares;
      if (a !== v.m * b || c !== v.n * a) p.push('statements broken');
    }
    const last = answers[answers.length - 1].text;
    const total = shares[0] + shares[1] + shares[2];
    if (v.level !== 'core' || v.ask === 'total') {
      if (!last.includes(int(total))) p.push('total answer');
    } else if (last !== q(v, shares[1])) p.push('middle answer');
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.f}|${v.k}|${v.g}|${v.p}|${v.q}|` : ''}${v.r.join(':')}|${v.unit}|${v.ask}|${v.fr.join(':')}|${v.fUnit}`,
});

function times(k: number): string {
  return k === 2 ? 'twice' : k === 3 ? 'three times' : k === 4 ? 'four times' : `${k} times`;
}

// ---------------------------------------------------------------- KS3 and Higher versions
//
// KS3:  foundational shares a total and asks a fraction; core gives one person's
//       share; stretch turns "times as much" statements into a ratio and shares a total.
// H:    foundational mixes a fraction with a ratio; core and stretch change the
//       ratio after one person gives some away (an equation in one part).

const blankV = (level: V['level'], tier: Tier, people: string[], ctx: V['ctx'], r: [number, number, number], unit: number): V => ({ level, tier, people, ctx, r, unit, ask: 'total', m: 0, n: 0, fr: [1, 1, 1], fUnit: 0 });
/** "3$x$", or "$x$" for one part. */
const cx = (k: number) => `${k === 1 ? '' : k}$x$`;
const cxt = (k: number) => `${k === 1 ? '' : k}x`;
const unitFor = (rng: Rng, ctx: V['ctx'], hi: number) => (ctx.unitShort === 'g' ? rng.step(5, hi * 5, 5) : rng.int(2, hi));

function ks3Generate(rng: Rng, level: V['level']): V {
  const people = names(rng, 3);
  const ctx = rng.pick(THREE_WAY_CONTEXTS);
  if (level === 'stretch') {
    const m = rng.int(2, 4);
    const n = rng.int(2, 3);
    const v = blankV(level, 'KS3', people, ctx, [m, 1, m * n], unitFor(rng, ctx, 12));
    return { ...v, m, n };
  }
  return blankV(level, 'KS3', people, ctx, pickRatio(rng, 6), unitFor(rng, ctx, 12));
}

function higherGenerate(rng: Rng, level: V['level']): V {
  const people = names(rng, 3);
  const ctx = rng.pick(THREE_WAY_CONTEXTS);
  if (level === 'foundational') {
    const f = rng.pick([Q.of(1, 4), Q.of(1, 3), Q.of(2, 5), Q.of(3, 10), Q.of(1, 5), Q.of(3, 8), Q.of(2, 7)]);
    let p = rng.int(1, 5);
    let q = rng.int(2, 7);
    if (p === q) q++;
    const g = gcdInt(p, q);
    [p, q] = [p / g, q / g];
    const k = ctx.unitShort === 'g' ? rng.step(5, 30, 5) : rng.int(2, 12);
    const rest = Number(f.d - f.n);
    // A : B : C = f.n(p + q) : rest·p : rest·q
    const r: [number, number, number] = [Number(f.n) * (p + q), rest * p, rest * q];
    return { ...blankV(level, 'H', people, ctx, r, k), f, k, p, q };
  }
  for (let tries = 0; tries < 200; tries++) {
    const r = pickRatio(rng, 9);
    const unit = unitFor(rng, ctx, 15);
    if (level === 'core') {
      // C gives g to A, and then they have the same: a·u + g = c·u − g.
      if (r[2] <= r[0] || ((r[2] - r[0]) * unit) % 2 !== 0) continue;
      const g = ((r[2] - r[0]) * unit) / 2;
      return { ...blankV(level, 'H', people, ctx, r, unit), g };
    }
    // stretch: C gives g to B, and then B : C = p : q.
    if (r[2] < 3) continue;
    const g = rng.int(1, r[2] - 1) * unit;
    const B = r[1] * unit + g;
    const Cn = r[2] * unit - g;
    const d = gcdInt(B, Cn);
    const [p, q] = [B / d, Cn / d];
    if (p > 12 || q > 12 || (p === r[1] && q === r[2])) continue;
    return { ...blankV(level, 'H', people, ctx, r, unit), g, p, q };
  }
  reject('no tidy change of ratio');
}

/** H foundational: the amounts A, B, C. */
const hShares = (v: V) => v.r.map((x) => x * v.unit);

function otherRender(v: V) {
  const [A, B, C] = v.people;
  const between = `${A}, ${B} and ${C}`;
  const shareLine = `${v.ctx.symbol} ${v.ctx.unit} of ${v.ctx.what} is shared between ${between} in the ratio ${ratio(...v.r)}`;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [text(`${int(sum(v.r) * v.unit)} ${v.ctx.unit} of ${v.ctx.what} is shared between ${between} in the ratio ${ratio(...v.r)}`)],
        parts: [part('a', 2, text(`Work out how much ${v.ctx.what} each person gets.`)), part('b', 1, text(`What fraction of the ${v.ctx.what} does ${C} get?`))],
      };
    }
    if (v.level === 'core') {
      return { stem: lines(shareLine, `${B} gets ${q(v, v.r[1] * v.unit)}.`), parts: [single(3, text(`Work out the value of ${v.ctx.symbol}`))] };
    }
    return {
      stem: lines(`${int(sum(v.r) * v.unit)} ${v.ctx.unit} of ${v.ctx.what} is shared between ${between}.`, `${A} gets ${times(v.m)} as much ${v.ctx.what} as ${B}.`, `${C} gets ${times(v.n)} as much ${v.ctx.what} as ${A}.`),
      parts: [single(3, text(`Work out how much ${v.ctx.what} ${C} gets.`))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: lines(`Some ${v.ctx.what} is shared between ${between}.`, `${A} gets ${frac(v.f!)} of the ${v.ctx.what}.`, `${B} and ${C} share the rest of the ${v.ctx.what} in the ratio ${ratio(v.p!, v.q!)}`),
      parts: [part('a', 1, text(`What fraction of the ${v.ctx.what} does ${C} get?`)), part('b', 2, text(`${C} gets ${q(v, hShares(v)[2])}.`), text(`Work out the total amount of ${v.ctx.what} shared.`))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(shareLine, `${C} then gives ${q(v, v.g!)} of ${v.ctx.what} to ${A}.`, `${A} and ${C} now have the same amount of ${v.ctx.what}.`),
      parts: [single(4, text(`Work out the value of ${v.ctx.symbol}`))],
    };
  }
  return {
    stem: lines(`Some ${v.ctx.what} is shared between ${between} in the ratio ${ratio(...v.r)}`, `${C} then gives ${q(v, v.g!)} of ${v.ctx.what} to ${B}.`, `The ratio of ${B}’s ${v.ctx.what} to ${C}’s ${v.ctx.what} is now ${ratio(v.p!, v.q!)}`),
    parts: [single(5, text(`Work out how much ${v.ctx.what} ${A} gets.`))],
  };
}

function otherAnswer(v: V) {
  const [A, B, C] = v.people;
  const total = sum(v.r) * v.unit;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `${A} ${q(v, v.r[0] * v.unit)}, ${B} ${q(v, v.r[1] * v.unit)}, ${C} ${q(v, v.r[2] * v.unit)}` }, { text: frac(Q.of(v.r[2], sum(v.r))) }];
    if (v.level === 'core') return [{ text: `${v.ctx.symbol} = ${int(total)}` }];
    return [{ text: q(v, v.r[2] * v.unit) }];
  }
  if (v.level === 'foundational') return [{ text: frac(Q.of(1).sub(v.f!).mul(Q.of(v.q!, v.p! + v.q!))) }, { text: q(v, total) }];
  if (v.level === 'core') return [{ text: `${v.ctx.symbol} = ${int(total)}` }];
  return [{ text: q(v, v.r[0] * v.unit) }];
}

function otherScheme(v: V) {
  const [A, B, C] = v.people;
  const r = v.r;
  const total = sum(r) * v.unit;
  const u = int(v.unit);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return [
        [step('M1', `${r.join(' + ')} = ${sum(r)} parts; ${int(total)} ${DIV} ${sum(r)} = ${u}`, 'Add the numbers in the ratio to find the number of parts, then find one part.'), step('A1', `${r[0]} ${TIMES} ${u} = ${int(r[0] * v.unit)}, ${r[1]} ${TIMES} ${u} = ${int(r[1] * v.unit)}, ${r[2]} ${TIMES} ${u} = ${int(r[2] * v.unit)}`, 'Check: the three shares add up to the total.')],
        [step('B1', `$\\frac{${r[2]}}{${sum(r)}}$${gcdInt(r[2], sum(r)) > 1 ? ` = ${frac(Q.of(r[2], sum(r)))}` : ''}`, `${C} gets ${r[2]} of the ${sum(r)} parts.`)],
      ];
    }
    if (v.level === 'core') {
      return [
        [
          step('P1', `${B} has ${r[1]} parts: ${int(r[1] * v.unit)} ${DIV} ${r[1]} = ${u}`, 'Find what one part is worth.'),
          step('P1', `${r.join(' + ')} = ${sum(r)} parts; ${sum(r)} ${TIMES} ${u}`, 'All the parts together make the total.'),
          step('A1', `${v.ctx.symbol} = ${int(total)}`, `Check: ${B}’s share is ${r[1]} out of ${sum(r)} parts of ${int(total)}.`),
        ],
      ];
    }
    return [
      [
        step('P1', `${B} = 1 part, ${A} = ${v.m} parts, ${C} = ${v.m} ${TIMES} ${v.n} = ${v.m * v.n} parts, so ${A} : ${B} : ${C} = ${ratio(...r)}`, 'Let the person who gets the least have 1 part.'),
        step('P1', `${sum(r)} parts; ${int(total)} ${DIV} ${sum(r)} = ${u}`, 'Find one part.'),
        step('A1', `${r[2]} ${TIMES} ${u} = ${q(v, r[2] * v.unit)}`, `${C} gets ${r[2]} parts.`),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const rest = Q.of(1).sub(v.f!);
    const cf = rest.mul(Q.of(v.q!, v.p! + v.q!));
    const C$ = hShares(v)[2];
    return [
      [step('B1', `1 ${MINUS} ${frac(v.f!)} = ${frac(rest)}; ${frac(Q.of(v.q!, v.p! + v.q!))} ${TIMES} ${frac(rest)} = ${frac(cf)}`, `${B} and ${C} share ${frac(rest)} of the total, and ${C} gets ${v.q} of the ${v.p! + v.q!} parts of it.`)],
      [step('M1', `${frac(cf)} of the total = ${int(C$)}, so the total = ${int(C$)} ${DIV} ${frac(cf)}`, `${int(C$)} is ${frac(cf)} of the total, so divide by the fraction.`), step('A1', q(v, total), `Check: ${frac(v.f!)} of ${int(total)} is ${int(hShares(v)[0])}, and the rest splits ${ratio(v.p!, v.q!)}.`)],
    ];
  }
  if (v.level === 'core') {
    return [
      [
        step('P1', `${A} has ${cx(r[0])}, ${C} has ${cx(r[2])}; after: ${cx(r[0])} + ${int(v.g!)} = ${cx(r[2])} ${MINUS} ${int(v.g!)}`, `Let one part be $x$. ${A} gains ${int(v.g!)} and ${C} loses ${int(v.g!)}.`),
        step('P1', r[2] - r[0] === 1 ? `$x$ = ${int(2 * v.g!)}` : `${r[2] - r[0]}$x$ = ${int(2 * v.g!)}, so $x$ = ${u}`, 'Collect the $x$ terms on one side.'),
        step('P1', `${sum(r)} parts: ${sum(r)} ${TIMES} ${u}`, 'The total is all the parts at the start.'),
        step('A1', `${v.ctx.symbol} = ${int(total)}`, `Check: ${A} has ${int(r[0] * v.unit + v.g!)} and ${C} has ${int(r[2] * v.unit - v.g!)} after the swap.`),
      ],
    ];
  }
  const P = v.p!;
  const Qq = v.q!;
  return [
    [
      step('P1', `${B} has ${cx(r[1])} + ${int(v.g!)}, ${C} has ${cx(r[2])} ${MINUS} ${int(v.g!)}`, `Let one part be $x$. ${B} gains ${int(v.g!)} and ${C} loses ${int(v.g!)}.`),
      step('P1', `$\\frac{${cxt(r[1])} + ${v.g}}{${cxt(r[2])} - ${v.g}} = \\frac{${P}}{${Qq}}$, so ${Qq}(${cx(r[1])} + ${int(v.g!)}) = ${P}(${cx(r[2])} ${MINUS} ${int(v.g!)})`, 'Write the new ratio as fractions and cross-multiply.'),
      step('P1', `${cx(Qq * r[1])} + ${int(Qq * v.g!)} = ${cx(P * r[2])} ${MINUS} ${int(P * v.g!)}, so ${P * r[2] - Qq * r[1] === 1 ? '$x$' : `${P * r[2] - Qq * r[1]}$x$`} = ${int((P + Qq) * v.g!)}${P * r[2] - Qq * r[1] === 1 ? '' : `, $x$ = ${u}`}`, 'Expand the brackets and solve.'),
      step('P1', r[0] === 1 ? `${A} has 1 part: ${u}` : `${A} has ${r[0]} parts: ${r[0]} ${TIMES} ${u}`, `${A} is not part of the swap, so use the ratio at the start.`),
      step('A1', q(v, r[0] * v.unit), `Check: ${B} now has ${int(r[1] * v.unit + v.g!)} and ${C} has ${int(r[2] * v.unit - v.g!)}, which is ${ratio(P, Qq)}.`),
    ],
  ];
}

function otherCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const shares = v.r.map((x) => x * v.unit);
  const total = shares[0] + shares[1] + shares[2];
  const last = answers[answers.length - 1].text;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      // Each share = total × its fraction of the ratio.
      const each = v.r.map((x) => Q.of(total * x, sum(v.r)));
      if (answers[0].text !== v.people.map((n, i) => `${n} ${q(v, each[i].toInt())}`).join(', ')) p.push('shares');
      if (!Q.of(shares[2], total).eq(Q.of(v.r[2], sum(v.r)))) p.push('fraction');
      if (answers[1].text !== frac(Q.of(shares[2], total))) p.push('fraction answer');
    } else if (v.level === 'core') {
      // Search for the total whose ratio share for B matches.
      let found = 0;
      for (let T = 1; T <= 100000 && !found; T++) if (T * v.r[1] === shares[1] * sum(v.r)) found = T;
      if (last !== `${v.ctx.symbol} = ${int(found)}`) p.push('total');
    } else {
      const [a, b, c] = shares;
      if (a !== v.m * b || c !== v.n * a) p.push('statements broken');
      if (last !== q(v, c)) p.push('C share');
    }
    return p;
  }
  if (v.level === 'foundational') {
    // A + B + C = total, A = f × total, B : C = p : q.
    if (!Q.of(shares[0], total).eq(v.f!) || shares[1] * v.q! !== shares[2] * v.p!) p.push('facts');
    if (answers[0].text !== frac(Q.of(shares[2], total)) || last !== q(v, total)) p.push('answers');
    return p;
  }
  if (v.level === 'core') {
    if (shares[0] + v.g! !== shares[2] - v.g!) p.push('not equal after');
    if (last !== `${v.ctx.symbol} = ${int(total)}`) p.push('total');
    return p;
  }
  // Try every possible one-part value: only one fits the new ratio.
  const fits: number[] = [];
  for (let x = 1; x <= 2000; x++) if (v.r[2] * x > v.g! && (v.r[1] * x + v.g!) * v.q! === (v.r[2] * x - v.g!) * v.p!) fits.push(x);
  if (fits.length !== 1 || fits[0] !== v.unit) p.push('unit not unique');
  if (last !== q(v, shares[0])) p.push('A share');
  return p;
}
