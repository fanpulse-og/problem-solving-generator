import { evaluate } from '../../engine/evaluate';
import { ensure } from '../../engine/format';
import { b1, br, defineSkill, signed } from '../../engine/skill';

/** Substituting positive and negative numbers into expressions. */
interface S {
  a: number;
  b: number;
}
interface D extends S {
  i: number;
  tex: string; // expression in a and b
  sub: string; // with the numbers put in
}

const FORMS: ((p: number, q: number) => [string, (a: string, b: string) => string])[] = [
  (p, q) => [`${p}a + ${q}b`, (a, b) => `${p} \\times ${a} + ${q} \\times ${b}`],
  (p) => [`a^2 - ${p}b`, (a, b) => `${a}^2 - ${p} \\times ${b}`],
  (p) => [`${p}(a - b)`, (a, b) => `${p}(${a} - ${b})`],
  (p, q) => [`\\frac{a^2 + ${q}b}{${p}}`, (a, b) => `\\frac{${a}^2 + ${q} \\times ${b}}{${p}}`],
];

export default defineSkill<D, S>({
  id: 'skill-substitution',
  title: 'Substituting into expressions',
  strand: 'Algebra',
  subtopic: 'Algebraic notation',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  setup: ({ rng }) => ({ a: rng.pick([2, 3, 4, 5, 6]), b: rng.pick([-5, -4, -3, -2, 2, 3, 7]) }),
  instruction: (_, s) => [`$a = ${s.a}$ and $b = ${s.b}$`, 'Work out the value of each expression.'],

  item({ rng }, i, s) {
    const [tex, sub] = FORMS[i](rng.int(2, 6), rng.int(2, 6));
    const d: D = { ...s, i, tex, sub: sub(br(s.a), br(s.b)) };
    const v = evaluate(tex, { a: s.a, b: s.b });
    ensure(Number.isInteger(v), 'a whole-number value');
    return d;
  },
  prompt: (d) => `$${d.tex}$`,
  answer: (d) => signed(evaluate(d.tex, { a: d.a, b: d.b })),
  steps: (d) => b1(`$${d.sub}$ = ${signed(evaluate(d.tex, { a: d.a, b: d.b }))}`, d.b < 0 ? 'Put negative numbers in brackets, then follow the order of operations.' : 'Replace each letter with its number, then follow the order of operations.'),
  check(d, ans) {
    // Work the value out from the written-out substitution, not the letters.
    return Number(ans.replace('−', '-')) === evaluate(d.sub) ? [] : ['wrong value'];
  },
  key: (d) => d.tex,
});
