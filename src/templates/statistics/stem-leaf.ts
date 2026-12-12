import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { names } from '../../contexts/names';
import { part, single, step, table, text } from '../../engine/blocks';
import { dec, ensure, reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Reading an ordered stem and leaf diagram: median and range (Practice), median
 * and a percentage (Apply), and working out a value that was added from how the
 * range changed (Extend). check() works from the raw list of values.
 *
 * That is the Foundation version. The other tiers ask something different:
 * - KS3: the mode and range; drawing the ordered diagram from a list; testing
 *   a claim about "more than half" by counting.
 * - H: quartiles and the interquartile range; comparing with another group by
 *   median and IQR; a missing leaf worked out from the interquartile range.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier; // KS3 and H only (Foundation vars are unchanged)
  order?: number[]; // KS3 core: the values in the order they were collected
  name?: string; // KS3 stretch / H core
  m2?: number; // H core: the other group's median
  q2?: number; // H core: the other group's IQR
  hole?: number; // H stretch: index (in order) of the missing leaf
  ctx: number;
  values: number[]; // sorted
  cut: number; // core: "more than cut"
  rise: number; // stretch: the range increases by this much
  low: boolean; // stretch: the new value is below the median
}

/** `more` finishes "the percentage of …"; `measure` names one value, as in "the time for this person". */
const CTX: { what: string; unit: string; one: string; more: string; measure: string; lo: number; hi: number; plural: string; list: string; other: string }[] = [
  { what: 'the times, in minutes, {n} people took to finish a puzzle', unit: 'minutes', one: 'person', more: 'people who took more than {x} minutes', measure: 'time', lo: 12, hi: 58, plural: 'times', list: 'Here are the times, in minutes, that {n} people took to finish a puzzle.', other: 'A second group of people did the same puzzle.' },
  { what: 'the ages, in years, of the {n} members of a walking club', unit: 'years', one: 'member', more: 'members who are more than {x} years old', measure: 'age', lo: 21, hi: 78, plural: 'ages', list: 'Here are the ages, in years, of the {n} members of a walking club.', other: 'There is also a cycling club.' },
  { what: 'the marks {n} students scored in a test', unit: 'marks', one: 'student', more: 'students who scored more than {x} marks', measure: 'mark', lo: 14, hi: 59, plural: 'marks', list: 'Here are the marks that {n} students scored in a test.', other: 'Some students in another class did the same test.' },
  { what: 'the heights, in cm, of {n} tomato plants', unit: 'cm', one: 'plant', more: 'plants that are more than {x} cm high', measure: 'height', lo: 23, hi: 69, plural: 'heights', list: 'Here are the heights, in cm, of {n} tomato plants.', other: 'Some tomato plants were grown in a greenhouse.' },
  { what: 'the number of pages in each of {n} magazines', unit: 'pages', one: 'magazine', more: 'magazines that have more than {x} pages', measure: 'number of pages', lo: 31, hi: 87, plural: 'numbers of pages', list: 'Here are the numbers of pages in {n} magazines.', other: 'A second shop sells some other magazines.' },
];
const median = (xs: number[]) => Q.of(xs[Math.floor((xs.length - 1) / 2)] + xs[Math.ceil((xs.length - 1) / 2)], 2);
const range = (xs: number[]) => xs[xs.length - 1] - xs[0];
const more = (v: V) => v.values.filter((x) => x > v.cut).length;
const added = (v: V) => (v.low ? v.values[0] - v.rise : v.values[v.values.length - 1] + v.rise);

function diagramRows(xs: number[]): string[][] {
  const rows: string[][] = [];
  for (let s = Math.floor(xs[0] / 10); s <= Math.floor(xs[xs.length - 1] / 10); s++) {
    rows.push([`${s}`, xs.filter((x) => Math.floor(x / 10) === s).map((x) => x % 10).join(' ')]);
  }
  return rows;
}

export default defineTemplate<V>({
  id: 'stats-stem-leaf',
  title: 'Stem and leaf diagrams',
  strand: 'Statistics',
  subtopic: 'Charts & diagrams',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'backwards' },
  calculator: 'non-calc',

  generate({ rng, level, tier }) {
    if (tier === 'KS3' || tier === 'H') return other(rng, level, tier);
    const ctx = rng.int(0, CTX.length - 1);
    const c = CTX[ctx];
    const n = level === 'core' ? 20 : rng.pick([11, 13, 15]);
    const start = Math.floor(rng.int(c.lo, c.hi - 32) / 10) * 10;
    const values = Array.from({ length: n }, () => rng.int(start + 1, start + 38)).sort((a, b) => a - b);
    // Every stem has at least one leaf, and the ends are not on a stem boundary.
    const stems = new Set(values.map((x) => Math.floor(x / 10)));
    ensure(stems.size === Math.floor(values[n - 1] / 10) - Math.floor(values[0] / 10) + 1 && stems.size >= 3, 'no empty rows');
    const v: V = { level, ctx, values, cut: 0, rise: 0, low: rng.chance(0.5) };
    if (level === 'core') {
      v.cut = rng.pick([...stems].slice(1)) * 10;
      ensure(more(v) >= 3 && more(v) <= 17, 'a sensible share');
      ensure(!values.includes(v.cut), 'no value exactly on the boundary');
    }
    if (level === 'stretch') {
      v.rise = rng.int(3, 9);
      ensure(added(v) > 0 && values[0] !== values[1] && values[n - 1] !== values[n - 2], 'a clear smallest and largest value');
    }
    return v;
  },

  validate(v) {
    return v.values.every((x, i) => i === 0 || v.values[i - 1] <= x) ? [] : ['values must be in order'];
  },

  render(v) {
    if (v.tier) return renderOther(v);
    const c = CTX[v.ctx];
    const n = v.values.length;
    const first = v.values[0];
    const stem = [
      text(`The stem and leaf diagram shows ${c.what.replace('{n}', `${n}`)}.`),
      table({ rows: diagramRows(v.values), rowHeaders: true, leftAlign: true }),
      text(`Key: ${Math.floor(first / 10)} | ${first % 10} means ${first} ${c.unit}`),
    ];
    if (v.level === 'foundational') return { stem, parts: [part('a', 2, text('Find the median.')), part('b', 2, text('Work out the range.'))] };
    if (v.level === 'core') {
      return { stem, parts: [part('a', 2, text('Find the median.')), part('b', 2, text(`Work out the percentage of the ${c.more.replace('{x}', `${v.cut}`)}.`))] };
    }
    return {
      stem: [...stem, text(`One more ${c.one} is added to the diagram.`), text(`The ${c.measure} for this ${c.one} is ${v.low ? 'less' : 'greater'} than the median.`), text(`The range increases by ${v.rise} ${c.unit}.`)],
      parts: [single(3, text(`Work out the ${c.measure} for this ${c.one}.`))],
    };
  },

  answer(v) {
    if (v.tier) return answerOther(v);
    const c = CTX[v.ctx];
    const med = { text: `${dec(median(v.values))} ${c.unit}` };
    if (v.level === 'foundational') return [med, { text: `${range(v.values)} ${c.unit}` }];
    if (v.level === 'core') return [med, { text: `${more(v) * 5}%` }];
    return [{ text: `${added(v)} ${c.unit}` }];
  },

  markScheme(v) {
    if (v.tier) return schemeOther(v);
    const c = CTX[v.ctx];
    const n = v.values.length;
    const [lo, hi] = [v.values[0], v.values[n - 1]];
    const pos = n % 2 ? `the ${(n + 1) / 2}th value` : `halfway between the ${n / 2}th and ${n / 2 + 1}th values`;
    const med = [
      step('M1', `(${n} + 1) ÷ 2 = ${dec(Q.of(n + 1, 2))}, so the median is ${pos}`, 'The diagram is already in order. Count along the leaves, row by row.'),
      step('A1', `${dec(median(v.values))} ${c.unit}`, n % 2 ? 'Remember to put the stem back in front of the leaf.' : `The two middle values are ${v.values[n / 2 - 1]} and ${v.values[n / 2]}.`),
    ];
    if (v.level === 'foundational') return [med, [step('M1', `${hi} − ${lo}`, 'Range = largest value − smallest value: the last leaf and the first leaf.'), step('A1', `${range(v.values)} ${c.unit}`, 'Use the key to read each value in full.')]];
    if (v.level === 'core') {
      return [med, [step('M1', `$\\frac{${more(v)}}{20}$`, `Count the values greater than ${v.cut}: every leaf in the rows from stem ${v.cut / 10} onwards.`), step('A1', `${more(v) * 5}%`, 'Multiply the top and bottom by 5 to get a fraction out of 100.')]];
    }
    return [
      [
        step('M1', `${hi} − ${lo} = ${range(v.values)}, so the new range is ${range(v.values) + v.rise}`, 'Find the range now, then add the increase.'),
        step('M1', `The new value is the ${v.low ? 'smallest' : 'largest'}`, `The range changed, so the new value is outside the old values. It is ${v.low ? 'less' : 'greater'} than the median, so it is at the ${v.low ? 'bottom' : 'top'}.`),
        step('A1', v.low ? `${hi} − ${range(v.values) + v.rise} = ${added(v)} ${c.unit}` : `${lo} + ${range(v.values) + v.rise} = ${added(v)} ${c.unit}`, 'Check: work out the range with your value included.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.tier || v.level !== 'foundational') return [];
    const n = v.values.length;
    return [
      { value: (n + 1) / 2, say: `That is the position of the median in the ordered list (value number ${(n + 1) / 2}). Count along the diagram to find the value in that position.` },
      { part: 1, value: v.values[n - 1], say: 'That is the biggest value. The range is the biggest value take away the smallest value.' },
    ];
  },
  check(v, answers) {
    if (v.tier) return checkOther(v, answers);
    const num = (s: string) => Number(/[\d.]+/.exec(s)?.[0]);
    const xs = [...v.values].sort((a, b) => a - b);
    // Median by removing the smallest and largest in turn.
    const mid = [...xs];
    while (mid.length > 2) {
      mid.shift();
      mid.pop();
    }
    const med = mid.reduce((s, x) => s + x, 0) / mid.length;
    if (v.level === 'stretch') {
      // Try every possible value on the stated side of the median.
      const fits = [];
      for (let x = 1; x <= 200; x++) {
        if (v.low ? x >= med : x <= med) continue;
        if (Math.max(...xs, x) - Math.min(...xs, x) === Math.max(...xs) - Math.min(...xs) + v.rise) fits.push(x);
      }
      return fits.length === 1 && fits[0] === num(answers[0].text) ? [] : ['added value'];
    }
    if (num(answers[0].text) !== med) return ['median'];
    if (v.level === 'foundational') return num(answers[1].text) === Math.max(...xs) - Math.min(...xs) ? [] : ['range'];
    let count = 0;
    for (const x of xs) if (x > v.cut) count++;
    return num(answers[1].text) * xs.length === count * 100 ? [] : ['percentage'];
  },

  key: (v) => `${v.tier ?? 'F'}|${v.level}|${v.values}|${v.cut}|${v.rise}|${v.low}|${v.order ?? ''}|${v.m2 ?? ''}|${v.q2 ?? ''}|${v.hole ?? ''}`,
});

// ---------- KS3 and Higher versions (Foundation is above, unchanged) ----------

const ord = (k: number) => `${k}${k % 100 >= 11 && k % 100 <= 13 ? 'th' : k % 10 === 1 ? 'st' : k % 10 === 2 ? 'nd' : k % 10 === 3 ? 'rd' : 'th'}`;
/** Quartiles by the (n + 1)/4 rule; n is 11, 15 or 19 so they are single values. */
const lqPos = (n: number) => (n + 1) / 4; // 1-based
const uqPos = (n: number) => (3 * (n + 1)) / 4;
const quart = (xs: number[]) => ({ lq: xs[lqPos(xs.length) - 1], uq: xs[uqPos(xs.length) - 1] });
const modeOf = (xs: number[]) => {
  const c = new Map<number, number>();
  xs.forEach((x) => c.set(x, (c.get(x) ?? 0) + 1));
  const best = Math.max(...c.values());
  const ms = [...c].filter(([, k]) => k === best).map(([x]) => x);
  return best > 1 && ms.length === 1 ? ms[0] : null;
};
const claimOf = (c: (typeof CTX)[number], x: number) => c.more.replace(/ (who|that) /, ' ').replace('{x}', `${x}`);
const countAbove = (xs: number[], x: number) => xs.filter((y) => y > x).length;
const keyLine = (xs: number[], unit: string) => `Key: ${Math.floor(xs[0] / 10)} | ${xs[0] % 10} means ${xs[0]} ${unit}`;

function draw(rng: Rng, c: (typeof CTX)[number], n: number): number[] | null {
  const start = Math.floor(rng.int(c.lo, c.hi - 32) / 10) * 10;
  const values = Array.from({ length: n }, () => rng.int(start + 1, start + 38)).sort((a, b) => a - b);
  const stems = new Set(values.map((x) => Math.floor(x / 10)));
  return stems.size === Math.floor(values[n - 1] / 10) - Math.floor(values[0] / 10) + 1 && stems.size >= 3 ? values : null;
}

function other(rng: Rng, level: V['level'], tier: Tier): V {
  const ctx = rng.int(0, CTX.length - 1);
  const c = CTX[ctx];
  const [name] = names(rng, 1);
  for (let t = 0; t < 80; t++) {
    const n = tier === 'H' ? rng.pick([11, 15, 19]) : rng.pick([11, 13, 15]);
    const values = draw(rng, c, n);
    if (!values) continue;
    const v: V = { level, tier, ctx, values, cut: 0, rise: 0, low: false };
    const med = median(values);
    if (tier === 'KS3') {
      if (level === 'foundational' && modeOf(values) !== null) return v;
      if (level === 'core') return { ...v, order: rng.shuffle(values) };
      if (level === 'stretch') {
        // A claim about "more than half": close to the median, but not exactly on a value.
        const cut = Math.floor(med.toNumber()) + rng.pick([-3, -2, -1, 1, 2, 3]);
        const k = countAbove(values, cut);
        if (!values.includes(cut) && Math.abs(2 * k - n) >= 1 && Math.abs(2 * k - n) <= 5) return { ...v, cut, name };
      }
      continue;
    }
    const { lq, uq } = quart(values);
    if (uq - lq < 6) continue;
    if (level === 'foundational') return v;
    if (level === 'core') {
      const m2 = Math.floor(med.toNumber()) + rng.pick([-6, -5, -4, -3, 3, 4, 5, 6]);
      const q2 = uq - lq + rng.pick([-5, -4, -3, 3, 4, 5]);
      if (q2 >= 4) return { ...v, m2, q2, name };
      continue;
    }
    // Stretch: hide the leaf of one quartile; the other quartile and the IQR fix it.
    const hole = (rng.chance(0.5) ? uqPos(n) : lqPos(n)) - 1;
    const fits = holeFits({ ...v, hole });
    if (fits.length === 1 && holeChoices({ ...v, hole }).length >= 3 && Math.floor(values[hole - 1] / 10) === Math.floor(values[hole] / 10)) return { ...v, hole };
  }
  reject('no stem and leaf diagram');
}

/** Leaves that keep the row in order at the hidden position. */
function holeChoices(v: V): number[] {
  const xs = v.values;
  const h = v.hole!;
  const stem = Math.floor(xs[h] / 10) * 10;
  const lo = h > 0 && Math.floor(xs[h - 1] / 10) * 10 === stem ? xs[h - 1] : stem;
  const hi = h < xs.length - 1 && Math.floor(xs[h + 1] / 10) * 10 === stem ? xs[h + 1] : stem + 9;
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
}
/** Of those, the ones that give the stated interquartile range. */
function holeFits(v: V): number[] {
  const { lq, uq } = quart(v.values);
  return holeChoices(v).filter((x) => {
    const xs = v.values.map((y, i) => (i === v.hole ? x : y));
    const q = quart(xs);
    return q.uq - q.lq === uq - lq;
  });
}

function leafRows(v: V): string[][] {
  if (v.hole === undefined) return diagramRows(v.values);
  const stemOf = Math.floor(v.values[v.hole] / 10);
  return diagramRows(v.values).map(([st, leaves]) => {
    if (Number(st) !== stemOf) return [st, leaves];
    const inRow = v.values.filter((x) => Math.floor(x / 10) === stemOf);
    const at = v.hole! - v.values.indexOf(inRow[0]);
    return [st, inRow.map((x, i) => (i === at ? '$a$' : `${x % 10}`)).join(' ')];
  });
}

function renderOther(v: V) {
  const c = CTX[v.ctx];
  const n = v.values.length;
  const diag = [text(`The stem and leaf diagram shows ${c.what.replace('{n}', `${n}`)}.`), table({ rows: leafRows(v), rowHeaders: true, leftAlign: true }), text(keyLine(v.values, c.unit))];
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return { stem: diag, parts: [part('a', 1, text(`Write down the greatest ${c.measure}.`)), part('b', 1, text('Write down the mode.')), part('c', 2, text('Work out the range.'))] };
    if (v.level === 'core') {
      return {
        stem: [text(c.list.replace('{n}', `${n}`)), text(v.order!.join(' '))],
        parts: [part('a', 3, text('Show this information in an ordered stem and leaf diagram.'), text('Include a key.')), part('b', 2, text(`Find the median ${c.measure}.`))],
      };
    }
    return {
      stem: [...diag, text(`${v.name} says, “More than half of the ${claimOf(c, v.cut)}.”`)],
      parts: [part('a', 2, text('Find the median.')), part('b', 2, text(`Is ${v.name} right?`), text('You must show how you get your answer.'))],
    };
  }
  if (v.level === 'foundational') return { stem: diag, parts: [part('a', 1, text('Find the median.')), part('b', 3, text('Work out the interquartile range.'))] };
  if (v.level === 'core') {
    return {
      stem: diag,
      parts: [
        part('a', 3, text('Work out the median and the interquartile range.')),
        part('b', 2, text(c.other), text(`For their ${c.plural}, the median is ${v.m2} ${c.unit} and the interquartile range is ${v.q2} ${c.unit}.`), text(`Compare the distributions of the ${c.plural}.`)),
      ],
    };
  }
  const { lq, uq } = quart(v.values);
  return {
    stem: [...diag, text('One of the leaves is missing. It is shown as $a$'), text(`The interquartile range is ${uq - lq} ${c.unit}.`)],
    parts: [single(3, text('Work out the value of $a$'))],
  };
}

function compare(v: V) {
  const c = CTX[v.ctx];
  const med = median(v.values).toNumber();
  const { lq, uq } = quart(v.values);
  const iqr = uq - lq;
  const avg = med > v.m2! ? `On average the ${c.plural} in the diagram are greater (median ${med} > ${v.m2})` : `On average the ${c.plural} in the diagram are smaller (median ${med} < ${v.m2})`;
  const spread = iqr > v.q2! ? `the ${c.plural} in the diagram are more spread out (IQR ${iqr} > ${v.q2})` : `the ${c.plural} in the diagram are less spread out (IQR ${iqr} < ${v.q2})`;
  return { avg, spread };
}

function answerOther(v: V) {
  const c = CTX[v.ctx];
  const med = `${dec(median(v.values))} ${c.unit}`;
  const { lq, uq } = quart(v.values);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `${v.values[v.values.length - 1]} ${c.unit}` }, { text: `${modeOf(v.values)} ${c.unit}` }, { text: `${range(v.values)} ${c.unit}` }];
    if (v.level === 'core') return [{ text: `${diagramRows(v.values).map(([st, l]) => `${st} | ${l}`).join('; ')} (${keyLine(v.values, c.unit)})` }, { text: med }];
    const k = countAbove(v.values, v.cut);
    const yes = 2 * k > v.values.length;
    return [{ text: med }, { text: `${yes ? 'Yes' : 'No'}: ${k} out of ${v.values.length} is ${yes ? 'more' : 'not more'} than half` }];
  }
  if (v.level === 'foundational') return [{ text: med }, { text: `${uq - lq} ${c.unit}` }];
  if (v.level === 'core') {
    const { avg, spread } = compare(v);
    return [{ text: `Median ${med}, interquartile range ${uq - lq} ${c.unit}` }, { text: `${avg}; ${spread}` }];
  }
  return [{ text: `$a$ = ${v.values[v.hole!] % 10}` }];
}

function schemeOther(v: V) {
  const c = CTX[v.ctx];
  const n = v.values.length;
  const xs = v.values;
  const mid = (n + 1) / 2;
  const medSteps = [
    step('M1', `(${n} + 1) ÷ 2 = ${mid}, so the median is the ${ord(mid)} value`, 'The diagram is in order. Count along the leaves, row by row.'),
    step('A1', `${dec(median(xs))} ${c.unit}`, 'Put the stem back in front of the leaf.'),
  ];
  const { lq, uq } = quart(xs);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return [
        [step('B1', `${xs[n - 1]} ${c.unit}`, 'The last leaf on the bottom row, with its stem.')],
        [step('B1', `${modeOf(xs)} ${c.unit}`, 'Look for the leaf that appears most often in the same row.')],
        [step('M1', `${xs[n - 1]} − ${xs[0]}`, 'Range = largest − smallest: the last leaf and the first leaf.'), step('A1', `${range(xs)} ${c.unit}`, 'Use the key to read each value in full.')],
      ];
    }
    if (v.level === 'core') {
      return [
        [
          step('B1', `Stems ${diagramRows(xs).map((r) => r[0]).join(', ')}`, 'The stem is the tens digit. Write each one once, in order, down the side.'),
          step('B1', diagramRows(xs).map(([st, l]) => `${st} | ${l}`).join(';  '), 'Write each units digit as a leaf next to its stem, then put each row in order.'),
          step('B1', keyLine(xs, c.unit), 'A key shows how to read the diagram.'),
        ],
        [step('M1', `${n} values: the median is the ${ord(mid)} value in order`, `(${n} + 1) ÷ 2 = ${mid}. Count along your ordered diagram.`), step('A1', `${dec(median(xs))} ${c.unit}`, 'Use your ordered diagram, not the original list.')],
      ];
    }
    const k = countAbove(xs, v.cut);
    const yes = 2 * k > n;
    return [medSteps, [step('M1', `${k} values are more than ${v.cut}`, `Count the leaves for ${c.plural} greater than ${v.cut}.`), step('C1', `${yes ? 'Yes' : 'No'}: half of ${n} is ${dec(Q.of(n, 2))}, and ${k} is ${yes ? 'more' : 'less'}`, 'Compare with half of the total and say clearly whether the claim is right.')]];
  }
  const quartSteps = [
    step('M1', `Lower quartile: the (${n} + 1) ÷ 4 = ${ord(lqPos(n))} value = ${lq}`, 'The lower quartile is a quarter of the way through the ordered data.'),
    step('M1', `Upper quartile: the ${ord(uqPos(n))} value = ${uq}`, 'Three quarters of the way through.'),
    step('A1', `${uq} − ${lq} = ${uq - lq} ${c.unit}`, 'Interquartile range = upper quartile − lower quartile.'),
  ];
  if (v.level === 'foundational') return [[step('B1', `${dec(median(xs))} ${c.unit}`, `(${n} + 1) ÷ 2 = ${mid}: the ${ord(mid)} value.`)], quartSteps];
  if (v.level === 'core') {
    const { avg, spread } = compare(v);
    return [
      [step('B1', `Median: the ${ord(mid)} value = ${dec(median(xs))}`, 'Count along the leaves.'), step('M1', `Quartiles: ${ord(lqPos(n))} value = ${lq}, ${ord(uqPos(n))} value = ${uq}`, 'A quarter and three quarters of the way through.'), step('A1', `IQR = ${uq} − ${lq} = ${uq - lq}`, 'Upper quartile − lower quartile.')],
      [step('C1', avg, 'Compare the medians for the average.'), step('C1', spread[0].toUpperCase() + spread.slice(1), 'Compare the IQRs for the spread. Say what each comparison means in context.')],
    ];
  }
  const h = v.hole!;
  const isUq = h === uqPos(n) - 1;
  const known = isUq ? lq : uq;
  const want = xs[h];
  return [
    [
      step('M1', `${n} values: the lower quartile is the ${ord(lqPos(n))} value and the upper quartile is the ${ord(uqPos(n))} value`, `(${n} + 1) ÷ 4 = ${lqPos(n)}. The missing leaf is the ${ord(h + 1)} value.`),
      step('M1', isUq ? `Lower quartile = ${lq}, so upper quartile = ${lq} + ${uq - lq} = ${want}` : `Upper quartile = ${uq}, so lower quartile = ${uq} − ${uq - lq} = ${want}`, `Use the quartile you can read, ${known}, and the interquartile range.`),
      step('A1', `$a$ = ${want % 10}`, `The missing value is ${want}, so the leaf is ${want % 10}. Check it keeps the row in order.`),
    ],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const num = (s: string) => Number(/[\d.]+/.exec(s)?.[0]);
  const xs = [...v.values].sort((a, b) => a - b);
  // Median and quartiles by peeling values off both ends.
  const peel = (k: number) => {
    const ys = [...xs];
    for (let i = 0; i < k; i++) {
      ys.shift();
      ys.pop();
    }
    return ys;
  };
  const n = xs.length;
  const core = peel(Math.floor((n - 1) / 2));
  const med = core.reduce((s, x) => s + x, 0) / core.length;
  // Quartile: the middle of the lower half (values below the median), and of the upper half.
  const lower = xs.slice(0, (n - 1) / 2);
  const upper = xs.slice((n + 1) / 2);
  const midOf = (ys: number[]) => (ys.length % 2 ? ys[(ys.length - 1) / 2] : (ys[ys.length / 2 - 1] + ys[ys.length / 2]) / 2);
  const iqr = midOf(upper) - midOf(lower);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const counts = new Map<number, number>();
      xs.forEach((x) => counts.set(x, (counts.get(x) ?? 0) + 1));
      const top = [...counts].sort((a, b) => b[1] - a[1]);
      const p: string[] = [];
      if (num(answers[0].text) !== Math.max(...xs)) p.push('greatest');
      if (top[0][1] === top[1]?.[1] || num(answers[1].text) !== top[0][0]) p.push('mode');
      if (num(answers[2].text) !== Math.max(...xs) - Math.min(...xs)) p.push('range');
      return p;
    }
    if (v.level === 'core') {
      // Rebuild the values from the rows written in the answer and compare with the original list.
      const rows = answers[0].text.split(' (Key')[0].split('; ');
      const back = rows.flatMap((r) => {
        const [st, leaves] = r.split(/\s*\|\s*/);
        return leaves.split(/\s+/).map((l) => 10 * Number(st) + Number(l));
      });
      const sortedOrder = [...v.order!].sort((a, b) => a - b);
      const p: string[] = [];
      if (back.join() !== sortedOrder.join()) p.push('diagram');
      if (num(answers[1].text) !== med) p.push('median');
      return p;
    }
    const k = xs.filter((x) => x > v.cut).length;
    const p: string[] = [];
    if (num(answers[0].text) !== med) p.push('median');
    if (answers[1].text.startsWith('Yes') !== k * 2 > n) p.push('decision');
    return p;
  }
  if (v.level === 'foundational') return num(answers[0].text) === med && num(answers[1].text) === iqr ? [] : ['median or IQR'];
  if (v.level === 'core') {
    const p: string[] = [];
    const got = answers[0].text.match(/\d+(\.\d+)?/g)!.map(Number);
    if (got[0] !== med || got[1] !== iqr) p.push('median or IQR');
    if (answers[1].text.includes('greater (median') !== med > v.m2!) p.push('average comparison');
    if (answers[1].text.includes('more spread out') !== iqr > v.q2!) p.push('spread comparison');
    return p;
  }
  // Try every leaf 0–9 at the hidden position that keeps the diagram in order.
  const h = v.hole!;
  const stem = Math.floor(xs[h] / 10) * 10;
  const fits: number[] = [];
  for (let leaf = 0; leaf <= 9; leaf++) {
    const ys = xs.map((y, i) => (i === h ? stem + leaf : y));
    if (ys.some((y, i) => i > 0 && y < ys[i - 1])) continue;
    const lo = ys.slice(0, (n - 1) / 2);
    const up = ys.slice((n + 1) / 2);
    if (midOf(up) - midOf(lo) === iqr) fits.push(leaf);
  }
  return fits.length === 1 && answers[0].text === `$a$ = ${fits[0]}` ? [] : [`${fits.length} leaves fit`];
}
