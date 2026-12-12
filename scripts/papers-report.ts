// How full and how varied each numbered practice paper is:
//   npx vite-node scripts/papers-report.ts
import { TEMPLATES } from '../src/bank';
import { ALL_PAPER_SETS, buildMock, PAPER_LEVELS, paperSeed } from '../src/engine/mock';
import { totalMarks } from '../src/engine/generate';

for (const level of PAPER_LEVELS)
  for (const spec of level.papers) {
    const rows: string[] = [];
    for (const set of ALL_PAPER_SETS) {
      const t0 = performance.now();
      const qs = buildMock(TEMPLATES, spec, paperSeed(set));
      const types = new Set(qs.map((q) => q.template.id)).size;
      rows.push(`${totalMarks(qs)}m/${qs.length}q/${types}t ${Math.round(performance.now() - t0)}ms`);
    }
    console.log(`${spec.id.padEnd(7)} ${spec.marks} marks: ${rows.join(' | ')}`);
  }
