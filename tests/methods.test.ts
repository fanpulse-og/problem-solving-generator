import katex from 'katex';
import { describe, expect, it } from 'vitest';
import { METHODS } from '../src/content/methods';
import { TEMPLATES } from '../src/engine/registry';

const maths = (s: string) => [...s.matchAll(/\$([^$]+)\$/g)].map((m) => m[1]);

describe('method cards', () => {
  it.each(Object.entries(METHODS))('%s: a real question type, 3 to 6 short steps, maths that renders', (id, m) => {
    expect(TEMPLATES.some((t) => t.id === id), `no question type ${id}`).toBe(true);
    expect(m.steps.length).toBeGreaterThanOrEqual(3);
    expect(m.steps.length).toBeLessThanOrEqual(6);
    for (const s of [...m.steps, m.watch ?? '']) {
      expect((s.match(/\$/g)?.length ?? 0) % 2, `unbalanced $ in "${s}"`).toBe(0);
      expect(s.length, `too long: "${s}"`).toBeLessThan(260);
      expect(s, 'ends with a full stop').toMatch(s ? /[.?!]$/ : /^$/);
      for (const x of maths(s)) expect(() => katex.renderToString(x, { throwOnError: true }), x).not.toThrow();
    }
  });
});
