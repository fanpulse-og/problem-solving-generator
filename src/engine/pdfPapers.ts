import { PAPER_LEVELS, type MockSpec, type PaperLevel } from './mock';
import { problemTopics } from './topics';
import type { Strand, Tier } from './types';

/**
 * The papers published as PDFs (a question paper and a separate mark scheme
 * each). The list is fixed, so the Papers page can show it without the
 * question generators; the PDFs themselves are made when the site is built
 * (scripts/build-pdfs.tsx) and the marks, pages and time of each are in
 * /pdf/index.json.
 */
export interface PdfPaper {
  /** Path under /pdf/ without the extension, e.g. "gcse-higher/set-a-paper-1". */
  slug: string;
  tier: Tier;
  kind: 'mock' | 'topic';
  /** e.g. "GCSE Higher · Set A · Paper 1 (non-calculator)" or "GCSE Higher · Venn diagrams". */
  title: string;
  /** For a full paper: its set letter and specification. */
  set?: string;
  spec?: MockSpec;
  /** For a topic paper. */
  strand?: Strand;
  topic?: string;
}

/** Sets of full papers per level. Lettered, so they aren't confused with the numbered sets online. */
export const PDF_SETS: Record<Tier, string[]> = { KS3: ['A', 'B'], F: ['A', 'B', 'C'], H: ['A', 'B', 'C'], Y12: ['A', 'B'], Y13: ['A', 'B'] };

/** Where a level's PDFs live. */
export const PDF_FOLDER: Record<Tier, string> = { KS3: 'ks3', F: 'gcse-foundation', H: 'gcse-higher', Y12: 'as-level', Y13: 'a-level' };

/** Marks a topic paper aims for (it may go a few over to finish on a whole question). */
export const topicTarget = (tier: Tier) => (tier === 'Y12' || tier === 'Y13' ? 40 : 30);

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const calcWord = (level: PaperLevel, spec: MockSpec) => (level.tier === 'KS3' || level.tier === 'F' || level.tier === 'H' ? ` (${spec.calc === 'calc' ? 'calculator' : 'non-calculator'})` : '');

export function mockPdfs(tier: Tier): PdfPaper[] {
  const level = PAPER_LEVELS.find((l) => l.tier === tier);
  if (!level) return [];
  return PDF_SETS[tier].flatMap((set) =>
    level.papers.map((spec) => ({
      slug: `${PDF_FOLDER[tier]}/set-${set.toLowerCase()}-${slugify(spec.label.split(':')[0])}`,
      tier,
      kind: 'mock' as const,
      title: `${level.name} · Set ${set} · ${spec.label}${calcWord(level, spec)}`,
      set,
      spec,
    })),
  );
}

export function topicPdfs(tier: Tier): PdfPaper[] {
  const level = PAPER_LEVELS.find((l) => l.tier === tier);
  const topics = problemTopics(tier);
  // A topic name used in two strands (e.g. Measures, time & money) names its strand too.
  const twice = (sub: string) => topics.filter((t) => t.sub === sub).length > 1;
  return topics.map(({ strand, sub }) => ({
    slug: `${PDF_FOLDER[tier]}/topic-${slugify(sub)}${twice(sub) ? `-${slugify(strand)}` : ''}`,
    tier,
    kind: 'topic' as const,
    title: `${level?.name ?? tier} · ${sub}${twice(sub) ? ` (${strand})` : ''}`,
    strand,
    topic: sub,
  }));
}

export const allPdfs = (): PdfPaper[] => PAPER_LEVELS.flatMap((l) => [...mockPdfs(l.tier), ...topicPdfs(l.tier)]);

export const pdfHref = (p: PdfPaper, part: 'paper' | 'mark-scheme') => `pdf/${p.slug}${part === 'paper' ? '' : '-mark-scheme'}.pdf`;

/** What the build records about each PDF (in /pdf/index.json, by slug). */
export interface PdfInfo {
  marks: number;
  minutes: number;
  questions: number;
  pages: number;
  calc: 'calc' | 'non-calc';
}
