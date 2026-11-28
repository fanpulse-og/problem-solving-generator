import { TIMES } from '../../engine/blocks';
import { evaluate } from '../../engine/evaluate';
import { ensure } from '../../engine/format';
import { gcdInt, lcmInt } from '../../engine/rational';
import { defineSkill, m1a1 } from '../../engine/skill';

/** Products of prime factors, then the HCF and LCM of two numbers. */
interface D {
  i: number;
  n: number; // items 0–1
  pair: [number, number]; // items 2–3
}

const PRIMES = [2, 3, 5, 7, 11];
function factors(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (const p of PRIMES) {
    let k = 0;
    while (n % p === 0) {
      n /= p;
      k++;
    }
    if (k) out.push([p, k]);
  }
  return out;
}
const indexForm = (n: number) => factors(n).map(([p, k]) => (k === 1 ? `${p}` : `${p}^{${k}}`)).join(' \\times ');
const listForm = (n: number) => factors(n).flatMap(([p, k]) => Array(k).fill(p)).join(` ${TIMES} `);
const smooth = (n: number) => factors(n).reduce((s, [p, k]) => s * p ** k, 1) === n;

export default defineSkill<D>({
  id: 'skill-prime-factors',
  title: 'Prime factors, HCF and LCM',
  strand: 'Number',
  subtopic: 'Factors, multiples & primes',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng, tier }, i) {
    const max = tier === 'KS3' ? 200 : 600;
    if (i < 2) {
      const n = rng.int(i === 0 ? 24 : 60, max);
      ensure(smooth(n) && factors(n).length >= 2 && factors(n).some(([, k]) => k >= 2), 'two primes or more, one repeated');
      return { i, n, pair: [0, 0] };
    }
    const g = rng.pick([2, 3, 4, 5, 6, 8, 9, 10, 12, 14, 15]);
    const [p, q] = [rng.int(2, 9), rng.int(2, 9)];
    ensure(p < q && gcdInt(p, q) === 1, 'HCF exactly g');
    return { i, n: 0, pair: [g * p, g * q] };
  },
  prompt: (d) =>
    d.i < 2
      ? [`Write ${d.n} as a product of its prime factors.`, 'Give your answer in index form.']
      : `Find the ${d.i === 2 ? 'highest common factor (HCF)' : 'lowest common multiple (LCM)'} of ${d.pair[0]} and ${d.pair[1]}`,
  answer: (d) => (d.i < 2 ? `$${indexForm(d.n)}$` : `${d.i === 2 ? gcdInt(...d.pair) : lcmInt(...d.pair)}`),
  steps: (d) =>
    d.i < 2
      ? m1a1(`${d.n} = ${listForm(d.n)}`, 'Use a factor tree: keep dividing by primes (2, 3, 5, 7 …).', `$${indexForm(d.n)}$`, 'Collect repeated primes as powers.')
      : m1a1(
          `${d.pair[0]} = $${indexForm(d.pair[0])}$, ${d.pair[1]} = $${indexForm(d.pair[1])}$`,
          'Write both numbers as products of primes (or list factors / multiples).',
          `${d.i === 2 ? gcdInt(...d.pair) : lcmInt(...d.pair)}`,
          d.i === 2 ? 'HCF: multiply the primes they share.' : 'LCM: multiply every prime, using the highest power of each.',
        ),
  check(d, ans) {
    if (d.i < 2) {
      const ok = evaluate(ans) === d.n && [...ans.matchAll(/(\d+)(?:\^\{\d+\})?/g)].every((m) => PRIMES.includes(Number(m[1])) || /\^\{/.test(m[0]));
      return ok ? [] : ['not the prime factorisation'];
    }
    // Search directly: the largest number dividing both, or the smallest both divide.
    const [a, b] = d.pair;
    let want = 0;
    if (d.i === 2) for (let k = 1; k <= a; k++) if (a % k === 0 && b % k === 0) want = k;
    if (d.i === 3) for (want = b; want % a || want % b; want++);
    return Number(ans) === want ? [] : [`${ans} ≠ ${want}`];
  },
  key: (d) => `${d.i}|${d.n}|${d.pair}`,
});
