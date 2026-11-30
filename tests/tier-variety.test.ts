import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/engine/registry';
import { MAX_SAME, comparePair, tierPairs } from '../src/engine/variety';

// A question type offered at Foundation and Higher must ask something different at each,
// not the same question with other numbers (see src/engine/variety.ts). KS3 may stay
// close to Foundation.
describe('questions differ between tiers', () => {
  for (const t of TEMPLATES)
    for (const [a, b, level] of tierPairs(t))
      it(`${t.id} ${level} ${a}/${b}`, () => {
        const r = comparePair(t, a, b, level);
        expect(r.compared, 'no questions to compare').toBeGreaterThan(10);
        expect(r.same / r.compared, `${r.same}/${r.compared} read the same apart from the numbers`).toBeLessThanOrEqual(MAX_SAME);
      });
});
