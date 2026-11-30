import { defineTemplate, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import { diagram, lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { approx, dec, ensure, money, reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { FLOOR_CONTEXTS } from '../../contexts/scenarios';

/**
 * Modelled on Set 23 2F Q11 (stage floor from a triangle and a rectangle,
 * "does the stage manager have enough money?") and Set 24 2F Q14 (least
 * number of tins, total cost). Core and stretch use a trapezium-shaped plan
 * (rectangle + right-angled triangle) where the triangle's base has to be
 * found from the lengths given.
 *
 * KS3 and Higher ask different questions (Foundation is the original):
 * - KS3: the width of a rectangular floor from its area, then the tins; an
 *   L-shaped floor (two rectangles, missing lengths) costed; the same floor
 *   with small and large tins to compare.
 * - H: a floor whose triangle has its sloping side given (Pythagoras first);
 *   tins sold singly or in packs of 3, for the least cost; a trapezium floor
 *   that used up exactly n tins over 2 coats, working back to a length.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  ctx: (typeof FLOOR_CONTEXTS)[number];
  W: Q; // rectangle width (top edge)
  H: Q; // height
  T: Q; // triangle base (0 for foundational)
  cover: Q; // m² per container
  priceP: number; // pence per container
  coats: number;
  budgetP: number; // stretch
  // KS3 / H versions
  C?: Q; // KS3 L-shape: width of the top part
  B?: Q; // KS3 L-shape: height of the bottom part
  cover2?: Q; // KS3 stretch: large container
  price2P?: number;
  S?: Q; // H foundational: sloping side of the triangle
  packP?: number; // H core: price of a pack of 3
  used?: number; // H stretch: containers used exactly
  x?: Q; // H stretch: bottom edge of the trapezium
}

const area = (v: V) => v.W.mul(v.H).add(v.T.mul(v.H).div(2));
const tins = (v: V) => Number(area(v).mul(v.coats).div(v.cover).ceil());

export default defineTemplate<V>({
  id: 'geom-paint-floor',
  title: 'Floor plan: area, tins and cost',
  strand: 'Geometry & Measures',
  subtopic: 'Area & perimeter problems',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if (newTier(tier)) return tier === 'KS3' ? ks3(rng, level) : higher(rng, level, calc);
    const ctx = rng.pick(FLOOR_CONTEXTS);
    const friendly = calc === 'non-calc' || tier === 'KS3';
    const len = (lo: number, hi: number) => (friendly ? Q.of(rng.int(lo, hi)) : Q.of(rng.int(lo * 10, hi * 10), 10));
    const W = len(4, 14);
    const H = len(3, 10);
    const T = level === 'foundational' ? Q.of(0) : len(2, 8);
    const cover = friendly ? Q.of(rng.int(4, 12)) : Q.of(rng.pick(['1.8', '2.5', '3.2', '4.5', '5.5', '6.4', '7', '8.5']));
    const priceP = friendly ? rng.step(800, 3000, 50) : rng.step(990, 3990, 10);
    const coats = level === 'stretch' ? 2 : 1;
    const v: V = { level, ctx, W, H, T, cover, priceP, coats, budgetP: 0 };
    const exact = area(v).mul(coats).div(cover);
    ensure(!exact.isInt(), 'make rounding up matter');
    ensure(tins(v) >= 3 && tins(v) <= 25, 'sensible number of tins');
    if (friendly) ensure(area(v).isInt() || area(v).mul(2).isInt(), 'friendly area');
    if (level === 'stretch') {
      // Budget either just enough, or short — but always more than the cost of
      // (tins − 1), so rounding down gives the wrong conclusion.
      const cost = tins(v) * priceP;
      const enough = rng.chance(0.5);
      const step = friendly ? 500 : 100;
      v.budgetP = enough ? cost + rng.step(0, priceP - 1, step) : cost - rng.step(step, priceP - 1, step);
      ensure(v.budgetP > (tins(v) - 1) * priceP, 'budget must beat the round-down cost');
      ensure(v.budgetP % 100 === 0 || !friendly, 'whole-pound budget');
    }
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (!v.W.isPositive() || !v.H.isPositive() || v.T.lt(0)) p.push('lengths must be positive');
    if (v.level !== 'foundational' && !v.T.isPositive() && !v.C && !v.x) p.push('need a triangle');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return renderNew(v);
    const W = v.W.toNumber();
    const H = v.H.toNumber();
    const T = v.T.toNumber();
    const pts: [number, number][] = v.level === 'foundational' ? [[0, 0], [W, 0], [W, H], [0, H]] : [[0, 0], [W + T, 0], [W, H], [0, H]];
    const edgeLabels =
      v.level === 'foundational'
        ? [{ edge: 0, text: `${dec(v.W)} m` }, { edge: 3, text: `${dec(v.H)} m` }]
        : [{ edge: 0, text: `${dec(v.W.add(v.T))} m` }, { edge: 2, text: `${dec(v.W)} m` }, { edge: 3, text: `${dec(v.H)} m` }];
    const plan = diagram({ type: 'polygon', points: pts, edgeLabels, rightAngles: v.level === 'foundational' ? [0, 1, 2, 3] : [0, 3], notAccurate: true });
    const { ctx } = v;
    const product = [
      `One ${ctx.container} of ${ctx.product} ${ctx.covers} an area of ${dec(v.cover)} m²`,
      `One ${ctx.container} of ${ctx.product} costs ${money(v.priceP)}`,
    ];
    if (v.level === 'foundational') {
      return {
        stem: [text(`The diagram shows the plan of the floor of ${ctx.place}.`), plan, text(`The ${ctx.who} is going to ${ctx.job}.`)],
        parts: [
          part('a', 2, text('Work out the area of the floor.')),
          part('b', 2, text(product[0]), text(`${cap(ctx.product)} can only be bought in full ${ctx.containers}.`), text(`Work out the least number of ${ctx.containers} needed.`)),
        ],
      };
    }
    if (v.level === 'stretch') {
      return {
        stem: [
          text(`The diagram shows the plan of the floor of ${ctx.place}.`),
          plan,
          ...lines(`The ${ctx.who} is going to ${ctx.job}.`, `The floor needs 2 coats of ${ctx.product}.`, ...product, `${cap(ctx.product)} can only be bought in full ${ctx.containers}.`, `The ${ctx.who} has ${money(v.budgetP)} to spend.`),
        ],
        parts: [single(5, text(`Does the ${ctx.who} have enough money to buy enough ${ctx.containers}?`), text('Show your working clearly.'))],
      };
    }
    return {
      stem: [
        text(`The diagram shows the plan of the floor of ${ctx.place}.`),
        plan,
        ...lines(`The ${ctx.who} is going to ${ctx.job} with one coat of ${ctx.product}.`, ...product, `The ${ctx.who} buys the least possible number of ${ctx.containers}.`),
      ],
      parts: [single(5, text(`Work out the total cost of the ${ctx.containers} that the ${ctx.who} buys.`))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return answerNew(v).map((t) => ({ text: t }));
    const n = tins(v);
    if (v.level === 'foundational') return [{ text: `${dec(area(v))} m²` }, { text: `${n} ${v.ctx.containers}` }];
    const cost = n * v.priceP;
    if (v.level === 'stretch') {
      return [{ text: cost <= v.budgetP ? `Yes: ${n} ${v.ctx.containers} cost ${money(cost)}, which is not more than ${money(v.budgetP)}` : `No: ${n} ${v.ctx.containers} cost ${money(cost)}, which is more than ${money(v.budgetP)}` }];
    }
    return [{ text: money(cost) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3' || v.tier === 'H') return schemeNew(v);
    const A = area(v);
    const n = tins(v);
    const exact = A.mul(v.coats).div(v.cover);
    const tinStep = (code: 'M1' | 'P1') =>
      step(code, `${dec(A.mul(v.coats))} ${DIV} ${dec(v.cover)} = ${approx(exact)}`, `Divide the area by how much one ${v.ctx.container} covers.`);
    const roundUp = `${n} ${v.ctx.containers}`;
    if (v.level === 'foundational') {
      return [
        [step('M1', `${dec(v.W)} ${TIMES} ${dec(v.H)}`, 'Area of a rectangle is length × width.'), step('A1', `= ${dec(A)} m²`, 'Give the units: m².')],
        [tinStep('M1'), step('A1', roundUp, `Round UP: ${Number(exact.floor())} ${v.ctx.containers} would not be enough.`)],
      ];
    }
    const rect = v.W.mul(v.H);
    const tri = v.T.mul(v.H).div(2);
    const shapeSteps = [
      step('P1', `Rectangle: ${dec(v.W)} ${TIMES} ${dec(v.H)} = ${dec(rect)} m²`, 'Split the floor into a rectangle and a triangle.'),
      step('P1', `Triangle base: ${dec(v.W.add(v.T))} ${MINUS} ${dec(v.W)} = ${dec(v.T)}, area: ½ ${TIMES} ${dec(v.T)} ${TIMES} ${dec(v.H)} = ${dec(tri)} m²; total ${dec(A)} m²`, 'Find the missing base of the triangle first.'),
    ];
    const cost = n * v.priceP;
    if (v.level === 'stretch') {
      return [
        [
          step('P1', `Area = ${dec(rect)} + ${dec(tri)} = ${dec(A)} m²`, 'Rectangle plus triangle (find the triangle’s base by subtracting).'),
          step('P1', `2 coats: ${dec(A)} ${TIMES} 2 = ${dec(A.mul(2))} m², ${dec(A.mul(2))} ${DIV} ${dec(v.cover)} = ${approx(exact)}`, 'Two coats means covering the area twice.'),
          step('P1', roundUp, `Round up to whole ${v.ctx.containers}.`),
          step('P1', `${n} ${TIMES} ${money(v.priceP)} = ${money(cost)}`, 'Total cost of the tins.'),
          step('C1', cost <= v.budgetP ? `${money(cost)} ≤ ${money(v.budgetP)}, so yes, there is enough money` : `${money(cost)} > ${money(v.budgetP)}, so no, there is not enough money`, 'Compare and write a conclusion that uses your figures.'),
        ],
      ];
    }
    return [[...shapeSteps, { ...tinStep('P1'), working: `${tinStep('P1').working}, so ${roundUp}`, note: 'Divide by the area one tin covers and round UP.' }, step('P1', `${n} ${TIMES} ${money(v.priceP)}`, 'Multiply by the price of one.'), step('A1', money(cost), '')].map((s) => (s.note ? s : { ...s, note: 'Include the £ sign.' }))];
  },

  check(v, answers) {
    if (v.tier === 'KS3' || v.tier === 'H') return checkNew(v, answers.map((a) => a.text));
    const p: string[] = [];
    // Area by the shoelace formula on the drawn vertices (independent of the split).
    const pts = v.level === 'foundational' ? [[Q.of(0), Q.of(0)], [v.W, Q.of(0)], [v.W, v.H], [Q.of(0), v.H]] : [[Q.of(0), Q.of(0)], [v.W.add(v.T), Q.of(0)], [v.W, v.H], [Q.of(0), v.H]];
    let s = Q.of(0);
    for (let i = 0; i < pts.length; i++) {
      const [x1, y1] = pts[i];
      const [x2, y2] = pts[(i + 1) % pts.length];
      s = s.add(x1.mul(y2).sub(x2.mul(y1)));
    }
    const A = s.div(2);
    if (!A.eq(area(v))) p.push('area mismatch');
    // Smallest whole n with n × cover ≥ coats × area, by counting up.
    let n = 0;
    while (Q.of(n).mul(v.cover).lt(A.mul(v.coats))) n++;
    if (n !== tins(v)) p.push('tins mismatch');
    const last = answers[answers.length - 1].text;
    if (v.level === 'core' && last !== money(n * v.priceP)) p.push('cost');
    if (v.level === 'stretch' && !last.startsWith(n * v.priceP <= v.budgetP ? 'Yes' : 'No')) p.push('decision');
    if (v.level === 'foundational' && last !== `${n} ${v.ctx.containers}`) p.push('tins answer');
    return p;
  },

  key: (v) => `${v.tier === 'KS3' || v.tier === 'H' ? `${v.tier}|${v.level}|${v.C}|${v.B}|${v.cover2}|${v.price2P}|${v.S}|${v.packP}|${v.used}|${v.x}|` : ''}${v.W}|${v.H}|${v.T}|${v.cover}|${v.priceP}|${v.budgetP}`,
});

function cap(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

// ---------------------------------------------------------------- KS3 and Higher versions

/** KS3 and H have their own questions; Foundation keeps the original ones. */
const newTier = (t: Tier): boolean => t === 'KS3' || t === 'H';
const ceilQ = (q: Q) => Number(q.ceil());
/** Area of the floor in each new version. */
function areaNew(v: V): Q {
  if (v.C) return v.W.mul(v.B!).add(v.C.mul(v.H.sub(v.B!))); // L-shape
  if (v.x) return v.W.add(v.x).mul(v.H).div(2); // H stretch trapezium
  return v.W.mul(v.H).add(v.T.mul(v.H).div(2));
}
/** Least cost for n tins: singles at a, or packs of 3 at b. */
function packOptions(n: number, a: number, b: number): { packs: number; singles: number; cost: number }[] {
  const packs = Math.floor(n / 3);
  const out = [{ packs, singles: n - 3 * packs, cost: packs * b + (n - 3 * packs) * a }];
  if (n % 3) out.push({ packs: packs + 1, singles: 0, cost: (packs + 1) * b });
  return out;
}
const PYTH: [number, number, number][] = [
  [3, 4, 5],
  [4, 3, 5],
  [5, 12, 13],
  [12, 5, 13],
  [8, 6, 10],
  [6, 8, 10],
];

function lShape(rng: Rng): Pick<V, 'W' | 'H' | 'C' | 'B'> {
  const W = rng.int(6, 14);
  const H = rng.int(5, 12);
  const C = rng.int(2, W - 2);
  const B = rng.int(2, H - 2);
  return { W: Q.of(W), H: Q.of(H), C: Q.of(C), B: Q.of(B) };
}

function ks3(rng: Rng, level: V['level']): V {
  const ctx = rng.pick(FLOOR_CONTEXTS);
  const base: V = { level, tier: 'KS3', ctx, W: Q.of(0), H: Q.of(0), T: Q.of(0), cover: Q.of(rng.int(4, 12)), priceP: rng.step(800, 3000, 50), coats: 1, budgetP: 0 };
  if (level === 'foundational') {
    const W = rng.int(5, 14);
    const v = { ...base, W: Q.of(W), H: Q.of(rng.int(3, Math.min(10, W - 1))) };
    ensure(!areaNew(v).div(v.cover).isInt(), 'make rounding up matter');
    ensure(ceilQ(areaNew(v).div(v.cover)) >= 3, 'a few tins');
    return v;
  }
  const v = { ...base, ...lShape(rng) };
  const A = areaNew(v);
  if (level === 'core') {
    ensure(!A.div(v.cover).isInt(), 'make rounding up matter');
    ensure(ceilQ(A.div(v.cover)) >= 3 && ceilQ(A.div(v.cover)) <= 25, 'sensible number of tins');
    return v;
  }
  // Stretch: small or large containers, whichever is cheaper for this floor.
  const small = rng.int(3, 6);
  const large = small * rng.int(2, 3) + rng.pick([0, 1, 2]);
  const n1 = ceilQ(A.div(small));
  const n2 = ceilQ(A.div(large));
  const p1 = rng.step(500, 1500, 50);
  const p2 = Math.round((p1 * large) / small / 50) * 50 + rng.pick([-300, -200, -100, 100, 200]);
  ensure(n1 >= 3 && n1 <= 30 && n2 >= 2 && n1 * p1 !== n2 * p2 && p2 > p1, 'two different costs');
  ensure(!A.div(small).isInt() || !A.div(large).isInt(), 'rounding up matters');
  return { ...v, cover: Q.of(small), priceP: p1, cover2: Q.of(large), price2P: p2 };
}

function higher(rng: Rng, level: V['level'], calc: 'non-calc' | 'calc'): V {
  const ctx = rng.pick(FLOOR_CONTEXTS);
  const friendly = calc === 'non-calc';
  const base: V = { level, tier: 'H', ctx, W: Q.of(0), H: Q.of(0), T: Q.of(0), cover: Q.of(0), priceP: 0, coats: 1, budgetP: 0 };
  const cover = () => (friendly ? Q.of(rng.int(4, 12)) : Q.of(rng.pick(['2.5', '3.2', '4.5', '5.5', '6.4', '7', '8.5'])));
  if (level === 'foundational') {
    const [t, h, sl] = rng.pick(PYTH);
    const k = rng.pick([1, 1, 2]);
    const v = { ...base, W: Q.of(rng.int(4, 14)), H: Q.of(h * k), T: Q.of(t * k), S: Q.of(sl * k), cover: cover(), priceP: rng.step(800, 3000, 50) };
    ensure(v.H.toNumber() <= 12 && v.T.toNumber() <= 12, 'a sensible floor');
    const exact = areaNew(v).div(v.cover);
    ensure(!exact.isInt() && ceilQ(exact) >= 3 && ceilQ(exact) <= 30, 'rounding up matters');
    return v;
  }
  if (level === 'core') {
    const len = (lo: number, hi: number) => (friendly ? Q.of(rng.int(lo, hi)) : Q.of(rng.int(lo * 10, hi * 10), 10));
    const v = { ...base, W: len(4, 14), H: len(3, 10), T: len(2, 8), cover: cover() };
    const n = ceilQ(areaNew(v).div(v.cover));
    ensure(!areaNew(v).div(v.cover).isInt() && n >= 4 && n <= 25 && n % 3 !== 0, 'tins that do not fill whole packs');
    if (friendly) ensure(areaNew(v).mul(2).isInt(), 'friendly area');
    const single = friendly ? rng.step(800, 2000, 50) : rng.step(790, 1990, 10);
    const pack = rng.step(2 * single + 50, 3 * single - 50, friendly ? 50 : 10);
    return { ...v, priceP: single, packP: pack };
  }
  // Stretch: 2 coats use exactly `used` containers; work back to the bottom length x.
  for (let tries = 0; tries < 60; tries++) {
    const c = cover();
    const used = rng.int(4, 20);
    const H = friendly ? Q.of(rng.int(3, 10)) : Q.of(rng.int(30, 100), 10);
    const sum = c.mul(used).div(H); // W + x
    if (!(friendly ? sum.isInt() : sum.terminatesWithin(1))) continue;
    if (sum.toNumber() < 9 || sum.toNumber() > 30) continue;
    const W = friendly ? Q.of(rng.int(Math.ceil(sum.toNumber() * 0.3), Math.floor(sum.toNumber() / 2 - 1))) : Q.of(rng.int(Math.ceil(sum.toNumber() * 3), Math.floor(sum.toNumber() * 5 - 5)), 10);
    const x = sum.sub(W);
    if (!x.gt(W.add(1)) || !W.gt(1)) continue;
    return { ...base, W, H, cover: c, coats: 2, used, x };
  }
  return reject('no tidy floor');
}

function plan(v: V) {
  const W = v.W.toNumber();
  const H = v.H.toNumber();
  if (v.C) {
    const C = v.C.toNumber();
    const B = v.B!.toNumber();
    return diagram({
      type: 'polygon',
      points: [[0, 0], [W, 0], [W, B], [C, B], [C, H], [0, H]],
      edgeLabels: [{ edge: 0, text: `${dec(v.W)} m` }, { edge: 1, text: `${dec(v.B!)} m` }, { edge: 4, text: `${dec(v.C)} m` }, { edge: 5, text: `${dec(v.H)} m` }],
      rightAngles: [0, 1, 2, 4, 5],
      notAccurate: true,
    });
  }
  if (v.x) {
    return diagram({ type: 'polygon', points: [[0, 0], [v.x.toNumber(), 0], [W, H], [0, H]], edgeLabels: [{ edge: 0, text: 'x m' }, { edge: 2, text: `${dec(v.W)} m` }, { edge: 3, text: `${dec(v.H)} m` }], rightAngles: [0, 3], notAccurate: true });
  }
  if (v.S) {
    const T = v.T.toNumber();
    return diagram({ type: 'polygon', points: [[0, 0], [W + T, 0], [W, H], [0, H]], edgeLabels: [{ edge: 1, text: `${dec(v.S)} m` }, { edge: 2, text: `${dec(v.W)} m` }, { edge: 3, text: `${dec(v.H)} m` }], rightAngles: [0, 3], notAccurate: true });
  }
  if (v.T.isPositive()) {
    const T = v.T.toNumber();
    return diagram({ type: 'polygon', points: [[0, 0], [W + T, 0], [W, H], [0, H]], edgeLabels: [{ edge: 0, text: `${dec(v.W.add(v.T))} m` }, { edge: 2, text: `${dec(v.W)} m` }, { edge: 3, text: `${dec(v.H)} m` }], rightAngles: [0, 3], notAccurate: true });
  }
  return diagram({ type: 'polygon', points: [[0, 0], [W, 0], [W, H], [0, H]], edgeLabels: [{ edge: 0, text: `${dec(v.W)} m` }], rightAngles: [0, 1, 2, 3], notAccurate: true });
}

function renderNew(v: V): QuestionContent {
  const { ctx } = v;
  const covers = (c: Q, size = '') => `One ${size}${ctx.container} of ${ctx.product} ${ctx.covers} an area of ${dec(c)} m²`;
  const costs = (p: number, size = '') => `One ${size}${ctx.container} of ${ctx.product} costs ${money(p)}`;
  const intro = text(`The diagram shows the plan of the floor of ${ctx.place}.`);
  const whole = `${cap(ctx.product)} can only be bought in full ${ctx.containers}.`;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [text(`The floor of ${ctx.place} is a rectangle.`), plan(v), ...lines(`The length of the floor is ${dec(v.W)} m.`, `The area of the floor is ${dec(areaNew(v))} m²`)],
        parts: [
          part('a', 2, text('Work out the width of the floor.')),
          part('b', 2, text(`The ${ctx.who} is going to ${ctx.job}.`), text(covers(v.cover)), text(whole), text(`Work out the least number of ${ctx.containers} needed.`)),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [intro, plan(v), ...lines(`The ${ctx.who} is going to ${ctx.job} with one coat of ${ctx.product}.`, covers(v.cover), costs(v.priceP), whole)],
        parts: [single(5, text(`Work out the cost of the least number of ${ctx.containers} needed.`))],
      };
    }
    return {
      stem: [
        intro,
        plan(v),
        ...lines(`The ${ctx.who} is going to ${ctx.job} with one coat of ${ctx.product}.`, `${cap(ctx.product)} is sold in small ${ctx.containers} and large ${ctx.containers}.`, `${covers(v.cover, 'small ')} and costs ${money(v.priceP)}`, `${covers(v.cover2!, 'large ')} and costs ${money(v.price2P!)}`, `The ${ctx.who} will buy only one size of ${ctx.container}.`),
      ],
      parts: [single(5, text(`Which size of ${ctx.container} should the ${ctx.who} buy to make the total cost as low as possible?`), text('You must show your working.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [intro, plan(v), ...lines(`The sloping edge of the floor is ${dec(v.S!)} m long.`, `The ${ctx.who} is going to ${ctx.job}.`)],
      parts: [part('a', 3, text('Work out the area of the floor.')), part('b', 2, text(covers(v.cover)), text(whole), text(`Work out the least number of ${ctx.containers} needed.`))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [
        intro,
        plan(v),
        ...lines(`The ${ctx.who} is going to ${ctx.job} with one coat of ${ctx.product}.`, covers(v.cover), `${cap(ctx.product)} is sold in single ${ctx.containers} for ${money(v.priceP)} each, or in packs of 3 ${ctx.containers} for ${money(v.packP!)} a pack.`),
      ],
      parts: [single(5, text(`Work out the least amount the ${ctx.who} can spend to buy enough ${ctx.product}.`), text('You must show your working.'))],
    };
  }
  return {
    stem: [intro, plan(v), ...lines(`The ${ctx.who} is going to ${ctx.job}.`, `The floor needs 2 coats of ${ctx.product}.`, covers(v.cover), `The ${ctx.who} uses exactly ${v.used} ${ctx.containers} of ${ctx.product}, with none left over.`)],
    parts: [single(5, text('Work out the value of $x$'))],
  };
}

function answerNew(v: V): string[] {
  const A = areaNew(v);
  const { containers } = v.ctx;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [`${dec(v.H)} m`, `${ceilQ(A.div(v.cover))} ${containers}`];
    if (v.level === 'core') return [money(ceilQ(A.div(v.cover)) * v.priceP)];
    const [n1, n2] = [ceilQ(A.div(v.cover)), ceilQ(A.div(v.cover2!))];
    const [c1, c2] = [n1 * v.priceP, n2 * v.price2P!];
    return [c1 < c2 ? `Small ${containers}: ${n1} small ${containers} cost ${money(c1)}, but ${n2} large ${containers} cost ${money(c2)}` : `Large ${containers}: ${n2} large ${containers} cost ${money(c2)}, but ${n1} small ${containers} cost ${money(c1)}`];
  }
  if (v.level === 'foundational') return [`${dec(A)} m²`, `${ceilQ(A.div(v.cover))} ${containers}`];
  if (v.level === 'core') return [money(Math.min(...packOptions(ceilQ(A.div(v.cover)), v.priceP, v.packP!).map((o) => o.cost)))];
  return [`$x$ = ${dec(v.x!)}`];
}

function schemeNew(v: V): MarkStep[][] {
  const A = areaNew(v);
  const { container, containers } = v.ctx;
  const roundUp = (c: Q, n: number, code: 'M1' | 'P1' = 'P1') => step(code, `${dec(A)} ${DIV} ${dec(c)} = ${approx(A.div(c))}, so ${n} ${containers}`, `Round UP: ${n - 1} ${containers} would not be enough.`);
  if (v.tier === 'KS3') {
    const n = ceilQ(A.div(v.cover));
    if (v.level === 'foundational') {
      return [
        [step('M1', `${dec(A)} ${DIV} ${dec(v.W)}`, 'Area of a rectangle = length × width, so divide the area by the length.'), step('A1', `${dec(v.H)} m`, `Check: ${dec(v.W)} × ${dec(v.H)} = ${dec(A)}.`)],
        [step('M1', `${dec(A)} ${DIV} ${dec(v.cover)} = ${approx(A.div(v.cover))}`, `Divide the area by how much one ${container} covers.`), step('A1', `${n} ${containers}`, `Round UP: ${n - 1} ${containers} would not be enough.`)],
      ];
    }
    const top = v.H.sub(v.B!);
    const lower = v.W.mul(v.B!);
    const upper = v.C!.mul(top);
    const areaSteps = [
      step('P1', `Missing side: ${dec(v.H)} ${MINUS} ${dec(v.B!)} = ${dec(top)} m`, 'Split the floor into two rectangles. The height of the top one is the whole height take away the bottom one.'),
      step('P1', `${dec(v.W)} ${TIMES} ${dec(v.B!)} + ${dec(v.C!)} ${TIMES} ${dec(top)} = ${dec(lower)} + ${dec(upper)} = ${dec(A)} m²`, 'Add the areas of the two rectangles.'),
    ];
    if (v.level === 'core') {
      return [[...areaSteps, roundUp(v.cover, n), step('P1', `${n} ${TIMES} ${money(v.priceP)}`, `Multiply by the price of one ${container}.`), step('A1', money(n * v.priceP), 'Include the £ sign.')]];
    }
    const n2 = ceilQ(A.div(v.cover2!));
    const [c1, c2] = [n * v.priceP, n2 * v.price2P!];
    return [
      [
        ...areaSteps,
        step('P1', `Small: ${dec(A)} ${DIV} ${dec(v.cover)} = ${approx(A.div(v.cover))}, so ${n} ${containers}; ${n} ${TIMES} ${money(v.priceP)} = ${money(c1)}`, 'Round up to whole tins, then cost them.'),
        step('P1', `Large: ${dec(A)} ${DIV} ${dec(v.cover2!)} = ${approx(A.div(v.cover2!))}, so ${n2} ${containers}; ${n2} ${TIMES} ${money(v.price2P!)} = ${money(c2)}`, 'Do the same for the other size.'),
        step('C1', `${money(Math.min(c1, c2))} < ${money(Math.max(c1, c2))}, so buy the ${c1 < c2 ? 'small' : 'large'} ${containers}`, 'Compare the two totals and say which size to buy.'),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const n = ceilQ(A.div(v.cover));
    const rect = v.W.mul(v.H);
    const tri = v.T.mul(v.H).div(2);
    return [
      [
        step('P1', `$x^2 = ${dec(v.S!)}^2 - ${dec(v.H)}^2 = ${dec(v.S!.mul(v.S!).sub(v.H.mul(v.H)))}$, so the base of the triangle is ${dec(v.T)} m`, 'Pythagoras in the right-angled triangle: the sloping side is the hypotenuse.'),
        step('P1', `Rectangle ${dec(v.W)} ${TIMES} ${dec(v.H)} = ${dec(rect)} m², triangle ½ ${TIMES} ${dec(v.T)} ${TIMES} ${dec(v.H)} = ${dec(tri)} m²`, 'Split the floor into a rectangle and a triangle.'),
        step('A1', `${dec(rect)} + ${dec(tri)} = ${dec(A)} m²`, 'Give the units: m².'),
      ],
      [step('M1', `${dec(A)} ${DIV} ${dec(v.cover)} = ${approx(A.div(v.cover))}`, `Divide the area by how much one ${container} covers.`), step('A1', `${n} ${containers}`, `Round UP: ${n - 1} ${containers} would not be enough.`)],
    ];
  }
  if (v.level === 'core') {
    const n = ceilQ(A.div(v.cover));
    const rect = v.W.mul(v.H);
    const tri = v.T.mul(v.H).div(2);
    const [o1, o2] = packOptions(n, v.priceP, v.packP!);
    const best = Math.min(o1.cost, o2.cost);
    const desc = (o: { packs: number; singles: number }) => [o.packs ? `${o.packs} pack${o.packs > 1 ? 's' : ''}` : '', o.singles ? `${o.singles} single${o.singles > 1 ? 's' : ''}` : ''].filter(Boolean).join(' + ');
    const sum = (o: { packs: number; singles: number }) => [o.packs ? `${o.packs} ${TIMES} ${money(v.packP!)}` : '', o.singles ? `${o.singles} ${TIMES} ${money(v.priceP)}` : ''].filter(Boolean).join(' + ');
    return [
      [
        step('P1', `Triangle base ${dec(v.W.add(v.T))} ${MINUS} ${dec(v.W)} = ${dec(v.T)}; area ${dec(rect)} + ${dec(tri)} = ${dec(A)} m²`, 'Rectangle plus triangle.'),
        roundUp(v.cover, n),
        step('P1', `${desc(o1)}: ${sum(o1)} = ${money(o1.cost)}`, `Use as many packs as fit into ${n}, and buy the rest singly.`),
        step('P1', `${desc(o2)}: ${sum(o2)} = ${money(o2.cost)}`, `Also try one more pack: it gives ${3 * o2.packs - n} spare ${3 * o2.packs - n === 1 ? container : containers} but may still be cheaper.`),
        step('A1', money(best), `The cheaper option is ${o1.cost < o2.cost ? desc(o1) : desc(o2)}.`),
      ],
    ];
  }
  const total = v.cover.mul(v.used!);
  const sum = A.mul(2).div(v.H);
  return [
    [
      step('P1', `${v.used} ${TIMES} ${dec(v.cover)} = ${dec(total)} m²`, `The ${containers} cover this much floor altogether.`),
      step('P1', `${dec(total)} ${DIV} 2 = ${dec(A)} m²`, 'Two coats cover the floor twice, so halve it to get the area of the floor.'),
      step('P1', `½ ${TIMES} (${dec(v.W)} + $x$) ${TIMES} ${dec(v.H)} = ${dec(A)}`, 'The floor is a trapezium: area = ½(a + b)h.'),
      step('P1', `${dec(v.W)} + $x$ = ${dec(A)} ${TIMES} 2 ${DIV} ${dec(v.H)} = ${dec(sum)}`, 'Undo the formula one step at a time.'),
      step('A1', `$x$ = ${dec(sum)} ${MINUS} ${dec(v.W)} = ${dec(v.x!)}`, `Check: x is longer than the top edge, ${dec(v.W)} m, as in the diagram.`),
    ],
  ];
}

function checkNew(v: V, ans: string[]): string[] {
  const p: string[] = [];
  // Area by the shoelace formula on the drawn plan, independent of how it is split.
  const d = plan(v);
  if (d.kind !== 'diagram' || d.diagram.type !== 'polygon') return ['plan'];
  const pts = d.diagram.points;
  let s2 = 0;
  for (let i = 0; i < pts.length; i++) s2 += pts[i][0] * pts[(i + 1) % pts.length][1] - pts[(i + 1) % pts.length][0] * pts[i][1];
  const A = Math.abs(s2) / 2;
  const count = (c: Q) => {
    let n = 0;
    while (n * c.toNumber() < A * v.coats - 1e-9) n++;
    return n;
  };
  const nums = (t: string) => (t.replace(/(\d) (\d)/g, '$1$2').match(/\d+(\.\d+)?/g) ?? []).map(Number);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      if (Math.abs(nums(ans[0])[0] * v.W.toNumber() - A) > 1e-9) p.push('width');
      if (nums(ans[1])[0] !== count(v.cover)) p.push('tins');
    } else if (v.level === 'core') {
      if (Math.abs(nums(ans[0])[0] * 100 - count(v.cover) * v.priceP) > 1e-6) p.push('cost');
    } else {
      const c1 = count(v.cover) * v.priceP;
      const c2 = count(v.cover2!) * v.price2P!;
      if (!ans[0].startsWith(c1 < c2 ? 'Small' : 'Large')) p.push('decision');
    }
    return p;
  }
  if (v.level === 'foundational') {
    if (Math.abs(nums(ans[0])[0] - A) > 1e-9) p.push('area');
    if (nums(ans[1])[0] !== count(v.cover)) p.push('tins');
    return p;
  }
  if (v.level === 'core') {
    // Brute force every mix of packs and singles that gives enough tins.
    const n = count(v.cover);
    let best = Infinity;
    for (let packs = 0; packs <= n; packs++)
      for (let singles = 0; singles <= n; singles++) if (3 * packs + singles >= n) best = Math.min(best, packs * v.packP! + singles * v.priceP);
    if (Math.abs(nums(ans[0])[0] * 100 - best) > 1e-6) p.push('least cost');
    return p;
  }
  // Substitute x back: the drawn trapezium needs exactly the containers used for 2 coats.
  if (Math.abs((2 * A) / v.cover.toNumber() - v.used!) > 1e-9) p.push('containers');
  if (Math.abs(nums(ans[0])[0] - v.x!.toNumber()) > 1e-9) p.push('x');
  return p;
}
