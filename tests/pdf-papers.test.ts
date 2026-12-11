import { describe, expect, it } from 'vitest';
import { totalMarks } from '../src/engine/generate';
import { allPdfs, mockPdfs, pdfHref, topicPdfs, topicTarget } from '../src/engine/pdfPapers';
import { TEMPLATES } from '../src/engine/registry';
import { buildTopicPaper, minutesFor } from '../src/engine/topicPaper';
import { LEVELS } from '../src/engine/types';

describe('PDF papers', () => {
  it('have a file each, and a mark scheme beside it', () => {
    const all = allPdfs();
    expect(new Set(all.map((p) => p.slug)).size).toBe(all.length);
    expect(pdfHref(all[0], 'paper')).toMatch(/^pdf\/[a-z0-9/-]+\.pdf$/);
    expect(pdfHref(all[0], 'mark-scheme')).toBe(pdfHref(all[0], 'paper').replace(/\.pdf$/, '-mark-scheme.pdf'));
    expect(mockPdfs('H').map((p) => p.title)).toContain('GCSE Higher · Set A · Paper 1 (non-calculator)');
    expect(mockPdfs('Y13')).toHaveLength(6);
  });

  it('every topic paper reaches its marks, easiest questions first, and is the same each time', () => {
    for (const p of allPdfs().filter((x) => x.kind === 'topic')) {
      const qs = buildTopicPaper(TEMPLATES, p.tier, p.strand!, p.topic!, topicTarget(p.tier), 'pdf');
      const marks = totalMarks(qs);
      expect(marks, p.slug).toBeGreaterThanOrEqual(topicTarget(p.tier));
      expect(marks, p.slug).toBeLessThanOrEqual(topicTarget(p.tier) + 6);
      expect(new Set(qs.map((q) => q.key)).size, `${p.slug}: no repeated question`).toBe(qs.length);
      expect(qs.every((q) => q.template.subtopic === p.topic)).toBe(true);
      const rank = qs.map((q) => LEVELS.findIndex((l) => l.id === q.level));
      expect(rank, p.slug).toEqual([...rank].sort((a, b) => a - b));
    }
    const venn = topicPdfs('H').find((p) => p.topic === 'Venn diagrams')!;
    const once = buildTopicPaper(TEMPLATES, 'H', venn.strand!, venn.topic!, 30, 'pdf').map((q) => q.code);
    expect(buildTopicPaper(TEMPLATES, 'H', venn.strand!, venn.topic!, 30, 'pdf').map((q) => q.code)).toEqual(once);
  });

  it('times topic papers at the pace of the real exams', () => {
    expect(minutesFor(32, 'H')).toBe(35);
    expect(minutesFor(42, 'Y13')).toBe(50);
  });
});
