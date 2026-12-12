/**
 * Starter of the day: five questions per level, the same for everyone on the
 * same day, so a class can do it together and a student at home gets the
 * same set. Built from the date alone, with no server.
 */
import type { SetOptions } from './generate';
import type { Tier } from './types';

export const STARTER_COUNT = 5;

/** A local calendar day as YYYY-MM-DD. */
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The set's seed: the day and the level. */
export const starterSeed = (tier: Tier, now = new Date()) => `today-${day(now)}-${tier}`;

/** Questions from across the course, easier and middle levels only: a warm-up, not a test. */
export function starterOptions(tier: Tier): SetOptions {
  return { tier, strands: [], subtopics: [], levels: ['foundational', 'core'], styles: [], calc: 'any', count: STARTER_COUNT, target: 'count' };
}

/** "Starter for Saturday 12 December". */
export const starterTitle = (now = new Date()) => `Starter for ${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`;
