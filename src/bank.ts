// Everything that builds questions. App.tsx loads this module on demand, so the home
// page can show without downloading every question type first.
import { buildQuestion, parseCode } from './engine/generate';
import { templateById } from './engine/registry';
import type { Question } from './engine/types';

export { TEMPLATES, templateById } from './engine/registry';
export { addOne, buildSet, regenerate } from './engine/generate';
export { buildMock } from './engine/mock';
export { defaultExample, exampleFor } from './engine/example';

export function questionFromCode(code: string): Question | null {
  const c = parseCode(code);
  if (!c) return null;
  const t = templateById(c.templateId);
  if (!t) return null;
  try {
    return buildQuestion(t, c.level, c.tier, c.calc, c.seed);
  } catch {
    return null;
  }
}
