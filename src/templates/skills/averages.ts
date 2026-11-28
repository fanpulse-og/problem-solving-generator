import { table } from '../../engine/blocks';
import { dec, ensure } from '../../engine/format';
import { Q } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Mean, median, mode and range of one list of numbers. */
interface S {
  xs: number[];
}
interface D {
  i: number;
  xs: number[];
}

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
const mean = (xs: number[]) => Q.of(xs.reduce((s, x) => s + x, 0), xs.length);
const median = (xs: number[]) => {
  const s = sorted(xs);
  const m = s.length >> 1;
  return s.length % 2 ? Q.of(s[m]) : Q.of(s[m - 1] + s[m], 2);
};
function modes(xs: number[]): number[] {
  const f = new Map<number, number>();
  xs.forEach((x) => f.set(x, (f.get(x) ?? 0) + 1));
  const top = Math.max(...f.values());
  return [...f].filter(([, c]) => c === top).map(([x]) => x);
}
const value = (d: D) => (d.i === 0 ? mean(d.xs) : d.i === 1 ? median(d.xs) : d.i === 2 ? Q.of(modes(d.xs)[0]) : Q.of(Math.max(...d.xs) - Math.min(...d.xs)));
const NAMES = ['mean', 'median', 'mode', 'range'];

export default defineSkill<D, S>({
  id: 'skill-averages',
  title: 'Mean, median, mode and range',
  strand: 'Statistics',
  subtopic: 'Averages & range',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  setup({ rng, tier }) {
    const n = rng.pick(tier === 'KS3' ? [7, 8] : [8, 9, 10]);
    const xs = Array.from({ length: n - 1 }, () => rng.int(2, 20));
    xs.push(rng.pick(xs)); // a repeat, so there is a mode
    const shared = { xs: rng.shuffle(xs) };
    ensure(modes(xs).length === 1, 'one mode');
    ensure(mean(xs).terminatesWithin(1), 'a mean to at most 1 decimal place');
    return shared;
  },
  instruction: 'Here are some numbers.',
  stem: (s) => [table({ rows: [s.xs.map(String)] })],

  item: (_, i, s) => ({ i, xs: s.xs }),
  prompt: (d) => `Work out the ${NAMES[d.i]}.`,
  answer: (d) => dec(value(d)),
  steps: (d) =>
    d.i === 0
      ? m1a1(`${d.xs.reduce((s, x) => s + x, 0)} ÷ ${d.xs.length}`, 'Add them all up, then divide by how many there are.', dec(value(d)), 'The mean need not be one of the numbers.')
      : d.i === 1
        ? m1a1(sorted(d.xs).join(', '), 'Put them in order first.', dec(value(d)), d.xs.length % 2 ? 'The middle number.' : 'Two middle numbers: halfway between them.')
        : b1(dec(value(d)), d.i === 2 ? 'The number that appears most often.' : `Largest − smallest: ${Math.max(...d.xs)} − ${Math.min(...d.xs)}.`),
  check(d, ans) {
    // Counting methods, independent of the helpers above.
    const n = Number(ans);
    const s = sorted(d.xs);
    if (d.i === 0) return n * d.xs.length === d.xs.reduce((a, b) => a + b, 0) ? [] : ['mean'];
    if (d.i === 1) return d.xs.filter((x) => x < n).length <= d.xs.length / 2 && d.xs.filter((x) => x > n).length <= d.xs.length / 2 ? [] : ['median'];
    if (d.i === 2) return d.xs.every((x) => d.xs.filter((y) => y === x).length <= d.xs.filter((y) => y === n).length) ? [] : ['mode'];
    return n === s[s.length - 1] - s[0] ? [] : ['range'];
  },
  key: (d) => `${d.i}`,
});
