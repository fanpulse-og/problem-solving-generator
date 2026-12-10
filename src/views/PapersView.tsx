import { PAPER_LEVELS, PAPER_SETS, paperLevel, paperTitle, type MockSpec } from '../engine/mock';
import type { Tier } from '../engine/types';
import type { Progress } from '../progress';
import { Icon } from '../components/Icon';
import { LevelTabs } from '../components/LevelTabs';

interface Props {
  tier: Tier;
  progress: Progress;
  onLevel: (tier: Tier) => void;
  /** Open a paper (a numbered set, or null for a new random one) to sit online or to print. */
  onOpen: (spec: MockSpec, set: number | null, mode: 'online' | 'print') => void;
}

/** Short names for the level buttons; the full name is in the description below them. */
const SHORT: Record<Tier, string> = { KS3: 'KS3', F: 'Foundation', H: 'Higher', Y12: 'AS', Y13: 'A-level' };

export const duration = (minutes: number) => `${minutes >= 60 ? `${Math.floor(minutes / 60)} h` : ''}${minutes % 60 ? ` ${minutes % 60} min` : ''}`.trim();

function PaperRow({ spec, title, best, onOpen }: { spec: MockSpec; title: string; best: number | null; onOpen: (mode: 'online' | 'print') => void }) {
  return (
    <li className="paper-row">
      <div className="paper-info">
        <strong>{spec.label}</strong>
        <span className="paper-meta">
          <span className={`calc-badge ${spec.calc}`}>
            <Icon name={spec.calc === 'calc' ? 'calc' : 'nocalc'} size={14} />
            {spec.calc === 'calc' ? 'Calculator' : 'No calculator'}
          </span>
          <span>{spec.marks} marks</span>
          <span>
            <Icon name="clock" size={14} /> {duration(spec.minutes)}
          </span>
          {best !== null && <span className="done-badge">Done · {best}%</span>}
        </span>
      </div>
      <div className="paper-actions">
        <button type="button" className="primary" onClick={() => onOpen('online')} aria-label={`Start online: ${title}`}>
          <Icon name="play" size={16} /> Start
        </button>
        <button type="button" onClick={() => onOpen('print')} aria-label={`Print: ${title}`}>
          <Icon name="print" size={16} /> Print
        </button>
      </div>
    </li>
  );
}

/**
 * Full practice papers for each level, in the format of the real exam. The
 * numbered sets never change, so a teacher can set "Set 2, Paper 1" and every
 * student gets the same questions; a random paper is new every time.
 */
export function PapersView({ tier, progress, onLevel, onOpen }: Props) {
  const level = paperLevel(tier);
  // The best score on each paper sat online, by title.
  const best = new Map<string, number>();
  for (const s of progress.sessions) {
    const pct = s.total ? Math.round((100 * s.right) / s.total) : 0;
    best.set(s.title, Math.max(best.get(s.title) ?? 0, pct));
  }
  return (
    <div className="page papers-page">
      <header className="page-head">
        <h1>
          <Icon name="papers" size={28} /> Practice papers
        </h1>
        <p>Full-length papers in the exam format, with a mark scheme. Sit one online with a timer, or print it. Each numbered set stays the same, so your teacher can set “Set 2, Paper 1” and everyone gets the same paper.</p>
      </header>
      <LevelTabs tier={level.tier} levels={PAPER_LEVELS.map((l) => ({ tier: l.tier, label: SHORT[l.tier] }))} onLevel={onLevel} />
      <p className="papers-exam">{level.exam}</p>
      <div className="set-grid">
        {Array.from({ length: PAPER_SETS }, (_, i) => i + 1).map((set) => (
          <section key={set} className="set-card" aria-labelledby={`set-${set}`}>
            <h2 id={`set-${set}`}>Set {set}</h2>
            <ul>
              {level.papers.map((spec) => {
                const title = paperTitle(level, spec, set);
                return <PaperRow key={spec.id} spec={spec} title={title} best={best.get(title) ?? null} onOpen={(mode) => onOpen(spec, set, mode)} />;
              })}
            </ul>
          </section>
        ))}
        <section className="set-card random-card" aria-labelledby="set-random">
          <h2 id="set-random">
            <Icon name="shuffle" size={20} /> Random paper
          </h2>
          <p>A brand-new paper every time, for extra practice.</p>
          <ul>
            {level.papers.map((spec) => (
              <PaperRow key={spec.id} spec={spec} title={paperTitle(level, spec, null)} best={null} onOpen={(mode) => onOpen(spec, null, mode)} />
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
