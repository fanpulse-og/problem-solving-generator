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
  /** Questions finished on each day (local date, YYYY-MM-DD), for the daily goal and streak. */
  days: Record<string, number>;
  /** Questions a day the student is aiming for. */
  goal: number;
}

export const GOALS = [5, 10, 20] as const;
const DEFAULT_GOAL = 10;
const EMPTY: Progress = { types: {}, sessions: [], days: {}, goal: DEFAULT_GOAL };
const MAX_SESSIONS = 30;
/** Days of history kept: enough for a long streak. */
const MAX_DAYS = 400;

export function loadProgress(): Progress {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return EMPTY;
    const p = JSON.parse(raw) as Partial<Progress>;
    const obj = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
    return {
      types: obj(p.types) as Progress['types'],
      sessions: Array.isArray(p.sessions) ? p.sessions : [],
      days: obj(p.days) as Progress['days'],
      goal: GOALS.includes(p.goal as never) ? (p.goal as number) : DEFAULT_GOAL,
    };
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

/** A local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Count one marked question: `right` of its `total` parts. */
export function recordQuestion(p: Progress, templateId: string, right: number, total: number, now = new Date()): Progress {
  const was = p.types[templateId] ?? { right: 0, total: 0, last: '' };
  const today = dayKey(now);
  const days = Object.fromEntries(
    Object.entries({ ...p.days, [today]: (p.days[today] ?? 0) + 1 })
      .sort((a, b) => (a[0] < b[0] ? 1 : -1))
      .slice(0, MAX_DAYS),
  );
  const next = { ...p, days, types: { ...p.types, [templateId]: { right: was.right + right, total: was.total + total, last: now.toISOString() } } };
  store(next);
  return next;
}

export function recordSession(p: Progress, s: Omit<Session, 'at'>, now = new Date()): Progress {
  const next = { ...p, sessions: [{ ...s, at: now.toISOString() }, ...p.sessions].slice(0, MAX_SESSIONS) };
  store(next);
  return next;
}

export function setGoal(p: Progress, goal: number): Progress {
  const next = { ...p, goal };
  store(next);
  return next;
}

/** Wipes the scores, history and any set in progress; the daily goal stays. */
export function clearProgress(p: Progress): Progress {
  const next = { ...EMPTY, goal: p.goal };
  store(next);
  storeResume(null);
  return next;
}

/**
 * Progress packed into a link, to carry it to another device without an
 * account. It travels after the # of the address, which browsers never send
 * to a server.
 */
export function packProgress(p: Progress): string {
  const json = JSON.stringify({ t: Object.fromEntries(Object.entries(p.types).map(([id, x]) => [id, [x.right, x.total, x.last.slice(0, 10)]])), s: p.sessions, d: p.days, g: p.goal });
  return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** The progress in a packed link, or null if it is damaged. */
export function unpackProgress(code: string): Progress | null {
  try {
    const raw = JSON.parse(decodeURIComponent(escape(atob(code.replace(/-/g, '+').replace(/_/g, '/')))));
    const ok = (x: unknown) => x && typeof x === 'object' && !Array.isArray(x);
    if (!ok(raw) || !ok(raw.t)) return null;
    const types: Progress['types'] = {};
    for (const [id, v] of Object.entries(raw.t as Record<string, unknown>)) {
      if (!Array.isArray(v) || v.length !== 3) continue;
      const [right, total, last] = v;
      if (Number.isInteger(right) && Number.isInteger(total) && right >= 0 && total >= right && typeof last === 'string') types[id] = { right, total, last };
    }
    const days: Progress['days'] = {};
    for (const [k, n] of Object.entries(ok(raw.d) ? (raw.d as Record<string, unknown>) : {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isInteger(n)) days[k] = n as number;
    const sessions = (Array.isArray(raw.s) ? raw.s : []).filter((x: Session) => x && typeof x.at === 'string' && typeof x.title === 'string' && Number.isInteger(x.right) && Number.isInteger(x.total)).slice(0, MAX_SESSIONS);
    return { types, sessions, days, goal: GOALS.includes(raw.g) ? raw.g : DEFAULT_GOAL };
  } catch {
    return null;
  }
}

/**
 * Carried progress added to this device's: for each question type the more
 * recently practised record wins (so carrying back and forth never counts a
 * question twice), and each day keeps its larger count.
 */
export function mergeProgress(here: Progress, carried: Progress): Progress {
  const types = { ...here.types };
  for (const [id, x] of Object.entries(carried.types)) if (!types[id] || x.last > types[id].last) types[id] = x;
  const days = { ...here.days };
  for (const [k, n] of Object.entries(carried.days)) days[k] = Math.max(days[k] ?? 0, n);
  const seen = new Set(here.sessions.map((s) => s.at));
  const sessions = [...here.sessions, ...carried.sessions.filter((s) => !seen.has(s.at))].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, MAX_SESSIONS);
  const next = { ...here, types, days, sessions };
  store(next);
  return next;
}

/** Questions finished today. */
export const doneToday = (p: Progress, now = new Date()) => p.days[dayKey(now)] ?? 0;

/**
 * Days in a row with at least one question finished, up to today. A streak is
 * still alive if today has nothing yet but yesterday did.
 */
export function streak(p: Progress, now = new Date()): number {
  let d = p.days[dayKey(now)] ? now : addDays(now, -1);
  let n = 0;
  while (p.days[dayKey(d)]) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** This week, Monday to Sunday: whether each day had practice. */
export function thisWeek(p: Progress, now = new Date()): { key: string; label: string; name: string; done: boolean; today: boolean; future: boolean }[] {
  const monday = addDays(now, -((now.getDay() + 6) % 7));
  const today = dayKey(now);
  return ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((name, i) => {
    const key = dayKey(addDays(monday, i));
    return { key, label: name[0], name, done: !!p.days[key], today: key === today, future: key > today };
  });
}

/**
 * Stars for a topic: 1 for trying it, 2 at 60% or more, 3 at 85% or more over
 * at least 10 parts (so one lucky question isn't mastery).
 */
export function stars(t: { right: number; total: number } | null): 0 | 1 | 2 | 3 {
  if (!t || !t.total) return 0;
  const pct = percent(t);
  return pct >= 85 && t.total >= 10 ? 3 : pct >= 60 ? 2 : 1;
}
export const STAR_WORDS = ['Not tried yet', 'Work on this', 'Nearly there', 'Mastered'] as const;

/** One question part way through a practice set. */
export interface QuestionState {
  typed: string[];
  tries: number;
  results: ('right' | 'wrong' | null)[];
  revealed: boolean;
  hint: boolean;
  /** What was said about each part's last wrong answer (see diagnose), if anything. */
  notes?: (string | null)[];
  /** How many steps of the worked solution have been shown, one at a time. */
  steps?: number;
}

/** A practice set left part way through, so the student can carry on. */
export interface Resume {
  codes: string[];
  /** The set's own title (as in the link). */
  title: string;
  /** What it was called on screen, e.g. "GCSE Higher: mixed practice". */
  label: string;
  tier: Tier;
  minutes: number;
  /** Seconds left on a timed paper; null with no timer. */
  left: number | null;
  index: number;
  state: QuestionState[];
  at: string;
}

const RESUME_KEY = 'mps.resume.v1';

export function loadResume(): Resume | null {
  try {
    const raw = localStorage.getItem(RESUME_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw) as Resume;
    const ok = Array.isArray(r.codes) && Array.isArray(r.state) && r.codes.length === r.state.length && r.codes.length > 0 && TIER_IDS.includes(r.tier) && typeof r.label === 'string';
    return ok ? r : null;
  } catch {
    return null;
  }
}

export function storeResume(r: Resume | null) {
  try {
    if (r) localStorage.setItem(RESUME_KEY, JSON.stringify(r));
    else localStorage.removeItem(RESUME_KEY);
  } catch {
    /* storage blocked or full */
  }
}

/** How far through a saved set: questions finished and parts right. */
export function resumeTally(r: Resume): { finished: number; right: number; parts: number } {
  let finished = 0;
  let right = 0;
  let parts = 0;
  for (const s of r.state) {
    if (s.results.length && s.results.every((x) => x !== null)) finished++;
    right += s.results.filter((x) => x === 'right').length;
    parts += s.results.filter((x) => x !== null).length;
  }
  return { finished, right, parts };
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
