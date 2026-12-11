import { defineTemplate, type Tier } from '../../engine/types';
import { cards, part, single, step, text, TIMES } from '../../engine/blocks';
import { ensure } from '../../engine/format';
import { names } from '../../contexts/names';

/**
 * Making numbers from digit cards (each card used at most once). Written for this site.
 *
 * - KS3/F: list every 3-digit number from three cards, then how many are more
 *   than a value; how many 2-digit odd (even) numbers from four cards; how many
 *   4-digit numbers from four cards are even and more than a value.
 * - H: 3-digit numbers when one card is 0; 3-digit even numbers when one card
 *   is 0 (two cases); cards with a repeated digit.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier: Tier;
  name: string;
  digits: number[]; // the cards
  len: number; // digits in each number
  over: number; // F foundational / F stretch: "more than" value
  even: boolean; // F core / F stretch / H core: even (or odd)
}

const H = (v: V) => v.tier === 'H';

/** Every different number made from `len` of the cards, without leading zeros. */
function makeAll(digits: number[], len: number): number[] {
  const out = new Set<number>();
  const go = (used: boolean[], acc: number[]) => {
    if (acc.length === len) {
      if (acc[0] !== 0) out.add(Number(acc.join('')));
      return;
    }
    digits.forEach((d, i) => {
      if (used[i]) return;
      used[i] = true;
      go(used, [...acc, d]);
      used[i] = false;
    });
  };
  go(digits.map(() => false), []);
  return [...out].sort((a, b) => a - b);
}

function wanted(v: V): number[] {
  const all = makeAll(v.digits, v.len);
  const parity = (n: number) => (n % 2 === 0) === v.even;
  if (!H(v)) {
    if (v.level === 'foundational') return all;
    if (v.level === 'core') return all.filter(parity);
    return all.filter((n) => parity(n) && n > v.over);
  }
  if (v.level === 'core') return all.filter(parity);
  return all;
}

export default defineTemplate<V>({
  id: 'num-digit-cards',
  title: 'Making numbers from digit cards',
  strand: 'Number',
  subtopic: 'Listing & counting',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'multi-step',
  calculator: 'non-calc',

  generate({ rng, tier, level }) {
    const v: V = { level, tier, name: names(rng, 1)[0], digits: [], len: 0, over: 0, even: rng.chance(0.5) };
    const pick = (k: number, from: number[]) => rng.sample(from, k).sort((a, b) => a - b);
    if (tier !== 'H') {
      if (level === 'foundational') {
        const digits = pick(3, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
        const over = rng.pick([200, 300, 400, 500, 600, 700]);
        const all = makeAll(digits, 3);
        const k = all.filter((n) => n > over).length;
        ensure(k > 0 && k < 6, 'some but not all');
        return { ...v, digits, len: 3, over };
      }
      if (level === 'core') {
        const digits = pick(4, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
        const k = digits.filter((d) => (d % 2 === 0) === v.even).length;
        ensure(k >= 1 && k <= 3, 'some cards of each kind');
        return { ...v, digits, len: 2 };
      }
      const digits = pick(4, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const over = rng.pick([3000, 4000, 5000, 6000, 7000]);
      const w = { ...v, digits, len: 4, over };
      const n = wanted(w).length;
      ensure(n >= 2 && n <= 10, 'a handful of numbers');
      ensure(digits.some((d) => d * 1000 < over) && digits.some((d) => d * 1000 > over), 'the first digit matters');
      return w;
    }
    if (level === 'foundational') return { ...v, digits: [0, ...pick(rng.int(3, 4), [1, 2, 3, 4, 5, 6, 7, 8, 9])], len: 3 };
    if (level === 'core') {
      const rest = pick(4, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
      const k = rest.filter((d) => d % 2 === 0).length;
      ensure(k >= 1 && k <= 3, 'some even cards besides 0');
      return { ...v, digits: [0, ...rest], len: 3, even: true };
    }
    // A repeated digit: four or five cards with one pair.
    const k = rng.int(3, 4);
    const distinct = pick(k, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const twice = rng.pick(distinct);
    const digits = [...distinct, twice].sort((a, b) => a - b);
    ensure(digits.some((d) => (d % 2 === 0) === v.even) && digits.some((d) => (d % 2 === 0) !== v.even), 'a mix of odd and even cards');
    return { ...v, digits, len: digits.length };
  },

  validate(v) {
    return new Set(v.digits).size >= v.digits.length - 1 ? [] : ['cards'];
  },

  render(v) {
    const n = v.name;
    const intro = [text(`${n} has ${v.digits.length} digit cards.`), cards(v.digits.map(String))];
    const word = v.even ? 'even' : 'odd';
    if (!H(v)) {
      if (v.level === 'foundational')
        return {
          stem: [...intro, text(`${n} uses all three cards to make 3-digit numbers.`)],
          parts: [part('a', 2, text('List all the 3-digit numbers that can be made.')), part('b', 1, text(`How many of these numbers are more than ${v.over}?`))],
        };
      if (v.level === 'core') return { stem: [...intro, text(`${n} uses two of the cards to make a 2-digit number.`)], parts: [single(3, text(`How many different 2-digit ${word} numbers can ${n} make?`))] };
      return { stem: [...intro, text(`${n} uses all four cards to make a 4-digit number.`)], parts: [single(4, text(`How many different 4-digit numbers can ${n} make that are ${word} and more than ${v.over}?`))] };
    }
    if (v.level === 'foundational') return { stem: [...intro, text(`${n} uses three of the cards to make a 3-digit number.`), text('A number cannot start with 0')], parts: [single(3, text(`How many different 3-digit numbers can ${n} make?`))] };
    if (v.level === 'core') return { stem: [...intro, text(`${n} uses three of the cards to make a 3-digit number.`), text('A number cannot start with 0')], parts: [single(4, text(`How many different 3-digit even numbers can ${n} make?`))] };
    const c = v.digits.length;
    return {
      stem: [...intro, text(`${n} uses all ${c} cards to make a ${c}-digit number.`)],
      parts: [part('a', 2, text(`How many different ${c}-digit numbers can ${n} make?`)), part('b', 2, text(`How many of these numbers are ${word}?`))],
    };
  },

  answer(v) {
    const w = wanted(v);
    if (!H(v) && v.level === 'foundational') return [{ text: w.join(', ') }, { text: String(w.filter((x) => x > v.over).length) }];
    if (H(v) && v.level === 'stretch') return [{ text: String(w.length) }, { text: String(w.filter((x) => (x % 2 === 0) === v.even).length) }];
    return [{ text: String(w.length) }];
  },

  markScheme(v) {
    const word = v.even ? 'even' : 'odd';
    const ends = v.digits.filter((d) => (d % 2 === 0) === v.even);
    if (!H(v)) {
      if (v.level === 'foundational') {
        const all = wanted(v);
        return [
          [step('B1', `${all.slice(0, 2).join(', ')}, …`, 'Fix the first digit, then swap the other two. Then do the same for the next first digit.'), step('B1', `All 6: ${all.join(', ')}`, '3 × 2 × 1 = 6 numbers: check none are missing or repeated.')],
          [step('B1', String(all.filter((x) => x > v.over).length), `Count the numbers in your list that are more than ${v.over}.`)],
        ];
      }
      if (v.level === 'core')
        return [[step('M1', `Last digit: ${ends.join(' or ')} (${ends.length} ${ends.length === 1 ? 'choice' : 'choices'})`, `An ${word} number ends in an ${word} digit. Choose the last digit first.`), step('M1', `${ends.length} ${TIMES} 3`, 'The first digit can be any of the other 3 cards.'), step('A1', String(ends.length * 3), 'Or list them all and count.')]];
      const list = wanted(v);
      return [
        [
          step('M1', `Last digit ${ends.join(' or ')}; first digit makes it more than ${v.over}`, `Choose the last digit (${word}) and the first digit (big enough) first.`),
          step('M1', `${list.slice(0, 2).join(', ')}, …`, 'For each choice of first and last digit, the middle two cards can go either way round (2 ways).'),
          step('M1', `${list.join(', ')}`, 'List them all, or count 2 for each allowed (first, last) pair.'),
          step('A1', String(list.length), 'Check none are repeated.'),
        ],
      ];
    }
    const others = v.digits.length - 1;
    if (v.level === 'foundational')
      return [[step('M1', `First digit: ${others} choices (not 0)`, 'Start with the position that has a rule.'), step('M1', `${others} ${TIMES} ${others} ${TIMES} ${others - 1}`, `The second digit can be 0 or any card not used: ${others} choices; then ${others - 1}.`), step('A1', String(others * others * (others - 1)), 'Product rule.')]];
    if (v.level === 'core') {
      const evensNot0 = v.digits.filter((d) => d !== 0 && d % 2 === 0).length;
      return [
        [
          step('M1', `Ending in 0: 4 ${TIMES} 3 = 12`, 'Split into cases: 0 at the end leaves every other card free for the first digit.'),
          step('M1', `Ending in ${v.digits.filter((d) => d !== 0 && d % 2 === 0).join(' or ')}: first digit 3 choices (not 0, not the last), middle 3 choices`, 'If the number does not end in 0, the first digit cannot be 0 or the card at the end.'),
          step('M1', `12 + ${evensNot0} ${TIMES} 3 ${TIMES} 3`, 'Add the cases.'),
          step('A1', String(12 + evensNot0 * 9), 'Check by listing a few.'),
        ],
      ];
    }
    const c = v.digits.length;
    const fact = (k: number): number => (k <= 1 ? 1 : k * fact(k - 1));
    const total = fact(c) / 2;
    const w = wanted(v);
    const good = w.filter((x) => (x % 2 === 0) === v.even).length;
    return [
      [step('M1', `${Array.from({ length: c }, (_, i) => c - i).join(` ${TIMES} `)} = ${fact(c)}`, 'As if all the cards were different.'), step('A1', `${fact(c)} ÷ 2 = ${total}`, 'Swapping the two identical cards gives the same number, so each number was counted twice.')],
      [step('M1', `Fix an ${word} last digit; arrange the other ${c - 1} cards`, `Count the arrangements of the other cards for each ${word} last digit (halve when the two identical cards are both still left).`), step('A1', String(good), 'Add the cases.')],
    ];
  },

  check(v, answers) {
    // Count with a different method: run through every number of the right length.
    const lo = 10 ** (v.len - 1);
    const hi = 10 ** v.len;
    const counts = (n: number) => {
      const ds = String(n).split('').map(Number);
      const left = [...v.digits];
      for (const d of ds) {
        const i = left.indexOf(d);
        if (i < 0) return false;
        left.splice(i, 1);
      }
      return true;
    };
    const all: number[] = [];
    for (let n = lo; n < hi; n++) if (counts(n)) all.push(n);
    const par = (n: number) => (n % 2 === 0) === v.even;
    const got = answers.map((a) => a.text);
    let want: string[];
    if (!H(v) && v.level === 'foundational') want = [all.join(', '), String(all.filter((x) => x > v.over).length)];
    else if (!H(v) && v.level === 'core') want = [String(all.filter(par).length)];
    else if (!H(v)) want = [String(all.filter((x) => par(x) && x > v.over).length)];
    else if (v.level === 'foundational') want = [String(all.length)];
    else if (v.level === 'core') want = [String(all.filter(par).length)];
    else want = [String(all.length), String(all.filter(par).length)];
    return JSON.stringify(want) === JSON.stringify(got) ? [] : [`expected ${want.join(' | ')}`];
  },

  key: (v) => `${v.tier === 'H' ? 'H' : 'F'}|${v.digits.join('')}|${v.len}|${v.over}|${v.even}`,
});
