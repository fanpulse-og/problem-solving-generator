import { describe, expect, it } from 'vitest';
import frozen from '../src/content/frozen-papers.json';
import { questionFromCode } from '../src/bank';
import { totalMarks } from '../src/engine/generate';
import { ALL_PAPER_SETS, PAPER_LEVELS } from '../src/engine/mock';

const papers = PAPER_LEVELS.flatMap((l) => l.papers);
const table = frozen as Record<string, string[]>;

describe('frozen papers', () => {
  it('cover every numbered set and every monthly mock (run `npm run catalog` if not)', () => {
    const want = papers.flatMap((spec) => ALL_PAPER_SETS.map((set) => `${spec.id}:${set}`));
    expect(want.filter((k) => !table[k])).toEqual([]);
  });

  it.each(papers.map((spec) => [spec.id, spec] as const))('%s: every frozen question still builds, worth the right marks', (_, spec) => {
    for (const set of ALL_PAPER_SETS) {
      const codes = table[`${spec.id}:${set}`];
      const qs = codes.map((c) => questionFromCode(c));
      expect(qs.filter((q) => !q).length, `${spec.id} set ${set}`).toBe(0);
      expect(totalMarks(qs as NonNullable<(typeof qs)[number]>[]), `${spec.id} set ${set}`).toBeLessThanOrEqual(spec.marks);
    }
  });
});
