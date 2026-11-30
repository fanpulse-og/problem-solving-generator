import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { Reject, dec, ensure, int, money } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Modelled on Set 24 2H Q16 (length L increased by 20%, width W decreased by
 * 35%: percentage reduction in area). Reskinned as price × number sold.
 * Stretch works backwards to the change needed in the second quantity.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Foundation versions (see ALT). */
  e: Record<string, number>;
  ctx: 'rectangle' | 'revenue';
  a: number; // signed % change to the first quantity
  b: number; // signed % change to the second quantity
  L: number; // foundational: actual dimensions
  W: number;
}

const m = (p: number) => Q.of(100 + p, 100);
const total = (v: V) => m(v.a).mul(m(v.b)); // combined multiplier
const change = (p: number) => `${p > 0 ? 'increased' : 'decreased'} by ${Math.abs(p)}%`;
const pctChange = (q: Q) => q.sub(1).mul(100); // signed

export default defineTemplate<V>({
  id: 'ratio-percentage-change-area',
  title: 'Percentage change of a product (area, takings)',
  strand: 'Ratio & Proportion',
  subtopic: 'Percentages',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'F') return retry(() => ALT[level].gen(rng, { level, tier, e: {}, ctx: 'rectangle', a: 0, b: 0, L: 0, W: 0 }, calc === 'non-calc'));
    const friendly = calc === 'non-calc';
    const pick = () => (friendly ? rng.step(5, 40, 5) : rng.int(3, 40)) * (rng.chance(0.5) ? 1 : -1);
    const a = pick();
    const b = pick();
    ensure(Math.sign(a) !== Math.sign(b) || rng.chance(0.3), 'mostly one up, one down');
    const v: V = { level, tier, e: {}, ctx: level === 'foundational' ? 'rectangle' : rng.pick(['rectangle', 'revenue']), a, b, L: 0, W: 0 };
    ensure(!total(v).eq(1), 'must actually change');
    if (level === 'stretch') ensure(pctChange(total(v)).isInt() || pctChange(total(v)).mul(10).isInt(), 'given change to at most 1 d.p.');
    if (level === 'foundational') {
      v.L = rng.step(20, 120, 20);
      v.W = rng.step(10, 80, 10);
      ensure(v.L !== v.W, 'a proper rectangle');
      ensure(m(a).mul(v.L).isInt() && m(b).mul(v.W).isInt(), 'whole-number new lengths');
    }
    return v;
  },

  validate(v) {
    if (v.tier === 'F') return Object.values(v.e).every((x) => x !== 0) ? [] : ['non-zero values'];
    const p: string[] = [];
    if (v.a <= -100 || v.b <= -100) p.push('cannot lose 100% or more');
    if (total(v).eq(1)) p.push('no change');
    return p;
  },

  render(v) {
    if (v.tier === 'F') return ALT[v.level].render(v);
    if (v.level === 'foundational') {
      return {
        stem: lines(`A rectangle has length ${v.L} cm and width ${v.W} cm.`, `The length is ${change(v.a)}.`, `The width is ${change(v.b)}.`),
        parts: [part('a', 2, text('Work out the new length and the new width of the rectangle.')), part('b', 2, text('Work out the percentage change in the area of the rectangle.'), text('State whether it is an increase or a decrease.'))],
      };
    }
    const first = v.ctx === 'rectangle' ? 'A rectangle has length $L$ and width $W$.' : 'A theatre sells tickets for a show.';
    const q1 = v.ctx === 'rectangle' ? `$L$ is ${change(v.a)}` : `The price of a ticket is ${change(v.a)}.`;
    const what = v.ctx === 'rectangle' ? 'the area of the rectangle' : 'the total money taken from ticket sales';
    if (v.level === 'stretch') {
      const c = pctChange(total(v));
      const second = v.ctx === 'rectangle' ? '$W$ is changed' : 'The number of tickets sold changes';
      return {
        stem: lines(first, q1, `${second} so that ${what} ${c.gt(0) ? 'increases' : 'decreases'} by ${dec(c.gt(0) ? c : c.neg())}%.`),
        parts: [single(3, text(v.ctx === 'rectangle' ? 'Work out the percentage change in $W$' : 'Work out the percentage change in the number of tickets sold.'), text('State whether it is an increase or a decrease.'))],
      };
    }
    const q2 = v.ctx === 'rectangle' ? `$W$ is ${change(v.b)}` : `The number of tickets sold ${v.b > 0 ? 'increases' : 'decreases'} by ${Math.abs(v.b)}%.`;
    return {
      stem: lines(first, q1, q2),
      parts: [single(3, text(`Calculate the percentage change in ${what}.`), text('State whether it is an increase or a decrease.'))],
    };
  },

  answer(v) {
    if (v.tier === 'F') return ALT[v.level].answer(v);
    const desc = (q: Q) => `${dec(q.gt(0) ? q : q.neg())}% ${q.gt(0) ? 'increase' : 'decrease'}`;
    if (v.level === 'stretch') return [{ text: desc(Q.of(v.b)) }];
    const c = pctChange(total(v));
    if (v.level === 'foundational') return [{ text: `${dec(m(v.a).mul(v.L))} cm and ${dec(m(v.b).mul(v.W))} cm` }, { text: desc(c) }];
    return [{ text: desc(c) }];
  },

  markScheme(v) {
    if (v.tier === 'F') return ALT[v.level].scheme(v);
    const ma = dec(m(v.a));
    const mb = dec(m(v.b));
    const c = pctChange(total(v));
    const word = (q: Q) => (q.gt(0) ? 'increase' : 'decrease');
    if (v.level === 'foundational') {
      const L2 = m(v.a).mul(v.L);
      const W2 = m(v.b).mul(v.W);
      const A1 = v.L * v.W;
      const A2 = L2.mul(W2);
      return [
        [step('B1', `${v.L} ${TIMES} ${ma} = ${dec(L2)} cm`, `Multiplier for “${change(v.a)}” is ${ma}.`), step('B1', `${v.W} ${TIMES} ${mb} = ${dec(W2)} cm`, `Multiplier for “${change(v.b)}” is ${mb}.`)],
        [
          step('M1', `Old area ${int(A1)} cm², new area ${dec(A2)} cm²; (${dec(A2)} ${MINUS} ${int(A1)}) ${DIV} ${int(A1)} ${TIMES} 100`, 'Percentage change = change ÷ original × 100.'),
          step('A1', `${dec(c.gt(0) ? c : c.neg())}% ${word(c)}`, 'Say whether it went up or down.'),
        ],
      ];
    }
    if (v.level === 'stretch') {
      const mt = total(v);
      return [
        [
          step('P1', `${v.ctx === 'rectangle' ? '$L$' : 'Price'} × ${ma}, ${v.ctx === 'rectangle' ? 'area' : 'money taken'} × ${dec(mt)}`, `${dec(c.gt(0) ? c : c.neg())}% ${word(c)} means multiply by ${dec(mt)}.`),
          step('P1', `${dec(mt)} ${DIV} ${ma} = ${mb}`, 'The two multipliers multiply together, so divide to find the missing one.'),
          step('A1', `${mb} means a ${Math.abs(v.b)}% ${v.b > 0 ? 'increase' : 'decrease'}`, 'Turn the multiplier back into a percentage change.'),
        ],
      ];
    }
    return [
      [
        step('P1', `Multipliers ${ma} and ${mb}`, 'Turn each percentage change into a multiplier.'),
        step('P1', `${ma} ${TIMES} ${mb} = ${dec(total(v))}`, v.ctx === 'rectangle' ? 'Area = length × width, so multiply the multipliers.' : 'Money taken = price × number sold, so multiply the multipliers.'),
        step('A1', `${dec(c.gt(0) ? c : c.neg())}% ${word(c)}`, 'Compare with 1: above 1 is an increase, below 1 is a decrease.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'F') return ALT[v.level].check(v, answers);
    const p: string[] = [];
    // Use concrete numbers (100 by 100) instead of multipliers.
    const before = Q.of(100 * 100);
    const after = Q.of(100).add(v.a).mul(Q.of(100).add(v.b));
    const pct = after.sub(before).div(before).mul(100);
    const desc = `${dec(pct.gt(0) ? pct : pct.neg())}% ${pct.gt(0) ? 'increase' : 'decrease'}`;
    if (v.level === 'stretch') {
      // From the stated total change and the first change, recover the second.
      const needed = Q.of(100).add(pct).mul(100).div(Q.of(100).add(v.a)).sub(100);
      if (!needed.eq(v.b)) p.push('reverse');
      if (answers[0].text !== `${Math.abs(v.b)}% ${v.b > 0 ? 'increase' : 'decrease'}`) p.push('stretch answer');
    } else if (answers[answers.length - 1].text !== desc) p.push('percentage change');
    return p;
  },

  key: (v) => (v.tier === 'F' ? `F|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.a}|${v.b}|${v.L}|${v.W}`,
});

// ---------------------------------------------------------------- Foundation
// KS3 and Higher keep the questions above (modelled on a Higher paper: the
// combined multiplier for L and W). Foundation works with actual numbers: a
// square scaled on every side, takings from a real price and number sold, and
// a rectangle whose area must stay the same.

interface Alt {
  gen: (rng: Rng, v: V, nc: boolean) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 200) throw e;
    }
  }
}
const desc = (q: Q) => `${dec(q.gt(0) ? q : q.neg())}% ${q.gt(0) ? 'increase' : 'decrease'}`;
/** Area-preserving changes: L × (100 + a)%, W × (100 + w)%, with (100 + a)(100 + w) = 10 000. */
const KEEP: [number, number][] = [[25, -20], [-20, 25], [100, -50], [-50, 100], [60, -37.5], [150, -60], [-60, 150], [300, -75], [-75, 300]];

const ALT: Record<V['level'], Alt> = {
  // Practice: a square, every side changed by the same percentage.
  foundational: {
    gen(rng, v, nc) {
      const a = (nc ? rng.step(10, 50, 10) : rng.step(5, 40, 5)) * (rng.chance(0.6) ? 1 : -1);
      const s = rng.step(10, 80, 10);
      ensure(m(a).mul(s).isInt(), 'whole-number new side');
      return { ...v, e: { a, s } };
    },
    render(v) {
      const { a, s } = v.e;
      return {
        stem: lines(`A square has sides of length ${s} cm.`, `The length of each side of the square is ${change(a)}.`),
        parts: [part('a', 1, text('Work out the new length of each side.')), part('b', 3, text('Work out the percentage change in the area of the square.'), text('State whether it is an increase or a decrease.'))],
      };
    },
    answer: (v) => [{ text: `${dec(m(v.e.a).mul(v.e.s))} cm` }, { text: desc(m(v.e.a).mul(m(v.e.a)).sub(1).mul(100)) }],
    scheme(v) {
      const { a, s } = v.e;
      const s2 = m(a).mul(s);
      const A2 = s2.mul(s2);
      return [
        [step('B1', `${s} ${TIMES} ${dec(m(a))} = ${dec(s2)} cm`, `Multiplier for “${change(a)}” is ${dec(m(a))}.`)],
        [
          step('M1', `Old area ${s} ${TIMES} ${s} = ${int(s * s)} cm², new area ${dec(s2)} ${TIMES} ${dec(s2)} = ${dec(A2)} cm²`, 'Area of a square = side × side.'),
          step('M1', `(${dec(A2)} ${MINUS} ${int(s * s)}) ${DIV} ${int(s * s)} ${TIMES} 100`, 'Percentage change = change ÷ original × 100.'),
          step('A1', desc(A2.div(s * s).sub(1).mul(100)), `Not ${Math.abs(a)}%: both the length and the width of the square change.`),
        ],
      ];
    },
    check(v, a) {
      // A square of side 100 instead: (100 + a)² against 10 000.
      const pct = Q.of((100 + v.e.a) ** 2 - 10000, 100);
      return a[1].text === desc(pct) && Q.of(a[0].text.replace(' cm', '')).mul(100).eq(v.e.s * (100 + v.e.a)) ? [] : ['square'];
    },
  },
  // Apply: real takings before and after a change in price and in tickets sold.
  core: {
    gen(rng, v, nc) {
      const n = rng.step(200, 1200, nc ? 100 : 20);
      const p = rng.int(8, 40);
      const a = rng.step(5, 30, 5) * (rng.chance(0.5) ? 1 : -1);
      const b = rng.step(5, 30, 5) * (a > 0 ? -1 : 1);
      ensure(m(a).mul(p * 100).isInt() && m(b).mul(n).isInt(), 'whole pence and whole tickets');
      ensure(!m(a).mul(m(b)).eq(1), 'the takings change');
      return { ...v, e: { n, p, a, b } };
    },
    render(v) {
      const { n, p, a, b } = v.e;
      return {
        stem: lines(`A theatre sold ${int(n)} tickets for a show at ${money(p * 100)} each.`, `For the next show, the price of a ticket is ${change(a)}.`, `The number of tickets sold ${b > 0 ? 'increases' : 'decreases'} by ${Math.abs(b)}%.`),
        parts: [single(4, text('Work out the change in the total money taken from ticket sales.'), text('State whether it is an increase or a decrease.'))],
      };
    },
    answer(v) {
      const { n, p, a, b } = v.e;
      const diff = m(a).mul(p).mul(m(b).mul(n)).sub(n * p).mul(100).toInt();
      return [{ text: `${money(Math.abs(diff))} ${diff > 0 ? 'increase' : 'decrease'}` }];
    },
    scheme(v) {
      const { n, p, a, b } = v.e;
      const p2 = m(a).mul(p);
      const n2 = m(b).mul(n).toInt();
      const before = n * p * 100;
      const after = p2.mul(n2).mul(100).toInt();
      return [
        [
          step('M1', `${int(n)} ${TIMES} ${money(p * 100)} = ${money(before)}`, 'Money taken = number of tickets × price.'),
          step('M1', `New price ${money(p * 100)} ${TIMES} ${dec(m(a))} = ${money(p2.mul(100).toInt(), !p2.isInt())}; new number ${int(n)} ${TIMES} ${dec(m(b))} = ${int(n2)}`, 'Use a multiplier for each percentage change.'),
          step('M1', `${int(n2)} ${TIMES} ${money(p2.mul(100).toInt(), !p2.isInt())} = ${money(after)}`, 'The new money taken.'),
          step('A1', `${money(Math.max(after, before))} ${MINUS} ${money(Math.min(after, before))} = ${money(Math.abs(after - before))} ${after > before ? 'increase' : 'decrease'}`, 'Compare with the money taken before.'),
        ],
      ];
    },
    check(v, a) {
      // Combined multiplier on the original takings.
      const { n, p, a: pa, b } = v.e;
      const diff = Q.of(n * p * 100).mul(Q.of((100 + pa) * (100 + b) - 10000, 10000));
      return a[0].text === `${money(Math.abs(diff.toInt()))} ${diff.gt(0) ? 'increase' : 'decrease'}` ? [] : ['change in takings'];
    },
  },
  // Extend: the length changes and the width must change so the area stays the same.
  stretch: {
    gen(rng, v, nc) {
      const [a, w] = rng.pick(nc ? KEEP.filter(([, x]) => Number.isInteger(x)) : KEEP);
      const L = rng.step(10, 80, 5);
      const W = rng.step(8, 60, 2);
      const w10 = Math.round(w * 10);
      ensure(L !== W && m(a).mul(L).isInt() && Q.of(1000 + w10, 1000).mul(W).isInt(), 'whole-number lengths');
      return { ...v, e: { a, w10, L, W } };
    },
    render(v) {
      const { a, L, W } = v.e;
      return {
        stem: lines(`A rectangle has length ${L} cm and width ${W} cm.`, `The length of the rectangle is ${change(a)}.`, 'The width is changed so that the area of the rectangle stays the same.'),
        parts: [single(4, text('Work out the percentage change in the width of the rectangle.'), text('State whether it is an increase or a decrease.'))],
      };
    },
    answer: (v) => [{ text: desc(Q.of(v.e.w10, 10)) }],
    scheme(v) {
      const { a, L, W } = v.e;
      const L2 = m(a).mul(L);
      const W2 = Q.of(L * W).div(L2);
      return [
        [
          step('P1', `Area = ${L} ${TIMES} ${W} = ${int(L * W)} cm²`, 'The area must stay the same.'),
          step('P1', `New length = ${L} ${TIMES} ${dec(m(a))} = ${dec(L2)} cm`, `Multiplier for “${change(a)}” is ${dec(m(a))}.`),
          step('P1', `New width = ${int(L * W)} ${DIV} ${dec(L2)} = ${dec(W2)} cm`, 'Width = area ÷ length.'),
          step('A1', `(${dec(W2)} ${MINUS} ${W}) ${DIV} ${W} ${TIMES} 100: ${desc(W2.div(W).sub(1).mul(100))}`, `Not ${Math.abs(a)}% the other way: the percentage is of a different starting amount.`),
        ],
      ];
    },
    check(v, a) {
      // Multipliers: the width multiplier is 1 ÷ the length multiplier.
      const pct = Q.of(1).div(m(v.e.a)).sub(1).mul(100);
      const W2 = Q.of(v.e.W).mul(Q.of(1).div(m(v.e.a)));
      return a[0].text === desc(pct) && W2.mul(m(v.e.a)).mul(v.e.L).eq(v.e.L * v.e.W) ? [] : ['width change'];
    },
  },
};
