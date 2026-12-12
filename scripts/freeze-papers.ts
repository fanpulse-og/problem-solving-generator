/**
 * Freezes the numbered practice papers and every released monthly mock: their
 * question codes are written to src/content/frozen-papers.json, and the site
 * opens those exact questions from then on. Without this, adding a new
 * question type would change a paper a teacher has already set.
 *
 * Once released, a paper is never changed. Mocks still to come are written
 * too, and rewritten on every run so they pick up the newest question types
 * until their release date. Runs with `npm run catalog`.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TEMPLATES } from '../src/engine/registry';
import { MOCK_RELEASES, PAPER_LEVELS, PAPER_SETS, buildMock, paperSeed } from '../src/engine/mock';

const FILE = join(import.meta.dirname ?? __dirname, '../src/content/frozen-papers.json');
const frozen: Record<string, string[]> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

const now = new Date();
const released = (set: number) => {
  const mock = MOCK_RELEASES.find((r) => r.set === set);
  return !mock || new Date(`${mock.date}T00:00:00`) <= now;
};
const sets = [...Array.from({ length: PAPER_SETS }, (_, i) => i + 1), ...MOCK_RELEASES.map((r) => r.set)];
let added = 0;
for (const level of PAPER_LEVELS)
  for (const spec of level.papers)
    for (const set of sets) {
      const key = `${spec.id}:${set}`;
      if (frozen[key] && released(set)) continue;
      const codes = buildMock(TEMPLATES, spec, paperSeed(set)).map((q) => q.code);
      if (frozen[key]?.join() !== codes.join()) added++;
      frozen[key] = codes;
    }

const sorted = Object.fromEntries(Object.entries(frozen).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })));
writeFileSync(FILE, `${JSON.stringify(sorted, null, 1)}\n`);
console.log(`Papers: ${added} written or refreshed; ${Object.keys(sorted).length} in all.`);
