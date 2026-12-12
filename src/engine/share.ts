/**
 * Homework and challenges without accounts or a server.
 *
 * Homework: a student who finishes a set gets a completion code holding their
 * name, score, the set and the day, sealed with a check value. The teacher
 * pastes the codes into the checker, which reads them back and flags any that
 * were changed or belong to a different set. The check stops casual editing
 * (changing 3/10 to 9/10), not a determined programmer: the method is in the
 * page, as anything without a server must be.
 *
 * Challenges: a link to the same questions carrying the sender's score and time.
 */

/** A 53-bit string hash (cyrb53), in base 36. */
function hash(s: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36).padStart(11, '0');
}

const toB64 = (s: string) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (s: string) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

/** A short fingerprint of a set of questions. */
export const setPrint = (codes: string[]) => hash(codes.join(','), 7).slice(0, 6);

const seal = (body: string) => hash(`mps-homework|${body}`, 11).slice(-6);

export interface Completion {
  name: string;
  right: number;
  total: number;
  /** The set's fingerprint (setPrint). */
  set: string;
  /** YYYY-MM-DD. */
  day: string;
}

/** The longest name kept in a code. */
export const NAME_MAX = 40;

export function completionCode(c: Completion): string {
  const name = c.name.replace(/[|\n\r]/g, ' ').trim().slice(0, NAME_MAX);
  const body = [name, c.right, c.total, c.set, c.day.replace(/-/g, '')].join('|');
  return toB64(`${body}|${seal(body)}`);
}

/** What a completion code says, and whether its check value still matches; null if it isn't a code at all. */
export function readCompletion(code: string): (Completion & { ok: boolean }) | null {
  try {
    const parts = fromB64(code.trim()).split('|');
    if (parts.length !== 6) return null;
    const [name, right, total, set, day, check] = parts;
    if (!/^\d+$/.test(right) || !/^\d+$/.test(total) || !/^\d{8}$/.test(day)) return null;
    const body = parts.slice(0, 5).join('|');
    return { name, right: Number(right), total: Number(total), set, day: `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`, ok: check === seal(body) && Number(right) <= Number(total) };
  } catch {
    return null;
  }
}

export interface Challenge {
  right: number;
  total: number;
  /** Time taken, in seconds. */
  seconds: number;
}

/** "7-10-252": 7 of 10 parts right in 252 seconds. */
export const challengeParam = (c: Challenge) => `${c.right}-${c.total}-${Math.round(c.seconds)}`;

export function readChallenge(s: string | null | undefined): Challenge | null {
  const m = /^(\d{1,3})-(\d{1,3})-(\d{1,6})$/.exec(s ?? '');
  if (!m) return null;
  const [right, total, seconds] = m.slice(1).map(Number);
  return right <= total && total > 0 ? { right, total, seconds } : null;
}

/** Who did better: more parts right wins, then the faster time. */
export function challengeResult(mine: Challenge, theirs: Challenge): 'win' | 'lose' | 'draw' {
  const a = mine.right / mine.total;
  const b = theirs.right / theirs.total;
  if (a !== b) return a > b ? 'win' : 'lose';
  if (Math.abs(mine.seconds - theirs.seconds) < 1) return 'draw';
  return mine.seconds < theirs.seconds ? 'win' : 'lose';
}
