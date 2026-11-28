import { TIMES } from '../../engine/blocks';
import { ensure, frac } from '../../engine/format';
import { Q } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Probability from a bag of counters: P(A), P(not A), P(A or B) and expected frequency. */
interface S {
  counts: number[]; // red, blue, green
  draws: number;
}
interface D extends S {
  i: number;
}

const COLOURS = ['red', 'blue', 'green'];
const total = (s: S) => s.counts.reduce((a, b) => a + b, 0);

export default defineSkill<D, S>({
  id: 'skill-probability',
  title: 'Probability from a bag of counters',
  strand: 'Probability',
  subtopic: 'Basic probability',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  setup({ rng }) {
    const counts = [rng.int(2, 9), rng.int(2, 9), rng.int(2, 9)];
    const s = { counts, draws: rng.pick([40, 60, 80, 100, 120, 200]) };
    ensure(new Set(counts).size === 3, 'different numbers of each colour');
    ensure((s.draws * counts[2]) % total(s) === 0, 'a whole-number expected frequency');
    return s;
  },
  instruction: (_, s) => [`A bag contains ${s.counts[0]} red counters, ${s.counts[1]} blue counters and ${s.counts[2]} green counters.`, 'A counter is taken at random.'],

  item: (_, i, s) => ({ ...s, i }),
  prompt: (d) =>
    d.i === 0
      ? 'Write down the probability that the counter is red.'
      : d.i === 1
        ? 'Work out the probability that the counter is not blue.'
        : d.i === 2
          ? 'Work out the probability that the counter is red or blue.'
          : `A counter is taken at random and put back, ${d.draws} times. Work out an estimate for the number of times a green counter is taken.`,
  answer(d) {
    const n = total(d);
    if (d.i === 0) return frac(Q.of(d.counts[0], n));
    if (d.i === 1) return frac(Q.of(n - d.counts[1], n));
    if (d.i === 2) return frac(Q.of(d.counts[0] + d.counts[1], n));
    return `${(d.draws * d.counts[2]) / n}`;
  },
  steps(d) {
    const n = total(d);
    if (d.i === 0) return b1(frac(Q.of(d.counts[0], n)), `${d.counts[0]} red out of ${n} counters altogether.`);
    if (d.i === 1) return b1(frac(Q.of(n - d.counts[1], n)), `P(not blue) = 1 − P(blue), or count the counters that are not blue.`);
    if (d.i === 2) return b1(frac(Q.of(d.counts[0] + d.counts[1], n)), 'Red or blue: add the red and blue counters.');
    return m1a1(`${frac(Q.of(d.counts[2], n))} ${TIMES} ${d.draws}`, 'Expected number = probability × number of trials.', `${(d.draws * d.counts[2]) / n}`, 'An estimate, so it may not happen exactly.');
  },
  check(d, ans) {
    // List every counter and count.
    const bag = d.counts.flatMap((c, k) => Array(c).fill(COLOURS[k]));
    const read = (t: string) => {
      const m = t.match(/\\frac\{(\d+)\}\{(\d+)\}/);
      return m ? Number(m[1]) / Number(m[2]) : Number(t.replace(/\$/g, ''));
    };
    const share = (ok: (c: string) => boolean) => bag.filter(ok).length / bag.length;
    const want = d.i === 0 ? share((c) => c === 'red') : d.i === 1 ? share((c) => c !== 'blue') : d.i === 2 ? share((c) => c === 'red' || c === 'blue') : d.draws * share((c) => c === 'green');
    return Math.abs(read(ans) - want) < 1e-9 ? [] : [`${ans} vs ${want}`];
  },
  key: (d) => `${d.i}`,
});
