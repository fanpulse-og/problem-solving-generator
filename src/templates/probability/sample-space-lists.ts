import { defineTemplate, type Tier } from '../../engine/types';
import { part, single, step, text, TIMES } from '../../engine/blocks';
import { dec, ensure, frac, fracRaw } from '../../engine/format';
import { Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Listing outcomes systematically and counting them. Written for this site.
 *
 * - KS3/F: a coin and a spinner (list, then a probability); two people chosen
 *   from a group (list the pairs); three coins (list, then explain why "1 in 4"
 *   is wrong).
 * - H: the number of pairs from a larger group and P(both girls); codes with
 *   repeated digits allowed, P(all different); the least number of throws for
 *   P(at least one) to pass a value.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  people: string[]; // F core: the group; H found: n = people.length (g of them girls)
  g: number; // H found: girls; F found: colours on the spinner; H core: code length
  d: number; // H core: digits to choose from; H stretch: sides of the spinner (2 = coin)
  ask: number; // which outcome / person / threshold
}

const COLOURS = ['red', 'blue', 'green', 'yellow', 'white'];
const THRESH = [Q.of(7, 10), Q.of(4, 5), Q.of(9, 10), Q.of(19, 20), Q.of(99, 100)];

const H = (v: V) => v.tier === 'H';
const choose2 = (n: number) => (n * (n - 1)) / 2;
/** H stretch: P(no success in n tries) = ((d − 1)/d)^n; the least n with 1 − that > threshold. */
function leastN(d: number, t: Q): number {
  for (let n = 1; ; n++) if (Q.of(1).sub(Q.of(d - 1, d).pow(n)).gt(t)) return n;
}
const pairsOf = (xs: string[]) => xs.flatMap((a, i) => xs.slice(i + 1).map((b) => `${a} and ${b}`));
const coins3 = ['HHH', 'HHT', 'HTH', 'THH', 'HTT', 'THT', 'TTH', 'TTT'];

export default defineTemplate<V>({
  id: 'prob-listing-outcomes',
  title: 'Listing outcomes',
  strand: 'Probability',
  subtopic: 'Sample spaces',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  styleByLevel: { stretch: 'decide' },
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const v: V = { level, tier, name: names(rng, 1)[0], people: [], g: 0, d: 0, ask: 0 };
    if (tier !== 'H') {
      if (level === 'foundational') {
        const g = rng.int(3, 4);
        return { ...v, g, ask: rng.int(0, g - 1) };
      }
      if (level === 'core') {
        const people = names(rng, rng.int(4, 5)).sort();
        return { ...v, people, ask: rng.int(0, people.length - 1) };
      }
      return { ...v, ask: rng.int(0, 1) };
    }
    if (level === 'foundational') {
      const n = rng.int(6, 12);
      const g = rng.int(3, n - 2);
      ensure(Q.of(choose2(g), choose2(n)).d <= 60n, 'a friendly probability');
      return { ...v, people: Array(n).fill(''), g };
    }
    if (level === 'core') {
      const d = rng.int(3, 5);
      const len = rng.int(2, 3);
      ensure(len < d, 'enough digits');
      return { ...v, d, g: len, ask: rng.int(0, 1) };
    }
    const d = rng.pick([2, 2, 3]);
    const ask = rng.int(0, THRESH.length - 1);
    ensure(leastN(d, THRESH[ask]) <= 7, 'a sensible number of throws');
    return { ...v, d, ask };
  },

  validate(v) {
    return v.level === 'core' && !H(v) && v.people.length < 4 ? ['people'] : [];
  },

  render(v) {
    const n = v.name;
    if (!H(v)) {
      if (v.level === 'foundational') {
        const cols = COLOURS.slice(0, v.g);
        return {
          stem: [text(`${n} throws a fair coin and spins a fair spinner.`), text(`The spinner has ${v.g} equal sections coloured ${cols.slice(0, -1).join(', ')} and ${cols[v.g - 1]}.`)],
          parts: [part('a', 2, text('List all the possible outcomes.')), part('b', 1, text(`Work out the probability of getting a head and ${COLOURS[v.ask]}.`))],
        };
      }
      if (v.level === 'core') {
        const ps = v.people;
        return {
          stem: [text(`${ps.slice(0, -1).join(', ')} and ${ps[ps.length - 1]} are in a team.`), text('Two of them are chosen at random to be captains.')],
          parts: [part('a', 2, text('List all the different pairs of captains that could be chosen.')), part('b', 2, text(`Work out the probability that ${ps[v.ask]} is one of the captains.`))],
        };
      }
      return {
        stem: [text(`${n} throws three fair coins.`)],
        parts: [single(4, text(`${n} says, “There are four possible numbers of ${v.ask === 0 ? 'heads' : 'tails'}: 0, 1, 2 or 3. So the probability of getting exactly two ${v.ask === 0 ? 'heads' : 'tails'} is $\\frac{1}{4}$”`), text(`Is ${n} right? You must show how you get your answer.`))],
      };
    }
    if (v.level === 'foundational') {
      const N = v.people.length;
      return {
        stem: [text(`There are ${N} students in a club. ${v.g} of them are girls and the rest are boys.`), text('Two of the students are chosen at random to go on a trip.')],
        parts: [part('a', 2, text('Work out the number of different pairs of students that could be chosen.')), part('b', 2, text('Work out the probability that both students chosen are girls.'))],
      };
    }
    if (v.level === 'core') {
      const digits = Array.from({ length: v.d }, (_, i) => i + 1);
      return {
        stem: [text(`${n} makes a ${v.g}-digit code using only the digits ${digits.slice(0, -1).join(', ')} and ${v.d}`), text('Each digit can be used more than once.'), text('The code is chosen at random.')],
        parts: [single(4, text(`Work out the probability that ${v.ask === 0 ? 'all the digits in the code are different' : 'at least two of the digits in the code are the same'}.`))],
      };
    }
    const thing = v.d === 2 ? { lead: `${n} throws a fair coin a number of times.`, ev: 'at least one head' } : { lead: `${n} spins a fair three-sided spinner, numbered 1, 2 and 3, a number of times.`, ev: 'the spinner lands on 3 at least once' };
    return {
      stem: [text(thing.lead)],
      parts: [single(4, text(`What is the least number of times ${n} needs to ${v.d === 2 ? 'throw the coin' : 'spin the spinner'} so that the probability of getting ${thing.ev} is more than ${dec(THRESH[v.ask])}?`), text('You must show how you get your answer.'))],
    };
  },

  answer(v) {
    if (!H(v)) {
      if (v.level === 'foundational') return [{ text: ['H', 'T'].flatMap((c) => COLOURS.slice(0, v.g).map((col) => `${c} ${col}`)).join(', ') }, { text: frac(Q.of(1, 2 * v.g)) }];
      if (v.level === 'core') {
        const pairs = pairsOf(v.people);
        return [{ text: pairs.join('; ') }, { text: frac(Q.of(v.people.length - 1, pairs.length)) }];
      }
      return [{ text: `No: there are 8 equally likely outcomes and 3 of them have exactly two ${v.ask === 0 ? 'heads' : 'tails'}, so the probability is $\\frac{3}{8}$` }];
    }
    if (v.level === 'foundational') return [{ text: String(choose2(v.people.length)) }, { text: frac(Q.of(choose2(v.g), choose2(v.people.length))) }];
    if (v.level === 'core') {
      let diff = 1;
      for (let i = 0; i < v.g; i++) diff *= v.d - i;
      const p = Q.of(diff, v.d ** v.g);
      return [{ text: frac(v.ask === 0 ? p : Q.of(1).sub(p)) }];
    }
    return [{ text: String(leastN(v.d, THRESH[v.ask])) }];
  },

  markScheme(v) {
    if (!H(v)) {
      if (v.level === 'foundational') {
        const cols = COLOURS.slice(0, v.g);
        return [
          [step('B1', `H ${cols[0]}, H ${cols[1]}, …, T ${cols[0]}, …`, 'Work systematically: every colour with heads, then every colour with tails.'), step('B1', `All ${2 * v.g} outcomes, none repeated`, `2 × ${v.g} = ${2 * v.g}: check you have them all.`)],
          [step('B1', fracRaw(1, 2 * v.g), `One outcome (H ${COLOURS[v.ask]}) out of ${2 * v.g} equally likely outcomes.`)],
        ];
      }
      if (v.level === 'core') {
        const pairs = pairsOf(v.people);
        const who = v.people[v.ask];
        const withWho = pairs.filter((p) => p.split(' and ').includes(who)).length;
        return [
          [step('B1', `${pairs.slice(0, 3).join(', ')}, …`, 'Pair the first person with everyone after them, then the second person with everyone after them, and so on.'), step('B1', `All ${pairs.length} pairs, none repeated`, `${v.people[0]} and ${v.people[1]} is the same pair as ${v.people[1]} and ${v.people[0]}: count it once.`)],
          [step('M1', `${withWho} pairs include ${who}`, `${who} can be with any of the other ${v.people.length - 1}.`), step('A1', fracRaw(withWho, pairs.length), 'Simplify if you can.')],
        ];
      }
      const w = v.ask === 0 ? 'H' : 'T';
      const good = coins3.filter((c) => [...c].filter((x) => x === w).length === 2);
      return [
        [
          step('M1', coins3.join(', '), 'List all the outcomes for three coins: 2 × 2 × 2 = 8'),
          step('M1', good.join(', '), `Exactly two ${v.ask === 0 ? 'heads' : 'tails'} can happen in three ways.`),
          step('A1', fracRaw(3, 8), 'Three out of eight equally likely outcomes.'),
          step('C1', `No, $\\frac{3}{8} \\ne \\frac{1}{4}$`, `The four numbers of ${v.ask === 0 ? 'heads' : 'tails'} are NOT equally likely: 0 and 3 can each happen in only one way.`),
        ],
      ];
    }
    if (v.level === 'foundational') {
      const N = v.people.length;
      return [
        [step('M1', `${N} ${TIMES} ${N - 1} = ${N * (N - 1)}`, 'First choice, then second choice.'), step('A1', `${N * (N - 1)} ÷ 2 = ${choose2(N)}`, 'Each pair has been counted twice (AB and BA), so halve it.')],
        [step('M1', `${v.g} ${TIMES} ${v.g - 1} ÷ 2 = ${choose2(v.g)} pairs of girls`, 'Count the pairs of girls the same way.'), step('A1', fracRaw(choose2(v.g), choose2(N)), 'Simplify if you can.')],
      ];
    }
    if (v.level === 'core') {
      const total = v.d ** v.g;
      const parts = Array.from({ length: v.g }, (_, i) => v.d - i);
      const diff = parts.reduce((a, b) => a * b, 1);
      return [
        [
          step('B1', `${Array(v.g).fill(v.d).join(` ${TIMES} `)} = ${total}`, `${v.d} choices for each digit.`),
          step('M1', `${parts.join(` ${TIMES} `)} = ${diff}`, 'All different: one fewer choice each time.'),
          step('M1', v.ask === 0 ? fracRaw(diff, total) : `$1 - \\frac{${diff}}{${total}}$`, v.ask === 0 ? 'Out of all the codes.' : '“At least two the same” is everything except “all different”.'),
          step('A1', frac(v.ask === 0 ? Q.of(diff, total) : Q.of(total - diff, total)), 'Simplify if you can.'),
        ],
      ];
    }
    const t = THRESH[v.ask];
    const n = leastN(v.d, t);
    const miss = (k: number) => Q.of(v.d - 1, v.d).pow(k);
    const pr = (k: number) => Q.of(1).sub(miss(k));
    return [
      [
        step('M1', `P(${v.d === 2 ? 'no heads' : 'no 3s'} in $n$ goes) $= \\left(\\frac{${v.d - 1}}{${v.d}}\\right)^n$`, '“At least one” = 1 − P(none).'),
        step('M1', `$n = ${n - 1}$: $1 - ${fracRaw(Number(miss(n - 1).n), Number(miss(n - 1).d)).slice(1, -1)} = ${frac(pr(n - 1)).slice(1, -1)}$`, `Try values of n. ${n - 1} is not enough.`),
        step('A1', `$n = ${n}$: $1 - ${fracRaw(Number(miss(n).n), Number(miss(n).d)).slice(1, -1)} = ${frac(pr(n)).slice(1, -1)}$`, `This is more than ${dec(t)}`),
        step('C1', `${n}`, 'The least number is the first one that works.'),
      ],
    ];
  },

  mistakes(v) {
    if (!H(v) || v.level !== 'foundational') return [];
    const n = v.people.length;
    return [
      { value: n * (n - 1), say: `That counts every pair twice: choosing A then B is the same pair as B then A. Divide by 2.` },
      { value: n * n, say: `A person cannot be paired with themselves, and each pair should be counted once. Each of the ${n} people pairs with ${n - 1} others; then divide by 2.` },
    ];
  },
  check(v, answers) {
    const got = answers.map((a) => a.text);
    if (!H(v)) {
      if (v.level === 'foundational') {
        const outcomes = got[0].split(', ');
        return outcomes.length === 2 * v.g && new Set(outcomes).size === outcomes.length && got[1] === frac(Q.of(1, outcomes.length)) ? [] : ['outcomes'];
      }
      if (v.level === 'core') {
        const pairs = got[0].split('; ');
        const want = Q.of(pairs.filter((p) => p.split(' and ').includes(v.people[v.ask])).length, pairs.length);
        return pairs.length === choose2(v.people.length) && got[1] === frac(want) ? [] : ['pairs'];
      }
      // Brute force three coins.
      let two = 0;
      for (let m = 0; m < 8; m++) if ([0, 1, 2].filter((i) => (m >> i) & 1).length === 2) two++;
      return got[0].includes(`\\frac{${two}}{8}`) && got[0].startsWith('No') ? [] : ['three coins'];
    }
    if (v.level === 'foundational') {
      // List the pairs of students (0 .. g−1 are girls).
      const N = v.people.length;
      let all = 0;
      let girls = 0;
      for (let i = 0; i < N; i++)
        for (let j = i + 1; j < N; j++) {
          all++;
          if (j < v.g) girls++;
        }
      return got[0] === String(all) && got[1] === frac(Q.of(girls, all)) ? [] : ['pairs'];
    }
    if (v.level === 'core') {
      let all = 0;
      let diff = 0;
      for (let m = 0; m < v.d ** v.g; m++) {
        const ds = Array.from({ length: v.g }, (_, i) => Math.floor(m / v.d ** i) % v.d);
        all++;
        if (new Set(ds).size === v.g) diff++;
      }
      return got[0] === frac(v.ask === 0 ? Q.of(diff, all) : Q.of(all - diff, all)) ? [] : ['codes'];
    }
    // Count sequences of outcomes for each n.
    for (let n = 1; n <= 10; n++) {
      let hit = 0;
      for (let m = 0; m < v.d ** n; m++) {
        let ok = false;
        for (let i = 0, x = m; i < n; i++, x = Math.floor(x / v.d)) if (x % v.d === 0) ok = true;
        if (ok) hit++;
      }
      if (Q.of(hit, v.d ** n).gt(THRESH[v.ask])) return got[0] === String(n) ? [] : [`least n is ${n}`];
    }
    return ['no n'];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.people.length}|${v.g}|${v.d}|${v.ask}`,
});
