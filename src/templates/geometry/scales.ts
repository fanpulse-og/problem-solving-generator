import { defineTemplate, type MarkStep, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, int, money, reject } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on November 2022 1F Q14 (a map with scale 1 : 25 000; a road is
 * 6 cm long on the map: real length in km) and June 2022 2F Q16 (a building
 * drawn 12.4 cm by 9.4 cm; the real length is 62 m: real width). The stretch
 * question works with AREA, where the scale factor is squared.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  s: number; // scale 1 : s
  a: Q; // cm on the map / drawing
  b: Q; // foundational: real km to convert back; core/stretch: second drawn length
  price: number; // stretch: £ per hectare
  tier?: Tier;
  vol?: number; // H stretch: volume of the model, cm³
}

export default defineTemplate<V>({
  id: 'geom-scales',
  title: 'Maps and scale drawings',
  strand: 'Geometry & Measures',
  subtopic: 'Measures, time & money',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    const [name] = names(rng, 1);
    if (tier === 'H') return higher(rng, level, name);
    const base: V = { level, name, s: 0, a: Q.of(0), b: Q.of(0), price: 0 };
    if (level === 'foundational') {
      const s = rng.pick([10000, 20000, 25000, 50000, 100000]);
      const a = Q.of(rng.int(calc === 'calc' ? 15 : 2, calc === 'calc' ? 150 : 15), calc === 'calc' ? 10 : 1);
      const b = Q.of(rng.int(2, 30), 2); // km, in halves
      ensure(b.mul(100000).div(s).terminatesWithin(1), 'a map distance to 1 dp');
      ensure(!a.mul(s).div(100000).eq(b), 'two different distances');
      return { ...base, s, a, b };
    }
    if (level === 'core') {
      const s = rng.pick([100, 200, 250, 400, 500]);
      const a = Q.of(rng.int(60, 180), 10);
      const b = Q.of(rng.int(30, 120), 10);
      ensure(a.gt(b) && a.mul(s).div(100).terminatesWithin(2) && b.mul(s).div(100).terminatesWithin(2), 'tidy real lengths');
      return { ...base, s, a, b };
    }
    const s = rng.pick([2000, 2500, 5000, 10000]);
    const a = Q.of(rng.int(8, 30), 2);
    const b = Q.of(rng.int(6, 24), 2);
    const price = rng.step(8000, 25000, 500);
    const ha = a.mul(s).div(100).mul(b.mul(s).div(100)).div(10000);
    ensure(!a.eq(b) && ha.terminatesWithin(2) && ha.toNumber() >= 1 && ha.toNumber() <= 200 && ha.mul(price).isInt(), 'a sensible field');
    return { ...base, s, a, b, price };
  },

  validate(v) {
    return v.s > 0 ? [] : ['scale'];
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    if (v.level === 'foundational') {
      return {
        stem: [text(`A map has a scale of 1 : ${int(v.s)}`)],
        parts: [
          part('a', 2, text(`On the map, a road has a length of ${dec(v.a)} cm.`), text('Work out the length, in kilometres, of the real road.')),
          part('b', 2, text(`Two villages are ${dec(v.b)} km apart.`), text('How far apart, in centimetres, are the villages on the map?')),
        ],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`On a scale drawing, a building has length ${dec(v.a)} cm and width ${dec(v.b)} cm.`, `The real length of the building is ${dec(v.a.mul(v.s).div(100))} metres.`),
        parts: [single(3, text('Work out, in metres, the real width of the building.'))],
      };
    }
    return {
      stem: lines(`A map has a scale of 1 : ${int(v.s)}`, `On the map, a field is a rectangle ${dec(v.a)} cm by ${dec(v.b)} cm.`, `${v.name} wants to buy the field. The field costs ${money(v.price * 100)} per hectare.`, '1 hectare = 10 000 m²'),
      parts: [single(4, text('Work out the cost of the field.'))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v).map((t) => ({ text: t }));
    if (v.level === 'foundational') return [{ text: `${dec(v.a.mul(v.s).div(100000))} km` }, { text: `${dec(v.b.mul(100000).div(v.s))} cm` }];
    if (v.level === 'core') return [{ text: `${dec(v.b.mul(v.s).div(100))} m` }];
    return [{ text: money(hectares(v).mul(v.price * 100).toInt()) }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    if (v.level === 'foundational') {
      const cm = v.a.mul(v.s);
      return [
        [step('M1', `${dec(v.a)} ${TIMES} ${int(v.s)} = ${dec(cm)} cm`, `Every 1 cm on the map is ${int(v.s)} cm in real life.`), step('A1', `${dec(cm)} ${DIV} 100 ${DIV} 1000 = ${dec(cm.div(100000))} km`, 'cm to m: ÷ 100. m to km: ÷ 1000.')],
        [step('M1', `${dec(v.b)} km = ${dec(v.b.mul(100000))} cm`, 'Change the real distance to cm first.'), step('A1', `${dec(v.b.mul(100000))} ${DIV} ${int(v.s)} = ${dec(v.b.mul(100000).div(v.s))} cm`, 'Real to map: divide by the scale.')],
      ];
    }
    if (v.level === 'core') {
      const k = Q.of(v.s, 100);
      return [
        [
          step('M1', `${dec(v.a.mul(k))} ${DIV} ${dec(v.a)} = ${dec(k)}`, '1 cm on the drawing represents this many metres.'),
          step('M1', `${dec(v.b)} ${TIMES} ${dec(k)}`, 'Use the same scale for the width.'),
          step('A1', `${dec(v.b.mul(k))} m`, 'Check: the width should be shorter than the length, as on the drawing.'),
        ],
      ];
    }
    const L = v.a.mul(v.s).div(100);
    const W = v.b.mul(v.s).div(100);
    const ha = hectares(v);
    return [
      [
        step('P1', `${dec(v.a)} ${TIMES} ${int(v.s)} ${DIV} 100 = ${dec(L)} m, ${dec(v.b)} ${TIMES} ${int(v.s)} ${DIV} 100 = ${dec(W)} m`, 'Change each map length to a real length first (not the map area).'),
        step('P1', `${dec(L)} ${TIMES} ${dec(W)} = ${int(L.mul(W).toNumber())} m²`, 'Real area of the field.'),
        step('P1', `${int(L.mul(W).toNumber())} ${DIV} 10 000 = ${dec(ha)} hectares`, 'm² to hectares.'),
        step('A1', `${dec(ha)} ${TIMES} ${money(v.price * 100)} = ${money(ha.mul(v.price * 100).toInt())}`, `Scaling the map AREA by ${int(v.s)} instead of ${int(v.s)}² is the common mistake.`),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers.map((a) => a.text));
    const p: string[] = [];
    const num = (s: string) => Q.of(s.replace(/[£,\s]|km|cm|m$/g, '').replace(/ /g, ''));
    if (v.level === 'foundational') {
      // Convert back: km → cm → map cm must give the map length.
      if (!num(answers[0].text).mul(100000).div(v.s).eq(v.a)) p.push('road');
      if (!num(answers[1].text).mul(v.s).div(100000).eq(v.b)) p.push('villages');
      return p;
    }
    if (v.level === 'core') {
      // Ratios of lengths are the same on the drawing and in real life.
      const realL = v.a.mul(v.s).div(100);
      if (!num(answers[0].text).mul(v.a).eq(realL.mul(v.b))) p.push('width');
      return p;
    }
    // Area scale factor s², then cm² → hectares.
    const cm2 = v.a.mul(v.b).mul(v.s * v.s);
    const ha = cm2.div(10000).div(10000);
    const pounds = Q.of(answers[0].text.replace(/[£\s ]/g, ''));
    if (!pounds.eq(ha.mul(v.price))) p.push('cost');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? `H|${v.level}|${v.vol}|` : ''}${v.s}|${v.a}|${v.b}|${v.price}`,
});

function hectares(v: V): Q {
  return v.a.mul(v.s).div(100).mul(v.b.mul(v.s).div(100)).div(10000);
}

// ---------------------------------------------------------------- Higher versions
// H works with area and volume scale factors (Higher only), where KS3 and F scale lengths:
// a map area to a real area; a map area and real area to the scale (square root of the area
// factor); and a scale model, with the area factor k² one way and the volume factor k³ back.

const kmPerCm = (s: number) => Q.of(s, 100000);

function higher(rng: Rng, level: V['level'], name: string): V {
  const base: V = { level, tier: 'H', name, s: 0, a: Q.of(0), b: Q.of(0), price: 0 };
  if (level === 'foundational') {
    const s = rng.pick([10000, 20000, 25000, 50000]);
    return { ...base, s, a: Q.of(rng.int(4, 40)) };
  }
  if (level === 'core') {
    const s = rng.pick([10000, 20000, 25000, 40000, 50000]);
    const a = Q.of(rng.int(4, 30));
    return { ...base, s, a, b: a.mul(kmPerCm(s).pow(2)) };
  }
  for (let tries = 0; tries < 100; tries++) {
    const k = rng.pick([20, 25, 40, 50]);
    const a = Q.of(rng.step(100, 3000, 20)); // model floor area, cm²
    const real = a.mul(k * k).div(10000); // m²
    const vol = rng.step(200, 6000, 50); // model volume, cm³
    const realVol = Q.of(vol * k ** 3, 1000000);
    if (!real.isInt() || real.toNumber() < 50 || real.toNumber() > 20000 || !realVol.terminatesWithin(2) || realVol.toNumber() < 1) continue;
    return { ...base, s: k, a, b: real, vol };
  }
  return reject('no tidy model');
}

function renderH(v: V): QuestionContent {
  if (v.level === 'foundational') {
    return {
      stem: [text(`A map has a scale of 1 : ${int(v.s)}`)],
      parts: [
        part('a', 1, text('Write down the real distance, in kilometres, represented by 1 cm on the map.')),
        part('b', 2, text(`On the map, a lake has an area of ${dec(v.a)} cm²`), text('Work out the real area of the lake in km².')),
      ],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(`On a map, a forest has an area of ${dec(v.a)} cm²`, `The real area of the forest is ${dec(v.b)} km²`),
      parts: [single(4, text('Work out the scale of the map.'), text('Give your answer in the form 1 : $n$'))],
    };
  }
  return {
    stem: lines(`${v.name} makes a model of a building to a scale of 1 : ${v.s}`, 'The model is mathematically similar to the real building.'),
    parts: [
      part('a', 3, text(`The real building has a floor area of ${dec(v.b)} m²`), text('Work out the floor area of the model in cm².')),
      part('b', 2, text(`The volume of the model is ${int(v.vol!)} cm³`), text('Work out the volume of the real building in m³.')),
    ],
  };
}

function answerH(v: V): string[] {
  const k = kmPerCm(v.s);
  if (v.level === 'foundational') return [`${dec(k)} km`, `${dec(v.a.mul(k).mul(k))} km²`];
  if (v.level === 'core') return [`1 : ${int(v.s)}`];
  return [`${dec(v.a)} cm²`, `${dec(Q.of(v.vol! * v.s ** 3, 1000000))} m³`];
}

function schemeH(v: V): MarkStep[][] {
  const k = kmPerCm(v.s);
  if (v.level === 'foundational') {
    return [
      [step('B1', `${int(v.s)} cm = ${dec(Q.of(v.s, 100))} m = ${dec(k)} km`, 'cm to m: ÷ 100. m to km: ÷ 1000.')],
      [step('M1', `1 cm² represents ${dec(k)} ${TIMES} ${dec(k)} = ${dec(k.mul(k))} km²`, 'Areas scale by the square of the length scale.'), step('A1', `${dec(v.a)} ${TIMES} ${dec(k.mul(k))} = ${dec(v.a.mul(k).mul(k))} km²`, 'Multiplying by the length scale only once is the common mistake.')],
    ];
  }
  if (v.level === 'core') {
    return [
      [
        step('M1', `${dec(v.b)} ${DIV} ${dec(v.a)} = ${dec(k.mul(k))}, so 1 cm² represents ${dec(k.mul(k))} km²`, 'Real area ÷ map area gives the area each cm² stands for.'),
        step('M1', `$\\sqrt{${dec(k.mul(k))}}$ = ${dec(k)}, so 1 cm represents ${dec(k)} km`, 'The length scale is the square root of the area scale.'),
        step('M1', `${dec(k)} km = ${int(v.s)} cm`, 'Use the same units on both sides of the ratio: 1 km = 100 000 cm.'),
        step('A1', `1 : ${int(v.s)}`, 'A map scale has no units.'),
      ],
    ];
  }
  const m2 = v.b.div(v.s * v.s);
  const cm3 = v.vol! * v.s ** 3;
  return [
    [
      step('M1', `Area scale factor = ${v.s}² = ${int(v.s * v.s)}`, 'Areas scale by the square of the length scale factor.'),
      step('M1', `${dec(v.b)} ${DIV} ${int(v.s * v.s)} = ${dec(m2)} m²`, 'The model is smaller, so divide.'),
      step('A1', `${dec(m2)} ${TIMES} 10 000 = ${dec(v.a)} cm²`, '1 m² = 100 cm × 100 cm = 10 000 cm².'),
    ],
    [
      step('M1', `${int(v.vol!)} ${TIMES} ${v.s}³ = ${int(v.vol!)} ${TIMES} ${int(v.s ** 3)} = ${int(cm3)} cm³`, 'Volumes scale by the cube of the length scale factor.'),
      step('A1', `${int(cm3)} ${DIV} 1 000 000 = ${dec(Q.of(cm3, 1000000))} m³`, '1 m³ = 100 × 100 × 100 = 1 000 000 cm³.'),
    ],
  ];
}

function checkH(v: V, ans: string[]): string[] {
  const num = (t: string) => Q.of(t.replace(/[  ]/g, '').match(/\d+(\.\d+)?/)![0]);
  const p: string[] = [];
  if (v.level === 'foundational') {
    // Work in cm: the real area in cm² is the map area × s², then cm² → km² (÷ 10¹⁰).
    if (!num(ans[0]).mul(100000).eq(v.s)) p.push('1 cm');
    if (!num(ans[1]).mul(10 ** 10).eq(v.a.mul(v.s * v.s))) p.push('area');
    return p;
  }
  if (v.level === 'core') {
    // Try every scale 1 : n in steps of 100 for the one that gives the real area.
    let found = 0;
    for (let n = 100; n <= 200000; n += 100) if (v.a.mul(n * n).eq(v.b.mul(10 ** 10))) found = n;
    if (num(ans[0].replace(/^1 : /, '')).toInt() !== found) p.push('scale');
    return p;
  }
  // Enlarge the model back: model cm² × s² must be the real floor area in cm²; volume via m → cm lengths.
  if (!num(ans[0]).mul(v.s * v.s).eq(v.b.mul(10000))) p.push('model area');
  const side = Q.of(v.s, 100); // 1 cm on the model is this many m
  if (!num(ans[1]).eq(side.pow(3).mul(v.vol!))) p.push('real volume');
  return p;
}
