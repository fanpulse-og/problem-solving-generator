import { METHODS } from '../content/methods';
import { MathText } from './Math';

/** How to answer this kind of question, in a few steps; nothing if no card has been written yet. */
export function MethodCard({ id, title }: { id: string; title?: string }) {
  const m = METHODS[id];
  if (!m) return null;
  return (
    <div className="method-card">
      {title && <h2>{title}</h2>}
      <ol>
        {m.steps.map((s, i) => (
          <li key={i}>
            <MathText text={s} />
          </li>
        ))}
      </ol>
      {m.watch && (
        <p className="method-watch">
          <strong>Watch out:</strong> <MathText text={m.watch} />
        </p>
      )}
    </div>
  );
}
