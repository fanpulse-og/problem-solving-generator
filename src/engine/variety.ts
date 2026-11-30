// How far a question type really changes between tiers. Not used by the app: the
// tests (tests/tier-variety.test.ts) and scripts/tier-overlap.ts call it.
//
// The same random stream is fed to generate() at two tiers. If the tier is ignored,
// or only nudges a number range, the two questions read the same once every number
// is blanked out. A tier that asks something different (an extra step, a reverse
// problem, a harder form, another representation) reads differently.
import { Reject } from './format';
import { supportsCalc } from './generate';
import { Rng } from './rng';
import { isSkill, levelsFor, type Block, type Calc, type Level, type Template, type Tier } from './types';

const text = (x: Block): string =>
  x.kind === 'text' ? x.text : x.kind === 'table' ? JSON.stringify([x.table.header, ...x.table.rows]) : x.kind === 'diagram' ? x.diagram.type : '';
/** The question with every number blanked out. */
export const shapeOf = (t: Template, v: unknown): string => {
  const c = t.render(v);
  return [...c.stem.map(text), '|', ...c.parts.flatMap((p) => [`(${p.marks})`, ...p.blocks.map(text)])].join(' ').replace(/\d+(\.\d+)?/g, '#').replace(/\s+/g, ' ');
};

export interface PairResult {
  id: string;
  level: Level;
  lower: Tier;
  upper: Tier;
  compared: number;
  same: number;
}

/**
 * Tier pairs that must ask different questions: Foundation and Higher (or KS3 and
 * Higher when there is no Foundation version). KS3 may stay close to Foundation.
 */
export function tierPairs(t: Template): [Tier, Tier, Level][] {
  if (isSkill(t) || !t.tiers.includes('H')) return [];
  const lower: Tier | undefined = t.tiers.includes('F') ? 'F' : t.tiers.includes('KS3') ? 'KS3' : undefined;
  if (!lower) return [];
  return levelsFor(t, lower)
    .filter((level) => level !== 'skill' && levelsFor(t, 'H').includes(level))
    .map((level) => [lower, 'H', level] as [Tier, Tier, Level]);
}

export function comparePair(t: Template, lower: Tier, upper: Tier, level: Level, n = 60): PairResult {
  const calcs: Calc[] = (['non-calc', 'calc'] as Calc[]).filter((c) => supportsCalc(t, c));
  let compared = 0;
  let same = 0;
  for (let i = 0; i < n; i++) {
    const calc = calcs[i % calcs.length];
    const make = (tier: Tier) => {
      try {
        const v = t.generate({ rng: new Rng(`variety${i}`), level: level as Exclude<Level, 'skill'>, tier, calc });
        return t.validate(v).length ? null : shapeOf(t, v);
      } catch (e) {
        if (e instanceof Reject) return null;
        throw e;
      }
    };
    const a = make(lower);
    const b = make(upper);
    if (a === null || b === null) continue;
    compared++;
    if (a === b) same++;
  }
  return { id: t.id, level, lower, upper, compared, same };
}

/** At most this share of paired questions may read the same at two tiers. */
export const MAX_SAME = 0.2;
export const tooSimilar = (r: PairResult) => r.compared > 0 && r.same / r.compared > MAX_SAME;
