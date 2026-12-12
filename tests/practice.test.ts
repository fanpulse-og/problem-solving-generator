import { describe, expect, it } from 'vitest';
import { isCorrect, marking, readNumbers } from '../src/engine/practice';
import { ALL_PAPER_SETS, buildMock, MOCK_RELEASES, PAPER_LEVELS, paperSeed } from '../src/engine/mock';
import { buildQuestion, generateSet, totalMarks } from '../src/engine/generate';
import { TEMPLATES } from '../src/engine/registry';
import { GRADE, GRADE_BAND, difficulty } from '../src/engine/difficulty';
import { isALevel, isSkill } from '../src/engine/types';
import { DEFAULT_OPTIONS } from '../src/state';

describe('practice marking', () => {
  it('reads numbers in the forms answers are printed in', () => {
    expect(readNumbers('£13.60')).toEqual([13.6]);
    expect(readNumbers('18 000')).toEqual([18000]);
    expect(readNumbers('$x = -\\frac{1}{3}$ or $x = 3$')).toEqual([-1 / 3, 3]);
    expect(readNumbers('$3.2 \\times 10^{5}$')).toEqual([320000]);
    expect(readNumbers('$2\\frac{1}{4}$')).toEqual([2.25]);
    expect(readNumbers('3 : 4')).toEqual([3, 4]);
    expect(readNumbers('37.5%')).toEqual([37.5]);
    expect(readNumbers('24 cm²')).toEqual([24]);
    expect(readNumbers('$(3, -4)$')).toEqual([3, -4]);
    expect(readNumbers('2 hours 30 minutes')).toEqual([2, 30]);
  });

  it('leaves anything else for the student to mark', () => {
    for (const a of ['Shown', '$x < 3$', '$3\\sqrt{2}$', '$y = x^2 + 3x - 1$', 'Multiply by 3', '$x \\leqslant 4$ or $x \\geqslant 7$', '$12\\pi$']) expect(marking(a).kind, a).toBe('self');
  });

  it('marks typed answers', () => {
    expect(isCorrect('$x = 3$ or $x = 9$', '9, 3')).toBe(true);
    expect(isCorrect('$x = 3$ or $x = 9$', '3')).toBe(false);
    expect(isCorrect('$\\frac{3}{4}$', '0.75')).toBe(true);
    expect(isCorrect('$\\frac{3}{4}$', '3/4')).toBe(true);
    expect(isCorrect('£13.60', '13.6')).toBe(true);
    expect(isCorrect('18 000', '18,000')).toBe(true);
    expect(isCorrect('3 : 4', '4:3')).toBe(false);
    expect(isCorrect('$(3, -4)$', '(3,-4)')).toBe(true);
    expect(isCorrect('$3.2 \\times 10^{5}$', '3.2 x 10^5')).toBe(true);
    expect(isCorrect('42', 'forty two')).toBe(false);
    expect(isCorrect('63', '63 trees')).toBe(true);
    expect(isCorrect('$x = 4$, $y = -1$', 'x=4 and y=-1')).toBe(true);
    expect(isCorrect('£13.60', '£13.60 each')).toBe(true);
    expect(isCorrect('Shown', 'anything')).toBe(null);
  });

  it('never marks the printed answer itself as wrong, and marks most answers automatically', () => {
    let auto = 0;
    let total = 0;
    for (const t of TEMPLATES)
      for (const level of t.levels) {
        const q = buildQuestion(t, level, t.tiers[0], t.calculator === 'either' ? 'calc' : t.calculator, 'pr1');
        for (const a of q.answers) {
          total++;
          const m = marking(a.text);
          if (m.kind === 'numbers') {
            auto++;
            expect(isCorrect(a.text, a.text), `${q.code}: ${a.text}`).toBe(true);
          }
        }
      }
    console.log(`practice: ${auto} of ${total} answer parts are marked automatically`);
    expect(auto / total).toBeGreaterThan(0.4);
  });
});

describe('practice papers', () => {
  const papers = PAPER_LEVELS.flatMap((l) => l.papers);
  // Each numbered set's paper, built once: the tests below share them, and each
  // test covers one paper so that no test keeps the test runner busy for long.
  const built = new Map<string, ReturnType<typeof buildMock>>();
  const paper = (spec: (typeof papers)[number], set: number) => {
    const k = `${spec.id}:${set}`;
    if (!built.has(k)) built.set(k, buildMock(TEMPLATES, spec, paperSeed(set)));
    return built.get(k)!;
  };
  const each = papers.map((spec) => [spec.id, spec] as const);
  it.each(each)('%s reaches the total marks with the right topic spread and no repeats, in every numbered set', (_, spec) => {
    for (const set of ALL_PAPER_SETS) {
      const qs = paper(spec, set);
      const total = totalMarks(qs);
      const name = `${spec.id} set ${set}`;
      expect(total, `${name} total`).toBeLessThanOrEqual(spec.marks);
      // A-level questions are long, so the last few marks cannot always be filled.
      expect(total, `${name} total`).toBeGreaterThanOrEqual(spec.marks - (spec.tier === 'Y12' || spec.tier === 'Y13' ? 6 : 2));
      expect(new Set(qs.map((q) => q.key)).size).toBe(qs.length);
      expect(qs.every((q) => q.calc === spec.calc && (spec.from ?? [spec.tier]).includes(q.tier)), name).toBe(true);
      for (const [strand, share] of spec.shares) {
        const got = totalMarks(qs.filter((q) => q.template.strand === strand));
        expect(Math.abs(got - share * spec.marks), `${name} ${strand}: ${got}`).toBeLessThanOrEqual(6);
      }
    }
  });

  it.each(each)('%s is the same paper every time for a numbered set, so a teacher can set one', (_, spec) => {
    const once = paper(spec, 2).map((q) => q.code);
    expect(buildMock(TEMPLATES, spec, paperSeed(2)).map((q) => q.code)).toEqual(once);
    expect(paper(spec, 3).map((q) => q.code)).not.toEqual(once);
  });

  it('give every problem type a usual grade', () => {
    expect(TEMPLATES.filter((t) => !isSkill(t) && GRADE[t.id] === undefined).map((t) => t.id)).toEqual([]);
  });

  it.each(each)('%s runs from easy to hard over the grades of the real exam, a section at a time on Statistics and Mechanics papers', (_, spec) => {
    for (const set of ALL_PAPER_SETS) {
      const qs = paper(spec, set);
      const name = `${spec.id} set ${set}`;
      const sections = isALevel(spec.tier) ? spec.shares.map(([strand]) => qs.filter((q) => q.template.strand === strand)) : [qs];
      expect(sections.flat().map((q) => q.code), `${name}: sections in order`).toEqual(qs.map((q) => q.code));
      for (const part of sections) {
        const d = part.map(difficulty);
        expect(d, name).toEqual([...d].sort((a, b) => a - b));
      }
      const band = GRADE_BAND[spec.tier];
      if (band) {
        const d = qs.map(difficulty);
        expect(Math.min(...d), `${name} opens in the band`).toBeGreaterThanOrEqual(band[0] - 0.5);
        expect(Math.max(...d), `${name} ends in the band`).toBeLessThanOrEqual(band[1] + 0.5);
        // Spread out: the hardest quarter of the questions are well above the easiest quarter.
        const q = Math.floor(d.length / 4);
        expect(d[d.length - q] - d[q - 1], `${name} spread`).toBeGreaterThanOrEqual((band[1] - band[0]) / 3);
      }
    }
  });

  it('release the monthly mocks in order, a few weeks apart, each with its own set', () => {
    const dates = MOCK_RELEASES.map((r) => r.date);
    expect([...dates].sort()).toEqual(dates);
    expect(new Set(MOCK_RELEASES.map((r) => r.set)).size).toBe(MOCK_RELEASES.length);
    for (let i = 1; i < dates.length; i++) expect(new Date(dates[i]).getTime() - new Date(dates[i - 1]).getTime()).toBeGreaterThan(20 * 86_400_000);
  });

  it('give A-level papers both Year 12 and Year 13 questions', () => {
    for (const spec of papers.filter((p) => p.from))
      for (const set of ALL_PAPER_SETS) {
        const tiers = new Set(paper(spec, set).map((q) => q.tier));
        expect([...tiers].sort(), `${spec.id} set ${set}`).toEqual(['Y12', 'Y13']);
      }
  });
});

describe('mixed sets', () => {
  it('do not repeat a question type and share the topics out', () => {
    for (const seed of ['s1', 's2', 's3', 's4']) {
      const qs = generateSet(TEMPLATES, { ...DEFAULT_OPTIONS, count: 12 }, seed);
      expect(new Set(qs.map((q) => q.template.id)).size).toBe(qs.length);
      const perStrand = new Map<string, number>();
      qs.forEach((q) => perStrand.set(q.template.strand, (perStrand.get(q.template.strand) ?? 0) + 1));
      expect(Math.max(...perStrand.values())).toBeLessThanOrEqual(3);
    }
  });
});
