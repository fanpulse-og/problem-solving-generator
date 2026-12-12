import { CATALOG, subtopicsByStrand } from '../engine/topics';
import { GRADE } from '../engine/difficulty';
import { STRANDS, levelsFor, type Strand, type Tier } from '../engine/types';
import { useState } from 'react';
import { packProgress, percent, streak, tallyOf, unpackProgress, type Progress } from '../progress';
import { Icon } from '../components/Icon';
import { LevelTabs, levelName } from '../components/LevelTabs';
import { strandClass } from '../components/strand';

interface Props {
  tier: Tier;
  progress: Progress;
  onLevel: (tier: Tier) => void;
  onGo: (view: 'topics') => void;
  /** Practise one topic. */
  onPractise: (strand: Strand, subtopic: string) => void;
  /** Practise several topics in one set (the weakest ones). */
  onPractiseMany: (topics: [Strand, string][]) => void;
  /** Add progress carried from another device by a link. */
  onCarry: (carried: Progress) => void;
}

/** Progress carried in this page's address (#/progress?carry=…), read once when the page opens. */
const carriedIn = () => {
  const code = new URLSearchParams(location.hash.split('?')[1] ?? '').get('carry');
  return code ? unpackProgress(code) : null;
};

const PROBLEM_LEVELS = ['foundational', 'core', 'stretch'] as const;
/** Fewest parts answered before a topic or grade band counts as "secure". */
const ENOUGH = 6;
const BANDS: { label: string; lo: number; hi: number }[] = [
  { label: 'Grades 1–3', lo: 1, hi: 3 },
  { label: 'Grades 4–5', lo: 4, hi: 5 },
  { label: 'Grades 6–7', lo: 6, hi: 7 },
  { label: 'Grades 8–9', lo: 8, hi: 9 },
];

type Status = 'good' | 'ok' | 'low' | 'none';
const STATUS_WORD: Record<Status, string> = { good: 'Secure', ok: 'Getting there', low: 'Work on this', none: 'Not tried' };
const statusOf = (t: { right: number; total: number } | null): Status => (!t ? 'none' : percent(t) >= 80 ? 'good' : percent(t) >= 50 ? 'ok' : 'low');

interface Topic {
  strand: Strand;
  sub: string;
  ids: string[];
  tally: { right: number; total: number } | null;
}

/**
 * The student's progress at one level, from the practice history kept in this
 * browser: what to work on next, a red-amber-green checklist of every topic,
 * and (at GCSE) roughly which grades they are secure at. No account needed.
 */
export function ProgressView({ tier, progress, onLevel, onGo, onPractise, onPractiseMany, onCarry }: Props) {
  const [carried, setCarried] = useState(carriedIn);
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  const carriedParts = carried ? Object.values(carried.types).reduce((n, t) => n + t.total, 0) : 0;
  const copyLink = async () => {
    const link = `${location.origin}${location.pathname}#/progress?carry=${packProgress(progress)}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied('yes');
    } catch {
      setCopied('no');
      window.prompt('Copy this link, then open it on your other device:', link);
    }
  };
  const strands = ([...subtopicsByStrand(tier, [...PROBLEM_LEVELS]).entries()] as [Strand, string[]][]).sort((a, b) => STRANDS.indexOf(a[0]) - STRANDS.indexOf(b[0]));
  const typesAt = CATALOG.filter((t) => t.tiers.includes(tier) && levelsFor(t, tier).some((l) => l !== 'skill'));
  const topics: Topic[] = strands.flatMap(([strand, subs]) =>
    subs.map((sub) => {
      const ids = typesAt.filter((t) => t.strand === strand && t.subtopic === sub).map((t) => t.id);
      return { strand, sub, ids, tally: tallyOf(progress, ids) };
    }),
  );
  const tried = topics.filter((t) => t.tally);
  const all = tallyOf(progress, typesAt.map((t) => t.id));
  const weakest = [...tried]
    .filter((t) => percent(t.tally!) < 80)
    .sort((a, b) => percent(a.tally!) - percent(b.tally!) || b.tally!.total - a.tally!.total)
    .slice(0, 3);
  const strongest = [...tried]
    .filter((t) => t.tally!.total >= ENOUGH && percent(t.tally!) >= 80)
    .sort((a, b) => percent(b.tally!) - percent(a.tally!) || b.tally!.total - a.tally!.total)
    .slice(0, 3);

  // GCSE only: how well each band of grades is going, by each question type's usual grade.
  const gcse = tier === 'F' || tier === 'H';
  const bands = gcse
    ? BANDS.filter((b) => tier === 'H' || b.hi <= 5).map((b) => {
        const ids = typesAt.filter((t) => {
          const g = Math.min(tier === 'F' ? 5 : 9, Math.round(GRADE[t.id] ?? 5));
          return g >= b.lo && g <= b.hi;
        });
        return { ...b, tally: tallyOf(progress, ids.map((t) => t.id)) };
      })
    : [];
  const secureTo = (() => {
    let upTo: number | null = null;
    for (const b of bands) {
      if (!b.tally || b.tally.total < ENOUGH) continue;
      if (percent(b.tally) < 70) break;
      upTo = b.hi;
    }
    return upTo;
  })();

  return (
    <div className="page progress-page">
      <header className="page-head">
        <h1>
          <Icon name="topics" size={28} /> My progress
        </h1>
        <p>Built from the questions you have answered on this device. Nothing is sent anywhere, and you don’t need an account.</p>
      </header>
      <LevelTabs tier={tier} onLevel={onLevel} />

      {carried && (
        <section className="progress-carry" aria-live="polite">
          <p>
            <strong>This link carries progress from another device</strong> ({carriedParts} parts answered). Add it to this device? For each kind of question, the more recent record is kept.
          </p>
          <button
            type="button"
            className="primary"
            onClick={() => {
              onCarry(carried);
              setCarried(null);
            }}
          >
            Add it to this device
          </button>{' '}
          <button type="button" onClick={() => setCarried(null)}>
            No thanks
          </button>
        </section>
      )}

      {!all ? (
        <section className="progress-empty">
          <p>You haven’t answered any {levelName(tier)} questions on this device yet. Practise a few topics and your progress will appear here.</p>
          <button type="button" className="primary" onClick={() => onGo('topics')}>
            Choose a topic
          </button>
        </section>
      ) : (
        <>
          <section className="progress-summary" aria-label="Summary">
            <p>
              <strong>{percent(all)}%</strong>
              <span>of {all.total} parts right</span>
            </p>
            <p>
              <strong>
                {tried.length} of {topics.length}
              </strong>
              <span>topics tried</span>
            </p>
            <p>
              <strong>{streak(progress)}</strong>
              <span>day streak</span>
            </p>
          </section>

          {weakest.length > 0 && (
            <section className="progress-next" aria-labelledby="next-h">
              <h2 id="next-h">Work on these next</h2>
              <ul>
                {weakest.map((t) => (
                  <li key={t.sub}>
                    {t.sub} <span className="muted">· {percent(t.tally!)}% right</span>
                  </li>
                ))}
              </ul>
              <button type="button" className="primary" onClick={() => onPractiseMany(weakest.map((t) => [t.strand, t.sub]))}>
                Practise {weakest.length === 1 ? 'this topic' : `your weakest ${weakest.length}`}
              </button>
            </section>
          )}

          {strongest.length > 0 && (
            <section className="progress-strong" aria-labelledby="strong-h">
              <h2 id="strong-h">Your strongest topics</h2>
              <p>{strongest.map((t) => `${t.sub} (${percent(t.tally!)}%)`).join(' · ')}</p>
            </section>
          )}

          {bands.length > 0 && (
            <section className="progress-grades" aria-labelledby="grades-h">
              <h2 id="grades-h">By grade</h2>
              <p>
                {secureTo !== null
                  ? `You’re secure up to about grade ${secureTo}: at least 7 in 10 parts right on questions up to that grade.`
                  : 'Answer more questions to see which grades you are secure at.'}
              </p>
              <ul>
                {bands.map((b) => (
                  <li key={b.label} className={`band-${b.tally && b.tally.total >= ENOUGH ? statusOf(b.tally) : 'none'}`}>
                    <span>{b.label}</span>
                    <span className="topic-bar" role="img" aria-label={b.tally ? `${percent(b.tally)}% right` : 'not tried'}>
                      <span style={{ width: `${b.tally ? Math.max(percent(b.tally), 3) : 0}%` }} />
                    </span>
                    <span className="muted">{b.tally ? `${percent(b.tally)}% · ${b.tally.total} parts` : 'Not tried'}</span>
                  </li>
                ))}
              </ul>
              <p className="small muted">Grades are a rough guide, from where each kind of question usually appears on exam papers.</p>
            </section>
          )}
        </>
      )}

      {all && (
        <section className="progress-move" aria-labelledby="move-h">
          <h2 id="move-h">Carry on on another device</h2>
          <p>Your progress lives in this browser. To take it to your phone or another computer, copy this link and open it there. It holds only your scores, not your name.</p>
          <button type="button" onClick={copyLink}>
            Copy a link to my progress
          </button>
          {copied === 'yes' && <span className="muted" role="status"> Copied. Open it on your other device.</span>}
        </section>
      )}

      <h2 className="checklist-head">Checklist: every {levelName(tier)} topic</h2>
      <p className="checklist-key">
        {(['good', 'ok', 'low', 'none'] as Status[]).map((s) => (
          <span key={s} className={`rag rag-${s}`}>
            {STATUS_WORD[s]}
          </span>
        ))}
      </p>
      {strands.map(([strand]) => (
        <section key={strand} className={`strand-block ${strandClass(strand)}`} aria-labelledby={`chk-${strand}`}>
          <h3 id={`chk-${strand}`}>{strand}</h3>
          <ul className="checklist">
            {topics
              .filter((t) => t.strand === strand)
              .map((t) => {
                const s = statusOf(t.tally);
                return (
                  <li key={t.sub}>
                    <span className={`rag rag-${s}`}>{STATUS_WORD[s]}</span>
                    <span className="checklist-topic">{t.sub}</span>
                    <span className="muted">{t.tally ? `${percent(t.tally)}%` : ''}</span>
                    <button type="button" onClick={() => onPractise(t.strand, t.sub)} aria-label={`Practise ${t.sub}`}>
                      Practise
                    </button>
                  </li>
                );
              })}
          </ul>
        </section>
      ))}
    </div>
  );
}
