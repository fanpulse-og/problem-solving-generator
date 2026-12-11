import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { dec, ensure, int } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * What grouped data can and cannot tell you. Written for this site.
 *
 * - F (continuous classes): the class that contains the median and the greatest
 *   possible range; the percentage above a class boundary and why the mean is
 *   only an estimate; is a claim about the median class right?
 * - H (discrete classes such as 0–4, 5–9): the least possible total and the
 *   greatest possible mean; a missing frequency from the least possible total;
 *   could the mean be more than a value?
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  ctx: number;
  f: number[];
  x: number; // F core: a class boundary; F stretch: the class claimed; H stretch: the value in the claim; H core: index of the missing frequency
  name: string;
}

const F_CTX = [
  { who: 'students', what: 'the time, in minutes, that each of {n} students spent on homework last night', sym: 't', unit: 'minutes', head: 'Time', start: 0, w: 10 },
  { who: 'plants', what: 'the heights, in cm, of {n} plants', sym: 'h', unit: 'cm', head: 'Height', start: 10, w: 5 },
  { who: 'people', what: 'the time, in minutes, that {n} people took to travel to work', sym: 't', unit: 'minutes', head: 'Time', start: 0, w: 15 },
  { who: 'letters', what: 'the weights, in grams, of {n} letters', sym: 'w', unit: 'grams', head: 'Weight', start: 0, w: 20 },
] as const;
const H_CTX = [
  { who: 'students', what: 'the number of books each of {n} students read last year', head: 'Number of books', thing: 'books', start: 0, w: 5 },
  { who: 'people', what: 'the number of text messages each of {n} people sent on Saturday', head: 'Number of messages', thing: 'messages', start: 1, w: 10 },
  { who: 'members', what: 'the number of press-ups each of {n} members of a club did in one minute', head: 'Number of press-ups', thing: 'press-ups', start: 1, w: 5 },
  { who: 'days', what: 'the number of parcels delivered to an office on each of {n} days', head: 'Number of parcels', thing: 'parcels', start: 0, w: 4 },
] as const;

const H = (v: V) => v.tier === 'H';
const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
const N = (v: V) => v.f.reduce((a, b) => a + b, 0);
/** n split into k positive parts. */
function partition(rng: Rng, n: number, k: number): number[] {
  const cuts = rng.sample(Array.from({ length: n - 1 }, (_, i) => i + 1), k - 1).sort((a, b) => a - b);
  return [...cuts, n].map((c, i) => c - (i ? cuts[i - 1] : 0));
}
const fLo = (v: V, i: number) => F_CTX[v.ctx].start + i * F_CTX[v.ctx].w;
const fLabel = (v: V, i: number) => `${fLo(v, i)} < $${F_CTX[v.ctx].sym}$ ≤ ${fLo(v, i + 1)}`;
const hLo = (v: V, i: number) => H_CTX[v.ctx].start + i * H_CTX[v.ctx].w;
const hHi = (v: V, i: number) => hLo(v, i + 1) - 1;
const hLabel = (v: V, i: number) => `${hLo(v, i)} – ${hHi(v, i)}`;
/** Class holding the median position (n + 1) / 2 — for an even n both middle values must be in it. */
function medianClass(v: V): number {
  const n = N(v);
  const at = (p: number) => {
    let c = 0;
    return v.f.findIndex((f) => (c += f) >= p);
  };
  return n % 2 ? at((n + 1) / 2) : at(n / 2) === at(n / 2 + 1) ? at(n / 2) : -1;
}
const least = (v: V) => v.f.reduce((s, f, i) => s + f * hLo(v, i), 0);
const most = (v: V) => v.f.reduce((s, f, i) => s + f * hHi(v, i), 0);

export default defineTemplate<V>({
  id: 'stats-grouped-limits',
  title: 'Grouped data: what you can and cannot know',
  strand: 'Statistics',
  subtopic: 'Grouped data',
  tiers: ['F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'data',
  styleByLevel: { stretch: 'decide' },
  calculator: 'calc',

  generate({ rng, tier, level }) {
    const [name] = names(rng, 1);
    if (tier !== 'H') {
      const ctx = rng.int(0, F_CTX.length - 1);
      const n = level === 'core' ? rng.pick([20, 25, 40, 50]) : rng.int(21, 60);
      const k = rng.int(4, 5);
      const f = partition(rng, n, k);
      const v: V = { level, tier, ctx, f, x: 0, name };
      ensure(Math.min(...f) >= 1 && medianClass(v) >= 0, 'the median is in one class');
      if (level === 'core') return { ...v, x: rng.int(1, k - 1) };
      if (level === 'stretch') {
        // The claim is the modal class, or the class after the median class.
        const modal = f.indexOf(Math.max(...f));
        ensure(f.filter((x) => x === f[modal]).length === 1, 'one modal class');
        const m = medianClass(v);
        const claim = rng.chance(0.5) ? m : modal !== m ? modal : m + (m < k - 1 ? 1 : -1);
        return { ...v, x: claim };
      }
      return v;
    }
    const ctx = rng.int(0, H_CTX.length - 1);
    const n = rng.pick([20, 25, 40, 50]);
    const f = partition(rng, n, rng.int(4, 5));
    const v: V = { level, tier, ctx, f, x: 0, name };
    if (level === 'core') return { ...v, x: rng.int(1, f.length - 1) };
    if (level === 'stretch') {
      const G = Q.of(most(v), n);
      const est = Q.of(v.f.reduce((s, x, i) => s + x * (hLo(v, i) + hHi(v, i)), 0), 2 * n);
      // "More than X": possible if X < greatest possible mean.
      const X = rng.chance(0.5) ? Number(G.floor()) - (G.isInt() ? 1 : 0) : Number(G.ceil());
      ensure(est.lt(X), 'the claim is above the estimated mean');
      return { ...v, x: X };
    }
    return v;
  },

  validate(v) {
    return v.f.every((x) => x > 0) ? [] : ['frequencies'];
  },

  render(v) {
    if (!H(v)) {
      const c = F_CTX[v.ctx];
      const tbl = table({ header: [`${c.head} ($${c.sym}$ ${c.unit})`, 'Frequency'], rows: v.f.map((f, i) => [fLabel(v, i), String(f)]) });
      const stem = [text(`The table gives information about ${c.what.replace('{n}', int(N(v)))}.`), tbl];
      if (v.level === 'foundational') return { stem, parts: [part('a', 2, text('Find the class interval that contains the median.')), part('b', 1, text(`Write down the greatest possible range of the ${c.head.toLowerCase()}s.`))] };
      if (v.level === 'core')
        return {
          stem,
          parts: [part('a', 2, text(`What percentage of the ${c.who} had ${/^[aeiou]/.test(c.head.toLowerCase()) ? 'an' : 'a'} ${c.head.toLowerCase()} of more than ${fLo(v, v.x)} ${c.unit}?`)), part('b', 1, text(`Explain why you cannot work out the exact mean ${c.head.toLowerCase()} from the table.`))],
        };
      return { stem, parts: [single(3, text(`${v.name} says, “The median is in the class ${fLabel(v, v.x)}”`), text(`Is ${v.name} right? You must show how you get your answer.`))] };
    }
    const c = H_CTX[v.ctx];
    const tbl = table({ header: [c.head, 'Frequency'], rows: v.f.map((f, i) => [hLabel(v, i), v.level === 'core' && i === v.x ? '$x$' : String(f)]) });
    if (v.level === 'foundational')
      return {
        stem: [text(`The table gives information about ${c.what.replace('{n}', int(N(v)))}.`), tbl],
        parts: [part('a', 2, text(`Work out the least possible total number of ${c.thing}.`)), part('b', 2, text(`Work out the greatest possible mean number of ${c.thing}.`))],
      };
    if (v.level === 'core')
      return {
        stem: [text(`The table gives information about ${c.what.replace('each of {n} ', 'some ')}.`), tbl, text(`The least possible total number of ${c.thing} is ${int(least(v))}`)],
        parts: [part('a', 3, text('Work out the value of $x$')), part('b', 1, text(`Work out the greatest possible total number of ${c.thing}.`))],
      };
    return {
      stem: [text(`The table gives information about ${c.what.replace('{n}', int(N(v)))}.`), tbl],
      parts: [single(4, text(`${v.name} says, “The mean number of ${c.thing} could be more than ${v.x}”`), text(`Is ${v.name} right? You must show how you get your answer.`))],
    };
  },

  answer(v) {
    if (!H(v)) {
      const c = F_CTX[v.ctx];
      if (v.level === 'foundational') {
        const first = v.f.findIndex((f) => f > 0);
        return [{ text: fLabel(v, medianClass(v)) }, { text: `${fLo(v, v.f.length) - fLo(v, first)} ${c.unit}` }];
      }
      if (v.level === 'core') {
        const above = v.f.slice(v.x).reduce((a, b) => a + b, 0);
        return [{ text: `${dec(Q.of(above * 100, N(v)))}%` }, { text: 'You do not know the exact values in each class (only the class they are in)' }];
      }
      const m = medianClass(v);
      return [{ text: m === v.x ? `Yes: the median is in the class ${fLabel(v, m)}` : `No: the median is in the class ${fLabel(v, m)}` }];
    }
    const n = N(v);
    if (v.level === 'foundational') return [{ text: int(least(v)) }, { text: dec(Q.of(most(v), n)) }];
    if (v.level === 'core') return [{ text: String(v.f[v.x]) }, { text: int(most(v)) }];
    const G = Q.of(most(v), n);
    return [{ text: G.gt(v.x) ? `Yes: the greatest possible mean is ${dec(G)}, which is more than ${v.x}` : `No: the greatest possible mean is ${dec(G)}, which is not more than ${v.x}` }];
  },

  markScheme(v) {
    const n = N(v);
    if (!H(v)) {
      const c = F_CTX[v.ctx];
      const m = medianClass(v);
      const cum = v.f.map((_, i) => v.f.slice(0, i + 1).reduce((a, b) => a + b, 0));
      const pos = n % 2 ? `(${n} + 1) ${DIV} 2 = ${nth((n + 1) / 2)} value` : `the ${nth(n / 2)} and ${nth(n / 2 + 1)} values`;
      const medianSteps = [step('M1', `Median: ${pos}`, 'The median is the middle value when the data are in order.'), step('A1', `Running totals ${cum.join(', ')}: ${fLabel(v, m)}`, 'Add the frequencies until you reach the middle position.')];
      if (v.level === 'foundational') return [medianSteps, [step('B1', `${fLo(v, v.f.length)} ${MINUS} ${fLo(v, 0)} = ${fLo(v, v.f.length) - fLo(v, 0)} ${c.unit}`, 'Largest possible value − smallest possible value.')]];
      if (v.level === 'core') {
        const above = v.f.slice(v.x).reduce((a, b) => a + b, 0);
        return [
          [step('M1', `${v.f.slice(v.x).join(' + ')} = ${above}; ${above} ${DIV} ${n} ${TIMES} 100`, `Add the frequencies of the classes above ${fLo(v, v.x)} ${c.unit}`), step('A1', `${dec(Q.of(above * 100, n))}%`, 'Percentage = part ÷ total × 100.')],
          [step('C1', 'The exact values are not known', 'The table only shows which class each value is in, so you can only estimate the mean (using the midpoints).')],
        ];
      }
      return [[...medianSteps.map((s) => ({ ...s, code: 'M1' as const })), step('C1', m === v.x ? 'Yes' : `No, it is in ${fLabel(v, m)}`, 'A conclusion that matches the working.')]];
    }
    if (v.level === 'foundational') {
      return [
        [step('M1', v.f.map((f, i) => `${f} ${TIMES} ${hLo(v, i)}`).join(' + '), 'Least possible: every value is the smallest in its class.'), step('A1', int(least(v)), 'Add up the products.')],
        [step('M1', `(${v.f.map((f, i) => `${f} ${TIMES} ${hHi(v, i)}`).join(' + ')}) ${DIV} ${n}`, 'Greatest possible: every value is the largest in its class.'), step('A1', dec(Q.of(most(v), n)), 'Divide the greatest possible total by the number of values.')],
      ];
    }
    if (v.level === 'core') {
      const others = v.f.reduce((t, f, i) => (i === v.x ? t : t + f * hLo(v, i)), 0);
      return [
        [
          step('M1', `${v.f.map((f, i) => (i === v.x ? `${hLo(v, i)}x` : `${f} ${TIMES} ${hLo(v, i)}`)).join(' + ')} = ${least(v)}`, `The least possible total uses the smallest value in each class: ${hLo(v, 0)} for the first class, ${hLo(v, 1)} for the second, and so on.`),
          step('M1', `${hLo(v, v.x)}x = ${least(v)} ${MINUS} ${others} = ${least(v) - others}`, 'Collect the numbers.'),
          step('A1', `x = ${v.f[v.x]}`, `Check: ${hLo(v, v.x)} × ${v.f[v.x]} = ${hLo(v, v.x) * v.f[v.x]}`),
        ],
        [step('B1', int(most(v)), 'Greatest possible total: the largest value in each class.')],
      ];
    }
    const G = Q.of(most(v), n);
    return [
      [
        step('M1', v.f.map((f, i) => `${f} ${TIMES} ${hHi(v, i)}`).join(' + ') + ` = ${most(v)}`, 'The mean is greatest when every value is the largest in its class.'),
        step('M1', `${most(v)} ${DIV} ${n}`, 'Divide by the number of values.'),
        step('A1', dec(G), 'The greatest possible mean.'),
        step('C1', G.gt(v.x) ? `Yes, ${dec(G)} > ${v.x}` : `No, ${dec(G)} is not more than ${v.x}`, 'A conclusion that matches the working.'),
      ],
    ];
  },

  check(v, answers) {
    const got = answers.map((a) => a.text);
    const n = N(v);
    if (!H(v)) {
      // Spread the values out (any values in the classes): the middle ones sit in one class.
      const values = v.f.flatMap((f, i) => Array.from({ length: f }, () => i));
      const mid = n % 2 ? [values[(n - 1) / 2]] : [values[n / 2 - 1], values[n / 2]];
      if (new Set(mid).size !== 1) return ['median split'];
      if (v.level === 'foundational') return got[0] === fLabel(v, mid[0]) && got[1].startsWith(String(F_CTX[v.ctx].w * v.f.length)) ? [] : ['median class / range'];
      if (v.level === 'core') return got[0] === `${dec(Q.of(values.filter((c) => c >= v.x).length * 100, n))}%` ? [] : ['percentage'];
      return got[0].startsWith(mid[0] === v.x ? 'Yes' : 'No') ? [] : ['claim'];
    }
    // Every value at the bottom / top of its class.
    const lows = v.f.flatMap((f, i) => Array(f).fill(H_CTX[v.ctx].start + i * H_CTX[v.ctx].w) as number[]);
    const highs = lows.map((x) => x + H_CTX[v.ctx].w - 1);
    const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
    if (v.level === 'foundational') return got[0] === int(sum(lows)) && got[1] === dec(Q.of(sum(highs), n)) ? [] : ['limits'];
    if (v.level === 'core') return got[1] === int(sum(highs)) && Number(got[0]) === v.f[v.x] ? [] : ['missing'];
    return got[0].startsWith(sum(highs) > v.x * n ? 'Yes' : 'No') ? [] : ['claim'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.ctx}|${v.f.join(',')}|${v.x}`,
});
