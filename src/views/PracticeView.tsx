import { useEffect, useMemo, useRef, useState } from 'react';
import type { Question, Tier } from '../engine/types';
import { MarkScheme, QuestionView } from '../components/QuestionView';
import { MathText } from '../components/Math';
import { partLabel } from '../engine/labels';
import { diagnose, isCorrect, marking } from '../engine/practice';
import { ReportProblem } from '../components/ReportProblem';
import { LevelTabs } from '../components/LevelTabs';
import { Icon } from '../components/Icon';
import type { QuestionState, Resume } from '../progress';

interface Props {
  questions: Question[];
  tier: Tier;
  /** Make a fresh set at this tier, for someone arriving with no questions. */
  onStart: (tier: Tier) => void;
  /** The same question types again with new numbers. */
  onAgain: () => void;
  /** Just these questions (by position) again, with new numbers. */
  onRedo: (which: number[]) => void;
  /** A paper sat online: minutes allowed (0 for no timer). */
  minutes: number;
  /** Saved with the score at the end, e.g. the paper's name. */
  title: string;
  /** One question marked: `right` of its `total` parts. */
  onRecord: (q: Question, right: number, total: number) => void;
  /** The set finished, with the score. */
  onSession: (right: number, total: number) => void;
  /** Go to the topics or papers page. */
  onGo: (place: 'topics' | 'papers') => void;
  /** A set left part way through: picked up again if it is this set. */
  resume: Resume | null;
  /** Remember where the student is in this set (null once it is finished). */
  onSave: (s: { codes: string[]; index: number; state: QuestionState[]; left: number | null } | null) => void;
}

type Result = 'right' | 'wrong';
/** What has happened on one question: a result for each part once it is settled. */
type Progress = QuestionState;

const blank = (q: Question): Progress => ({ typed: q.answers.map(() => ''), tries: 0, results: q.answers.map(() => null), revealed: false, hint: false });
/** A plain number (with or without units): the phone can offer its number keypad. */
const numeric = (answer: string) => /^\d[\d,]*(\.\d+)?( ?[a-zA-Z°%²³/]+)*$/.test(answer.replace(/^£/, ''));
/** How a question went, for its dot in the progress bar. */
const status = (p: Progress) => (p.results.some((r) => r === 'wrong') ? 'wrong' : p.results.every((r) => r === 'right') ? 'right' : p.results.some((r) => r) || p.tries ? 'started' : '');

/**
 * Practice for students: type an answer, have it checked, then see the worked
 * solution. Answers that are not plain numbers are marked by the student
 * against the mark scheme.
 */
/** Minutes and seconds left, counting down from the start of the set; null with no time limit. */
function useCountdown(minutes: number, key: string, startLeft: number | null) {
  const [now, setNow] = useState(() => Date.now());
  const start = useRef(Date.now());
  useEffect(() => {
    // A paper picked up again carries on from the time it had left.
    start.current = Date.now() - (startLeft === null ? 0 : Math.max(0, minutes * 60 - startLeft) * 1000);
    setNow(Date.now());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, minutes]);
  useEffect(() => {
    if (!minutes) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [minutes]);
  if (!minutes) return null;
  return Math.max(0, Math.round((start.current + minutes * 60_000 - now) / 1000));
}

const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

// The parent gives each set its own instance (keyed by its codes), so a new set starts fresh.
export function PracticeView({ questions, tier, onStart, onAgain, onRedo, minutes, title, onRecord, onSession, onGo, resume, onSave }: Props) {
  const codes = questions.map((q) => q.code).join();
  // The saved place, if it belongs to this set and still fits its questions.
  const [saved] = useState(() => (resume && resume.codes.join() === codes && resume.state.length === questions.length && resume.state.every((s, i) => s.results.length === questions[i].answers.length) ? resume : null));
  const [index, setIndex] = useState(() => (saved ? Math.min(saved.index, questions.length - 1) : 0));
  const [progress, setProgress] = useState<Progress[]>(() => (saved ? saved.state : questions.map(blank)));
  const [done, setDone] = useState(false);
  const [startTier, setStartTier] = useState<Tier>(tier);
  const left = useCountdown(minutes, codes, saved?.left ?? null);
  // Questions already counted in the student's scores (a saved set's finished ones were), and whether the finished set has been.
  const recorded = useRef(new Set<number>(saved ? saved.state.flatMap((s, i) => (s.results.every((r) => r !== null) ? [i] : [])) : []));
  const sessionSaved = useRef(false);

  // Remember where the student is, once they have started, until the set is finished.
  const started = (pr: Progress[]) => pr.some((x) => x.tries > 0 || x.revealed || x.results.some((r) => r !== null));
  const latest = useRef({ progress, index, left });
  latest.current = { progress, index, left };
  const save = () => {
    const { progress: pr, index: i, left: l } = latest.current;
    if (!sessionSaved.current && questions.length && started(pr)) onSave({ codes: questions.map((q) => q.code), index: i, state: pr, left: l });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(save, [progress, index]);
  // A timed paper also keeps its time left, now and then and on leaving the page.
  useEffect(() => {
    if (left !== null && left % 15 === 0) save();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => save, []);

  // Count each question in the scores once, when every part of it is marked.
  useEffect(() => {
    progress.forEach((x, i) => {
      if (recorded.current.has(i) || !questions[i] || x.results.length !== questions[i].answers.length || x.results.some((r) => r === null)) return;
      recorded.current.add(i);
      onRecord(questions[i], x.results.filter((r) => r === 'right').length, x.results.length);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress]);

  const q = questions[index];
  const p = progress[index];
  const kinds = useMemo(() => (q ? q.answers.map((a) => marking(a.text).kind) : []), [q]);

  if (!q || !p) {
    return (
      <div className="empty practice-empty">
        <h1>Practise with instant marking</h1>
        <p>Answer one question at a time. Your answer is checked straight away, then you see the worked solution.</p>
        <div className="practice-start">
          <LevelTabs tier={startTier} onLevel={setStartTier} big />
          <button type="button" className="primary cta-big" onClick={() => onStart(startTier)}>
            Start a mixed set
          </button>
        </div>
        <p className="hint">
          Or practise one topic from{' '}
          <button type="button" className="link" onClick={() => onGo('topics')}>
            Topics
          </button>
          , or sit a full paper from{' '}
          <button type="button" className="link" onClick={() => onGo('papers')}>
            Papers
          </button>
          .
        </p>
      </div>
    );
  }

  const update = (change: Partial<Progress>) => setProgress((all) => all.map((x, i) => (i === index ? { ...x, ...change } : x)));
  const settled = p.results.every((r) => r !== null);
  const typedParts = kinds.some((k) => k === 'numbers');
  const part = (i: number) => (q.content.parts[i].label ? partLabel(q.content.parts[i].label!) : '');

  const check = () => {
    const tries = p.tries + 1;
    const results = p.results.map((r, i) => {
      if (r === 'right' || kinds[i] === 'self') return r;
      const ok = isCorrect(q.answers[i].text, p.typed[i]);
      // Two goes at a typed answer, then it counts as wrong.
      return ok ? 'right' : tries >= 2 ? 'wrong' : null;
    });
    const typedDone = results.every((r, i) => kinds[i] === 'self' || r !== null);
    // Say what probably went wrong, when the answer is a common mistake.
    const notes = results.map((r, i) => (r === 'right' || kinds[i] !== 'numbers' ? null : diagnose(q, i, p.typed[i])));
    update({ tries, results, revealed: p.revealed || typedDone, notes });
  };
  const giveUp = () => update({ revealed: true, results: p.results.map((r, i) => (kinds[i] === 'numbers' && r === null ? 'wrong' : r)) });
  const selfMark = (i: number, r: Result) => update({ results: p.results.map((x, j) => (j === i ? r : x)) });

  const all = progress.flatMap((x) => x.results);
  const right = all.filter((r) => r === 'right').length;
  const answered = all.filter((r) => r !== null).length;

  const finish = () => {
    if (!sessionSaved.current && answered > 0) onSession(right, all.length);
    sessionSaved.current = true;
    onSave(null);
    setDone(true);
  };

  if (done) {
    const weak = questions.filter((_, i) => progress[i].results.some((r) => r === 'wrong'));
    const pct = all.length ? Math.round((100 * right) / all.length) : 0;
    return (
      <div className="practice">
        <div className="practice-summary">
          <div className="score" role="img" aria-label={`${pct}% right`}>
            <span className="score-pct">{pct}%</span>
            <span className="score-bar">
              <span style={{ width: `${pct}%` }} />
            </span>
          </div>
          <h1>
            {pct === 100 ? 'Perfect score!' : pct >= 70 ? 'Great work!' : pct >= 40 ? 'Good effort!' : 'Keep going!'} You got {right} of {all.length} parts right
          </h1>
          {weak.length === 0 ? (
            <p>Every part correct. Try a harder level, or a different topic.</p>
          ) : (
            <>
              <p>Have another look at:</p>
              <ul>
                {weak.map((w) => (
                  <li key={w.code}>
                    <button type="button" className="link" onClick={() => { setDone(false); setIndex(questions.indexOf(w)); }}>
                      Question {questions.indexOf(w) + 1}
                    </button>
                    : {w.template.title}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="practice-actions">
            {weak.length > 0 && (
              <button type="button" className="primary" onClick={() => onRedo(weak.map((w) => questions.indexOf(w)))}>
                Redo the ones I got wrong
              </button>
            )}
            <button type="button" className={weak.length ? '' : 'primary'} onClick={onAgain}>
              Same questions, new numbers
            </button>
            <button type="button" onClick={() => { setDone(false); setIndex(0); }}>
              Look back over my answers
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="practice">
      <div className="practice-head">
        <h1>{title}</h1>
        {left !== null && (
          // Not a live region: it changes every second.
          <span className={left === 0 ? 'practice-timer up' : left < 300 ? 'practice-timer low' : 'practice-timer'} role="timer">
            <Icon name="clock" size={16} /> {left === 0 ? 'Time’s up' : `${clockText(left)} left`}
          </span>
        )}
      </div>
      <div className="board-bar">
        <button type="button" onClick={() => setIndex(index - 1)} disabled={index === 0} aria-label="Previous question">
          ← Previous
        </button>
        <span className="board-count" aria-live="polite">
          Question {index + 1} of {questions.length}
          {answered > 0 && ` · ${right} of ${answered} right so far`}
        </span>
        {index < questions.length - 1 ? (
          <button type="button" className={settled ? 'primary' : ''} onClick={() => setIndex(index + 1)} aria-label="Next question">
            Next →
          </button>
        ) : (
          <button type="button" className={settled ? 'primary' : ''} onClick={finish}>
            Finish
          </button>
        )}
      </div>
      <ol className="practice-dots" aria-label="Questions">
        {progress.map((x, i) => (
          <li key={i}>
            <button type="button" className={`${status(x)}${i === index ? ' here' : ''}`} aria-current={i === index ? 'step' : undefined} aria-label={`Question ${i + 1}${status(x) ? `: ${status(x)}` : ''}`} onClick={() => setIndex(i)} />
          </li>
        ))}
      </ol>
      <div className="board-question">
        <QuestionView q={q} number={index + 1} />
      </div>

      <form
        className="practice-answers"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        <h2 className="practice-answers-h">Your answer</h2>
        {q.answers.map((a, i) => {
          const r = p.results[i];
          return (
            <div key={i} className={`practice-part ${r ?? ''}`}>
              {part(i) && <span className="qlabel">{part(i)}</span>}
              {kinds[i] === 'numbers' ? (
                <>
                  <input
                    type="text"
                    inputMode={numeric(a.text) ? 'decimal' : 'text'}
                    autoComplete="off"
                    aria-label={`Answer${part(i) ? ` to part ${part(i)}` : ''}`}
                    placeholder={a.text.includes(' or ') ? 'Both answers, with a comma between' : 'Type your answer'}
                    value={p.typed[i]}
                    disabled={r !== null}
                    onChange={(e) => update({ typed: p.typed.map((t, j) => (j === i ? e.target.value : t)), notes: p.notes?.map((n, j) => (j === i ? null : n)) })}
                  />
                  {r === 'right' && <span className="mark right">✓ Correct</span>}
                  {r === 'wrong' && (
                    <span className="mark wrong">
                      ✗ The answer is <MathText text={a.text} />
                    </span>
                  )}
                  {r === null && p.tries > 0 && <span className="mark again">Try again</span>}
                  {r !== 'right' && p.notes?.[i] && (
                    <p className="mistake-note" aria-live="polite">
                      <MathText text={p.notes[i]!} />
                    </p>
                  )}
                </>
              ) : !p.revealed ? (
                <span className="practice-self">Work this part out on paper, then check it against the worked solution.</span>
              ) : (
                <span className="practice-self">
                  Answer: <MathText text={a.text} />{' '}
                  {r === null ? (
                    <>
                      <span className="self-mark">
                        <button type="button" className="self-right" onClick={() => selfMark(i, 'right')}>
                          ✓ I got it right
                        </button>
                        <button type="button" className="self-wrong" onClick={() => selfMark(i, 'wrong')}>
                          ✗ I got it wrong
                        </button>
                      </span>
                    </>
                  ) : (
                    <span className={`mark ${r}`}>{r === 'right' ? '✓ Marked right' : '✗ Marked wrong'}</span>
                  )}
                </span>
              )}
            </div>
          );
        })}
        {typedParts && p.tries > 0 && (
          <p className={`verdict ${p.results.every((r, i) => kinds[i] === 'self' || r === 'right') ? 'right' : p.results.some((r) => r === 'wrong') ? 'wrong' : 'again'}`} aria-live="polite">
            {p.results.every((r, i) => kinds[i] === 'self' || r === 'right')
              ? '✓ Correct!'
              : p.results.some((r) => r === 'wrong')
                ? '✗ Not this time. Look at the method below.'
                : p.notes?.some(Boolean)
                  ? 'Not quite. Read the note, then try once more.'
                  : 'Not quite. Check your working and try once more.'}
          </p>
        )}
        {p.hint && !p.revealed && (
          <p className="practice-hint">
            <strong>Hint:</strong> <MathText text={q.scheme[Math.max(0, p.results.findIndex((r) => r === null))]?.[0]?.note ?? ''} />
          </p>
        )}
        <div className="practice-actions">
          {typedParts && !p.results.every((r, i) => kinds[i] === 'self' || r !== null) && (
            <button type="submit" className="primary">
              Check {q.answers.length > 1 ? 'answers' : 'answer'}
            </button>
          )}
          {!p.revealed && !p.hint && (
            <button type="button" onClick={() => update({ hint: true })}>
              Hint
            </button>
          )}
          {!p.revealed && (
            <button type="button" onClick={giveUp}>
              {typedParts ? 'Show me the solution' : 'Show the worked solution'}
            </button>
          )}
          <ReportProblem q={q} />
        </div>
      </form>

      {p.revealed && (
        <div className="board-solution" aria-live="polite">
          <h3>Worked solution</h3>
          <MarkScheme q={q} />
        </div>
      )}
    </div>
  );
}
