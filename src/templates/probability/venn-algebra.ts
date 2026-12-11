import { defineTemplate, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, fracRaw, fracTex } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Venn diagrams with set notation, algebra and independence. Written for this site.
 *
 * - F: read n(A ∪ B), n(A ∩ B′) and P(A′) from a diagram; regions in terms of
 *   x with a total; regions in terms of x with a probability given.
 * - H: a probability diagram with x in it; are A and B independent?;
 *   P(A) and P(A ∪ B) given for independent events: find P(B).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  // Region counts (or, for the H probability kinds, probabilities in hundredths).
  a: number;
  both: number;
  b: number;
  none: number;
  // Algebra kinds: a = ma·x + ca, both = mb·x + cb, b = mB·x + cB; x is the answer.
  x: number;
  m: [number, number, number];
  c: [number, number, number];
}

const CTX = [
  { who: 'people', what: 'whether they own a bike or a car', A: 'B', B: 'C', an: 'own a bike', bn: 'own a car', one: 'person' },
  { who: 'students', what: 'whether they play football or tennis', A: 'F', B: 'T', an: 'play football', bn: 'play tennis', one: 'student' },
  { who: 'people', what: 'whether they like coffee or tea', A: 'C', B: 'T', an: 'like coffee', bn: 'like tea', one: 'person' },
  { who: 'people', what: 'whether they have been to France or Spain', A: 'F', B: 'S', an: 'have been to France', bn: 'have been to Spain', one: 'person' },
];

const H = (v: V) => v.tier === 'H';
const lin = (m: number, c: number) => (m === 0 ? `${c}` : `${m === 1 ? '' : m}x${c > 0 ? ` + ${c}` : c < 0 ? ` - ${-c}` : ''}`);
const val = (v: V, i: number) => v.m[i] * v.x + v.c[i];
/** H: probabilities are stored in hundredths. */
const p100 = (n: number) => Q.of(n, 100);

export default defineTemplate<V>({
  id: 'prob-venn-algebra',
  title: 'Venn diagrams: notation, algebra and independence',
  strand: 'Probability',
  subtopic: 'Venn diagrams',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { core: 'form-solve', stretch: 'form-solve' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const v: V = { level, tier, name, ctx: rng.int(0, CTX.length - 1), a: 0, both: 0, b: 0, none: 0, x: 0, m: [0, 0, 0], c: [0, 0, 0] };
    if (tier !== 'H' && level === 'foundational') return { ...v, a: rng.int(3, 15), both: rng.int(2, 10), b: rng.int(3, 15), none: rng.int(2, 9) };
    if (tier !== 'H') {
      // Regions in terms of x: A only, both, B only.
      const m: V['m'] = [rng.int(2, 4), rng.int(1, 2), rng.int(1, 3)];
      const c: V['c'] = [rng.int(-2, 3), rng.int(0, 4), rng.int(1, 6)];
      const x = rng.int(2, 9);
      const w = { ...v, m, c, x, none: rng.int(3, 12) };
      ensure([0, 1, 2].every((i) => val(w, i) > 0), 'positive regions');
      ensure(new Set([0, 1, 2].map((i) => `${m[i]}|${c[i]}`)).size === 3, 'different expressions');
      const out = { ...w, a: val(w, 0), both: val(w, 1), b: val(w, 2) };
      if (level === 'stretch') {
        // The probability of the middle must pin down x: it fails when the middle is a fixed share of the total.
        const sx = m[0] + m[1] + m[2];
        const sc = c[0] + c[1] + c[2] + out.none;
        ensure(m[1] * sc !== c[1] * sx, 'x is fixed by the probability');
        ensure(out.a + out.both + out.b + out.none <= 90, 'a sensible total');
      }
      return out;
    }
    if (level === 'foundational') {
      // P(A only) = x, P(both) given, P(B only) = kx, P(neither) given; in hundredths.
      const k = rng.int(2, 3);
      const x = rng.step(5, 25, 5);
      const both = rng.step(5, 20, 5);
      const none = 100 - both - (k + 1) * x;
      ensure(none >= 5, 'a probability for neither');
      return { ...v, x, a: x, both, b: k * x, none, m: [1, 0, k] };
    }
    if (level === 'core') {
      // Counts; independent about half the time.
      // N = 50 or 100 keeps every probability a short decimal.
      const N = rng.pick([50, 100, 100]);
      const nA = rng.int(8, N / 2);
      const nB = rng.int(8, N / 2);
      let both = Math.round((nA * nB) / N);
      const indep = (nA * nB) % N === 0 && rng.chance(0.6);
      if (!indep) both += rng.pick([-2, -1, 1, 2]);
      ensure(both >= 2 && both * N !== nA * nB === !indep, 'decided');
      const w = { ...v, a: nA - both, both, b: nB - both, none: N - nA - nB + both };
      ensure(w.a >= 2 && w.b >= 2 && w.none >= 2, 'positive regions');
      return w;
    }
    // Stretch: P(A) and P(B) in tenths, independent.
    const pa = rng.int(2, 8) * 10;
    const pb = rng.int(2, 8) * 10;
    ensure(pa !== pb, 'different probabilities');
    const both = (pa * pb) / 100;
    return { ...v, a: pa - both, both, b: pb - both, none: 100 - pa - pb + both };
  },

  validate(v) {
    return [v.a, v.both, v.b, v.none].every((n) => n >= 0) ? [] : ['regions'];
  },

  render(v) {
    // The probability-only questions use events A and B.
    const c = H(v) && v.level !== 'core' ? { ...CTX[v.ctx], A: 'A', B: 'B' } : CTX[v.ctx];
    const N = v.a + v.both + v.b + v.none;
    const key = `${c.A} means they ${c.an}. ${c.B} means they ${c.bn}.`;
    const fig = (regions: { a: string; both: string; b: string; neither: string }) => diagram({ type: 'venn', sets: [c.A, c.B], regions });
    if (!H(v) && v.level === 'foundational')
      return {
        stem: [text(`Some ${c.who} were asked ${c.what}.`), text(`The Venn diagram shows information about their answers. ${key}`), fig({ a: String(v.a), both: String(v.both), b: String(v.b), neither: String(v.none) })],
        parts: [part('a', 1, text(`Find $n(${c.A} \\cup ${c.B})$`)), part('b', 1, text(`Find $n(${c.A} \\cap ${c.B}')$`)), part('c', 2, text(`One of the ${c.who} is chosen at random.`), text(`Find $P(${c.A}')$`))],
      };
    if (!H(v)) {
      const figX = fig({ a: lin(v.m[0], v.c[0]), both: lin(v.m[1], v.c[1]), b: lin(v.m[2], v.c[2]), neither: String(v.none) });
      if (v.level === 'core')
        return {
          stem: [text(`${N} ${c.who} were asked ${c.what}.`), text(`The Venn diagram shows information about their answers. ${key}`), figX],
          parts: [part('a', 2, text('Work out the value of $x$.')), part('b', 2, text(`One of the ${c.who} is chosen at random.`), text(`Find the probability that this ${c.one} does not ${c.bn}.`))],
        };
      return {
        stem: [text(`Some ${c.who} were asked ${c.what}.`), text(`The Venn diagram shows information about their answers. ${key}`), figX, text(`One of the ${c.who} is chosen at random.`), text(`The probability that this ${c.one} is in $${c.A} \\cap ${c.B}$ is ${frac(Q.of(v.both, N))}`)],
        parts: [single(5, text(`Work out how many of the ${c.who} ${c.an}.`))],
      };
    }
    if (v.level === 'foundational')
      return {
        stem: [text(`${c.A} and ${c.B} are two events. The Venn diagram shows the probability of each region.`), fig({ a: 'x', both: dec(p100(v.both)), b: `${v.m[2]}x`, neither: dec(p100(v.none)) })],
        parts: [part('a', 2, text('Work out the value of $x$.')), part('b', 2, text(`Find $P(${c.B}')$`))],
      };
    if (v.level === 'core')
      return {
        stem: [text(`${N} ${c.who} were asked ${c.what}.`), text(`The Venn diagram shows information about their answers. ${key}`), fig({ a: String(v.a), both: String(v.both), b: String(v.b), neither: String(v.none) }), text(`One of the ${c.who} is chosen at random.`)],
        parts: [part('a', 3, text(`Are the events ${c.A} and ${c.B} independent?`), text('You must show how you get your answer.')), part('b', 2, text(`Find $P(${c.A} \\mid ${c.B}')$`))],
      };
    return {
      stem: [text(`${c.A} and ${c.B} are independent events.`), text(`$P(${c.A}) = ${dec(p100(v.a + v.both))}$ and $P(${c.A} \\cup ${c.B}) = ${dec(p100(v.a + v.both + v.b))}$`)],
      parts: [single(4, text(`Work out $P(${c.B})$`))],
    };
  },

  answer(v) {
    const N = v.a + v.both + v.b + v.none;
    if (!H(v) && v.level === 'foundational') return [{ text: String(v.a + v.both + v.b) }, { text: String(v.a) }, { text: frac(Q.of(v.b + v.none, N)) }];
    if (!H(v) && v.level === 'core') return [{ text: `$x = ${v.x}$` }, { text: frac(Q.of(v.a + v.none, N)) }];
    if (!H(v)) return [{ text: String(v.a + v.both) }];
    if (v.level === 'foundational') return [{ text: `$x = ${dec(p100(v.x))}$` }, { text: dec(p100(v.a + v.none)) }];
    if (v.level === 'core') {
      const indep = v.both * N === (v.a + v.both) * (v.b + v.both);
      const c = CTX[v.ctx];
      return [
        { text: `${indep ? 'Yes' : 'No'}: $P(${c.A} \\cap ${c.B}) = ${dec(Q.of(v.both, N))}$ and $P(${c.A}) \\times P(${c.B}) = ${dec(Q.of(v.a + v.both, N))} \\times ${dec(Q.of(v.b + v.both, N))} = ${dec(Q.of((v.a + v.both) * (v.b + v.both), N * N))}$` },
        { text: frac(Q.of(v.a, v.a + v.none)) },
      ];
    }
    return [{ text: dec(p100(v.b + v.both)) }];
  },

  markScheme(v) {
    const c = H(v) && v.level !== 'core' ? { ...CTX[v.ctx], A: 'A', B: 'B' } : CTX[v.ctx];
    const N = v.a + v.both + v.b + v.none;
    if (!H(v) && v.level === 'foundational')
      return [
        [step('B1', `${v.a} + ${v.both} + ${v.b} = ${v.a + v.both + v.b}`, `∪ means “or”: everyone inside either circle.`)],
        [step('B1', `${v.a}`, `${c.B}′ means NOT in ${c.B}, so this is in ${c.A} but not in ${c.B}: the ${c.A}-only region.`)],
        [step('M1', `${v.b} + ${v.none} = ${v.b + v.none} out of ${N}`, `${c.A}′: everyone outside circle ${c.A}, including the people outside both circles.`), step('A1', fracRaw(v.b + v.none, N), 'Simplify if you can.')],
      ];
    if (!H(v)) {
      const sx = v.m[0] + v.m[1] + v.m[2];
      const sc = v.c[0] + v.c[1] + v.c[2] + v.none;
      const eq = `${sx}x ${sc >= 0 ? '+' : MINUS} ${Math.abs(sc)} = ${N}`;
      if (v.level === 'core')
        return [
          [step('M1', `$${lin(v.m[0], v.c[0])} + ${lin(v.m[1], v.c[1])} + ${lin(v.m[2], v.c[2])} + ${v.none} = ${N}$`, `All four regions add up to the ${N} ${c.who}.`), step('A1', `$${eq}$, so $x = ${v.x}$`, 'Collect like terms, then solve.')],
          [step('M1', `${v.a} + ${v.none} = ${v.a + v.none} out of ${N}`, `Not in ${c.B}: the ${c.A}-only region and the outside. Put x = ${v.x} into ${c.A} only.`), step('A1', fracRaw(v.a + v.none, N), 'Simplify if you can.')],
        ];
      const P = Q.of(v.both, N);
      return [
        [
          step('M1', `Total $= ${sx}x ${sc >= 0 ? '+' : '-'} ${Math.abs(sc)}$`, 'Add the four regions to get the total in terms of x.'),
          step('M1', `$\\frac{${lin(v.m[1], v.c[1])}}{${sx}x ${sc >= 0 ? '+' : '-'} ${Math.abs(sc)}} = ${fracTex(P)}$`, `The middle region as a fraction of the total.`),
          step('M1', `$${P.d}(${lin(v.m[1], v.c[1])}) = ${P.n === 1n ? '' : P.n}(${sx}x ${sc >= 0 ? '+' : '-'} ${Math.abs(sc)})$`, 'Cross-multiply, then solve for x.'),
          step('M1', `$x = ${v.x}$; in ${c.A}: ${v.a} + ${v.both}`, `In ${c.A}: the ${c.A}-only region and the middle.`),
          step('A1', `${v.a + v.both}`, `Check: ${v.both} out of ${N} is ${P.n}/${P.d}`),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const k = v.m[2];
      return [
        [step('M1', `$x + ${dec(p100(v.both))} + ${k}x + ${dec(p100(v.none))} = 1$`, 'The probabilities of all the regions add up to 1.'), step('A1', `$${k + 1}x = ${dec(p100(100 - v.both - v.none))}$, $x = ${dec(p100(v.x))}$`, 'Solve.')],
        [step('M1', `${dec(p100(v.a))} + ${dec(p100(v.none))}`, `${c.B}′ is everything outside circle ${c.B}.`), step('A1', dec(p100(v.a + v.none)), `Or 1 − P(${c.B}) = 1 − ${dec(p100(v.b + v.both))}`)],
      ];
    }
    if (v.level === 'core') {
      const nA = v.a + v.both;
      const nB = v.b + v.both;
      const indep = v.both * N === nA * nB;
      return [
        [
          step('M1', `P(${c.A}) = ${nA} ÷ ${N} = ${dec(Q.of(nA, N))}, P(${c.B}) = ${nB} ÷ ${N} = ${dec(Q.of(nB, N))}`, 'Count everything in each circle, including the middle.'),
          step('M1', `${dec(Q.of(nA, N))} × ${dec(Q.of(nB, N))} = ${dec(Q.of(nA * nB, N * N))} and P(${c.A} ∩ ${c.B}) = ${v.both} ÷ ${N} = ${dec(Q.of(v.both, N))}`, `Independent means P(${c.A} ∩ ${c.B}) = P(${c.A}) × P(${c.B}).`),
          step('C1', indep ? 'They are equal, so the events are independent.' : 'They are not equal, so the events are not independent.', 'Compare the two and say what it means.'),
        ],
        [step('M1', `${v.a} out of ${v.a} + ${v.none} = ${v.a + v.none}`, `Given ${c.B}′: only the ${v.a + v.none} outside circle ${c.B} count.`), step('A1', fracRaw(v.a, v.a + v.none), 'Simplify if you can.')],
      ];
    }
    const pa = p100(v.a + v.both);
    const u = p100(v.a + v.both + v.b);
    return [
      [
        step('M1', `$P(${c.A} \\cap ${c.B}) = ${dec(pa)}p$`, `Let P(${c.B}) = p. Independent, so multiply.`),
        step('M1', `$${dec(pa)} + p - ${dec(pa)}p = ${dec(u)}$`, 'P(A ∪ B) = P(A) + P(B) − P(A ∩ B)'),
        step('M1', `$${dec(Q.of(1).sub(pa))}p = ${dec(u.sub(pa))}$, $p = ${dec(u.sub(pa))} ${DIV} ${dec(Q.of(1).sub(pa))}$`, 'Collect the p terms.'),
        step('A1', dec(p100(v.b + v.both)), `Check: ${dec(pa)} + ${dec(p100(v.b + v.both))} − ${dec(pa)} ${TIMES} ${dec(p100(v.b + v.both))} = ${dec(u)}`),
      ],
    ];
  },

  check(v, answers) {
    const N = v.a + v.both + v.b + v.none;
    const t = answers.map((a) => a.text);
    let want: string[] = [];
    if (!H(v) && v.level === 'foundational') want = [String(N - v.none), String(N - v.none - v.b - v.both), frac(Q.of(N - v.a - v.both, N))];
    else if (!H(v) && v.level === 'core') {
      const xs = Array.from({ length: 50 }, (_, i) => i).filter((x) => v.m.reduce((s, m, i) => s + m * x + v.c[i], 0) + v.none === N);
      want = xs.length === 1 ? [`$x = ${xs[0]}$`, frac(Q.of(v.m[0] * xs[0] + v.c[0] + v.none, N))] : [];
    } else if (!H(v)) {
      const P = Q.of(v.both, N);
      const xs = Array.from({ length: 50 }, (_, i) => i).filter((x) => {
        const tot = v.m.reduce((s, m, i) => s + m * x + v.c[i], 0) + v.none;
        return tot > 0 && Q.of(v.m[1] * x + v.c[1], tot).eq(P);
      });
      want = xs.length === 1 ? [String(v.m[0] * xs[0] + v.c[0] + v.m[1] * xs[0] + v.c[1])] : [];
    } else if (v.level === 'foundational') {
      const xs = Array.from({ length: 101 }, (_, i) => i).filter((x) => x + v.both + v.m[2] * x + v.none === 100);
      want = xs.length === 1 ? [`$x = ${dec(p100(xs[0]))}$`, dec(p100(100 - v.both - v.m[2] * xs[0]))] : [];
    } else if (v.level === 'core') {
      const indep = Q.of(v.both, N).eq(Q.of(v.a + v.both, N).mul(Q.of(v.b + v.both, N)));
      return t[0].startsWith(indep ? 'Yes' : 'No') && t[1] === frac(Q.of(v.a, N).div(Q.of(v.a + v.none, N))) ? [] : ['independence'];
    } else {
      // Search P(B) in hundredths.
      const pa = v.a + v.both;
      const u = v.a + v.both + v.b;
      const ps = Array.from({ length: 101 }, (_, i) => i).filter((p) => pa * 100 + p * 100 - pa * p === u * 100);
      want = ps.length === 1 ? [dec(p100(ps[0]))] : [];
    }
    return JSON.stringify(want) === JSON.stringify(t) ? [] : [`expected ${want.join(' | ')}`];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.a}|${v.both}|${v.b}|${v.none}|${v.m}|${v.c}`,
});
