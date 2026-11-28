import { evaluate } from '../../engine/evaluate';
import { linTex } from '../../engine/format';
import { b1, defineSkill, m1a1 } from '../../engine/skill';

/** Changing the subject of a formula: one step, two steps, a fraction, a bracket. */
interface D {
  i: number;
  a: number;
  b: number;
}

const formula = (d: D) => (d.i === 0 ? `y = ${linTex(1, d.b)}` : d.i === 1 ? `y = ${linTex(d.a, -d.b)}` : d.i === 2 ? `y = \\frac{${linTex(1, d.b)}}{${d.a}}` : `y = ${d.a}(${linTex(1, -d.b)})`);
const answer = (d: D) =>
  d.i === 0 ? `x = ${linTex(1, -d.b).replace(/x/, 'y')}` : d.i === 1 ? `x = \\frac{${linTex(1, d.b).replace(/x/, 'y')}}{${d.a}}` : d.i === 2 ? `x = ${linTex(d.a, -d.b).replace(/x/, 'y')}` : `x = \\frac{y}{${d.a}} + ${d.b}`;

export default defineSkill<D>({
  id: 'skill-rearrange',
  title: 'Changing the subject of a formula',
  strand: 'Algebra',
  subtopic: 'Forming & using formulae',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Make $x$ the subject of each formula.',

  item({ rng }, i) {
    return { i, a: rng.int(2, 9), b: rng.int(2, 12) };
  },
  prompt: (d) => `$${formula(d)}$`,
  answer: (d) => `$${answer(d)}$`,
  steps: (d) =>
    d.i === 0
      ? b1(`$${answer(d)}$`, `Do the opposite: subtract ${d.b} from both sides.`)
      : m1a1(
          d.i === 1 ? `$y + ${d.b} = ${d.a}x$` : d.i === 2 ? `$${d.a}y = ${linTex(1, d.b)}$` : `$\\frac{y}{${d.a}} = ${linTex(1, -d.b)}$`,
          d.i === 1 ? `Add ${d.b} to both sides first.` : d.i === 2 ? `Multiply both sides by ${d.a}.` : `Divide both sides by ${d.a} (or expand the bracket first).`,
          `$${answer(d)}$`,
          'Finish by undoing the last operation on x.',
        ),
  check(d, ans) {
    // Pick an x, work out y from the formula, then put that y into the answer.
    const x = 3.7;
    const y = evaluate(formula(d).replace('y =', ''), { x });
    const back = evaluate(ans.replace(/\$/g, '').replace(/^x\s*=/, ''), { y });
    return Math.abs(back - x) < 1e-9 ? [] : ['does not undo the formula'];
  },
  key: (d) => `${d.i}|${d.a}|${d.b}`,
});
