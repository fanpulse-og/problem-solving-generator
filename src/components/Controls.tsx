import { useEffect, useMemo, useState } from 'react';
import { radio, radioKeys } from './radioKeys';
import { eligibleTemplates, type SetOptions } from '../engine/generate';
import { TEMPLATES, subtopicsByStrand } from '../engine/registry';
import { LEVELS, STRANDS, TIERS, isALevel, type Level, type Strand, type Tier } from '../engine/types';

interface Props {
  options: SetOptions;
  onChange: (o: SetOptions) => void;
  onGenerate: () => void;
  /** Locked questions are kept when generating again. */
  lockedCount?: number;
}

function toggle<T>(list: T[], x: T): T[] {
  return list.includes(x) ? list.filter((y) => y !== x) : [...list, x];
}

const toggleSet = (set: Set<string>, x: string, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(x);
  else next.delete(x);
  return next;
};

/** A strand is off, all of it ("All" ticked, no sub-topics picked) or some of it (picked sub-topics only). */
export function strandState(o: SetOptions, s: Strand, list: string[]): 'off' | 'all' | 'some' {
  if (!o.strands.includes(s)) return 'off';
  return list.some((st) => o.subtopics.includes(st)) ? 'some' : 'all';
}

/** Tick or untick "All" for a strand. */
export function pickStrand(o: SetOptions, s: Strand, list: string[]): SetOptions {
  const subtopics = o.subtopics.filter((x) => !list.includes(x));
  return strandState(o, s, list) === 'all' ? { ...o, strands: o.strands.filter((x) => x !== s), subtopics } : { ...o, strands: o.strands.includes(s) ? o.strands : [...o.strands, s], subtopics };
}

/** Tick or untick one sub-topic: ticking one from nothing chooses just that sub-topic. */
export function pickSubtopic(o: SetOptions, s: Strand, st: string, list: string[]): SetOptions {
  if (o.subtopics.includes(st)) {
    const subtopics = o.subtopics.filter((x) => x !== st);
    const left = list.some((x) => subtopics.includes(x));
    return { ...o, subtopics, strands: left ? o.strands : o.strands.filter((x) => x !== s) };
  }
  return { ...o, strands: o.strands.includes(s) ? o.strands : [...o.strands, s], subtopics: [...o.subtopics, st] };
}

/** Switch tier, dropping any ticked sub-topics (and emptied strands) that the new tier doesn't have. */
export function withTier(o: SetOptions, tier: Tier): SetOptions {
  const subs = subtopicsByStrand(tier);
  const strands = o.strands.filter((s) => (subs.get(s) ?? []).length > 0);
  const offered = strands.flatMap((s) => subs.get(s) ?? []);
  // A strand whose picked sub-topics all disappear falls back to the whole strand.
  return { ...o, tier, strands, subtopics: o.subtopics.filter((x) => offered.includes(x)), calc: isALevel(tier) ? 'any' : o.calc };
}

/** What each difficulty means, for someone choosing for the first time. */
const LEVEL_HINTS: Record<Level, string> = {
  skill: 'drills on one method',
  foundational: 'guided, step by step',
  core: 'exam-style problem',
  stretch: 'harder, less familiar',
};

/**
 * A number box that lets you type freely: clearing it and typing 20 gives 20,
 * where clamping on every key would turn the empty box into the minimum first.
 * Values in range apply at once; anything else is pulled into range when you leave the box.
 */
function NumberField({ label, min, max, value, disabled, onChange }: { label: string; min: number; max: number; value: number; disabled: boolean; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const settle = () => {
    const n = Math.round(Number(text));
    const fixed = text.trim() === '' || !Number.isFinite(n) ? value : Math.max(min, Math.min(max, n));
    setText(String(fixed));
    if (fixed !== value) onChange(fixed);
  };
  return (
    <input
      aria-label={label}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      value={text}
      disabled={disabled}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value);
        if (e.target.value !== '' && Number.isInteger(n) && n >= min && n <= max) onChange(n);
      }}
      onBlur={settle}
      onKeyDown={(e) => e.key === 'Enter' && settle()}
    />
  );
}

export function Controls({ options: o, onChange, onGenerate, lockedCount = 0 }: Props) {
  // Only the sub-topics taught at this tier (Edexcel Foundation / Higher content, KS3 programme of study).
  const hasSkills = TEMPLATES.some((t) => t.tiers.includes(o.tier) && t.levels.includes('skill'));
  const subs = useMemo(() => subtopicsByStrand(o.tier, o.levels), [o.tier, o.levels]);
  // Strands start open when something in them is chosen.
  const [open, setOpen] = useState<Set<string>>(() => new Set(o.strands));
  const matching = eligibleTemplates(TEMPLATES, o).length;

  return (
    <form
      className="controls"
      onSubmit={(e) => {
        e.preventDefault();
        onGenerate();
      }}
    >
      <fieldset>
        <legend>Key stage / tier</legend>
        <div className="seg tiers" role="radiogroup" aria-label="Key stage or tier" onKeyDown={radioKeys}>
          {TIERS.map((t) => (
            <button type="button" key={t.id} {...radio(o.tier === t.id)} onClick={() => onChange(withTier(o, t.id))}>
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Topics</legend>
        <p className="hint">
          Leave all unticked for a mix of everything.
          {o.strands.length > 0 && (
            <>
              {' '}
              <button type="button" className="link" onClick={() => onChange({ ...o, strands: [], subtopics: [] })}>
                Clear topics
              </button>
            </>
          )}
        </p>
        <div className="strand-list">
          {STRANDS.map((s) => {
            const list = subs.get(s) ?? [];
            if (list.length === 0) return null;
            const state = strandState(o, s, list);
            const picked = list.filter((st) => o.subtopics.includes(st)).length;
            return (
              <details key={s} className={`strand ${state}`} open={open.has(s)} onToggle={(e) => {
                  const isOpen = e.currentTarget.open; // read now: the event is gone by the time the updater runs
                  setOpen((prev) => toggleSet(prev, s, isOpen));
                }}>
                <summary>
                  <span className="strand-name">{s}</span>
                  <span className="strand-state">{state === 'all' ? 'All' : state === 'some' ? `${picked} of ${list.length}` : ''}</span>
                </summary>
                <div className="subtopics">
                  <label className="check small all-row">
                    <input type="checkbox" checked={state === 'all'} onChange={() => onChange(pickStrand(o, s, list))} />
                    All {s.toLowerCase().replace('&', 'and')} topics
                  </label>
                  {list.map((st) => (
                    <label key={st} className="check small">
                      <input type="checkbox" checked={o.subtopics.includes(st)} onChange={() => onChange(pickSubtopic(o, s, st, list))} />
                      {st}
                    </label>
                  ))}
                </div>
              </details>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend>Difficulty</legend>
        {/* Skill drills exist only for some tiers; hide the box where there are none. */}
        {LEVELS.filter((l) => l.id !== 'skill' || hasSkills || o.levels.includes('skill')).map((l) => (
          <label key={l.id} className="check">
            <input type="checkbox" checked={o.levels.includes(l.id)} onChange={() => onChange({ ...o, levels: toggle<Level>(o.levels, l.id) })} />
            <span>
              {l.label} <span className="level-hint">{LEVEL_HINTS[l.id]}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {!isALevel(o.tier) && (
      <fieldset>
        <legend>Calculator</legend>
        <div className="seg" role="radiogroup" aria-label="Calculator" onKeyDown={radioKeys}>
          {(
            [
              ['any', 'Either'],
              ['non-calc', 'Non-calculator'],
              ['calc', 'Calculator'],
            ] as const
          ).map(([id, label]) => (
            <button type="button" key={id} {...radio(o.calc === id)} onClick={() => onChange({ ...o, calc: id })}>
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      )}

      <fieldset>
        <legend>Size of the set</legend>
        <div className="target-row">
          <label className="check">
            <input type="radio" name="target" checked={o.target !== 'marks'} onChange={() => onChange({ ...o, target: 'count' })} />
            Number of questions
          </label>
          <NumberField label="Number of questions" min={1} max={30} value={o.count} disabled={o.target === 'marks'} onChange={(count) => onChange({ ...o, count })} />
        </div>
        <div className="target-row">
          <label className="check">
            <input type="radio" name="target" checked={o.target === 'marks'} onChange={() => onChange({ ...o, target: 'marks' })} />
            About this many marks
          </label>
          <NumberField label="Total marks" min={5} max={120} value={o.marks ?? 30} disabled={o.target !== 'marks'} onChange={(marks) => onChange({ ...o, marks })} />
        </div>
      </fieldset>

      <button type="submit" className="primary big" disabled={matching === 0 || o.levels.length === 0}>
        {lockedCount ? `Generate (keeping ${lockedCount} locked)` : 'Generate questions'}
      </button>
      <p className="hint" aria-live="polite">
        {o.levels.length === 0
          ? 'Tick at least one difficulty to generate.'
          : matching === 0
            ? 'No questions match these choices yet. Try more topics or another calculator setting.'
            : `${matching} question type${matching === 1 ? '' : 's'} match.`}
      </p>
    </form>
  );
}
