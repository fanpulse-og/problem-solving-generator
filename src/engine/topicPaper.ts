import { buildQuestion, supportsCalc, totalMarks } from './generate';
import { Rng } from './rng';
import { LEVELS, levelsFor, type Level, type Question, type Strand, type Template, type Tier } from './types';

const seedFrom = (rng: Rng) =>
  Math.floor(rng.next() * 36 ** 6)
    .toString(36)
    .padStart(6, '0');

/** Share of a topic paper's marks at each level, before any top-up. Missing levels hand theirs on. */
const SHARES: [Level, number][] = [
  ['skill', 0.15],
  ['foundational', 0.3],
  ['core', 0.3],
  ['stretch', 0.25],
];

/**
 * A topic paper: the question types in one topic, easiest first. Each level
 * gets its share of `target` marks (short skill questions, then the three
 * problem-solving levels), using every type at that level before any repeats
 * with new numbers. It then tops up to the target, going over by a few marks
 * rather than stopping short. A calculator is allowed, so each question is
 * set in its calculator version where it has one.
 */
export function buildTopicPaper(all: Template[], tier: Tier, strand: Strand, topic: string, target: number, seed: string): Question[] {
  const rng = new Rng(`topic:${tier}:${topic}:${seed}`);
  const types = all.filter((t) => t.strand === strand && t.subtopic === topic && t.tiers.includes(tier));
  const pools = SHARES.map(([level]) => ({ level, types: rng.shuffle(types.filter((t) => levelsFor(t, tier).includes(level))) })).filter((p) => p.types.length);
  const share = Object.fromEntries(SHARES.map(([l, s]) => [l, s])) as Record<Level, number>;
  const shareSum = pools.reduce((s, p) => s + share[p.level], 0);
  const out: Question[] = [];
  const keys = new Set<string>();
  const cap = target + 6;

  /** The next question at this level (types in turn), if one fits under `limit` marks. */
  const next = (pool: { level: Level; types: Template[] }, turn: number, limit: number): Question | null => {
    for (let k = 0; k < pool.types.length * 3; k++) {
      const t = pool.types[(turn + k) % pool.types.length];
      const calc = supportsCalc(t, 'calc') ? 'calc' : 'non-calc';
      const q = buildQuestion(t, pool.level, tier, calc, seedFrom(rng));
      if (keys.has(q.key) || totalMarks(out) + q.marks > limit) continue;
      keys.add(q.key);
      out.push(q);
      return q;
    }
    return null;
  };

  let before = 0;
  for (const pool of pools) {
    before += (share[pool.level] / shareSum) * target;
    for (let turn = 0; totalMarks(out) < Math.round(before) && turn < 12; turn++) if (!next(pool, turn, cap)) break;
  }
  // Top up from the problem-solving levels, hardest first.
  const top = [...pools].reverse().filter((p) => p.level !== 'skill');
  for (let turn = 0; totalMarks(out) < target && turn < 30 && top.length; turn++) next(top[turn % top.length], turn, cap);

  const rank = (q: Question) => LEVELS.findIndex((l) => l.id === q.level);
  return out.map((q, i) => ({ q, i })).sort((a, b) => rank(a.q) - rank(b.q) || a.i - b.i).map((x) => x.q);
}

/** Time for a paper of this many marks, at the pace of the real exams, to the nearest 5 minutes. */
export const minutesFor = (marks: number, tier: Tier) => Math.max(15, Math.round((marks * (tier === 'Y12' || tier === 'Y13' ? 1.2 : 1.125)) / 5) * 5);
