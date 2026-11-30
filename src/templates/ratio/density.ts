import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, roundFloatDp, roundFloatSf } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 24 2F Q18 / 2H Q4 (two solids melted into one: density of
 * the new solid) and Set 22 2F Q24 (cylinder, diameter, mass in kg: density
 * in g/cm³). Stretch identifies the metal from a table of densities.
 *
 * Tiers ask different questions:
 * - KS3 uses cuboids only (no π): find a mass from the density (Practice),
 *   combine a cuboid with another solid (Apply), identify the metal (Extend).
 * - F finds a density, combines a cylinder with another solid, and identifies
 *   the metal of a cylinder.
 * - H works backwards: a missing length from the mass in kg (Practice), the
 *   volume of one solid from the density of the mixture (Apply), and a hollow
 *   pipe to identify (Extend).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** H Apply: the stated density of the melted solid C. */
  dC: Q;
  /** H Extend: inner diameter of the pipe (outer is `diameter`). */
  inner: number;
  // foundational: cuboid
  dims: [number, number, number];
  material: string; // foundational
  density: Q; // g/cm³ of the cuboid (foundational) or true metal (stretch)
  // core: cylinder A + solid B
  r: number;
  h: number;
  massA: number; // g
  massB: number; // g
  volB: number; // cm³
  // stretch
  diameter: number;
  massKg: Q;
}

const METALS: [string, Q][] = [
  ['aluminium', Q.of('2.7')],
  ['zinc', Q.of('7.1')],
  ['iron', Q.of('7.9')],
  ['copper', Q.of('9')],
  ['silver', Q.of('10.5')],
  ['lead', Q.of('11.3')],
  ['gold', Q.of('19.3')],
];
// Each material with a realistic density in g/cm³.
const CUBOID_MATERIALS: [string, string][] = [
  ['pine wood', '0.45'],
  ['oak wood', '0.75'],
  ['plastic', '1.2'],
  ['glass', '2.5'],
  ['aluminium', '2.7'],
  ['iron', '7.9'],
];

const cylVol = (r: number, h: number) => Math.PI * r * r * h;
const coreDensity = (v: V) => (v.massA + v.massB) / (cylVol(v.r, v.h) + v.volB);
const stretchDensity = (v: V) => (v.massKg.toNumber() * 1000) / cylVol(v.diameter / 2, v.h);

export default defineTemplate<V>({
  id: 'ratio-density',
  title: 'Density problems',
  strand: 'Ratio & Proportion',
  subtopic: 'Compound measures & best buys',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  styleByLevel: { stretch: 'decide' },
  calculator: 'calc',

  generate({ rng, level, tier }) {
    if (tier === 'KS3') return ks3(rng, level);
    if (tier === 'H') return higher(rng, level);
    const base: V = { level, tier, dC: Q.of(0), inner: 0, dims: [0, 0, 0], material: '', density: Q.of(0), r: 0, h: 0, massA: 0, massB: 0, volB: 0, diameter: 0, massKg: Q.of(0) };
    if (level === 'foundational') {
      const dims: [number, number, number] = [rng.int(2, 20), rng.int(2, 15), rng.int(2, 12)];
      const [material, d] = rng.pick(CUBOID_MATERIALS);
      const density = Q.of(d);
      ensure(density.mul(dims[0] * dims[1] * dims[2]).isInt(), 'whole-gram mass');
      return { ...base, dims, density, material };
    }
    if (level === 'core') {
      const r = rng.int(2, 6);
      const h = rng.int(3, 12);
      const [dA, dB] = rng.sample(METALS, 2).map((m) => m[1].toNumber());
      const massA = Math.round(dA * cylVol(r, h) / 10) * 10;
      const volB = rng.step(100, 800, 25);
      const massB = Math.round((dB * volB) / 5) * 5;
      const v = { ...base, r, h, massA, massB, volB };
      ensure(!roundFloatDp(coreDensity(v), 1).endsWith('.0'), 'avoid answers like 8.0');
      return v;
    }
    const [, d] = rng.pick(METALS);
    const diameter = rng.int(4, 16);
    const h = rng.int(2, 12);
    const massKg = Q.of(Math.round(d.toNumber() * cylVol(diameter / 2, h) / 10), 100);
    ensure(massKg.gt(Q.of(1, 10)), 'heavy enough to measure');
    const v = { ...base, diameter, h, massKg, density: d };
    // The computed density must clearly match this metal and no other.
    const got = stretchDensity(v);
    const nearest = METALS.reduce((a, b) => (Math.abs(b[1].toNumber() - got) < Math.abs(a[1].toNumber() - got) ? b : a));
    ensure(nearest[1].eq(d) && Math.abs(got - d.toNumber()) < 0.05, 'must identify the metal');
    roundFloatSf(got, 3);
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.level === 'core' && (v.massA <= 0 || v.massB <= 0)) p.push('masses positive');
    return p;
  },

  render(v) {
    if (v.tier === 'KS3') return ks3Render(v);
    if (v.tier === 'H') return higherRender(v);
    if (v.level === 'foundational') {
      const [l, w, hh] = v.dims;
      const mass = v.density.mul(l * w * hh);
      return {
        stem: lines(`A solid block of ${v.material} is in the shape of a cuboid.`, `The cuboid measures ${l} cm by ${w} cm by ${hh} cm.`, `The mass of the block is ${dec(mass)} g`),
        parts: [part('a', 2, text('Work out the volume of the block.')), part('b', 2, text('Work out the density of the block.'), text('Give the units of your answer.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(
          'Solid A and solid B are made from two different metals.',
          `Solid A is a cylinder with radius ${v.r} cm and height ${v.h} cm.`,
          `Solid A has a mass of ${int(v.massA)} g`,
          `Solid B has a mass of ${int(v.massB)} g`,
          `Solid B has a volume of ${v.volB} cm³`,
          'All of the metal from solid A and solid B is melted down to make a uniform solid C.',
          'There is no change to the total mass or the total volume.',
        ),
        parts: [single(3, text('Work out the density of solid C.'), text('Give your answer correct to one decimal place.'))],
      };
    }
    return {
      stem: [
        ...lines('A solid cylinder is made from one of the metals in the table.', `The cylinder has diameter ${v.diameter} cm and height ${v.h} cm.`, `The mass of the cylinder is ${dec(v.massKg)} kg`),
        table({ header: ['Metal', ...METALS.map((m) => m[0])], rows: [['Density (g/cm³)', ...METALS.map((m) => dec(m[1]))]], rowHeaders: true }),
      ],
      parts: [single(4, text('Which metal is the cylinder made from?'), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    if (v.tier === 'KS3') return ks3Answer(v);
    if (v.tier === 'H') return higherAnswer(v);
    if (v.level === 'foundational') {
      const vol = v.dims[0] * v.dims[1] * v.dims[2];
      return [{ text: `${int(vol)} cm³` }, { text: `${dec(v.density)} g/cm³` }];
    }
    if (v.level === 'core') return [{ text: `${roundFloatDp(coreDensity(v), 1)} g/cm³` }];
    const name = METALS.find((m) => m[1].eq(v.density))![0];
    return [{ text: `${name[0].toUpperCase()}${name.slice(1)} (density ${roundFloatSf(stretchDensity(v), 3)} g/cm³)` }];
  },

  markScheme(v) {
    if (v.tier === 'KS3') return ks3Scheme(v);
    if (v.tier === 'H') return higherScheme(v);
    if (v.level === 'foundational') {
      const [l, w, hh] = v.dims;
      const vol = l * w * hh;
      const mass = v.density.mul(vol);
      return [
        [step('M1', `${l} ${TIMES} ${w} ${TIMES} ${hh}`, 'Volume of a cuboid = length × width × height.'), step('A1', `= ${int(vol)} cm³`, 'cm × cm × cm gives cm³.')],
        [step('M1', `${dec(mass)} ${DIV} ${int(vol)}`, 'Density = mass ÷ volume.'), step('A1', `= ${dec(v.density)} g/cm³`, 'Grams ÷ cm³ gives g/cm³.')],
      ];
    }
    if (v.level === 'core') {
      const va = cylVol(v.r, v.h);
      return [
        [
          step('P1', `Volume of A = π ${TIMES} ${v.r}² ${TIMES} ${v.h} = ${trunc(va)} cm³`, 'Volume of a cylinder = πr²h.'),
          step('P1', `(${int(v.massA)} + ${int(v.massB)}) ${DIV} (${trunc(va)} + ${v.volB})`, 'Total mass ÷ total volume. You can’t just average the two densities.'),
          step('A1', `${roundFloatDp(coreDensity(v), 1)} g/cm³`, 'Round to 1 decimal place at the end.'),
        ],
      ];
    }
    const r = v.diameter / 2;
    const vol = cylVol(r, v.h);
    const name = METALS.find((m) => m[1].eq(v.density))![0];
    return [
      [
        step('P1', `radius = ${v.diameter} ${DIV} 2 = ${r} cm, volume = π ${TIMES} ${r}² ${TIMES} ${v.h} = ${trunc(vol)} cm³`, 'Halve the diameter first.'),
        step('P1', `${dec(v.massKg)} kg = ${dec(v.massKg.mul(1000))} g`, 'The densities are in g/cm³, so change kg to g.'),
        step('P1', `${dec(v.massKg.mul(1000))} ${DIV} ${trunc(vol)} = ${trunc(stretchDensity(v))} g/cm³`, 'Density = mass ÷ volume.'),
        step('C1', `${trunc(stretchDensity(v))} is closest to ${dec(v.density)}, so ${name}`, 'Compare with the table and name the metal.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier !== 'F') return tierCheck(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      const [l, w, hh] = v.dims;
      // Mass ÷ density must give back the volume.
      if (!v.density.mul(l * w * hh).div(v.density).eq(l * w * hh)) p.push('volume');
      return p;
    }
    if (v.level === 'core') {
      const d = (v.massA + v.massB) / ((v.r * v.r * v.h * 355) / 113 + v.volB); // π ≈ 355/113 (error < 3e-7)
      if (Math.abs(parseFloat(answers[0].text) - d) > 0.051) p.push(`density ${answers[0].text} vs ${d}`);
      return p;
    }
    const d = (v.massKg.toNumber() * 1000 * 4) / (Math.PI * v.diameter * v.diameter * v.h);
    const best = METALS.map(([n, x]) => [n, Math.abs(x.toNumber() - d)] as const).sort((a, b) => a[1] - b[1]);
    if (!answers[0].text.toLowerCase().startsWith(best[0][0])) p.push('wrong metal');
    if (best[1][1] < 0.3) p.push('two metals too close to tell apart');
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.dims}|${v.density}|${v.r}|${v.h}|${v.massA}|${v.massB}|${v.volB}|${v.diameter}|${v.massKg}|${v.dC}|${v.inner}`,
});

const trunc = (x: number) => `${(Math.floor(x * 100) / 100).toFixed(2)}…`;
const cap = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}`;
const blank = (level: V['level'], tier: Tier): V => ({ level, tier, dC: Q.of(0), inner: 0, dims: [0, 0, 0], material: '', density: Q.of(0), r: 0, h: 0, massA: 0, massB: 0, volB: 0, diameter: 0, massKg: Q.of(0) });
const metalTable = () => table({ header: ['Metal', ...METALS.map((m) => m[0])], rows: [['Density (g/cm³)', ...METALS.map((m) => dec(m[1]))]], rowHeaders: true });
/** The metal whose density is nearest, and how far the next nearest is. */
function nearest(d: number): { name: string; dens: Q; gap: number } {
  const byGap = METALS.map(([name, dens]) => ({ name, dens, off: Math.abs(dens.toNumber() - d) })).sort((a, b) => a.off - b.off);
  return { name: byGap[0].name, dens: byGap[0].dens, gap: byGap[1].off };
}
const cuboidVol = (v: V) => v.dims[0] * v.dims[1] * v.dims[2];
const pipeVol = (v: V) => (Math.PI * (v.diameter ** 2 - v.inner ** 2) * v.h) / 4;
/** H Apply: volume of B from the stated density of C. */
const volBFromC = (v: V) => (v.massA + v.massB) / v.dC.toNumber() - cylVol(v.r, v.h);

// ---------------------------------------------------------------- KS3: cuboids, no π

function ks3(rng: Rng, level: V['level']): V {
  const v = blank(level, 'KS3');
  if (level === 'foundational') {
    v.dims = [rng.int(2, 20), rng.int(2, 15), rng.int(2, 12)];
    const [material, d] = rng.pick(CUBOID_MATERIALS);
    v.material = material;
    v.density = Q.of(d);
    ensure(v.density.mul(cuboidVol(v)).isInt(), 'whole-gram mass');
    return v;
  }
  if (level === 'core') {
    // A: a cuboid of one metal; B: another metal, given by its mass and volume.
    v.dims = [rng.int(3, 12), rng.int(2, 10), rng.int(2, 8)];
    const [dA, dB] = rng.sample(METALS, 2).map((m) => m[1].toNumber());
    v.massA = Math.round((dA * cuboidVol(v)) / 10) * 10;
    v.volB = rng.step(50, 600, 25);
    v.massB = Math.round((dB * v.volB) / 5) * 5;
    ensure(!roundFloatDp((v.massA + v.massB) / (cuboidVol(v) + v.volB), 1).endsWith('.0'), 'avoid answers like 8.0');
    return v;
  }
  const [, d] = rng.pick(METALS);
  v.dims = [rng.int(3, 15), rng.int(2, 10), rng.int(2, 8)];
  v.density = d;
  v.massKg = Q.of(Math.round((d.toNumber() * cuboidVol(v)) / 10), 100);
  ensure(v.massKg.gt(Q.of(1, 10)), 'heavy enough to measure');
  const got = v.massKg.toNumber() * 1000 / cuboidVol(v);
  const n = nearest(got);
  ensure(n.dens.eq(d) && Math.abs(got - d.toNumber()) < 0.05 && n.gap > 0.3, 'must identify the metal');
  roundFloatSf(got, 3);
  return v;
}

function ks3Render(v: V) {
  const [l, w, hh] = v.dims;
  if (v.level === 'foundational') {
    return {
      stem: lines(`A solid block of ${v.material} is in the shape of a cuboid.`, `The cuboid measures ${l} cm by ${w} cm by ${hh} cm.`, `The density of ${v.material} is ${dec(v.density)} g/cm³`),
      parts: [part('a', 2, text('Work out the volume of the block.')), part('b', 2, text('Work out the mass of the block.'), text('Give the units of your answer.'))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(
        'Block A and block B are made from two different metals.',
        `Block A is a cuboid measuring ${l} cm by ${w} cm by ${hh} cm.`,
        `Block A has a mass of ${int(v.massA)} g`,
        `Block B has a mass of ${int(v.massB)} g and a volume of ${v.volB} cm³`,
        'Both blocks are melted down and mixed to make a new block, C.',
        'There is no change to the total mass or the total volume.',
      ),
      parts: [part('a', 1, text('Work out the volume of block A.')), part('b', 3, text('Work out the density of block C.'), text('Give your answer correct to one decimal place.'))],
    };
  }
  return {
    stem: [...lines('A solid block in the shape of a cuboid is made from one of the metals in the table.', `The block measures ${l} cm by ${w} cm by ${hh} cm.`, `The mass of the block is ${dec(v.massKg)} kg`), metalTable()],
    parts: [single(4, text('Which metal is the block made from?'), text('You must show how you get your answer.'))],
  };
}

function ks3Answer(v: V) {
  const vol = cuboidVol(v);
  if (v.level === 'foundational') return [{ text: `${int(vol)} cm³` }, { text: `${dec(v.density.mul(vol))} g` }];
  if (v.level === 'core') return [{ text: `${int(vol)} cm³` }, { text: `${roundFloatDp((v.massA + v.massB) / (vol + v.volB), 1)} g/cm³` }];
  const d = (v.massKg.toNumber() * 1000) / vol;
  return [{ text: `${cap(nearest(d).name)} (density ${roundFloatSf(d, 3)} g/cm³)` }];
}

function ks3Scheme(v: V) {
  const [l, w, hh] = v.dims;
  const vol = cuboidVol(v);
  const volSteps = [step('M1', `${l} ${TIMES} ${w} ${TIMES} ${hh}`, 'Volume of a cuboid = length × width × height.'), step('A1', `= ${int(vol)} cm³`, 'cm × cm × cm gives cm³.')];
  if (v.level === 'foundational') {
    return [volSteps, [step('M1', `${dec(v.density)} ${TIMES} ${int(vol)}`, 'Mass = density × volume: each cm³ has a mass of ' + `${dec(v.density)} g.`), step('A1', `= ${dec(v.density.mul(vol))} g`, 'g/cm³ × cm³ gives g.')]];
  }
  if (v.level === 'core') {
    const d = (v.massA + v.massB) / (vol + v.volB);
    return [
      [step('B1', `${l} ${TIMES} ${w} ${TIMES} ${hh} = ${int(vol)} cm³`, 'Volume of a cuboid = length × width × height.')],
      [
        step('P1', `${int(v.massA)} + ${int(v.massB)} = ${int(v.massA + v.massB)} g`, 'Total mass of block C.'),
        step('P1', `${int(vol)} + ${v.volB} = ${int(vol + v.volB)} cm³, ${int(v.massA + v.massB)} ${DIV} ${int(vol + v.volB)}`, 'Density = total mass ÷ total volume. You can’t just average the two densities.'),
        step('A1', `${roundFloatDp(d, 1)} g/cm³`, `${trunc(d)} rounds to ${roundFloatDp(d, 1)}`),
      ],
    ];
  }
  const g = v.massKg.mul(1000);
  const d = g.toNumber() / vol;
  const n = nearest(d);
  return [
    [
      step('P1', `${l} ${TIMES} ${w} ${TIMES} ${hh} = ${int(vol)} cm³`, 'Volume of the block.'),
      step('P1', `${dec(v.massKg)} kg = ${dec(g)} g`, 'The densities are in g/cm³, so change kg to g.'),
      step('P1', `${dec(g)} ${DIV} ${int(vol)} = ${g.div(vol).terminatesWithin(2) ? dec(g.div(vol)) : trunc(d)} g/cm³`, 'Density = mass ÷ volume.'),
      step('C1', `Closest to ${dec(n.dens)}, so ${n.name}`, 'Compare with the table and name the metal.'),
    ],
  ];
}

// ---------------------------------------------------------------- Higher: working backwards

function higher(rng: Rng, level: V['level']): V {
  const v = blank(level, 'H');
  if (level === 'foundational') {
    // Find the height of a block from its mass in kg, its density and two lengths.
    v.dims = [rng.int(5, 30), rng.int(4, 20), rng.int(2, 15)];
    const [material, d] = rng.pick(CUBOID_MATERIALS);
    v.material = material;
    v.density = Q.of(d);
    v.massKg = v.density.mul(cuboidVol(v)).div(1000);
    ensure(v.massKg.gt(Q.of(1, 5)) && v.massKg.terminatesWithin(3), 'a mass in kg to at most 3 decimal places');
    return v;
  }
  if (level === 'core') {
    // Solid C's density is given; find the volume of solid B.
    v.r = rng.int(2, 6);
    v.h = rng.int(3, 12);
    const [dA, dB] = rng.sample(METALS, 2).map((m) => m[1].toNumber());
    v.massA = Math.round((dA * cylVol(v.r, v.h)) / 10) * 10;
    const trueVolB = rng.step(100, 800, 25);
    v.massB = Math.round((dB * trueVolB) / 5) * 5;
    v.dC = Q.of(roundFloatDp((v.massA + v.massB) / (cylVol(v.r, v.h) + trueVolB), 1));
    const vb = volBFromC(v);
    ensure(vb > 60, 'a sensible volume for B');
    ensure(!/\.0$/.test(roundFloatSf(vb, 3)) && !/^\d{3}0$/.test(roundFloatSf(vb, 3).replace(/\s/g, '')), 'a tidy 3 s.f. answer');
    return v;
  }
  // A hollow pipe of one of the metals.
  const [, d] = rng.pick(METALS);
  v.diameter = rng.int(5, 16);
  v.inner = v.diameter - 2 * rng.int(1, Math.min(3, Math.floor((v.diameter - 2) / 2)));
  v.h = rng.step(10, 60, 5);
  v.density = d;
  v.massKg = Q.of(Math.round((d.toNumber() * pipeVol(v)) / 10), 100);
  ensure(v.inner >= 2 && v.massKg.gt(Q.of(1, 5)), 'a real pipe');
  const got = (v.massKg.toNumber() * 1000) / pipeVol(v);
  const n = nearest(got);
  ensure(n.dens.eq(d) && Math.abs(got - d.toNumber()) < 0.05 && n.gap > 0.3, 'must identify the metal');
  roundFloatSf(got, 3);
  return v;
}

function higherRender(v: V) {
  const [l, w] = v.dims;
  if (v.level === 'foundational') {
    return {
      stem: lines(`A solid block of ${v.material} is in the shape of a cuboid.`, `The block is ${l} cm long and ${w} cm wide.`, `The mass of the block is ${dec(v.massKg)} kg`, `The density of ${v.material} is ${dec(v.density)} g/cm³`),
      parts: [single(4, text('Work out the height of the block.'))],
    };
  }
  if (v.level === 'core') {
    return {
      stem: lines(
        'Solid A and solid B are made from two different metals.',
        `Solid A is a cylinder with radius ${v.r} cm and height ${v.h} cm.`,
        `Solid A has a mass of ${int(v.massA)} g`,
        `Solid B has a mass of ${int(v.massB)} g`,
        'All of the metal from solid A and solid B is melted down to make a uniform solid C.',
        'There is no change to the total mass or the total volume.',
        `The density of solid C is ${dec(v.dC)} g/cm³`,
      ),
      parts: [single(4, text('Work out the volume of solid B.'), text('Give your answer correct to 3 significant figures.'))],
    };
  }
  return {
    stem: [
      ...lines('A metal pipe is in the shape of a hollow cylinder.', 'It is made from one of the metals in the table.', `The pipe has outer diameter ${v.diameter} cm and inner diameter ${v.inner} cm.`, `The pipe is ${v.h} cm long and has a mass of ${dec(v.massKg)} kg`),
      metalTable(),
    ],
    parts: [single(5, text('Which metal is the pipe made from?'), text('You must show how you get your answer.'))],
  };
}

function higherAnswer(v: V) {
  if (v.level === 'foundational') return [{ text: `${v.dims[2]} cm` }];
  if (v.level === 'core') return [{ text: `${roundFloatSf(volBFromC(v), 3)} cm³` }];
  const d = (v.massKg.toNumber() * 1000) / pipeVol(v);
  return [{ text: `${cap(nearest(d).name)} (density ${roundFloatSf(d, 3)} g/cm³)` }];
}

function higherScheme(v: V) {
  if (v.level === 'foundational') {
    const [l, w, hh] = v.dims;
    const g = v.massKg.mul(1000);
    const vol = g.div(v.density);
    return [
      [
        step('B1', `${dec(v.massKg)} kg = ${dec(g)} g`, 'The density is in g/cm³, so work in grams.'),
        step('P1', `${dec(g)} ${DIV} ${dec(v.density)} = ${dec(vol)} cm³`, 'Volume = mass ÷ density.'),
        step('P1', `${dec(vol)} ${DIV} (${l} ${TIMES} ${w}) = ${dec(vol)} ${DIV} ${l * w}`, 'Volume = length × width × height, so divide by the area of the base.'),
        step('A1', `${hh} cm`, `Check: ${l} × ${w} × ${hh} × ${dec(v.density)} = ${dec(g)} g.`),
      ],
    ];
  }
  if (v.level === 'core') {
    const va = cylVol(v.r, v.h);
    const total = (v.massA + v.massB) / v.dC.toNumber();
    return [
      [
        step('P1', `Volume of A = π ${TIMES} ${v.r}² ${TIMES} ${v.h} = ${trunc(va)} cm³`, 'Volume of a cylinder = πr²h.'),
        step('P1', `${int(v.massA)} + ${int(v.massB)} = ${int(v.massA + v.massB)} g, ${int(v.massA + v.massB)} ${DIV} ${dec(v.dC)} = ${trunc(total)} cm³`, 'Volume of C = total mass ÷ density of C.'),
        step('P1', `${trunc(total)} ${MINUS} ${trunc(va)}`, 'C is made from A and B, so take away the volume of A.'),
        step('A1', `${roundFloatSf(volBFromC(v), 3)} cm³`, 'Round to 3 significant figures at the end.'),
      ],
    ];
  }
  const [R, r] = [v.diameter / 2, v.inner / 2];
  const area = Math.PI * (R * R - r * r);
  const vol = pipeVol(v);
  const g = v.massKg.mul(1000);
  const d = g.toNumber() / vol;
  const n = nearest(d);
  return [
    [
      step('P1', `Radii: ${v.diameter} ${DIV} 2 = ${R} cm and ${v.inner} ${DIV} 2 = ${r} cm`, 'Halve each diameter.'),
      step('P1', `π ${TIMES} ${R}² ${MINUS} π ${TIMES} ${r}² = ${trunc(area)} cm²`, 'The end of the pipe is a ring: the big circle minus the hole.'),
      step('P1', `${trunc(area)} ${TIMES} ${v.h} = ${trunc(vol)} cm³, ${dec(v.massKg)} kg = ${dec(g)} g`, 'Volume of metal = area of the ring × length. Change kg to g.'),
      step('P1', `${dec(g)} ${DIV} ${trunc(vol)} = ${trunc(d)} g/cm³`, 'Density = mass ÷ volume.'),
      step('C1', `Closest to ${dec(n.dens)}, so ${n.name}`, 'Compare with the table and name the metal.'),
    ],
  ];
}

function tierCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (s: string) => parseFloat(s.replace(/\s/g, ''));
  if (v.level === 'stretch') {
    // Density from the mass per unit volume, with the pipe as outer cylinder minus the hole.
    const vol = v.tier === 'KS3' ? v.dims.reduce((a, b) => a * b, 1) : Math.PI * (v.diameter / 2) ** 2 * v.h - Math.PI * (v.inner / 2) ** 2 * v.h;
    const d = (v.massKg.toNumber() * 1000) / vol;
    const sorted = METALS.map(([n, x]) => [n, Math.abs(x.toNumber() - d)] as const).sort((a, b) => a[1] - b[1]);
    if (!answers[0].text.toLowerCase().startsWith(sorted[0][0])) p.push('wrong metal');
    if (sorted[1][1] < 0.3) p.push('two metals too close to tell apart');
    return p;
  }
  if (v.tier === 'KS3') {
    const vol = v.dims[0] * v.dims[1] * v.dims[2];
    if (num(answers[0].text) !== vol) p.push('volume');
    if (v.level === 'foundational' && !Q.of(answers[1].text.replace(/[\s g]/g, '')).div(vol).eq(v.density)) p.push('mass');
    if (v.level === 'core' && Math.abs(num(answers[1].text) * (vol + v.volB) - (v.massA + v.massB)) > 0.051 * (vol + v.volB)) p.push('density');
    return p;
  }
  if (v.level === 'foundational') {
    // The shown height rebuilds the stated mass.
    const h = Q.of(answers[0].text.replace(' cm', ''));
    if (!h.mul(v.dims[0] * v.dims[1]).mul(v.density).eq(v.massKg.mul(1000))) p.push('height');
    return p;
  }
  // Put B's volume back: mass of C = density × (vol A + vol B), to within half a unit in the 3rd s.f. of B.
  const vb = num(answers[0].text);
  const halfUnit = 0.5 * 10 ** (Math.floor(Math.log10(vb)) - 2);
  const massBack = v.dC.toNumber() * ((v.r * v.r * v.h * 355) / 113 + vb);
  if (Math.abs(massBack - (v.massA + v.massB)) > v.dC.toNumber() * halfUnit + 1e-6) p.push(`volume of B ${vb}`);
  return p;
}

