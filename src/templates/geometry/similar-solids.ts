import { defineTemplate, type GenCtx, type QuestionContent } from '../../engine/types';
import { part, single, step, text, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, fracTex, int, money, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Similar solids: length, area and volume scale factors (k, k², k³) in
 * context. Written for this site. "Similar shapes" (geom-similarity) goes
 * from areas to a volume; this type goes back from a volume to a length, and
 * chains the factors through paint, mass, cost and capacity.
 *
 * - Practice: two similar containers: their capacities give the height of the
 *   larger one (volume → length), then a surface area of the smaller one
 *   (→ area, scaling down).
 * - Apply: two similar solid ornaments made of the same material: their masses
 *   give the amount of paint the larger one needs (volume → length → area),
 *   then the cost of that paint.
 * - Extend: either two similar jugs whose capacities differ by a given amount
 *   (find each capacity), or a cone-shaped glass filled to part of its depth
 *   (how much more water fills it).
 *
 * All numbers are exact: the length scale factor is a simple fraction p/q,
 * so the cube and square factors are exact too. check() works with the
 * scale factor found from the given numbers by search, not from p and q.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  thing: number;
  /** Length scale factor, large : small = p : q. */
  p: number;
  q: number;
  /** Small solid: a length, an area and a volume (or mass, or capacity), all whole multiples that scale to whole numbers. */
  hSmall: number;
  aBig: number;
  vSmall: number;
  /** Apply: paint for the small ornament (ml), price of paint per litre (pence). */
  paint: number;
  priceP: number;
  /** Extend: 'jugs' (difference of capacities) or 'cone' (filled to a depth). */
  kind: 'jugs' | 'cone';
  diff: number;
  depth: number;
  full: number;
}

const CONTAINERS = [
  { one: 'bottle', many: 'bottles', what: 'holds' },
  { one: 'vase', many: 'vases', what: 'holds' },
  { one: 'storage jar', many: 'storage jars', what: 'holds' },
  { one: 'tin', many: 'tins', what: 'holds' },
];
const ORNAMENTS = [['statue', 'statues'], ['model horse', 'model horses'], ['garden gnome', 'garden gnomes'], ['trophy', 'trophies']];
const JUGS = ['jugs', 'watering cans', 'saucepans'];

const k = (v: V) => Q.of(v.p, v.q);
/** A scale factor written as a decimal when it is short, otherwise a fraction. */
const sh = (x: Q) => (x.terminatesWithin(3) ? dec(x) : `$${fracTex(x)}$`);
const cube = (x: Q) => x.mul(x).mul(x);
/** A volume scale factor: a whole number or a fraction (easier to cube-root than 3.375). */
const fr = (x: Q) => `$${fracTex(x)}$`;

const FACTORS: [number, number][] = [
  [2, 1],
  [3, 1],
  [3, 2],
  [4, 3],
  [5, 2],
  [5, 3],
  [5, 4],
  [4, 1],
];

// ---------------------------------------------------------------- the answers

const hBig = (v: V) => k(v).mul(v.hSmall);
const aSmall = (v: V) => Q.of(v.aBig).div(k(v).mul(k(v)));
const vBig = (v: V) => cube(k(v)).mul(v.vSmall);
const paintBig = (v: V) => k(v).mul(k(v)).mul(v.paint);
/** Cost of the paint for the large ornament, in pence (paint sold by the litre, priced per litre). */
const costP = (v: V) => paintBig(v).mul(v.priceP).div(1000);
/** Extend, jugs: the small capacity from the difference: V(k³ − 1) = diff. */
const jugSmall = (v: V) => Q.of(v.diff).div(cube(k(v)).sub(1));
/** Extend, cone: the water in the glass, and how much more fills it. Here k = depth / full depth (< 1). */
const water = (v: V) => cube(Q.of(v.depth, v.hSmall)).mul(v.full);
const more = (v: V) => Q.of(v.full).sub(water(v));

function generateOnce({ rng, level }: GenCtx): V {
  const [name] = names(rng, 1);
  const v: V = { level, name, thing: 0, p: 1, q: 1, hSmall: 0, aBig: 0, vSmall: 0, paint: 0, priceP: 0, kind: 'jugs', diff: 0, depth: 0, full: 0 };
  [v.p, v.q] = rng.pick(FACTORS);
  if (level === 'foundational') {
    v.thing = rng.int(0, CONTAINERS.length - 1);
    v.hSmall = v.q * rng.int(2, 12);
    v.vSmall = v.q ** 3 * rng.int(4, 60);
    v.aBig = v.p * v.p * rng.int(5, 60);
    ensure(vBig(v).toNumber() <= 20000 && v.vSmall >= 100, 'sensible capacities');
    ensure(hBig(v).toNumber() <= 60, 'a sensible height');
    return v;
  }
  if (level === 'core') {
    v.thing = rng.int(0, ORNAMENTS.length - 1);
    // Masses in grams; paint in ml.
    v.vSmall = v.q ** 3 * rng.pick([20, 25, 40, 50, 60, 75, 80, 100, 120, 150]);
    v.paint = v.q * v.q * rng.int(2, 30);
    v.priceP = rng.pick([800, 1000, 1200, 1500, 1600, 2000, 2400, 2500]);
    ensure(vBig(v).toNumber() <= 50000, 'a sensible mass');
    ensure(paintBig(v).toNumber() >= 50 && paintBig(v).toNumber() <= 2500, 'a sensible amount of paint');
    ensure(costP(v).isInt(), 'a whole number of pence');
    return v;
  }
  v.kind = rng.chance(0.5) ? 'jugs' : 'cone';
  if (v.kind === 'jugs') {
    v.thing = rng.int(0, JUGS.length - 1);
    v.hSmall = v.q * rng.int(4, 12);
    const small = v.q ** 3 * rng.int(4, 40) * 5;
    v.diff = cube(k(v)).sub(1).mul(small).toInt();
    ensure(small >= 200 && v.diff <= 30000, 'sensible capacities');
    return v;
  }
  // Cone: the glass is p units deep in all; the water is q units deep (q < p).
  ensure(v.q > 1 || v.p > 2, 'a cone filled to a fraction of its depth');
  const unit = rng.int(2, 5);
  v.hSmall = v.p * unit; // depth of the glass
  v.depth = v.q * unit; // depth of the water
  v.full = v.p ** 3 * rng.pick([2, 3, 4, 5, 6, 8, 10]);
  ensure(v.full >= 100 && v.full <= 1000, 'a glass-sized capacity');
  return v;
}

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

// ---------------------------------------------------------------- the question

function renderQ(v: V): QuestionContent {
  if (v.level === 'foundational') {
    const c = CONTAINERS[v.thing];
    return {
      stem: [
        text(`Two ${c.many}, A and B, are mathematically similar.`),
        text(`${c.one[0].toUpperCase() + c.one.slice(1)} A ${c.what} ${int(v.vSmall)} cm³ and has a height of ${v.hSmall} cm.`),
        text(`${c.one[0].toUpperCase() + c.one.slice(1)} B ${c.what} ${int(vBig(v).toInt())} cm³`),
      ],
      parts: [
        part('a', 3, text(`Work out the height of ${c.one} B.`)),
        part('b', 2, text(`The surface area of ${c.one} B is ${int(v.aBig)} cm²`), text(`Work out the surface area of ${c.one} A.`)),
      ],
    };
  }
  if (v.level === 'core') {
    const [o, os] = ORNAMENTS[v.thing];
    return {
      stem: [
        text(`${v.name} makes a small ${o} and a large ${o} from the same material.`),
        text(`The two ${os} are mathematically similar.`),
        text(`The small ${o} has a mass of ${int(v.vSmall)} g and the large ${o} has a mass of ${int(vBig(v).toInt())} g.`),
        text(`${v.name} needs ${v.paint} ml of paint to cover the small ${o}.`),
      ],
      parts: [
        part('a', 4, text(`Work out how much paint ${v.name} needs to cover the large ${o}.`)),
        part('b', 1, text(`The paint costs ${money(v.priceP)} for 1 litre.`), text(`Work out the cost of the paint for the large ${o}.`)),
      ],
    };
  }
  if (v.kind === 'jugs') {
    const j = JUGS[v.thing];
    return {
      stem: [
        text(`Two ${j} are mathematically similar.`),
        text(`The smaller one has a height of ${v.hSmall} cm and the larger one has a height of ${hBig(v).toInt()} cm.`),
        text(`The larger one holds ${int(v.diff)} cm³ more than the smaller one.`),
      ],
      parts: [single(4, text('Work out how much the smaller one holds.'))],
    };
  }
  return {
    stem: [
      text(`A glass is in the shape of a cone with its point at the bottom. The glass is ${v.hSmall} cm deep.`),
      text(`When it is full, the glass holds ${v.full} ml of water.`),
      text(`${v.name} pours water into the empty glass until the water is ${v.depth} cm deep.`),
    ],
    parts: [single(4, text(`How much more water does ${v.name} need to fill the glass?`))],
  };
}

function answersOf(v: V): string[] {
  if (v.level === 'foundational') return [`${dec(hBig(v))} cm`, `${dec(aSmall(v))} cm²`];
  if (v.level === 'core') return [`${dec(paintBig(v))} ml`, money(costP(v).toInt(), true)];
  if (v.kind === 'jugs') return [`${dec(jugSmall(v))} cm³`];
  return [`${dec(more(v))} ml`];
}

function scheme(v: V) {
  const f = k(v);
  const f3 = cube(f);
  const f2 = f.mul(f);
  if (v.level === 'foundational') {
    const inv = f.pow(-1);
    return [
      [
        step('M1', `Volume scale factor = $\\frac{${vBig(v).toInt()}}{${v.vSmall}}$ = ${fr(f3)}`, 'Divide the volume of B by the volume of A.'),
        step('M1', `Length scale factor = $\\sqrt[3]{${fracTex(f3)}}$ = ${sh(f)}`, 'Volume scale factor = (length scale factor)³, so take the cube root.'),
        step('A1', `${v.hSmall} ${TIMES} ${sh(f)} = ${dec(hBig(v))} cm`, 'Lengths are multiplied by the length scale factor.'),
      ],
      [
        step('M1', `Area scale factor from B to A = (${sh(inv)})² = ${sh(inv.mul(inv))}`, 'Areas scale by the square of the length scale factor. Going from the larger to the smaller, divide.'),
        step('A1', `${int(v.aBig)} ${TIMES} ${sh(inv.mul(inv))} = ${dec(aSmall(v))} cm²`, 'The smaller container has the smaller area.'),
      ],
    ];
  }
  if (v.level === 'core') {
    return [
      [
        step('M1', `Volume scale factor = $\\frac{${vBig(v).toInt()}}{${v.vSmall}}$ = ${fr(f3)}`, 'The same material, so the masses are in the same ratio as the volumes.'),
        step('M1', `Length scale factor = $\\sqrt[3]{${fracTex(f3)}}$ = ${sh(f)}`, 'Take the cube root to get back to lengths.'),
        step('M1', `Area scale factor = (${sh(f)})² = ${sh(f2)}`, 'Paint covers a surface, so it scales like an area.'),
        step('A1', `${v.paint} ${TIMES} ${sh(f2)} = ${dec(paintBig(v))} ml`, 'The amount of paint needed for the large one.'),
      ],
      [step('B1', `${dec(paintBig(v))} ml = ${dec(paintBig(v).div(1000))} litres; ${dec(paintBig(v).div(1000))} ${TIMES} ${money(v.priceP)} = ${money(costP(v).toInt(), true)}`, '1 litre = 1000 ml.')],
    ];
  }
  if (v.kind === 'jugs') {
    const small = jugSmall(v);
    return [
      [
        step('M1', `Length scale factor = $\\frac{${hBig(v).toInt()}}{${v.hSmall}}$ = ${sh(f)}`, 'Compare the heights.'),
        step('M1', `Volume scale factor = (${sh(f)})³ = ${sh(f3)}`, 'Capacities are volumes: cube the length scale factor.'),
        step('M1', `Larger = ${sh(f3)} ${TIMES} smaller, so the difference is ${sh(f3.sub(1))} ${TIMES} smaller: ${sh(f3.sub(1))} ${TIMES} smaller = ${int(v.diff)}`, 'The larger one holds the smaller amount and some more: subtract 1 from the volume scale factor.'),
        step('A1', `Smaller = ${int(v.diff)} ÷ ${sh(f3.sub(1))} = ${dec(small)} cm³`, `Check: ${dec(small)} ${TIMES} ${sh(f3)} ${MINUS} ${dec(small)} = ${int(v.diff)}`),
      ],
    ];
  }
  const r = Q.of(v.depth, v.hSmall);
  return [
    [
      step('M1', `The water is a cone similar to the glass. Length scale factor = $\\frac{${v.depth}}{${v.hSmall}}$ = ${sh(r)}`, 'The water fills a smaller cone with the same shape as the glass.'),
      step('M1', `Volume scale factor = (${sh(r)})³ = ${sh(cube(r))}`, 'Volumes scale by the cube of the length scale factor.'),
      step('M1', `Water in the glass = ${sh(cube(r))} ${TIMES} ${v.full} = ${dec(water(v))} ml`, 'Not the fraction of the depth: most of a cone’s volume is near the top.'),
      step('A1', `${v.full} ${MINUS} ${dec(water(v))} = ${dec(more(v))} ml`, 'The water still needed to fill the glass.'),
    ],
  ];
}

function mistakesRaw(v: V) {
  const f = k(v);
  if (v.level === 'foundational') {
    return [
      { value: `${tidy(cube(f).mul(v.hSmall))} cm`, say: 'That multiplies a length by the VOLUME scale factor. Take the cube root of the volume scale factor to get the length scale factor first.' },
      { part: 1, value: `${tidy(Q.of(v.aBig).div(f))} cm²`, say: 'Areas scale by the SQUARE of the length scale factor, not by the length scale factor itself.' },
      { part: 1, value: `${tidy(Q.of(v.aBig).mul(f).mul(f))} cm²`, say: 'A is the smaller container, so its surface area must be smaller than B’s: divide by the area scale factor.' },
    ];
  }
  if (v.level === 'core') {
    return [
      { value: `${tidy(cube(f).mul(v.paint))} ml`, say: 'Paint covers the surface, so it scales like an AREA, not like a volume. Find the length scale factor from the masses (cube root), then square it.' },
      { value: `${tidy(f.mul(v.paint))} ml`, say: 'Paint covers a surface, so use the AREA scale factor: square the length scale factor.' },
    ];
  }
  if (v.kind === 'jugs') {
    const out = [{ value: `${tidy(Q.of(v.diff).div(cube(f)))} cm³`, say: 'Dividing by the volume scale factor gives the smaller amount only if you start from the LARGER capacity. You are given the difference: larger − smaller = (factor − 1) × smaller.' }];
    if (!f.eq(2)) out.push({ value: `${tidy(Q.of(v.diff).div(f.sub(1)))} cm³`, say: 'Capacities are volumes: use the volume scale factor (the length scale factor cubed).' });
    return out;
  }
  const r = Q.of(v.depth, v.hSmall);
  return [
    { value: `${tidy(Q.of(v.full).mul(Q.of(1).sub(r)))} ml`, say: 'The glass is not filled in proportion to the depth. The water is a smaller cone, so use the VOLUME scale factor (the depth ratio cubed).' },
    { value: `${tidy(water(v))} ml`, say: 'That is how much water is in the glass already. The question asks how much MORE is needed to fill it.' },
  ];
}

/** A wrong answer that does not come out as a tidy decimal is not one a student would type: it is left out. */
const UNTIDY = 'untidy';
const tidy = (q: Q) => (q.terminatesWithin(4) ? dec(q) : UNTIDY);
const mistakesOf = (v: V) => mistakesRaw(v).filter((m) => !String(m.value).includes(UNTIDY));

export default defineTemplate<V>({
  id: 'geom-similar-solids',
  title: 'Similar solids: lengths, areas and volumes in context',
  strand: 'Geometry & Measures',
  subtopic: 'Similarity',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { foundational: 'backwards' },
  calculator: 'either',

  generate: (ctx) => retry(() => generateOnce(ctx)),

  validate(v) {
    return v.p > v.q ? [] : ['the larger solid must be larger'];
  },

  render: renderQ,
  answer: (v) => answersOf(v).map((text) => ({ text })),
  markScheme: scheme,
  mistakes: mistakesOf,

  check(v, answers) {
    const p: string[] = [];
    const num = (s: string) => Number(s.replace(/[£,\s ]/g, '').match(/-?[\d.]+/)![0]);
    /** The length scale factor from a volume ratio, found by search over simple fractions (not from p and q). */
    const fromVolume = (big: number, small: number) => {
      for (let d = 1; d <= 12; d++) for (let n = 1; n <= 60; n++) if (n ** 3 * small === d ** 3 * big) return n / d;
      return NaN;
    };
    if (v.level === 'foundational') {
      const f = fromVolume(vBig(v).toNumber(), v.vSmall);
      if (Math.abs(num(answers[0].text) - f * v.hSmall) > 1e-9) p.push('height');
      if (Math.abs(num(answers[1].text) * f * f - v.aBig) > 1e-6) p.push('area');
      return p;
    }
    if (v.level === 'core') {
      const f = fromVolume(vBig(v).toNumber(), v.vSmall);
      const ml = num(answers[0].text);
      if (Math.abs(ml - v.paint * f * f) > 1e-6) p.push('paint');
      if (Math.abs(num(answers[1].text) * 100 - (ml / 1000) * v.priceP) > 1e-6) p.push('cost');
      return p;
    }
    if (v.kind === 'jugs') {
      const small = num(answers[0].text);
      const f = hBig(v).toNumber() / v.hSmall;
      // Substitute back: the larger holds f³ times as much, and that is diff more.
      if (Math.abs(small * f ** 3 - small - v.diff) > 1e-6) p.push('capacity');
      return p;
    }
    // Cone: volume = ⅓πr²h with the radius in proportion to the depth, so the volume goes with depth cubed.
    const frac = (v.depth / v.hSmall) ** 3;
    if (Math.abs(num(answers[0].text) - v.full * (1 - frac)) > 1e-6) p.push('more water');
    return p;
  },

  key: (v) => `${v.level}|${v.kind}|${v.p}/${v.q}|${v.hSmall}|${v.aBig}|${v.vSmall}|${v.paint}|${v.priceP}|${v.diff}|${v.depth}|${v.full}`,
});
