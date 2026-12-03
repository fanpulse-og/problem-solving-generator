import { useEffect, useMemo, useState } from 'react';
import { TIERS, type Question, type Tier } from '../engine/types';
import { MarkScheme, QuestionView } from '../components/QuestionView';
import { MathText } from '../components/Math';
import { partLabel } from '../engine/labels';
import { isCorrect, marking } from '../engine/practice';
import { ReportProblem } from '../components/ReportProblem';
import { radio, radioKeys } from '../components/radioKeys';

interface Props {
  questions: Question[];
  tier: Tier;
  /** Make a fresh set at this tier, for someone arriving with no questions. */
  onStart: (tier: Tier) => void;
  /** The same question types again with new numbers. */
  onAgain: () => void;
  /** Just these questions (by position) again, with new numbers. */
  onRedo: (which: number[]) => void;
}

type Result = 'right' | 'wrong';
/** What has happened on one question: a result for each part once it is settled. */
interface Progress {
  typed: string[];
  tries: number;
  results: (Result | null)[];
  revealed: boolean;
  hint: boolean;
}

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
export function PracticeView({ questions, tier, onStart, onAgain, onRedo }: Props) {
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState<Progress[]>(() => questions.map(blank));
  const [done, setDone] = useState(false);
  const [startTier, setStartTier] = useState<Tier>(tier);
  const codes = questions.map((q) => q.code).join();

  // A new set starts again from the first question.
  useEffect(() => {
    setProgress(questions.map(blank));
    setIndex(0);
    setDone(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codes]);

  const q = questions[index];
  const p = progress[index];
  const kinds = useMemo(() => (q ? q.answers.map((a) => marking(a.text).kind) : []), [q]);

  if (!q || !p) {
    return (
      <div className="empty practice-empty">
        <h1>Practise with instant marking</h1>
        <p>Answer one question at a time. Your answer is checked straight away, then you see the worked solution.</p>
        <div className="practice-start">
          <div className="quick-tiers" role="radiogroup" aria-label="Level" onKeyDown={radioKeys}>
            {TIERS.map((t) => (
              <button key={t.id} type="button" {...radio(startTier === t.id)} onClick={() => setStartTier(t.id)}>
                <strong>{t.label}</strong>
              </button>
            ))}
          </div>
          <button type="button" className="primary cta-big" onClick={() => onStart(startTier)}>
            Start practising
          </button>
        </div>
        <p className="hint">Want particular topics? Choose them in Build, then come back to Practice.</p>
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
    update({ tries, results, revealed: p.revealed || typedDone });
  };
  const giveUp = () => update({ revealed: true, results: p.results.map((r, i) => (kinds[i] === 'numbers' && r === null ? 'wrong' : r)) });
  const selfMark = (i: number, r: Result) => update({ results: p.results.map((x, j) => (j === i ? r : x)) });

  const all = progress.flatMap((x) => x.results);
  const right = all.filter((r) => r === 'right').length;
  const answered = all.filter((r) => r !== null).length;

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
      <h1 className="sr-only">Practice</h1>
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
          <button type="button" className={settled ? 'primary' : ''} onClick={() => setDone(true)}>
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
                    onChange={(e) => update({ typed: p.typed.map((t, j) => (j === i ? e.target.value : t)) })}
                  />
                  {r === 'right' && <span className="mark right">✓ Correct</span>}
                  {r === 'wrong' && (
                    <span className="mark wrong">
                      ✗ The answer is <MathText text={a.text} />
                    </span>
                  )}
                  {r === null && p.tries > 0 && <span className="mark again">Try again</span>}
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
