/**
 * The printable exam paper and its mark scheme, as static HTML for Chrome to
 * turn into PDFs (scripts/build-pdfs.tsx). Not part of the app bundle.
 *
 * Laid out like a real GCSE / A-level paper: a cover with the candidate boxes,
 * framed answer pages with "do not write" margins, dotted answer lines and
 * "(Total for Question N is X marks)"; the mark scheme is a landscape table.
 * Our own name and paper codes only: these are not exam-board papers.
 */
import { BlockView } from '../components/QuestionView';
import { MathText } from '../components/Math';
import { splitLabel } from '../engine/labels';
import { marking } from '../engine/practice';
import type { PdfPaper } from '../engine/pdfPapers';
import type { Question, Tier } from '../engine/types';

export const hoursMinutes = (m: number) => {
  const h = Math.floor(m / 60);
  const r = m % 60;
  return [h ? `${h} hour${h > 1 ? 's' : ''}` : '', r ? `${r} minutes` : ''].filter(Boolean).join(' ');
};

const total = (qs: Question[]) => qs.reduce((s, q) => s + q.marks, 0);
const isGcse = (t: Tier) => t === 'KS3' || t === 'F' || t === 'H';

const LEVEL_LINE: Record<Tier, string> = {
  KS3: 'Key Stage 3 practice paper',
  F: 'GCSE (9–1) practice paper',
  H: 'GCSE (9–1) practice paper',
  Y12: 'AS level practice paper',
  Y13: 'A level practice paper',
};
const TIER_LINE: Record<Tier, string> = { KS3: 'Key Stage 3', F: 'Foundation Tier', H: 'Higher Tier', Y12: 'Advanced Subsidiary', Y13: 'Advanced' };
const TIER_CODE: Record<Tier, string> = { KS3: 'K', F: 'F', H: 'H', Y12: 'AS', Y13: 'AL' };

/** The words on the cover: paper reference, the paper's name and the lines under it. */
export function paperFacts(p: PdfPaper) {
  if (p.kind === 'topic') {
    return {
      ref: `MPS/${TIER_CODE[p.tier]}T`,
      paper: `TOPIC PAPER: ${p.topic!}`,
      tier: TIER_LINE[p.tier],
      extra: p.strand!,
      short: `${TIER_LINE[p.tier]} · Topic paper: ${p.topic}`,
    };
  }
  const [label, part] = p.spec!.label.split(': ');
  const n = label.replace(/\D/g, '');
  const calc = p.spec!.calc === 'calc' ? 'Calculator' : 'Non-Calculator';
  const paper = isGcse(p.tier) ? `PAPER ${n} (${calc})` : `PAPER ${n}: ${part === 'Pure' ? 'Pure Mathematics' : part}`;
  return {
    ref: `MPS/${n}${TIER_CODE[p.tier]}-${p.set}`,
    paper,
    tier: TIER_LINE[p.tier],
    extra: `Practice set ${p.set}`,
    short: `${TIER_LINE[p.tier]} · Set ${p.set} · ${paper.replace('PAPER', 'Paper')}`,
  };
}

function mustHave(p: PdfPaper, calc: 'calc' | 'non-calc') {
  if (!isGcse(p.tier)) return 'Mathematical formulae and statistical tables, calculator.';
  return `Ruler graduated in centimetres and millimetres, protractor, pair of compasses, pen, HB pencil, eraser${calc === 'calc' ? ', calculator' : ''}. Tracing paper may be used.`;
}

/** A calculator, crossed out for a non-calculator paper. */
function CalcIcon({ allowed }: { allowed: boolean }) {
  return (
    <svg className="calc-icon" viewBox="0 0 40 56" aria-hidden="true">
      <rect x="6" y="4" width="28" height="48" rx="3" fill="#f2f2f2" stroke="#555" strokeWidth="1.6" />
      <rect x="10" y="9" width="20" height="9" rx="1" fill="#cfd6d2" stroke="#555" strokeWidth="1" />
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={10 + (i % 3) * 7.2} y={22 + Math.floor(i / 3) * 7.2} width="5.4" height="5" rx="0.8" fill="#888" />
      ))}
      {!allowed && <path d="M2 2 L38 54 M38 2 L2 54" stroke="#111" strokeWidth="3.2" strokeLinecap="round" />}
    </svg>
  );
}

function Cover({ p, qs, minutes, calc }: { p: PdfPaper; qs: Question[]; minutes: number; calc: 'calc' | 'non-calc' }) {
  const f = paperFacts(p);
  const marks = total(qs);
  return (
    <section className="ecover">
      <div className="ebox">
        <p className="echeck">Please check the examination details below before entering your candidate information</p>
        <div className="rbox names">
          <div>Candidate surname</div>
          <div>Other names</div>
        </div>
        <div className="erow">
          <div className="eboard">
            <strong>Maths Problem Solving</strong>
            <strong>{LEVEL_LINE[p.tier]}</strong>
          </div>
          <div className="numbox">
            <span>Centre Number</span>
            <div className="cells">
              {Array.from({ length: 5 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
          <div className="numbox">
            <span>Candidate Number</span>
            <div className="cells">
              {Array.from({ length: 4 }, (_, i) => (
                <i key={i} />
              ))}
            </div>
          </div>
        </div>
        <div className="erow ref-row">
          <p className="etime">
            <strong>Time</strong> {hoursMinutes(minutes)}
          </p>
          <div className="eref">
            <span>
              Paper
              <br />
              reference
            </span>
            <strong>{f.ref}</strong>
          </div>
        </div>
        <div className="rbox subject">
          <h1>Mathematics</h1>
          <p className="paper">{f.paper}</p>
          <p className="tier">{f.tier}</p>
          <p className="extra">{f.extra}</p>
        </div>
        <div className="erow must-row">
          <div className="rbox must">
            <strong>You must have:</strong> {mustHave(p, calc)}
          </div>
          <div className="rbox totalm">Total Marks</div>
        </div>
      </div>
      <div className="eguide">
        <CalcIcon allowed={calc === 'calc'} />
        <h2>Instructions</h2>
        <ul>
          <li>
            Use <strong>black</strong> ink or ball-point pen.
          </li>
          <li>
            <strong>Fill in the boxes</strong> at the top of this page with your name, centre number and candidate number.
          </li>
          <li>
            Answer <strong>all</strong> questions.
          </li>
          <li>
            Answer the questions in the spaces provided
            <br />
            <em>– there may be more space than you need.</em>
          </li>
          <li>
            You must <strong>show all your working</strong>.
          </li>
          <li>
            Diagrams are <strong>NOT</strong> accurately drawn, unless otherwise indicated.
          </li>
          {calc === 'non-calc' ? (
            <li>
              <strong>Calculators may not be used.</strong>
            </li>
          ) : isGcse(p.tier) ? (
            <li>
              Calculators may be used. If your calculator does not have a π button, take the value of π to be 3.142 unless the question says otherwise.
            </li>
          ) : (
            <>
              <li>Calculators may be used. Give answers to an appropriate degree of accuracy.</li>
              <li>Inexact answers should be given to three significant figures unless otherwise stated.</li>
            </>
          )}
        </ul>
        <h2>Information</h2>
        <ul>
          <li>The total mark for this paper is {marks}.</li>
          <li>
            The marks for <strong>each</strong> question are shown in brackets
            <br />
            <em>– use this as a guide to how much time to spend on each question.</em>
          </li>
        </ul>
        <h2>Advice</h2>
        <ul>
          <li>Read each question carefully before you start to answer it.</li>
          <li>Try to answer every question.</li>
          <li>Check your answers if you have time at the end.</li>
        </ul>
      </div>
      <div className="efoot">
        <div className="ecode">
          <strong>{f.ref}</strong>
          <span>© {new Date().getFullYear()} Maths Problem Solving · mathsproblemsolving.uk</span>
          <span>Original practice questions. Not an exam-board paper; not affiliated with any exam board.</span>
        </div>
        <p className="turn">Turn over ▶</p>
      </div>
    </section>
  );
}

/** Room to work in, by the marks for the part. */
const workSpace = (marks: number) => Math.min(80, Math.max(18, marks * 14));

/** "Complete the table", "Use the table to draw the histogram"…: answered on the figure itself, so no lines. */
export const answeredOnFigure = (ask: string) =>
  /\b(complete|draw|plot|shade|label)\b[^.]*\b(table|histogram|diagram|graph|tree|grid|chart|polygon|line|bars?)\b/i.test(ask) &&
  !/\b(find|work out|estimate|write down|hence|calculate|give)\b/i.test(ask);

/** A reason or an explanation is written on lines; anything else is worked out and put on the answer line. */
const writtenAnswer = (ask: string, answer: string) =>
  answer.length > 45 || (/\b(explain|reasons?|why|show that|prove|comment|describe|justify|agree|decide|criticis|what is wrong|mistake|error)\b/i.test(ask) || /\b(right|correct|true)\?/i.test(ask));

function PaperQuestion({ q, n }: { q: Question; n: number }) {
  const { stem, parts } = q.content;
  const stemText = parts.length === 1 ? stem.map((b) => (b.kind === 'text' ? b.text : '')).join(' ') : '';
  const single = parts.length === 1 && parts[0].label === null;
  return (
    <article className="pq">
      <div className="pq-num">{n}</div>
      <div className="pq-body">
        {stem.map((b, i) => (
          <BlockView key={i} block={b} />
        ))}
        {parts.map((p, i) => {
          const { letter, roman } = splitLabel(p.label ?? '');
          const showLetter = !roman || splitLabel(parts[i - 1]?.label ?? '').letter !== letter;
          const ask = p.blocks.map((b) => (b.kind === 'text' ? b.text : '')).join(' ').trim();
          const written = marking(q.answers[i].text).kind === 'self' && writtenAnswer(ask + ' ' + stemText, q.answers[i].text);
          const onFigure = answeredOnFigure(ask);
          return (
            <div key={i} className={single ? 'pp single' : 'pp'}>
              {!single && <div className="pp-label">{showLetter ? `(${letter})` : ''}</div>}
              {!single && roman && <div className="pp-label sub">({roman})</div>}
              <div className="pp-body">
                {p.blocks.map((b, j) => (
                  <BlockView key={j} block={b} />
                ))}
                {onFigure ? (
                  <div className="work" style={{ height: '10mm' }} />
                ) : written ? (
                  <>
                    {/* A longer written answer needs room for working too. */}
                    {p.marks >= 3 && <div className="work" style={{ height: `${workSpace(p.marks - 2)}mm` }} />}
                    <div className="lines">
                      {Array.from({ length: 2 + Math.min(p.marks, 3) }, (_, k) => (
                        <span key={k} />
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="work" style={{ height: `${workSpace(p.marks)}mm` }} />
                    <div className="ans-line" />
                  </>
                )}
                {!single && <p className="pp-marks">({p.marks})</p>}
              </div>
            </div>
          );
        })}
        <p className="pq-total">
          (Total for Question {n} is {q.marks} mark{q.marks === 1 ? '' : 's'})
        </p>
      </div>
    </article>
  );
}

export function PaperDoc({ p, qs, minutes, calc, blankEnd }: { p: PdfPaper; qs: Question[]; minutes: number; calc: 'calc' | 'non-calc'; blankEnd?: boolean }) {
  return (
    <>
      <Cover p={p} qs={qs} minutes={minutes} calc={calc} />
      <main className="questions">
        <div className="answer-all">
          <p>Answer ALL questions.</p>
          <p>Write your answers in the spaces provided.</p>
          <p>You must write down all the stages in your working.</p>
        </div>
        {qs.map((q, i) => (
          <PaperQuestion key={q.code} q={q} n={i + 1} />
        ))}
        <p className="paper-end">TOTAL FOR PAPER IS {total(qs)} MARKS</p>
      </main>
      {/* Papers end on an even page, ready to print double-sided. */}
      {blankEnd && <div className="blank-page">BLANK PAGE</div>}
    </>
  );
}

/** "a(ii)" as "(a)(ii)". */
const schemeLabel = (label: string) => {
  const { letter, roman } = splitLabel(label);
  return `(${letter})${roman ? `(${roman})` : ''}`;
};

const ABBREVIATIONS: [string, string][] = [
  ['M', 'method mark, for a correct method or a correct part of a method'],
  ['P', 'process mark, for a correct step in solving a problem'],
  ['A', 'accuracy mark, for a correct answer after a correct method or process (a correct answer with no working gets full marks unless the question asks for working)'],
  ['C', 'communication mark, for a complete, correct statement or reason with nothing contradicting it'],
  ['B', 'independent mark, given on its own: no method needed'],
  ['oe', 'or equivalent'],
  ['cao', 'correct answer only'],
  ['ft', 'follow through from an earlier answer'],
  ['sc', 'special case'],
  ['dep', 'dependent on the mark before it'],
  ['awrt', 'answer which rounds to'],
  ['isw', 'ignore subsequent working'],
];

export function SchemeDoc({ p, qs }: { p: PdfPaper; qs: Question[]; minutes: number; calc: 'calc' | 'non-calc' }) {
  const f = paperFacts(p);
  return (
    <>
      <section className="ms-front">
        <div className="ms-title">
          <p className="ms-brand">Maths Problem Solving</p>
          <h1>Mark Scheme</h1>
          <p className="ms-paper">
            {LEVEL_LINE[p.tier].replace(' practice paper', '')} Mathematics · {f.tier}
          </p>
          <p className="ms-paper">
            {f.paper} · {f.extra}
          </p>
          <p className="ms-ref">
            Paper reference {f.ref} · Total {total(qs)} marks
          </p>
        </div>
        <div className="ms-cols">
          <div className="ms-guide">
            <h2>General marking guidance</h2>
            <ul>
              <li>Mark the first answer to each part. Give credit for what the student has shown, not for what they might have meant.</li>
              <li>Accept any correct method, and any equivalent form of a correct answer (a fraction, decimal or percentage of the same value) unless the question asks for a particular form.</li>
              <li>If there is a correct answer with no working, give full marks unless the question says working must be shown.</li>
              <li>If a wrong answer follows correct working, give the method and process marks that the working earns.</li>
              <li>Where the answer line is blank but the answer is clearly in the working, give the marks.</li>
              <li>Marks in the Mark column are given in order: an A mark needs the M or P marks before it.</li>
            </ul>
            <p className="ms-foot">Original questions and mark scheme © {new Date().getFullYear()} Maths Problem Solving. Not an exam-board mark scheme.</p>
          </div>
          <div className="abbr">
            <p className="abbr-h">Guidance on the use of abbreviations within this mark scheme</p>
            <dl>
              {ABBREVIATIONS.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
      <table className="ms">
        <thead>
          <tr className="ms-paperrow">
            <th colSpan={5}>Paper: {f.ref} · {f.short}</th>
          </tr>
          <tr>
            <th className="c-q">Question</th>
            <th className="c-a">Answer</th>
            <th className="c-m">Mark</th>
            <th className="c-w">Mark scheme</th>
            <th className="c-n">Additional guidance</th>
          </tr>
        </thead>
        {qs.map((q, i) =>
          q.scheme.map((steps, pi) => (
            <tbody key={`${q.code}-${pi}`} className="ms-part">
              {steps.map((s, si) => (
                <tr key={si}>
                  {si === 0 && (
                    <td className="c-q" rowSpan={steps.length}>
                      {i + 1}
                      {q.content.parts[pi].label ? ` ${schemeLabel(q.content.parts[pi].label!)}` : ''}
                    </td>
                  )}
                  {si === 0 && (
                    <td className="c-a" rowSpan={steps.length}>
                      <MathText text={q.answers[pi].text} />
                    </td>
                  )}
                  <td className="c-m">{s.code}</td>
                  <td className="c-w">
                    <MathText text={s.working} />
                  </td>
                  <td className="c-n">{s.note && <MathText text={s.note} />}</td>
                </tr>
              ))}
            </tbody>
          )),
        )}
      </table>
    </>
  );
}
