import { defineTemplate, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { diagram, part, single, step, text, DIV, MINUS } from '../../engine/blocks';
import { dec, ensure, reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Regular polygons (Set 24 2H Q14 works out the number of sides from angle
 * facts). Foundational: exterior and interior angles; core: the number of
 * sides from an interior angle, and why an angle is impossible; stretch: three
 * regular polygons meeting at a point with no gaps.
 */
interface V {
  tier?: Tier;
  ratio?: [number, number]; // H foundational: interior : exterior
  alg?: [number, number, number, number, number]; // H core: interior ax + c, exterior bx + d, and x
  extra?: number; // H stretch: polygon B has n + extra sides
  diff?: number; // H stretch: exterior of A − exterior of B
  level: 'foundational' | 'core' | 'stretch';
  n: number; // sides (the answer for core/stretch)
  impossible: number; // core (b)
  m1: number; // stretch: the two known polygons
  m2: number;
}

const NAMES: Record<number, string> = {
  3: 'equilateral triangle',
  4: 'square',
  5: 'regular pentagon',
  6: 'regular hexagon',
  8: 'regular octagon',
  9: 'regular nonagon',
  10: 'regular decagon',
  12: 'regular dodecagon (12 sides)',
};

const interior = (n: number) => Q.of(180).sub(Q.of(360, n));

/** All (m1, m2, n) with m1 ≤ m2 named polygons and n a whole number of sides. */
const TRIPLES: [number, number, number][] = [];
const named = Object.keys(NAMES).map(Number);
for (const m1 of named)
  for (const m2 of named) {
    if (m2 < m1) continue;
    const third = Q.of(360).sub(interior(m1)).sub(interior(m2));
    const ext = Q.of(180).sub(third);
    if (!ext.isPositive() || !third.isPositive()) continue;
    const n = Q.of(360).div(ext);
    if (n.isInt() && n.toInt() >= 3 && !(m1 === m2 && m2 === n.toInt())) TRIPLES.push([m1, m2, n.toInt()]);
  }

function regularPoints(n: number): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const t = Math.PI / 2 + (2 * Math.PI * i) / n + (n % 2 === 0 ? Math.PI / n : 0);
    return [Math.cos(t), Math.sin(t)] as [number, number];
  });
}

export default defineTemplate<V>({
  id: 'geom-regular-polygons',
  title: 'Regular polygons: interior and exterior angles',
  strand: 'Geometry & Measures',
  subtopic: 'Angles & polygons',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'either',

  generate({ rng, level, tier }) {
    if (tier === 'H') return higher(rng, level);
    if (level === 'stretch') {
      const [m1, m2, n] = rng.pick(TRIPLES);
      return { level, n, impossible: 0, m1, m2 };
    }
    if (level === 'foundational') return { level, n: rng.pick([5, 6, 8, 9, 10, 12]), impossible: 0, m1: 0, m2: 0 };
    const n = rng.pick([5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36]);
    let impossible = 0;
    for (let tries = 0; tries < 40 && !impossible; tries++) {
      const j = rng.int(100, 175);
      if (360 % (180 - j) !== 0) impossible = j;
    }
    ensure(impossible > 0, 'found an impossible angle');
    return { level, n, impossible, m1: 0, m2: 0 };
  },

  validate(v) {
    const p: string[] = [];
    if (v.n < 3) p.push('polygon needs 3 sides');
    if (v.level === 'stretch' && v.tier !== 'H' && !interior(v.m1).add(interior(v.m2)).add(interior(v.n)).eq(360)) p.push('angles must make 360°');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      return {
        stem: [text(`The diagram shows a regular polygon with ${v.n} sides.`), diagram({ type: 'polygon', points: regularPoints(v.n), notAccurate: false })],
        parts: [part('a', 2, text('Work out the size of each exterior angle of the polygon.')), part('b', 1, text('Work out the size of each interior angle of the polygon.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [text(`Each interior angle of a regular polygon is ${dec(interior(v.n))}°.`)],
        parts: [part('a', 3, text('Work out the number of sides of the polygon.')), part('b', 1, text(`Explain why a regular polygon cannot have an interior angle of ${v.impossible}°.`))],
      };
    }
    return {
      stem: [
        text('Three tiles meet at a point, with no gaps and no overlaps.'),
        text(`One tile is ${article(NAMES[v.m1])} ${NAMES[v.m1]}.`),
        text(`One tile is ${v.m1 === v.m2 ? 'another' : article(NAMES[v.m2])} ${NAMES[v.m2]}.`),
        text('The third tile is a regular polygon with $n$ sides.'),
      ],
      parts: [single(4, text('Work out the value of $n$'))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return [...(v.ratio ? [`${dec(Q.of(360, v.n))}°`] : []), v.extra ? `$n$ = ${v.n}` : `${v.n} sides`].map((t) => ({ text: t }));
    if (v.level === 'foundational') return [{ text: `${dec(Q.of(360, v.n))}°` }, { text: `${dec(interior(v.n))}°` }];
    if (v.level === 'core') {
      const ext = 180 - v.impossible;
      return [{ text: `${v.n} sides` }, { text: `The exterior angle would be ${ext}°, and 360 ÷ ${ext} is not a whole number.` }];
    }
    return [{ text: `$n$ = ${v.n}` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      return [
        [step('M1', `360 ${DIV} ${v.n}`, 'The exterior angles of any polygon add up to 360°.'), step('A1', `${dec(Q.of(360, v.n))}°`, 'In a regular polygon they are all equal.')],
        [step('B1', `180 ${MINUS} ${dec(Q.of(360, v.n))} = ${dec(interior(v.n))}°`, 'Interior and exterior angles lie on a straight line.')],
      ];
    }
    if (v.level === 'core') {
      const ext = Q.of(360, v.n);
      const bad = 180 - v.impossible;
      return [
        [step('M1', `Exterior angle = 180 ${MINUS} ${dec(interior(v.n))} = ${dec(ext)}°`, 'Work with the exterior angle: they add up to 360°.'), step('M1', `360 ${DIV} ${dec(ext)}`, 'How many exterior angles fit into 360°?'), step('A1', `${v.n} sides`, 'One exterior angle for each side.')],
        [step('C1', `180 ${MINUS} ${v.impossible} = ${bad}, and 360 ${DIV} ${bad} = ${dec(Q.of(360, bad).terminatesWithin(2) ? Q.of(360, bad) : Q.of(Q.of(36000, bad).floor(), 100))}${Q.of(360, bad).terminatesWithin(2) ? '' : '…'}, not a whole number`, 'The number of sides must be a whole number.')],
      ];
    }
    const i1 = interior(v.m1);
    const i2 = interior(v.m2);
    const third = Q.of(360).sub(i1).sub(i2);
    return [
      [
        step('P1', `Interior angle of the ${NAMES[v.m1]} = 180 ${MINUS} 360 ${DIV} ${v.m1} = ${dec(i1)}°`, 'Use exterior angles to find each interior angle.'),
        step('P1', `Interior angle of the ${NAMES[v.m2]} = ${dec(i2)}°; third angle = 360 ${MINUS} ${dec(i1)} ${MINUS} ${dec(i2)} = ${dec(third)}°`, 'Angles around a point add up to 360°.'),
        step('P1', `Exterior angle of the third tile = 180 ${MINUS} ${dec(third)} = ${dec(Q.of(180).sub(third))}°`, 'Turn its interior angle into an exterior angle.'),
        step('A1', `$n$ = 360 ${DIV} ${dec(Q.of(180).sub(third))} = ${v.n}`, 'Exterior angles add up to 360°.'),
      ],
    ];
  },

  mistakes(v) {
    const ext = 360 / v.n;
    const int = 180 - ext;
    const extSay = `That is the interior angle. The exterior angles of any polygon add up to 360°, so each exterior angle is 360° ÷ ${v.n}.`;
    if (v.tier === 'H') return v.ratio ? [{ value: int, say: extSay }] : [];
    if (v.level === 'foundational') {
      return [
        { value: int, say: extSay },
        { part: 1, value: ext, say: 'That is the exterior angle. The interior and exterior angles make a straight line: interior = 180° − exterior.' },
        { part: 1, value: 180 * (v.n - 2), say: `That is the total of all ${v.n} interior angles. Each one is that total ÷ ${v.n}.` },
      ];
    }
    if (v.level === 'core') return [{ value: 360 / int, say: 'Divide 360° by the EXTERIOR angle, not the interior one. Find the exterior angle first: 180° − the interior angle.' }];
    return [];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers.map((a) => a.text));
    const p: string[] = [];
    // Interior angle sum (n − 2) × 180 ÷ n, a different formula.
    const int2 = (n: number) => Q.of((n - 2) * 180, n);
    if (v.level === 'stretch') {
      let found = 0;
      for (let n = 3; n <= 100; n++) if (int2(v.m1).add(int2(v.m2)).add(int2(n)).eq(360)) found = n;
      if (answers[0].text !== `$n$ = ${found}`) p.push('n');
    } else if (v.level === 'core') {
      let found = 0;
      for (let n = 3; n <= 400; n++) if (int2(n).eq(interior(v.n))) found = n;
      if (answers[0].text !== `${found} sides`) p.push('sides');
      for (let n = 3; n <= 400; n++) if (int2(n).eq(v.impossible)) p.push('angle is possible after all');
    } else if (answers[1].text !== `${dec(int2(v.n))}°`) p.push('interior');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? `H|${v.level}|${v.ratio}|${v.alg}|${v.extra}|` : ''}${v.n}|${v.impossible}|${v.m1}|${v.m2}`,
});

function article(word: string): string {
  return /^[aeiou]/i.test(word) ? 'an' : 'a';
}

// ---------------------------------------------------------------- Higher versions
// H asks its own questions (KS3 and F keep the originals): the number of sides from the ratio
// interior : exterior; from an interior angle (ax + c)° and exterior angle (bx + d)°; and from
// two polygons whose exterior angles differ, which gives a quadratic in n.

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** interior : exterior = p : q with a whole number of sides 2(p + q) ÷ q. */
const RATIOS: [number, number][] = [];
for (let q = 1; q <= 3; q++)
  for (let p = q + 1; p <= 13; p++) {
    const n = (2 * (p + q)) / q;
    if (gcd(p, q) === 1 && Number.isInteger(n) && n >= 5 && n <= 30 && 360 % n === 0) RATIOS.push([p, q]);
  }
/** [n, extra, diff]: 360/n − 360/(n + extra) = diff. */
const PAIRS: [number, number, number][] = [];
for (let n = 4; n <= 20; n++)
  for (let extra = 1; extra <= 6; extra++) {
    const diff = (360 * extra) / (n * (n + extra));
    if (Number.isInteger(diff) && diff >= 2) PAIRS.push([n, extra, diff]);
  }

function higher(rng: Rng, level: V['level']): V {
  const base: V = { level, tier: 'H', n: 0, impossible: 0, m1: 0, m2: 0 };
  if (level === 'foundational') {
    const [p, q] = rng.pick(RATIOS);
    return { ...base, n: (2 * (p + q)) / q, ratio: [p, q] };
  }
  if (level === 'core') {
    for (let tries = 0; tries < 200; tries++) {
      const n = rng.pick([5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 30, 36]);
      const ext = 360 / n;
      const x = rng.int(5, 30);
      const b = rng.int(1, 2);
      const a = rng.int(2, 8);
      const d = ext - b * x;
      const c = 180 - ext - a * x;
      if (d === 0 || c === 0 || Math.abs(d) > 30 || Math.abs(c) > 60 || a * b === 0) continue;
      return { ...base, n, alg: [a, c, b, d, x] };
    }
    return reject('no tidy expressions');
  }
  const [n, extra, diff] = rng.pick(PAIRS);
  return { ...base, n, extra, diff };
}

const lin = (k: number, c: number) => `${k === 1 ? '' : k}x ${c > 0 ? '+' : '-'} ${Math.abs(c)}`;

function renderH(v: V): QuestionContent {
  if (v.ratio) {
    return {
      stem: [text('For a regular polygon,'), text(`interior angle : exterior angle = ${v.ratio[0]} : ${v.ratio[1]}`)],
      parts: [part('a', 2, text('Work out the size of each exterior angle of the polygon.')), part('b', 1, text('Work out the number of sides of the polygon.'))],
    };
  }
  if (v.alg) {
    const [a, c, b, d] = v.alg;
    return {
      stem: [text(`Each interior angle of a regular polygon is $(${lin(a, c)})$°`), text(`Each exterior angle of the polygon is $(${lin(b, d)})$°`)],
      parts: [single(4, text('Work out the number of sides of the polygon.'))],
    };
  }
  return {
    stem: [
      text('Polygon A is a regular polygon with $n$ sides.'),
      text(`Polygon B is a regular polygon with $(n + ${v.extra})$ sides.`),
      text(`Each exterior angle of polygon A is ${v.diff}° greater than each exterior angle of polygon B.`),
    ],
    parts: [single(5, text('Work out the value of $n$'), text('You must show all your working.'))],
  };
}

function schemeH(v: V): MarkStep[][] {
  const ext = Q.of(360, v.extra ? 1 : v.n);
  if (v.ratio) {
    const [p, q] = v.ratio;
    return [
      [step('M1', `180 ${DIV} (${p} + ${q}) ${q === 1 ? '' : `× ${q} `}= ${dec(ext)}`, 'An interior and an exterior angle make 180°: share 180° in the ratio.'), step('A1', `${dec(ext)}°`, 'The exterior angle is the smaller share.')],
      [step('B1', `360 ${DIV} ${dec(ext)} = ${v.n}`, 'The exterior angles add up to 360°.')],
    ];
  }
  if (v.alg) {
    const [a, c, b, d, x] = v.alg;
    return [
      [
        step('M1', `$(${lin(a, c)}) + (${lin(b, d)}) = 180$`, 'Interior and exterior angles lie on a straight line.'),
        step('A1', `$${a + b}x = ${180 - c - d}$, so $x = ${x}$`, 'Collect like terms and solve.'),
        step('M1', `Exterior angle = ${b === 1 ? '' : `${b} × `}${x} ${d > 0 ? '+' : MINUS} ${Math.abs(d)} = ${dec(ext)}°, and 360 ${DIV} ${dec(ext)}`, 'Substitute x, then use: exterior angles add up to 360°.'),
        step('A1', `${v.n} sides`, `Check: the interior angle is ${a} × ${x} ${c > 0 ? '+' : MINUS} ${Math.abs(c)} = ${180 - 360 / v.n}°, and ${180 - 360 / v.n} + ${dec(ext)} = 180.`),
      ],
    ];
  }
  const e = v.extra!;
  const diff = v.diff!;
  const k = (360 * e) / diff;
  return [
    [
      step('P1', `$\\frac{360}{n} - \\frac{360}{n + ${e}} = ${v.diff}$`, 'Each exterior angle of a regular polygon is 360° ÷ the number of sides.'),
      step('P1', `$360(n + ${e}) - 360n = ${diff}n(n + ${e})$`, `Multiply every term by $n(n + ${e})$ to clear the fractions.`),
      step('P1', `$${360 * e} = ${diff}n^2 + ${diff * e}n$, so $n^2 + ${e === 1 ? '' : e}n - ${k} = 0$`, `Expand, then divide by ${diff}.`),
      step('P1', `$(n - ${v.n})(n + ${v.n + e}) = 0$`, `Two numbers that multiply to −${k} and add to ${e}.`),
      step('A1', `$n = ${v.n}$`, `n = −${v.n + e} is impossible: a polygon has a positive number of sides.`),
    ],
  ];
}

function checkH(v: V, ans: string[]): string[] {
  const last = Number((ans[ans.length - 1].match(/\d+/) ?? ['0'])[0]);
  // Try every number of sides against the facts given, using the interior angle (n − 2) × 180 ÷ n.
  const ext = (n: number) => Q.of(180).sub(Q.of((n - 2) * 180, n));
  const found: number[] = [];
  for (let n = 3; n <= 400; n++) {
    if (v.ratio && Q.of((n - 2) * 180, n).mul(v.ratio[1]).eq(ext(n).mul(v.ratio[0]))) found.push(n);
    if (v.alg) {
      const [a, c, b, d] = v.alg;
      // The exterior angle bx + d fixes x; the interior angle must then match.
      const x = ext(n).sub(d).div(b);
      if (x.mul(a).add(c).eq(Q.of((n - 2) * 180, n))) found.push(n);
    }
    if (v.extra && ext(n).sub(ext(n + v.extra)).eq(v.diff!)) found.push(n);
  }
  const p: string[] = [];
  if (found.length !== 1 || found[0] !== last) p.push(`n: found ${found}`);
  if (v.ratio && ans[0] !== `${dec(ext(found[0] ?? 3))}°`) p.push('exterior');
  return p;
}
