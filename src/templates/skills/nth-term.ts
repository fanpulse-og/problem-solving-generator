import { evaluate } from '../../engine/evaluate';
import { ensure, linTex } from '../../engine/format';
import { b1, defineSkill, m1a1, signed } from '../../engine/skill';

/** Linear sequences: the nth term, a given term, and which term has a given value. */
interface D {
  i: number;
  d: number; // common difference
  c: number; // nth term dn + c
  n: number; // item 2: the term asked for; item 3: the term number with value N
}

/** 8n + 3; a decreasing sequence as 17 − 3n, the way it is usually written. */
const nth = (s: D) => (s.d < 0 && s.c > 0 ? `${s.c} - ${s.d === -1 ? '' : -s.d}n` : linTex(s.d, s.c).replace(/x/g, 'n'));
const term = (s: D, n: number) => s.d * n + s.c;
const first5 = (s: D) => [1, 2, 3, 4, 5].map((n) => signed(term(s, n))).join(', ');

export default defineSkill<D>({
  id: 'skill-nth-term',
  title: 'Linear sequences and the nth term',
  strand: 'Algebra',
  subtopic: 'Sequences & iteration',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng }, i) {
    const d = i === 1 ? -rng.int(2, 7) : rng.int(2, 9);
    const c = rng.int(i === 1 ? 10 : -8, i === 1 ? 40 : 12);
    const s: D = { i, d, c, n: i === 2 ? rng.pick([20, 25, 30, 50, 100]) : rng.int(8, 30) };
    ensure(c !== 0 && term(s, 1) !== 0, 'a constant term, and no zero start');
    return s;
  },
  prompt: (s) =>
    s.i < 2
      ? `Find an expression, in terms of $n$, for the $n$th term of: ${first5(s)}, …`
      : s.i === 2
        ? `The $n$th term of a sequence is $${nth(s)}$. Work out the ${s.n}th term.`
        : `The $n$th term of a sequence is $${nth(s)}$. Which term has the value ${term(s, s.n)}?`,
  answer: (s) => (s.i < 2 ? `$${nth(s)}$` : s.i === 2 ? signed(term(s, s.n)) : `the ${s.n}th term`),
  steps: (s) =>
    s.i < 2
      ? m1a1(`Difference ${signed(s.d)}, so $${s.d}n$`, 'The difference between terms is the number in front of n.', `$${nth(s)}$`, `Then adjust: when n = 1, $${s.d}n$ is ${signed(s.d)}, and the first term is ${signed(term(s, 1))}.`)
      : s.i === 2
        ? b1(`$${s.d} \\times ${s.n} ${s.c < 0 ? '-' : '+'} ${Math.abs(s.c)} = ${term(s, s.n)}$`, 'Substitute n into the nth term.')
        : m1a1(`$${nth(s)} = ${term(s, s.n)}$`, 'Set the nth term equal to the value and solve for n.', `n = ${s.n}`, 'n must be a whole number for it to be a term.'),
  check(s, ans) {
    // Rebuild the sequence from the printed terms (items 0–1) or count term by term.
    if (s.i < 2) return [1, 2, 3, 4, 5].every((n) => evaluate(ans.replace(/\$/g, ''), { n }) === term(s, 1) + (n - 1) * (term(s, 2) - term(s, 1))) ? [] : ['nth term does not give the sequence'];
    let t = term(s, 1);
    for (let n = 1; n < s.n; n++) t += s.d;
    if (s.i === 2) return Number(ans.replace('−', '-')) === t ? [] : ['wrong term'];
    return ans === `the ${s.n}th term` ? [] : ['wrong position'];
  },
  key: (s) => `${s.i}|${s.d}|${s.c}|${s.n}`,
});
