import { evaluate } from '../../engine/evaluate';
import { dec, ensure, stdFormTex } from '../../engine/format';
import { Q } from '../../engine/rational';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Into and out of standard form, then multiplying and dividing in standard form. */
interface D {
  i: number;
  x: Q; // items 0–1: the number
  a: number; // items 2–3: a × 10^ea and b × 10^eb, with whole-number a and b
  ea: number;
  b: number;
  eb: number;
}

const ten = (e: number) => Q.of(10).pow(e);
const value = (d: D) => (d.i < 2 ? d.x : d.i === 2 ? Q.of(d.a * d.b).mul(ten(d.ea + d.eb)) : Q.of(d.a, d.b).mul(ten(d.ea - d.eb)));
const sf = (q: Q) => `$${stdFormTex(q)}$`;
const given = (k: number, e: number) => `${k} \\times 10^{${e}}`;

export default defineSkill<D>({
  id: 'skill-standard-form',
  title: 'Standard form',
  strand: 'Number',
  subtopic: 'Standard form',
  tiers: ['F', 'H'],
  calculator: 'non-calc',
  instruction: '',

  item({ rng }, i) {
    const d: D = { i, x: Q.of(0), a: 0, ea: 0, b: 0, eb: 0 };
    if (i < 2) {
      // Small ordinary numbers stay within 4 decimal places (0.0068, not 0.000068).
      const e = rng.chance(0.5) ? rng.int(3, 7) : -rng.int(2, i === 1 ? 3 : 5);
      return { ...d, x: Q.of(rng.int(11, 99), 10).mul(ten(e)) };
    }
    const b = rng.int(2, 5);
    const a = i === 2 ? rng.int(2, 9) : b * rng.int(2, 4);
    if (i === 3) ensure(a <= 20, 'a small whole-number quotient');
    const eb = rng.int(-4, 5);
    ensure(eb !== 0, 'no "× 10⁰"');
    return { ...d, a, ea: rng.int(2, 8), b, eb };
  },
  prompt: (d) =>
    d.i === 0
      ? `Write ${dec(d.x)} in standard form.`
      : d.i === 1
        ? `Write ${sf(d.x)} as an ordinary number.`
        : [`Work out $(${given(d.a, d.ea)}) ${d.i === 2 ? '\\times' : '\\div'} (${given(d.b, d.eb)})$`, 'Give your answer in standard form.'],
  answer: (d) => (d.i === 1 ? dec(d.x) : sf(value(d))),
  steps: (d) =>
    d.i === 0
      ? b1(sf(d.x), 'A number from 1 up to (not including) 10, times a power of 10.')
      : d.i === 1
        ? b1(dec(d.x), 'The power tells you how many places to move the digits.')
        : m1a1(
            d.i === 2 ? `$(${d.a} \\times ${d.b}) \\times 10^{${d.ea} + ${d.eb < 0 ? `(${d.eb})` : d.eb}} = ${d.a * d.b} \\times 10^{${d.ea + d.eb}}$` : `$(${d.a} \\div ${d.b}) \\times 10^{${d.ea} - ${d.eb < 0 ? `(${d.eb})` : d.eb}} = ${d.a / d.b} \\times 10^{${d.ea - d.eb}}$`,
            d.i === 2 ? 'Multiply the numbers; add the powers of 10.' : 'Divide the numbers; subtract the powers of 10.',
            sf(value(d)),
            'The number part must be at least 1 and less than 10: adjust it and the power if not.',
          ),
  check(d, ans) {
    // Rebuild the value from the question's own numbers, as decimals.
    const want = d.i < 2 ? d.x.toNumber() : d.i === 2 ? d.a * d.b * 10 ** (d.ea + d.eb) : (d.a / d.b) * 10 ** (d.ea - d.eb);
    const got = evaluate(ans.replace(/ /g, ''));
    const p = Math.abs(got - want) <= 1e-9 * Math.abs(want) ? [] : [`${got} ≠ ${want}`];
    if (d.i !== 1) {
      const m = Number(ans.match(/\$([\d.]+)/)?.[1]);
      if (!(m >= 1 && m < 10)) p.push('not standard form');
    }
    return p;
  },
  key: (d) => `${d.i}|${d.x}|${d.a}|${d.ea}|${d.b}|${d.eb}`,
});
