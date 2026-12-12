import { defineTemplate } from '../../engine/types';
import { part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { ensure, frac, fracRaw, int } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * "Given that": the condition cuts down what you count. Written for this site.
 *
 * - Practice: a two-way table, P(A given B) and P(B given A).
 * - Apply: percentages of two groups, then P(group given event).
 * - Extend: two counters without replacement; P(both red given at least one red).
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  name: string;
  ctx: number;
  t: number[][]; // foundational: 2 × 3 table; core: [[percent in group 1], [percent with event in group 1, in group 2]]; stretch: [[red, blue]]
  r: number; // row asked about
  c: number; // column asked about
}

const TABLES = [
  { who: 'students', rows: ['Boys', 'Girls'], row1: ['a boy', 'a girl'], cols: ['Walk', 'Bus', 'Car'], col1: ['walks', 'goes by bus', 'goes by car'], colDo: ['walk', 'go by bus', 'go by car'], about: 'how they travel to school' },
  { who: 'people at a cinema', rows: ['Adults', 'Children'], row1: ['an adult', 'a child'], cols: ['Comedy', 'Action', 'Cartoon'], col1: ['watched the comedy', 'watched the action film', 'watched the cartoon'], colDo: ['watched the comedy', 'watched the action film', 'watched the cartoon'], about: 'which film they watched' },
  { who: 'members of a club', rows: ['Under 40', '40 and over'], row1: ['under 40', '40 or over'], cols: ['Tennis', 'Squash', 'Badminton'], col1: ['plays tennis', 'plays squash', 'plays badminton'], colDo: ['play tennis', 'play squash', 'play badminton'], about: 'which sport they play most' },
] as const;
const PCTS = [
  { whole: 'the people at a festival', g: ['adults', 'children'], g1: ['an adult', 'a child'], ev: 'wear a hat', ev1: 'wears a hat', one: 'person', g2: ['an adult', 'a child'] },
  { whole: 'the cars in a car park', g: ['electric', 'petrol'], g1: ['electric', 'petrol'], ev: 'are white', ev1: 'is white', one: 'car', g2: ['electric', 'petrol'] },
  { whole: 'the students in a year group', g: ['in the choir', 'not in the choir'], g1: ['in the choir', 'not in the choir'], ev: 'play an instrument', ev1: 'plays an instrument', one: 'student', g2: ['in the choir', 'not in the choir'] },
] as const;
const COL = [
  ['red', 'blue'],
  ['green', 'yellow'],
  ['black', 'white'],
] as const;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const pairs = (n: number) => (n * (n - 1)) / 2;

export default defineTemplate<V>({
  id: 'prob-conditional-given',
  title: 'Conditional probability: “given that”',
  strand: 'Probability',
  subtopic: 'Conditional probability',
  tiers: ['H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'non-calc',

  generate({ rng, level }) {
    const [name] = names(rng, 1);
    if (level === 'foundational') {
      const ctx = rng.int(0, TABLES.length - 1);
      const t = [0, 1].map(() => [0, 1, 2].map(() => rng.int(3, 25)));
      return { level, name, ctx, t, r: rng.int(0, 1), c: rng.int(0, 2) };
    }
    if (level === 'core') {
      const ctx = rng.int(0, PCTS.length - 1);
      const g = rng.pick([20, 25, 30, 40, 60, 70, 75, 80]);
      const p1 = rng.pick([10, 20, 25, 30, 40, 50, 60, 75, 80]);
      const p2 = rng.pick([10, 20, 25, 30, 40, 50, 60, 75, 80]);
      ensure(p1 !== p2, 'different rates');
      return { level, name, ctx, t: [[g], [p1, p2]], r: rng.int(0, 1), c: 0 };
    }
    const ctx = rng.int(0, COL.length - 1);
    const red = rng.int(2, 7);
    const blue = rng.int(2, 8);
    return { level, name, ctx, t: [[red, blue]], r: 0, c: 0 };
  },

  validate(v) {
    return v.t.flat().every((x) => x > 0) ? [] : ['positive'];
  },

  render(v) {
    if (v.level === 'foundational') {
      const c = TABLES[v.ctx];
      const n = sum(v.t.flat());
      return {
        stem: [
          text(`${int(n)} ${c.who} were asked ${c.about}.`),
          table({ header: ['', ...c.cols, 'Total'], rows: [...v.t.map((row, i) => [c.rows[i], ...row.map(String), String(sum(row))]), ['Total', ...[0, 1, 2].map((j) => String(v.t[0][j] + v.t[1][j])), String(n)]] }),
          text(`One of the ${c.who} is chosen at random.`),
        ],
        parts: [
          part('a', 2, text(`Given that this person ${c.col1[v.c]}, find the probability that they are ${c.row1[v.r]}.`)),
          part('b', 2, text(`Given that this person is ${c.row1[v.r]}, find the probability that they ${c.colDo[v.c]}.`)),
        ],
      };
    }
    if (v.level === 'core') {
      const c = PCTS[v.ctx];
      const [[g], [p1, p2]] = v.t;
      return {
        stem: [text(`${g}% of ${c.whole} are ${c.g[0]}. The rest are ${c.g[1]}.`), text(`${p1}% of the ${c.g[0]} ${c.ev}.`), text(`${p2}% of the ${c.g[1]} ${c.ev}.`), text(`One ${c.one} is chosen at random. This ${c.one} ${c.ev1}.`)],
        parts: [single(4, text(`Find the probability that this ${c.one} is ${c.g2[v.r]}.`))],
      };
    }
    const [r, b] = v.t[0];
    const [cr, cb] = COL[v.ctx];
    return {
      stem: [text(`There are ${r} ${cr} counters and ${b} ${cb} counters in a bag.`), text(`${v.name} takes two counters at random from the bag, without replacement.`), text(`At least one of the counters is ${cr}.`)],
      parts: [single(4, text(`Find the probability that both counters are ${cr}.`))],
    };
  },

  answer(v) {
    if (v.level === 'foundational') {
      const col = v.t[0][v.c] + v.t[1][v.c];
      return [{ text: frac(Q.of(v.t[v.r][v.c], col)) }, { text: frac(Q.of(v.t[v.r][v.c], sum(v.t[v.r]))) }];
    }
    if (v.level === 'core') {
      const [[g], [p1, p2]] = v.t;
      const a = g * p1;
      const b = (100 - g) * p2;
      return [{ text: frac(Q.of(v.r === 0 ? a : b, a + b)) }];
    }
    const [r, b] = v.t[0];
    return [{ text: frac(Q.of(pairs(r), pairs(r + b) - pairs(b))) }];
  },

  markScheme(v) {
    if (v.level === 'foundational') {
      const c = TABLES[v.ctx];
      const col = v.t[0][v.c] + v.t[1][v.c];
      const row = sum(v.t[v.r]);
      const x = v.t[v.r][v.c];
      return [
        [step('M1', `Denominator ${col}`, `Only the ${col} who ${c.colDo[v.c]} count: that is the column total.`), step('A1', `${fracRaw(x, col)}`, 'Simplify if you can.')],
        [step('M1', `Denominator ${row}`, `Now only the ${c.rows[v.r].toLowerCase()} count: that is the row total.`), step('A1', `${fracRaw(x, row)}`, 'A different answer from (a): the condition changes the denominator.')],
      ];
    }
    if (v.level === 'core') {
      const c = PCTS[v.ctx];
      const [[g], [p1, p2]] = v.t;
      const a = g * p1;
      const b = (100 - g) * p2;
      return [
        [
          step('M1', `${g}% ${TIMES} ${p1}% = ${a / 100}%`, `The percentage of all of them that are ${c.g[0]} and ${c.ev}. (Or use 1000 as a total.)`),
          step('M1', `${100 - g}% ${TIMES} ${p2}% = ${b / 100}%`, `${100 - g}% are ${c.g[1]}.`),
          step('M1', `${(v.r === 0 ? a : b) / 100} ${DIV} (${a / 100} + ${b / 100})`, `Given that it ${c.ev1}: divide by the total that ${c.ev}.`),
          step('A1', frac(Q.of(v.r === 0 ? a : b, a + b)), 'Simplify the fraction.'),
        ],
      ];
    }
    const [r, b] = v.t[0];
    const n = r + b;
    const [cr, cb] = COL[v.ctx];
    const both = Q.of(r * (r - 1), n * (n - 1));
    const none = Q.of(b * (b - 1), n * (n - 1));
    return [
      [
        step('M1', `P(both ${cr}) = ${fracRaw(r, n)} ${TIMES} ${fracRaw(r - 1, n - 1)} = ${fracRaw(r * (r - 1), n * (n - 1))}`, 'Without replacement: one fewer counter the second time.'),
        step('M1', `P(at least one ${cr}) = 1 ${MINUS} ${fracRaw(b, n)} ${TIMES} ${fracRaw(b - 1, n - 1)} = ${fracRaw(n * (n - 1) - b * (b - 1), n * (n - 1))}`, `1 − P(both ${cb}).`),
        step('M1', `${fracRaw(r * (r - 1), n * (n - 1))} ${DIV} ${fracRaw(n * (n - 1) - b * (b - 1), n * (n - 1))}`, `Given at least one ${cr}: P(both and at least one) ÷ P(at least one). "Both ${cr}" is already inside "at least one".`),
        step('A1', frac(both.div(Q.of(1).sub(none))), 'Simplify the fraction.'),
      ],
    ];
  },

  mistakes(v) {
    if (v.level !== 'foundational') return [];
    const cell = v.t[v.r][v.c];
    const col = v.t[0][v.c] + v.t[1][v.c];
    const row = sum(v.t[v.r]);
    const all = sum(v.t[0]) + sum(v.t[1]);
    const given = (what: string, n: number) => `"Given that" tells you which group you are choosing from: only the ${n} ${what}. Use that as the bottom of the fraction, not everyone in the table.`;
    return [
      { value: cell / all, say: given('in that column', col) },
      { value: cell / row, say: 'Check which group you are told about. The bottom of the fraction is the total of the group after "given that".' },
      { part: 1, value: cell / all, say: given('in that row', row) },
      { part: 1, value: cell / col, say: 'Check which group you are told about. The bottom of the fraction is the total of the group after "given that".' },
    ];
  },
  check(v, answers) {
    const got = answers.map((a) => a.text);
    if (v.level === 'stretch') {
      // List every ordered pair of different counters.
      const [r, b] = v.t[0];
      const bag = [...Array(r).fill('R'), ...Array(b).fill('B')] as string[];
      let atLeast = 0;
      let both = 0;
      bag.forEach((x, i) =>
        bag.forEach((y, j) => {
          if (i === j) return;
          if (x === 'R' || y === 'R') atLeast++;
          if (x === 'R' && y === 'R') both++;
        }),
      );
      return got[0] === frac(Q.of(both, atLeast)) ? [] : ['given'];
    }
    if (v.level === 'core') {
      // A population of 10 000.
      const [[g], [p1, p2]] = v.t;
      const inA = (10000 * g) / 100;
      const evA = (inA * p1) / 100;
      const evB = ((10000 - inA) * p2) / 100;
      return got[0] === frac(Q.of(v.r === 0 ? evA : evB, evA + evB)) ? [] : ['percent'];
    }
    const x = v.t[v.r][v.c];
    return got[0] === frac(Q.of(x, v.t[0][v.c] + v.t[1][v.c])) && got[1] === frac(Q.of(x, v.t[v.r][0] + v.t[v.r][1] + v.t[v.r][2])) ? [] : ['table'];
  },

  key: (v) => `${v.ctx}|${v.t.flat().join(',')}|${v.r}|${v.c}`,
});
