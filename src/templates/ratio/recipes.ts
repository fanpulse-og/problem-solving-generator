import { defineTemplate, type MarkStep, type PartAnswer, type QuestionContent, type Tier } from '../../engine/types';
import { box, part, single, step, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { Reject, approx, dec, ensure, ratio } from '../../engine/format';
import { gcdInt } from '../../engine/rational';
import type { Rng } from '../../engine/rng';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on November 2022 3F Q20 (ingredients for 10 scones; Martin has some
 * of each and wants to make 25: he has not got enough — which ingredient?).
 * The examiner report notes that students scale correctly but then lose track
 * when comparing with what they have, so the stretch question asks for the
 * greatest number that can be made.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  /** Higher versions (see ALT). */
  e: Record<string, number>;
  name: string;
  r: number; // recipe index
  amounts: number[]; // per batch
  have: number[];
  target: number; // core: wants to make this many
}

const RECIPES = [
  { item: 'scones', batch: 10, ings: [['butter', 'g', 60, 100, 5], ['self-raising flour', 'g', 250, 400, 25], ['sugar', 'g', 20, 50, 5], ['milk', 'ml', 120, 200, 10]] },
  { item: 'pancakes', batch: 8, ings: [['plain flour', 'g', 100, 160, 10], ['milk', 'ml', 250, 350, 25], ['eggs', '', 2, 3, 1], ['butter', 'g', 15, 30, 5]] },
  { item: 'flapjacks', batch: 12, ings: [['oats', 'g', 200, 300, 25], ['butter', 'g', 100, 150, 25], ['sugar', 'g', 75, 125, 25], ['golden syrup', 'g', 50, 100, 25]] },
] as const;

const qty = (n: Q | number, unit: string) => `${dec(n instanceof Q ? n : Q.of(n))}${unit ? ` ${unit}` : ''}`;
const ingLine = (name: string, unit: string, n: number | Q) => (unit ? `${qty(n, unit)} ${name}` : `${dec(n instanceof Q ? n : Q.of(n))} ${name}`);

export default defineTemplate<V>({
  id: 'ratio-recipes',
  title: 'Recipes and best value of ingredients',
  strand: 'Ratio & Proportion',
  subtopic: 'Direct & inverse proportion',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'ratio-reasoning',
  styleByLevel: { core: 'decide' },
  calculator: 'either',

  generate({ rng, level, calc, tier }) {
    if (tier === 'H') {
      const [name] = names(rng, 1);
      return retry(() => ALT[level].gen(rng, { level, tier, e: {}, name, r: 0, amounts: [], have: [], target: 0 }));
    }
    const [name] = names(rng, 1);
    const r = rng.int(0, RECIPES.length - 1);
    const R = RECIPES[r];
    const amounts = R.ings.map(([, , lo, hi, st]) => rng.step(lo as number, hi as number, st as number));
    // Scale factors a student can handle: halves and quarters (non-calculator), any whole number of items (calculator).
    const factors = calc === 'non-calc' ? [Q.of(3, 2), Q.of(5, 2), Q.of(1, 2), Q.of(3), Q.of(5, 4), Q.of(7, 4)] : [Q.of(3, 2), Q.of(5, 2), Q.of(7, 5), Q.of(9, 5), Q.of(13, 10), Q.of(11, 4)];
    const f = rng.pick(factors);
    const target = f.mul(R.batch);
    ensure(target.isInt() && amounts.every((a) => f.mul(a).terminatesWithin(1)), 'tidy amounts');
    const isEgg = (i: number) => R.ings[i][0] === 'eggs';
    ensure(amounts.every((a, i) => !isEgg(i) || f.mul(a).isInt()), 'whole eggs');
    const v: V = { level, tier, e: {}, name, r, amounts, have: [], target: target.toInt() };
    if (level === 'foundational') return v;
    // What they have: plenty of most things, and (core) exactly one ingredient short, or none.
    const need = amounts.map((a) => f.mul(a));
    const short = level === 'core' ? (rng.chance(0.75) ? rng.int(0, amounts.length - 1) : -1) : rng.int(0, amounts.length - 1);
    v.have = need.map((n, i) => {
      const st = isEgg(i) ? 1 : (R.ings[i][4] as number);
      if (i === short) return Math.max(st, Math.floor((n.toNumber() * rng.pick([0.7, 0.8, 0.9])) / st) * st);
      return Math.ceil((n.toNumber() * rng.pick([1.1, 1.3, 1.6, 2])) / st) * st;
    });
    ensure(v.have.every((h, i) => (i === short ? Q.of(h).lt(need[i]) : Q.of(h).cmp(need[i]) >= 0)), 'exactly the intended shortage');
    if (level === 'stretch') {
      // The limiting ingredient must give a clear answer that is not a whole batch.
      const most = maxItems(v);
      ensure(most >= 2 && most % R.batch !== 0, 'the answer is not a whole number of batches');
    }
    return v;
  },

  validate(v) {
    if (v.tier === 'H') return Object.values(v.e).every((x) => x >= 0) ? [] : ['positive values'];
    return v.amounts.every((a) => a > 0) ? [] : ['amounts'];
  },

  render(v) {
    if (v.tier === 'H') return ALT[v.level].render(v);
    const R = RECIPES[v.r];
    const recipe = box(`Ingredients for ${R.batch} ${R.item}`, ...R.ings.map(([n, u], i) => ingLine(n as string, u as string, v.amounts[i])));
    if (v.level === 'foundational') {
      return { stem: [text(`Here is a list of ingredients for making ${R.batch} ${R.item}.`), recipe], parts: [single(3, text(`Work out the amount of each ingredient needed to make ${v.target} ${R.item}.`))] };
    }
    const has = box(`${v.name} has`, ...R.ings.map(([n, u], i) => ingLine(n as string, u as string, v.have[i])));
    if (v.level === 'core') {
      return {
        stem: [text(`Here is a list of ingredients for making ${R.batch} ${R.item}.`), recipe, text(`${v.name} wants to make ${v.target} ${R.item}.`), has],
        parts: [single(4, text(`Has ${v.name} got enough of each ingredient to make ${v.target} ${R.item}?`), text('You must show how you get your answer.'))],
      };
    }
    return {
      stem: [text(`Here is a list of ingredients for making ${R.batch} ${R.item}.`), recipe, has],
      parts: [single(4, text(`Work out the greatest number of ${R.item} that ${v.name} can make.`))],
    };
  },

  answer(v) {
    if (v.tier === 'H') return ALT[v.level].answer(v);
    const R = RECIPES[v.r];
    const f = Q.of(v.target, R.batch);
    if (v.level === 'foundational') return [{ text: R.ings.map(([n, u], i) => ingLine(n as string, u as string, f.mul(v.amounts[i]))).join(', ') }];
    if (v.level === 'core') {
      const shortI = R.ings.findIndex((_, i) => Q.of(v.have[i]).lt(f.mul(v.amounts[i])));
      if (shortI < 0) return [{ text: 'Yes: there is enough of every ingredient' }];
      const [n, u] = R.ings[shortI];
      return [{ text: `No: ${v.name} needs ${qty(f.mul(v.amounts[shortI]), u as string)} of ${n} but only has ${qty(v.have[shortI], u as string)}`.replace(/needs (\d+(?:\.\d+)?) of eggs but only has (\d+)/, 'needs $1 eggs but only has $2') }];
    }
    return [{ text: `${maxItems(v)} ${R.item}` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return ALT[v.level].scheme(v);
    const R = RECIPES[v.r];
    const f = Q.of(v.target, R.batch);
    const scale = `${v.target} ${DIV} ${R.batch} = ${dec(f)}`;
    if (v.level === 'foundational') {
      return [
        [
          step('M1', scale, `Scale factor: how many lots of ${R.batch} ${R.item} you need.`),
          step('M1', R.ings.map(([n], i) => `${n}: ${v.amounts[i]} ${TIMES} ${dec(f)}`).join(', '), 'Multiply every ingredient by the same scale factor.'),
          step('A1', R.ings.map(([n, u], i) => ingLine(n as string, u as string, f.mul(v.amounts[i]))).join(', '), 'All the ingredients, with units.'),
        ],
      ];
    }
    if (v.level === 'core') {
      const shortI = R.ings.findIndex((_, i) => Q.of(v.have[i]).lt(f.mul(v.amounts[i])));
      return [
        [
          step('P1', scale, `Scale up from ${R.batch} to ${v.target}.`),
          step('P1', R.ings.map(([n, u], i) => `${n} ${qty(f.mul(v.amounts[i]), u as string)}`).join(', '), 'Work out how much of EACH ingredient is needed.'),
          step('A1', R.ings.map(([, u], i) => `${qty(f.mul(v.amounts[i]), u as string)} ${Q.of(v.have[i]).cmp(f.mul(v.amounts[i])) >= 0 ? '⩽' : '>'} ${qty(v.have[i], u as string)}`).join('; '), 'Compare each one with what is available.'),
          step('C1', shortI < 0 ? 'Yes, there is enough of everything' : `No, not enough ${R.ings[shortI][0]}`, 'Say which ingredient is short, with the numbers that show it.'),
        ],
      ];
    }
    const per = R.ings.map((_, i) => Math.floor((v.have[i] * R.batch) / v.amounts[i]));
    const lim = per.indexOf(Math.min(...per));
    const [ln, lu] = R.ings[lim];
    return [
      [
        step('P1', R.ings.map(([n], i) => `${n}: ${v.have[i]} ${DIV} ${v.amounts[i]} = ${approx(Q.of(v.have[i], v.amounts[i]))}`).join(', '), 'How many batches each ingredient would make on its own.'),
        step('P1', `${ln} runs out first`, 'The ingredient that makes the fewest batches limits the number of items.'),
        step('P1', `${v.have[lim]}${lu ? ` ${lu}` : ''} ${DIV} ${v.amounts[lim]} ${TIMES} ${R.batch} = ${approx(Q.of(v.have[lim] * R.batch, v.amounts[lim]))}`, `Convert to a number of ${R.item}.`),
        step('A1', `${maxItems(v)} ${R.item}`, 'Round DOWN: you cannot make part of one.'),
      ],
    ];
  },

  check(v, answers) {
    if (v.tier === 'H') return ALT[v.level].check(v, answers);
    const p: string[] = [];
    const R = RECIPES[v.r];
    if (v.level === 'foundational') {
      // Unitary method: amount for one item, then times the target.
      const got = (answers[0].text.match(/\d+(?:\.\d+)?/g) ?? []).map((s) => Q.of(s));
      R.ings.forEach((_, i) => {
        if (!got[i] || !got[i].eq(Q.of(v.amounts[i], R.batch).mul(v.target))) p.push(`ingredient ${i}`);
      });
      return p;
    }
    // Try making 1, 2, 3, … items until something runs out.
    const canMake = (n: number) => R.ings.every((_, i) => v.amounts[i] * n <= v.have[i] * R.batch);
    if (v.level === 'core') {
      if (answers[0].text.startsWith('Yes') !== canMake(v.target)) p.push('decision');
      return p;
    }
    let n = 0;
    while (canMake(n + 1)) n++;
    if (answers[0].text !== `${n} ${R.item}`) p.push(`expected ${n}`);
    return p;
  },

  key: (v) => (v.tier === 'H' ? `H|${v.level}|${JSON.stringify(v.e)}|` : '') + `${v.r}|${v.amounts}|${v.have}|${v.target}`,
});

function maxItems(v: V): number {
  const R = RECIPES[v.r];
  return Math.min(...R.ings.map((_, i) => Math.floor((v.have[i] * R.batch) / v.amounts[i])));
}

// ---------------------------------------------------------------- Higher
// KS3 and Foundation keep the questions above. Higher writes a recipe as a
// ratio and scales from a mass in kg, adds two recipes that share an ingredient
// sold in blocks, and works backwards from a difference between two ingredients.

interface Alt {
  gen: (rng: Rng, v: V) => V;
  render: (v: V) => QuestionContent;
  answer: (v: V) => PartAnswer[];
  scheme: (v: V) => MarkStep[][];
  check: (v: V, a: PartAnswer[]) => string[];
}
function retry<T>(f: () => T): T {
  for (let i = 0; ; i++) {
    try {
      return f();
    } catch (e) {
      if (!(e instanceof Reject) || i >= 200) throw e;
    }
  }
}
/** Ingredient indices measured in grams. */
const grams = (r: number) => RECIPES[r].ings.map((x, i) => (x[1] === 'g' ? i : -1)).filter((i) => i >= 0);
const pick = (rng: Rng, r: number) => RECIPES[r].ings.map(([, , lo, hi, st]) => rng.step(lo as number, hi as number, st as number));
const recipeBox = (r: number, amounts: number[]) => box(`Ingredients for ${RECIPES[r].batch} ${RECIPES[r].item}`, ...RECIPES[r].ings.map(([n, u], i) => ingLine(n as string, u as string, amounts[i])));
const BUTTER = [0, 3, 1]; // index of butter in each recipe
const kg = (g: number) => `${dec(Q.of(g, 1000))} kg`;

const ALT: Record<V['level'], Alt> = {
  // Practice: two ingredients as a ratio, then scale from an amount in kg.
  foundational: {
    gen(rng, v) {
      const r = rng.int(0, RECIPES.length - 1);
      const amounts = pick(rng, r);
      const [i, j] = rng.sample(grams(r), 2);
      ensure(amounts[i] !== amounts[j], 'different amounts');
      const X = rng.step(1, 6, 1) * 500 + rng.pick([0, 250]);
      ensure(X !== amounts[i] && Q.of(X * amounts[j], amounts[i]).terminatesWithin(1), 'a tidy amount');
      return { ...v, r, amounts, e: { i, j, X } };
    },
    render(v) {
      const R = RECIPES[v.r];
      const { i, j, X } = v.e;
      const [ni, nj] = [R.ings[i][0], R.ings[j][0]];
      return {
        stem: [text(`Here is a list of ingredients for making ${R.batch} ${R.item}.`), recipeBox(v.r, v.amounts)],
        parts: [
          part('a', 1, text(`Write the ratio  ${ni} : ${nj}  in its simplest form.`)),
          part('b', 2, text(`${v.name} uses all of ${kg(X)} of ${ni} to make ${R.item} with this recipe.`), text(`How many grams of ${nj} does ${v.name} need?`)),
        ],
      };
    },
    answer(v) {
      const { i, j, X } = v.e;
      const g = gcdInt(v.amounts[i], v.amounts[j]);
      return [{ text: ratio(v.amounts[i] / g, v.amounts[j] / g) }, { text: `${dec(Q.of(X * v.amounts[j], v.amounts[i]))} g` }];
    },
    scheme(v) {
      const R = RECIPES[v.r];
      const { i, j, X } = v.e;
      const [ai, aj] = [v.amounts[i], v.amounts[j]];
      const g = gcdInt(ai, aj);
      return [
        [step('B1', `${ai} : ${aj} = ${ratio(ai / g, aj / g)}`, `Divide both by ${g}, the highest common factor.`)],
        [step('M1', `${kg(X)} = ${X} g; ${X} ${DIV} ${ai / g} ${TIMES} ${aj / g}`, `Change kg to g, then use the ratio: ${R.ings[j][0]} is ${frac2(aj / g, ai / g)} of the ${R.ings[i][0]}.`), step('A1', `${dec(Q.of(X * aj, ai))} g`, 'Check the units: grams.')],
      ];
    },
    check(v, a) {
      // Scale factor from the recipe: X ÷ (amount in the recipe).
      const { i, j, X } = v.e;
      const f = Q.of(X, v.amounts[i]);
      const p: string[] = [];
      const [x, y] = a[0].text.split(' : ').map(Number);
      if (x * v.amounts[j] !== y * v.amounts[i] || gcdInt(x, y) !== 1) p.push('ratio');
      if (a[1].text !== `${dec(f.mul(v.amounts[j]))} g`) p.push('amount');
      return p;
    },
  },
  // Apply: two recipes share butter, sold in 250 g blocks.
  core: {
    gen(rng, v) {
      const [r1, r2] = rng.sample([0, 1, 2], 2);
      const a1 = pick(rng, r1);
      const a2 = pick(rng, r2);
      const f1 = rng.pick([Q.of(3, 2), Q.of(2), Q.of(5, 2), Q.of(3), Q.of(4)]);
      const f2 = rng.pick([Q.of(3, 2), Q.of(2), Q.of(5, 2), Q.of(3), Q.of(4)]);
      const b = f1.mul(a1[BUTTER[r1]]).add(f2.mul(a2[BUTTER[r2]]));
      ensure(f1.mul(a1[BUTTER[r1]]).isInt() && f2.mul(a2[BUTTER[r2]]).isInt() && b.toInt() % 250 !== 0, 'butter needs rounding up to whole blocks');
      return { ...v, r: r1, amounts: a1, e: { r2, T1: f1.mul(RECIPES[r1].batch).toInt(), T2: f2.mul(RECIPES[r2].batch).toInt(), b1: a1[BUTTER[r1]], b2: a2[BUTTER[r2]] } };
    },
    render(v) {
      const { r2, T1, T2, b1, b2 } = v.e;
      const [A, B] = [RECIPES[v.r], RECIPES[r2]];
      return {
        stem: [text(`${v.name} is making ${A.item} and ${B.item} for a party.`), box(`${A.batch} ${A.item}`, `${b1} g butter`), box(`${B.batch} ${B.item}`, `${b2} g butter`), text(`${v.name} wants to make ${T1} ${A.item} and ${T2} ${B.item}.`), text('Butter is sold in 250 g blocks.')],
        parts: [single(4, text(`Work out the least number of blocks of butter ${v.name} needs to buy.`))],
      };
    },
    answer(v) {
      const { r2, T1, T2, b1, b2 } = v.e;
      const b = Q.of(T1 * b1, RECIPES[v.r].batch).add(Q.of(T2 * b2, RECIPES[r2].batch));
      return [{ text: `${Math.ceil(b.toNumber() / 250)} blocks` }];
    },
    scheme(v) {
      const { r2, T1, T2, b1, b2 } = v.e;
      const [A, B] = [RECIPES[v.r], RECIPES[r2]];
      const x = Q.of(T1 * b1, A.batch).toInt();
      const y = Q.of(T2 * b2, B.batch).toInt();
      return [
        [
          step('P1', `${A.item}: ${T1} ${DIV} ${A.batch} = ${dec(Q.of(T1, A.batch))}, ${b1} ${TIMES} ${dec(Q.of(T1, A.batch))} = ${x} g`, `Scale the butter for ${T1} ${A.item}.`),
          step('P1', `${B.item}: ${T2} ${DIV} ${B.batch} = ${dec(Q.of(T2, B.batch))}, ${b2} ${TIMES} ${dec(Q.of(T2, B.batch))} = ${y} g`, `Scale the butter for ${T2} ${B.item}.`),
          step('P1', `${x} + ${y} = ${x + y} g; ${x + y} ${DIV} 250 = ${approx(Q.of(x + y, 250))}`, 'Total butter, then how many blocks that is.'),
          step('A1', `${Math.ceil((x + y) / 250)} blocks`, 'Round UP: a part block is not enough, so buy a whole one.'),
        ],
      ];
    },
    check(v, a) {
      // Add blocks one at a time until there is enough butter for both.
      const { r2, T1, T2, b1, b2 } = v.e;
      const need = Q.of(T1 * b1, RECIPES[v.r].batch).add(Q.of(T2 * b2, RECIPES[r2].batch));
      let n = 0;
      while (need.gt(n * 250)) n++;
      return a[0].text === `${n} blocks` ? [] : [`expected ${n}`];
    },
  },
  // Extend: from the difference between two ingredients back to the number made.
  stretch: {
    gen(rng, v) {
      const r = rng.int(0, RECIPES.length - 1);
      const amounts = pick(rng, r);
      const [i, j] = rng.sample(grams(r), 2);
      ensure(amounts[i] > amounts[j], 'more of the first');
      const f = rng.pick([Q.of(3, 2), Q.of(5, 2), Q.of(3), Q.of(7, 2), Q.of(4), Q.of(5), Q.of(5, 4), Q.of(9, 4)]);
      const k = rng.pick(RECIPES[r].ings.map((_, x) => x).filter((x) => x !== i && x !== j));
      const n = f.mul(RECIPES[r].batch);
      ensure(n.isInt() && f.mul(amounts[i] - amounts[j]).isInt() && f.mul(amounts[k]).terminatesWithin(1), 'whole numbers');
      ensure(RECIPES[r].ings[k][0] !== 'eggs' || f.mul(amounts[k]).isInt(), 'whole eggs');
      return { ...v, r, amounts, e: { i, j, k, n: n.toInt() } };
    },
    render(v) {
      const R = RECIPES[v.r];
      const { i, j, k, n } = v.e;
      const D = (n * (v.amounts[i] - v.amounts[j])) / R.batch;
      const [nk, uk] = R.ings[k];
      return {
        stem: [text(`Here is a list of ingredients for making ${R.batch} ${R.item}.`), recipeBox(v.r, v.amounts), text(`${v.name} makes some ${R.item} using this recipe.`), text(`${v.name} uses ${D} g more ${R.ings[i][0]} than ${R.ings[j][0]}.`)],
        parts: [part('a', 3, text(`Work out how many ${R.item} ${v.name} makes.`)), part('b', 1, text(uk ? `How much ${nk} does ${v.name} use?` : `How many ${nk} does ${v.name} use?`))],
      };
    },
    answer(v) {
      const R = RECIPES[v.r];
      const { k, n } = v.e;
      return [{ text: `${n} ${R.item}` }, { text: ingLine(R.ings[k][0] as string, R.ings[k][1] as string, Q.of(n * v.amounts[k], R.batch)) }];
    },
    scheme(v) {
      const R = RECIPES[v.r];
      const { i, j, k, n } = v.e;
      const d = v.amounts[i] - v.amounts[j];
      const D = (n * d) / R.batch;
      const f = Q.of(n, R.batch);
      return [
        [
          step('P1', `In the recipe: ${v.amounts[i]} ${MINUS} ${v.amounts[j]} = ${d} g more ${R.ings[i][0]}`, `The difference for ${R.batch} ${R.item}.`),
          step('P1', `${D} ${DIV} ${d} = ${dec(f)}`, 'How many times bigger the difference is: the scale factor.'),
          step('A1', `${dec(f)} ${TIMES} ${R.batch} = ${n} ${R.item}`, 'Scale the number of items by the same factor.'),
        ],
        [step('B1', `${v.amounts[k]} ${TIMES} ${dec(f)} = ${ingLine(R.ings[k][0] as string, R.ings[k][1] as string, f.mul(v.amounts[k]))}`, 'Every ingredient is scaled by the same factor.')],
      ];
    },
    check(v, a) {
      // Try every number of items until the difference matches.
      const R = RECIPES[v.r];
      const { i, j, k, n } = v.e;
      const D = Q.of(n * (v.amounts[i] - v.amounts[j]), R.batch);
      let m = 1;
      while (m < 1000 && !Q.of(m * (v.amounts[i] - v.amounts[j]), R.batch).eq(D)) m++;
      const amt = (Q.of(v.amounts[k], R.batch).mul(m));
      return a[0].text === `${m} ${R.item}` && a[1].text === ingLine(R.ings[k][0] as string, R.ings[k][1] as string, amt) ? [] : ['items'];
    },
  },
};

function frac2(n: number, d: number): string {
  return n % d === 0 ? `${n / d} times` : `$\\frac{${n}}{${d}}$`;
}
