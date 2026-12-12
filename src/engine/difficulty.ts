import type { Level, Question, Tier } from './types';

/**
 * How hard each problem type usually is, so a paper can run from easy to hard
 * the way an exam paper does. A question type's own levels (foundational, core,
 * stretch) only say how hard it is compared with other questions of that type:
 * the easiest reverse-percentage question is still harder than most best-buy
 * questions. So a paper is ordered by the type's difficulty first.
 *
 * GCSE and KS3 types: roughly the GCSE (9–1) grade at which the core version is
 * met. A-level types: 1 (the short opening questions of a paper) to 9 (the long
 * questions at the end). Skill drills aren't listed: they sit at the start.
 */
export const GRADE: Record<string, number> = {
  // Number
  'num-time-intervals': 1,
  'num-ticket-price': 2,
  'num-digit-cards': 2,
  'num-listing-totals': 2,
  'num-as-many-as-possible': 2,
  'num-packs-cost': 2,
  'num-hcf-problems': 3,
  'num-lcm-problems': 3,
  'num-fraction-left': 3,
  'num-profit': 3,
  'num-error-intervals': 4,
  'num-estimation': 4,
  'num-percentage-of-percentage': 4,
  'num-compare-cartons': 4,
  'num-standard-form': 4,
  'num-counting': 5,
  'num-index-equations': 6,
  'num-index-evaluate': 7,
  'num-bounds': 7,
  'num-recurring-decimals': 7,
  'num-surds': 7,
  'num-rationalise': 8,

  // Algebra
  'alg-rule-reverse': 2,
  'alg-travel-graph': 3,
  'alg-inequality-number-line': 3,
  'alg-sequence-explain': 3,
  'alg-pattern-sequences': 3,
  'alg-shape-expressions': 4,
  'alg-equal-cost': 4,
  'alg-formulae': 4,
  'alg-inequalities': 4,
  'alg-simultaneous-context': 5,
  'alg-straight-line': 5,
  'alg-quadratic-graphs': 5,
  'alg-graph-shapes': 5,
  'alg-triple-brackets': 6,
  'alg-functions': 6,
  'alg-quadratic-area': 6,
  'alg-geometric-sequences': 6,
  'alg-velocity-time': 6,
  'alg-curve-gradient-area': 8,
  'alg-perpendicular-lines': 6,
  'alg-fractions-combine': 7,
  'alg-algebraic-fractions': 7,
  'alg-algebraic-proof': 7,
  'alg-rearranging': 7,
  'alg-functions-algebra': 7,
  'alg-completing-square': 7,
  'alg-iteration': 7,
  'alg-quadratic-sequences': 7,
  'alg-quadratic-formula': 7,
  'alg-inequality-regions': 7,
  'alg-graph-transformations': 8,
  'alg-quadratic-inequalities': 8,
  'alg-nonlinear-simultaneous': 8,
  'alg-circles-lines': 9,

  // Ratio & Proportion
  'ratio-recipes': 2,
  'ratio-best-buy': 3,
  'ratio-exchange-rates': 3,
  'ratio-density': 4,
  'ratio-speed-journey': 4,
  'ratio-inverse-work': 4,
  'ratio-parts': 4,
  'ratio-difference': 4,
  'ratio-three-part': 4,
  'ratio-one-to-n': 4,
  'ratio-interest-compare': 5,
  'ratio-linked': 5,
  'ratio-proportion': 6,
  'ratio-percentage-change-area': 6,
  'ratio-reverse-percentage': 6,

  // Geometry & Measures
  'geom-parallel-angles': 3,
  'geom-paint-floor': 3,
  'geom-scales': 3,
  'geom-regular-polygons': 4,
  'geom-isosceles-area': 4,
  'geom-semicircle-shapes': 4,
  'geom-transformations': 4,
  'geom-bearings': 4,
  'geom-surface-area': 4,
  'geom-polygon-algebra': 5,
  'geom-unit-conversion': 5,
  'geom-right-trig': 5,
  'geom-exact-trig': 7,
  'geom-volume': 5,
  'geom-pyramids-cones-frustums': 5,
  'geom-pressure-density': 5,
  'geom-sectors': 6,
  'geom-similarity': 6,
  'geom-circle-theorems': 7,
  'geom-sine-cosine-rule': 7,
  'geom-sine-rule': 7,
  'geom-pythagoras-3d': 8,
  'geom-vectors': 8,

  // Probability
  'prob-listing-outcomes': 2,
  'prob-frequency-tree': 3,
  'prob-missing-expected': 3,
  'prob-two-way-table': 3,
  'prob-sample-space': 3,
  'prob-bag-change': 4,
  'prob-relative-frequency': 4,
  'prob-relative-frequency-graph': 4,
  'prob-algebra-table': 4,
  'prob-venn-diagram': 4,
  'prob-tree-diagram': 5,
  'prob-venn-three-sets': 5,
  'prob-three-events': 6,
  'prob-tree-dependent': 6,
  'prob-venn-algebra': 6,
  'prob-without-replacement': 7,
  'prob-tree-reverse': 7,
  'prob-conditional-given': 8,

  // Statistics
  'stats-scatter-reading': 2,
  'stats-time-series': 2,
  'geom-plans-elevations': 3,
  'geom-loci': 4,
  'geom-congruence': 5,
  'geom-enlargement': 5,
  'geom-similar-solids': 7,
  'stats-bar-charts': 2,
  'stats-frequency-table': 3,
  'stats-mean-missing': 3,
  'stats-pie-chart': 3,
  'stats-stem-leaf': 3,
  'stats-scatter-graph': 3,
  'stats-median-range': 4,
  'stats-grouped-mean': 4,
  'stats-grouped-limits': 4,
  'stats-frequency-polygon': 4,
  'stats-sampling': 4,
  'stats-combined-mean': 5,
  'stats-capture-recapture': 5,
  'stats-iqr-compare': 6,
  'stats-cumulative-frequency': 6,
  'stats-box-plots': 6,
  'stats-histogram-draw': 7,
  'stats-histogram-estimates': 7,
  'stats-histogram': 7,

  // A-level Pure
  'y12-straight-lines': 2,
  'y12-surds-indices': 2,
  'y12-binomial': 3,
  'y12-inequalities': 3,
  'y12-graphs': 3,
  'y12-factor-theorem': 3,
  'y12-triangles': 3,
  'y12-vectors': 3,
  'y13-small-angles': 3,
  'y12-circle': 4,
  'y12-first-principles': 4,
  'y12-differentiation': 4,
  'y12-logs': 4,
  'y12-quadratic-roots': 4,
  'y13-differentiation': 4,
  'y13-trapezium': 4,
  'y13-improper-fractions': 4,
  'y13-partial-fractions': 4,
  'y13-radians': 4,
  'y12-exponential-gradient': 5,
  'y12-integration': 5,
  'y12-proof': 5,
  'y12-quadratic-model': 5,
  'y12-trig-equations': 5,
  'y13-general-binomial': 5,
  'y13-functions': 5,
  'y13-transformations': 5,
  'y13-series': 5,
  'y13-recurrence': 5,
  'y13-vectors': 5,
  'y12-optimisation': 6,
  'y12-exponential-model': 6,
  'y13-concavity': 6,
  'y13-trig-calculus': 6,
  'y13-numerical': 6,
  'y13-proof': 6,
  'y13-addition-formulae': 6,
  'y13-reciprocal-trig': 6,
  'y13-connected-rates': 7,
  'y13-implicit-parametric': 7,
  'y13-double-angle': 7,
  'y13-r-form': 7,
  'y13-differential-equations': 8,
  'y13-integration': 8,
  'y13-parametric': 8,

  // A-level Statistics
  'y12-data-measures': 2,
  'y12-binomial-distribution': 3,
  'y12-probability': 3,
  'y12-regression': 3,
  'y13-normal-distribution': 4,
  'y13-conditional-probability': 5,
  'y13-correlation': 5,
  'y12-hypothesis-test': 6,
  'y13-normal-hypothesis': 7,
  'y13-normal-approximation': 7,

  // A-level Mechanics
  'y12-speed-time': 2,
  'y12-forces-vectors': 3,
  'y12-suvat': 3,
  'y12-variable-acceleration': 5,
  'y12-connected': 6,
  'y13-equilibrium': 6,
  'y13-vector-kinematics': 6,
  'y13-moments': 6,
  'y13-rough-slope': 7,
  'y13-projectiles': 8,
};

/** A type's own levels move a question a little either side of the type's grade. */
const LEVEL_SHIFT: Record<Level, number> = { skill: -9, foundational: -0.5, core: 0, stretch: 0.5 };

/** How hard a question is, for putting a paper in order: easiest first. */
export const difficulty = (q: Pick<Question, 'level'> & { template: { id: string } }) => levelDifficulty(q.template.id, q.level);

/** Easiest first; questions as hard as each other go smaller first, then in the order they were picked. */
export function inPaperOrder<T extends Pick<Question, 'level' | 'marks'> & { template: { id: string } }>(qs: T[]): T[] {
  return qs
    .map((q, i) => ({ q, i, d: difficulty(q) }))
    .sort((a, b) => a.d - b.d || a.q.marks - b.q.marks || a.i - b.i)
    .map((x) => x.q);
}

/**
 * The grades a full GCSE or KS3 paper covers: a Higher paper opens at about
 * grade 4 and has no grade 1 or 2 questions; a Foundation paper stops at about
 * grade 5. A-level papers take any of their types.
 */
export const GRADE_BAND: Partial<Record<Tier, [number, number]>> = { KS3: [1, 6], F: [1, 5.5], H: [3.5, 9] };

/** How hard a type is when set at this level. */
export const levelDifficulty = (id: string, level: Level) => (GRADE[id] ?? 5) + LEVEL_SHIFT[level];

/**
 * The grade shown to students for a question type at a level: GCSE only (KS3
 * and A-level show Easier / Medium / Harder instead, see levelWord). A
 * Foundation paper awards at most grade 5, so no Foundation question claims more.
 */
export function shownGrade(id: string, level: Level, tier: Tier): number | null {
  if (tier !== 'F' && tier !== 'H') return null;
  if (level === 'skill') return null;
  const g = Math.max(1, Math.min(9, Math.round(levelDifficulty(id, level))));
  return tier === 'F' ? Math.min(g, 5) : g;
}

/** "Grade 5", or "Grades 3–7" for a range. */
export const gradeText = ([lo, hi]: [number, number]) => (lo === hi ? `Grade ${lo}` : `Grades ${lo}–${hi}`);

/** The grades a topic's questions cover at a tier, from the easiest level to the hardest; null outside GCSE. */
export function gradeRange(types: { id: string; levels: Level[] }[], tier: Tier): [number, number] | null {
  const gs = types.flatMap((t) => t.levels.map((l) => shownGrade(t.id, l, tier)).filter((g): g is number => g !== null));
  return gs.length ? [Math.min(...gs), Math.max(...gs)] : null;
}

/** KS3 and A-level: how hard a level is, in words. */
export const LEVEL_WORD: Partial<Record<Level, string>> = { foundational: 'Easier', core: 'Medium', stretch: 'Harder' };

/** The badge for a question: its grade at GCSE, otherwise Easier / Medium / Harder. */
export const questionBadge = (id: string, level: Level, tier: Tier) => {
  const g = shownGrade(id, level, tier);
  return g !== null ? `Grade ${g}` : (LEVEL_WORD[level] ?? null);
};

/**
 * Our own rough grade estimate for a GCSE paper score, as a share of the
 * marks. Real boundaries move every year and are set across all three papers;
 * these are round figures near recent typical values, for a sense of where a
 * student stands, and are always shown as a rough guide.
 */
export const ROUGH_BOUNDARIES: Partial<Record<Tier, [grade: number, percent: number][]>> = {
  F: [[5, 68], [4, 52], [3, 37], [2, 23], [1, 10]],
  H: [[9, 80], [8, 69], [7, 57], [6, 45], [5, 33], [4, 21], [3, 15]],
};

/** "Roughly grade 6" for a score, or null below grade 1 / 3, or outside GCSE. */
export function roughGrade(tier: Tier, percent: number): number | null {
  return ROUGH_BOUNDARIES[tier]?.find(([, p]) => percent >= p)?.[0] ?? null;
}
