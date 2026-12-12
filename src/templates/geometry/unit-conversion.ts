import { defineTemplate, type Tier } from '../../engine/types';
import { part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, hoursMinutes, int, money, reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on June 2022 1F Q16 (change 4.6 m² into cm²: the commonest error was
 * × 100), Set 23 2F Q21 (grass seed for a lawn measured in centimetres, sold in
 * boxes) and Set 22 2F Q19 (a tank with sides in metres and centimetres fills
 * at so many litres a minute). check() converts everything to cm and cm³.
 *
 * Tiers ask different questions:
 * - KS3 is scaffolded: why 1 m² = 10 000 cm², the lawn's area before its cost,
 *   and the tank's volume in litres before the time.
 * - F is the paper version of each.
 * - H works backwards and adds volume units: m³ to cm³ and a rug's width from
 *   its area (Practice), a lawn's width from the seed used (Apply), and a
 *   tank's depth from the time it takes to fill (Extend).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  m3: Q; // H Practice (a): volume in m³
  seedKg: Q; // H Apply: seed used
  name: string;
  // foundational
  m2: Q; // (a) area in m²
  rug: [number, number]; // (b) cm
  // core: lawn L × W cm, rate g per m², box grams, price per box (pence)
  lawn: [number, number];
  rate: number;
  boxG: number;
  priceP: number;
  // stretch: tank length in m (as tenths), width and depth in cm, fill rate L/min
  tank: [Q, number, number];
  flow: number;
}

const gramsOrKg = (g: number) => (g >= 1000 ? `${dec(Q.of(g, 1000))} kg` : `${g} g`);

export default defineTemplate<V>({
  id: 'geom-unit-conversion',
  title: 'Area and volume unit conversions',
  strand: 'Geometry & Measures',
  subtopic: 'Measures, time & money',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'KS3') return ks3(rng, level, calc === 'calc');
    if (tier === 'H') return higher(rng, level, calc === 'calc');
    const base: V = { level, tier, m3: Q.of(0), seedKg: Q.of(0), name: names(rng, 1)[0], m2: Q.of(0), rug: [0, 0], lawn: [0, 0], rate: 0, boxG: 0, priceP: 0, tank: [Q.of(0), 0, 0], flow: 0 };
    if (level === 'foundational') {
      const m2 = Q.of(rng.int(11, 95), 10);
      ensure(!m2.isInt(), 'a decimal number of square metres');
      const rug: [number, number] = [rng.step(150, 400, calc === 'calc' ? 10 : 50), rng.step(100, 300, calc === 'calc' ? 10 : 50)];
      ensure(rug[0] > rug[1] && rug.every((c) => c % 100 !== 0), 'length longer than width; neither a whole number of metres');
      return { ...base, m2, rug };
    }
    if (level === 'core') {
      const step = calc === 'calc' ? 10 : 50;
      const lawn: [number, number] = [rng.step(400, 1200, step), rng.step(300, 800, step)];
      ensure(lawn[0] > lawn[1], 'length longer than width');
      const rate = rng.pick([20, 25, 30, 40, 50]);
      const boxG = rng.pick([500, 1000, 2000]);
      const grams = Q.of(lawn[0] * lawn[1] * rate, 10000);
      ensure(!grams.div(boxG).isInt(), 'boxes must be rounded up');
      ensure(Number(grams.div(boxG).ceil()) >= 2, 'more than one box');
      return { ...base, lawn, rate, boxG, priceP: rng.step(350, 1200, calc === 'calc' ? 5 : 50) };
    }
    const tank: [Q, number, number] = [Q.of(rng.int(10, 25), 10), rng.step(50, 120, 10), rng.step(40, 100, 10)];
    const flow = rng.pick([5, 6, 8, 10, 12, 15, 20]);
    const litres = tank[0].mul(100).mul(tank[1] * tank[2]).div(1000);
    ensure(litres.div(flow).isInt(), 'a whole number of minutes');
    const mins = litres.div(flow).toNumber();
    ensure(mins >= 70 && mins <= 600 && mins % 60 !== 0, 'hours and minutes');
    return { ...base, tank, flow };
  },

  validate(v) {
    return v.level === 'stretch' && !v.tank[0].gt(0) ? ['tank'] : [];
  },

  render(v) {
    if (v.tier !== 'F') return tierRender(v);
    if (v.level === 'foundational') {
      return {
        stem: [],
        parts: [part('a', 1, text(`Change ${dec(v.m2)} m² into cm²`)), part('b', 2, text(`A rectangular rug is ${v.rug[0]} cm long and ${v.rug[1]} cm wide.`), text('Work out the area of the rug in m²'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [
          text(`${v.name} wants to sow grass seed on a rectangular lawn.`),
          text(`The lawn is ${v.lawn[0]} cm long and ${v.lawn[1]} cm wide.`),
          text(`${v.name} needs ${v.rate} g of grass seed for each m² of lawn.`),
          text(`Grass seed is sold in ${gramsOrKg(v.boxG)} boxes. Each box costs ${money(v.priceP)}`),
        ],
        parts: [single(4, text(`Work out how much ${v.name} must spend on grass seed.`))],
      };
    }
    const [l, w, h] = v.tank;
    return {
      stem: [text(`A water tank is a cuboid ${dec(l)} m long, ${w} cm wide and ${h} cm deep.`), text('The tank is empty.'), text(`Water flows into the tank at ${v.flow} litres per minute.`), text('1 litre = 1000 cm³')],
      parts: [single(4, text('How long will it take to fill the tank?'), text('Give your answer in hours and minutes.'))],
    };
  },

  answer(v) {
    if (v.tier !== 'F') return tierAnswer(v);
    if (v.level === 'foundational') return [{ text: `${dec(v.m2.mul(10000))} cm²` }, { text: `${dec(Q.of(v.rug[0] * v.rug[1], 10000))} m²` }];
    if (v.level === 'core') {
      const boxes = Number(Q.of(v.lawn[0] * v.lawn[1] * v.rate, 10000).div(v.boxG).ceil());
      return [{ text: money(boxes * v.priceP) }];
    }
    const mins = v.tank[0].mul(100).mul(v.tank[1] * v.tank[2]).div(1000).div(v.flow).toNumber();
    return [{ text: hoursMinutes(mins) }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return ks3Scheme(v);
    if (v.tier === 'H') return higherScheme(v);
    if (v.level === 'foundational') {
      const [L, W] = v.rug;
      return [
        [step('B1', `${dec(v.m2)} ${TIMES} 10 000 = ${dec(v.m2.mul(10000))} cm²`, '1 m² = 100 cm × 100 cm = 10 000 cm², not 100 cm².')],
        [step('M1', `${dec(Q.of(L, 100))} ${TIMES} ${dec(Q.of(W, 100))}`, 'Change to metres FIRST (÷ 100), then multiply. Or find cm² and ÷ 10 000.'), step('A1', `${dec(Q.of(L * W, 10000))} m²`, `Check: ${int(L * W)} cm² ÷ 10 000 gives the same.`)],
      ];
    }
    if (v.level === 'core') {
      const [L, W] = v.lawn;
      const area = Q.of(L * W, 10000);
      const grams = area.mul(v.rate);
      const boxes = Number(grams.div(v.boxG).ceil());
      return [
        [
          step('M1', `${dec(Q.of(L, 100))} ${TIMES} ${dec(Q.of(W, 100))} = ${dec(area)} m²`, 'The rate is per m², so change the lengths to metres first.'),
          step('M1', `${dec(area)} ${TIMES} ${v.rate} = ${dec(grams)} g`, 'Grams of seed needed.'),
          step('M1', `${dec(grams)} ${DIV} ${v.boxG} = ${dec(grams.div(v.boxG))}, so ${boxes} boxes`, 'Round UP: a part box is not enough.'),
          step('A1', `${boxes} ${TIMES} ${money(v.priceP)} = ${money(boxes * v.priceP)}`, 'Cost of the boxes.'),
        ],
      ];
    }
    const [l, w, h] = v.tank;
    const cm3 = l.mul(100).mul(w * h);
    const litres = cm3.div(1000);
    const mins = litres.div(v.flow).toNumber();
    return [
      [
        step('M1', `${dec(l.mul(100))} ${TIMES} ${w} ${TIMES} ${h} = ${int(cm3.toNumber())} cm³`, `Change ${dec(l)} m to ${dec(l.mul(100))} cm so all the units match.`),
        step('M1', `${int(cm3.toNumber())} ${DIV} 1000 = ${int(litres.toNumber())} litres`, '1 litre = 1000 cm³'),
        step('M1', `${int(litres.toNumber())} ${DIV} ${v.flow} = ${mins} minutes`, 'Litres ÷ litres per minute = minutes.'),
        step('A1', hoursMinutes(mins), `${mins} minutes = ${Math.floor(mins / 60)} × 60 + ${mins % 60}.`),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'F' || v.level !== 'foundational') return [];
    const say = '1 m = 100 cm, so 1 m² = 100 cm × 100 cm = 10 000 cm². For areas, the conversion factor is squared.';
    return [
      { value: `${dec(v.m2.mul(100))} cm²`, say },
      { part: 1, value: `${dec(Q.of(v.rug[0] * v.rug[1], 100))} m²`, say },
    ];
  },
  check(v, answers) {
    if (v.tier !== 'F') return tierCheck(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      // 1 m = 100 cm along each side of a square metre.
      if (answers[0].text !== `${dec(v.m2.mul(100).mul(100))} cm²`) p.push('m² to cm²');
      if (answers[1].text !== `${dec(Q.of(v.rug[0], 100).mul(Q.of(v.rug[1], 100)))} m²`) p.push('rug');
    } else if (v.level === 'core') {
      let boxes = 0;
      const needG = Q.of(v.lawn[0], 100).mul(Q.of(v.lawn[1], 100)).mul(v.rate);
      while (needG.gt(boxes * v.boxG)) boxes++;
      if (answers[0].text !== money(boxes * v.priceP)) p.push('cost');
    } else {
      const litres = v.tank[0].mul(Q.of(v.tank[1], 100)).mul(Q.of(v.tank[2], 100)).mul(1000); // m³ × 1000
      let t = 0;
      for (let filled = 0; litres.gt(filled); filled += v.flow) t++;
      if (answers[0].text !== hoursMinutes(t)) p.push('time');
    }
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.m2}|${v.rug}|${v.lawn}|${v.rate}|${v.boxG}|${v.priceP}|${v.tank}|${v.flow}|${v.m3}|${v.seedKg}`,
});

const blank = (level: V['level'], tier: Tier, name: string): V => ({ level, tier, m3: Q.of(0), seedKg: Q.of(0), name, m2: Q.of(0), rug: [0, 0], lawn: [0, 0], rate: 0, boxG: 0, priceP: 0, tank: [Q.of(0), 0, 0], flow: 0 });
const m = (cm: number) => dec(Q.of(cm, 100));
const lawnArea = (v: V) => Q.of(v.lawn[0] * v.lawn[1], 10000);
const boxesFor = (v: V) => Number(lawnArea(v).mul(v.rate).div(v.boxG).ceil());
const tankLitres = (v: V) => v.tank[0].mul(100).mul(v.tank[1] * v.tank[2]).div(1000);

/** A rug L × W cm, neither a whole number of metres (as in the Foundation question). */
function rugOf(rng: Rng, calc: boolean, lengths?: number[]): [number, number] {
  for (let tries = 0; tries < 50; tries++) {
    const rug: [number, number] = [lengths ? rng.pick(lengths) : rng.step(150, 400, calc ? 10 : 50), rng.step(100, 300, calc ? 10 : 50)];
    if (rug[0] > rug[1] && rug.every((c) => c % 100 !== 0)) return rug;
  }
  return reject('length longer than width; neither a whole number of metres');
}
/** A tank l m × w cm × h cm that a flow of litres per minute fills in whole minutes. */
function tankOf(rng: Rng, v: V) {
  v.tank = [Q.of(rng.int(10, 25), 10), rng.step(50, 120, 10), rng.step(40, 100, 10)];
  v.flow = rng.pick([5, 6, 8, 10, 12, 15, 20]);
  ensure(tankLitres(v).div(v.flow).isInt(), 'a whole number of minutes');
  const mins = tankLitres(v).div(v.flow).toNumber();
  ensure(mins >= 70 && mins <= 600 && mins % 60 !== 0, 'hours and minutes');
}

// ---------------------------------------------------------------- KS3: scaffolded

function ks3(rng: Rng, level: V['level'], calc: boolean): V {
  const v = blank(level, 'KS3', names(rng, 1)[0]);
  if (level === 'foundational') {
    v.m2 = Q.of(rng.int(11, 95), 10);
    ensure(!v.m2.isInt(), 'a decimal number of square metres');
    v.rug = rugOf(rng, calc);
    return v;
  }
  if (level === 'core') {
    const st = calc ? 10 : 50;
    v.lawn = [rng.step(400, 1200, st), rng.step(300, 800, st)];
    ensure(v.lawn[0] > v.lawn[1], 'length longer than width');
    v.rate = rng.pick([20, 25, 40, 50]);
    v.boxG = rng.pick([500, 1000, 2000]);
    ensure(!lawnArea(v).mul(v.rate).div(v.boxG).isInt() && boxesFor(v) >= 2, 'boxes must be rounded up');
    v.priceP = rng.step(350, 1200, calc ? 5 : 50);
    return v;
  }
  tankOf(rng, v);
  return v;
}

function tierRender(v: V) {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [],
        parts: [
          part('a', 1, text('A square has sides of length 1 m.'), text('Work out the area of the square in cm²')),
          part('b', 1, text(`Change ${dec(v.m2)} m² into cm²`)),
          part('c', 2, text(`A rectangular rug is ${v.rug[0]} cm long and ${v.rug[1]} cm wide.`), text('Work out the area of the rug in m²')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [
          text(`${v.name} wants to sow grass seed on a rectangular lawn.`),
          text(`The lawn is ${v.lawn[0]} cm long and ${v.lawn[1]} cm wide.`),
          text(`${v.name} needs ${v.rate} g of grass seed for each m² of lawn.`),
          text(`Grass seed is sold in ${gramsOrKg(v.boxG)} boxes. Each box costs ${money(v.priceP)}`),
        ],
        parts: [part('a', 2, text('Work out the area of the lawn in m²')), part('b', 3, text(`Work out how much ${v.name} must spend on grass seed.`))],
      };
    }
    const [l, w, h] = v.tank;
    return {
      stem: [text(`A water tank is a cuboid ${dec(l)} m long, ${w} cm wide and ${h} cm deep.`), text('The tank is empty.'), text(`Water flows into the tank at ${v.flow} litres per minute.`), text('1 litre = 1000 cm³')],
      parts: [part('a', 2, text('Work out the volume of the tank in litres.')), part('b', 2, text('How long will it take to fill the tank?'), text('Give your answer in hours and minutes.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [],
      parts: [
        part('a', 1, text(`Change ${dec(v.m3)} m³ into cm³`)),
        part('b', 3, text(`A rectangular rug has an area of ${dec(Q.of(v.rug[0] * v.rug[1], 10000))} m²`), text(`The rug is ${v.rug[0]} cm long.`), text('Work out the width of the rug in cm.')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: [
        text(`${v.name} sows grass seed on a rectangular lawn.`),
        text(`The lawn is ${v.lawn[0]} cm long.`),
        text(`${v.name} uses ${v.rate} g of grass seed for each m² of lawn.`),
        text(`${v.name} uses exactly ${dec(v.seedKg)} kg of grass seed to cover the whole lawn.`),
      ],
      parts: [single(4, text('Work out the width of the lawn in cm.'))],
    };
  }
  const [l, w] = v.tank;
  const mins = tankLitres(v).div(v.flow).toNumber();
  return {
    stem: [
      text(`A water tank is a cuboid ${dec(l)} m long and ${w} cm wide.`),
      text('The tank is empty.'),
      text(`Water flows into the tank at ${v.flow} litres per minute.`),
      text(`It takes ${hoursMinutes(mins)} to fill the tank completely.`),
    ],
    parts: [single(4, text('Work out the depth of the tank in cm.'))],
  };
}

function tierAnswer(v: V) {
  const rugM2 = Q.of(v.rug[0] * v.rug[1], 10000);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: '10 000 cm²' }, { text: `${dec(v.m2.mul(10000))} cm²` }, { text: `${dec(rugM2)} m²` }];
    if (v.level === 'core') return [{ text: `${dec(lawnArea(v))} m²` }, { text: money(boxesFor(v) * v.priceP) }];
    return [{ text: `${int(tankLitres(v).toNumber())} litres` }, { text: hoursMinutes(tankLitres(v).div(v.flow).toNumber()) }];
  }
  if (v.level === 'foundational') return [{ text: `${dec(v.m3.mul(1000000))} cm³` }, { text: `${v.rug[1]} cm` }];
  if (v.level === 'core') return [{ text: `${v.lawn[1]} cm` }];
  return [{ text: `${v.tank[2]} cm` }];
}

function ks3Scheme(v: V) {
  if (v.level === 'foundational') {
    const [L, W] = v.rug;
    return [
      [step('B1', `100 cm ${TIMES} 100 cm = 10 000 cm²`, '1 m = 100 cm, and the square is 100 cm along BOTH sides.')],
      [step('B1', `${dec(v.m2)} ${TIMES} 10 000 = ${dec(v.m2.mul(10000))} cm²`, 'Each m² is 10 000 cm² (part (a)), not 100 cm².')],
      [step('M1', `${m(L)} ${TIMES} ${m(W)}`, 'Change to metres FIRST (÷ 100), then multiply.'), step('A1', `${dec(Q.of(L * W, 10000))} m²`, `Check: ${int(L * W)} cm² ÷ 10 000 gives the same.`)],
    ];
  }
  if (v.level === 'core') {
    const [L, W] = v.lawn;
    const grams = lawnArea(v).mul(v.rate);
    const boxes = boxesFor(v);
    return [
      [step('M1', `${m(L)} ${TIMES} ${m(W)}`, 'Change the lengths to metres first: ÷ 100.'), step('A1', `${dec(lawnArea(v))} m²`, 'Area in square metres.')],
      [
        step('M1', `${dec(lawnArea(v))} ${TIMES} ${v.rate} = ${dec(grams)} g`, 'Grams of seed needed.'),
        step('M1', `${dec(grams)} ${DIV} ${v.boxG} = ${dec(grams.div(v.boxG))}, so ${boxes} boxes`, 'Round UP: a part box is not enough.'),
        step('A1', `${boxes} ${TIMES} ${money(v.priceP)} = ${money(boxes * v.priceP)}`, 'Cost of the boxes.'),
      ],
    ];
  }
  const [l, w, h] = v.tank;
  const cm3 = l.mul(100).mul(w * h);
  const litres = tankLitres(v);
  const mins = litres.div(v.flow).toNumber();
  return [
    [
      step('M1', `${dec(l.mul(100))} ${TIMES} ${w} ${TIMES} ${h} = ${int(cm3.toNumber())} cm³`, `Change ${dec(l)} m to ${dec(l.mul(100))} cm so all the units match.`),
      step('A1', `${int(cm3.toNumber())} ${DIV} 1000 = ${int(litres.toNumber())} litres`, '1 litre = 1000 cm³'),
    ],
    [step('M1', `${int(litres.toNumber())} ${DIV} ${v.flow} = ${mins} minutes`, 'Litres ÷ litres per minute = minutes.'), step('A1', hoursMinutes(mins), `${mins} minutes = ${Math.floor(mins / 60)} × 60 + ${mins % 60}.`)],
  ];
}

// ---------------------------------------------------------------- Higher: backwards, with volume units

function higher(rng: Rng, level: V['level'], calc: boolean): V {
  const v = blank(level, 'H', names(rng, 1)[0]);
  if (level === 'foundational') {
    // 2 dp of m³ with a calculator, 1 dp without.
    v.m3 = calc ? Q.of(rng.int(1, 9) * 10 + rng.int(1, 9), 100) : Q.of(rng.int(1, 9) * 10 + rng.int(1, 9), 10);
    v.rug = rugOf(rng, calc, calc ? undefined : [150, 250]);
    return v;
  }
  if (level === 'core') {
    // Work back from the seed used: area = grams ÷ rate, width = area ÷ length.
    v.lawn = [calc ? rng.step(400, 1200, 10) : rng.pick([400, 500, 600, 750, 800, 1000, 1200]), rng.step(300, 800, calc ? 10 : 50)];
    ensure(v.lawn[0] > v.lawn[1], 'length longer than width');
    v.rate = rng.pick([20, 25, 30, 40, 50]);
    v.seedKg = lawnArea(v).mul(v.rate).div(1000);
    ensure(v.seedKg.terminatesWithin(3) && v.seedKg.gt(1), 'a measurable amount of seed');
    if (!calc) ensure(lawnArea(v).terminatesWithin(1), 'an area that is easy to divide');
    return v;
  }
  tankOf(rng, v);
  return v;
}

function higherScheme(v: V) {
  if (v.level === 'foundational') {
    const [L, W] = v.rug;
    const area = Q.of(L * W, 10000);
    return [
      [step('B1', `${dec(v.m3)} ${TIMES} 1 000 000 = ${dec(v.m3.mul(1000000))} cm³`, '1 m³ = 100 cm × 100 cm × 100 cm = 1 000 000 cm³.')],
      [
        step('M1', `${dec(area)} m² = ${dec(area)} ${TIMES} 10 000 = ${int(L * W)} cm²`, 'Change the area to cm² so it matches the length.'),
        step('M1', `${int(L * W)} ${DIV} ${L}`, 'Width = area ÷ length.'),
        step('A1', `${W} cm`, `Or: ${m(L)} m, then ${dec(area)} ÷ ${m(L)} = ${m(W)} m = ${W} cm.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const [L, W] = v.lawn;
    const g = v.seedKg.mul(1000);
    return [
      [
        step('B1', `${dec(v.seedKg)} kg = ${dec(g)} g`, 'The rate is in grams, so change kg to g.'),
        step('M1', `${dec(g)} ${DIV} ${v.rate} = ${dec(lawnArea(v))} m²`, `Each m² uses ${v.rate} g, so this is the area of the lawn.`),
        step('M1', `${L} cm = ${m(L)} m, ${dec(lawnArea(v))} ${DIV} ${m(L)} = ${m(W)} m`, 'Width = area ÷ length, with the length in metres.'),
        step('A1', `${m(W)} m = ${W} cm`, 'Give the width in cm, as asked.'),
      ],
    ];
  }
  const [l, w, h] = v.tank;
  const litres = tankLitres(v);
  const mins = litres.div(v.flow).toNumber();
  const base = l.mul(100).mul(w);
  return [
    [
      step('M1', `${hoursMinutes(mins)} = ${mins} minutes, ${mins} ${TIMES} ${v.flow} = ${int(litres.toNumber())} litres`, 'Change the time to minutes, then multiply by the rate.'),
      step('M1', `${int(litres.toNumber())} ${TIMES} 1000 = ${int(litres.mul(1000).toNumber())} cm³`, '1 litre = 1000 cm³'),
      step('M1', `${dec(l)} m = ${dec(l.mul(100))} cm, ${int(litres.mul(1000).toNumber())} ${DIV} (${dec(l.mul(100))} ${TIMES} ${w}) = ${int(litres.mul(1000).toNumber())} ${DIV} ${int(base.toNumber())}`, 'Depth = volume ÷ area of the base, all in cm.'),
      step('A1', `${h} cm`, 'Check it is a sensible depth for a tank.'),
    ],
  ];
}

function tierCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const n = (s: string) => Q.of(s.replace(/[^\d.]/g, ''));
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      if (!n(answers[0].text).eq(Q.of(100).mul(100)) || !n(answers[1].text).eq(v.m2.mul(100).mul(100))) p.push('m² to cm²');
      if (!n(answers[2].text).eq(Q.of(v.rug[0], 100).mul(Q.of(v.rug[1], 100)))) p.push('rug');
    } else if (v.level === 'core') {
      let boxes = 0;
      const area = Q.of(v.lawn[0], 100).mul(Q.of(v.lawn[1], 100));
      while (area.mul(v.rate).gt(boxes * v.boxG)) boxes++;
      if (!n(answers[0].text).eq(area) || answers[1].text !== money(boxes * v.priceP)) p.push('lawn');
    } else {
      const litres = v.tank[0].mul(Q.of(v.tank[1], 100)).mul(Q.of(v.tank[2], 100)).mul(1000);
      let t = 0;
      for (let filled = 0; litres.gt(filled); filled += v.flow) t++;
      if (!n(answers[0].text).eq(litres) || answers[1].text !== hoursMinutes(t)) p.push('tank');
    }
    return p;
  }
  // Higher: put the answer back into the forward calculation.
  if (v.level === 'foundational') {
    if (!n(answers[0].text).div(100).div(100).div(100).eq(v.m3)) p.push('m³ to cm³');
    if (!n(answers[1].text).mul(v.rug[0]).eq(v.rug[0] * v.rug[1])) p.push('rug width');
  } else if (v.level === 'core') {
    const seedG = Q.of(v.lawn[0], 100).mul(n(answers[0].text).div(100)).mul(v.rate);
    if (!seedG.eq(v.seedKg.mul(1000))) p.push('lawn width');
  } else {
    const litres = v.tank[0].mul(Q.of(v.tank[1], 100)).mul(n(answers[0].text).div(100)).mul(1000);
    if (!litres.div(v.flow).eq(tankLitres(v).div(v.flow))) p.push('depth');
  }
  return p;
}

