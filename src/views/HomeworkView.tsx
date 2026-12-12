import { useState } from 'react';
import { readCompletion, setPrint, type Completion } from '../engine/share';
import { Icon } from '../components/Icon';

interface Props {
  /** The set that was given as homework, if the teacher came from it. */
  codes: string[];
}

type Row = { code: string; read: (Completion & { ok: boolean }) | null };

const dayText = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/**
 * The teacher's side of homework: paste the completion codes students send
 * and see each name, score and day, with any code that was changed, or that
 * came from a different set, flagged. Nothing leaves the browser.
 */
export function HomeworkView({ codes }: Props) {
  const [text, setText] = useState('');
  const set = codes.length ? setPrint(codes) : null;
  const rows: Row[] = text
    .split(/[\s,;]+/)
    .filter((c) => c.length > 8)
    .map((code) => ({ code, read: readCompletion(code) }));
  const good = rows.filter((r) => r.read?.ok && (!set || r.read.set === set));
  const mean = good.length ? Math.round((100 * good.reduce((n, r) => n + r.read!.right / r.read!.total, 0)) / good.length) : null;
  // By name, with anything that isn't a code at the end.
  const sorted = [...rows].sort((a, b) => (a.read ? 0 : 1) - (b.read ? 0 : 1) || (a.read?.name ?? '').localeCompare(b.read?.name ?? ''));

  return (
    <div className="page homework-page">
      <header className="page-head">
        <h1>
          <Icon name="teachers" size={28} /> Check homework codes
        </h1>
        <p>
          Students who finish a homework set get a completion code. Paste the codes they send you below, one per line or all together, to see their names and scores. Everything stays in this browser.
        </p>
      </header>
      <section className="homework-how">
        <h2>How to set homework</h2>
        <ol>
          <li>Build a set under Teachers, then choose <strong>Set as homework</strong> to copy its link.</li>
          <li>Share the link with your class (Google Classroom, Teams, email). Students need no account.</li>
          <li>When they finish, they type their name and get a code to send back to you.</li>
          <li>Paste the codes here.{set ? ' Codes from a different set are flagged.' : ' Open this page from the set you gave to also check each code is for that set.'}</li>
        </ol>
      </section>
      <label className="homework-paste">
        <span>Completion codes</span>
        <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste codes here" spellCheck={false} />
      </label>
      {rows.length > 0 && (
        <>
          <p className="homework-sum" aria-live="polite">
            {good.length} of {rows.length} code{rows.length === 1 ? '' : 's'} check out{mean !== null ? ` · average ${mean}%` : ''}.
          </p>
          <table className="homework-table">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Score</th>
                <th scope="col">Day</th>
                <th scope="col">Check</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map(({ code, read }, i) => (
                <tr key={`${code}-${i}`} className={!read || !read.ok || (set && read.set !== set) ? 'bad' : ''}>
                  {read ? (
                    <>
                      <td>{read.name || '(no name)'}</td>
                      <td>
                        {read.right}/{read.total} ({Math.round((100 * read.right) / read.total)}%)
                      </td>
                      <td>{dayText(read.day)}</td>
                      <td>{!read.ok ? 'Changed: don’t trust this score' : set && read.set !== set ? 'A different set' : '✓ OK'}</td>
                    </>
                  ) : (
                    <td colSpan={4}>Not a completion code: {code.slice(0, 24)}…</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
