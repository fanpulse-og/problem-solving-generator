import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { ensure, int } from '../../engine/format';
import { names } from '../../contexts/names';

/**
 * Samples and populations. Written for this site.
 *
 * - KS3/F: scale a random sample up to the population (and why random?); a
 *   sample table scaled up, with a difference; is a claim about the population
 *   supported by the sample?
 * - H: stratified sampling — how many from one group; the sample size from the
 *   number taken from one group; the sample size when one group gives k more
 *   than another.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  ctx: number;
  pop: number; // population size
  n: number; // sample size
  counts: number[]; // F: sample counts per category; H: group sizes in the population
  ask: number[]; // indexes the question asks about
  k: number; // H stretch: difference in the sample
}

const F_CTX = [
  { place: 'a school', who: 'students', q: 'how they travel to school', cats: ['Walk', 'Bus', 'Car', 'Cycle'], head: 'Travel', yes: 'walk to school' },
  { place: 'a town', who: 'adults', q: 'which sport they watch most', cats: ['Football', 'Tennis', 'Cricket', 'Rugby'], head: 'Sport', yes: 'own a dog' },
  { place: 'a sports club', who: 'members', q: 'which session they prefer', cats: ['Morning', 'Afternoon', 'Evening', 'Weekend'], head: 'Session', yes: 'are under 18 years old' },
  { place: 'a factory', who: 'workers', q: 'which shift they work', cats: ['Early', 'Day', 'Late', 'Night'], head: 'Shift', yes: 'cycle to work' },
] as const;
const H_CTX = [
  { whole: 'a school', who: 'students', groups: ['Year 7', 'Year 8', 'Year 9', 'Year 10', 'Year 11'], head: 'Year group', unit: 'students' },
  { whole: 'a company', who: 'employees', groups: ['Sales', 'Office', 'Warehouse', 'Delivery'], head: 'Department', unit: 'employees' },
  { whole: 'a gym', who: 'members', groups: ['Under 25', '25 to 39', '40 to 59', '60 and over'], head: 'Age group', unit: 'members' },
  { whole: 'an orchestra', who: 'members', groups: ['Strings', 'Woodwind', 'Brass', 'Percussion'], head: 'Section', unit: 'members' },
] as const;

const H = (v: V) => v.tier === 'H';
/** n split into k parts, each at least min. */
function partition(rng: Rng, n: number, k: number, min: number): number[] {
  const m = n - k * (min - 1);
  const cuts = rng.sample(Array.from({ length: m - 1 }, (_, i) => i + 1), k - 1).sort((x, y) => x - y);
  return [...cuts, m].map((c, i) => c - (i ? cuts[i - 1] : 0) + min - 1);
}

export default defineTemplate<V>({
  id: 'stats-sampling',
  title: 'Samples, populations and stratified sampling',
  strand: 'Statistics',
  subtopic: 'Sampling & estimation',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'decide' },
  calculator: 'calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    const base = { level, tier, name, k: 0 };
    if (tier !== 'H') {
      const ctx = rng.int(0, F_CTX.length - 1);
      if (level === 'foundational') {
        const n = rng.pick([20, 25, 40, 50, 60, 80]);
        const pop = n * rng.int(8, 30);
        const yes = rng.int(Math.ceil(n / 10), Math.floor(n / 2));
        return { ...base, ctx, pop, n, counts: [yes], ask: [] };
      }
      if (level === 'core') {
        const n = rng.pick([40, 50, 60, 80]);
        const pop = n * rng.int(10, 30);
        const counts = partition(rng, n, 4, 3);
        const [a, b] = rng.sample([0, 1, 2, 3], 2);
        ensure(counts[a] > counts[b], 'a more than b');
        return { ...base, ctx, pop, n, counts, ask: [a, b] };
      }
      // A claim "more than 1/d of the population" — the sample says yes or no, clearly.
      const n = rng.pick([40, 50, 60, 80, 100]);
      const pop = n * rng.int(10, 40);
      const d = rng.pick([3, 4, 5]);
      const near = Math.round(n / d);
      const yes = near + rng.pick([-6, -5, -4, 4, 5, 6]);
      ensure(yes > 0 && (yes * pop) % n === 0 && (pop % d === 0), 'whole numbers');
      return { ...base, ctx, pop, n, counts: [yes], ask: [d] };
    }
    const ctx = rng.int(0, H_CTX.length - 1);
    const g = H_CTX[ctx].groups.length;
    // Population = sample size × r, every group a multiple of r, so the stratified numbers are whole.
    const n = rng.pick([20, 25, 30, 40, 50, 60]);
    const r = rng.pick([10, 12, 15, 20, 25]);
    const parts = partition(rng, n, g, 2);
    const counts = parts.map((p) => p * r);
    const pop = n * r;
    if (level === 'foundational') return { ...base, ctx, pop, n, counts, ask: rng.sample(Array.from({ length: g }, (_, i) => i), 2) };
    if (level === 'core') return { ...base, ctx, pop, n, counts, ask: rng.sample(Array.from({ length: g }, (_, i) => i), 2) };
    const [a, b] = rng.sample(Array.from({ length: g }, (_, i) => i), 2);
    ensure(parts[a] > parts[b], 'a bigger group');
    return { ...base, ctx, pop, n, counts, ask: [a, b], k: parts[a] - parts[b] };
  },

  validate(v) {
    return v.counts.every((x) => x > 0) && v.n < v.pop ? [] : ['counts'];
  },

  render(v) {
    if (!H(v)) {
      const c = F_CTX[v.ctx];
      const intro = text(`There are ${int(v.pop)} ${c.who} at ${c.place}.`);
      if (v.level === 'foundational')
        return {
          stem: [intro, text(`${v.name} takes a random sample of ${v.n} of these ${c.who}.`), text(`${v.counts[0]} of the ${c.who} in the sample ${c.yes}.`)],
          parts: [part('a', 2, text(`Work out an estimate for the number of the ${int(v.pop)} ${c.who} who ${c.yes}.`)), part('b', 1, text(`Why should ${v.name} take a random sample?`))],
        };
      if (v.level === 'core')
        return {
          stem: [intro, text(`${v.name} asks a random sample of ${v.n} of these ${c.who} ${c.q}.`), text('The table shows the results.'), table({ header: [c.head, 'Number of ' + c.who], rows: c.cats.map((cat, i) => [cat, String(v.counts[i])]) })],
          parts: [part('a', 2, text(`Work out an estimate for the number of the ${int(v.pop)} ${c.who} who answered ${c.cats[v.ask[0]]}.`)), part('b', 2, text(`Estimate how many more of the ${int(v.pop)} ${c.who} answered ${c.cats[v.ask[0]]} than answered ${c.cats[v.ask[1]]}.`))],
        };
      return {
        stem: [intro, text(`${v.name} takes a random sample of ${v.n} of these ${c.who}.`), text(`${v.counts[0]} of the ${c.who} in the sample ${c.yes}.`)],
        parts: [single(3, text(`${v.name} says, “More than ${frac1(v.ask[0])} of the ${int(v.pop)} ${c.who} ${c.yes}.”`), text(`Does the sample support what ${v.name} says? You must show your working.`))],
      };
    }
    const c = H_CTX[v.ctx];
    const tbl = table({ header: [c.head, `Number of ${c.unit}`], rows: c.groups.map((gname, i) => [gname, int(v.counts[i])]) });
    const intro = [text(`The table shows information about the ${int(v.pop)} ${c.who} at ${c.whole}.`), tbl];
    const [a, b] = v.ask;
    if (v.level === 'foundational')
      return {
        stem: [...intro, text(`${v.name} takes a sample of ${v.n} of these ${c.who}, stratified by ${c.head.toLowerCase()}.`)],
        parts: [part('a', 2, text(`Work out the number of ${c.groups[a]} ${c.who} in the sample.`)), part('b', 1, text(`Work out the number of ${c.groups[b]} ${c.who} in the sample.`))],
      };
    if (v.level === 'core') {
      const inA = (v.counts[a] * v.n) / v.pop;
      return {
        stem: [...intro, text(`${v.name} takes a sample stratified by ${c.head.toLowerCase()}.`), text(`There are ${inA} ${c.groups[a]} ${c.who} in the sample.`)],
        parts: [part('a', 2, text('Work out the total number of ' + c.who + ' in the sample.')), part('b', 1, text(`How many ${c.groups[b]} ${c.who} are in the sample?`))],
      };
    }
    return {
      stem: [...intro, text(`${v.name} takes a sample stratified by ${c.head.toLowerCase()}.`), text(`There are ${v.k} more ${c.groups[a]} ${c.who} than ${c.groups[b]} ${c.who} in the sample.`)],
      parts: [single(4, text(`Work out the number of ${c.who} in the sample.`))],
    };
  },

  answer(v) {
    if (!H(v)) {
      if (v.level === 'foundational') return [{ text: int((v.counts[0] * v.pop) / v.n) }, { text: 'So that the sample represents the population (it is not biased)' }];
      if (v.level === 'core') {
        const [a, b] = v.ask;
        return [{ text: int((v.counts[a] * v.pop) / v.n) }, { text: int(((v.counts[a] - v.counts[b]) * v.pop) / v.n) }];
      }
      const est = (v.counts[0] * v.pop) / v.n;
      const part1 = v.pop / v.ask[0];
      return [{ text: `${est > part1 ? 'Yes' : 'No'}: an estimate is ${int(est)}, which is ${est > part1 ? 'more' : 'less'} than ${int(part1)} (${frac1(v.ask[0])} of ${int(v.pop)})` }];
    }
    const [a, b] = v.ask;
    const inG = (i: number) => (v.counts[i] * v.n) / v.pop;
    if (v.level === 'foundational') return [{ text: String(inG(a)) }, { text: String(inG(b)) }];
    if (v.level === 'core') return [{ text: String(v.n) }, { text: String(inG(b)) }];
    return [{ text: String(v.n) }];
  },

  markScheme(v) {
    if (!H(v)) {
      const c = F_CTX[v.ctx];
      if (v.level === 'foundational') {
        const y = v.counts[0];
        return [
          [step('M1', `${y} ${DIV} ${v.n} ${TIMES} ${int(v.pop)}`, 'The fraction in the sample, applied to the whole population.'), step('A1', int((y * v.pop) / v.n), 'An estimate.')],
          [step('C1', 'So it is not biased / it represents everyone', `Every one of the ${c.who} has the same chance of being chosen.`)],
        ];
      }
      if (v.level === 'core') {
        const [a, b] = v.ask;
        const s = v.pop / v.n;
        return [
          [step('M1', `${v.counts[a]} ${DIV} ${v.n} ${TIMES} ${int(v.pop)}`, `${int(v.pop)} is ${s} times the sample size.`), step('A1', int(v.counts[a] * s), 'An estimate, so it may not be exact.')],
          [step('M1', `(${v.counts[a]} ${MINUS} ${v.counts[b]}) ${TIMES} ${s}`, `Or work out an estimate for ${c.cats[b]} and subtract.`), step('A1', int((v.counts[a] - v.counts[b]) * s), 'Scale up the difference in the sample.')],
        ];
      }
      const est = (v.counts[0] * v.pop) / v.n;
      const part1 = v.pop / v.ask[0];
      return [
        [
          step('M1', `${v.counts[0]} ${DIV} ${v.n} ${TIMES} ${int(v.pop)} = ${int(est)}`, 'Estimate from the sample.'),
          step('M1', `${frac1(v.ask[0])} of ${int(v.pop)} = ${int(part1)}`, `Or compare ${v.counts[0]} with ${frac1(v.ask[0])} of ${v.n}.`),
          step('C1', est > part1 ? `Yes, ${int(est)} > ${int(part1)}` : `No, ${int(est)} < ${int(part1)}`, 'A conclusion from correct figures.'),
        ],
      ];
    }
    const c = H_CTX[v.ctx];
    const [a, b] = v.ask;
    const inG = (i: number) => (v.counts[i] * v.n) / v.pop;
    if (v.level === 'foundational')
      return [
        [step('M1', `${int(v.counts[a])} ${DIV} ${int(v.pop)} ${TIMES} ${v.n}`, `The fraction of the ${c.who} in ${c.groups[a]}, times the sample size.`), step('A1', String(inG(a)), 'Each group is sampled in proportion to its size.')],
        [step('B1', String(inG(b)), `${int(v.counts[b])} ${DIV} ${int(v.pop)} ${TIMES} ${v.n}`)],
      ];
    if (v.level === 'core')
      return [
        [step('M1', `${int(v.counts[a])} ${DIV} ${int(v.pop)} = ${inG(a)} ${DIV} n`, `The same fraction of ${c.groups[a]} in the sample as in the population.`), step('A1', `n = ${inG(a)} ${TIMES} ${int(v.pop)} ${DIV} ${int(v.counts[a])} = ${v.n}`, 'Solve for n.')],
        [step('B1', String(inG(b)), `${int(v.counts[b])} ${DIV} ${int(v.pop)} ${TIMES} ${v.n}`)],
      ];
    const diff = v.counts[a] - v.counts[b];
    return [
      [
        step('M1', `${c.groups[a]}: ${int(v.counts[a])}n ${DIV} ${int(v.pop)}; ${c.groups[b]}: ${int(v.counts[b])}n ${DIV} ${int(v.pop)}`, 'Let the sample size be n.'),
        step('M1', `${int(diff)}n ${DIV} ${int(v.pop)} = ${v.k}`, 'The difference in the sample.'),
        step('M1', `n = ${v.k} ${TIMES} ${int(v.pop)} ${DIV} ${int(diff)}`, 'Solve for n.'),
        step('A1', String(v.n), `Check: ${inG(a)} ${MINUS} ${inG(b)} = ${v.k}`),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text.replace(/,/g, ''));
    const want: string[] = [];
    if (!H(v)) {
      // Scale factor population ÷ sample.
      const scale = v.pop / v.n;
      if (v.level === 'foundational') want.push(String(v.counts[0] * scale));
      else if (v.level === 'core') want.push(String(v.counts[v.ask[0]] * scale), String((v.counts[v.ask[0]] - v.counts[v.ask[1]]) * scale));
      else return got[0].startsWith(v.counts[0] * v.ask[0] > v.n ? 'Yes' : 'No') ? [] : ['claim'];
      return want.every((w, i) => got[i] === w) ? [] : [`expected ${want.join(' | ')}`];
    }
    // Try every sample size up to the population: the one that fits.
    const fit: number[] = [];
    for (let n = 1; n < v.pop; n++) {
      const s = v.counts.map((x) => (x * n) / v.pop);
      if (!s.every(Number.isInteger)) continue;
      if (v.level === 'foundational' && n === v.n) fit.push(n);
      if (v.level === 'core' && s[v.ask[0]] === (v.counts[v.ask[0]] * v.n) / v.pop) fit.push(n);
      if (v.level === 'stretch' && s[v.ask[0]] - s[v.ask[1]] === v.k) fit.push(n);
    }
    if (fit.length !== 1) return ['no unique sample size'];
    const n = fit[0];
    if (v.level === 'foundational') return got[0] === String((v.counts[v.ask[0]] * n) / v.pop) ? [] : ['stratified'];
    return got[0] === String(n) ? [] : ['size'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.ctx}|${v.pop}|${v.n}|${v.counts.join(',')}|${v.ask.join(',')}`,
});

function frac1(d: number) {
  return ['', 'all', 'half', 'a third', 'a quarter', 'a fifth'][d];
}
