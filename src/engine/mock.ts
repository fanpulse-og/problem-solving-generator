import { buildQuestion, supportsCalc, totalMarks } from './generate';
import { Rng, freshSeed } from './rng';
import { LEVELS, isSkill, levelsFor, type Calc, type Question, type Strand, type Template, type Tier } from './types';

/** A mock paper: its length, and the share of the marks each strand gets. */
export interface MockSpec {
  id: string;
  tier: Tier;
  /** Shown on the button and as the worksheet title. */
  label: string;
  calc: Calc;
  marks: number;
  minutes: number;
  shares: [Strand, number][];
  /** Draw on these tiers' question types (an A-level paper covers Year 12 and Year 13); default just `tier`. */
  from?: Tier[];
}

// The middle of each range in the Edexcel GCSE (9–1) specification's table of weightings.
const FOUNDATION: [Strand, number][] = [['Number', 0.25], ['Algebra', 0.2], ['Ratio & Proportion', 0.25], ['Geometry & Measures', 0.15], ['Probability', 0.075], ['Statistics', 0.075]];
const HIGHER: [Strand, number][] = [['Number', 0.15], ['Algebra', 0.3], ['Ratio & Proportion', 0.2], ['Geometry & Measures', 0.2], ['Probability', 0.075], ['Statistics', 0.075]];


const seedFrom = (rng: Rng) =>
  Math.floor(rng.next() * 36 ** 6)
    .toString(36)
    .padStart(6, '0');

/**
 * A full paper: each strand is filled to its share of the marks with different
 * question types at a spread of levels, then the paper is topped up to the
 * exact total where a question of the right size exists. Easier questions first.
 */
export function buildMock(all: Template[], spec: MockSpec, seed = freshSeed()): Question[] {
  const rng = new Rng(`mock:${spec.id}:${seed}`);
  const out: Question[] = [];
  const keys = new Set<string>();
  const used = new Set<string>();
  const from = spec.from ?? [spec.tier];
  // Each question is set at the first of the paper's tiers that its type offers.
  const tierOf = (t: Template) => from.find((x) => t.tiers.includes(x)) ?? spec.tier;
  const pools = spec.shares.map(([strand]) => all.filter((t) => t.strand === strand && from.some((x) => t.tiers.includes(x)) && supportsCalc(t, spec.calc) && !isSkill(t)));

  /** One question from the pool worth at most `room` marks, preferring unused types and the given level. */
  const add = (pool: Template[], room: number, turn: number): Question | null => {
    const order = [...rng.shuffle(pool.filter((t) => !used.has(t.id))), ...rng.shuffle(pool.filter((t) => used.has(t.id)))];
    for (const t of order.slice(0, 24)) {
      const tier = tierOf(t);
      const levels = levelsFor(t, tier);
      const level = levels[turn % levels.length];
      const q = buildQuestion(t, level, tier, spec.calc, seedFrom(rng));
      if (q.marks > room || keys.has(q.key)) continue;
      keys.add(q.key);
      used.add(t.id);
      out.push(q);
      return q;
    }
    return null;
  };

  spec.shares.forEach(([, share], i) => {
    let left = Math.round(share * spec.marks);
    for (let turn = 0; left > 0 && turn < 40; turn++) {
      const q = add(pools[i], left, turn);
      if (q) left -= q.marks;
    }
  });
  // Top up, or stop a mark or two short if nothing fits.
  for (let turn = 0; totalMarks(out) < spec.marks && turn < 120; turn++) add(pools[turn % pools.length], spec.marks - totalMarks(out), turn);

  const level = (q: Question) => LEVELS.findIndex((l) => l.id === q.level);
  return out.map((q, i) => ({ q, i })).sort((a, b) => level(a.q) - level(b.q) || a.q.marks - b.q.marks || a.i - b.i).map((x) => x.q);
}

// ---------------------------------------------------------------- Practice papers

/** One level's practice papers: the format of the real exam, in numbered sets that never change. */
export interface PaperLevel {
  tier: Tier;
  name: string;
  /** The real exam these follow. */
  exam: string;
  papers: MockSpec[];
}

const KS3_SHARES: [Strand, number][] = [['Number', 0.3], ['Algebra', 0.2], ['Ratio & Proportion', 0.2], ['Geometry & Measures', 0.2], ['Probability', 0.05], ['Statistics', 0.05]];
const PURE: [Strand, number][] = [['Pure', 1]];
const APPLIED: [Strand, number][] = [['Statistics', 0.5], ['Mechanics', 0.5]];

const gcse = (tier: 'F' | 'H', shares: [Strand, number][]): MockSpec[] =>
  (['non-calc', 'calc', 'calc'] as const).map((calc, i) => ({ id: `${tier.toLowerCase()}-p${i + 1}`, tier, label: `Paper ${i + 1}`, calc, marks: 80, minutes: 90, shares }));

export const PAPER_LEVELS: PaperLevel[] = [
  {
    tier: 'KS3',
    name: 'KS3',
    exam: 'Two end-of-year style papers: one without a calculator and one with.',
    papers: [
      { id: 'ks3-p1', tier: 'KS3', label: 'Paper 1', calc: 'non-calc', marks: 60, minutes: 60, shares: KS3_SHARES },
      { id: 'ks3-p2', tier: 'KS3', label: 'Paper 2', calc: 'calc', marks: 60, minutes: 60, shares: KS3_SHARES },
    ],
  },
  { tier: 'F', name: 'GCSE Foundation', exam: 'Three papers like Edexcel GCSE (1MA1) Foundation: Paper 1 without a calculator, Papers 2 and 3 with one.', papers: gcse('F', FOUNDATION) },
  { tier: 'H', name: 'GCSE Higher', exam: 'Three papers like Edexcel GCSE (1MA1) Higher: Paper 1 without a calculator, Papers 2 and 3 with one.', papers: gcse('H', HIGHER) },
  {
    tier: 'Y12',
    name: 'AS (Year 12)',
    exam: 'Two papers like Edexcel AS (8MA0): Pure, then Statistics and Mechanics. A calculator is allowed.',
    papers: [
      { id: 'as-p1', tier: 'Y12', label: 'Paper 1: Pure', calc: 'calc', marks: 100, minutes: 120, shares: PURE },
      { id: 'as-p2', tier: 'Y12', label: 'Paper 2: Statistics and Mechanics', calc: 'calc', marks: 60, minutes: 75, shares: APPLIED },
    ],
  },
  {
    tier: 'Y13',
    name: 'A-level (Year 13)',
    exam: 'Three papers like Edexcel A-level (9MA0), on Year 12 and Year 13 content: two Pure, then Statistics and Mechanics.',
    papers: [
      { id: 'al-p1', tier: 'Y13', from: ['Y13', 'Y12'], label: 'Paper 1: Pure', calc: 'calc', marks: 100, minutes: 120, shares: PURE },
      { id: 'al-p2', tier: 'Y13', from: ['Y13', 'Y12'], label: 'Paper 2: Pure', calc: 'calc', marks: 100, minutes: 120, shares: PURE },
      { id: 'al-p3', tier: 'Y13', from: ['Y13', 'Y12'], label: 'Paper 3: Statistics and Mechanics', calc: 'calc', marks: 100, minutes: 120, shares: APPLIED },
    ],
  },
];

/** Numbered sets: Set 3 Paper 2 is the same paper for everyone, so a teacher can set it. */
export const PAPER_SETS = 6;

export const paperLevel = (tier: Tier) => PAPER_LEVELS.find((l) => l.tier === tier) ?? PAPER_LEVELS[1];

/** "GCSE Higher · Set 2 · Paper 1 (non-calculator)" */
export function paperTitle(level: PaperLevel, spec: MockSpec, set: number | null): string {
  const calc = level.tier === 'KS3' || level.tier === 'F' || level.tier === 'H' ? ` (${spec.calc === 'calc' ? 'calculator' : 'non-calculator'})` : '';
  return `${level.name} · ${set ? `Set ${set}` : 'Random paper'} · ${spec.label}${calc}`;
}

/** The seed of a numbered set's paper. */
export const paperSeed = (set: number) => `set-${set}`;
