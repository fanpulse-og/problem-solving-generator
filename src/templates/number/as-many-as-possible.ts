import { defineTemplate, type Calc, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int, money } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 23 2F Q7 (5 kg of tomatoes into 350 g tins: weight left
 * over), Set 24 2F Q2 (a book plus as many pencils as possible from £15) and
 * Set 24 2F Q17 (cubes of side 40 cm in a 10 m × 2.4 m × 2.4 m container),
 * where dividing the volumes gives the wrong answer.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier; // 'KS3' and 'H' have their own versions; F (and old vars) use the original ones
  name: string;
  // foundational: kg into containers of g grams
  kg: number;
  grams: number;
  food: string;
  // core: budget, one fixed item, then as many as possible
  budgetP: number;
  fixedP: number;
  eachP: number;
  fixedItem: string;
  manyItem: string;
  oneItem: string;
  // stretch: container in metres (tenths), cube side in cm
  box: [Q, Q, Q];
  side: number;
  // KS3 foundational: how many groups are needed (round UP)
  count?: number;
  cap?: number;
  ctx?: number;
  // KS3 stretch: a wall in metres (tenths)
  wall?: [Q, Q];
  // H foundational: what is left goes into small tins of grams2
  grams2?: number;
  // H core: singles at eachP or packs of packSize for packP
  packSize?: number;
  packP?: number;
  // H stretch: cuboid boxes (cm), packed the same way round
  dims?: [number, number, number];
}

const FOODS = ['chopped tomatoes', 'soup', 'rice', 'flour', 'jam'];
const BUYS: [string, string, string][] = [
  ['a book', 'pencils', 'pencil'],
  ['a pencil case', 'pens', 'pen'],
  ['a magazine', 'stickers', 'sticker'],
  ['a sandwich', 'pieces of fruit', 'piece of fruit'],
];

const fitAlong = (lengthM: Q, side: number) => Number(lengthM.mul(100).div(side).floor());

export default defineTemplate<V>({
  id: 'num-as-many-as-possible',
  title: 'As many as possible (rounding in context)',
  strand: 'Number',
  subtopic: 'Measures, time & money',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'measures',
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if (tier === 'KS3' || tier === 'H') {
      const [name] = names(rng, 1);
      const base: V = { level, tier, name, kg: 0, grams: 0, food: '', budgetP: 0, fixedP: 0, eachP: 0, fixedItem: '', manyItem: '', oneItem: '', box: [Q.of(0), Q.of(0), Q.of(0)], side: 0 };
      return (tier === 'KS3' ? ks3 : higher).generate(rng, base, calc);
    }
    const [name] = names(rng, 1);
    const friendly = calc === 'non-calc'; // KS3 has its own version above
    const base: V = { level, name, kg: 0, grams: 0, food: '', budgetP: 0, fixedP: 0, eachP: 0, fixedItem: '', manyItem: '', oneItem: '', box: [Q.of(0), Q.of(0), Q.of(0)], side: 0 };
    if (level === 'foundational') {
      const kg = rng.int(2, 10);
      const grams = rng.step(150, 600, friendly ? 50 : 25);
      ensure((kg * 1000) % grams !== 0, 'some left over');
      return { ...base, kg, grams, food: rng.pick(FOODS) };
    }
    if (level === 'core') {
      const [fixedItem, manyItem, oneItem] = rng.pick(BUYS);
      const fixedP = friendly ? rng.step(200, 1200, 50) : rng.step(199, 1299, 1);
      const eachP = friendly ? rng.step(20, 120, 5) : rng.step(19, 135, 1);
      const budgetP = rng.step(fixedP + eachP * 4, fixedP + eachP * 30, 100);
      ensure((budgetP - fixedP) % eachP !== 0, 'some money left over');
      return { ...base, budgetP, fixedP, eachP, fixedItem, manyItem, oneItem };
    }
    const side = rng.pick([20, 25, 30, 40, 50, 60]);
    const box: [Q, Q, Q] = [Q.of(rng.int(40, 120), 10), Q.of(rng.int(15, 30), 10), Q.of(rng.int(15, 30), 10)];
    const v = { ...base, box, side };
    const fit = box.map((l) => fitAlong(l, side));
    const byVolume = Number(box[0].mul(box[1]).mul(box[2]).mul(1000000).div(side ** 3).floor());
    ensure(fit[0] * fit[1] * fit[2] < byVolume, 'dividing the volumes must give the wrong answer');
    ensure(box.some((l) => !l.mul(100).div(side).isInt()), 'at least one length does not divide exactly');
    return v;
  },

  validate(v) {
    const p: string[] = [];
    if (v.level === 'core' && v.budgetP <= v.fixedP) p.push('budget too small');
    return p;
  },

  render(v) {
    const alt = version(v);
    if (alt) return alt.render(v);
    if (v.level === 'foundational') {
      return {
        stem: lines(`${v.name} has ${v.kg} kg of ${v.food}.`, `${v.name} also has some empty tins.`, `When full, each tin holds ${v.grams} g of ${v.food}.`, `${v.name} fills as many tins as possible.`),
        parts: [part('a', 2, text(`How many tins does ${v.name} fill?`)), part('b', 2, text(`Work out the weight of ${v.food} left over.`), text('Give the units of your answer.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`${v.name} buys ${v.fixedItem} and some ${v.manyItem}.`, `${capital(v.fixedItem.replace(/^a /, 'the '))} costs ${money(v.fixedP, true)}`, `Each ${v.oneItem} costs ${money(v.eachP, true)}`, `${v.name} has a total of ${money(v.budgetP)} to spend.`, `${v.name} buys as many ${v.manyItem} as possible.`),
        parts: [single(3, text(`Work out how many ${v.manyItem} ${v.name} buys.`))],
      };
    }
    const [l, w, h] = v.box.map((x) => dec(x));
    return {
      stem: lines(`${v.name} puts boxes into a shipping container.`, `The container is a cuboid ${l} metres by ${w} metres by ${h} metres.`, `Each box is a cube of side ${v.side} centimetres.`),
      parts: [single(3, text(`Work out the greatest number of boxes that ${v.name} can put into the container.`))],
    };
  },

  answer(v) {
    const alt = version(v);
    if (alt) return alt.answer(v);
    if (v.level === 'foundational') {
      const n = Math.floor((v.kg * 1000) / v.grams);
      return [{ text: `${n} tins` }, { text: `${int(v.kg * 1000 - n * v.grams)} g` }];
    }
    if (v.level === 'core') return [{ text: `${Math.floor((v.budgetP - v.fixedP) / v.eachP)} ${v.manyItem}` }];
    const fit = v.box.map((l) => fitAlong(l, v.side));
    return [{ text: int(fit[0] * fit[1] * fit[2]) }];
  },

  markScheme(v) {
    const alt = version(v);
    if (alt) return alt.markScheme(v);
    if (v.level === 'foundational') {
      const total = v.kg * 1000;
      const n = Math.floor(total / v.grams);
      return [
        [step('M1', `${v.kg} kg = ${int(total)} g, ${int(total)} ${DIV} ${v.grams} = ${dec(Q.of(total, v.grams).terminatesWithin(2) ? Q.of(total, v.grams) : Q.of(Q.of(total * 100, v.grams).floor(), 100))}${Q.of(total, v.grams).terminatesWithin(2) ? '' : '…'}`, 'Use the same units: change kg to g first.'), step('A1', `${n} tins`, 'Round DOWN: a tin that is not full does not count.')],
        [step('M1', `${int(total)} ${MINUS} ${n} ${TIMES} ${v.grams}`, 'Take away what went into the full tins.'), step('A1', `${int(total - n * v.grams)} g`, 'Remember the units.')],
      ];
    }
    if (v.level === 'core') {
      const left = v.budgetP - v.fixedP;
      const n = Math.floor(left / v.eachP);
      return [
        [
          step('P1', `${money(v.budgetP)} ${MINUS} ${money(v.fixedP, true)} = ${money(left, true)}`, `Pay for ${v.fixedItem.replace(/^a /, 'the ')} first.`),
          step('P1', `${money(left, true)} ${DIV} ${money(v.eachP, true)} = ${n} remainder ${money(left - n * v.eachP, true)}`, 'How many times does one price fit into what is left?'),
          step('A1', `${n} ${v.manyItem}`, 'Round DOWN: there isn’t enough money for another one.'),
        ],
      ];
    }
    const fit = v.box.map((l) => fitAlong(l, v.side));
    const cm = v.box.map((l) => dec(l.mul(100)));
    return [
      [
        step('P1', `${cm[0]} cm by ${cm[1]} cm by ${cm[2]} cm`, 'Change the container to centimetres to match the boxes.'),
        step('P1', `${cm[0]} ${DIV} ${v.side} → ${fit[0]},  ${cm[1]} ${DIV} ${v.side} → ${fit[1]},  ${cm[2]} ${DIV} ${v.side} → ${fit[2]}`, 'Count how many boxes fit along each edge, rounding DOWN. Dividing the volumes would count boxes that don’t fit.'),
        step('A1', `${fit[0]} ${TIMES} ${fit[1]} ${TIMES} ${fit[2]} = ${int(fit[0] * fit[1] * fit[2])}`, 'Multiply the three numbers.'),
      ],
    ];
  },

  check(v, answers) {
    const alt = version(v);
    if (alt) return alt.check(v, answers);
    const p: string[] = [];
    if (v.level === 'foundational') {
      let n = 0;
      let left = v.kg * 1000;
      while (left >= v.grams) {
        left -= v.grams;
        n++;
      }
      if (answers[0].text !== `${n} tins` || answers[1].text !== `${int(left)} g`) p.push('tins');
    } else if (v.level === 'core') {
      let n = 0;
      while (v.fixedP + (n + 1) * v.eachP <= v.budgetP) n++;
      if (answers[0].text !== `${n} ${v.manyItem}`) p.push('count');
    } else {
      // Count boxes edge by edge in whole centimetres.
      const counts = v.box.map((l) => {
        let k = 0;
        while ((k + 1) * v.side <= l.mul(100).toNumber() + 1e-9) k++;
        return k;
      });
      if (answers[0].text !== int(counts[0] * counts[1] * counts[2])) p.push('boxes');
    }
    return p;
  },

  key: (v) => `${v.kg}|${v.grams}|${v.budgetP}|${v.fixedP}|${v.eachP}|${v.box.join(',')}|${v.side}` + (version(v) ? `|${v.tier}|${v.count}|${v.cap}|${v.wall}|${v.grams2}|${v.packSize}|${v.packP}|${v.dims}` : ''),
});

function capital(s: string): string {
  return s[0].toUpperCase() + s.slice(1);
}

/** A tier's own version of the question (KS3 and Higher); Foundation uses the code above. */
interface Version {
  generate(rng: Rng, base: V, calc: Calc): V;
  render(v: V): QuestionContent;
  answer(v: V): PartAnswer[];
  markScheme(v: V): MarkStep[][];
  check(v: V, answers: PartAnswer[]): string[];
}
const version = (v: V): Version | null => (v.tier === 'KS3' ? ks3 : v.tier === 'H' ? higher : null);

const GROUPS = [
  { intro: (n: number) => `${n} pupils are going on a school trip by minibus.`, each: (c: number) => `Each minibus has seats for ${c} pupils.`, ask: 'Work out the least number of minibuses needed.', unit: 'minibuses', gap: 'How many empty seats will there be?', gaps: 'empty seats' },
  { intro: (n: number, name: string) => `${name} has baked ${n} cupcakes.`, each: (c: number) => `Each box holds ${c} cupcakes.`, ask: 'Work out the least number of boxes needed to pack all the cupcakes.', unit: 'boxes', gap: 'How many empty spaces will there be in the boxes?', gaps: 'empty spaces' },
  { intro: (n: number, name: string) => `${name} has ${n} seedlings to plant in trays.`, each: (c: number) => `Each tray has space for ${c} seedlings.`, ask: 'Work out the least number of trays needed.', unit: 'trays', gap: 'How many empty spaces will there be in the trays?', gaps: 'empty spaces' },
];
const WALLS = ['a bathroom wall', 'a kitchen wall', 'a shower wall'];
const cm = (m: Q) => m.mul(100).toInt();

/**
 * KS3: rounding UP to fit everything in (Practice), spending a budget on one item
 * with change (Apply), and whole square tiles on a rectangular wall, a 2D version
 * of the container problem (Extend).
 */
const ks3: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      const cap = rng.pick([8, 12, 15, 16, 25, 30]);
      const count = rng.int(4, 12) * cap + rng.int(1, cap - 1);
      return { ...base, count, cap, ctx: rng.int(0, GROUPS.length - 1) };
    }
    if (base.level === 'core') {
      const [, manyItem, oneItem] = rng.pick(BUYS);
      const eachP = rng.step(15, 95, 5);
      const budgetP = rng.int(4, 20) * 100;
      ensure(budgetP % eachP !== 0 && budgetP / eachP >= 6, 'some change, and several bought');
      return { ...base, budgetP, eachP, manyItem, oneItem };
    }
    const side = rng.pick([20, 25, 30, 40, 50]);
    const wall: [Q, Q] = [Q.of(rng.int(18, 45), 10), Q.of(rng.int(12, 30), 10)];
    ensure(wall.some((l) => cm(l) % side !== 0), 'whole tiles do not cover the wall exactly');
    const byArea = Math.floor((cm(wall[0]) * cm(wall[1])) / side ** 2);
    ensure(fitAlong(wall[0], side) * fitAlong(wall[1], side) < byArea, 'dividing the areas must give the wrong answer');
    return { ...base, side, wall, ctx: rng.int(0, WALLS.length - 1) };
  },
  render(v) {
    if (v.level === 'foundational') {
      const g = GROUPS[v.ctx!];
      return { stem: lines(g.intro(v.count!, v.name), g.each(v.cap!)), parts: [part('a', 2, text(g.ask)), part('b', 1, text(g.gap))] };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`${v.name} has ${money(v.budgetP)} to spend on ${v.manyItem}.`, `Each ${v.oneItem} costs ${v.eachP}p`, `${v.name} buys as many ${v.manyItem} as possible.`),
        parts: [part('a', 2, text(`How many ${v.manyItem} does ${v.name} buy?`)), part('b', 1, text(`How much money does ${v.name} have left?`))],
      };
    }
    const [l, w] = v.wall!.map((x) => dec(x));
    return {
      stem: lines(`${v.name} is going to tile ${WALLS[v.ctx!]}.`, `The wall is a rectangle ${l} metres wide and ${w} metres high.`, `Each tile is a square of side ${v.side} centimetres.`, `${v.name} will only use whole tiles.`),
      parts: [single(3, text(`Work out the greatest number of whole tiles that ${v.name} can fit on the wall.`))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const n = Math.ceil(v.count! / v.cap!);
      return [{ text: `${n} ${GROUPS[v.ctx!].unit}` }, { text: `${n * v.cap! - v.count!}` }];
    }
    if (v.level === 'core') {
      const n = Math.floor(v.budgetP / v.eachP);
      return [{ text: `${n} ${v.manyItem}` }, { text: pence(v.budgetP - n * v.eachP) }];
    }
    return [{ text: int(fitAlong(v.wall![0], v.side) * fitAlong(v.wall![1], v.side)) }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const g = GROUPS[v.ctx!];
      const q = Math.floor(v.count! / v.cap!);
      const n = q + 1;
      return [
        [step('M1', `${v.count} ${DIV} ${v.cap} = ${q} remainder ${v.count! - q * v.cap!}`, 'Divide to see how many are full.'), step('A1', `${n} ${g.unit}`, `Round UP: the ${v.count! - q * v.cap!} left over still need one more.`)],
        [step('B1', `${n} ${TIMES} ${v.cap} = ${n * v.cap!}, ${n * v.cap!} ${MINUS} ${v.count} = ${n * v.cap! - v.count!}`, `Work out how many places there are altogether, then take away the number used.`)],
      ];
    }
    if (v.level === 'core') {
      const n = Math.floor(v.budgetP / v.eachP);
      return [
        [step('M1', `${money(v.budgetP)} = ${v.budgetP}p, ${v.budgetP} ${DIV} ${v.eachP} = ${n} remainder ${v.budgetP - n * v.eachP}`, 'Use the same units: change pounds to pence.'), step('A1', `${n} ${v.manyItem}`, 'Round DOWN: there is not enough money for another one.')],
        [step('B1', `${v.budgetP} ${MINUS} ${n} ${TIMES} ${v.eachP} = ${v.budgetP - n * v.eachP}, so ${pence(v.budgetP - n * v.eachP)}`, 'The money left over is the remainder.')],
      ];
    }
    const [l, w] = v.wall!.map(cm);
    const [a, b] = v.wall!.map((x) => fitAlong(x, v.side));
    return [
      [
        step('P1', `${l} cm by ${w} cm`, 'Change the wall to centimetres to match the tiles.'),
        step('P1', `${l} ${DIV} ${v.side} → ${a},  ${w} ${DIV} ${v.side} → ${b}`, 'Count the whole tiles along each edge, rounding DOWN. Dividing the areas would count cut tiles.'),
        step('A1', `${a} ${TIMES} ${b} = ${int(a * b)}`, 'Multiply the rows by the columns.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      // Fill one group at a time.
      let groups = 0;
      let placed = 0;
      while (placed < v.count!) {
        groups++;
        placed += v.cap!;
      }
      return answers[0].text === `${groups} ${GROUPS[v.ctx!].unit}` && answers[1].text === `${placed - v.count!}` ? [] : ['groups'];
    }
    if (v.level === 'core') {
      let n = 0;
      let left = v.budgetP;
      while (left >= v.eachP) {
        left -= v.eachP;
        n++;
      }
      return answers[0].text === `${n} ${v.manyItem}` && answers[1].text === pence(left) ? [] : ['count or change'];
    }
    // Lay tiles one at a time along each edge.
    const along = (len: number) => {
      let k = 0;
      while ((k + 1) * v.side <= len) k++;
      return k;
    };
    const [l, w] = v.wall!.map(cm);
    return answers[0].text === int(along(l) * along(w)) ? [] : ['tiles'];
  },
};

/** All six ways of turning a box (a, b, c) to line up with the container's length, width and height. */
const PERMS: [number, number, number][] = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];
const arrangement = (v: V, perm: [number, number, number]) => v.box.map((l, i) => fitAlong(l, v.dims![perm[i]]));
const product = (xs: number[]) => xs.reduce((a, b) => a * b, 1);

/** Packs first, then singles with what is left: the count. */
function packsThenSingles(v: V) {
  const packs = Math.floor(v.budgetP / v.packP!);
  const rest = v.budgetP - packs * v.packP!;
  const singles = Math.floor(rest / v.eachP);
  return { packs, rest, singles, total: packs * v.packSize! + singles };
}

/**
 * Higher: a second stage with the remainder (Practice), the better-value pack
 * versus singles to get the most for a budget (Apply), and cuboid boxes that can
 * be turned, where the best way round has to be found (Extend).
 */
const higher: Version = {
  generate(rng, base, calc) {
    const friendly = calc === 'non-calc';
    if (base.level === 'foundational') {
      const kg = rng.int(3, 12);
      const grams = rng.step(300, 600, friendly ? 50 : 25);
      const rest = (kg * 1000) % grams;
      ensure(rest >= 150, 'enough left for the small tins');
      const grams2 = rng.step(60, Math.min(250, rest - 10), friendly ? 20 : 10);
      ensure(rest % grams2 !== 0, 'some left over at the end');
      return { ...base, kg, grams, grams2, food: rng.pick(FOODS) };
    }
    if (base.level === 'core') {
      const [, manyItem, oneItem] = rng.pick(BUYS);
      const packSize = rng.pick([5, 6, 8, 10, 12]);
      const eachP = rng.step(20, 60, 5);
      const packP = Math.round((packSize * eachP * rng.int(70, 88)) / 100 / (friendly ? 10 : 5)) * (friendly ? 10 : 5);
      ensure(packP < packSize * eachP && packP > (packSize - 1) * eachP * 0.6, 'the pack is better value');
      const budgetP = rng.int(8, 30) * 100;
      const v = { ...base, manyItem, oneItem, packSize, eachP, packP, budgetP };
      const g = packsThenSingles(v);
      ensure(g.packs >= 2 && g.singles >= 1, 'buys both packs and singles');
      // No other mix gives more.
      let best = 0;
      for (let p = 0; p * packP <= budgetP; p++) best = Math.max(best, p * packSize + Math.floor((budgetP - p * packP) / eachP));
      ensure(best === g.total, 'packs first is the best plan');
      return v;
    }
    const box: [Q, Q, Q] = [Q.of(rng.int(40, 120), 10), Q.of(rng.int(18, 30), 10), Q.of(rng.int(18, 30), 10)];
    const dims = rng.sample([20, 25, 30, 40, 50, 60], 3) as [number, number, number];
    const v = { ...base, box, dims };
    const counts = PERMS.map((p) => product(arrangement(v, p)));
    ensure(Math.max(...counts) > counts[0], 'the way round it is described is not the best');
    ensure(counts.filter((c) => c === Math.max(...counts)).length <= 2, 'a clear best way round');
    return v;
  },
  render(v) {
    if (v.level === 'foundational') {
      return {
        stem: lines(`${v.name} has ${v.kg} kg of ${v.food}.`, `Each large tin holds ${v.grams} g and each small tin holds ${v.grams2} g.`, `${v.name} fills as many large tins as possible.`, `${v.name} then fills as many small tins as possible with the ${v.food} that is left.`),
        parts: [single(3, text(`Work out the weight of ${v.food} left over.`), text('Give the units of your answer.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: lines(`A shop sells ${v.manyItem} singly or in packs.`, `One ${v.oneItem} costs ${v.eachP}p`, `A pack of ${v.packSize} ${v.manyItem} costs ${money(v.packP!, true)}`, `${v.name} has ${money(v.budgetP)} to spend on ${v.manyItem}.`),
        parts: [single(4, text(`Work out the greatest number of ${v.manyItem} that ${v.name} can buy.`), text('You must show your working.'))],
      };
    }
    const [l, w, h] = v.box.map((x) => dec(x));
    const [a, b, c] = v.dims!;
    return {
      stem: lines(`${v.name} packs boxes into a shipping container.`, `The container is a cuboid ${l} metres long, ${w} metres wide and ${h} metres high.`, `Each box is a cuboid ${a} cm by ${b} cm by ${c} cm.`, 'The boxes must all be packed the same way round.'),
      parts: [single(4, text(`Work out the greatest number of boxes that ${v.name} can pack into the container.`), text('You must show your working.'))],
    };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const rest = (v.kg * 1000) % v.grams;
      return [{ text: `${rest % v.grams2!} g` }];
    }
    if (v.level === 'core') return [{ text: `${packsThenSingles(v).total} ${v.manyItem}` }];
    return [{ text: int(Math.max(...PERMS.map((p) => product(arrangement(v, p))))) }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const total = v.kg * 1000;
      const n = Math.floor(total / v.grams);
      const rest = total - n * v.grams;
      const m = Math.floor(rest / v.grams2!);
      return [
        [
          step('P1', `${v.kg} kg = ${int(total)} g, ${int(total)} ${DIV} ${v.grams} = ${n} remainder ${rest}`, `Use the same units. ${n} large tins are filled, with ${rest} g left.`),
          step('P1', `${rest} ${DIV} ${v.grams2} = ${m} remainder ${rest - m * v.grams2!}`, `Now fill the small tins with the ${rest} g that is left.`),
          step('A1', `${rest - m * v.grams2!} g`, 'Remember the units.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const g = packsThenSingles(v);
      return [
        [
          step('P1', `${v.packSize} singles cost ${v.packSize} ${TIMES} ${v.eachP}p = ${money(v.packSize! * v.eachP)}, more than ${money(v.packP!, true)}`, 'The packs are better value, so buy as many packs as you can first.'),
          step('P1', `${v.budgetP} ${DIV} ${v.packP} = ${g.packs} remainder ${g.rest}`, `${g.packs} packs cost ${money(g.packs * v.packP!)}, leaving ${pence(g.rest)}`),
          step('P1', `${g.rest} ${DIV} ${v.eachP} = ${g.singles}${g.rest % v.eachP ? ` remainder ${g.rest % v.eachP}` : ''}`, 'Spend what is left on single ones.'),
          step('A1', `${g.packs} ${TIMES} ${v.packSize} + ${g.singles} = ${g.total} ${v.manyItem}`, 'Count the items, not the packs.'),
        ],
      ];
    }
    const cms = v.box.map((x) => cm(x));
    const counts = PERMS.map((p) => product(arrangement(v, p)));
    const best = counts.indexOf(Math.max(...counts));
    const show = (k: number) => {
      const d = PERMS[k].map((i) => v.dims![i]);
      const f = arrangement(v, PERMS[k]);
      return `${d[0]} along the length, ${d[1]} across, ${d[2]} up: ${f.join(` ${TIMES} `)} = ${int(counts[k])}`;
    };
    return [
      [
        step('P1', `${cms[0]} cm by ${cms[1]} cm by ${cms[2]} cm`, 'Change the container to centimetres to match the boxes.'),
        step('P1', show(0), 'Count the boxes along each edge, rounding DOWN, for one way round.'),
        step('P1', show(best), 'Try turning the boxes: a different way round can fit more.'),
        step('A1', int(counts[best]), 'Check all six ways round and choose the greatest.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      let left = v.kg * 1000;
      while (left >= v.grams) left -= v.grams;
      while (left >= v.grams2!) left -= v.grams2!;
      return answers[0].text === `${left} g` ? [] : ['left over'];
    }
    if (v.level === 'core') {
      // Try every number of packs.
      let best = 0;
      for (let p = 0; p * v.packP! <= v.budgetP; p++) {
        let s = 0;
        while (p * v.packP! + (s + 1) * v.eachP <= v.budgetP) s++;
        best = Math.max(best, p * v.packSize! + s);
      }
      return answers[0].text === `${best} ${v.manyItem}` ? [] : ['greatest number'];
    }
    // Every way round, counting boxes edge by edge in whole centimetres.
    const along = (len: number, d: number) => {
      let k = 0;
      while ((k + 1) * d <= len) k++;
      return k;
    };
    const cms = v.box.map((x) => cm(x));
    let best = 0;
    for (const [i, j, k] of PERMS) best = Math.max(best, along(cms[0], v.dims![i]) * along(cms[1], v.dims![j]) * along(cms[2], v.dims![k]));
    return answers[0].text === int(best) ? [] : ['boxes'];
  },
};

/** 40p, £1.20 or £3 */
function pence(p: number): string {
  return p < 100 ? `${p}p` : money(p);
}
