// Which question types read alike at the same tier? Compares the wording (numbers blanked)
// of sample questions from every pair of templates, by shared word 3-grams.
//   npx vite-node scripts/topic-overlap.ts [tier] [top]
import { TEMPLATES } from '../src/engine/registry';
import { buildQuestion, supportsCalc } from '../src/engine/generate';
import { isSkill, levelsFor, type Block, type Calc, type Tier } from '../src/engine/types';

const tier = (process.argv[2] ?? 'F') as Tier;
const top = Number(process.argv[3] ?? 25);
const text = (x: Block): string => (x.kind === 'text' ? x.text : x.kind === 'table' ? [x.table.header, ...x.table.rows].flat().join(' ') : '');
const grams = (s: string) => {
  const w = s.toLowerCase().replace(/\$[^$]*\$/g, ' m ').replace(/\d+(\.\d+)?/g, '#').match(/[a-z#]+/g) ?? [];
  const g = new Set<string>();
  for (let i = 0; i + 2 < w.length; i++) g.add(w.slice(i, i + 3).join(' '));
  return g;
};

const prints = new Map<string, Set<string>>();
for (const t of TEMPLATES) {
  if (isSkill(t) || !t.tiers.includes(tier)) continue;
  const calc: Calc = supportsCalc(t, 'non-calc') ? 'non-calc' : 'calc';
  const all = new Set<string>();
  for (const level of levelsFor(t, tier))
    for (let i = 0; i < 6; i++) {
      const q = buildQuestion(t, level, tier, calc, `ov${i}`);
      grams([...q.content.stem.map(text), ...q.content.parts.flatMap((p) => p.blocks.map(text))].join(' ')).forEach((g) => all.add(g));
    }
  prints.set(t.id, all);
}
// Ignore house phrases ("give your answer correct to", "you must show") used by many types.
const df = new Map<string, number>();
prints.forEach((s) => s.forEach((g) => df.set(g, (df.get(g) ?? 0) + 1)));
prints.forEach((s) => s.forEach((g) => df.get(g)! > Math.max(3, prints.size * 0.05) && s.delete(g)));
for (const [id, s] of prints) if (s.size < 15) prints.delete(id); // too little wording to compare
const ids = [...prints.keys()];
const pairs: [number, string, string][] = [];
for (let i = 0; i < ids.length; i++)
  for (let j = i + 1; j < ids.length; j++) {
    const a = prints.get(ids[i])!, b = prints.get(ids[j])!;
    let shared = 0;
    a.forEach((g) => b.has(g) && shared++);
    pairs.push([shared / Math.min(a.size, b.size), ids[i], ids[j]]);
  }
pairs.sort((x, y) => y[0] - x[0]);
console.log(`${tier}: ${ids.length} question types. Most similar pairs (share of the smaller one's 3-word phrases):`);
for (const [s, a, b] of pairs.slice(0, top)) console.log(`${(s * 100).toFixed(0).padStart(4)}%  ${a}  ~  ${b}`);
