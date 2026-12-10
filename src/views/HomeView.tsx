import { CATALOG, subtopicsByStrand } from '../engine/topics';
import { levelsFor, type Strand, type Tier } from '../engine/types';
import { percent, tallyOf, type Progress } from '../progress';
import { tuitionHref } from '../components/Tuition';
import { Icon, type IconName } from '../components/Icon';
import { LevelTabs, levelName } from '../components/LevelTabs';
import { strandClass } from '../components/strand';

type Place = 'topics' | 'papers' | 'build' | 'bank' | 'board' | 'worksheet';

interface Props {
  tier: Tier;
  progress: Progress;
  onLevel: (tier: Tier) => void;
  /** A mixed set at the chosen level, in practice mode. */
  onQuickPractice: () => void;
  onGo: (place: Place) => void;
  onPractiseTopic: (strand: Strand, subtopic: string) => void;
  onClearProgress: () => void;
}

const PROBLEM = (t: (typeof CATALOG)[number], tier: Tier) => t.tiers.includes(tier) && levelsFor(t, tier).some((l) => l !== 'skill');

/** Topics at this level with a score below 70%, weakest first (at least two parts tried). */
function toWorkOn(progress: Progress, tier: Tier) {
  const out: { strand: Strand; sub: string; pct: number }[] = [];
  for (const [strand, subs] of subtopicsByStrand(tier)) {
    for (const sub of subs) {
      const ids = CATALOG.filter((t) => t.strand === strand && t.subtopic === sub && PROBLEM(t, tier)).map((t) => t.id);
      const tally = tallyOf(progress, ids);
      if (tally && tally.total >= 2 && percent(tally) < 70) out.push({ strand: strand as Strand, sub, pct: percent(tally) });
    }
  }
  return out.sort((a, b) => a.pct - b.pct).slice(0, 4);
}

const when = (iso: string) => {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? `${days} days ago` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

function Tile({ icon, title, text, action, onClick, tone }: { icon: IconName; title: string; text: string; action: string; onClick: () => void; tone: string }) {
  return (
    <button type="button" className={`tile ${tone}`} onClick={onClick}>
      <span className="tile-icon">
        <Icon name={icon} size={26} />
      </span>
      <span className="tile-title">{title}</span>
      <span className="tile-text">{text}</span>
      <span className="tile-go">
        {action} <Icon name="arrow" size={16} />
      </span>
    </button>
  );
}

export function HomeView({ tier, progress, onLevel, onQuickPractice, onGo, onPractiseTopic, onClearProgress }: Props) {
  const topics = [...subtopicsByStrand(tier).values()].reduce((n, s) => n + s.length, 0);
  const weak = toWorkOn(progress, tier);
  const recent = progress.sessions.slice(0, 4);
  const types = CATALOG.filter((t) => PROBLEM(t, tier)).length;
  return (
    <div className="home">
      <section className="hero">
        <p className="kicker">Free · No sign-up · Edexcel-style</p>
        <h1>Exam-style maths practice, marked as you go</h1>
        <p className="tagline">Questions like the real exam, a new set of numbers every time, and a worked solution for every answer.</p>
        <p className="level-prompt">I’m studying:</p>
        <LevelTabs tier={tier} onLevel={onLevel} big />
      </section>

      <section className="tiles" aria-label="What do you want to do?">
        <Tile icon="practise" tone="tone-blue" title="Quick practice" text={`A mixed set of ${levelName(tier)} questions. Type your answers and see straight away if you’re right.`} action="Start now" onClick={onQuickPractice} />
        <Tile icon="topics" tone="tone-green" title="Revise a topic" text={`${topics} topics and ${types} question types. See your score on each one.`} action="Choose a topic" onClick={() => onGo('topics')} />
        <Tile icon="papers" tone="tone-purple" title="Practice papers" text="Full papers in the exam format. Sit one online with a timer, or print it with the mark scheme." action="See the papers" onClick={() => onGo('papers')} />
      </section>

      <section className="progress-panel" aria-labelledby="progress-h">
        <div className="progress-head">
          <h2 id="progress-h">
            <Icon name="chart" size={22} /> Your progress
          </h2>
          {recent.length > 0 && (
            <button
              type="button"
              className="link small"
              onClick={() => {
                if (window.confirm('Clear all your scores on this device? This cannot be undone.')) onClearProgress();
              }}
            >
              Clear my scores
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <p className="progress-empty">Practise any set and your scores show up here, with the topics to work on next. They’re saved on this device only: no account needed.</p>
        ) : (
          <div className="progress-grid">
            <div>
              <h3>Recent practice</h3>
              <ul className="recent">
                {recent.map((s) => {
                  const pct = s.total ? Math.round((100 * s.right) / s.total) : 0;
                  return (
                    <li key={s.at}>
                      <span className="recent-title">{s.title}</span>
                      <span className="recent-when">{when(s.at)}</span>
                      <span className={`pill ${pct >= 80 ? 'good' : pct >= 50 ? 'ok' : 'low'}`}>{pct}%</span>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h3>
                <Icon name="target" size={18} /> Topics to work on
              </h3>
              {weak.length === 0 ? (
                <p className="progress-empty">Nothing below 70% at {levelName(tier)} yet. Keep it up!</p>
              ) : (
                <ul className="weak">
                  {weak.map((w) => (
                    <li key={w.sub} className={strandClass(w.strand)}>
                      <span>
                        <strong>{w.sub}</strong> <span className="pill low">{w.pct}%</span>
                      </span>
                      <button type="button" onClick={() => onPractiseTopic(w.strand, w.sub)}>
                        Practise
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </section>

      <section className="teachers" aria-labelledby="teachers-h">
        <div>
          <h2 id="teachers-h">
            <Icon name="teachers" size={22} /> For teachers
          </h2>
          <p>Build a set on any topics, present it on the board one question at a time, or print A4 worksheets with full mark schemes. Every set has a link you can share with a class.</p>
        </div>
        <div className="teacher-links">
          <button type="button" onClick={() => onGo('build')}>
            Build a set
          </button>
          <button type="button" onClick={() => onGo('bank')}>
            Question bank
          </button>
          <button type="button" onClick={() => onGo('papers')}>
            Set a paper
          </button>
        </div>
      </section>

      <footer className="site-footer">
        {/* Plain links to the static topic pages (scripts/build-pages.tsx), for visitors and search engines. */}
        <p>
          Sample questions by level: <a href="/ks3/">KS3</a>
          <span aria-hidden="true"> · </span>
          <a href="/gcse-foundation/">GCSE Foundation</a>
          <span aria-hidden="true"> · </span>
          <a href="/gcse-higher/">GCSE Higher</a>
          <span aria-hidden="true"> · </span>
          <a href="/a-level-year-12/">A-level Year 12</a>
          <span aria-hidden="true"> · </span>
          <a href="/a-level-year-13/">A-level Year 13</a>
        </p>
        <p>
          <a href={tuitionHref()}>Online maths tuition</a>
          <span aria-hidden="true"> · </span>
          <a href="https://buymeacoffee.com/zainhusayn" target="_blank" rel="noopener noreferrer">
            Buy me a coffee
          </a>
          <span aria-hidden="true"> · </span>
          <a href="./privacy.html">Privacy</a>
        </p>
        <p className="small">© {new Date().getFullYear()} Maths Problem Solving. Not affiliated with Pearson Edexcel.</p>
      </footer>
    </div>
  );
}
