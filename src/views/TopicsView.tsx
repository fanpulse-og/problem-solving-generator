import { useMemo, useState } from 'react';
import { CATALOG, subtopicsByStrand } from '../engine/topics';
import { STRANDS, levelsFor, type Strand, type Tier } from '../engine/types';
import { STAR_WORDS, percent, stars, tallyOf, type Progress } from '../progress';
import { Icon } from '../components/Icon';
import { LevelTabs, levelName } from '../components/LevelTabs';
import { strandClass } from '../components/strand';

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

/** A score as a word, for the bar's colour: needs work, getting there, or secure. */
const band = (pct: number) => (pct >= 80 ? 'good' : pct >= 50 ? 'ok' : 'low');

/**
 * Every topic at the chosen level, grouped by strand, with how the student has
 * done on it so far. Search matches topic names and the question types inside them.
 */
export function TopicsView({ tier, progress, onLevel, onPractise, onWorksheet }: Props) {
  const [query, setQuery] = useState('');
  // In the specification's order: Number first.
  const strands = useMemo(() => ([...subtopicsByStrand(tier, [...PROBLEM_LEVELS]).entries()] as [Strand, string[]][]).sort((a, b) => STRANDS.indexOf(a[0]) - STRANDS.indexOf(b[0])), [tier]);
  const q = query.trim().toLowerCase();
  const typesOf = (strand: string, sub: string) => CATALOG.filter((t) => t.strand === strand && t.subtopic === sub && t.tiers.includes(tier) && levelsFor(t, tier).some((l) => l !== 'skill'));
  const shown = strands
    .map(([strand, subs]) => [strand, subs.filter((s) => !q || s.toLowerCase().includes(q) || strand.toLowerCase().includes(q) || typesOf(strand, s).some((t) => t.title.toLowerCase().includes(q)))] as [Strand, string[]])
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
      {shown.length === 0 && <p className="empty-note">No topics match “{query}”. Try a shorter word.</p>}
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
              return (
                <li key={sub} className="topic-card">
                  <h3>{sub}</h3>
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
