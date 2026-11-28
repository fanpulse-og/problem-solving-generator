import { part, step, text } from './blocks';
import { Reject, ensure } from './format';
import { defineTemplate, type Block, type CalcSupport, type GenCtx, type MarkStep, type Strand, type Template, type Tier } from './types';

/**
 * Skill drills: one technique, four short items a) to d) that get harder.
 * A drill offers only the 'skill' level. Each item is described once here and
 * the drill template is built from it; an item's marks are its number of
 * mark-scheme steps (1, or 2 for M1 A1 items such as solving an equation).
 * `setup` makes data the items share (a list of numbers, a bag of counters).
 */
export interface SkillSpec<D, S = null> {
  id: string;
  title: string;
  strand: Strand;
  subtopic: string;
  tiers: Tier[];
  calculator: CalcSupport;
  setup?(ctx: GenCtx): S;
  /** Lines above the parts, e.g. "Expand". '' for none (each prompt then says what to do). */
  instruction: string | string[] | ((ctx: GenCtx, shared: S) => string | string[]);
  /** Item i (0 = easiest, 3 = hardest). Call ensure() to reject and retry. */
  item(ctx: GenCtx, i: number, shared: S): D;
  prompt(d: D): string | string[];
  answer(d: D): string;
  steps(d: D): MarkStep[];
  /** Independent verification of one item's answer text: [] when right. */
  check(d: D, answer: string): string[];
  key(d: D): string;
  /** Extra blocks under the instruction (a table of data, say). */
  stem?(shared: S): Block[];
}

export interface SkillVars<D, S> {
  instruction: string[];
  shared: S;
  items: D[];
}

const LETTERS = ['a', 'b', 'c', 'd'];
const asList = (x: string | string[]) => (Array.isArray(x) ? x : x === '' ? [] : [x]);

export function defineSkill<D, S = null>(s: SkillSpec<D, S>): Template<SkillVars<D, S>> {
  return defineTemplate<SkillVars<D, S>>({
    id: s.id,
    title: s.title,
    strand: s.strand,
    subtopic: s.subtopic,
    tiers: s.tiers,
    levels: ['skill'],
    style: 'skill',
    calculator: s.calculator,

    generate(ctx) {
      const shared = (s.setup ? s.setup(ctx) : null) as S;
      // Retry each item on its own, so one fussy item doesn't restart the whole drill.
      const items = LETTERS.map((_, i) => {
        for (let attempt = 0; ; attempt++) {
          try {
            return s.item(ctx, i, shared);
          } catch (e) {
            if (!(e instanceof Reject) || attempt >= 200) throw e;
          }
        }
      });
      ensure(new Set(items.map(s.key)).size === items.length, 'four different items');
      return { instruction: asList(typeof s.instruction === 'function' ? s.instruction(ctx, shared) : s.instruction), shared, items };
    },

    validate(v) {
      return v.items.length === LETTERS.length ? [] : ['four items'];
    },

    render(v) {
      return {
        stem: [...v.instruction.map(text), ...(s.stem ? s.stem(v.shared) : [])],
        parts: v.items.map((d, i) => part(LETTERS[i], s.steps(d).length, ...asList(s.prompt(d)).map(text))),
      };
    },

    answer: (v) => v.items.map((d) => ({ text: s.answer(d) })),
    markScheme: (v) => v.items.map((d) => s.steps(d)),
    check: (v, answers) => v.items.flatMap((d, i) => s.check(d, answers[i].text).map((p) => `${LETTERS[i]}) ${p}`)),
    key: (v) => v.items.map(s.key).join('|'),
  });
}

/** A one-mark item. */
export const b1 = (working: string, note: string): MarkStep[] => [step('B1', working, note)];
/** A two-mark item: method, then answer. */
export const m1a1 = (method: string, methodNote: string, answer: string, answerNote: string): MarkStep[] => [step('M1', method, methodNote), step('A1', answer, answerNote)];

/** A number for display: −3 with a proper minus sign. */
export const signed = (n: number | string) => String(n).replace(/^-/, '−');
/** A number inside KaTeX: negatives in brackets where they follow an operation, e.g. 3 × (−2). */
export const br = (n: number) => (n < 0 ? `(${n})` : `${n}`);
