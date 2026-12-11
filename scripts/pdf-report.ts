// Dev helper: marks, questions and question types in each topic PDF. Usage: vite-node scripts/pdf-report.ts
import { TEMPLATES } from '../src/engine/registry';
import { allPdfs, topicTarget } from '../src/engine/pdfPapers';
import { buildTopicPaper } from '../src/engine/topicPaper';
import { totalMarks } from '../src/engine/generate';
const rows: string[] = [];
const ps = allPdfs();
console.log(ps.length, 'papers;', ps.filter(p=>p.kind==='mock').length, 'mocks; slugs unique:', new Set(ps.map(p=>p.slug)).size === ps.length);
for (const p of ps.filter(p => p.kind === 'topic')) {
  const qs = buildTopicPaper(TEMPLATES, p.tier, p.strand!, p.topic!, topicTarget(p.tier), 'pdf');
  const types = new Set(qs.map(q => q.template.id)).size;
  rows.push(`${p.tier.padEnd(3)} ${String(totalMarks(qs)).padStart(3)}m ${String(qs.length).padStart(2)}q ${types}t  ${p.topic}  [${qs.map(q=>q.level[0]+q.marks).join(' ')}]`);
}
console.log(rows.filter(r => !/ 3[0-6]m | 4[0-6]m /.test(r)).join('\n') || 'all on target');
console.log(rows.join('\n'));
