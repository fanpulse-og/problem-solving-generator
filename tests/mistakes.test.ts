import { describe, expect, it } from 'vitest';
import { buildQuestion, supportsCalc } from '../src/engine/generate';
import { diagnose, isCorrect, marking, readNumbers } from '../src/engine/practice';
import { TEMPLATES } from '../src/engine/registry';
import { levelsFor, type Question, type Template } from '../src/engine/types';

const SEEDS = 120;
/** How a student would type a mistake's value. */
const typed = (value: number | number[] | string) => (typeof value === 'string' ? value.replace(/\$/g, '') : typeof value === 'number' ? String(value) : value.join(', '));
const numbersOf = (value: number | number[] | string) => (typeof value === 'number' ? [value] : typeof value === 'string' ? readNumbers(value, true) : value);

function questions(t: Template): Question[] {
  const out: Question[] = [];
  for (const tier of t.tiers)
    for (const level of levelsFor(t, tier))
      for (const calc of ['non-calc', 'calc'] as const) {
        if (!supportsCalc(t, calc)) continue;
        for (let i = 0; i < SEEDS; i++) out.push(buildQuestion(t, level, tier, calc, `m${i}`));
      }
  return out;
}

describe('feedback on common mistakes', () => {
  it('reads the slips any answer can have', () => {
    const t = TEMPLATES.find((x) => x.id === 'num-lcm-problems')!;
    const q = { ...buildQuestion(t, 'foundational', 'F', 'non-calc', 'm1'), template: { ...t, mistakes: undefined } } as Question;
    const one = (answer: string, typedText: string) => diagnose({ ...q, answers: [{ text: answer }] }, 0, typedText);
    expect(one('$(3, -4)$', '-4, 3')).toMatch(/wrong order/);
    expect(one('24', '-24')).toMatch(/sign/);
    expect(one('£3.50', '350')).toMatch(/factor of 10/);
    expect(one('12.57', '12.6')).toMatch(/rounding/);
    expect(one('215', '216')).toBeNull();
    expect(one('24', '24')).toBeNull();
    expect(one('Shown', 'anything')).toBeNull();
  });

  const withMistakes = TEMPLATES.filter((t) => t.mistakes);
  it('are given for the commonest question types', () => {
    expect(withMistakes.length).toBeGreaterThanOrEqual(35);
  });

  it.each(withMistakes.map((t) => [t.id, t] as const))('%s: each listed mistake is marked wrong and explained', (_, t) => {
    let live = 0;
    for (const q of questions(t)) {
      const list = t.mistakes!(q.vars);
      for (const k of list) {
        const part = k.part ?? 0;
        expect(part, `${q.code}: part`).toBeLessThan(q.answers.length);
        expect(k.say.length, `${q.code}: message`).toBeGreaterThan(20);
        const m = marking(q.answers[part].text);
        if (m.kind === 'self') continue;
        const values = numbersOf(k.value);
        expect(values, `${q.code}: "${typed(k.value)}" reads as numbers`).not.toBeNull();
        if (isCorrect(q.answers[part].text, typed(k.value))) continue; // the right answer for these numbers
        live++;
        const said = diagnose(q, part, typed(k.value));
        // The first listed mistake with the same value speaks.
        const first = list.find((x) => (x.part ?? 0) === part && JSON.stringify(numbersOf(x.value)) === JSON.stringify(values) && !isCorrect(q.answers[part].text, typed(x.value)));
        expect(said, `${q.code}: typed "${typed(k.value)}" for ${q.answers[part].text}`).toBe(first!.say);
      }
    }
    expect(live, `${t.id}: no mistake ever differs from the answer`).toBeGreaterThan(0);
  });
});
