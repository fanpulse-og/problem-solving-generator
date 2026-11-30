import { defineTemplate, type Block, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { approx, dec, ensure, roundFloatSf } from '../../engine/format';
import { Q } from '../../engine/rational';
import { surd } from '../../engine/pure';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 1F Q33 / 1H Q8 (isosceles triangle, base 24 cm,
 * perimeter 54 cm, find the area) and Set 24 2H Q10 (area given, find the
 * equal sides). Non-calculator versions are built from Pythagorean triples so
 * every length is a whole number; calculator versions give 3 s.f. answers.
 *
 * Each tier asks something different (Foundation is the original question):
 * - KS3: area from the base and height, then a sloping side; the area from a
 *   sloping side and the height; the perimeter of a rhombus from its area and
 *   one diagonal (four right-angled triangles).
 * - H: the exact height and area as surds; equal sides (x + a) cm on a base of
 *   2x cm, solved with Pythagoras; the perimeter from the area, either from
 *   the apex angle (½ab sin C and the cosine rule, calculator) or in the form
 *   a + b√c (non-calculator).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  calc: 'non-calc' | 'calc';
  half: Q; // half the base
  height: Q | null; // exact when known
  side: Q | null; // equal side, exact when known
  base: Q;
  perimeter: Q | null; // core
  area: Q | null; // stretch
  a?: number; // H core: the equal sides are (x + a) cm
  apex?: number; // H stretch (calculator): angle between the equal sides, degrees
}

const TRIPLES: [number, number, number][] = [
  [3, 4, 5],
  [5, 12, 13],
  [8, 15, 17],
  [7, 24, 25],
  [20, 21, 29],
];

export default defineTemplate<V>({
  id: 'geom-isosceles-area',
  title: 'Isosceles triangle: Pythagoras and area',
  strand: 'Geometry & Measures',
  subtopic: 'Area & perimeter problems',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'geometry-chain',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if (newTier(tier)) return tier === 'KS3' ? ks3(rng, level, calc) : higher(rng, level, calc);
    const useTriple = calc === 'non-calc' || level === 'foundational' || tier === 'KS3';
    if (useTriple) {
      const t = rng.pick(tier === 'KS3' ? TRIPLES.slice(0, 2) : TRIPLES);
      const swap = rng.chance(0.5);
      const [legA, legB, hyp] = swap ? [t[1], t[0], t[2]] : t;
      const k = rng.int(1, Math.max(1, Math.floor(30 / hyp)));
      const half = Q.of(legA * k);
      const height = Q.of(legB * k);
      const side = Q.of(hyp * k);
      ensure(height.toNumber() >= 3, 'not too flat');
      const base = half.mul(2);
      return { level, calc: 'non-calc', half, height, side, base, perimeter: side.mul(2).add(base), area: half.mul(height) };
    }
    // Calculator: whole-number givens, irrational results.
    const base = Q.of(rng.int(6, 30));
    const half = base.div(2);
    if (level === 'core') {
      const side = half.add(Q.of(rng.int(2, Math.max(4, Math.round(half.toNumber() * 3))), 2));
      const v: V = { level, calc, half, height: null, side, base, perimeter: side.mul(2).add(base), area: null };
      ensure(!isSquare(side.mul(side).sub(half.mul(half))), 'exact height: use the non-calculator version');
      ensure(!/\.0 /.test(this_answer(v)), 'avoid answers like 75.0');
      return v;
    }
    const b = base.toNumber();
    // Height between b/3 and b keeps the triangle a sensible shape.
    const area = Q.of(rng.int(Math.ceil((b * b) / 6), Math.floor((b * b) / 2)));
    const height = area.mul(2).div(base);
    const v: V = { level, calc, half, height, side: null, base, perimeter: null, area };
    ensure(!isSquare(half.mul(half).add(height.mul(height))), 'exact side: use the non-calculator version');
    ensure(!/\.0 /.test(this_answer(v)), 'avoid answers like 42.0');
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (!v.base.isPositive() && v.apex === undefined) p.push('base');
    if (v.side && !v.side.gt(v.half)) p.push('impossible triangle');
    if (v.side && v.height && !v.side.mul(v.side).eq(v.half.mul(v.half).add(v.height.mul(v.height)))) p.push('not right-angled');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return renderNew(v);
    // Drawing only: real proportions, floating point is fine here.
    const h = v.height ? v.height.toNumber() : Math.sqrt(v.side!.toNumber() ** 2 - v.half.toNumber() ** 2);
    const b = v.base.toNumber();
    const pts: [number, number][] = [[0, 0], [b, 0], [b / 2, h]];
    const edgeLabels = [{ edge: 0, text: `${dec(v.base)} cm` }];
    if (v.level === 'foundational') edgeLabels.push({ edge: 1, text: `${dec(v.side!)} cm` }, { edge: 2, text: `${dec(v.side!)} cm` });
    const d = diagram({ type: 'polygon', points: pts, edgeLabels, notAccurate: true });
    if (v.level === 'foundational') {
      return {
        stem: [text('The diagram shows an isosceles triangle.'), d],
        parts: [part('a', 3, text('Work out the perpendicular height of the triangle.')), part('b', 2, text('Work out the area of the triangle.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [...lines(`The diagram shows an isosceles triangle, with base length ${dec(v.base)} cm.`, `The perimeter of the triangle is ${dec(v.perimeter!)} cm.`), d],
        parts: [single(5, text('Work out the area of the triangle.'), ...(v.calc === 'calc' ? [text('Give your answer correct to 3 significant figures.')] : []))],
      };
    }
    return {
      stem: [...lines(`The diagram shows an isosceles triangle with base length ${dec(v.base)} cm.`, `The area of the triangle is ${dec(v.area!)} cm²`), d],
      parts: [single(4, text('Work out the perimeter of the triangle.'), ...(v.calc === 'calc' ? [text('Give your answer correct to 3 significant figures.')] : []))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerNew(v).map((t) => ({ text: t }));
    if (v.level === 'foundational') return [{ text: `${dec(v.height!)} cm` }, { text: `${dec(v.area!)} cm²` }];
    if (v.level === 'core') {
      if (v.calc === 'non-calc') return [{ text: `${dec(v.area!)} cm²` }];
      const height = Math.sqrt(v.side!.toNumber() ** 2 - v.half.toNumber() ** 2);
      return [{ text: `${roundFloatSf(v.half.toNumber() * height, 3)} cm²` }];
    }
    if (v.calc === 'non-calc') return [{ text: `${dec(v.perimeter!)} cm` }];
    const side = Math.hypot(v.half.toNumber(), v.height!.toNumber());
    return [{ text: `${roundFloatSf(2 * side + v.base.toNumber(), 3)} cm` }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return schemeNew(v);
    const half = dec(v.half);
    if (v.level === 'foundational') {
      const s = dec(v.side!);
      return [
        [
          step('M1', `Half the base = ${dec(v.base)} ${DIV} 2 = ${half}`, 'The height cuts the isosceles triangle into two right-angled triangles.'),
          step('M1', `$h^2 = ${s}^2 - ${half}^2 = ${dec(v.side!.mul(v.side!))} - ${dec(v.half.mul(v.half))} = ${dec(v.height!.mul(v.height!))}$`, 'Pythagoras: the sloping side is the hypotenuse, so subtract.'),
          step('A1', `$h = \\sqrt{${dec(v.height!.mul(v.height!))}}$ = ${dec(v.height!)} cm`, ''),
        ].map((x) => (x.note ? x : { ...x, note: 'Square root to finish.' })),
        [step('M1', `½ ${TIMES} ${dec(v.base)} ${TIMES} ${dec(v.height!)}`, 'Area of a triangle = ½ × base × height.'), step('A1', `= ${dec(v.area!)} cm²`, 'Give the units: cm².')],
      ];
    }
    if (v.level === 'core') {
      const P = dec(v.perimeter!);
      const s = dec(v.side!);
      const sideStep = step('P1', `(${P} ${MINUS} ${dec(v.base)}) ${DIV} 2 = ${s} cm`, 'Take the base off the perimeter and split what is left between the two equal sides.');
      const halfStep = step('P1', `Half the base = ${half} cm`, 'The height meets the base at its midpoint.');
      const h2 = v.side!.mul(v.side!).sub(v.half.mul(v.half));
      const pyth = step('P1', `$h^2 = ${s}^2 - ${half}^2 = ${dec(h2)}$`, 'Pythagoras in one of the right-angled halves.');
      if (v.calc === 'non-calc') {
        return [[sideStep, halfStep, pyth, step('P1', `$h = \\sqrt{${dec(h2)}} = ${dec(v.height!)}$, area = ½ ${TIMES} ${dec(v.base)} ${TIMES} ${dec(v.height!)}`, 'Find the height, then use ½ × base × height.'), step('A1', `${dec(v.area!)} cm²`, 'Give the units: cm².')]];
      }
      const h = Math.sqrt(h2.toNumber());
      return [[sideStep, halfStep, pyth, step('P1', `$h = \\sqrt{${dec(h2)}}$ = ${trunc4(h)}, area = ½ ${TIMES} ${dec(v.base)} ${TIMES} ${trunc4(h)}`, 'Keep the unrounded height on your calculator.'), step('A1', this_answer(v), 'Round to 3 significant figures at the very end.')]];
    }
    const hgt = v.height!;
    const heightStep = step('P1', `½ ${TIMES} ${dec(v.base)} ${TIMES} $h$ = ${dec(v.area!)}, so $h$ = ${dec(v.area!)} ${TIMES} 2 ${DIV} ${dec(v.base)} = ${hgt.terminatesWithin(4) ? dec(hgt) : approx(hgt)}`, 'Work backwards from the area formula to find the height.');
    const s2 = v.half.mul(v.half).add(hgt.mul(hgt));
    if (v.calc === 'non-calc') {
      return [[heightStep, step('P1', `Half the base = ${half}`, 'The height meets the base at its midpoint.'), step('P1', `$s^2 = ${half}^2 + ${dec(hgt)}^2 = ${dec(s2)}$, $s = ${dec(v.side!)}$`, 'Pythagoras: add the squares to find the sloping side.'), step('A1', `${dec(v.side!)} + ${dec(v.side!)} + ${dec(v.base)} = ${dec(v.perimeter!)} cm`, 'The perimeter uses BOTH equal sides.')]];
    }
    const s = Math.sqrt(s2.toNumber());
    return [[heightStep, step('P1', `Half the base = ${half}`, 'The height meets the base at its midpoint.'), step('P1', `$s = \\sqrt{${half}^2 + h^2}$ = ${trunc4(s)}`, 'Pythagoras: add the squares. Keep the full value on the calculator.'), step('A1', `2 ${TIMES} ${trunc4(s)} + ${dec(v.base)} = ${this_answer(v)}`, 'The perimeter uses both equal sides. Round at the end.')]];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkNew(v, answers.map((a) => a.text));
    const p: string[] = [];
    // Heron's formula is independent of the height-based route.
    const a = v.level === 'stretch' && v.calc === 'calc' ? Math.hypot(v.half.toNumber(), v.height!.toNumber()) : v.side!.toNumber();
    const b = v.base.toNumber();
    const s = (2 * a + b) / 2;
    const heron = Math.sqrt(s * (s - a) * (s - a) * (s - b));
    if (v.level === 'stretch') {
      if (Math.abs(heron - v.area!.toNumber()) > 1e-6) p.push('heron area');
      const per = 2 * a + b;
      const shown = parseFloat(answers[0].text.replace(/[^\d.]/g, ''));
      if (Math.abs(shown - per) > (v.calc === 'calc' ? 0.05 * 10 ** (Math.floor(Math.log10(per)) - 1) * 10 : 1e-9)) p.push(`perimeter ${shown} vs ${per}`);
    } else {
      const shown = parseFloat(answers[answers.length - 1].text.replace(/[^\d.]/g, ''));
      const tol = v.calc === 'calc' && v.level === 'core' ? 0.5 * 10 ** (Math.floor(Math.log10(heron)) - 2) : 1e-9;
      if (Math.abs(shown - heron) > tol + 1e-9) p.push(`area ${shown} vs ${heron}`);
    }
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.level}|${v.a ?? ''}|${v.apex ?? ''}|${v.height}|` : ''}${v.base}|${v.side}|${v.perimeter}|${v.area}|${v.calc}`,
});

function this_answer(v: V): string {
  if (v.level === 'core') {
    const h = Math.sqrt(v.side!.toNumber() ** 2 - v.half.toNumber() ** 2);
    return `${roundFloatSf(v.half.toNumber() * h, 3)} cm²`;
  }
  const s = Math.hypot(v.half.toNumber(), v.height!.toNumber());
  return `${roundFloatSf(2 * s + v.base.toNumber(), 3)} cm`;
}

/** Calculator display cut to 4 dp, for working lines only. */
function trunc4(x: number): string {
  return `${(Math.floor(x * 1e4) / 1e4).toFixed(4)}…`;
}

/** True when a rational is the square of a rational (so its root is exact). */
function isSquare(q: Q): boolean {
  const r = (n: bigint) => {
    if (n < 0n) return -1n;
    let x = BigInt(Math.floor(Math.sqrt(Number(n))));
    while (x * x > n) x--;
    while ((x + 1n) * (x + 1n) <= n) x++;
    return x;
  };
  const a = r(q.n);
  const b = r(q.d);
  return a * a === q.n && b * b === q.d;
}

// ---------------------------------------------------------------- KS3 and Higher versions

/** KS3 and H have their own questions; Foundation keeps the original ones. */
const newTier = (t: Tier): boolean => t === 'KS3' || t === 'H';
const sq = (q: Q) => q.mul(q);
/** H core: (a, h) with (x + a)² = x² + h² for a whole number x. */
const ALG_PAIRS: [number, number][] = [];
for (let a = 1; a <= 6; a++)
  for (let h = 4; h <= 20; h++) {
    const x = (h * h - a * a) / (2 * a);
    if (Number.isInteger(x) && x >= 3 && x <= 40 && h >= x / 3 && h <= 3 * x) ALG_PAIRS.push([a, h]);
  }
/** H foundational: (side, half base) with the height a surd that simplifies. */
const SURD_PAIRS: [number, number][] = [];
for (let s = 5; s <= 15; s++)
  for (let hb = 2; hb <= s - 2; hb++) {
    const [a, b] = surd(s * s - hb * hb);
    if (a > 1 && b > 1) SURD_PAIRS.push([s, hb]);
  }
/** H stretch (non-calculator): (half base, height) with the equal side a surd that simplifies. */
const PERIM_PAIRS: [number, number][] = [];
for (let hb = 2; hb <= 10; hb++)
  for (let h = 3; h <= Math.min(14, 3 * hb); h++) {
    const [m, q] = surd(hb * hb + h * h);
    if (m > 1 && q > 1) PERIM_PAIRS.push([hb, h]);
  }
const surdText = (n: number) => {
  const [a, b] = surd(n);
  return b === 1 ? String(a) : `${a === 1 ? '' : a}\\sqrt{${b}}`;
};
const rad = (d: number) => (d * Math.PI) / 180;
/** H stretch (calculator): the equal side and the base from the area and apex angle. */
const apexSides = (v: V) => {
  const s = Math.sqrt((2 * v.area!.toNumber()) / Math.sin(rad(v.apex!)));
  return { s, b: 2 * s * Math.sin(rad(v.apex! / 2)) };
};

function ks3(rng: Rng, level: V['level'], calc: V['calc']): V {
  const t = rng.pick(TRIPLES.slice(0, 2));
  const swap = rng.chance(0.5);
  const [legA, legB, hyp] = swap ? [t[1], t[0], t[2]] : t;
  const k = rng.int(1, Math.max(1, Math.floor(30 / hyp)));
  const half = Q.of(legA * k);
  const height = Q.of(legB * k);
  const side = Q.of(hyp * k);
  ensure(height.toNumber() >= 3 && half.toNumber() >= 3, 'not too flat or thin');
  const base = half.mul(2);
  if (level === 'stretch') {
    // Rhombus: half-diagonals half and height, side = hypotenuse. Area = ½ × AC × BD.
    return { level, tier: 'KS3', calc, half, height, side, base, perimeter: side.mul(4), area: half.mul(height).mul(2) };
  }
  return { level, tier: 'KS3', calc, half, height, side, base, perimeter: side.mul(2).add(base), area: half.mul(height) };
}

function higher(rng: Rng, level: V['level'], calc: V['calc']): V {
  if (level === 'foundational') {
    const [s, hb] = rng.pick(SURD_PAIRS);
    return { level, tier: 'H', calc, half: Q.of(hb), height: null, side: Q.of(s), base: Q.of(2 * hb), perimeter: Q.of(2 * s + 2 * hb), area: null };
  }
  if (level === 'core') {
    // Equal sides (x + a), base 2x, height h: (x + a)² = x² + h², so x = (h² − a²) ÷ 2a.
    const [a, h] = rng.pick(ALG_PAIRS);
    const x = Q.of(h * h - a * a, 2 * a);
    return { level, tier: 'H', calc, half: x, height: Q.of(h), side: x.add(a), base: x.mul(2), perimeter: x.mul(4).add(2 * a), area: x.mul(h), a };
  }
  if (calc === 'calc') {
    const apex = rng.int(30, 120);
    ensure(apex !== 60 && apex !== 90, 'not equilateral or right-angled');
    const v: V = { level, tier: 'H', calc, half: Q.of(0), height: null, side: null, base: Q.of(0), perimeter: null, area: Q.of(rng.int(20, 150)), apex };
    const { s, b } = apexSides(v);
    const p = roundFloatSf(2 * s + b, 3);
    ensure(!/\.0$/.test(p), 'no trailing zero');
    roundFloatSf(s, 3);
    return v;
  }
  // Non-calculator: area and base given, perimeter as a + b√c.
  const [hb, h] = rng.pick(PERIM_PAIRS);
  return { level, tier: 'H', calc, half: Q.of(hb), height: Q.of(h), side: null, base: Q.of(2 * hb), perimeter: null, area: Q.of(hb * h) };
}

function triangleDiagram(h: number, b: number, labels: { base?: string; side?: string; apex?: string }, dashedHeight = false): Block {
  const edgeLabels = labels.base ? [{ edge: 0, text: labels.base }] : [];
  if (labels.side) edgeLabels.push({ edge: 1, text: labels.side }, { edge: 2, text: labels.side });
  return diagram({
    type: 'polygon',
    points: [[0, 0], [b, 0], [b / 2, h]],
    edgeLabels,
    angleLabels: labels.apex ? ['', '', labels.apex] : undefined,
    dashed: dashedHeight ? [[[b / 2, 0], [b / 2, h]]] : undefined,
    notAccurate: true,
  });
}

function renderNew(v: V): QuestionContent {
  if (v.tier === 'KS3') {
    const h = v.height!.toNumber();
    const b = v.base.toNumber();
    if (v.level === 'foundational') {
      return {
        stem: [...lines('The diagram shows an isosceles triangle.', `The base of the triangle is ${dec(v.base)} cm.`, `The perpendicular height of the triangle is ${dec(v.height!)} cm.`), triangleDiagram(h, b, { base: `${dec(v.base)} cm`, side: 'x cm' }, true)],
        parts: [part('a', 2, text('Work out the area of the triangle.')), part('b', 3, text('Use Pythagoras’ theorem to work out the value of $x$'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [...lines('The diagram shows an isosceles triangle.', `The two equal sides are each ${dec(v.side!)} cm long.`, `The perpendicular height of the triangle is ${dec(v.height!)} cm.`), triangleDiagram(h, b, { side: `${dec(v.side!)} cm` }, true)],
        parts: [single(4, text('Work out the area of the triangle.'))],
      };
    }
    const p = v.base.toNumber() / 2;
    const q = v.height!.toNumber();
    return {
      stem: [
        ...lines('ABCD is a rhombus.', 'The diagonals AC and BD cross at right angles.', `AC = ${dec(v.base)} cm`, `The area of the rhombus is ${dec(v.area!)} cm²`),
        diagram({ type: 'polygon', points: [[-p, 0], [0, q], [p, 0], [0, -q]], vertexLabels: ['A', 'B', 'C', 'D'], dashed: [[[-p, 0], [p, 0]], [[0, q], [0, -q]]], notAccurate: true }),
      ],
      parts: [single(4, text('Work out the perimeter of the rhombus.'))],
    };
  }
  if (v.level === 'foundational') {
    const b = v.base.toNumber();
    const h = Math.sqrt(v.side!.toNumber() ** 2 - v.half.toNumber() ** 2);
    return {
      stem: [text('The diagram shows an isosceles triangle.'), triangleDiagram(h, b, { base: `${dec(v.base)} cm`, side: `${dec(v.side!)} cm` })],
      parts: [
        part('a', 3, text('Work out the exact perpendicular height of the triangle.'), text('Give your answer as a surd in its simplest form.')),
        part('b', 2, text('Work out the exact area of the triangle.'), text('Give your answer in the form $k\\sqrt{n}$, where $k$ and $n$ are integers.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [
        ...lines('The diagram shows an isosceles triangle.', `The base of the triangle is $2x$ cm and each of the equal sides is $(x + ${v.a})$ cm.`, `The perpendicular height of the triangle is ${dec(v.height!)} cm.`),
        triangleDiagram(v.height!.toNumber(), v.base.toNumber(), { base: '2x cm', side: `(x + ${v.a}) cm` }, true),
      ],
      parts: [single(5, text('Work out the area of the triangle.'), text('You must show all your working.'))],
    };
  }
  if (v.calc === 'calc') {
    const { s, b } = apexSides(v);
    return {
      stem: [
        ...lines('The diagram shows an isosceles triangle ABC with AB = AC.', `Angle BAC = ${v.apex}°`, `The area of the triangle is ${dec(v.area!)} cm²`),
        diagram({ type: 'polygon', points: [[0, 0], [b, 0], [b / 2, s * Math.cos(rad(v.apex! / 2))]], vertexLabels: ['B', 'C', 'A'], angleLabels: ['', '', `${v.apex}°`], notAccurate: true }),
      ],
      parts: [single(5, text('Work out the perimeter of the triangle.'), text('Give your answer correct to 3 significant figures.'))],
    };
  }
  return {
    stem: [...lines(`The diagram shows an isosceles triangle with base length ${dec(v.base)} cm.`, `The area of the triangle is ${dec(v.area!)} cm²`), triangleDiagram(v.height!.toNumber(), v.base.toNumber(), { base: `${dec(v.base)} cm` })],
    parts: [single(5, text('Work out the perimeter of the triangle.'), text('Give your answer in the form $a + b\\sqrt{c}$, where $a$, $b$ and $c$ are integers.'))],
  };
}

function answerNew(v: V): string[] {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [`${dec(v.area!)} cm²`, `$x$ = ${dec(v.side!)}`];
    if (v.level === 'core') return [`${dec(v.area!)} cm²`];
    return [`${dec(v.perimeter!)} cm`];
  }
  if (v.level === 'foundational') {
    const h2 = sq(v.side!).sub(sq(v.half)).toInt();
    const [a, b] = surd(h2);
    return [`$${surdText(h2)}$ cm`, `$${v.half.toInt() * a}\\sqrt{${b}}$ cm²`];
  }
  if (v.level === 'core') return [`${dec(v.area!)} cm²`];
  if (v.calc === 'calc') {
    const { s, b } = apexSides(v);
    return [`${roundFloatSf(2 * s + b, 3)} cm`];
  }
  const [m, q] = surd(sq(v.half).add(sq(v.height!)).toInt());
  return [`$${dec(v.base)} + ${2 * m}\\sqrt{${q}}$ cm`];
}

function schemeNew(v: V): MarkStep[][] {
  const half = dec(v.half);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const s2 = sq(v.half).add(sq(v.height!));
      return [
        [step('M1', `½ ${TIMES} ${dec(v.base)} ${TIMES} ${dec(v.height!)}`, 'Area of a triangle = ½ × base × perpendicular height.'), step('A1', `${dec(v.area!)} cm²`, 'Give the units: cm².')],
        [
          step('M1', `Half the base = ${dec(v.base)} ${DIV} 2 = ${half} cm`, 'The height splits the triangle into two right-angled triangles, each with half the base.'),
          step('M1', `$x^2 = ${half}^2 + ${dec(v.height!)}^2 = ${dec(sq(v.half))} + ${dec(sq(v.height!))} = ${dec(s2)}$`, 'The sloping side is the hypotenuse, so add the squares.'),
          step('A1', `$x = \\sqrt{${dec(s2)}} = ${dec(v.side!)}$`, 'Check: the hypotenuse is the longest side.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const hb2 = sq(v.side!).sub(sq(v.height!));
      return [
        [
          step('M1', `$${dec(v.side!)}^2 - ${dec(v.height!)}^2 = ${dec(sq(v.side!))} - ${dec(sq(v.height!))} = ${dec(hb2)}$`, 'In each right-angled half, the sloping side is the hypotenuse: subtract to find a shorter side.'),
          step('A1', `Half the base = $\\sqrt{${dec(hb2)}}$ = ${half} cm, so the base is ${dec(v.base)} cm`, 'Double it: the height cuts the base in half.'),
          step('M1', `½ ${TIMES} ${dec(v.base)} ${TIMES} ${dec(v.height!)}`, 'Area of a triangle = ½ × base × height.'),
          step('A1', `${dec(v.area!)} cm²`, 'Give the units: cm².'),
        ],
      ];
    }
    const BD = v.height!.mul(2);
    return [
      [
        step('P1', `½ ${TIMES} ${dec(v.base)} ${TIMES} BD = ${dec(v.area!)}, so BD = ${dec(v.area!)} ${TIMES} 2 ${DIV} ${dec(v.base)} = ${dec(BD)} cm`, 'The rhombus is two triangles on AC, each with height half of BD, so its area is ½ × AC × BD.'),
        step('P1', `The diagonals cut each other in half: ${dec(v.base)} ${DIV} 2 = ${half} cm and ${dec(BD)} ${DIV} 2 = ${dec(v.height!)} cm`, 'Each of the four right-angled triangles has these two shorter sides.'),
        step('P1', `Side$^2 = ${half}^2 + ${dec(v.height!)}^2 = ${dec(sq(v.side!))}$, side = ${dec(v.side!)} cm`, 'Pythagoras: the side of the rhombus is the hypotenuse.'),
        step('A1', `4 ${TIMES} ${dec(v.side!)} = ${dec(v.perimeter!)} cm`, 'All four sides of a rhombus are equal.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const h2 = sq(v.side!).sub(sq(v.half)).toInt();
    const [a, b] = surd(h2);
    return [
      [
        step('M1', `Half the base = ${dec(v.base)} ${DIV} 2 = ${half} cm`, 'The height cuts the isosceles triangle into two right-angled triangles.'),
        step('M1', `$h^2 = ${dec(v.side!)}^2 - ${half}^2 = ${h2}$`, 'Pythagoras: the sloping side is the hypotenuse, so subtract.'),
        step('A1', `$h = \\sqrt{${h2}} = \\sqrt{${a * a}} \\times \\sqrt{${b}} = ${a}\\sqrt{${b}}$ cm`, `Take out the largest square factor, ${a * a}.`),
      ],
      [
        step('M1', `½ ${TIMES} ${dec(v.base)} ${TIMES} $${a}\\sqrt{${b}}$`, 'Area = ½ × base × height, keeping the surd exact.'),
        step('A1', `$${v.half.toInt() * a}\\sqrt{${b}}$ cm²`, 'Multiply the whole numbers and keep the surd as it is.'),
      ],
    ];
  }
  if (v.level === 'core') {
    const a = v.a!;
    const h = v.height!.toInt();
    const x = v.half.toInt();
    return [
      [
        step('P1', `$(x + ${a})^2 = x^2 + ${h}^2$`, `Pythagoras in one right-angled half: its sides are x, the height and the sloping side (x + ${a}).`),
        step('P1', `$x^2 + ${2 * a}x + ${a * a} = x^2 + ${h * h}$`, 'Expand the bracket. The $x^2$ terms cancel, so the equation is linear.'),
        step('P1', `$${2 * a}x = ${h * h} - ${a * a} = ${h * h - a * a}$`, 'Collect the numbers on one side.'),
        step('P1', `$x = ${h * h - a * a} \\div ${2 * a} = ${x}$, so the base is ${2 * x} cm`, 'Remember the base is 2x, not x.'),
        step('A1', `½ ${TIMES} ${2 * x} ${TIMES} ${h} = ${dec(v.area!)} cm²`, `Check: the sides are ${x + a} cm and ${x}² + ${h}² = ${(x + a) ** 2} = ${x + a}².`),
      ],
    ];
  }
  if (v.calc === 'calc') {
    const { s, b } = apexSides(v);
    return [
      [
        step('M1', `½ ${TIMES} $s^2$ ${TIMES} sin ${v.apex}° = ${dec(v.area!)}`, 'Area = ½ab sin C, with both sides equal to s.'),
        step('A1', `$s^2 = \\frac{2 \\times ${dec(v.area!)}}{\\sin ${v.apex}°}$, so $s$ = ${trunc4(s)}`, 'Keep the full value of s on your calculator.'),
        step('M1', `$BC^2 = s^2 + s^2 - 2s^2\\cos ${v.apex}°$`, 'The cosine rule gives the third side.'),
        step('A1', `BC = ${trunc4(b)}`, 'Square root, still unrounded.'),
        step('A1', `2 ${TIMES} ${trunc4(s)} + ${trunc4(b)} = ${roundFloatSf(2 * s + b, 3)} cm`, 'Add all three sides, then round to 3 significant figures.'),
      ],
    ];
  }
  const s2 = sq(v.half).add(sq(v.height!)).toInt();
  const [m, q] = surd(s2);
  return [
    [
      step('P1', `½ ${TIMES} ${dec(v.base)} ${TIMES} $h$ = ${dec(v.area!)}, so $h$ = ${dec(v.area!)} ${TIMES} 2 ${DIV} ${dec(v.base)} = ${dec(v.height!)} cm`, 'Work backwards from the area to the height.'),
      step('P1', `Half the base = ${half} cm`, 'The height meets the base at its midpoint.'),
      step('P1', `$s^2 = ${half}^2 + ${dec(v.height!)}^2 = ${s2}$`, 'Pythagoras: the equal side is the hypotenuse.'),
      step('P1', `$s = \\sqrt{${s2}} = \\sqrt{${m * m}} \\times \\sqrt{${q}} = ${m}\\sqrt{${q}}$`, `Simplify the surd: ${m * m} is the largest square factor.`),
      step('A1', `$${dec(v.base)} + 2 \\times ${m}\\sqrt{${q}} = ${dec(v.base)} + ${2 * m}\\sqrt{${q}}$ cm`, 'Two equal sides plus the base.'),
    ],
  ];
}

function checkNew(v: V, ans: string[]): string[] {
  const p: string[] = [];
  const numbers = (t: string) => (t.match(/\d+(\.\d+)?/g) ?? []).map(Number);
  /** Value of "k\sqrt{n}" or "a + k\sqrt{n}" as a float. */
  const surdValue = (t: string) => {
    const m = t.match(/(?:(\d+) \+ )?(\d*)\\sqrt\{(\d+)\}/);
    if (!m) return Number.NaN;
    return Number(m[1] ?? 0) + Number(m[2] || 1) * Math.sqrt(Number(m[3]));
  };
  const heron = (a: number, b: number, c: number) => {
    const s = (a + b + c) / 2;
    return Math.sqrt(s * (s - a) * (s - b) * (s - c));
  };
  const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol;
  if (v.tier === 'KS3') {
    // The equal side by searching for the whole number that fits Pythagoras.
    let side = 0;
    for (let s = 1; s <= 200; s++) if (s * s === v.half.toNumber() ** 2 + v.height!.toNumber() ** 2) side = s;
    if (v.level === 'stretch') {
      // Four congruent right-angled triangles, area by Heron's formula on one of them.
      if (!near(4 * heron(v.half.toNumber(), v.height!.toNumber(), side), v.area!.toNumber())) p.push('rhombus area');
      if (numbers(ans[0])[0] !== 4 * side) p.push('perimeter');
      return p;
    }
    const tri = heron(side, side, v.base.toNumber());
    if (!near(numbers(ans[0])[0], tri)) p.push(`area ${ans[0]} vs ${tri}`);
    if (v.level === 'foundational' && numbers(ans[1])[0] !== side) p.push('side');
    return p;
  }
  if (v.level === 'foundational') {
    const s = v.side!.toNumber();
    const b = v.base.toNumber();
    const area = heron(s, s, b);
    if (!near(surdValue(ans[0]), (2 * area) / b)) p.push('height');
    if (!near(surdValue(ans[1]), area)) p.push('area');
    return p;
  }
  if (v.level === 'core') {
    // Try every whole x until (x + a)² = x² + h².
    let x = 0;
    for (let t = 1; t <= 500; t++) if ((t + v.a!) ** 2 === t * t + v.height!.toNumber() ** 2) x = t;
    const area = heron(x + v.a!, x + v.a!, 2 * x);
    if (!near(numbers(ans[0])[0], area)) p.push('area');
    return p;
  }
  if (v.calc === 'calc') {
    // Base from the cosine rule, then Heron's formula must give the area back.
    const s = Math.sqrt((2 * v.area!.toNumber()) / Math.sin(rad(v.apex!)));
    const b = Math.sqrt(2 * s * s - 2 * s * s * Math.cos(rad(v.apex!)));
    if (!near(heron(s, s, b), v.area!.toNumber(), 1e-6)) p.push('heron');
    const per = 2 * s + b;
    const shown = numbers(ans[0])[0];
    if (Math.abs(shown - per) > 0.5 * 10 ** (Math.floor(Math.log10(per)) - 2) + 1e-9) p.push(`perimeter ${shown} vs ${per}`);
    return p;
  }
  const b = v.base.toNumber();
  const side = Math.hypot(b / 2, (2 * v.area!.toNumber()) / b);
  if (!near(heron(side, side, b), v.area!.toNumber())) p.push('heron');
  if (!near(surdValue(ans[0]), 2 * side + b)) p.push('perimeter');
  return p;
}
