import { useEffect, useState } from 'react';
import { PAPER_LEVELS, PAPER_SETS, isNewMock, nextMock, paperLevel, paperTitle, releasedMocks, type MockSpec } from '../engine/mock';
import { PDF_SETS, mockPdfs, pdfHref, topicPdfs, type PdfInfo, type PdfPaper } from '../engine/pdfPapers';
import { STRANDS, type Strand, type Tier } from '../engine/types';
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

/** Marks, time and pages of each PDF, written when the site is built; null until loaded or if missing. */
function usePdfInfo(): Record<string, PdfInfo> | null {
  const [info, setInfo] = useState<Record<string, PdfInfo> | null>(null);
  useEffect(() => {
    let live = true;
    fetch('pdf/index.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && setInfo(j))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  return info;
}

function PdfLinks({ p }: { p: PdfPaper }) {
  return (
    <div className="paper-actions">
      <a className="button-link primary" href={pdfHref(p, 'paper')} target="_blank" rel="noopener" aria-label={`Paper (PDF): ${p.title}`}>
        <Icon name="download" size={16} /> Paper
      </a>
      <a className="button-link" href={pdfHref(p, 'mark-scheme')} target="_blank" rel="noopener" aria-label={`Mark scheme (PDF): ${p.title}`}>
        <Icon name="download" size={16} /> Mark scheme
      </a>
    </div>
  );
}

function PdfMeta({ i, calc }: { i?: PdfInfo; calc?: 'calc' | 'non-calc' }) {
  const c = calc ?? i?.calc;
  return (
    <span className="paper-meta">
      {c && (
        <span className={`calc-badge ${c}`}>
          <Icon name={c === 'calc' ? 'calc' : 'nocalc'} size={14} />
          {c === 'calc' ? 'Calculator' : 'No calculator'}
        </span>
      )}
      {i && <span>{i.marks} marks</span>}
      {i && (
        <span>
          <Icon name="clock" size={14} /> {duration(i.minutes)}
        </span>
      )}
      {i && <span>{i.pages} pages</span>}
    </span>
  );
}

/** Ready-made PDFs for the level: full papers in lettered sets, and a paper on each topic. */
function PdfPapers({ tier }: { tier: Tier }) {
  const info = usePdfInfo();
  const mocks = mockPdfs(tier);
  const topics = topicPdfs(tier);
  const strands = STRANDS.filter((s) => topics.some((t) => t.strand === s));
  return (
    <>
      <p className="pdf-intro">Ready to print or save: every paper comes with a separate mark scheme. The questions are fixed, so a class can all sit the same one.</p>
      <h2 className="pdf-h">Full papers</h2>
      <div className="set-grid">
        {PDF_SETS[tier].map((set) => (
          <section key={set} className="set-card pdf-set" aria-labelledby={`pdf-set-${set}`}>
            <h2 id={`pdf-set-${set}`}>Set {set}</h2>
            <ul>
              {mocks
                .filter((p) => p.set === set)
                .map((p) => (
                  <li key={p.slug} className="paper-row">
                    <div className="paper-info">
                      <strong>{p.spec!.label}</strong>
                      <PdfMeta i={info?.[p.slug]} calc={p.spec!.calc === 'calc' ? 'calc' : 'non-calc'} />
                    </div>
                    <PdfLinks p={p} />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
      <h2 className="pdf-h">Topic papers</h2>
      <p className="pdf-intro">About {tier === 'Y12' || tier === 'Y13' ? 40 : 30} marks on one topic, from short warm-up questions to harder problems. A calculator is allowed.</p>
      {strands.map((s: Strand) => (
        <section key={s} className="pdf-strand" aria-labelledby={`pdf-${s}`}>
          <h3 id={`pdf-${s}`}>{s}</h3>
          <ul className="pdf-topics">
            {topics
              .filter((t) => t.strand === s)
              .map((p) => (
                <li key={p.slug} className="paper-row">
                  <div className="paper-info">
                    <strong>{p.topic}</strong>
                    <PdfMeta i={info?.[p.slug]} />
                  </div>
                  <PdfLinks p={p} />
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}

const dateText = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

/** This year's monthly mock papers: the released ones, newest first, and when the next one is out. */
function MockPapers({ level, best, onOpen }: { level: ReturnType<typeof paperLevel>; best: Map<string, number>; onOpen: Props['onOpen'] }) {
  const mocks = releasedMocks();
  const next = nextMock();
  if (!mocks.length && !next) return null;
  return (
    <section className="mock-block" aria-labelledby="mocks-h">
      <h2 id="mocks-h">Mock papers for summer 2027</h2>
      <p>
        A new full set of mock papers every month until the summer exams, the same for everyone.
        {next ? ` Next: the ${next.name}, out on ${dateText(next.date)}.` : ''}
      </p>
      <div className="set-grid">
        {mocks.map((r) => (
          <section key={r.set} className={`set-card mock-card${isNewMock(r) ? ' is-new' : ''}`} aria-labelledby={`mock-${r.set}`}>
            <h3 id={`mock-${r.set}`}>
              {r.name} {isNewMock(r) && <span className="new-badge">New</span>}
            </h3>
            <p className="mock-date">Out {dateText(r.date)}</p>
            <ul>
              {level.papers.map((spec) => {
                const title = paperTitle(level, spec, r.set);
                return <PaperRow key={spec.id} spec={spec} title={title} best={best.get(title) ?? null} onOpen={(mode) => onOpen(spec, r.set, mode)} />;
              })}
            </ul>
          </section>
        ))}
      </div>
    </section>
  );
}

/**
 * Full practice papers for each level, in the format of the real exam. The
 * numbered sets never change, so a teacher can set "Set 2, Paper 1" and every
 * student gets the same questions; a random paper is new every time.
 */
export function PapersView({ tier, progress, onLevel, onOpen }: Props) {
  const level = paperLevel(tier);
  const [mode, setMode] = useState<'online' | 'pdf'>('online');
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
        <p>Papers in the exam format, with mark schemes. Sit one online with a timer, or download a ready-made PDF to print.</p>
      </header>
      <LevelTabs tier={level.tier} levels={PAPER_LEVELS.map((l) => ({ tier: l.tier, label: SHORT[l.tier] }))} onLevel={onLevel} />
      <p className="papers-exam">{level.exam}</p>
      <div className="mode-switch" role="tablist" aria-label="Paper format">
        <button type="button" role="tab" aria-selected={mode === 'online'} className={mode === 'online' ? 'on' : ''} onClick={() => setMode('online')}>
          <Icon name="play" size={16} /> Online papers
        </button>
        <button type="button" role="tab" aria-selected={mode === 'pdf'} className={mode === 'pdf' ? 'on' : ''} onClick={() => setMode('pdf')}>
          <Icon name="download" size={16} /> PDF papers
        </button>
      </div>
      {mode === 'pdf' ? (
        <PdfPapers tier={level.tier} />
      ) : (
      <>
      <MockPapers level={level} best={best} onOpen={onOpen} />
      <p className="pdf-intro">Each numbered set stays the same, so your teacher can set “Set 2, Paper 1” and everyone gets the same paper.</p>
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
      </>
      )}
    </div>
  );
}
