// Which question types read the same at two tiers (only the numbers change).
//   npx vite-node scripts/tier-overlap.ts [templateId ...]
import { TEMPLATES } from '../src/engine/registry';
import { comparePair, tierPairs, tooSimilar } from '../src/engine/variety';

const only = process.argv.slice(2);
let bad = 0;
let total = 0;
for (const t of TEMPLATES) {
  if (only.length && !only.includes(t.id)) continue;
  for (const [a, b, level] of tierPairs(t)) {
    const r = comparePair(t, a, b, level);
    total++;
    const flag = tooSimilar(r) ? 'SAME' : 'ok  ';
    if (tooSimilar(r)) bad++;
    if (only.length || tooSimilar(r)) console.log(`${flag} ${t.id.padEnd(32)} ${level.padEnd(12)} ${a}→${b}  ${r.same}/${r.compared} read the same`);
  }
}
console.log(`\n${bad} of ${total} tier pairs read the same (more than 20% of paired questions identical apart from numbers).`);
