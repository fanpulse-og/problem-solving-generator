import { defineTemplate, type Tier } from '../../engine/types';
import { part, single, step, text, TIMES } from '../../engine/blocks';
import { ensure, frac, fracRaw, fracTex } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * A bag of counters that changes: counters are added, removed or moved, and
 * the probability changes with them. Written for this site.
 *
 * - KS3/F: P(not blue), then P(red) after adding some; how many to add to
 *   reach a probability; which of two bags is better, before and after moving
 *   a counter.
 * - H: red : blue given, red counters added, new probability given: the
 *   original number; red counters removed, both probabilities given; how many
 *   to move from one bag to the other to make the chances equal.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  col: number;
  r: number; // red in the bag (bag A)
  b: number; // blue in the bag (bag A)
  g: number; // green (F foundational)
  k: number; // counters added / removed / moved
  r2: number; // bag B red
  b2: number; // bag B blue
}

const COLOURS = [
  ['red', 'blue', 'green'],
  ['yellow', 'black', 'white'],
  ['pink', 'orange', 'purple'],
] as const;

const H = (v: V) => v.tier === 'H';
const N = (v: V) => v.r + v.b + v.g;
/** H foundational stores red : blue = r : b, with r2 counters in each part (the unknown). */
const sx = (c: number) => `${c >= 0 ? '+' : '-'} ${Math.abs(c) === 1 ? '' : Math.abs(c)}x`;
const cmp = (a: Q, b: Q) => (a.gt(b) ? '>' : a.lt(b) ? '<' : '=');

export default defineTemplate<V>({
  id: 'prob-bag-change',
  title: 'Changing the counters in a bag',
  strand: 'Probability',
  subtopic: 'Basic probability',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'backwards', stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const v: V = { level, tier, name, col: rng.int(0, COLOURS.length - 1), r: 0, b: 0, g: 0, k: 0, r2: 0, b2: 0 };
    if (tier !== 'H') {
      if (level === 'foundational') return { ...v, r: rng.int(2, 9), b: rng.int(2, 9), g: rng.int(2, 9), k: rng.int(2, 6) };
      if (level === 'core') {
        // Work back from the target t = p/q: after adding x red there are p·m red out of q·m.
        const q = rng.int(2, 6);
        const p = rng.int(1, q - 1);
        const m = rng.int(2, 6);
        const x = rng.int(1, p * m - 1);
        const n = q * m - x;
        const r = p * m - x;
        ensure(Q.of(p, q).d === BigInt(q) && n >= 8 && n <= 30, 'a target in its simplest form');
        return { ...v, r, b: n - r, k: x };
      }
      const w = { ...v, r: rng.int(2, 7), b: rng.int(2, 9), r2: rng.int(2, 7), b2: rng.int(2, 9) };
      const pa = Q.of(w.r, w.r + w.b);
      const pb = Q.of(w.r2, w.r2 + w.b2);
      ensure(!pa.eq(pb) && !Q.of(w.r - 1, w.r + w.b - 1).eq(Q.of(w.r2 + 1, w.r2 + w.b2 + 1)), 'no ties');
      ensure(w.r + w.b !== w.r2 + w.b2, 'different sized bags');
      return w;
    }
    if (level === 'foundational') {
      // red : blue = p : q with m in each part; k red added.
      const p = rng.int(1, 4);
      const q = rng.int(2, 5);
      ensure(p < q && Q.of(p, q).d === BigInt(q), 'a ratio in its simplest form');
      const m = rng.int(2, 8);
      const k = rng.int(2, 12);
      return { ...v, r: p, b: q, r2: m, k };
    }
    if (level === 'core') {
      // P(red) = a/b at the start, with s counters in each part; k red removed.
      const b = rng.int(2, 6);
      const a = rng.int(1, b - 1);
      const s2 = rng.int(2, 8);
      ensure(Q.of(a, b).d === BigInt(b), 'a probability in its simplest form');
      const r = a * s2;
      const n = b * s2;
      const k = rng.int(1, Math.min(6, r - 1));
      ensure(Q.of(r - k, n - k).d <= 20n, 'a friendly new probability');
      return { ...v, r, b: n - r, k };
    }
    // Work back from the final chance u/w: bag A ends with u·s red of w·s, bag B with u·t red of w·t.
    const w0 = rng.int(3, 7);
    const u = rng.int(1, w0 - 1);
    const sA = rng.int(1, 4);
    const tB = rng.int(1, 4);
    ensure(Q.of(u, w0).d === BigInt(w0) && sA !== tB && u * tB >= 2, 'different bags');
    const x = rng.int(1, u * tB - 1);
    return { ...v, r: u * sA + x, b: (w0 - u) * sA, r2: u * tB - x, b2: (w0 - u) * tB, k: x };
  },

  validate(v) {
    return [v.r, v.b].every((n) => n > 0) ? [] : ['counters'];
  },

  render(v) {
    const [red, blue, green] = COLOURS[v.col];
    const n = v.name;
    if (!H(v)) {
      if (v.level === 'foundational')
        return {
          stem: [text(`There are ${v.r} ${red} counters, ${v.b} ${blue} counters and ${v.g} ${green} counters in a bag.`), text(`${n} takes at random a counter from the bag.`)],
          parts: [part('a', 2, text(`Write down the probability that the counter is not ${blue}.`)), part('b', 2, text(`${n} puts the counter back. ${n} then puts ${v.k} more ${red} counters into the bag.`), text(`Work out the probability that a counter taken at random from the bag now is ${red}.`))],
        };
      if (v.level === 'core') {
        const t = Q.of(v.r + v.k, v.r + v.b + v.k);
        return {
          stem: [text(`There are ${v.r + v.b} counters in a bag. The counters are ${red} or ${blue}.`), text(`The probability of taking at random a ${red} counter from the bag is ${frac(Q.of(v.r, v.r + v.b))}`)],
          parts: [single(3, text(`${n} wants to add some ${red} counters to the bag so that the probability of taking a ${red} counter is ${frac(t)}`), text(`How many ${red} counters should ${n} add?`))],
        };
      }
      return {
        stem: [text(`Bag A contains ${v.r} ${red} counters and ${v.b} ${blue} counters.`), text(`Bag B contains ${v.r2} ${red} counters and ${v.b2} ${blue} counters.`), text(`${n} wants to take at random a ${red} counter from one of the bags.`)],
        parts: [part('a', 2, text(`Which bag gives ${n} the better chance of taking a ${red} counter?`), text('You must show your working.')), part('b', 2, text(`One ${red} counter is moved from bag A to bag B.`), text('Which bag gives the better chance now? You must show your working.'))],
      };
    }
    if (v.level === 'foundational') {
      const t = Q.of(v.r * v.r2 + v.k, (v.r + v.b) * v.r2 + v.k);
      return {
        stem: [text(`A bag contains only ${red} counters and ${blue} counters.`), text(`The ratio of ${red} counters to ${blue} counters is ${v.r} : ${v.b}`), text(`${n} puts ${v.k} more ${red} counters into the bag.`), text(`The probability of taking at random a ${red} counter from the bag is now ${frac(t)}`)],
        parts: [single(4, text('How many counters were in the bag before the extra counters were put in?'))],
      };
    }
    if (v.level === 'core')
      return {
        stem: [text(`A bag contains only ${red} counters and ${blue} counters.`), text(`The probability of taking at random a ${red} counter from the bag is ${frac(Q.of(v.r, v.r + v.b))}`), text(`${n} takes ${v.k} ${red} counter${v.k === 1 ? '' : 's'} out of the bag.`), text(`The probability of taking at random a ${red} counter from the bag is now ${frac(Q.of(v.r - v.k, v.r + v.b - v.k))}`)],
        parts: [single(4, text('How many counters were in the bag at the start?'))],
      };
    return {
      stem: [text(`Bag A contains ${v.r} ${red} counters and ${v.b} ${blue} counters.`), text(`Bag B contains ${v.r2} ${red} counters and ${v.b2} ${blue} counters.`), text(`${n} moves some ${red} counters from bag A to bag B.`), text(`The probability of taking at random a ${red} counter from bag A is now the same as from bag B.`)],
      parts: [single(4, text(`How many ${red} counters did ${n} move?`))],
    };
  },

  answer(v) {
    if (!H(v)) {
      if (v.level === 'foundational') return [{ text: frac(Q.of(v.r + v.g, N(v))) }, { text: frac(Q.of(v.r + v.k, N(v) + v.k)) }];
      if (v.level === 'core') return [{ text: String(v.k) }];
      const better = (a: Q, b: Q) => (a.gt(b) ? 'Bag A' : 'Bag B');
      const pa = Q.of(v.r, v.r + v.b);
      const pb = Q.of(v.r2, v.r2 + v.b2);
      const qa = Q.of(v.r - 1, v.r + v.b - 1);
      const qb = Q.of(v.r2 + 1, v.r2 + v.b2 + 1);
      return [{ text: `${better(pa, pb)}: ${frac(pa)} ${cmp(pa, pb)} ${frac(pb)}` }, { text: `${better(qa, qb)}: ${frac(qa)} ${cmp(qa, qb)} ${frac(qb)}` }];
    }
    if (v.level === 'foundational') return [{ text: String((v.r + v.b) * v.r2) }];
    if (v.level === 'core') return [{ text: String(v.r + v.b) }];
    return [{ text: String(v.k) }];
  },

  markScheme(v) {
    const [red, blue] = COLOURS[v.col];
    if (!H(v)) {
      if (v.level === 'foundational')
        return [
          [step('M1', `${v.r} + ${v.g} = ${v.r + v.g} out of ${N(v)}`, `Not ${blue}: all the other counters. Or 1 − ${v.b}/${N(v)}.`), step('A1', fracRaw(v.r + v.g, N(v)), 'Simplify if you can.')],
          [step('M1', `${v.r} + ${v.k} = ${v.r + v.k} ${red} out of ${N(v)} + ${v.k} = ${N(v) + v.k}`, 'Both the number of red counters AND the total go up.'), step('A1', fracRaw(v.r + v.k, N(v) + v.k), 'Simplify if you can.')],
        ];
      if (v.level === 'core') {
        const n = v.r + v.b;
        const t = Q.of(v.r + v.k, n + v.k);
        return [
          [
            step('M1', `${frac(Q.of(v.r, n))} of ${n} = ${v.r} ${red}`, `Work out how many ${red} counters there are now.`),
            step('M1', `$\\frac{${v.r} + x}{${n} + x} = ${fracTex(t)}$ or try values: add ${v.k} → $\\frac{${v.r + v.k}}{${n + v.k}}$`, `Adding x ${COLOURS[v.col][0]} counters adds x to the top AND the bottom.`),
            step('A1', String(v.k), `Check: ${v.r + v.k}/${n + v.k} = ${t.n}/${t.d}`),
          ],
        ];
      }
      const pa = Q.of(v.r, v.r + v.b);
      const pb = Q.of(v.r2, v.r2 + v.b2);
      const qa = Q.of(v.r - 1, v.r + v.b - 1);
      const qb = Q.of(v.r2 + 1, v.r2 + v.b2 + 1);
      const L = (a: Q, b: Q) => Number(a.d * b.d);
      const over = (a: Q, l: number) => `\\frac{${Number(a.n) * (l / Number(a.d))}}{${l}}`;
      return [
        [step('M1', `$A: ${fracTex(pa)}, B: ${fracTex(pb)}$; $${over(pa, L(pa, pb))}$ and $${over(pb, L(pa, pb))}$`, 'Write each as a fraction, then compare with a common denominator (or as decimals).'), step('C1', `${pa.gt(pb) ? 'Bag A' : 'Bag B'}`, 'The bigger fraction gives the better chance.')],
        [step('M1', `$A: \\frac{${v.r - 1}}{${v.r + v.b - 1}}, B: \\frac{${v.r2 + 1}}{${v.r2 + v.b2 + 1}}$`, `Bag A loses one ${red} counter, so one fewer in total; bag B gains one.`), step('C1', `${qa.gt(qb) ? 'Bag A' : 'Bag B'}: $${over(qa, L(qa, qb))} ${cmp(qa, qb)} ${over(qb, L(qa, qb))}$`, 'Compare again.')],
      ];
    }
    if (v.level === 'foundational') {
      const p = v.r;
      const q = v.b;
      const m = v.r2;
      const t = Q.of(p * m + v.k, (p + q) * m + v.k);
      return [
        [
          step('M1', `${red} $= ${p === 1 ? '' : p}m$, ${blue} $= ${q}m$`, `Use the ratio: ${p} parts ${red} to ${q} parts ${blue}, with m counters in each part.`),
          step('M1', `$\\frac{${p === 1 ? '' : p}m + ${v.k}}{${p + q}m + ${v.k}} = ${fracTex(t)}$`, `Adding ${v.k} ${red} counters adds ${v.k} to the top and the bottom.`),
          step('M1', `$${t.d}(${p === 1 ? '' : p}m + ${v.k}) = ${t.n === 1n ? '' : t.n}(${p + q}m + ${v.k})$, so $m = ${m}$`, 'Cross-multiply and solve.'),
          step('A1', `${p + q} ${TIMES} ${m} = ${(p + q) * m}`, `The bag had ${p + q}m counters.`),
        ],
      ];
    }
    if (v.level === 'core') {
      const n = v.r + v.b;
      const a = Q.of(v.r, n);
      const c = Q.of(v.r - v.k, n - v.k);
      return [
        [
          step('M1', `${red} $= ${fracTex(a)}n$`, `Let n be the number at the start: ${fracTex(a).replace(/\\frac\{(\d+)\}\{(\d+)\}/, '$1/$2')} of them are ${red}.`),
          step('M1', `$\\frac{${fracTex(a)}n - ${v.k}}{n - ${v.k}} = ${fracTex(c)}$`, `Taking ${v.k} ${red} out takes ${v.k} off the top AND the bottom.`),
          step('M1', `$${c.d}(${fracTex(a)}n - ${v.k}) = ${c.n === 1n ? '' : c.n}(n - ${v.k})$`, 'Cross-multiply, then collect the n terms.'),
          step('A1', `$n = ${n}$`, `Check: ${v.r}/${n} and ${v.r - v.k}/${n - v.k}`),
        ],
      ];
    }
    const nA = v.r + v.b;
    const nB = v.r2 + v.b2;
    return [
      [
        step('P1', `$\\frac{${v.r} - x}{${nA} - x}$ and $\\frac{${v.r2} + x}{${nB} + x}$`, `Moving x ${red} counters: bag A loses x ${red} and x counters; bag B gains them.`),
        step('P1', `$(${v.r} - x)(${nB} + x) = (${v.r2} + x)(${nA} - x)$`, 'Set the probabilities equal and cross-multiply.'),
        step('P1', `$${v.r * nB} ${sx(v.r - nB)} - x^2 = ${v.r2 * nA} ${sx(nA - v.r2)} - x^2$`, 'Expand: the x² terms cancel, so the equation is linear.'),
        step('A1', `${v.k}`, `Check: ${v.r - v.k}/${nA - v.k} and ${v.r2 + v.k}/${nB + v.k} are equal.`),
      ],
    ];
  },

  mistakes(v) {
    if (H(v) || v.level !== 'foundational') return [];
    return [{ part: 1, value: (v.r + v.k) / N(v), say: `Adding ${v.k} counters changes the total too: there are now ${N(v)} + ${v.k} counters in the bag.` }];
  },
  check(v, answers) {
    const got = answers.map((a) => a.text);
    const search = (f: (x: number) => boolean) => Array.from({ length: 500 }, (_, i) => i).filter(f);
    if (!H(v)) {
      if (v.level === 'foundational') {
        // Count counters one by one.
        const bag = [...Array(v.r).fill('r'), ...Array(v.b).fill('b'), ...Array(v.g).fill('g')];
        const notBlue = bag.filter((c) => c !== 'b').length;
        const after = [...bag, ...Array(v.k).fill('r')];
        const want = [frac(Q.of(notBlue, bag.length)), frac(Q.of(after.filter((c) => c === 'r').length, after.length))];
        return JSON.stringify(want) === JSON.stringify(got) ? [] : ['probabilities'];
      }
      if (v.level === 'core') {
        const n = v.r + v.b;
        const t = Q.of(v.r + v.k, n + v.k);
        const xs = search((x) => x > 0 && Q.of(v.r + x, n + x).eq(t));
        return xs.length === 1 && got[0] === String(xs[0]) ? [] : ['how many to add'];
      }
      // Cross-multiplication rather than fractions.
      const first = v.r * (v.r2 + v.b2) > v.r2 * (v.r + v.b) ? 'Bag A' : 'Bag B';
      const second = (v.r - 1) * (v.r2 + v.b2 + 1) > (v.r2 + 1) * (v.r + v.b - 1) ? 'Bag A' : 'Bag B';
      return got[0].startsWith(first) && got[1].startsWith(second) ? [] : ['decision'];
    }
    if (v.level === 'foundational') {
      const t = Q.of(v.r * v.r2 + v.k, (v.r + v.b) * v.r2 + v.k);
      const ms = search((m) => m > 0 && Q.of(v.r * m + v.k, (v.r + v.b) * m + v.k).eq(t));
      return ms.length === 1 && got[0] === String((v.r + v.b) * ms[0]) ? [] : ['original total'];
    }
    if (v.level === 'core') {
      const a = Q.of(v.r, v.r + v.b);
      const c = Q.of(v.r - v.k, v.r + v.b - v.k);
      const ns = search((n) => n > v.k && Q.of(n).mul(a).isInt() && Q.of(n).mul(a).sub(v.k).div(n - v.k).eq(c));
      return ns.length === 1 && got[0] === String(ns[0]) ? [] : ['start total'];
    }
    const xs = search((x) => x < v.r && Q.of(v.r - x, v.r + v.b - x).eq(Q.of(v.r2 + x, v.r2 + v.b2 + x)));
    return xs.length === 1 && got[0] === String(xs[0]) ? [] : ['moved'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.r}|${v.b}|${v.g}|${v.k}|${v.r2}|${v.b2}`,
});
