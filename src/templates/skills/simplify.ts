import { sameExpression } from '../../engine/evaluate';
import { ensure } from '../../engine/format';
import { b1, defineSkill } from '../../engine/skill';

/** Collecting like terms and simplifying products. */
interface D {
  i: number;
  terms: [number, string][]; // coefficient and letter part, e.g. [3, 'x'], [-2, 'y'], [5, 'x^2']
  prod: [number, string, number, string]; // item 2: (a·u) × (b·w)
}

const term = (c: number, v: string, first: boolean) => {
  const mag = Math.abs(c) === 1 && v ? '' : `${Math.abs(c)}`;
  return first ? `${c < 0 ? '-' : ''}${mag}${v}` : ` ${c < 0 ? '-' : '+'} ${mag}${v}`;
};
const sum = (ts: [number, string][]) => ts.map(([c, v], k) => term(c, v, k === 0)).join('') || '0';

function collected(ts: [number, string][]): [number, string][] {
  const order: string[] = [];
  const total = new Map<string, number>();
  for (const [c, v] of ts) {
    if (!total.has(v)) order.push(v);
    total.set(v, (total.get(v) ?? 0) + c);
  }
  // Usual order in an answer: x², then x, then y, then the number.
  const rank = (v: string) => ['x^2', 'x', 'y', ''].indexOf(v);
  return order
    .sort((u, w) => rank(u) - rank(w))
    .map((v) => [total.get(v)!, v] as [number, string])
    .filter(([c]) => c !== 0);
}
const prompt = (d: D) => (d.i === 2 ? `${d.prod[0]}${d.prod[1]} \\times ${d.prod[2]}${d.prod[3]}` : sum(d.terms));
const answer = (d: D) => (d.i === 2 ? `${d.prod[0] * d.prod[2]}${d.prod[1] === d.prod[3] ? `${d.prod[1]}^2` : [d.prod[1], d.prod[3]].sort().join('')}` : sum(collected(d.terms)));

export default defineSkill<D>({
  id: 'skill-simplify',
  title: 'Simplifying expressions',
  strand: 'Algebra',
  subtopic: 'Algebraic notation',
  tiers: ['KS3', 'F', 'H'],
  calculator: 'non-calc',
  instruction: 'Simplify',

  item({ rng }, i) {
    const c = () => rng.pick([-7, -5, -4, -3, -2, 2, 3, 4, 5, 6, 7, 8, 9]);
    const d: D = { i, terms: [], prod: [0, '', 0, ''] };
    if (i === 0) d.terms = [[Math.abs(c()), 'x'], [c(), 'x'], [c(), 'x']];
    else if (i === 1) d.terms = rng.shuffle([[Math.abs(c()), 'x'], [c(), 'y'], [c(), 'x'], [c(), 'y']] as [number, string][]);
    else if (i === 2) d.prod = [rng.int(2, 9), rng.pick(['x', 'y']), rng.int(2, 9), rng.pick(['x', 'y'])];
    else d.terms = rng.shuffle([[Math.abs(c()), 'x^2'], [c(), 'x'], [c(), 'x^2'], [c(), 'x'], [c(), '']] as [number, string][]);
    if (i !== 2) {
      ensure(d.terms[0][0] > 0, 'starts with a positive term');
      const r = collected(d.terms);
      ensure(r.length === new Set(d.terms.map((t) => t[1])).size && r[0]?.[0] > 0, 'nothing cancels to zero; positive first term');
    }
    return d;
  },
  prompt: (d) => `$${prompt(d)}$`,
  answer: (d) => `$${answer(d)}$`,
  steps: (d) => b1(`$${answer(d)}$`, d.i === 2 ? 'Multiply the numbers, then write the letters next to each other.' : 'Collect like terms: the sign in front belongs to the term after it.'),
  check: (d, ans) => (sameExpression(prompt(d), ans) ? [] : ['not equal']),
  key: (d) => `${d.i}|${d.terms}|${d.prod}`,
});
