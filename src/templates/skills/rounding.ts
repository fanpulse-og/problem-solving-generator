import { dec, ensure, int, roundDp } from '../../engine/format';
import { Q } from '../../engine/rational';
import { b1, defineSkill } from '../../engine/skill';

/** Round to decimal places and to significant figures. */
interface D {
  i: number;
  x: Q;
  n: number; // places or figures
}

const ACCURACY = ['decimal place', 'decimal places', 'significant figure', 'significant figures'];
const isDp = (d: D) => d.i < 2;

/** Exact rounding to n significant figures (halves round up). */
function roundSf(x: Q, n: number): string {
  let p = 0; // 10^p ≤ x < 10^(p+1)
  while (x.lt(Q.of(10).pow(p))) p--;
  while (!x.lt(Q.of(10).pow(p + 1))) p++;
  const dp = n - 1 - p;
  if (dp >= 0) return roundDp(x, dp);
  const unit = Q.of(10).pow(-dp);
  return int(x.div(unit).add(Q.of(1, 2)).floor() * BigInt(unit.toNumber()));
}
const rounded = (d: D) => (isDp(d) ? roundDp(d.x, d.n) : roundSf(d.x, d.n));

/** Digit-by-digit rounding of a decimal string, for the independent check. */
function roundString(s: string, keep: number): number {
  // keep = number of digits after the point to keep (negative: round to tens, hundreds…)
  const [ip, fp = ''] = s.replace(/ /g, '').split('.');
  const digits = (ip + fp.padEnd(Math.max(keep, 0) + 1, '0')).split('').map(Number);
  const cut = ip.length + keep; // index of the first dropped digit
  const kept = digits.slice(0, cut);
  let carry = digits[cut] >= 5 ? 1 : 0;
  for (let k = kept.length - 1; k >= 0 && carry; k--) {
    kept[k] += 1;
    carry = kept[k] === 10 ? 1 : 0;
    if (carry) kept[k] = 0;
  }
  const n = Number((carry ? '1' : '') + kept.join('') || '0');
  return n / 10 ** keep;
}

export default defineSkill<D>({
  id: 'skill-rounding',
  title: 'Rounding to decimal places and significant figures',
  strand: 'Number',
  subtopic: 'Bounds & accuracy',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng }, i) {
    const n = i === 0 ? 1 : i === 1 ? 2 : i === 2 ? 1 : rng.pick([2, 3]);
    let x: Q;
    if (i < 2) x = Q.of(rng.int(10000, 99999), 10 ** rng.int(3, 4));
    else if (i === 2) x = rng.chance(0.5) ? Q.of(rng.int(1100, 9899) * rng.pick([1, 10])) : Q.of(rng.int(1100, 9899), 10 ** rng.int(5, 6));
    else x = rng.chance(0.5) ? Q.of(rng.int(11000, 98999)) : Q.of(rng.int(11000, 98999), 10 ** rng.int(6, 7));
    const d: D = { i, x, n };
    const r = rounded(d);
    // No answers like 4.0 or 0.30, and the rounding must actually change the number.
    ensure(!/\.\d*0$/.test(r) && r !== dec(x), 'a visible, non-trivial rounding');
    return d;
  },
  prompt: (d) => `Round ${dec(d.x)} to ${d.n} ${ACCURACY[d.i < 2 ? (d.n === 1 ? 0 : 1) : d.n === 1 ? 2 : 3]}.`,
  answer: (d) => rounded(d),
  steps: (d) =>
    b1(
      rounded(d),
      isDp(d) ? `Look at the digit in decimal place ${d.n + 1}: 5 or more rounds up.` : 'Count significant figures from the first non-zero digit. Keep zeros as place holders.',
    ),
  check(d, ans) {
    const s = dec(d.x);
    let keep = d.n;
    if (!isDp(d)) {
      // Position of the first significant digit decides how many places to keep.
      const p = Math.floor(Math.log10(d.x.toNumber()));
      keep = d.n - 1 - p;
    }
    const want = roundString(s, keep);
    const got = Number(ans.replace(/ /g, ''));
    return Math.abs(got - want) < 1e-12 * Math.max(1, want) ? [] : [`${got} ≠ ${want}`];
  },
  key: (d) => `${d.i}|${d.x}|${d.n}`,
});
