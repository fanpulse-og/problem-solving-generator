import { defineTemplate, type Calc, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { lines, part, single, step, table, text, TIMES, DIV, MINUS } from '../../engine/blocks';
import { Reject, dec, ensure, frac, int, ratio } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';
import { SQUASH_FLAVOURS } from '../../contexts/scenarios';

/**
 * Modelled on Set 23 2F Q2 (cartons of orange squash): the same quantity is
 * described two different ways (a percentage vs an amount of water) and must be
 * compared. Stretch asks which carton has the greater PROPORTION of juice, where
 * the bigger carton has more juice but a smaller proportion.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier; // 'KS3' and 'H' have their own versions; F (and old vars) use the original ones
  name: string;
  flavour: string;
  volP: number;
  pctP: number;
  volQ: number;
  juiceQ: number; // core/foundational
  ratioQ: [number, number]; // stretch: juice : water
  fracJ?: Q; // KS3: fraction of a carton that is juice
  target?: number; // H core: the percentage of juice after adding water
}

const VOLS = {
  KS3: [200, 500, 1000],
  'non-calc': [200, 250, 300, 400, 500, 750, 1000],
  calc: [250, 330, 375, 450, 500, 750, 1500],
};
const RATIOS: [number, number][] = [
  [1, 3],
  [1, 4],
  [2, 3],
  [3, 5],
  [1, 9],
  [3, 7],
  [1, 7],
  [2, 5],
  [3, 17],
];

/** The Foundation version (unchanged, so existing links give the same question). */
function foundation(rng: Rng, name: string, level: V['level'], calc: Calc): V {
  const vols = VOLS[calc];
  const volP = rng.pick(vols);
  const pctP = calc === 'non-calc' ? rng.step(10, 45, 5) : rng.int(8, 48);
  ensure(Q.of(pctP * volP, 100).isInt(), 'juice in P must be whole ml');
  const volQ = rng.pick(vols);
  let juiceQ = 0;
  let ratioQ: [number, number] = [1, 1];
  if (level === 'stretch') {
    ratioQ = rng.pick(RATIOS);
    const fracQ = Q.of(ratioQ[0], ratioQ[0] + ratioQ[1]);
    ensure(Q.of(volQ).mul(fracQ).isInt(), 'ratio must split carton Q into whole ml');
    const propP = Q.of(pctP, 100);
    ensure(propP.sub(fracQ).mul(100).toNumber() !== 0 && Math.abs(propP.sub(fracQ).mul(100).toNumber()) >= 2, 'proportions too close');
    // Trap: the carton with more juice has the SMALLER proportion.
    const jP = propP.mul(volP);
    const jQ = fracQ.mul(volQ);
    ensure(jP.cmp(jQ) !== 0 && jP.cmp(jQ) !== propP.cmp(fracQ), 'want the bigger volume to be the smaller proportion');
  } else {
    const step = calc === 'non-calc' ? 10 : 5;
    juiceQ = rng.step(Math.ceil(volQ * 0.1), Math.floor(volQ * 0.5), step);
    ensure(juiceQ !== juiceP({ pctP, volP } as V).toNumber(), 'cartons must differ');
  }
  return { level, name, flavour: rng.pick(SQUASH_FLAVOURS), volP, pctP, volQ, juiceQ, ratioQ };
}

function juiceP(v: V): Q {
  return Q.of(v.pctP, 100).mul(v.volP);
}

export default defineTemplate<V>({
  id: 'num-compare-cartons',
  title: 'Comparing two mixtures',
  strand: 'Number',
  subtopic: 'Fractions, decimals & percentages',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'decide' },
  calculator: 'either',

  generate({ rng, tier, level, calc }) {
    if (tier === 'KS3' || tier === 'H') {
      const [name] = names(rng, 1);
      const base: V = { level, tier, name, flavour: rng.pick(SQUASH_FLAVOURS), volP: 0, pctP: 0, volQ: 0, juiceQ: 0, ratioQ: [1, 1] };
      return (tier === 'KS3' ? ks3 : higher).generate(rng, base, calc);
    }
    const [name] = names(rng, 1);
    // Stretch has several conditions at once: keep drawing from the same stream rather than
    // starting a new attempt (questions that worked first time are unchanged).
    for (let tries = 0; ; tries++) {
      try {
        return foundation(rng, name, level, calc);
      } catch (e) {
        if (!(e instanceof Reject) || level !== 'stretch' || tries >= 40) throw e;
      }
    }
  },

  validate(v) {
    const p: string[] = [];
    if (!juiceP(v).isInt()) p.push('P juice not whole');
    if (version(v)) return p;
    if (v.level !== 'stretch' && (v.juiceQ <= 0 || v.juiceQ >= v.volQ)) p.push('Q juice out of range');
    return p;
  },

  render(v) {
    const alt = version(v);
    if (alt) return alt.render(v);
    const juice = `${v.flavour} juice`;
    const descP = `Total volume of ${v.flavour} squash is\n${int(v.volP)} millilitres\n${v.pctP}% of the total volume is ${juice}\nand the remainder is water`;
    const descQ =
      v.level === 'stretch'
        ? `Total volume of ${v.flavour} squash is\n${int(v.volQ)} millilitres\n${juice} : water = ${ratio(...v.ratioQ)}`
        : `Total volume of ${v.flavour} squash is\n${int(v.volQ)} millilitres\n${int(v.volQ - v.juiceQ)} millilitres of the total volume is water\nand the remainder is ${juice}`;
    const stem = [
      ...lines(
        `${capital(v.flavour)} squash is made from ${juice} and water.`,
        `${v.name} has two different cartons of ${v.flavour} squash, carton P and carton Q.`,
        'The table gives information about the two cartons.',
      ),
      table({ header: ['Carton P', 'Carton Q'], rows: [[descP, descQ]] }),
    ];
    if (v.level === 'stretch') {
      return {
        stem,
        parts: [single(3, text(`Which carton has the greater proportion of ${juice}?`), text('You must show how you get your answer.'))],
      };
    }
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [
          part('a', 2, text(`Work out the volume of ${juice} in carton P.`)),
          part('b', 1, text(`Work out the volume of ${juice} in carton Q.`)),
          part('c', 1, text(`Work out the difference in the volume of ${juice} in carton P and the volume of ${juice} in carton Q.`)),
        ],
      };
    }
    return {
      stem,
      parts: [single(3, text(`Work out the difference in the volume of ${juice} in carton P and the volume of ${juice} in carton Q.`))],
    };
  },

  answer(v) {
    const alt = version(v);
    if (alt) return alt.answer(v);
    if (v.level === 'stretch') {
      const pQ = Q.of(v.ratioQ[0], v.ratioQ[0] + v.ratioQ[1]).mul(100);
      const winner = Q.of(v.pctP).gt(pQ) ? 'P' : 'Q';
      return [{ text: `Carton ${winner} (P is ${v.pctP}% juice, Q is ${dec(pQ)}% juice)` }];
    }
    const jP = juiceP(v).toInt();
    const diff = Math.abs(jP - v.juiceQ);
    if (v.level === 'foundational') return [{ text: `${int(jP)} ml` }, { text: `${int(v.juiceQ)} ml` }, { text: `${int(diff)} ml` }];
    return [{ text: `${int(diff)} ml` }];
  },

  markScheme(v) {
    const alt = version(v);
    if (alt) return alt.markScheme(v);
    const jP = juiceP(v).toInt();
    const pStep = `${v.pctP}% of ${int(v.volP)} = ${v.pctP} ${DIV} 100 ${TIMES} ${int(v.volP)} = ${int(jP)} ml`;
    if (v.level === 'stretch') {
      const [a, b] = v.ratioQ;
      const pQ = Q.of(a, a + b).mul(100);
      const winner = Q.of(v.pctP).gt(pQ) ? 'P' : 'Q';
      return [
        [
          step('P1', `Carton Q: ${a} + ${b} = ${a + b} parts, juice is $\\frac{${a}}{${a + b}}$ = ${dec(pQ)}%`, 'Turn the ratio into a fraction of the whole carton, then a percentage.'),
          step('P1', `Carton P: ${v.pctP}%   Carton Q: ${dec(pQ)}%`, 'Compare like with like. The volumes of the cartons don’t matter for a proportion.'),
          step('C1', `${v.pctP}% ${Q.of(v.pctP).gt(pQ) ? '>' : '<'} ${dec(pQ)}%, so carton ${winner} has the greater proportion`, 'Write a clear conclusion that uses your figures.'),
        ],
      ];
    }
    const water = v.volQ - v.juiceQ;
    const qStep = `${int(v.volQ)} ${MINUS} ${int(water)} = ${int(v.juiceQ)} ml`;
    const diff = Math.abs(jP - v.juiceQ);
    const dStep = `${int(Math.max(jP, v.juiceQ))} ${MINUS} ${int(Math.min(jP, v.juiceQ))} = ${int(diff)} ml`;
    if (v.level === 'foundational') {
      return [
        [step('M1', `${v.pctP} ${DIV} 100 ${TIMES} ${int(v.volP)}`, `To find ${v.pctP}%, divide by 100 and multiply by ${v.pctP}.`), step('A1', `= ${int(jP)} ml`, 'Give the units.')],
        [step('B1', qStep, 'The juice is whatever isn’t water.')],
        [step('B1', dStep, 'Take the smaller amount from the larger.')],
      ];
    }
    return [
      [
        step('P1', pStep, 'Find the juice in carton P from the percentage.'),
        step('P1', qStep, 'For carton Q, the juice is the total take away the water.'),
        step('A1', dStep, 'Difference means bigger minus smaller.'),
      ],
    ];
  },

  check(v, answers) {
    const alt = version(v);
    if (alt) return alt.check(v, answers);
    const p: string[] = [];
    // Water + juice must make the total in each carton.
    const jP = juiceP(v);
    if (!jP.add(Q.of(100 - v.pctP, 100).mul(v.volP)).eq(v.volP)) p.push('P does not add up');
    if (v.level === 'stretch') {
      const [a, b] = v.ratioQ;
      // Compare by cross-multiplying, no percentages.
      const cmpCross = Math.sign(v.pctP * (a + b) - 100 * a);
      if (cmpCross === 0) p.push('proportions equal');
      if (!answers[0].text.startsWith(`Carton ${cmpCross > 0 ? 'P' : 'Q'} `)) p.push('wrong carton');
    } else {
      if (v.juiceQ === jP.toInt()) p.push('cartons equal');
      const diff = Math.abs(v.pctP * v.volP - 100 * v.juiceQ) / 100;
      if (answers[answers.length - 1].text !== `${int(diff)} ml`) p.push('difference wrong');
    }
    return p;
  },

  key: (v) => `${v.volP}|${v.pctP}|${v.volQ}|${v.juiceQ}|${v.ratioQ}` + (version(v) ? `|${v.tier}|${v.fracJ}|${v.target}` : ''),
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

const KS3_VOLS = [200, 300, 400, 500, 600, 750, 1000];
const KS3_FRACS = [Q.of(1, 2), Q.of(1, 4), Q.of(3, 4), Q.of(1, 5), Q.of(2, 5), Q.of(3, 5), Q.of(1, 10), Q.of(3, 10)];
const descPct = (flavour: string, vol: number, pct: number) => `Total volume of ${flavour} squash is\n${int(vol)} millilitres\n${pct}% of the total volume is ${flavour} juice\nand the remainder is water`;
const twoCartons = (v: V, descQ: string) => [
  ...lines(`${capital(v.flavour)} squash is made from ${v.flavour} juice and water.`, `${v.name} has two different cartons of ${v.flavour} squash, carton P and carton Q.`, 'The table gives information about the two cartons.'),
  table({ header: ['Carton P', 'Carton Q'], rows: [[descPct(v.flavour, v.volP, v.pctP), descQ]] }),
];

/**
 * KS3: a fraction of one carton (Practice), the total juice in two cartons described
 * as a percentage and a fraction (Apply), and which carton has the greater
 * proportion when the juice is given in millilitres (Extend).
 */
const ks3: Version = {
  generate(rng, base) {
    if (base.level === 'foundational') {
      const volP = rng.pick(KS3_VOLS);
      const fracJ = rng.pick(KS3_FRACS.filter((f) => f.mul(volP).isInt()));
      return { ...base, volP, fracJ };
    }
    const volP = rng.pick(KS3_VOLS);
    const pctP = rng.pick([10, 20, 30, 40, 50].filter((p) => (p * volP) % 100 === 0));
    if (base.level === 'core') {
      const volQ = rng.pick(KS3_VOLS.filter((x) => x !== volP));
      const fracJ = rng.pick(KS3_FRACS.filter((f) => f.mul(volQ).isInt() && !f.eq(Q.of(pctP, 100))));
      return { ...base, volP, pctP, volQ, fracJ };
    }
    // Q has a whole-number percentage, and more juice than P but a smaller proportion (or the other way round).
    const options: [number, number][] = [];
    for (const volQ of KS3_VOLS)
      for (let pq = 10; pq <= 60; pq += 5) {
        const jq = (pq * volQ) / 100;
        const jp = (pctP * volP) / 100;
        if (Number.isInteger(jq) && pq !== pctP && Math.abs(pq - pctP) >= 5 && Math.sign(jq - jp) === -Math.sign(pq - pctP) && jq !== jp) options.push([volQ, jq]);
      }
    ensure(options.length > 0, 'a trap is possible');
    const [volQ, juiceQ] = rng.pick(options);
    return { ...base, volP, pctP, volQ, juiceQ };
  },
  render(v) {
    const juice = `${v.flavour} juice`;
    if (v.level === 'foundational') {
      return {
        stem: lines(`${v.name} has a carton of ${v.flavour} squash.`, `The carton contains ${int(v.volP)} ml of squash.`, `${frac(v.fracJ!)} of the squash is ${juice}.`, 'The rest of the squash is water.'),
        parts: [part('a', 2, text(`Work out the volume of ${juice} in the carton.`)), part('b', 1, text('Work out the volume of water in the carton.'))],
      };
    }
    if (v.level === 'core') {
      const descQ = `Total volume of ${v.flavour} squash is\n${int(v.volQ)} millilitres\n${frac(v.fracJ!)} of the total volume is ${juice}\nand the remainder is water`;
      return { stem: twoCartons(v, descQ), parts: [single(3, text(`Work out the total volume of ${juice} in the two cartons.`))] };
    }
    const descQ = `Total volume of ${v.flavour} squash is\n${int(v.volQ)} millilitres\n${int(v.juiceQ)} millilitres of the total volume is ${juice}\nand the remainder is water`;
    return { stem: twoCartons(v, descQ), parts: [single(3, text(`Which carton has the greater proportion of ${juice}?`), text('You must show how you get your answer.'))] };
  },
  answer(v) {
    if (v.level === 'foundational') {
      const j = v.fracJ!.mul(v.volP).toInt();
      return [{ text: `${int(j)} ml` }, { text: `${int(v.volP - j)} ml` }];
    }
    if (v.level === 'core') return [{ text: `${int(juiceP(v).add(v.fracJ!.mul(v.volQ)).toInt())} ml` }];
    const pQ = Q.of(v.juiceQ * 100, v.volQ);
    return [{ text: `Carton ${Q.of(v.pctP).gt(pQ) ? 'P' : 'Q'} (P is ${v.pctP}% juice, Q is ${dec(pQ)}% juice)` }];
  },
  markScheme(v) {
    if (v.level === 'foundational') {
      const f = v.fracJ!;
      const j = f.mul(v.volP).toInt();
      return [
        [step('M1', `${int(v.volP)} ${DIV} ${f.d} ${TIMES} ${f.n}`, `To find ${frac(f)}, divide by ${f.d} and multiply by ${f.n}.`), step('A1', `${int(j)} ml`, 'Give the units.')],
        [step('B1', `${int(v.volP)} ${MINUS} ${int(j)} = ${int(v.volP - j)} ml`, 'The water is whatever is not juice.')],
      ];
    }
    if (v.level === 'core') {
      const jP = juiceP(v).toInt();
      const f = v.fracJ!;
      const jQ = f.mul(v.volQ).toInt();
      return [
        [
          step('P1', `${v.pctP}% of ${int(v.volP)} = ${v.pctP} ${DIV} 100 ${TIMES} ${int(v.volP)} = ${int(jP)} ml`, 'Carton P: find the percentage of the total.'),
          step('P1', `${frac(f)} of ${int(v.volQ)} = ${int(v.volQ)} ${DIV} ${f.d} ${TIMES} ${f.n} = ${int(jQ)} ml`, 'Carton Q: find the fraction of the total.'),
          step('A1', `${int(jP)} + ${int(jQ)} = ${int(jP + jQ)} ml`, 'Add the juice in the two cartons.'),
        ],
      ];
    }
    const pQ = Q.of(v.juiceQ * 100, v.volQ);
    const winner = Q.of(v.pctP).gt(pQ) ? 'P' : 'Q';
    return [
      [
        step('P1', `Carton Q: $\\frac{${v.juiceQ}}{${v.volQ}}$ ${TIMES} 100 = ${dec(pQ)}%`, 'Write the juice in carton Q as a percentage of the whole carton.'),
        step('P1', `Carton P: ${v.pctP}%   Carton Q: ${dec(pQ)}%`, 'Compare percentages, not volumes: the cartons are different sizes.'),
        step('C1', `${v.pctP}% ${winner === 'P' ? '>' : '<'} ${dec(pQ)}%, so carton ${winner}`, 'Write a clear conclusion that uses your figures.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'foundational') {
      // Water as the other fraction of the carton.
      const water = Q.of(1).sub(v.fracJ!).mul(v.volP);
      return answers[1].text === `${int(water.toInt())} ml` && answers[0].text === `${int(v.volP - water.toInt())} ml` ? [] : ['volumes'];
    }
    if (v.level === 'core') {
      // In hundredths of a millilitre, as whole numbers.
      const total = v.pctP * v.volP + (100 * Number(v.fracJ!.n) * v.volQ) / Number(v.fracJ!.d);
      return answers[0].text === `${int(total / 100)} ml` ? [] : ['total'];
    }
    // Cross-multiply: juiceQ / volQ against pctP / 100.
    const s = Math.sign(v.pctP * v.volQ - 100 * v.juiceQ);
    return s !== 0 && answers[0].text.startsWith(`Carton ${s > 0 ? 'P' : 'Q'} `) ? [] : ['carton'];
  },
};

/** Ratios whose share of juice is an exact percentage to at most 1 decimal place. */
const H_RATIOS = RATIOS.filter(([a, b]) => Q.of(100 * a, a + b).terminatesWithin(1));
const juiceQr = (v: V) => Q.of(v.ratioQ[0], v.ratioQ[0] + v.ratioQ[1]).mul(v.volQ);
const descRatio = (v: V) => `Total volume of ${v.flavour} squash is\n${int(v.volQ)} millilitres\n${v.flavour} juice : water = ${ratio(...v.ratioQ)}`;
/** Percentage of juice when the two cartons are poured together. */
const mixPct = (v: V) => juiceP(v).add(juiceQr(v)).mul(100).div(v.volP + v.volQ);

/**
 * Higher: total water from a percentage and a ratio (Practice), how much water to
 * add to dilute a carton to a given percentage, a reverse problem (Apply), and the
 * percentage of juice when the cartons are mixed, against a claim that just
 * averages the two percentages (Extend).
 */
const higher: Version = {
  generate(rng, base, calc) {
    const vols = VOLS[calc];
    const pcts = calc === 'non-calc' ? [10, 15, 20, 25, 30, 35, 40, 45] : [12, 15, 18, 20, 24, 25, 30, 32, 35, 36, 40, 45];
    if (base.level === 'core') {
      const options: [number, number, number][] = [];
      for (const volP of vols)
        for (const pctP of pcts)
          for (const target of [5, 8, 10, 12, 15, 20, 25, 30]) {
            const juice = Q.of(pctP * volP, 100);
            const newVol = juice.mul(100).div(target);
            if (target < pctP && juice.isInt() && newVol.isInt() && newVol.toInt() - volP >= 50) options.push([volP, pctP, target]);
          }
      const [volP, pctP, target] = rng.pick(options);
      return { ...base, volP, pctP, target };
    }
    const options: V[] = [];
    for (const volP of vols)
      for (const pctP of pcts)
        for (const volQ of vols)
          for (const ratioQ of H_RATIOS) {
            const v = { ...base, volP, pctP, volQ, ratioQ };
            if (!juiceP(v).isInt() || !juiceQr(v).isInt() || volP === volQ) continue;
            const pQ = Q.of(100 * ratioQ[0], ratioQ[0] + ratioQ[1]);
            if (pQ.eq(pctP)) continue;
            if (base.level === 'stretch') {
              const naive = pQ.add(pctP).div(2);
              const mix = mixPct(v);
              if (!mix.terminatesWithin(1) || !naive.terminatesWithin(1) || Math.abs(mix.sub(naive).toNumber()) < 2) continue;
            }
            options.push(v);
          }
    return rng.pick(options);
  },
  render(v) {
    const juice = `${v.flavour} juice`;
    if (v.level === 'core') {
      return {
        stem: lines(`${capital(v.flavour)} squash is made from ${juice} and water.`, `${v.name} has a carton of ${v.flavour} squash.`, `The carton contains ${int(v.volP)} ml of squash.`, `${v.pctP}% of the squash is ${juice}.`, `${v.name} adds water to the squash until ${v.target}% of the squash is ${juice}.`),
        parts: [single(3, text('Work out how much water is added.'))],
      };
    }
    if (v.level === 'foundational') return { stem: twoCartons(v, descRatio(v)), parts: [single(3, text('Work out the total volume of water in the two cartons.'))] };
    const naive = Q.of(100 * v.ratioQ[0], v.ratioQ[0] + v.ratioQ[1]).add(v.pctP).div(2);
    return {
      stem: [...twoCartons(v, descRatio(v)), text(`${v.name} pours all the squash from both cartons into a jug.`)],
      parts: [single(4, text(`${v.name} says, “The squash in the jug is ${dec(naive)}% ${juice}.”`), text(`Is ${v.name} right?`), text('You must show how you get your answer.'))],
    };
  },
  answer(v) {
    if (v.level === 'core') return [{ text: `${int(juiceP(v).mul(100).div(v.target!).toInt() - v.volP)} ml` }];
    if (v.level === 'foundational') return [{ text: `${int(v.volP + v.volQ - juiceP(v).toInt() - juiceQr(v).toInt())} ml` }];
    return [{ text: `No, the squash in the jug is ${dec(mixPct(v))}% juice` }];
  },
  markScheme(v) {
    const jP = juiceP(v).toInt();
    if (v.level === 'core') {
      const newVol = juiceP(v).mul(100).div(v.target!).toInt();
      return [
        [
          step('P1', `${v.pctP}% of ${int(v.volP)} = ${int(jP)} ml of juice`, 'Adding water does not change the amount of juice.'),
          step('P1', `${v.target}% = ${int(jP)} ml, so 100% = ${int(jP)} ${DIV} ${v.target} ${TIMES} 100 = ${int(newVol)} ml`, `The ${int(jP)} ml of juice is now ${v.target}% of the squash: find 100%.`),
          step('A1', `${int(newVol)} ${MINUS} ${int(v.volP)} = ${int(newVol - v.volP)} ml`, 'Take away what was in the carton to start with.'),
        ],
      ];
    }
    const [a, b] = v.ratioQ;
    const jQ = juiceQr(v).toInt();
    const qStep = step('P1', `${int(v.volQ)} ${DIV} ${a + b} = ${int(v.volQ / (a + b))}, juice ${int(jQ)} ml, water ${int(v.volQ - jQ)} ml`, `Carton Q: ${a} + ${b} = ${a + b} parts, so find one part first.`);
    if (v.level === 'foundational') {
      return [
        [
          step('P1', `${100 - v.pctP}% of ${int(v.volP)} = ${int(v.volP - jP)} ml of water`, `Carton P: ${100 - v.pctP}% of it is water.`),
          qStep,
          step('A1', `${int(v.volP - jP)} + ${int(v.volQ - jQ)} = ${int(v.volP + v.volQ - jP - jQ)} ml`, 'Add the water from both cartons.'),
        ],
      ];
    }
    const mix = mixPct(v);
    return [
      [
        step('P1', `${v.pctP}% of ${int(v.volP)} = ${int(jP)} ml of juice in P`, 'Find the juice in carton P.'),
        qStep,
        step('P1', `$\\frac{${jP} + ${jQ}}{${v.volP} + ${v.volQ}}$ ${TIMES} 100 = $\\frac{${jP + jQ}}{${v.volP + v.volQ}}$ ${TIMES} 100 = ${dec(mix)}%`, 'Total juice as a percentage of the total squash in the jug.'),
        step('C1', `No, it is ${dec(mix)}%, not ${dec(Q.of(100 * a, a + b).add(v.pctP).div(2))}%`, 'The cartons hold different amounts, so you cannot just average the two percentages.'),
      ],
    ];
  },
  check(v, answers) {
    if (v.level === 'core') {
      // Try adding water 1 ml at a time.
      const juice = (v.pctP * v.volP) / 100;
      let added = 0;
      while (juice * 100 > v.target! * (v.volP + added)) added++;
      return juice * 100 === v.target! * (v.volP + added) && answers[0].text === `${int(added)} ml` ? [] : ['water added'];
    }
    // Volumes in hundredths of a millilitre.
    const [a, b] = v.ratioQ;
    const waterP = (100 - v.pctP) * v.volP;
    const waterQ = (100 * b * v.volQ) / (a + b);
    if (v.level === 'foundational') return answers[0].text === `${int((waterP + waterQ) / 100)} ml` ? [] : ['water'];
    const juiceAll = (v.pctP * v.volP + (100 * a * v.volQ) / (a + b)) / 100;
    const want = Q.of(Math.round(juiceAll * 1000), (v.volP + v.volQ) * 10);
    const naive = (v.pctP + (100 * a) / (a + b)) / 2;
    return answers[0].text === `No, the squash in the jug is ${dec(want)}% juice` && Math.abs(want.toNumber() - naive) > 1 ? [] : ['mixture'];
  },
};
