import { defineTemplate, type Calc, type Tier } from '../../engine/types';
import { Rng } from '../../engine/rng';
import { cards, lines, part, single, step, text, MINUS, TIMES, DIV } from '../../engine/blocks';
import { dec, ensure, int, reject, Reject } from '../../engine/format';
import { Q } from '../../engine/rational';

/**
 * Modelled on Set 22 2F Q13 / 2H Q1 (five cards, the mean is 12, find x).
 * Stretch puts algebraic expressions on the cards, so an equation must be
 * formed and solved.
 *
 * Higher asks something different: (Practice) the mean of a whole set and of
 * part of it give the mean of the rest; (Apply) two missing cards, one a given
 * amount more than the other; (Extend) a card shows x², so the mean gives a
 * quadratic equation to show and solve.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  known: number[]; // numbers on the other cards
  x: number;
  mean: Q;
  // stretch: cards are x, x + a, k x, then the known numbers
  a: number;
  k: number;
  tier?: Tier; // H only (Foundation and KS3 vars are unchanged)
  n?: number; // H foundational: how many numbers altogether
  part?: number; // H foundational: how many have the mean m1
  m1?: Q;
  y?: number; // H core: the cards are x and y, with x = y + a
}

const count = (v: V) => v.known.length + (v.level === 'stretch' ? 3 : 1);
const total = (v: V) => v.mean.mul(count(v));

export default defineTemplate<V>({
  id: 'stats-mean-missing',
  title: 'Missing value from a mean',
  strand: 'Statistics',
  subtopic: 'Averages & range',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'averages',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'either',

  generate({ rng, level, tier, calc }) {
    if (tier === 'H') return higher(rng, level, calc);
    return sameAsBuild(rng, (r) => original({ rng: r, level, tier, calc }));
  },

  validate(v) {
    if (v.tier === 'H') return hSum(v) === undefined || hTotal(v).eq(hSum(v)!) ? [] : ['mean does not match'];
    const p: string[] = [];
    if (v.x <= 0) p.push('x must be positive');
    const shown = v.level === 'stretch' ? v.x + (v.x + v.a) + v.k * v.x : v.x;
    if (!total(v).eq(v.known.reduce((s, y) => s + y, 0) + shown)) p.push('mean does not match');
    return p;
  },

  render(v) {
    if (v.tier === 'H') return renderH(v);
    const n = count(v);
    const word = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven'][n];
    const faces = v.level === 'stretch' ? [`$x$`, `$x + ${v.a}$`, `$${v.k}x$`, ...v.known.map(int)] : [...v.known.map(int), '$x$'];
    const order = v.level === 'stretch' ? [0, 3, 1, 4, 2].map((i) => faces[i]) : faces;
    const stem = [...lines(`Here are ${word} cards.`, 'Each card has a number written on it.'), cards(order), text(`The mean of the ${word} numbers is ${dec(v.mean)}`)];
    if (v.level === 'foundational') {
      return { stem, parts: [part('a', 1, text(`Work out the total of the ${word} numbers.`)), part('b', 2, text('Work out the value of $x$'))] };
    }
    return { stem, parts: [single(v.level === 'stretch' ? 4 : 3, text('Work out the value of $x$'))] };
  },

  answer(v) {
    if (v.tier === 'H') return answerH(v);
    if (v.level === 'foundational') return [{ text: dec(total(v)) }, { text: `$x$ = ${v.x}` }];
    return [{ text: `$x$ = ${v.x}` }];
  },

  markScheme(v) {
    if (v.tier === 'H') return schemeH(v);
    const n = count(v);
    const T = dec(total(v));
    const knownSum = v.known.reduce((s, y) => s + y, 0);
    const totalStep = (code: 'B1' | 'P1') => step(code, `${n} ${TIMES} ${dec(v.mean)} = ${T}`, 'Mean × how many numbers = the total of the numbers.');
    if (v.level === 'stretch') {
      const xs = 2 + v.k;
      return [
        [
          totalStep('P1'),
          step('P1', `$x + x + ${v.a} + ${v.k}x + ${v.known.join(' + ')} = ${T}$`, 'Add up everything on the cards and set it equal to the total.'),
          step('P1', `$${xs}x + ${v.a + knownSum} = ${T}$, so $${xs}x = ${total(v).toInt() - v.a - knownSum}$`, 'Collect the $x$ terms and the numbers, then subtract.'),
          step('A1', `$x$ = ${total(v).toInt() - v.a - knownSum} ${DIV} ${xs} = ${v.x}`, `Check: the cards add up to ${T}.`),
        ],
      ];
    }
    const sub = step(v.level === 'core' ? 'P1' : 'M1', `${T} ${MINUS} (${v.known.map(int).join(' + ')}) = ${T} ${MINUS} ${knownSum}`, 'Take away the numbers you already know.');
    const fin = step('A1', `$x$ = ${v.x}`, `Check: the ${n} numbers add up to ${T}.`);
    if (v.level === 'foundational') return [[totalStep('B1')], [sub, fin]];
    return [[totalStep('P1'), sub, fin]];
  },

  mistakes(v) {
    if (v.tier === 'H' || v.level === 'stretch') return [];
    const short = v.mean.mul(v.known.length);
    const say = `Remember to count the card with $x$ on it: there are ${count(v)} numbers altogether, so the total is ${dec(v.mean)} × ${count(v)}.`;
    const x = short.toNumber() - v.known.reduce((a, b) => a + b, 0);
    return v.level === 'foundational' ? [{ value: short.toNumber(), say }, { part: 1, value: x, say }] : [{ value: x, say }];
  },
  check(v, answers) {
    if (v.tier === 'H') return checkH(v, answers);
    const p: string[] = [];
    // Brute force x: the only positive integer that gives this mean.
    const sols: number[] = [];
    for (let x = 1; x <= 200; x++) {
      const vals = v.level === 'stretch' ? [x, x + v.a, v.k * x, ...v.known] : [...v.known, x];
      if (Q.of(vals.reduce((s, y) => s + y, 0), vals.length).eq(v.mean)) sols.push(x);
    }
    if (sols.length !== 1) p.push(`${sols.length} solutions`);
    if (answers[answers.length - 1].text !== `$x$ = ${sols[0]}`) p.push('x');
    return p;
  },

  key: (v) => `${v.tier === 'H' ? 'H' : ''}|${v.known.join(',')}|${v.x}|${v.a}|${v.k}|${v.n ?? ''}|${v.part ?? ''}|${v.m1 ?? ''}|${v.y ?? ''}`,
});

/** The original (Foundation and KS3) generator, unchanged. */
function original({ rng, level, tier, calc }: { rng: Rng; level: V['level']; tier: Tier; calc: Calc }): V {
  const max = tier === 'KS3' ? 20 : 40;
  if (level === 'stretch') {
    const a = rng.int(1, 9);
    const k = rng.int(2, 3);
    const x = rng.int(2, 15);
    const known = [rng.int(1, max), rng.int(1, max)];
    const sum = x + (x + a) + k * x + known[0] + known[1];
    ensure(sum % 5 === 0, 'whole-number mean');
    const vals = [x, x + a, k * x, ...known];
    ensure(new Set(vals).size === 5, 'different numbers on the cards');
    return { level, known, x, mean: Q.of(sum, 5), a, k };
  }
  const n = level === 'foundational' || tier === 'KS3' ? 5 : rng.pick([5, 6, 7]);
  const known = Array.from({ length: n - 1 }, () => rng.int(1, max));
  const x = rng.int(1, max);
  const sum = known.reduce((s, y) => s + y, 0) + x;
  const mean = Q.of(sum, n);
  if (calc === 'non-calc' || tier === 'KS3') ensure(mean.isInt(), 'whole-number mean');
  else ensure(mean.terminatesWithin(1), 'mean to at most 1 d.p.');
  ensure(!known.includes(x), 'x should be a new number');
  return { level, known, x, mean, a: 0, k: 0 };
}

/**
 * Retry a rejected draw on the next attempt's seed, exactly as buildQuestion does, so
 * existing codes keep their question while a single call almost always succeeds.
 */
function sameAsBuild<T>(rng: Rng, make: (r: Rng) => T): T {
  const m = /^(.*)#(\d+)$/.exec(rng.seed);
  const base = m ? m[1] : rng.seed;
  let k = m ? Number(m[2]) : 0;
  for (let r = rng; ; r = new Rng(`${base}#${++k}`)) {
    try {
      return make(r);
    } catch (e) {
      if (!(e instanceof Reject) || k >= 499) throw e;
    }
  }
}

// ---------- Higher versions (Foundation and KS3 are above, unchanged) ----------

const WORDS = ['', '', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const sumOf = (xs: number[]) => xs.reduce((s, y) => s + y, 0);
/** Number of cards (core and stretch). */
const hCount = (v: V) => v.known.length + 2 + (v.level === 'stretch' ? 1 : 0);
const hTotal = (v: V) => v.mean.mul(v.level === 'foundational' ? v.n! : hCount(v));
/** The sum of everything on the cards (core and stretch). */
const hSum = (v: V) => (v.level === 'core' ? sumOf(v.known) + 2 * v.y! + v.a : v.level === 'stretch' ? sumOf(v.known) + v.x * v.x + 2 * v.x + v.a : undefined);
const hRest = (v: V) => v.mean.mul(v.n!).sub(v.m1!.mul(v.part!)).div(v.n! - v.part!);

function higher(rng: Rng, level: V['level'], calc: Calc): V {
  const base: V = { level, known: [], x: 0, mean: Q.of(0), a: 0, k: 0, tier: 'H' };
  for (let t = 0; t < 300; t++) {
    if (level === 'foundational') {
      const n = rng.pick([5, 6, 7, 8]);
      const part = rng.int(2, n - 2);
      const mean = Q.of(rng.int(8, 40), calc === 'calc' ? rng.pick([1, 2, 5]) : 1).add(rng.int(5, 20));
      const m1 = Q.of(rng.int(8, 45));
      const v = { ...base, n, part, mean, m1 };
      const rest = hRest(v);
      if (!rest.isPositive() || rest.eq(mean) || m1.eq(mean) || !rest.terminatesWithin(1) || (calc === 'non-calc' && !rest.mul(2).isInt())) continue;
      if (calc === 'calc' && mean.isInt()) continue;
      return v;
    }
    if (level === 'core') {
      // Cards: the known numbers, x and y, where x = y + a.
      const known = Array.from({ length: rng.int(3, 4) }, () => rng.int(2, 30));
      const y = rng.int(2, 25);
      const a = rng.int(2, 12);
      const v = { ...base, known, y, x: y + a, a };
      const n = hCount(v);
      if (hSum(v)! % n !== 0 || new Set([...known, y, y + a]).size !== n) continue;
      return { ...v, mean: Q.of(hSum(v)!, n) };
    }
    // Stretch: cards x, x + a, x² and two numbers; x² + 2x + (a + K − 5 × mean) = 0 factorises.
    const x = rng.int(2, 9);
    const a = rng.int(1, 9);
    const known = [rng.int(1, 30), rng.int(1, 30)];
    const v = { ...base, known, x, a };
    const sum = hSum(v)!;
    if (sum % 5 !== 0 || new Set([x, x + a, x * x, ...known]).size !== 5) continue;
    return { ...v, mean: Q.of(sum, 5) };
  }
  reject('no Higher mean question');
}

function renderH(v: V) {
  if (v.level === 'foundational') {
    const rest = v.n! - v.part!;
    return {
      stem: [text(`${cap(WORDS[v.n!])} numbers have a mean of ${dec(v.mean)}`), text(`${cap(WORDS[v.part!])} of these numbers have a mean of ${dec(v.m1!)}`)],
      parts: [single(3, text(`Work out the mean of the other ${WORDS[rest]} numbers.`))],
    };
  }
  const n = hCount(v);
  const word = WORDS[n];
  if (v.level === 'core') {
    const faces = [...v.known.map(int), '$x$', '$y$'];
    const order = [faces[0], faces[n - 2], ...faces.slice(1, n - 2), faces[n - 1]];
    return {
      stem: [...lines(`Here are ${word} cards.`, 'Each card has a number written on it.'), cards(order), text(`The mean of the ${word} numbers is ${dec(v.mean)}`), text(`The number on card $x$ is ${v.a} more than the number on card $y$.`)],
      parts: [single(4, text('Work out the value of $x$ and the value of $y$.'))],
    };
  }
  const faces = ['$x$', `$x + ${v.a}$`, '$x^2$', ...v.known.map(int)];
  const order = [0, 3, 2, 4, 1].map((i) => faces[i]);
  const c = sumOf(v.known) + v.a - hTotal(v).toInt();
  return {
    stem: [...lines('Here are five cards.', 'Each card has a number written on it.'), cards(order), text('All the numbers on the cards are positive.'), text(`The mean of the five numbers is ${dec(v.mean)}`)],
    parts: [part('a', 2, text(`Show that $x^2 + 2x ${c < 0 ? '-' : '+'} ${Math.abs(c)} = 0$`)), part('b', 2, text('Work out the value of $x$'), text('You must show your working.'))],
  };
}

function cap(s: string) {
  return s[0].toUpperCase() + s.slice(1);
}

function answerH(v: V) {
  if (v.level === 'foundational') return [{ text: dec(hRest(v)) }];
  if (v.level === 'core') return [{ text: `$x$ = ${v.x}, $y$ = ${v.y}` }];
  const c = sumOf(v.known) + v.a - hTotal(v).toInt();
  return [{ text: `$x^2 + 2x ${c < 0 ? '-' : '+'} ${Math.abs(c)} = 0$` }, { text: `$x$ = ${v.x}` }];
}

function schemeH(v: V) {
  if (v.level === 'foundational') {
    const T = v.mean.mul(v.n!);
    const T1 = v.m1!.mul(v.part!);
    const rest = v.n! - v.part!;
    return [
      [
        step('P1', `${v.n} ${TIMES} ${dec(v.mean)} = ${dec(T)}`, 'Mean × how many = the total of all the numbers.'),
        step('P1', `${v.part} ${TIMES} ${dec(v.m1!)} = ${dec(T1)}, and ${dec(T)} ${MINUS} ${dec(T1)} = ${dec(T.sub(T1))}`, `The total of the ${WORDS[v.part!]} numbers; what is left is the total of the other ${WORDS[rest]}.`),
        step('A1', `${dec(T.sub(T1))} ${DIV} ${rest} = ${dec(hRest(v))}`, `Divide by ${rest}, the number of numbers left. You cannot just subtract the means.`),
      ],
    ];
  }
  const n = hCount(v);
  const T = hTotal(v).toInt();
  const K = sumOf(v.known);
  if (v.level === 'core') {
    return [
      [
        step('P1', `${n} ${TIMES} ${dec(v.mean)} = ${T}`, 'Mean × how many = the total of the numbers.'),
        step('P1', `$${v.known.join(' + ')} + (y + ${v.a}) + y = ${T}$`, 'Write x as y + ' + v.a + ' and add up all the cards.'),
        step('P1', `$2y + ${K + v.a} = ${T}$, so $2y = ${T - K - v.a}$`, 'Collect the y terms and the numbers.'),
        step('A1', `$y$ = ${v.y}, $x$ = ${v.y} + ${v.a} = ${v.x}`, `Check: the cards add up to ${T}.`),
      ],
    ];
  }
  const c = K + v.a - T;
  const s = c < 0 ? '-' : '+';
  return [
    [
      step('M1', `$x + x + ${v.a} + x^2 + ${v.known.join(' + ')} = 5 \\times ${dec(v.mean)} = ${T}$`, 'Total of the cards = mean × 5.'),
      step('A1', `$x^2 + 2x + ${K + v.a} - ${T} = 0$, so $x^2 + 2x ${s} ${Math.abs(c)} = 0$`, 'Take everything to one side and simplify. This is what you had to show.'),
    ],
    [
      step('M1', `$(x - ${v.x})(x + ${v.x + 2}) = 0$`, `Factorise: two numbers that multiply to ${MINUS}${-c} and add to 2.`),
      step('A1', `$x$ = ${v.x}`, `x = ${MINUS}${v.x + 2} is not possible, because the numbers on the cards are all positive. Check: ${v.x} + ${v.x + v.a} + ${v.x * v.x} + ${v.known.join(' + ')} = ${T}.`),
    ],
  ];
}

function checkH(v: V, answers: { text: string }[]): string[] {
  if (v.level === 'foundational') {
    // The rest are above (or below) the overall mean by enough to balance the part.
    const diff = v.mean.sub(v.m1!).mul(v.part!).div(v.n! - v.part!);
    return answers[0].text === dec(v.mean.add(diff)) ? [] : ['mean of the rest'];
  }
  const n = hCount(v);
  const sols: string[] = [];
  for (let x = -60; x <= 200; x++) {
    const vals = v.level === 'core' ? [...v.known, x + v.a, x] : [x, x + v.a, x * x, ...v.known];
    if (Q.of(sumOf(vals), n).eq(v.mean) && (v.level === 'core' ? x > 0 : true)) sols.push(v.level === 'core' ? `$x$ = ${x + v.a}, $y$ = ${x}` : `$x$ = ${x}`);
  }
  // Stretch: the quadratic has a negative root too; the positive one is the card value.
  const want = v.level === 'core' ? sols : sols.filter((s) => !s.includes('-'));
  return want.length === 1 && answers[answers.length - 1].text === want[0] ? [] : [`${want.length} solutions`];
}
