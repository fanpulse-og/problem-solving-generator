// Topic lists from the template catalog. Kept apart from registry.ts so the home page
// and filters work without loading the generators (src/bank.ts loads those).
import catalog from './catalog.json';
import type { SetOptions } from './generate';
import { STRANDS, isALevel, levelsFor, type Level, type Strand, type Template, type Tier } from './types';

/** What the catalog keeps about each template. */
export type TemplateInfo = Pick<Template, 'id' | 'title' | 'strand' | 'subtopic' | 'tiers' | 'levels' | 'levelsByTier'>;

export const catalogFrom = (ts: Template[]): TemplateInfo[] =>
  ts.map(({ id, title, strand, subtopic, tiers, levels, levelsByTier }) => ({ id, title, strand, subtopic, tiers, levels, ...(levelsByTier ? { levelsByTier } : {}) }));

/** Every template, in registry order (strand, sub-topic, title). */
export const CATALOG = catalog as TemplateInfo[];

/** Sub-topics in each strand; with a tier, only those offered at that tier (and, with levels, at those levels). */
export function subtopicsByStrand(tier?: Tier, levels?: Level[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const t of CATALOG) {
    if (tier && !t.tiers.includes(tier)) continue;
    // With levels, only sub-topics that have questions at one of them (e.g. skill-only topics need Skill ticked).
    if (tier && levels && levels.length && !levelsFor(t, tier).some((l) => levels.includes(l))) continue;
    const list = m.get(t.strand) ?? [];
    if (!list.includes(t.subtopic)) list.push(t.subtopic);
    m.set(t.strand, list);
  }
  return m;
}

/** Sub-topics that were renamed or split: old links and saved sets map to the new names. */
const RENAMED: Record<string, string[]> = {
  'Grouped data & histograms': ['Grouped data', 'Histograms', 'Cumulative frequency & box plots'],
  'Tree diagrams & Venn diagrams': ['Tree diagrams', 'Venn diagrams'],
};

export function currentSubtopics(list: string[]): string[] {
  return [...new Set(list.flatMap((s) => RENAMED[s] ?? [s]))];
}

/** Change tier, keeping only the strands and sub-topics still offered. */
export function withTier(o: SetOptions, tier: Tier): SetOptions {
  const subs = subtopicsByStrand(tier);
  const strands = o.strands.filter((s) => (subs.get(s) ?? []).length > 0);
  const offered = strands.flatMap((s) => subs.get(s) ?? []);
  // A strand whose picked sub-topics all disappear falls back to the whole strand.
  return { ...o, tier, strands, subtopics: o.subtopics.filter((x) => offered.includes(x)), calc: isALevel(tier) ? 'any' : o.calc };
}

/** The problem-solving topics at a tier, in specification order, each with its question types (not skill drills). */
export function problemTopics(tier: Tier): { strand: Strand; sub: string; ids: string[] }[] {
  const out: { strand: Strand; sub: string; ids: string[] }[] = [];
  const strands = [...subtopicsByStrand(tier, ['foundational', 'core', 'stretch']).entries()].sort((a, b) => STRANDS.indexOf(a[0] as Strand) - STRANDS.indexOf(b[0] as Strand));
  for (const [strand, subs] of strands)
    for (const sub of subs) {
      const ids = CATALOG.filter((t) => t.strand === strand && t.subtopic === sub && t.tiers.includes(tier) && levelsFor(t, tier).some((l) => l !== 'skill')).map((t) => t.id);
      if (ids.length) out.push({ strand: strand as Strand, sub, ids });
    }
  return out;
}
