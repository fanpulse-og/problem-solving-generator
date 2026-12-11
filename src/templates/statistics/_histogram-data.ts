// Shared data for the histogram question types (files starting with _ are not templates).
import { diagram } from '../../engine/blocks';
import { ensure } from '../../engine/format';
import { Q } from '../../engine/rational';
import type { Rng } from '../../engine/rng';

export const HIST_CONTEXTS = [
  { axis: 'Time (t seconds)', sym: 't', unit: 'seconds', things: 'runners', about: 'the times, in seconds, that some runners took to run 400 metres', unitW: 10, start: 50 },
  { axis: 'Length (l mm)', sym: 'l', unit: 'mm', things: 'leaves', about: 'the lengths, in mm, of some leaves', unitW: 10, start: 20 },
  { axis: 'Mass (m grams)', sym: 'm', unit: 'grams', things: 'potatoes', about: 'the masses, in grams, of some potatoes', unitW: 20, start: 100 },
  { axis: 'Distance (d km)', sym: 'd', unit: 'km', things: 'people', about: 'the distances, in km, that some people travel to work', unitW: 5, start: 0 },
] as const;

export interface HistData {
  ctx: number;
  bounds: number[]; // class boundaries
  k: number[]; // bar heights in small grid squares
  s: Q; // frequency density per small grid square
}

export const width = (h: HistData, i: number) => h.bounds[i + 1] - h.bounds[i];
export const fd = (h: HistData, i: number) => h.s.mul(h.k[i]);
export const freq = (h: HistData, i: number) => fd(h, i).mul(width(h, i));
export const total = (h: HistData) => h.k.reduce((t, _, i) => t.add(freq(h, i)), Q.of(0));
export const classes = (h: HistData) => h.k.map((_, i) => [h.bounds[i], h.bounds[i + 1]] as [number, number]);

/** Five classes of unequal width, whole-number frequencies, bars readable on the grid. */
export function makeHist(rng: Rng): HistData {
  const ctx = rng.int(0, HIST_CONTEXTS.length - 1);
  const c = HIST_CONTEXTS[ctx];
  const widths = rng.shuffle([1, 1, 2, 2, 3, 4]).slice(0, 5).map((w) => w * c.unitW);
  const bounds: number[] = [c.start];
  widths.forEach((w) => bounds.push(bounds[bounds.length - 1] + w));
  ensure(new Set(widths).size >= 3, 'clearly unequal widths');
  const s = rng.pick([Q.of(1, 10), Q.of(1, 5), Q.of(1, 2), Q.of(1)]);
  const k = widths.map(() => rng.int(2, 14));
  const h: HistData = { ctx, bounds, k, s };
  ensure(k.every((_, i) => freq(h, i).isInt() && freq(h, i).toInt() >= 2), 'whole-number frequencies');
  ensure(k.reduce((a, b) => a + b, 0) / k.length >= 5, 'bars tall enough to read');
  const n = total(h).toNumber();
  ensure(n >= 30 && n <= 400, 'a realistic number of things');
  return h;
}

/** The histogram; `show` says which bars are drawn. */
export function histDiagram(h: HistData, show: boolean[], hideScale = false) {
  return diagram({
    type: 'histogram',
    classes: classes(h),
    densities: h.k.map((_, i) => (show[i] ? fd(h, i).toNumber() : null)),
    xLabel: HIST_CONTEXTS[h.ctx].axis,
    yLabel: 'Frequency density',
    gridStep: h.s.toNumber(),
    hideScale,
    // The axis is tall enough for every bar, drawn or not.
    yMax: Math.max(...h.k.map((_, i) => fd(h, i).toNumber())),
  });
}

/** "50 < t ≤ 60" */
export const classLabel = (h: HistData, i: number) => `${h.bounds[i]} < $${HIST_CONTEXTS[h.ctx].sym}$ ≤ ${h.bounds[i + 1]}`;
