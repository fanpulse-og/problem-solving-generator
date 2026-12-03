import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/engine/registry';
import { CATALOG, catalogFrom } from '../src/engine/topics';

// The home page and topic filters read src/engine/catalog.json instead of loading every template.
describe('template catalog', () => {
  it('matches the templates (run `npm run catalog` after adding or changing one)', () => {
    expect(CATALOG).toEqual(catalogFrom(TEMPLATES));
  });
});
