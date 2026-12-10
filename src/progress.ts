import type { Tier } from './engine/types';

/**
 * What a student has done, kept in this browser only (no accounts): their
 * level, how they got on with each question type, and their recent practice
 * sessions. Everything here fails quietly if storage is blocked or full.
 */
const LEVEL_KEY = 'mps.level';
const PROGRESS_KEY = 'mps.progress.v1';

const TIER_IDS: Tier[] = ['KS3', 'F', 'H', 'Y12', 'Y13'];

export function loadLevel(): Tier | null {
  try {
    const t = localStorage.getItem(LEVEL_KEY) as Tier | null;
    return t && TIER_IDS.includes(t) ? t : null;
  } catch {
    return null;
  }
}

export function storeLevel(tier: Tier) {
  try {
    localStorage.setItem(LEVEL_KEY, tier);
  } catch {
    /* storage blocked */
  }
}

/** Parts right out of parts tried, for one question type. */
export interface Tally {
  right: number;
  total: number;
  /** ISO date of the last try. */
  last: string;
}

export interface Session {
  at: string;
  title: string;
  tier: Tier;
  right: number;
  total: number;
}

export interface Progress {
  /** By template id. */
  types: Record<string, Tally>;
  /** Newest first. */
  sessions: Session[];
}

const EMPTY: Progress = { types: {}, sessions: [] };
const MAX_SESSIONS = 30;

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return EMPTY;
    const p = JSON.parse(raw) as Partial<Progress>;
    return { types: p.types && typeof p.types === 'object' ? p.types : {}, sessions: Array.isArray(p.sessions) ? p.sessions : [] };
  } catch {
    return EMPTY;
  }
}

function store(p: Progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    /* storage blocked or full */
  }
}

/** Count one marked question: `right` of its `total` parts. */
export function recordQuestion(p: Progress, templateId: string, right: number, total: number, now = new Date()): Progress {
  const was = p.types[templateId] ?? { right: 0, total: 0, last: '' };
  const next = { ...p, types: { ...p.types, [templateId]: { right: was.right + right, total: was.total + total, last: now.toISOString() } } };
  store(next);
  return next;
}

export function recordSession(p: Progress, s: Omit<Session, 'at'>, now = new Date()): Progress {
  const next = { ...p, sessions: [{ ...s, at: now.toISOString() }, ...p.sessions].slice(0, MAX_SESSIONS) };
  store(next);
  return next;
}

export function clearProgress(): Progress {
  store(EMPTY);
  return EMPTY;
}

/** Combined tally of several question types (a topic), or null if none has been tried. */
export function tallyOf(p: Progress, templateIds: string[]): { right: number; total: number } | null {
  let right = 0;
  let total = 0;
  for (const id of templateIds) {
    const t = p.types[id];
    if (t) {
      right += t.right;
      total += t.total;
    }
  }
  return total ? { right, total } : null;
}

export const percent = (t: { right: number; total: number }) => Math.round((100 * t.right) / t.total);
