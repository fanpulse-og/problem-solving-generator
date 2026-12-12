import { defineTemplate, type Tier } from '../../engine/types';
import { lines, part, single, step, text, DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, int, roundFloatDp } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import type { Rng } from '../../engine/rng';

/**
 * Modelled on Set 23 2F Q16 (water flows into a cuboid tank at 4 litres a
 * minute: how long to fill it?), Set 22 2H Q12 (water from a full cylinder is
 * poured into a cuboid: how deep?) and Set 24 2H Q15 (a metal sphere is melted
 * down to make cones: how many?). π cancels in the stretch question, so the
 * count is exact.
 *
 * Tiers ask different questions:
 * - KS3 is scaffolded: litres first, then the time (Practice); the cylinder's
 *   volume, then the depth (Apply); one cup's volume, the number of cups and
 *   the water left over (Extend).
 * - F is the paper version of each.
 * - H works backwards: the tank's height from the time it takes to fill
 *   (Practice) and a cylinder's radius from the depth of water in it (Apply);
 *   Extend melts a sphere into cones.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  dims: [number, number, number]; // cuboid l, w, h (cm)
  rate: number; // foundational: litres per minute
  r: number; // cylinder / sphere radius (cm)
  h: number; // cylinder height / cone height (cm)
  R: number; // stretch H: cone radius
  D: number; // core H: depth of the water in the cylinder (cm)
}

const fillSeconds = (v: V) => Q.of(v.dims[0] * v.dims[1] * v.dims[2] * 60, 1000 * v.rate);
/** Cut (not round) to dp places, for working shown with “…”. */
const tr = (x: number, dp: number) => (Math.floor(x * 10 ** dp) / 10 ** dp).toFixed(dp);
const cylVol = (r: number, h: number) => Math.PI * r * r * h;
const MINUS_ = '−';

export default defineTemplate<V>({
  id: 'geom-volume',
  title: 'Volume problems: tanks, cylinders, spheres and cones',
  strand: 'Geometry & Measures',
  subtopic: 'Volume & surface area',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  calculator: 'calc',

  generate({ rng, level, tier }) {
    const [name] = names(rng, 1);
    const base: V = { level, tier, name, dims: [0, 0, 0], rate: 0, r: 0, h: 0, R: 0, D: 0 };
    if (level === 'foundational') {
      const dims: [number, number, number] = [rng.step(40, 120, 10), rng.step(30, 80, 10), rng.step(30, 80, 10)];
      const rate = rng.pick([2, 3, 4, 5, 6, 8, 12, 15]);
      const v = { ...base, dims, rate };
      const secs = fillSeconds(v);
      ensure(secs.isInt() && secs.toInt() % 30 === 0, 'a whole number of half-minutes');
      ensure(secs.toInt() >= 5 * 60 && secs.toInt() <= 90 * 60, 'a sensible time');
      return v;
    }
    if (level === 'core' && tier === 'H') return higherCore(rng, base);
    if (level === 'core') {
      const r = rng.int(3, 12);
      const h = rng.int(10, 30);
      const dims: [number, number, number] = [rng.step(20, 60, 5), rng.step(15, 40, 5), 0];
      const depth = cylVol(r, h) / (dims[0] * dims[1]);
      dims[2] = Math.ceil(depth + rng.int(3, 15));
      ensure(depth >= 1.5 && depth <= 40, 'a measurable depth');
      roundFloatDp(depth, 1); // rejects values on a rounding boundary
      ensure(!/\.0$/.test(roundFloatDp(depth, 1)), 'no trailing zero');
      if (tier === 'KS3') ensure(!/\.0$/.test(roundFloatDp(cylVol(r, h), 1)), 'no trailing zero in part (a)');
      return { ...base, r, h, dims };
    }
    if (tier === 'H') {
      // Sphere radius r → cones of radius R and height h: number = 4r³ / (R²h).
      const r = rng.int(5, 15);
      const R = rng.int(2, 6);
      const h = rng.int(4, 15);
      const n = Q.of(4 * r ** 3, R * R * h);
      ensure(n.toNumber() >= 5 && n.toNumber() <= 200, 'a sensible number of cones');
      const fr = n.toNumber() - Math.floor(n.toNumber());
      ensure(fr > 0.03 && fr < 0.97, 'not nearly a whole number');
      return { ...base, r, R, h };
    }
    // F/KS3 stretch: fill cylindrical cups from a full cuboid container.
    const dims: [number, number, number] = [rng.step(20, 60, 5), rng.step(20, 40, 5), rng.step(20, 50, 5)];
    const r = rng.pick([3, 3.5, 4, 4.5, 5]);
    const h = rng.int(8, 15);
    const n = (dims[0] * dims[1] * dims[2]) / cylVol(r, h);
    const fr = n - Math.floor(n);
    ensure(n >= 6 && n <= 120 && fr > 0.03 && fr < 0.97, 'a clear number of cups');
    if (tier === 'KS3') {
      ensure(!/\.0$/.test(roundFloatDp(cylVol(r, h), 1)), 'no trailing zero in part (a)');
      roundFloatDp(leftOver({ ...base, dims, r, h }), 0);
    }
    return { ...base, dims, r, h };
  },

  validate(v) {
    if (v.level === 'core' && v.tier === 'H') return v.D < v.h ? [] : ['the cylinder would overflow'];
    return v.level === 'core' && v.dims[2] * v.dims[0] * v.dims[1] < cylVol(v.r, v.h) ? ['tank would overflow'] : [];
  },

  render(v) {
    const [l, w, h] = v.dims;
    if (v.tier !== 'F' && !(v.tier === 'H' && v.level === 'stretch')) return tierRender(v);
    if (v.level === 'foundational') {
      return {
        stem: lines(`A tank is in the shape of a cuboid.`, `The tank is ${l} cm long, ${w} cm wide and ${h} cm high.`, `The tank is empty.`, `Water flows into the tank at a rate of ${v.rate} litres per minute.`, '1 litre = 1000 cm³'),
        parts: [single(4, text('How long will it take to fill the tank completely?'), text('Give your answer in minutes and seconds.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`A cylinder has radius ${v.r} cm and height ${v.h} cm.`, 'The cylinder is full of water.', `${v.name} pours all of the water into an empty tank in the shape of a cuboid.`, `The base of the tank is ${l} cm by ${w} cm. The tank is ${h} cm high.`),
        parts: [single(4, text('Work out the depth of the water in the tank.'), text('Give your answer correct to 1 decimal place.'))],
      };
    }
    if (v.tier === 'H') {
      return {
        stem: lines(`A solid metal sphere has radius ${v.r} cm.`, `The sphere is melted down and all the metal is used to make cones.`, `Each cone has base radius ${v.R} cm and height ${v.h} cm.`, 'Volume of a sphere = $\\frac{4}{3}\\pi r^3$', 'Volume of a cone = $\\frac{1}{3}\\pi r^2 h$'),
        parts: [single(4, text('Work out the greatest number of cones that can be made.'))],
      };
    }
    return {
      stem: lines(`A container in the shape of a cuboid is ${l} cm long, ${w} cm wide and ${h} cm high.`, 'The container is full of water.', `${v.name} uses the water to fill cups.`, `Each cup is a cylinder with radius ${dec(Q.of(v.r * 2, 2))} cm and height ${v.h} cm.`),
      parts: [single(4, text(`Work out the greatest number of cups that ${v.name} can fill completely.`))],
    };
  },

  answer(v) {
    if (v.tier !== 'F' && !(v.tier === 'H' && v.level === 'stretch')) return tierAnswer(v);
    if (v.level === 'foundational') {
      const s = fillSeconds(v).toInt();
      return [{ text: `${Math.floor(s / 60)} minutes${s % 60 ? ` ${s % 60} seconds` : ''}` }];
    }
    if (v.level === 'core') return [{ text: `${roundFloatDp(cylVol(v.r, v.h) / (v.dims[0] * v.dims[1]), 1)} cm` }];
    if (v.tier === 'H') return [{ text: `${Q.of(4 * v.r ** 3, v.R * v.R * v.h).floor()}` }];
    return [{ text: `${Math.floor((v.dims[0] * v.dims[1] * v.dims[2]) / cylVol(v.r, v.h))}` }];
  },

  markScheme(v) {
    const [l, w, h] = v.dims;
    if (v.tier !== 'F' && !(v.tier === 'H' && v.level === 'stretch')) return tierScheme(v);
    if (v.level === 'foundational') {
      const vol = l * w * h;
      const litres = Q.of(vol, 1000);
      const mins = litres.div(v.rate);
      const s = fillSeconds(v).toInt();
      return [
        [
          step('M1', `${l} ${TIMES} ${w} ${TIMES} ${h} = ${int(vol)} cm³`, 'Volume of a cuboid = length × width × height.'),
          step('M1', `${int(vol)} ${DIV} 1000 = ${dec(litres)} litres`, 'Change cm³ to litres to match the rate.'),
          step('M1', `${dec(litres)} ${DIV} ${v.rate} = ${dec(mins)} minutes`, 'Time = volume ÷ rate.'),
          step('A1', `${Math.floor(s / 60)} minutes${s % 60 ? ` ${s % 60} seconds` : ''}`, s % 60 ? `0.${dec(mins).split('.')[1]} of a minute = ${s % 60} seconds (not ${dec(mins).split('.')[1]} seconds).` : 'A whole number of minutes.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const cv = cylVol(v.r, v.h);
      return [
        [
          step('M1', `π ${TIMES} ${v.r}² ${TIMES} ${v.h} = ${tr(cv, 2)}… cm³`, 'Volume of a cylinder = πr²h.'),
          step('M1', `${l} ${TIMES} ${w} = ${l * w} cm²`, 'The water spreads over the base of the tank.'),
          step('M1', `${tr(cv, 2)}… ${DIV} ${l * w}`, 'Depth = volume of water ÷ area of the base.'),
          step('A1', `${roundFloatDp(cv / (l * w), 1)} cm`, `Check it is less than the height of the tank (${h} cm).`),
        ],
      ];
    }
    if (v.tier === 'H') {
      const sphere = (4 / 3) * Math.PI * v.r ** 3;
      const cone = (1 / 3) * Math.PI * v.R ** 2 * v.h;
      const n = Q.of(4 * v.r ** 3, v.R * v.R * v.h);
      return [
        [
          step('P1', `$\\frac{4}{3} \\pi \\times ${v.r}^3 = ${tr(sphere, 1)}…$ cm³`, 'Volume of the sphere: all of this metal is used.'),
          step('P1', `$\\frac{1}{3} \\pi \\times ${v.R}^2 \\times ${v.h} = ${tr(cone, 2)}…$ cm³`, 'Volume of one cone.'),
          step('P1', `${tr(sphere, 1)}… ${DIV} ${tr(cone, 2)}… = ${tr(n.toNumber(), 2)}…`, 'Number of cones = total volume ÷ volume of one cone.'),
          step('A1', `${n.floor()}`, 'Round DOWN: only complete cones count.'),
        ],
      ];
    }
    const cup = cylVol(v.r, v.h);
    const n = (l * w * h) / cup;
    return [
      [
        step('P1', `${l} ${TIMES} ${w} ${TIMES} ${h} = ${int(l * w * h)} cm³`, 'Volume of water in the container.'),
        step('P1', `π ${TIMES} ${dec(Q.of(v.r * 2, 2))}² ${TIMES} ${v.h} = ${tr(cup, 2)}… cm³`, 'Volume of one cup = πr²h.'),
        step('P1', `${int(l * w * h)} ${DIV} ${tr(cup, 2)}… = ${tr(n, 2)}…`, 'How many cups’ worth of water there is.'),
        step('A1', `${Math.floor(n)}`, 'Round DOWN: the last cup would not be full.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier !== 'F' || v.level !== 'foundational') return [];
    const s = fillSeconds(v).toInt();
    const d = Math.round(((s / 60) % 1) * 100);
    if (s < 60 || d === 0 || d >= 60 || !Number.isInteger((s / 60) * 100)) return [];
    return [{ value: `${Math.floor(s / 60)} minutes ${d} seconds`, say: `${Math.floor(s / 60)}.${String(d).padStart(2, '0')} minutes is not ${Math.floor(s / 60)} minutes ${d} seconds: the part after the point is a fraction of a minute. Multiply it by 60 to get seconds.` }];
  },
  check(v, answers) {
    if (v.tier !== 'F' && !(v.tier === 'H' && v.level === 'stretch')) return tierCheck(v, answers);
    const p: string[] = [];
    const [l, w, h] = v.dims;
    if (v.level === 'foundational') {
      // Pour in litre by litre, counting seconds.
      const cm3PerSecond = (v.rate * 1000) / 60;
      const m = /(\d+) minutes(?: (\d+) seconds)?/.exec(answers[0].text);
      const secs = Number(m?.[1]) * 60 + Number(m?.[2] ?? 0);
      if (Math.abs(secs * cm3PerSecond - l * w * h) > 1e-6) p.push('fill time');
      return p;
    }
    if (v.level === 'core') {
      const shown = parseFloat(answers[0].text);
      // The water in the tank (depth × base) must hold the cylinder's volume to within rounding.
      const vol = Math.PI * v.r * v.r * v.h;
      if (Math.abs(shown * l * w - vol) > 0.05 * l * w + 1e-9) p.push('depth');
      if (shown > h) p.push('overflows');
      return p;
    }
    const n = Number(answers[0].text);
    const big = v.tier === 'H' ? (4 / 3) * Math.PI * v.r ** 3 : l * w * h;
    const small = v.tier === 'H' ? (1 / 3) * Math.PI * v.R ** 2 * v.h : Math.PI * v.r ** 2 * v.h;
    if (!(n * small <= big && (n + 1) * small > big)) p.push('count');
    return p;
  },

  key: (v) => `${v.tier === 'F' ? '' : v.tier}|${v.dims}|${v.rate}|${v.r}|${v.h}|${v.R}|${v.D}`,
});

const minSec = (s: number) => `${Math.floor(s / 60)} minutes${s % 60 ? ` ${s % 60} seconds` : ''}`;
const cupsOf = (v: V) => Math.floor((v.dims[0] * v.dims[1] * v.dims[2]) / cylVol(v.r, v.h));
const leftOver = (v: V) => v.dims[0] * v.dims[1] * v.dims[2] - cupsOf(v) * cylVol(v.r, v.h);
const cuboid = (v: V) => v.dims[0] * v.dims[1] * v.dims[2];
/** H core: radius of the cylinder that holds the cuboid's water at depth D. */
const radiusH = (v: V) => Math.sqrt(cuboid(v) / (Math.PI * v.D));

function higherCore(rng: Rng, base: V): V {
  // A full cuboid container is emptied into a cylinder; from the depth, find the radius.
  const dims: [number, number, number] = [rng.step(20, 60, 5), rng.step(15, 40, 5), rng.step(10, 40, 5)];
  const D = rng.int(8, 40);
  const v = { ...base, dims, D, h: D + rng.int(5, 20) };
  const r = radiusH(v);
  ensure(r >= 4 && r <= 25, 'a sensible radius');
  ensure(!/\.0$/.test(roundFloatDp(r, 1)), 'no trailing zero');
  return v;
}

function tierRender(v: V) {
  const [l, w, h] = v.dims;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: lines(`A tank is in the shape of a cuboid.`, `The tank is ${l} cm long, ${w} cm wide and ${h} cm high.`, `The tank is empty.`, `Water flows into the tank at a rate of ${v.rate} litres per minute.`, '1 litre = 1000 cm³'),
        parts: [part('a', 2, text('Work out the volume of the tank in litres.')), part('b', 2, text('How long will it take to fill the tank completely?'), text('Give your answer in minutes and seconds.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`A cylinder has radius ${v.r} cm and height ${v.h} cm.`, 'The cylinder is full of water.', `${v.name} pours all of the water into an empty tank in the shape of a cuboid.`, `The base of the tank is ${l} cm by ${w} cm. The tank is ${h} cm high.`),
        parts: [
          part('a', 2, text('Work out the volume of water in the cylinder.'), text('Give your answer correct to 1 decimal place.')),
          part('b', 2, text('Work out the depth of the water in the tank.'), text('Give your answer correct to 1 decimal place.')),
        ],
      };
    }
    return {
      stem: lines(`A container in the shape of a cuboid is ${l} cm long, ${w} cm wide and ${h} cm high.`, 'The container is full of water.', `${v.name} uses the water to fill cups.`, `Each cup is a cylinder with radius ${dec(Q.of(v.r * 2, 2))} cm and height ${v.h} cm.`),
      parts: [
        part('a', 2, text('Work out the volume of one cup.'), text('Give your answer correct to 1 decimal place.')),
        part('b', 2, text(`Work out the greatest number of cups that ${v.name} can fill completely.`)),
        part('c', 1, text('How much water is left in the container?'), text('Give your answer to the nearest cm³')),
      ],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: lines(`A tank is in the shape of a cuboid.`, `The tank is ${l} cm long and ${w} cm wide.`, `The tank is empty.`, `Water flows into the tank at a rate of ${v.rate} litres per minute.`, `It takes ${minSec(fillSeconds(v).toInt())} to fill the tank completely.`),
      parts: [single(4, text('Work out the height of the tank.'))],
    };
  }
  return {
    stem: lines(`A container in the shape of a cuboid is ${l} cm long, ${w} cm wide and ${h} cm high.`, 'The container is full of water.', `${v.name} pours all of the water into an empty cylinder.`, `The water in the cylinder is ${v.D} cm deep.`),
    parts: [single(4, text('Work out the radius of the cylinder.'), text('Give your answer correct to 1 decimal place.'))],
  };
}

function tierAnswer(v: V) {
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `${dec(Q.of(cuboid(v), 1000))} litres` }, { text: minSec(fillSeconds(v).toInt()) }];
    if (v.level === 'core') return [{ text: `${roundFloatDp(cylVol(v.r, v.h), 1)} cm³` }, { text: `${roundFloatDp(cylVol(v.r, v.h) / (v.dims[0] * v.dims[1]), 1)} cm` }];
    return [{ text: `${roundFloatDp(cylVol(v.r, v.h), 1)} cm³` }, { text: `${cupsOf(v)}` }, { text: `${roundFloatDp(leftOver(v), 0)} cm³` }];
  }
  if (v.level === 'foundational') return [{ text: `${v.dims[2]} cm` }];
  return [{ text: `${roundFloatDp(radiusH(v), 1)} cm` }];
}

function tierScheme(v: V) {
  const [l, w, h] = v.dims;
  const vol = cuboid(v);
  const litres = Q.of(vol, 1000);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const mins = litres.div(v.rate);
      const s = fillSeconds(v).toInt();
      return [
        [step('M1', `${l} ${TIMES} ${w} ${TIMES} ${h} = ${int(vol)} cm³`, 'Volume of a cuboid = length × width × height.'), step('A1', `${int(vol)} ${DIV} 1000 = ${dec(litres)} litres`, '1000 cm³ make 1 litre.')],
        [
          step('M1', `${dec(litres)} ${DIV} ${v.rate} = ${dec(mins)} minutes`, 'Time = volume ÷ rate.'),
          step('A1', minSec(s), s % 60 ? `0.${dec(mins).split('.')[1]} of a minute = ${s % 60} seconds (not ${dec(mins).split('.')[1]} seconds).` : 'A whole number of minutes.'),
        ],
      ];
    }
    const cv = cylVol(v.r, v.h);
    if (v.level === 'core') {
      return [
        [step('M1', `π ${TIMES} ${v.r}² ${TIMES} ${v.h}`, 'Volume of a cylinder = πr²h.'), step('A1', `${roundFloatDp(cv, 1)} cm³`, 'Round to 1 decimal place.')],
        [step('M1', `${tr(cv, 2)}… ${DIV} (${l} ${TIMES} ${w}) = ${tr(cv, 2)}… ${DIV} ${l * w}`, 'Depth = volume of water ÷ area of the base of the tank.'), step('A1', `${roundFloatDp(cv / (l * w), 1)} cm`, `Check it is less than the height of the tank (${h} cm).`)],
      ];
    }
    const n = vol / cv;
    return [
      [step('M1', `π ${TIMES} ${dec(Q.of(v.r * 2, 2))}² ${TIMES} ${v.h}`, 'Volume of a cylinder = πr²h.'), step('A1', `${roundFloatDp(cv, 1)} cm³`, 'Round to 1 decimal place, but keep the full value for the next part.')],
      [step('M1', `${l} ${TIMES} ${w} ${TIMES} ${h} = ${int(vol)} cm³, ${int(vol)} ${DIV} ${tr(cv, 2)}… = ${tr(n, 2)}…`, 'Volume of water ÷ volume of one cup.'), step('A1', `${cupsOf(v)}`, 'Round DOWN: the last cup would not be full.')],
      [step('B1', `${int(vol)} ${MINUS_} ${cupsOf(v)} ${TIMES} ${tr(cv, 2)}… = ${roundFloatDp(leftOver(v), 0)} cm³`, 'The water that was not enough to fill another cup.')],
    ];
  }
  if (v.level === 'foundational') {
    const s = fillSeconds(v).toInt();
    const mins = Q.of(s, 60);
    return [
      [
        ...(s % 60
          ? [
              step('M1', `${minSec(s)} = ${dec(mins)} minutes`, `${s % 60} seconds is ${dec(Q.of(s % 60, 60))} of a minute.`),
              step('M1', `${dec(mins)} ${TIMES} ${v.rate} = ${dec(litres)} litres = ${int(vol)} cm³`, 'Volume = rate × time; 1 litre = 1000 cm³.'),
            ]
          : [
              step('M1', `${dec(mins)} ${TIMES} ${v.rate} = ${dec(litres)} litres`, 'Volume = rate × time.'),
              step('M1', `${dec(litres)} ${TIMES} 1000 = ${int(vol)} cm³`, '1 litre = 1000 cm³'),
            ]),
        step('M1', `${int(vol)} ${DIV} (${l} ${TIMES} ${w}) = ${int(vol)} ${DIV} ${int(l * w)}`, 'Height = volume ÷ area of the base.'),
        step('A1', `${h} cm`, 'Check: length × width × height gives the volume back.'),
      ],
    ];
  }
  const r = radiusH(v);
  return [
    [
      step('M1', `${l} ${TIMES} ${w} ${TIMES} ${h} = ${int(vol)} cm³`, 'All of this water goes into the cylinder.'),
      step('M1', `π ${TIMES} r² ${TIMES} ${v.D} = ${int(vol)}`, 'The water in the cylinder is a cylinder of height (depth) ' + `${v.D} cm.`),
      step('M1', `r² = ${int(vol)} ${DIV} (π ${TIMES} ${v.D}) = ${tr(r * r, 2)}…`, 'Rearrange to get r² on its own.'),
      step('A1', `r = √${tr(r * r, 2)}… = ${roundFloatDp(r, 1)} cm`, 'Square root, then round to 1 decimal place.'),
    ],
  ];
}

function tierCheck(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const num = (s: string) => parseFloat(s.replace(/\s/g, ''));
  const vol = v.dims[0] * v.dims[1] * v.dims[2];
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      // Fill second by second at (rate × 1000 ÷ 60) cm³ a second.
      const m = /(\d+) minutes(?: (\d+) seconds)?/.exec(answers[1].text);
      const secs = Number(m?.[1]) * 60 + Number(m?.[2] ?? 0);
      if (num(answers[0].text) * 1000 !== vol || Math.abs((secs * v.rate * 1000) / 60 - vol) > 1e-6) p.push('fill');
    } else if (v.level === 'core') {
      const cv = (355 / 113) * v.r * v.r * v.h;
      if (Math.abs(num(answers[0].text) - cv) > 0.051) p.push('cylinder volume');
      if (Math.abs(num(answers[1].text) * v.dims[0] * v.dims[1] - cv) > 0.05 * v.dims[0] * v.dims[1] + 0.01) p.push('depth');
    } else {
      const cup = Math.PI * v.r * v.r * v.h;
      const n = Number(answers[1].text);
      if (Math.abs(num(answers[0].text) - cup) > 0.051) p.push('cup');
      if (!(n * cup <= vol && (n + 1) * cup > vol)) p.push('count');
      if (Math.abs(num(answers[2].text) + n * cup - vol) > 0.51) p.push('left over');
    }
    return p;
  }
  if (v.level === 'foundational') {
    // The shown height fills at the stated rate in the stated time.
    const hh = num(answers[0].text);
    if (Math.abs(((v.dims[0] * v.dims[1] * hh) / 1000 / v.rate) * 60 - fillSeconds(v).toNumber()) > 1e-6) p.push('height');
    return p;
  }
  // Put the radius back: π r² D should hold the water, within rounding of r.
  const r = num(answers[0].text);
  const lo = Math.PI * (r - 0.05) ** 2 * v.D;
  const hi = Math.PI * (r + 0.05) ** 2 * v.D;
  if (!(lo <= vol && vol < hi)) p.push('radius');
  return p;
}

