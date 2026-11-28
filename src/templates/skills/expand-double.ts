import { sameExpression } from '../../engine/evaluate';
import { ensure, linTex, polyTex } from '../../engine/format';
import { gcdInt } from '../../engine/rational';
import { defineSkill, m1a1 } from '../../engine/skill';

/** Expanding double brackets: (px + a)(qx + b), including squares. */
interface D {
  i: number;
  p: number;
  a: number;
  q: number;
  b: number;
}

const prompt = (d: D) => (d.i === 2 ? `(${linTex(d.p, d.a)})^2` : `(${linTex(d.p, d.a)})(${linTex(d.q, d.b)})`);
const coeffs = (d: D) => [d.p * d.q, d.p * d.b + d.a * d.q, d.a * d.b];
/** The four-term working before collecting: px·qx + px·b + a·qx + a·b. */
const grid = (d: D) => `${polyTex([d.p * d.q, 0, 0])} ${d.p * d.b < 0 ? '-' : '+'} ${Math.abs(d.p * d.b)}x ${d.a * d.q < 0 ? '-' : '+'} ${Math.abs(d.a * d.q)}x ${d.a * d.b < 0 ? '-' : '+'} ${Math.abs(d.a * d.b)}`;

export default defineSkill<D>({
  id: 'skill-expand-double',
  title: 'Expanding double brackets',
  strand: 'Algebra',
  subtopic: 'Expanding & factorising',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Expand and simplify',

  item({ rng, tier }, i) {
    const k = () => rng.int(1, 9);
    const d: D = { i, p: 1, a: k(), q: 1, b: k() };
    if (i === 1) d.a = -d.a;
    if (i === 2) [d.q, d.b] = [d.p, d.a = rng.pick([-1, 1]) * k()];
    if (i === 3) {
      d.p = rng.int(2, tier === 'H' ? 5 : 3);
      d.b = -d.b;
      if (tier === 'H') d.q = rng.int(2, 4);
    }
    ensure(coeffs(d)[1] !== 0, 'an x term in the answer');
    ensure(gcdInt(d.p, Math.abs(d.a)) === 1 && gcdInt(d.q, Math.abs(d.b)) === 1, 'no common factor inside a bracket');
    if (i === 2) ensure(d.a !== 0, 'a squared bracket');
    return d;
  },
  prompt: (d) => `$${prompt(d)}$`,
  answer: (d) => `$${polyTex(coeffs(d))}$`,
  steps: (d) =>
    m1a1(
      `$${grid(d)}$`,
      d.i === 2 ? `Write it as two brackets: $(${linTex(d.p, d.a)})(${linTex(d.p, d.a)})$. Multiply every term by every term.` :'Multiply every term in the first bracket by every term in the second (a grid helps).',
      `$${polyTex(coeffs(d))}$`,
      'Collect the two x terms.',
    ),
  check: (d, ans) => (sameExpression(prompt(d), ans) && !/\(/.test(ans) ? [] : ['not the expanded form']),
  key: (d) => `${d.i}|${d.p}|${d.a}|${d.q}|${d.b}`,
});
