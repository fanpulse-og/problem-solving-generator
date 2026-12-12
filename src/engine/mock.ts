import { buildQuestion, supportsCalc, totalMarks } from './generate';
import { Rng, freshSeed } from './rng';
import { GRADE_BAND, inPaperOrder, levelDifficulty } from './difficulty';
import { isALevel, isSkill, levelsFor, type Calc, type Level, type Question, type Strand, type Template, type Tier } from './types';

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
 * exact total where a question of the right size exists. Easier questions
 * first, judged by the question type's usual grade (see difficulty.ts).
 */
export function buildMock(all: Template[], spec: MockSpec, seed = freshSeed()): Question[] {
  const rng = new Rng(`mock:${spec.id}:${seed}`);
  const out: Question[] = [];
  const keys = new Set<string>();
  const used = new Set<string>();
  const usedAt = new Set<string>();
  const from = spec.from ?? [spec.tier];
  // Each question is set at the first of the paper's tiers that its type offers.
  const tierOf = (t: Template) => from.find((x) => t.tiers.includes(x)) ?? spec.tier;
  const pools = spec.shares.map(([strand]) => all.filter((t) => t.strand === strand && from.some((x) => t.tiers.includes(x)) && supportsCalc(t, spec.calc) && !isSkill(t)));

  // Spread the paper over its grades, like an exam paper: count the marks set at each grade so far.
  const band = GRADE_BAND[spec.tier];
  const bin = (d: number) => Math.floor(band ? d - band[0] : d);
  const filled = new Map<number, number>();
  const load = (d: number) => filled.get(bin(d)) ?? 0;
  const inBand = (d: number) => !band || (d >= band[0] && d <= band[1]);
  /** A type's levels to try: those in the band, at the grades with the fewest marks so far first; else the nearest level. */
  const levelsToTry = (t: Template, turn: number): { level: Level; fits: boolean }[] => {
    const levels = levelsFor(t, tierOf(t));
    const inside = levels.filter((l) => inBand(levelDifficulty(t.id, l)));
    if (!inside.length) return [{ level: band && levelDifficulty(t.id, levels[0]) > band[1] ? levels[0] : levels[levels.length - 1], fits: false }];
    const turned = [...inside.slice(turn % inside.length), ...inside.slice(0, turn % inside.length)];
    return turned
      .map((level, i) => ({ level, i }))
      .sort((x, y) => load(levelDifficulty(t.id, x.level)) - load(levelDifficulty(t.id, y.level)) || x.i - y.i)
      .map(({ level }) => ({ level, fits: true }));
  };

  /** One question from the pool worth at most `room` marks: unused types first, then the grades the paper is short of. */
  const add = (pool: Template[], room: number, turn: number): Question | null => {
    const choices = rng.shuffle([...pool]).flatMap((t) => levelsToTry(t, turn).map((c, k) => ({ t, ...c, k })));
    // A type used already comes last, and then at a level not used yet.
    const rank = (c: (typeof choices)[number]) => (usedAt.has(`${c.t.id}:${c.level}`) ? 4 : used.has(c.t.id) ? 2 : 0) + (c.fits ? 0 : 1);
    const order = choices
      .map((c, i) => ({ c, i }))
      .sort((a, b) => rank(a.c) - rank(b.c) || a.c.k - b.c.k || load(levelDifficulty(a.c.t.id, a.c.level)) - load(levelDifficulty(b.c.t.id, b.c.level)) || a.i - b.i);
    for (const { c: { t, level } } of order.slice(0, 40)) {
      const tier = tierOf(t);
      const q = buildQuestion(t, level, tier, spec.calc, seedFrom(rng));
      if (q.marks > room || keys.has(q.key)) continue;
      keys.add(q.key);
      used.add(t.id);
      usedAt.add(`${t.id}:${level}`);
      filled.set(bin(levelDifficulty(t.id, level)), load(levelDifficulty(t.id, level)) + q.marks);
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
  // The strand furthest below its share goes first, so no strand runs far over.
  const short = (i: number) => Math.round(spec.shares[i][1] * spec.marks) - totalMarks(out.filter((q) => q.template.strand === spec.shares[i][0]));
  for (let turn = 0; totalMarks(out) < spec.marks && turn < 120; turn++) {
    const order = pools.map((_, i) => i).sort((a, b) => short(b) - short(a) || a - b);
    for (const i of order) if (add(pools[i], spec.marks - totalMarks(out), turn)) break;
  }

  // An A-level Statistics and Mechanics paper has a section for each, each running easy to hard.
  if (isALevel(spec.tier) && spec.shares.length > 1) return spec.shares.flatMap(([strand]) => inPaperOrder(out.filter((q) => q.template.strand === strand)));
  return inPaperOrder(out);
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

/**
 * Mock papers for summer 2027, one set a month. Each is a fixed numbered set
 * (7 onwards, after the six always-there sets), so everyone gets the same
 * paper; it appears on the Papers page from its release date, worked out in
 * the browser, so no update to the site is needed on the day.
 */
export interface MockRelease {
  set: number;
  /** YYYY-MM-DD, from the start of that day (UK). */
  date: string;
  name: string;
}
export const MOCK_RELEASES: MockRelease[] = [
  { set: 7, date: '2026-12-12', name: 'December mock' },
  { set: 8, date: '2027-01-04', name: 'January mock' },
  { set: 9, date: '2027-02-01', name: 'February mock' },
  { set: 10, date: '2027-03-01', name: 'March mock' },
  { set: 11, date: '2027-04-01', name: 'April mock' },
  { set: 12, date: '2027-05-01', name: 'May mock' },
];
/** Days a new mock is flagged as new. */
export const NEW_DAYS = 21;

const dayStart = (date: string) => new Date(`${date}T00:00:00`);
/** Released mocks, newest first. */
export const releasedMocks = (now = new Date()) => MOCK_RELEASES.filter((r) => dayStart(r.date) <= now).reverse();
/** The next mock still to come, if any. */
export const nextMock = (now = new Date()) => MOCK_RELEASES.find((r) => dayStart(r.date) > now) ?? null;
/** Released in the last NEW_DAYS days. */
export const isNewMock = (r: MockRelease, now = new Date()) => dayStart(r.date) <= now && now.getTime() - dayStart(r.date).getTime() < NEW_DAYS * 86_400_000;
/** The newest mock, if it is still new. */
export const newMock = (now = new Date()) => releasedMocks(now).find((r) => isNewMock(r, now)) ?? null;
/** Every numbered set that exists, including the mocks to come (for tests and reports). */
export const ALL_PAPER_SETS = [...Array.from({ length: PAPER_SETS }, (_, i) => i + 1), ...MOCK_RELEASES.map((r) => r.set)];

/** "GCSE Higher · Set 2 · Paper 1 (non-calculator)", or "… · January mock · …" */
export function paperTitle(level: PaperLevel, spec: MockSpec, set: number | null): string {
  const calc = level.tier === 'KS3' || level.tier === 'F' || level.tier === 'H' ? ` (${spec.calc === 'calc' ? 'calculator' : 'non-calculator'})` : '';
  const mock = MOCK_RELEASES.find((r) => r.set === set);
  return `${level.name} · ${mock ? mock.name : set ? `Set ${set}` : 'Random paper'} · ${spec.label}${calc}`;
}

/** The seed of a numbered set's paper. */
export const paperSeed = (set: number) => `set-${set}`;
