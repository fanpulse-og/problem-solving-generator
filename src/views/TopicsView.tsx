import { useMemo, useState } from 'react';
import { CATALOG, subtopicsByStrand } from '../engine/topics';
import { STRANDS, levelsFor, type Strand, type Tier } from '../engine/types';
import { STAR_WORDS, percent, stars, tallyOf, type Progress } from '../progress';
import { Icon } from '../components/Icon';
import { LevelTabs, levelName } from '../components/LevelTabs';
import { strandClass } from '../components/strand';
import { gradeRange, gradeText } from '../engine/difficulty';

interface Props {
  tier: Tier;
  progress: Progress;
  onLevel: (tier: Tier) => void;
  /** Practise one topic (or a whole strand) with instant marking. */
  onPractise: (strand: Strand, subtopic?: string) => void;
  /** A printable worksheet on one topic. */
  onWorksheet: (strand: Strand, subtopic: string) => void;
}

const PROBLEM_LEVELS = ['foundational', 'core', 'stretch'] as const;

/** The grade filter's choices; Foundation stops at grade 5. */
const GRADE_CHOICES: { label: string; range: [number, number]; tiers: Tier[] }[] = [
  { label: 'Grades 1–3', range: [1, 3], tiers: ['F', 'H'] },
  { label: 'Grades 4–5', range: [4, 5], tiers: ['F', 'H'] },
  { label: 'Grades 6–7', range: [6, 7], tiers: ['H'] },
  { label: 'Grades 8–9', range: [8, 9], tiers: ['H'] },
];

/** A score as a word, for the bar's colour: needs work, getting there, or secure. */
const band = (pct: number) => (pct >= 80 ? 'good' : pct >= 50 ? 'ok' : 'low');

/**
 * Every topic at the chosen level, grouped by strand, with how the student has
 * done on it so far. Search matches topic names and the question types inside them.
 */
export function TopicsView({ tier, progress, onLevel, onPractise, onWorksheet }: Props) {
  const [query, setQuery] = useState('');
  const [grades, setGrades] = useState<[number, number] | null>(null);
  const choices = GRADE_CHOICES.filter((c) => c.tiers.includes(tier));
  // A choice from another level that this one doesn't have counts as "all grades".
  const want = grades && choices.some((c) => c.range[0] === grades[0]) ? grades : null;
  // In the specification's order: Number first.
  const strands = useMemo(() => ([...subtopicsByStrand(tier, [...PROBLEM_LEVELS]).entries()] as [Strand, string[]][]).sort((a, b) => STRANDS.indexOf(a[0]) - STRANDS.indexOf(b[0])), [tier]);
  const q = query.trim().toLowerCase();
  const typesOf = (strand: string, sub: string) => CATALOG.filter((t) => t.strand === strand && t.subtopic === sub && t.tiers.includes(tier) && levelsFor(t, tier).some((l) => l !== 'skill'));
  const rangeOf = (strand: string, sub: string) => gradeRange(typesOf(strand, sub).map((t) => ({ id: t.id, levels: levelsFor(t, tier).filter((l) => l !== 'skill') })), tier);
  const inGrades = (strand: string, sub: string) => {
    const r = want && rangeOf(strand, sub);
    return !want || (r !== null && r[0] <= want[1] && r[1] >= want[0]);
  };
  const shown = strands
    .map(([strand, subs]) => [strand, subs.filter((s) => inGrades(strand, s) && (!q || s.toLowerCase().includes(q) || strand.toLowerCase().includes(q) || typesOf(strand, s).some((t) => t.title.toLowerCase().includes(q))))] as [Strand, string[]])
    .filter(([, subs]) => subs.length > 0);

  return (
    <div className="page topics-page">
      <header className="page-head">
        <h1>
          <Icon name="topics" size={28} /> Topics
        </h1>
        <p>Pick a topic to practise with instant marking, or print a worksheet on it. Your scores are saved on this device, so you can see what to work on next.</p>
      </header>
      <LevelTabs tier={tier} onLevel={onLevel} />
      <label className="topic-search">
        <Icon name="search" size={18} />
        <span className="sr-only">Search topics</span>
        <span className="sr-only" id="topic-level">
          {levelName(tier)}
        </span>
        <input type="search" placeholder="Search topics, e.g. ratio" aria-describedby="topic-level" value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      {choices.length > 0 && (
        <div className="grade-filter" role="group" aria-label="Show topics by grade">
          <span>Grade:</span>
          <button type="button" aria-pressed={!want} onClick={() => setGrades(null)}>
            All
          </button>
          {choices.map((c) => (
            <button key={c.label} type="button" aria-pressed={want?.[0] === c.range[0]} onClick={() => setGrades(c.range)}>
              {c.label.replace('Grades ', '')}
            </button>
          ))}
        </div>
      )}
      {shown.length === 0 && <p className="empty-note">{q ? `No topics match “${query}”. Try a shorter word.` : 'No topics at these grades yet.'}</p>}
      {shown.map(([strand, subs]) => (
        <section key={strand} className={`strand-block ${strandClass(strand)}`} aria-labelledby={`strand-${strand}`}>
          <div className="strand-head">
            <h2 id={`strand-${strand}`}>{strand}</h2>
            <button type="button" className="link" onClick={() => onPractise(strand)}>
              Mixed {strand} practice <Icon name="arrow" size={16} />
            </button>
          </div>
          <ul className="topic-grid">
            {subs.map((sub) => {
              const types = typesOf(strand, sub);
              const tally = tallyOf(progress, types.map((t) => t.id));
              const pct = tally ? percent(tally) : null;
              const range = rangeOf(strand, sub);
              return (
                <li key={sub} className="topic-card">
                  <h3>{sub}</h3>
                  {range && <span className="grade-badge">{gradeText(range)}</span>}
                  <p className="topic-types">{types.map((t) => t.title).join(' · ')}</p>
                  {pct === null ? (
                    <p className="topic-score none">Not tried yet</p>
                  ) : (
                    <div className={`topic-score ${band(pct)}`}>
                      <span className="stars" role="img" aria-label={`${stars(tally)} of 3 stars: ${STAR_WORDS[stars(tally)]}`}>
                        {[1, 2, 3].map((i) => (
                          <span key={i} className={i <= stars(tally) ? 'on' : ''} aria-hidden="true">
                            ★
                          </span>
                        ))}
                      </span>
                      <span className="topic-bar" role="img" aria-label={`${pct}% right`}>
                        <span style={{ width: `${Math.max(pct, 3)}%` }} />
                      </span>
                      <span>
                        {pct}% · {tally!.right}/{tally!.total} parts
                      </span>
                    </div>
                  )}
                  <div className="topic-actions">
                    <button type="button" className="primary" onClick={() => onPractise(strand, sub)} aria-label={`Practise ${sub}`}>
                      Practise
                    </button>
                    <button type="button" onClick={() => onWorksheet(strand, sub)} aria-label={`Worksheet on ${sub}`}>
                      <Icon name="print" size={16} /> Worksheet
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
