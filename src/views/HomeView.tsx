import type { CSSProperties } from 'react';
import { problemTopics } from '../engine/topics';
import type { Strand, Tier } from '../engine/types';
import { GOALS, STAR_WORDS, doneToday, resumeTally, stars, streak, tallyOf, thisWeek, type Progress, type Resume } from '../progress';
import { TuitionButton } from '../components/Tuition';
import type { MockRelease } from '../engine/mock';
import { Icon, type IconName } from '../components/Icon';
import { LevelTabs, levelName } from '../components/LevelTabs';
import { strandClass } from '../components/strand';

type Place = 'topics' | 'papers' | 'progress' | 'build' | 'bank' | 'board' | 'worksheet';

interface Props {
  tier: Tier;
  progress: Progress;
  /** A practice set left part way through. */
  resume: Resume | null;
  onLevel: (tier: Tier) => void;
  /** A mixed set at the chosen level, in practice mode. */
  onQuickPractice: () => void;
  onCarryOn: () => void;
  onForget: () => void;
  onGoal: (goal: number) => void;
  onGo: (place: Place) => void;
  /** A mock paper released in the last few weeks, to flag. */
  newMock: MockRelease | null;
  /** Today's starter: five questions, the same for everyone today. */
  onToday: (mode: 'practice' | 'board') => void;
  onPractiseTopic: (strand: Strand, subtopic: string) => void;
  onClearProgress: () => void;
}

const greeting = (h: number) => (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');

const when = (iso: string) => {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  return days <= 0 ? 'Today' : days === 1 ? 'Yesterday' : days < 7 ? `${days} days ago` : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

/**
 * Four topics for the home page: the ones practised most recently, then
 * untried ones (a different few each day) to fill the row.
 */
function pickTopics(progress: Progress, tier: Tier, now: Date) {
  const all = problemTopics(tier).map((t) => {
    const last = t.ids.reduce((m, id) => (progress.types[id]?.last ?? '') > m ? progress.types[id].last : m, '');
    return { ...t, last, tally: tallyOf(progress, t.ids) };
  });
  const tried = all.filter((t) => t.tally).sort((a, b) => (a.last < b.last ? 1 : -1));
  const fresh = all.filter((t) => !t.tally);
  const day = Math.floor(now.getTime() / 86_400_000);
  const start = fresh.length ? (day * 7) % fresh.length : 0;
  const rotated = [...fresh.slice(start), ...fresh.slice(0, start)];
  return { shown: [...tried, ...rotated].slice(0, 4), count: all.length };
}

function Stars({ n }: { n: number }) {
  return (
    <span className="stars" role="img" aria-label={`${n} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <span key={i} className={i <= n ? 'on' : ''} aria-hidden="true">
          ★
        </span>
      ))}
    </span>
  );
}

function Action({ icon, title, text, onClick, tone }: { icon: IconName; title: string; text: string; onClick: () => void; tone: string }) {
  return (
    <button type="button" className={`action ${tone}`} onClick={onClick}>
      <span className="action-icon">
        <Icon name={icon} size={26} />
      </span>
      <span className="action-title">
        {title} <Icon name="arrow" size={18} />
      </span>
      <span className="action-text">{text}</span>
    </button>
  );
}

function GoalCard({ progress, onGoal }: { progress: Progress; onGoal: (goal: number) => void }) {
  const now = new Date();
  const today = doneToday(progress, now);
  const goal = progress.goal;
  const run = streak(progress, now);
  const week = thisWeek(progress, now);
  const share = Math.min(1, today / goal);
  return (
    <section className="goal-card" aria-labelledby="goal-h">
      <div className="goal-ring" style={{ '--p': `${share * 100}%` } as CSSProperties} role="img" aria-label={`${today} of ${goal} questions done today`}>
        <span>{share >= 1 ? <Icon name="check" size={26} /> : `${today}/${goal}`}</span>
      </div>
      <div className="goal-body">
        <div className="goal-top">
          <h2 id="goal-h">Today’s goal</h2>
          <label className="goal-select">
            <span className="sr-only">Questions a day</span>
            <select value={goal} onChange={(e) => onGoal(Number(e.target.value))}>
              {GOALS.map((g) => (
                <option key={g} value={g}>
                  {g} a day
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="goal-text">{today >= goal ? 'Goal hit. Nice work!' : today === 0 ? `Answer ${goal} questions today.` : `${goal - today} more to hit it.`}</p>
        <p className={run ? 'streak on' : 'streak'}>
          <Icon name="flame" size={18} /> {run ? `${run}-day streak` : 'Practise today to start a streak'}
        </p>
        <ol className="week" aria-label="This week">
          {week.map((d) => (
            <li key={d.key} className={`${d.done ? 'done' : ''}${d.today ? ' today' : ''}`} title={d.name}>
              <span aria-hidden="true">{d.label}</span>
              <span className="sr-only">
                {d.name}: {d.done ? 'practised' : d.future ? 'still to come' : 'no practice'}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function HomeView({ tier, progress, resume, onLevel, onQuickPractice, onCarryOn, onForget, onGoal, onGo, onToday, newMock, onPractiseTopic, onClearProgress }: Props) {
  const now = new Date();
  const { shown, count } = pickTopics(progress, tier, now);
  const recent = progress.sessions.slice(0, 3);
  const r = resume && resumeTally(resume);
  return (
    <div className="home">
      <section className="greet">
        <div className="greet-text">
          <h1>{greeting(now.getHours())}! Ready for some maths?</h1>
          <p className="tagline">Exam-style questions with new numbers every time, each with a worked mark scheme.</p>
          <ul className="trust promise" aria-label="What you get">
            <li>Unlimited questions</li>
            <li>Marked instantly</li>
            <li>Free forever</li>
            <li>No login</li>
          </ul>
          <div className="greet-level">
            <span>I’m studying:</span>
            <LevelTabs tier={tier} onLevel={onLevel} />
          </div>
        </div>
        <GoalCard progress={progress} onGoal={onGoal} />
      </section>

      {resume && r ? (
        <section className="spotlight" aria-labelledby="spot-h">
          <div>
            <p className="spot-kicker">Carry on where you left off</p>
            <h2 id="spot-h">{resume.label}</h2>
            <div className="spot-progress">
              <span className="spot-bar" role="img" aria-label={`${r.finished} of ${resume.codes.length} questions done`}>
                <span style={{ width: `${Math.max(4, (100 * r.finished) / resume.codes.length)}%` }} />
              </span>
              <span>
                Question {Math.min(resume.index + 1, resume.codes.length)} of {resume.codes.length}
                {r.parts > 0 && ` · ${r.right} right so far`}
              </span>
            </div>
          </div>
          <div className="spot-actions">
            <button type="button" className="spot-go" onClick={onCarryOn}>
              Continue <Icon name="arrow" size={20} />
            </button>
            <button type="button" className="link spot-forget" onClick={onForget}>
              Start fresh instead
            </button>
          </div>
        </section>
      ) : (
        <section className="spotlight" aria-labelledby="spot-h">
          <div>
            <p className="spot-kicker">Start here</p>
            <h2 id="spot-h">A quick {levelName(tier)} set</h2>
            <p className="spot-text">Questions from across the course. Type your answers, see straight away if you’re right, then check the worked solution.</p>
          </div>
          <div className="spot-actions">
            <button type="button" className="spot-go" onClick={onQuickPractice}>
              Start <Icon name="arrow" size={20} />
            </button>
          </div>
        </section>
      )}

      {newMock && (
        <button type="button" className="new-banner" onClick={() => onGo('papers')}>
          <span className="new-badge">New</span> The {newMock.name} papers are out. Sit them online or print them <Icon name="arrow" size={16} />
        </button>
      )}

      <section className="actions" aria-label="What do you want to do?">
        <Action icon="bolt" tone="tone-blue" title="Quick practice" text="A mixed set with instant marking." onClick={onQuickPractice} />
        <Action icon="topics" tone="tone-green" title="Revise a topic" text={`Earn up to 3 stars on each of ${count} topics.`} onClick={() => onGo('topics')} />
        <Action icon="papers" tone="tone-coral" title="Practice papers" text="Full papers, timed, with mark schemes." onClick={() => onGo('papers')} />
      </section>

      <section className="today-card" aria-labelledby="today-h">
        <div>
          <h2 id="today-h">Starter of the day</h2>
          <p>Five {levelName(tier)} questions, the same for everyone today. A warm-up for the start of a lesson, or for you at home.</p>
        </div>
        <div className="today-actions">
          <button type="button" className="primary" onClick={() => onToday('practice')}>
            Do today’s starter
          </button>
          <button type="button" onClick={() => onToday('board')}>
            Show on the board
          </button>
        </div>
      </section>

      <section aria-labelledby="your-topics-h">
        <div className="sec-head">
          <h2 id="your-topics-h">Your topics</h2>
          <span className="sec-links">
            <button type="button" className="link sec-link" onClick={() => onGo('progress')}>
              My progress <Icon name="arrow" size={16} />
            </button>
            <button type="button" className="link sec-link" onClick={() => onGo('topics')}>
              See all {count} <Icon name="arrow" size={16} />
            </button>
          </span>
        </div>
        <ul className="star-topics">
          {shown.map((t) => {
            const n = stars(t.tally);
            return (
              <li key={t.sub}>
                <button type="button" className={`star-topic ${strandClass(t.strand)}`} onClick={() => onPractiseTopic(t.strand, t.sub)}>
                  <Stars n={n} />
                  <span className="star-name">{t.sub}</span>
                  <span className="star-score">{t.tally ? `${t.tally.right} of ${t.tally.total} parts right` : t.strand}</span>
                  <span className={`pill s${n}`}>{n === 0 ? 'Try it' : STAR_WORDS[n]}</span>
                </button>
              </li>
            );
          })}
        </ul>
        {recent.length === 0 ? (
          <p className="progress-empty">Your scores and stars are saved on this device only. No account needed.</p>
        ) : (
          <div className="recent-box">
            <div className="sec-head small">
              <h3>Recent practice</h3>
              <button
                type="button"
                className="link small"
                onClick={() => {
                  if (window.confirm('Clear all your scores, stars and streak on this device? This cannot be undone.')) onClearProgress();
                }}
              >
                Clear my scores
              </button>
            </div>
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
        <p className="foot-tuition">
          <TuitionButton /> <span>One-to-one online maths tuition</span>
        </p>
        <p>
          <a href="https://buymeacoffee.com/zainhusayn" target="_blank" rel="noopener noreferrer">
            Buy me a coffee
          </a>
          <span aria-hidden="true"> · </span>
          <a href="./about.html">About and how questions are checked</a>
          <span aria-hidden="true"> · </span>
          <a href="./privacy.html">Privacy</a>
        </p>
        <p className="small">© {new Date().getFullYear()} Maths Problem Solving. Not affiliated with Pearson Edexcel.</p>
      </footer>
    </div>
  );
}
