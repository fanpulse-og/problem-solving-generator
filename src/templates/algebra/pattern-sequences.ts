import { defineTemplate, type GenCtx, type DiagramSpec, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, part, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { ensure, int, Reject } from '../../engine/format';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';

/**
 * Sequences of drawn patterns (sticks, tiles, dots). Written for this site.
 * The numbers are not given: they have to be counted from the diagrams, and the
 * way each pattern grows explains the nth term.
 *
 * KS3 and Foundation (KS3 with smaller pattern numbers):
 * - Practice: the number in a later pattern, then the nth term.
 * - Apply: someone says they can use exactly N sticks (tiles, dots) to make one
 *   pattern: are they right?
 * - Extend: patterns of shaded and white tiles: from the number of white tiles
 *   to the shaded ones, or from the total to the white ones.
 *
 * Higher (the specification puts Foundation content in Higher too, so it asks
 * something harder): square and rectangular patterns, quadratic in n.
 * - Practice: white tiles in a later pattern; the total as an expression.
 * - Apply: which pattern has k more shaded tiles than white tiles (a quadratic).
 * - Extend: the largest pattern that can be made from given numbers of each colour.
 */
type Seg = [[number, number], [number, number]];
interface Shape {
  sticks: Seg[];
  tiles: { at: [number, number]; shaded: boolean }[];
  dots: [number, number][];
}

interface Family {
  kind: 'sticks' | 'tiles' | 'dots' | 'two';
  d: number;
  c: number;
  draw: (n: number) => Shape;
  /** Two-colour patterns: white and shaded tiles in pattern n. */
  white?: (n: number) => number;
  shaded?: (n: number) => number;
  /** Words for the mark scheme: how the pattern grows. */
  grows: string;
}

const empty = (): Shape => ({ sticks: [], tiles: [], dots: [] });
const range = (a: number, b: number) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
const tile = (x: number, y: number, shaded = true) => ({ at: [x, y] as [number, number], shaded });

/** Linear families for KS3 and Foundation. */
const LINEAR: Family[] = [
  {
    kind: 'sticks',
    d: 3,
    c: 1,
    grows: 'Each new square needs 3 more sticks.',
    draw: (n) => {
      const s = empty();
      for (let i = 0; i < n; i++) s.sticks.push([[i, 0], [i + 1, 0]], [[i, 1], [i + 1, 1]]);
      for (let x = 0; x <= n; x++) s.sticks.push([[x, 0], [x, 1]]);
      return s;
    },
  },
  {
    kind: 'sticks',
    d: 2,
    c: 1,
    grows: 'Each new triangle needs 2 more sticks.',
    draw: (n) => {
      const s = empty();
      const B = (k: number): [number, number] => [k, 0];
      const T = (k: number): [number, number] => [k + 0.5, 1];
      for (let j = 0; j <= n; j++) s.sticks.push(j % 2 === 0 ? [B(j / 2), T(j / 2)] : [T((j - 1) / 2), B((j + 1) / 2)]);
      for (let t = 0; t < n; t++) s.sticks.push(t % 2 === 0 ? [B(t / 2), B(t / 2 + 1)] : [T((t - 1) / 2), T((t + 1) / 2)]);
      return s;
    },
  },
  {
    kind: 'sticks',
    d: 5,
    c: 1,
    grows: 'Each new house needs 5 more sticks: 3 for the square and 2 for the roof.',
    draw: (n) => {
      const s = LINEAR[0].draw(n);
      for (let i = 0; i < n; i++) s.sticks.push([[i, 1], [i + 0.5, 1.7]], [[i + 0.5, 1.7], [i + 1, 1]]);
      return s;
    },
  },
  {
    kind: 'sticks',
    d: 5,
    c: 2,
    grows: 'Each new column of two squares needs 5 more sticks.',
    draw: (n) => {
      const s = empty();
      for (let i = 0; i < n; i++) for (const y of [0, 1, 2]) s.sticks.push([[i, y], [i + 1, y]]);
      for (let x = 0; x <= n; x++) s.sticks.push([[x, 0], [x, 1]], [[x, 1], [x, 2]]);
      return s;
    },
  },
  {
    kind: 'tiles',
    d: 2,
    c: 1,
    grows: 'Each arm of the L gets 1 more tile.',
    draw: (n) => ({ sticks: [], dots: [], tiles: [tile(0, 0), ...range(1, n).map((i) => tile(i, 0)), ...range(1, n).map((j) => tile(0, j))] }),
  },
  {
    kind: 'tiles',
    d: 4,
    c: 1,
    grows: 'Each of the 4 arms of the cross gets 1 more tile.',
    draw: (n) => ({ sticks: [], dots: [], tiles: [tile(n, n), ...range(1, n).flatMap((k) => [tile(n + k, n), tile(n - k, n), tile(n, n + k), tile(n, n - k)])] }),
  },
  {
    kind: 'tiles',
    d: 3,
    c: 1,
    grows: 'The top row gets 2 more tiles and the stem gets 1 more.',
    draw: (n) => ({ sticks: [], dots: [], tiles: [...range(0, 2 * n).map((x) => tile(x, n)), ...range(0, n - 1).map((y) => tile(n, y))] }),
  },
  {
    kind: 'tiles',
    d: 2,
    c: 2,
    grows: 'Each row gets 1 more tile.',
    draw: (n) => ({ sticks: [], dots: [], tiles: [...range(0, n + 1).map((x) => tile(x, 0)), ...range(1, n).map((x) => tile(x, 1))] }),
  },
  {
    kind: 'dots',
    d: 4,
    c: 0,
    grows: 'Each of the 4 sides of the square gets 1 more dot.',
    draw: (n) => {
      const s = empty();
      for (let i = 0; i < n; i++) s.dots.push([i, 0], [n, i], [n - i, n], [0, n - i]);
      return s;
    },
  },
  {
    kind: 'dots',
    d: 3,
    c: 0,
    grows: 'Each of the 3 sides of the triangle gets 1 more dot.',
    draw: (n) => {
      const s = empty();
      for (let i = 0; i < n; i++) s.dots.push([i, 0], [n - i, i], [0, n - i]);
      return s;
    },
  },
];

/** Two-colour tile patterns (KS3/F Extend). */
const TWO: Family[] = [
  {
    kind: 'two',
    d: 3,
    c: 6,
    grows: 'A row of $n$ shaded tiles with a border of white tiles all the way round.',
    white: (n) => 2 * n + 6,
    shaded: (n) => n,
    draw: (n) => ({ sticks: [], dots: [], tiles: range(0, n + 1).flatMap((x) => [0, 1, 2].map((y) => tile(x, y, y === 1 && x >= 1 && x <= n))) }),
  },
  {
    kind: 'two',
    d: 3,
    c: 2,
    grows: 'A row of $n$ shaded tiles, with a white tile above and below each one and one at each end.',
    white: (n) => 2 * n + 2,
    shaded: (n) => n,
    draw: (n) => ({ sticks: [], dots: [], tiles: [...range(1, n).flatMap((x) => [tile(x, 0, false), tile(x, 1), tile(x, 2, false)]), tile(0, 1, false), tile(n + 1, 1, false)] }),
  },
];

/** Square-ish patterns for Higher: shaded block with a white border. */
const QUAD: (Family & { side: (n: number) => [number, number]; totalTex: string })[] = [
  {
    kind: 'two',
    d: 0,
    c: 0,
    grows: 'An $n$ by $n$ square of shaded tiles with a border of white tiles.',
    white: (n) => 4 * n + 4,
    shaded: (n) => n * n,
    side: (n) => [n, n],
    totalTex: '(n + 2)^2',
    draw: (n) => ({ sticks: [], dots: [], tiles: range(0, n + 1).flatMap((x) => range(0, n + 1).map((y) => tile(x, y, x >= 1 && x <= n && y >= 1 && y <= n))) }),
  },
  {
    kind: 'two',
    d: 0,
    c: 0,
    grows: 'An $n$ by $(n + 1)$ rectangle of shaded tiles with a border of white tiles.',
    white: (n) => 4 * n + 6,
    shaded: (n) => n * (n + 1),
    side: (n) => [n + 1, n],
    totalTex: '(n + 2)(n + 3)',
    draw: (n) => ({ sticks: [], dots: [], tiles: range(0, n + 2).flatMap((x) => range(0, n + 1).map((y) => tile(x, y, x >= 1 && x <= n + 1 && y >= 1 && y <= n))) }),
  },
];

interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  fam: number; // index into LINEAR (Practice, Apply), TWO (Extend) or QUAD (Higher)
  thing: string; // what the sticks are: sticks, matchsticks, straws
  name: string;
  k: number; // the pattern number asked about
  N: number; // Apply: the number claimed; H Apply: the difference
  mode: 'white' | 'total'; // KS3/F Extend
  W: number; // H Extend: white tiles available
  G: number; // H Extend: shaded tiles available
}

const fam = (v: V): Family => (v.tier === 'H' ? QUAD[v.fam] : v.level === 'stretch' ? TWO[v.fam] : LINEAR[v.fam]);
const term = (f: Family, n: number) => f.d * n + f.c;
const count = (v: V, n: number) => {
  const f = fam(v);
  return f.white ? f.white(n) + f.shaded!(n) : term(f, n);
};
const nounOf = (v: V) => (fam(v).kind === 'sticks' ? v.thing : fam(v).kind === 'dots' ? 'dots' : 'tiles');
const nthTex = (f: Family) => `${f.d}n${f.c ? ` + ${f.c}` : ''}`;
const sign = (x: number) => (x < 0 ? `${MINUS} ${-x}` : `+ ${x}`);

/** Count what is drawn, for check(): sticks, tiles or dots in pattern n as rendered. */
function drawnCount(v: V, n: number, what: 'all' | 'white' | 'shaded' = 'all'): number {
  const s = fam(v).draw(n);
  if (what === 'white') return s.tiles.filter((t) => !t.shaded).length;
  if (what === 'shaded') return s.tiles.filter((t) => t.shaded).length;
  // Distinct sticks (no stick drawn twice) and distinct tiles/dots.
  const keys = new Set([...s.sticks.map(([a, b]) => [a, b].map((p) => p.join(',')).sort().join('|')), ...s.tiles.map((t) => `t${t.at}`), ...s.dots.map((p) => `d${p}`)]);
  return keys.size;
}

/** The first three patterns side by side on squared paper, labelled underneath. */
function patterns(v: V): DiagramSpec {
  const f = fam(v);
  // Sticks and dots are drawn two squares long, so they are big enough to count.
  const sc = f.kind === 'sticks' || f.kind === 'dots' ? 2 : 1;
  const big = (p: [number, number]): [number, number] => [p[0] * sc, p[1] * sc];
  const shapes = [1, 2, 3].map((n) => {
    const s = f.draw(n);
    return { sticks: s.sticks.map(([a, b]) => [big(a), big(b)] as Seg), tiles: s.tiles, dots: s.dots.map(big) };
  });
  const extent = (s: Shape) => {
    const pts = [...s.sticks.flat(), ...s.tiles.flatMap((t) => [t.at, [t.at[0] + 1, t.at[1] + 1] as [number, number]]), ...s.dots];
    return { w: Math.max(...pts.map((p) => p[0])), h: Math.max(...pts.map((p) => p[1])) };
  };
  const ext = shapes.map(extent);
  const slot = Math.ceil(Math.max(...ext.map((e) => e.w))) + 3;
  const top = Math.ceil(Math.max(...ext.map((e) => e.h))) + 4;
  const paths: NonNullable<Extract<DiagramSpec, { type: 'grid' }>['paths']> = [];
  shapes.forEach((s, i) => {
    // Whole-number offsets keep the tiles on the grid lines.
    const ox = i * slot + 1 + Math.floor((slot - 2 - ext[i].w) / 2);
    const oy = 3;
    const at = ([x, y]: [number, number]): [number, number] => [x + ox, y + oy];
    for (const [a, b] of s.sticks) {
      // Each stick drawn a little short at both ends, so the sticks can be counted.
      const [p, q] = [at(a), at(b)];
      const e = 0.1;
      paths.push({ points: [[p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e], [q[0] - (q[0] - p[0]) * e, q[1] - (q[1] - p[1]) * e]] });
    }
    for (const t of s.tiles) {
      const [x, y] = at(t.at);
      paths.push({ points: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], closed: true, shaded: t.shaded });
    }
    for (const d of s.dots) paths.push({ points: [at(d)], dots: true });
    const cx = ox + ext[i].w / 2;
    paths.push({ points: [[cx, 1.4]], label: `Pattern ${i + 1}`, labelAt: [cx, 1.4] });
  });
  return { type: 'grid', x: [0, 3 * slot], y: [0, top], xStep: 1, yStep: 1, square: true, axes: 'none', paths };
}

function renderQ(v: V): QuestionContent {
  const f = fam(v);
  const noun = nounOf(v);
  const pics = diagram(patterns(v));
  if (v.tier === 'H') {
    const intro = [text('Here are the first three patterns in a sequence of patterns made from shaded tiles and white tiles.'), pics, text('The patterns continue in the same way.')];
    if (v.level === 'foundational') {
      return {
        stem: intro,
        parts: [part('a', 1, text(`Work out the number of white tiles in Pattern ${v.k}.`)), part('b', 2, text('Find an expression, in terms of $n$, for the total number of tiles in Pattern $n$.'))],
      };
    }
    if (v.level === 'core') return { stem: intro, parts: [single(4, text(`In Pattern $n$ there are ${v.N} more shaded tiles than white tiles.`), text('Find the value of $n$.'))] };
    return {
      stem: [...intro, text(`${v.name} has ${int(v.W)} white tiles and ${int(v.G)} shaded tiles.`), text(`${v.name} wants to use these tiles to make the largest possible pattern in the sequence.`)],
      parts: [single(3, text(`Find the largest value of $n$ for which ${v.name} can make Pattern $n$.`))],
    };
  }
  if (v.level === 'stretch') {
    const intro = [text('Here are the first three patterns in a sequence of patterns made from shaded tiles and white tiles.'), pics, text('The patterns continue in the same way.')];
    if (v.mode === 'white') return { stem: [...intro, text(`One pattern in the sequence has ${f.white!(v.k)} white tiles.`)], parts: [single(3, text('How many shaded tiles are in this pattern?'))] };
    return { stem: [...intro, text(`One pattern in the sequence uses ${count(v, v.k)} tiles altogether.`)], parts: [single(3, text('How many of these tiles are white?'))] };
  }
  const intro = [text(`Here are the first three patterns in a sequence of patterns made from ${noun}.`), pics, text('The patterns continue in the same way.')];
  if (v.level === 'foundational') {
    return {
      stem: intro,
      parts: [part('a', 2, text(`Work out the number of ${noun} in Pattern ${v.k}.`)), part('b', 2, text(`Find an expression, in terms of $n$, for the number of ${noun} in Pattern $n$.`))],
    };
  }
  return {
    stem: [...intro, text(`${v.name} has ${int(v.N)} ${noun}.`), text(`${v.name} says, “I can use all ${int(v.N)} of these ${noun} to make one of the patterns in this sequence.”`)],
    parts: [single(3, text(`Is ${v.name} correct?`), text('You must show how you get your answer.'))],
  };
}


/** H: the largest n whose pattern needs no more than the tiles available. */
function largest(v: V) {
  const f = QUAD[v.fam];
  let nw = 0;
  while (f.white!(nw + 1) <= v.W) nw++;
  let ng = 0;
  while (f.shaded!(ng + 1) <= v.G) ng++;
  return { nw, ng, n: Math.min(nw, ng) };
}

function genLinear(rng: Rng, v: V, ks3: boolean): V {
  const f = LINEAR[v.fam];
  if (v.level === 'foundational') return { ...v, k: ks3 ? rng.int(6, 12) : rng.int(10, 25) };
  // Apply: N is a term half the time; otherwise it falls between two terms.
  const m = ks3 ? rng.int(8, 25) : rng.int(15, 60);
  const yes = rng.chance(0.5);
  const N = term(f, m) + (yes ? 0 : rng.int(1, f.d - 1));
  return { ...v, k: m, N };
}

function genH(rng: Rng, v: V): V {
  const f = QUAD[v.fam];
  if (v.level === 'foundational') return { ...v, k: rng.int(8, 20) };
  if (v.level === 'core') {
    const m = rng.int(7, 16);
    const N = f.shaded!(m) - f.white!(m);
    ensure(N > 0, 'more shaded than white');
    return { ...v, k: m, N };
  }
  // Extend: one colour runs out at pattern m; the other would allow a bigger pattern.
  const m = rng.int(6, 14);
  const other = m + rng.int(1, 4);
  const whiteLimits = rng.chance(0.5);
  const [nw, ng] = whiteLimits ? [m, other] : [other, m];
  const W = f.white!(nw) + rng.int(0, f.white!(nw + 1) - f.white!(nw) - 1);
  const G = f.shaded!(ng) + rng.int(0, f.shaded!(ng + 1) - f.shaded!(ng) - 1);
  return { ...v, k: m, W, G };
}

function generateOnce({ rng, level, tier }: GenCtx): V {
  const [name] = names(rng, 1);
  const thing = rng.pick(['sticks', 'matchsticks', 'straws']);
  const base: V = { level, tier, fam: 0, thing, name, k: 0, N: 0, mode: rng.pick(['white', 'total'] as const), W: 0, G: 0 };
  if (tier === 'H') return genH(rng, { ...base, fam: rng.int(0, QUAD.length - 1) });
  if (level === 'stretch') return { ...base, fam: rng.int(0, TWO.length - 1), k: tier === 'KS3' ? rng.int(8, 20) : rng.int(12, 40) };
  return genLinear(rng, { ...base, fam: rng.int(0, LINEAR.length - 1) }, tier === 'KS3');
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
  id: 'alg-pattern-sequences',
  title: 'Sequences of patterns: sticks, tiles and dots',
  strand: 'Algebra',
  subtopic: 'Sequences & iteration',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { core: 'decide', stretch: 'backwards' },
  calculator: 'either',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    return v.k > 3 ? [] : ['ask about a later pattern'];
  },

  render: renderQ,

  answer(v) {
    const f = fam(v);
    if (v.tier === 'H') {
      if (v.level === 'foundational') return [{ text: `${f.white!(v.k)}` }, { text: `$${QUAD[v.fam].totalTex}$` }];
      if (v.level === 'core') return [{ text: `$n = ${v.k}$` }];
      return [{ text: `$n = ${largest(v).n}$` }];
    }
    if (v.level === 'stretch') return [{ text: v.mode === 'white' ? `${f.shaded!(v.k)}` : `${f.white!(v.k)}` }];
    if (v.level === 'foundational') return [{ text: int(term(f, v.k)) }, { text: `$${nthTex(f)}$` }];
    const ok = (v.N - f.c) % f.d === 0;
    return [{ text: ok ? `Yes: Pattern ${(v.N - f.c) / f.d} uses exactly ${int(v.N)} ${nounOf(v)}` : `No: $${nthTex(f)} = ${v.N}$ gives $n = ${fracOrDec(v.N - f.c, f.d)}$, which is not a whole number` }];
  },

  markScheme(v) {
    const f = fam(v);
    const noun = nounOf(v);
    if (v.tier === 'H') {
      const q = QUAD[v.fam];
      if (v.level === 'foundational') {
        return [
          [step('B1', `${q.white!(v.k)}`, `Count the white tiles in the first patterns: ${[1, 2, 3].map((n) => q.white!(n)).join(', ')}, … They go up by 4 each time, so Pattern ${v.k} has ${q.white!(1)} + 4 ${TIMES} ${v.k - 1} = ${q.white!(v.k)}.`)],
          [step('M1', v.fam === 0 ? 'Pattern $n$ is a square $(n + 2)$ tiles wide and $(n + 2)$ tiles high' : 'Pattern $n$ is a rectangle $(n + 3)$ tiles wide and $(n + 2)$ tiles high', q.grows), step('A1', `$${q.totalTex}$`, `Check with Pattern 1: ${count(v, 1)} tiles.`)],
        ];
      }
      if (v.level === 'core') {
        const m = v.k;
        const other = v.fam === 0 ? 4 - m : 3 - m;
        const eq = v.fam === 0 ? `n^2 - 4n - ${4 + v.N} = 0` : `n^2 - 3n - ${6 + v.N} = 0`;
        return [
          [
            step('P1', v.fam === 0 ? 'Shaded tiles: $n^2$; white tiles: $4n + 4$' : 'Shaded tiles: $n(n + 1)$; white tiles: $4n + 6$', q.grows),
            step('P1', v.fam === 0 ? `$n^2 - (4n + 4) = ${v.N}$` : `$n(n + 1) - (4n + 6) = ${v.N}$`, `Shaded minus white is ${v.N}.`),
            step('M1', `$${eq}$, so $(n - ${m})(n ${sign(-other).replace(MINUS, '-')}) = 0$`, 'Rearrange to = 0 and factorise.'),
            step('A1', `$n = ${m}$`, `The other solution, $n = ${other}$, is not a pattern number.`),
          ],
        ];
      }
      const L = largest(v);
      return [
        [
          step('M1', `White: $${v.fam === 0 ? '4n + 4' : '4n + 6'} \\le ${v.W}$, so $n \\le ${L.nw}$`, `Pattern ${L.nw} needs ${q.white!(L.nw)} white tiles; Pattern ${L.nw + 1} needs ${q.white!(L.nw + 1)}.`),
          step('M1', `Shaded: $${v.fam === 0 ? 'n^2' : 'n(n + 1)'} \\le ${v.G}$, so $n \\le ${L.ng}$`, `Pattern ${L.ng} needs ${q.shaded!(L.ng)} shaded tiles; Pattern ${L.ng + 1} needs ${q.shaded!(L.ng + 1)}.`),
          step('A1', `$n = ${L.n}$`, 'There must be enough tiles of BOTH colours, so take the smaller value.'),
        ],
      ];
    }
    if (v.level === 'stretch') {
      const w = f.white!(v.k);
      const wTex = `${2}n + ${f.white!(0)}`;
      if (v.mode === 'white')
        return [
          [
            step('M1', `White tiles: ${[1, 2, 3].map((n) => f.white!(n)).join(', ')}, so white tiles $= ${wTex}$ in Pattern $n$`, `${f.grows} Pattern $n$ has $n$ shaded tiles.`),
            step('M1', `$${wTex} = ${w}$, so $n = (${w} - ${f.white!(0)}) ${'\\div'} 2$`, 'Solve to find the pattern number.'),
            step('A1', `${v.k}`, `Pattern ${v.k} has ${v.k} shaded tiles.`),
          ],
        ];
      const T = count(v, v.k);
      return [
        [
          step('M1', `Total tiles: ${[1, 2, 3].map((n) => count(v, n)).join(', ')}, so total $= ${nthTex(f)}$ in Pattern $n$`, `${f.grows} There are $n$ shaded and $${wTex}$ white tiles.`),
          step('M1', `$${nthTex(f)} = ${T}$, so $n = (${T} - ${f.c}) ${'\\div'} 3 = ${v.k}$`, 'Find the pattern number first.'),
          step('A1', `$2 \\times ${v.k} + ${f.white!(0)} = ${w}$`, `Or ${T} ${MINUS} ${v.k} shaded tiles = ${w}.`),
        ],
      ];
    }
    const seq = [1, 2, 3].map((n) => term(f, n));
    if (v.level === 'foundational') {
      return [
        [step('M1', `${seq.join(', ')}, … goes up by ${f.d} each time`, `Count each pattern. ${f.grows}`), step('A1', `${seq[0]} + ${f.d} ${TIMES} ${v.k - 1} = ${int(term(f, v.k))}`, `From Pattern 1 to Pattern ${v.k} there are ${v.k - 1} steps of ${f.d}.`)],
        [step('M1', `${f.d}$n$ …`, `The patterns go up by ${f.d}, so the expression starts ${f.d}$n$.`), step('A1', `$${nthTex(f)}$`, `Pattern 1: ${f.d} ${TIMES} 1 ${f.c ? `+ ${f.c} ` : ''}= ${seq[0]}. ✓`)],
      ];
    }
    const ok = (v.N - f.c) % f.d === 0;
    return [
      [
        step('M1', `${seq.join(', ')}, … so $${nthTex(f)}$`, `${f.grows}`),
        step('M1', `$${nthTex(f)} = ${v.N}$, so $n = ${f.c ? `(${v.N} - ${f.c})` : v.N} \\div ${f.d} = ${fracOrDec(v.N - f.c, f.d)}$`, `Or: ${int(v.N)}${f.c ? ` ${MINUS} ${f.c}` : ''} must be in the ${f.d} times table.`),
        step('C1', ok ? `Yes: Pattern ${(v.N - f.c) / f.d} uses ${int(v.N)} ${noun}` : `No: $${fracOrDec(v.N - f.c, f.d)}$ is not a whole number, so no pattern uses exactly ${int(v.N)} ${noun}`, 'Pattern numbers are whole numbers.'),
      ],
    ];
  },

  mistakes(v) {
    const f = fam(v);
    if (v.tier === 'H') {
      if (v.level === 'foundational') return [{ value: v.k * v.k, say: 'That is the number of shaded tiles in a square pattern. Count the white tiles round the edge.' }, { value: 4 * v.k, say: 'Count the white tiles in the first few patterns. Do not forget the tiles at the corners.' }];
      if (v.level === 'core') {
        const other = v.fam === 0 ? 4 - v.k : 3 - v.k;
        return [{ value: other, say: 'A pattern number cannot be negative or zero. Use the other solution of the quadratic.' }];
      }
      const L = largest(v);
      return [{ value: Math.max(L.nw, L.ng), say: 'There are enough tiles of one colour for that pattern, but not of the other. Check both colours.' }];
    }
    if (v.level === 'foundational') {
      return [
        { value: term(f, 1) * v.k, say: `Pattern ${v.k} is not ${v.k} copies of Pattern 1: when the pattern grows, some ${nounOf(v)} are shared. Use how many are added each time.` },
        ...(f.c ? [{ value: f.d * v.k, say: `${f.d} ${TIMES} ${v.k} is a start, but check your rule with Pattern 1: it should give ${term(f, 1)}.` }] : []),
      ];
    }
    if (v.level === 'stretch') {
      if (v.mode === 'white') return [{ value: f.white!(v.k) / 2, say: `Halving the white tiles is not enough: some white tiles are at the ends. Find a rule for the white tiles first.` }];
      return [{ value: v.k, say: 'That is the number of shaded tiles (and the pattern number). The question asks for the white tiles.' }];
    }
    return [];
  },

  check(v, answers) {
    const p: string[] = [];
    // Count from the drawings, not from the formulas.
    const counted = [1, 2, 3].map((n) => drawnCount(v, n));
    if (v.tier === 'H') {
      const whites = [1, 2, 3].map((n) => drawnCount(v, n, 'white'));
      const shades = [1, 2, 3].map((n) => drawnCount(v, n, 'shaded'));
      // White tiles go up by a constant amount; shaded have constant second difference.
      const white = (n: number) => whites[0] + (whites[1] - whites[0]) * (n - 1);
      const d1 = shades[1] - shades[0];
      const d2 = shades[2] - 2 * shades[1] + shades[0];
      const shaded = (n: number) => shades[0] + d1 * (n - 1) + (d2 * (n - 1) * (n - 2)) / 2;
      if (v.level === 'foundational') {
        if (answers[0].text !== String(white(v.k))) p.push('white tiles');
        const total = (n: number) => (v.fam === 0 ? (n + 2) ** 2 : (n + 2) * (n + 3));
        if (![1, 2, 3].every((n, i) => total(n) === counted[i])) p.push('total expression');
      } else if (v.level === 'core') {
        const hits = Array.from({ length: 60 }, (_, i) => i + 1).filter((n) => shaded(n) - white(n) === v.N);
        if (hits.length !== 1 || answers[0].text !== `$n = ${hits[0]}$`) p.push('pattern');
      } else {
        let n = 0;
        while (white(n + 1) <= v.W && shaded(n + 1) <= v.G) n++;
        if (answers[0].text !== `$n = ${n}$`) p.push('largest pattern');
      }
      return p;
    }
    const d = counted[1] - counted[0];
    if (counted[2] - counted[1] !== d) return ['the drawn patterns do not go up evenly'];
    const nth = (n: number) => counted[0] + d * (n - 1);
    if (v.level === 'foundational') {
      if (answers[0].text !== int(nth(v.k))) p.push('term');
      const c = counted[0] - d;
      if (answers[1].text !== `$${d}n${c ? ` + ${c}` : ''}$`) p.push('nth term');
    } else if (v.level === 'core') {
      // List the terms until they pass N.
      let n = 1;
      while (nth(n) < v.N) n++;
      if (!answers[0].text.startsWith(nth(n) === v.N ? 'Yes' : 'No')) p.push('decision');
    } else {
      const whites = [1, 2, 3].map((n) => drawnCount(v, n, 'white'));
      const white = (n: number) => whites[0] + (whites[1] - whites[0]) * (n - 1);
      if (v.mode === 'white') {
        let n = 1;
        while (white(n) < fam(v).white!(v.k)) n++;
        if (answers[0].text !== String(drawnCount(v, n, 'shaded'))) p.push('shaded tiles');
      } else {
        let n = 1;
        while (nth(n) < count(v, v.k)) n++;
        if (answers[0].text !== String(white(n))) p.push('white tiles');
      }
    }
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : ''}|${v.level}|${v.fam}|${v.k}|${v.N}|${v.mode}|${v.W}|${v.G}`,
});

/** (N − c) ÷ d written exactly: a whole number, or a decimal or fraction. */
function fracOrDec(a: number, b: number): string {
  if (a % b === 0) return String(a / b);
  const t = (a / b).toString();
  return /^\d+\.\d{1,2}$/.test(t) ? t : `${Math.floor(a / b)}\\frac{${a % b}}{${b}}`;
}
