import { DIV, TIMES } from '../../engine/blocks';
import { dec, ensure, money, ratio } from '../../engine/format';
import { Q, gcdInt } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Simplifying ratios, sharing in a ratio, the form 1 : n, and finding a missing part. */
interface D {
  i: number;
  r: number[]; // ratio (items 0, 2: as given; items 1, 3: simplest)
  k: number; // item 0: scale; item 1: total (pence); item 3: the known part
}

const g = (xs: number[]) => xs.reduce((a, b) => gcdInt(a, b));

export default defineSkill<D>({
  id: 'skill-ratio',
  title: 'Ratio: simplify, share and scale',
  strand: 'Ratio & Proportion',
  subtopic: 'Sharing in a ratio',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng }, i) {
    const part = () => rng.int(1, 9);
    const r = i === 1 && rng.chance(0.4) ? [part(), part(), part()] : [part(), part()];
    ensure(g(r) === 1 && new Set(r).size === r.length, 'a simplest-form ratio with different parts');
    if (i === 0) return { i, r, k: rng.int(2, 9) };
    if (i === 1) {
      const sum = r.reduce((s, x) => s + x, 0);
      return { i, r, k: sum * rng.int(2, 30) * 100 };
    }
    if (i === 2) {
      ensure(r[0] < r[1] && !Number.isInteger(r[1] / r[0]) && [2, 4, 5].includes(r[0]), 'n is a terminating decimal');
      return { i, r, k: 0 };
    }
    return { i, r, k: r[0] * rng.int(3, 12) };
  },
  prompt: (d) =>
    d.i === 0
      ? `Write ${ratio(...d.r.map((x) => x * d.k))} in its simplest form.`
      : d.i === 1
        ? `Share ${money(d.k)} in the ratio ${ratio(...d.r)}`
        : d.i === 2
          ? `Write ${ratio(...d.r)} in the form 1 : $n$`
          : `Ali and Ben share some sweets in the ratio ${ratio(...d.r)}. Ali gets ${d.k} sweets. How many sweets does Ben get?`,
  answer: (d) => {
    if (d.i === 0) return ratio(...d.r);
    if (d.i === 1) return d.r.map((x) => money((d.k / d.r.reduce((s, y) => s + y, 0)) * x)).join(', ');
    if (d.i === 2) return `1 : ${dec(Q.of(d.r[1], d.r[0]))}`;
    return `${(d.k / d.r[0]) * d.r[1]}`;
  },
  steps(d) {
    const sum = d.r.reduce((s, x) => s + x, 0);
    if (d.i === 0) return b1(ratio(...d.r), `Divide every part by the highest common factor, ${d.k}.`);
    if (d.i === 1) return m1a1(`${money(d.k)} ${DIV} ${sum} = ${money(d.k / sum)} per part`, `Add the parts (${sum}), then find one part.`, d.r.map((x) => money((d.k / sum) * x)).join(', '), 'Multiply one part by each number in the ratio. Check they add up to the total.');
    if (d.i === 2) return b1(`1 : ${dec(Q.of(d.r[1], d.r[0]))}`, `Divide both parts by ${d.r[0]}.`);
    return m1a1(`${d.k} ${DIV} ${d.r[0]} = ${d.k / d.r[0]} per part`, `Ali's ${d.r[0]} parts are ${d.k} sweets.`, `${d.k / d.r[0]} ${TIMES} ${d.r[1]} = ${(d.k / d.r[0]) * d.r[1]}`, 'Ben has ' + d.r[1] + ' parts.');
  },
  check(d, ans) {
    const nums = ans.replace(/[£ ]/g, '').split(/[,:]/).map((x) => Number(x.trim()));
    if (d.i === 0) return nums.length === d.r.length && g(nums) === 1 && nums.every((x, k) => x * d.k === d.r[k] * d.k) ? [] : ['not the simplest form'];
    if (d.i === 1) {
      // The shares add up to the total and are in the right proportion.
      const ok = Math.abs(nums.reduce((s, x) => s + x, 0) * 100 - d.k) < 1e-6 && nums.every((x, k) => Math.abs(x * d.r[0] - nums[0] * d.r[k]) < 1e-6);
      return ok ? [] : ['shares wrong'];
    }
    if (d.i === 2) return nums[0] === 1 && Math.abs(nums[1] * d.r[0] - d.r[1]) < 1e-9 ? [] : ['not 1 : n'];
    return nums[0] * d.r[0] === d.k * d.r[1] ? [] : ['wrong amount'];
  },
  key: (d) => `${d.i}|${d.r}|${d.k}`,
});
