import { defineTemplate, type Tier } from '../../engine/types';
import type { Rng } from '../../engine/rng';
import { part, single, step, table, text, DIV, MINUS, TIMES } from '../../engine/blocks';
import { ensure, int } from '../../engine/format';
import { gcdInt, Q } from '../../engine/rational';
import { names } from '../../contexts/names';

/**
 * Modelled on Set 22 2F Q8 / Set 24 2F Q5 (number sequences: next term,
 * 13th term, "explain why 467 cannot be a term") and Set 23 2F Q3 (patterns).
 * Stretch: a pattern of sticks; the largest pattern that can be made from a
 * given number of sticks, and how many are left over.
 *
 * KS3 and Higher ask different questions (Foundation is unchanged):
 * - KS3: a decreasing sequence (next terms, first negative term); a pattern
 *   table (a term, the nth term, which pattern uses N); two sequences that meet.
 * - Higher: nth term of a decreasing sequence and the first negative term by an
 *   inequality; nth term from two non-consecutive terms, then is N a term;
 *   patterns k and 2k use N sticks altogether: find k.
 */
interface V {
  level: 'foundational' | 'core' | 'stretch';
  tier?: Tier;
  /** KS3 stretch: sequence B (first term, amount it goes down by); Higher core: the two known positions. */
  b1?: number;
  d2?: number;
  pos?: [number, number];
  ask?: number; // which term is asked about, or where the sequences meet
  start: number;
  diff: number;
  nth: number; // foundational: which term to find
  notTerm: number; // a number that is not in the sequence
  name: string;
  thing: string;
  sticks: number; // stretch: sticks available
}

const zeroth = (v: V) => v.start - v.diff;
const term = (v: V, n: number) => v.start + (n - 1) * v.diff;

function nthTex(v: V): string {
  const c = zeroth(v);
  return `${v.diff}n${c === 0 ? '' : c > 0 ? ` + ${c}` : ` - ${-c}`}`;
}

function parityReason(v: V): string | null {
  if (v.diff % 2 !== 0) return null;
  const termsOdd = v.start % 2 !== 0;
  const nOdd = v.notTerm % 2 !== 0;
  if (termsOdd === nOdd) return null;
  return `All the terms are ${termsOdd ? 'odd' : 'even'} numbers, but ${int(v.notTerm)} is ${nOdd ? 'odd' : 'even'}.`;
}

export default defineTemplate<V>({
  id: 'alg-sequence-explain',
  title: 'Linear sequences: next term and explaining',
  strand: 'Algebra',
  subtopic: 'Forming & using formulae',
  tiers: ['KS3', 'F', 'H'],
  levels: ['foundational', 'core', 'stretch'],
  style: 'decide',
  styleByLevel: { stretch: 'form-solve' },
  calculator: 'either',

  generate({ rng, tier, level }) {
    if (tier === 'KS3' || tier === 'H') return generateOther(rng, tier, level);
    const diff = rng.int(2, 9);
    const start = rng.int(1, 10);
    const nth = rng.pick([10, 12, 13, 15, 20]);
    // A number of the wrong form, preferring a parity clash when diff is even.
    let notTerm = 0;
    for (let tries = 0; tries < 50; tries++) {
      const cand = rng.int(120, 500);
      if ((cand - start) % diff === 0) continue;
      notTerm = cand;
      if (diff % 2 === 0 && cand % 2 !== start % 2) break;
      if (diff % 2 !== 0) break;
    }
    ensure(notTerm > 0, 'no non-term found');
    const [name] = names(rng, 1);
    const sticks = rng.int(term({ start, diff } as V, 12), term({ start, diff } as V, 30));
    const v: V = { level, start, diff, nth, notTerm, name, thing: rng.pick(['sticks', 'counters', 'tiles', 'straws']), sticks };
    if (level === 'stretch') {
      ensure((sticks - zeroth(v)) % diff !== 0, 'want some left over');
      ensure(zeroth(v) !== 0, 'want a constant term');
    }
    return { ...v, tier: 'F' };
  },

  validate(v) {
    if (isOther(v)) return validateOther(v);
    const p: string[] = [];
    if (v.diff <= 0) p.push('diff must be positive');
    if ((v.notTerm - v.start) % v.diff === 0) p.push('notTerm is actually a term');
    return p;
  },

  render(v) {
    if (isOther(v)) return renderOther(v);
    const first5 = [1, 2, 3, 4, 5].map((n) => int(term(v, n))).join('\u2003\u2003');
    if (v.level === 'stretch') {
      return {
        stem: [
          text(`Here is a sequence of patterns made from ${v.thing}.`),
          table({ header: ['Pattern number', '1', '2', '3', '4'], rows: [[`Number of ${v.thing}`, ...[1, 2, 3, 4].map((n) => int(term(v, n)))]], rowHeaders: true }),
          text(`The patterns continue in the same way.`),
          text(`${v.name} has ${int(v.sticks)} ${v.thing}.`),
          text(`${v.name} makes the pattern with the largest pattern number possible using these ${v.thing}.`),
        ],
        parts: [single(4, text(`Work out the pattern number of this pattern and the number of ${v.thing} left over.`))],
      };
    }
    const stem = [text('Here are the first five terms of a number sequence.'), text(first5)];
    if (v.level === 'foundational') {
      return {
        stem,
        parts: [
          part('a(i)', 1, text('Write down the next term of the sequence.')),
          part('a(ii)', 1, text('Explain how you worked out your answer.')),
          part('b', 1, text(`Work out the ${ordinal(v.nth)} term of the sequence.`)),
        ],
      };
    }
    return {
      stem,
      parts: [
        part('a', 2, text('Find an expression, in terms of $n$, for the $n$th term of the sequence.')),
        part('b', 1, text(`Explain why ${int(v.notTerm)} cannot be a number in the sequence.`)),
      ],
    };
  },

  answer(v) {
    if (isOther(v)) return answerOther(v);
    if (v.level === 'stretch') {
      const n = Math.floor((v.sticks - zeroth(v)) / v.diff);
      return [{ text: `Pattern number ${n}, with ${int(v.sticks - term(v, n))} ${v.thing} left over` }];
    }
    if (v.level === 'foundational') {
      return [{ text: int(term(v, 6)) }, { text: `Add ${v.diff} to the previous term` }, { text: int(term(v, v.nth)) }];
    }
    const reason = parityReason(v) ?? `$${nthTex(v)} = ${v.notTerm}$ gives $n$ = ${fracOrDec(v.notTerm - zeroth(v), v.diff)}, which is not a whole number.`;
    return [{ text: `$${nthTex(v)}$` }, { text: reason }];
  },

  markScheme(v) {
    if (isOther(v)) return schemeOther(v);
    if (v.level === 'stretch') {
      const c = zeroth(v);
      const n = Math.floor((v.sticks - c) / v.diff);
      return [
        [
          step('P1', `Goes up by ${v.diff} each time, so $n$th term = $${nthTex(v)}$`, `Use the difference between patterns for the number in front of $n$.`),
          step('P1', `$${nthTex(v)} \\le ${v.sticks}$, so $n \\le$ (${int(v.sticks)} ${c > 0 ? MINUS : '+'} ${Math.abs(c)}) ${DIV} ${v.diff}`, `The pattern can’t use more ${v.thing} than ${v.name} has.`),
          step('A1', `$n$ = ${n}`, 'Round down: the next pattern needs too many.'),
          step('A1', `Pattern ${n} uses ${v.diff} ${TIMES} ${n} ${c > 0 ? '+' : MINUS} ${Math.abs(c)} = ${int(term(v, n))}, so ${int(v.sticks)} ${MINUS} ${int(term(v, n))} = ${int(v.sticks - term(v, n))} left over`, 'Work out how many that pattern uses, then subtract.'),
        ],
      ];
    }
    if (v.level === 'foundational') {
      return [
        [step('B1', int(term(v, 6)), `${int(term(v, 5))} + ${v.diff}`)],
        [step('C1', `The terms go up by ${v.diff} each time`, 'Say what you do to get from one term to the next.')],
        [step('B1', `${int(v.start)} + ${v.nth - 1} ${TIMES} ${v.diff} = ${int(term(v, v.nth))}`, `The ${ordinal(v.nth)} term is ${v.nth - 1} jumps of ${v.diff} after the first term.`)],
      ];
    }
    const pr = parityReason(v);
    return [
      [
        step('M1', `$${v.diff}n$`, `The terms go up by ${v.diff}, so start with ${v.diff}$n$.`),
        step('A1', `$${nthTex(v)}$`, `Check: when $n$ = 1, ${v.diff} ${zeroth(v) >= 0 ? '+' : MINUS} ${Math.abs(zeroth(v))} = ${v.start}`),
      ],
      [
        step(
          'C1',
          pr ?? `$${nthTex(v)} = ${v.notTerm}$ gives $n$ = ${fracOrDec(v.notTerm - zeroth(v), v.diff)}, not a whole number`,
          pr ? 'Look at whether the terms are odd or even.' : `Set the $n$th term equal to ${int(v.notTerm)}. The term number must be a whole number.`,
        ),
      ],
    ];
  },

  mistakes(v) {
    if (isOther(v) || v.level !== 'foundational') return [];
    return [
      { part: 2, value: v.diff * v.nth, say: `${v.diff}n gives the right jumps but the wrong start. Compare it with the sequence: what do you add to ${v.diff}n to get the first term, ${v.start}?` },
      { part: 2, value: v.start + v.nth * v.diff, say: `Check the start: the 1st term is ${v.start}, so term number ${v.nth} adds ${v.diff} only ${v.nth - 1} times.` },
    ];
  },
  check(v, answers) {
    if (isOther(v)) return checkOther(v, answers);
    const p: string[] = [];
    // Brute force: list terms and look for the number.
    const terms: number[] = [];
    for (let n = 1; n <= 31 || term(v, n) <= Math.max(v.notTerm, v.sticks) + v.diff; n++) terms.push(term(v, n));
    if (terms.includes(v.notTerm)) p.push('notTerm appears in the sequence');
    if (v.level === 'stretch') {
      const usable = terms.filter((t) => t <= v.sticks);
      const n = usable.length;
      const left = v.sticks - usable[usable.length - 1];
      if (answers[0].text !== `Pattern number ${n}, with ${int(left)} ${v.thing} left over`) p.push('stretch answer');
    }
    if (v.level === 'foundational') {
      if (answers[0].text !== int(terms[5])) p.push('next term');
      if (answers[2].text !== int(terms[v.nth - 1])) p.push('nth term value');
    }
    return p;
  },

  key: (v) => `${isOther(v) ? `${v.tier}|${v.b1}|${v.d2}|${v.pos}|${v.ask}|` : ''}${v.start}|${v.diff}|${v.level === 'core' ? v.notTerm : ''}|${v.level === 'stretch' ? v.sticks : v.nth}`,
});

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const r = n % 100;
  return `${n}${s[(r - 20) % 10] ?? s[r] ?? s[0]}`;
}

function fracOrDec(num: number, den: number): string {
  // Mixed number in simplest form, e.g. 30⅔ as "$30\frac{2}{3}$".
  const whole = Math.floor(num / den);
  const rem = num - whole * den;
  const g = gcdInt(rem, den);
  return `$${whole}\\frac{${rem / g}}{${den / g}}$`;
}

// ---------------------------------------------------------------- KS3 and Higher versions

const isOther = (v: V) => v.tier === 'KS3' || v.tier === 'H';
const termsOf = (a: number, d: number, n = 5) => Array.from({ length: n }, (_, i) => a + i * d);
const signed = (n: number) => (n < 0 ? `$-${-n}$` : int(n));
/** nth term d n + c, written "51 - 4n" when the sequence goes down. */
function nthOf(d: number, c: number): string {
  if (d > 0) return `${d}n${c === 0 ? '' : c > 0 ? ` + ${c}` : ` - ${-c}`}`;
  return c === 0 ? `-${-d}n` : c < 0 ? `-${-d}n - ${-c}` : `${c} - ${-d}n`;
}
const row = (xs: number[]) => xs.map((x) => (x < 0 ? `−${-x}` : int(x))).join('\u2003\u2003');

function generateOther(rng: Rng, tier: 'KS3' | 'H', level: V['level']): V {
  const [name] = names(rng, 1);
  const base: V = { level, tier, start: 0, diff: 0, nth: 0, notTerm: 0, name, thing: rng.pick(['sticks', 'counters', 'tiles', 'straws']), sticks: 0 };
  if (tier === 'KS3') {
    if (level === 'foundational') {
      const diff = -rng.int(3, 7);
      const start = rng.int(30, 70);
      ensure(start % diff !== 0, 'no zero term');
      return { ...base, start, diff };
    }
    if (level === 'core') {
      const diff = rng.int(2, 6);
      const start = rng.int(3, 10);
      return { ...base, start, diff, nth: rng.pick([10, 12, 15, 20]), ask: rng.int(25, 50) };
    }
    const d1 = rng.int(2, 6);
    const d2 = rng.int(2, 6);
    const a1 = rng.int(1, 12);
    const meet = rng.int(8, 16);
    const b1 = a1 + (meet - 1) * (d1 + d2);
    ensure(b1 <= 150, 'friendly numbers');
    return { ...base, start: a1, diff: d1, b1, d2, ask: meet };
  }
  if (level === 'foundational') {
    const diff = -rng.int(2, 9);
    const start = rng.int(25, 80);
    ensure(start % diff !== 0, 'no zero term');
    return { ...base, start, diff };
  }
  if (level === 'core') {
    const diff = rng.int(2, 9) * (rng.chance(0.25) ? -1 : 1);
    const start = rng.int(-10, 20);
    const p1 = rng.int(3, 6);
    const p2 = p1 + rng.int(3, 8);
    const v: V = { ...base, start, diff, pos: [p1, p2] };
    ensure(term(v, p1) !== 0 && term(v, p2) !== 0 && zeroth(v) !== 0, 'non-zero terms');
    const m = rng.int(30, 80);
    v.notTerm = term(v, m) + (rng.chance(0.5) ? 0 : rng.int(1, Math.abs(diff) - 1));
    v.ask = m;
    return v;
  }
  const diff = rng.int(2, 7);
  const start = rng.int(1, 10);
  const v: V = { ...base, start, diff };
  ensure(zeroth(v) !== 0, 'want a constant term');
  const k = rng.int(6, 25);
  return { ...v, nth: k, sticks: term(v, k) + term(v, 2 * k) };
}

function validateOther(v: V): string[] {
  if (v.diff === 0) return ['diff must not be zero'];
  if (v.tier === 'H' && v.level === 'stretch' && (v.sticks - 2 * zeroth(v)) % (3 * v.diff) !== 0) return ['k must be whole'];
  return [];
}

/** First term number whose term is below zero (decreasing sequences). */
const firstNeg = (v: V) => Number(Q.of(zeroth(v), -v.diff).floor()) + 1;

function renderOther(v: V) {
  const first5 = row(termsOf(v.start, v.diff));
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      return {
        stem: [text('Here are the first five terms of a number sequence.'), text(first5)],
        parts: [part('a', 1, text('Write down the next two terms of the sequence.')), part('b', 2, text('The sequence continues in the same way.'), text('Work out the first term of the sequence that is a negative number.'))],
      };
    }
    if (v.level === 'core') {
      return {
        stem: [
          text(`Here is a sequence of patterns made from ${v.thing}.`),
          table({ header: ['Pattern number', '1', '2', '3', '4'], rows: [[`Number of ${v.thing}`, ...[1, 2, 3, 4].map((n) => int(term(v, n)))]], rowHeaders: true }),
          text('The patterns continue in the same way.'),
        ],
        parts: [
          part('a', 1, text(`Work out the number of ${v.thing} in pattern number ${v.nth}.`)),
          part('b', 2, text(`Find an expression, in terms of $n$, for the number of ${v.thing} in pattern number $n$.`)),
          part('c', 2, text(`Which pattern number uses ${int(term(v, v.ask!))} ${v.thing}?`)),
        ],
      };
    }
    return {
      stem: [text('Here are the first five terms of two number sequences.'), text(`Sequence A:\u2003${first5}`), text(`Sequence B:\u2003${row(termsOf(v.b1!, -v.d2!))}`), text('Both sequences continue in the same way.'), text('For one value of $n$, the $n$th term of sequence A is equal to the $n$th term of sequence B.')],
      parts: [single(4, text('Work out this value of $n$ and the value of the term.'))],
    };
  }
  if (v.level === 'foundational') {
    return {
      stem: [text('Here are the first five terms of a number sequence.'), text(first5)],
      parts: [part('a', 2, text('Find an expression, in terms of $n$, for the $n$th term of the sequence.')), part('b', 2, text('Use your expression to find the first term of the sequence that is negative.'), text('You must show your working.'))],
    };
  }
  if (v.level === 'core') {
    const [p1, p2] = v.pos!;
    return {
      stem: [text('An arithmetic sequence has a common difference that is a whole number.'), text(`The ${ordinal(p1)} term of the sequence is ${signed(term(v, p1))}`), text(`The ${ordinal(p2)} term of the sequence is ${signed(term(v, p2))}`)],
      parts: [part('a', 3, text('Find an expression, in terms of $n$, for the $n$th term of the sequence.')), part('b', 2, text(`Is ${signed(v.notTerm)} a term of the sequence?`), text('You must show how you get your answer.'))],
    };
  }
  return {
    stem: [
      text(`Here is a sequence of patterns made from ${v.thing}.`),
      table({ header: ['Pattern number', '1', '2', '3', '4'], rows: [[`Number of ${v.thing}`, ...[1, 2, 3, 4].map((n) => int(term(v, n)))]], rowHeaders: true }),
      text('The patterns continue in the same way.'),
      text(`${v.name} uses exactly ${int(v.sticks)} ${v.thing} to make two of these patterns: pattern number $k$ and pattern number $2k$.`),
    ],
    parts: [single(4, text('Work out the value of $k$'), text('You must show your working.'))],
  };
}

function answerOther(v: V) {
  const c = zeroth(v);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') return [{ text: `${signed(term(v, 6))}, ${signed(term(v, 7))}` }, { text: signed(term(v, firstNeg(v))) }];
    if (v.level === 'core') return [{ text: int(term(v, v.nth)) }, { text: `$${nthOf(v.diff, c)}$` }, { text: `Pattern number ${v.ask}` }];
    return [{ text: `$n = ${v.ask}$, and both terms are ${int(term(v, v.ask!))}` }];
  }
  if (v.level === 'foundational') return [{ text: `$${nthOf(v.diff, c)}$` }, { text: signed(term(v, firstNeg(v))) }];
  if (v.level === 'core') {
    const n = Q.of(v.notTerm - c, v.diff);
    return [{ text: `$${nthOf(v.diff, c)}$` }, { text: n.isInt() ? `Yes: it is the ${ordinal(n.toInt())} term` : `No: $${nthOf(v.diff, c)} = ${v.notTerm}$ gives $n = ${mixed(n)}$, which is not a whole number` }];
  }
  return [{ text: `$k = ${v.nth}$` }];
}

function mixed(q: Q): string {
  const w = q.floor();
  const r = q.sub(Q.of(w));
  return r.eq(0) ? `${w}` : `${w === 0n ? '' : w}\\frac{${r.n}}{${r.d}}`;
}

function schemeOther(v: V) {
  const c = zeroth(v);
  const d = v.diff;
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const k = firstNeg(v);
      const tail = [k - 2, k - 1, k].filter((n) => n >= 1).map((n) => term(v, n));
      return [
        [step('B1', `${signed(term(v, 6))}, ${signed(term(v, 7))}`, `The terms go down by ${-d} each time, so keep subtracting ${-d}.`)],
        [step('M1', `Keep subtracting ${-d}: … ${tail.map(signed).join(', ')}`, 'Carry on the sequence until it goes below zero.'), step('A1', signed(term(v, k)), 'A negative number is one below zero.')],
      ];
    }
    if (v.level === 'core') {
      const N = term(v, v.ask!);
      return [
        [step('B1', `${v.start} + ${v.nth - 1} ${TIMES} ${d} = ${int(term(v, v.nth))}`, `Pattern ${v.nth} is ${v.nth - 1} steps of ${d} after pattern 1.`)],
        [step('M1', `$${d}n$`, `The number of ${v.thing} goes up by ${d} each time.`), step('A1', `$${nthOf(d, c)}$`, `Check: pattern 1 gives ${d} ${c >= 0 ? '+' : MINUS} ${Math.abs(c)} = ${v.start}`)],
        [step('M1', `$${nthOf(d, c)} = ${N}$, so $${d}n = ${N - c}$`, 'Set the expression equal to the number of ' + v.thing + '.'), step('A1', `$n = ${N - c} ${DIV} ${d} = ${v.ask}$`, 'Check by working out that pattern.')],
      ];
    }
    const cb = v.b1! + v.d2!;
    const n = v.ask!;
    return [
      [
        step('P1', `Sequence A: $${nthOf(d, c)}$`, 'Goes up by the same amount each time.'),
        step('P1', `Sequence B: $${nthOf(-v.d2!, cb)}$`, `Goes down by ${v.d2} each time, so −${v.d2}n.`),
        step('P1', `$${nthOf(d, c)} = ${nthOf(-v.d2!, cb)}$, so $${d + v.d2!}n = ${cb - c}$`, 'Set the two expressions equal and collect the n terms.'),
        step('A1', `$n = ${n}$, term = ${int(term(v, n))}`, `Check in sequence B: ${cb} ${MINUS} ${v.d2} ${TIMES} ${n} = ${int(term(v, n))}`),
      ],
    ];
  }
  if (v.level === 'foundational') {
    const k = firstNeg(v);
    return [
      [step('M1', `$-${-d}n$`, `The terms go down by ${-d}, so the n term is −${-d}n.`), step('A1', `$${nthOf(d, c)}$`, `Check: when $n$ = 1, ${c} ${MINUS} ${-d} = ${v.start}`)],
      [step('M1', `$${nthOf(d, c)} < 0$, so $n > ${mixed(Q.of(c, -d))}$`, 'A negative term is less than 0: solve the inequality.'), step('A1', `$n = ${k}$: ${c} ${MINUS} ${-d} ${TIMES} ${k} = ${signed(term(v, k))}`, 'The first whole number above the bound, then put it into the expression.')],
    ];
  }
  if (v.level === 'core') {
    const [p1, p2] = v.pos!;
    const t1 = term(v, p1);
    const t2 = term(v, p2);
    const n = Q.of(v.notTerm - c, d);
    const neg = (x: number) => (x < 0 ? `(${x})` : `${x}`);
    return [
      [
        step('P1', `$(${t2} - ${neg(t1)}) \\div (${p2} - ${p1}) = ${d}$`, `From the ${ordinal(p1)} term to the ${ordinal(p2)} term is ${p2 - p1} steps of the common difference.`),
        step('P1', `$${t1} - ${p1} \\times ${neg(d)} = ${c}$`, `The number term is the “zero term”: take ${p1} differences away from the ${ordinal(p1)} term.`),
        step('A1', `$${nthOf(d, c)}$`, `Check with the ${ordinal(p2)} term: ${d} × ${p2} ${c >= 0 ? '+' : MINUS} ${Math.abs(c)} = ${t2}`.replace(/-/g, MINUS)),
      ],
      [
        step('M1', `$${nthOf(d, c)} = ${v.notTerm}$, so $n = ${mixed(n)}$`, 'Set the nth term equal to the number and solve.'),
        step('C1', n.isInt() ? `Yes, it is the ${ordinal(n.toInt())} term` : 'No, $n$ is not a whole number', 'Term numbers must be whole numbers.'),
      ],
    ];
  }
  const k = v.nth;
  return [
    [
      step('P1', `Pattern $n$ uses $${nthOf(d, c)}$`, `The patterns go up by ${d} each time.`),
      step('P1', `Pattern $k$: $${nthOf(d, c).replace('n', 'k')}$; pattern $2k$: $${nthOf(2 * d, c).replace('n', 'k')}$`, 'Replace n by k, and by 2k.'),
      step('P1', `$${nthOf(3 * d, 2 * c).replace('n', 'k')} = ${v.sticks}$`, `Together they use all ${v.sticks} ${v.thing}.`),
      step('A1', `$k = ${k}$`, `Check: ${int(term(v, k))} + ${int(term(v, 2 * k))} = ${int(v.sticks)}`),
    ],
  ];
}

function checkOther(v: V, answers: { text: string }[]): string[] {
  const p: string[] = [];
  const list = (a: number, d: number, n: number) => termsOf(a, d, n);
  if (v.tier === 'KS3') {
    if (v.level === 'foundational') {
      const ts = list(v.start, v.diff, 200);
      const neg = ts.find((t) => t < 0)!;
      if (answers[0].text !== `${signed(ts[5])}, ${signed(ts[6])}` || answers[1].text !== signed(neg)) p.push('terms');
    } else if (v.level === 'core') {
      const ts = list(v.start, v.diff, 100);
      const N = term(v, v.ask!);
      if (answers[0].text !== int(ts[v.nth - 1]) || answers[2].text !== `Pattern number ${ts.indexOf(N) + 1}`) p.push('pattern');
    } else {
      const A = list(v.start, v.diff, 100);
      const B = list(v.b1!, -v.d2!, 100);
      const i = A.findIndex((a, j) => a === B[j]);
      if (answers[0].text !== `$n = ${i + 1}$, and both terms are ${int(A[i])}`) p.push('meet');
    }
    return p;
  }
  if (v.level === 'foundational') {
    const ts = list(v.start, v.diff, 200);
    if (answers[1].text !== signed(ts.find((t) => t < 0)!)) p.push('first negative');
  } else if (v.level === 'core') {
    // Rebuild the sequence from the two given terms by stepping between them.
    const [p1, p2] = v.pos!;
    const d = (term(v, p2) - term(v, p1)) / (p2 - p1);
    const ts = list(term(v, p1) - (p1 - 1) * d, d, 200);
    const idx = ts.indexOf(v.notTerm);
    if (answers[1].text.startsWith('Yes') !== idx >= 0 || (idx >= 0 && !answers[1].text.includes(ordinal(idx + 1)))) p.push('is it a term');
  } else {
    let k = 0;
    for (let j = 1; j <= 60; j++) if (term(v, j) + term(v, 2 * j) === v.sticks) k = j;
    if (answers[0].text !== `$k = ${k}$`) p.push('k');
  }
  // The nth term shown must reproduce the first five terms.
  if (v.level !== 'stretch') {
    const m = /\$(-?\d+)n(?: ([+-]) (\d+))?\$|\$(\d+) - (\d+)n\$/.exec(answers[0].text);
    if (!m) return [...p, 'nth term format'];
    const f = m[1] ? (n: number) => Number(m[1]) * n + (m[2] ? (m[2] === '+' ? 1 : -1) * Number(m[3]) : 0) : (n: number) => Number(m[4]) - Number(m[5]) * n;
    if (![1, 2, 3, 4, 5].every((n) => f(n) === term(v, n))) p.push('nth term');
  }
  return p;
}
