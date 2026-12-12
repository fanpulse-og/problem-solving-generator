import { describe, expect, it } from 'vitest';
import { buildSet } from '../src/engine/generate';
import { TEMPLATES } from '../src/engine/registry';
import { STARTER_COUNT, starterOptions, starterSeed } from '../src/engine/today';
import { TIERS, type Tier } from '../src/engine/types';

const codes = (tier: Tier, d: Date) => buildSet(TEMPLATES, starterOptions(tier), starterSeed(tier, d)).map((q) => q.code);

describe('starter of the day', () => {
  it.each(TIERS.map((t) => t.id))('%s: five questions, the same all day, different the next day', (tier) => {
    const morning = codes(tier, new Date(2027, 2, 1, 8));
    expect(morning).toHaveLength(STARTER_COUNT);
    expect(new Set(morning.map((c) => c.split('.')[0])).size).toBe(STARTER_COUNT);
    expect(codes(tier, new Date(2027, 2, 1, 20))).toEqual(morning);
    expect(codes(tier, new Date(2027, 2, 2, 8))).not.toEqual(morning);
  });
});
