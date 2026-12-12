import { describe, expect, it } from 'vitest';
import { addOne, buildSet, totalMarks } from '../src/engine/generate';
import { TEMPLATES } from '../src/engine/registry';
import { DEFAULT_OPTIONS } from '../src/state';
import { STRANDS, TIERS, type Question, type Tier } from '../src/engine/types';
import { difficulty } from '../src/engine/difficulty';

/** Easy to hard by each question's usual grade, as in a paper. */
const inLevelOrder = (qs: Question[]) => qs.every((q, i) => i === 0 || difficulty(qs[i - 1]) <= difficulty(q));

describe('every kind of set runs easy to hard', () => {
  it.each(TIERS.map((t) => t.id))('%s: quick sets, topic sets and sets built to a mark total', (tier) => {
    const tries = [
      { ...DEFAULT_OPTIONS, tier, count: 12 },
      { ...DEFAULT_OPTIONS, tier, target: 'marks' as const, marks: 40 },
      ...STRANDS.map((strand) => ({ ...DEFAULT_OPTIONS, tier, strands: [strand], count: 8 })),
    ];
    tries.forEach((o, k) => {
      for (let i = 0; i < 5; i++) {
        const set = buildSet(TEMPLATES, o, `order${k}.${i}`);
        expect(inLevelOrder(set), `${tier} set ${k}: ${set.map((q) => `${q.template.id}.${q.level} ${difficulty(q)}`).join(', ')}`).toBe(true);
      }
    });
  });
});

describe('editing a set', () => {
  it('locked questions are kept, in the set and not repeated, when the set is generated again', () => {
    for (let i = 0; i < 30; i++) {
      const first = buildSet(TEMPLATES, DEFAULT_OPTIONS, `lock${i}`);
      const keep = [first[1], first[first.length - 1]];
      const again = buildSet(TEMPLATES, DEFAULT_OPTIONS, `again${i}`, keep);
      expect(again).toHaveLength(DEFAULT_OPTIONS.count);
      for (const k of keep) expect(again.map((q) => q.code)).toContain(k.code);
      expect(new Set(again.map((q) => q.key)).size).toBe(again.length);
      expect(inLevelOrder(again)).toBe(true);
    }
  });

  for (const tier of ['KS3', 'F', 'H', 'Y12', 'Y13'] as Tier[]) {
    it(`${tier}: "about N marks" lands within 2 marks of the target`, () => {
      for (const target of [12, 20, 30, 45, 60]) {
        for (let i = 0; i < 10; i++) {
          const set = buildSet(TEMPLATES, { ...DEFAULT_OPTIONS, tier, target: 'marks', marks: target }, `m${tier}${target}${i}`);
          expect(Math.abs(totalMarks(set) - target)).toBeLessThanOrEqual(2);
          expect(new Set(set.map((q) => q.key)).size).toBe(set.length);
          expect(inLevelOrder(set)).toBe(true);
        }
      }
    });
  }

  it('"about N marks" counts locked questions towards the total', () => {
    const first = buildSet(TEMPLATES, DEFAULT_OPTIONS, 'lockmarks');
    const keep = first.slice(0, 2);
    const set = buildSet(TEMPLATES, { ...DEFAULT_OPTIONS, target: 'marks', marks: 30 }, 'lm', keep);
    expect(Math.abs(totalMarks(set) - 30)).toBeLessThanOrEqual(2);
    for (const k of keep) expect(set.map((q) => q.code)).toContain(k.code);
  });

  it('"add one more" picks the least-used level and never repeats a question', () => {
    let set = buildSet(TEMPLATES, { ...DEFAULT_OPTIONS, count: 4 }, 'add');
    for (let i = 0; i < 15; i++) {
      const before = { f: set.filter((q) => q.level === 'foundational').length, c: set.filter((q) => q.level === 'core').length, s: set.filter((q) => q.level === 'stretch').length };
      const q = addOne(TEMPLATES, DEFAULT_OPTIONS, set, `add${i}`)!;
      expect(set.map((x) => x.key)).not.toContain(q.key);
      const counts = { skill: 0, foundational: before.f, core: before.c, stretch: before.s };
      expect(counts[q.level]).toBe(Math.min(before.f, before.c, before.s));
      set = [...set, q];
    }
  });
});

describe('rough grade on a paper', () => {
  it('rises with the score and stays within the tier', async () => {
    const { roughGrade } = await import('../src/engine/difficulty');
    expect(roughGrade('H', 90)).toBe(9);
    expect(roughGrade('H', 50)).toBe(6);
    expect(roughGrade('H', 5)).toBeNull();
    expect(roughGrade('F', 100)).toBe(5);
    expect(roughGrade('F', 40)).toBe(3);
    expect(roughGrade('Y12', 90)).toBeNull();
    for (const tier of ['F', 'H'] as const) for (let p = 1; p <= 100; p++) expect(roughGrade(tier, p) ?? 0).toBeGreaterThanOrEqual(roughGrade(tier, p - 1) ?? 0);
  });
});
