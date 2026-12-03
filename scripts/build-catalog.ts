// Write src/engine/catalog.json: what the home page and topic filters need to know
// about each template (topic, tiers, levels), without the generators themselves, so
// the first page load doesn't download every question type.
//   npx vite-node scripts/build-catalog.ts      (run by `npm run build`; tests/catalog.test.ts checks it)
import { writeFileSync } from 'node:fs';
import { catalogFrom } from '../src/engine/topics';
import { TEMPLATES } from '../src/engine/registry';

const path = new URL('../src/engine/catalog.json', import.meta.url);
writeFileSync(path, `[\n${catalogFrom(TEMPLATES).map((t) => JSON.stringify(t)).join(',\n')}\n]\n`);
console.log(`Wrote catalog of ${TEMPLATES.length} templates`);
