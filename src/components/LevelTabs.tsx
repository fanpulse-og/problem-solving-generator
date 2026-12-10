import type { Tier } from '../engine/types';
import { radio, radioKeys } from './radioKeys';

/** The five levels, with the years or grades each is for. */
export const LEVEL_CHOICES: { tier: Tier; label: string; sub: string }[] = [
  { tier: 'KS3', label: 'KS3', sub: 'Years 7–9' },
  { tier: 'F', label: 'Foundation', sub: 'GCSE grades 1–5' },
  { tier: 'H', label: 'Higher', sub: 'GCSE grades 4–9' },
  { tier: 'Y12', label: 'Year 12', sub: 'AS level' },
  { tier: 'Y13', label: 'Year 13', sub: 'A-level' },
];

export const levelName = (tier: Tier) => {
  const c = LEVEL_CHOICES.find((l) => l.tier === tier)!;
  return tier === 'F' || tier === 'H' ? `GCSE ${c.label}` : c.label;
};

/** A row of level buttons (a radio group). `levels` overrides the labels. */
export function LevelTabs({ tier, onLevel, levels, big }: { tier: Tier; onLevel: (t: Tier) => void; levels?: { tier: Tier; label: string }[]; big?: boolean }) {
  const choices = levels ? levels.map((l) => ({ ...l, sub: LEVEL_CHOICES.find((c) => c.tier === l.tier)?.sub ?? '' })) : LEVEL_CHOICES;
  return (
    <div className={big ? 'level-tabs-row big' : 'level-tabs-row'} role="radiogroup" aria-label="Level" onKeyDown={radioKeys}>
      {choices.map((c) => (
        <button key={c.tier} type="button" {...radio(tier === c.tier)} onClick={() => onLevel(c.tier)}>
          <strong>{c.label}</strong>
          {big && <small>{c.sub}</small>}
        </button>
      ))}
    </div>
  );
}
