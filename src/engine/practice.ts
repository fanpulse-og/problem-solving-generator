/**
 * Marking a typed answer in practice mode. An answer is marked automatically
 * only when it is plainly a number or a short list of numbers (with units,
 * "x =", "or"); anything else, such as "Shown", an inequality, a surd or an
 * expression, is left for the student to mark against the worked solution.
 */
import type { Mistake, Question } from './types';

export type Marking = { kind: 'numbers'; values: number[]; ordered: boolean } | { kind: 'self' };

// Words that may sit beside the numbers without changing what the answer is.
const UNITS = new Set(
  'or and cm mm m km g kg mg l ml cl litre litres s sec secs second seconds min mins minute minutes h hr hrs hour hours day days week weeks month months year years mph p pence kph kmh km/h m/s per degrees degree units unit cm2 cm3 m2 m3 mm2 mm3 km2 n newtons j kn'.split(' '),
);

/**
 * The numbers in an answer, or null if it holds anything that is not a number,
 * a unit or a label. Reads fractions (3/4, \frac{3}{4}), mixed numbers,
 * standard form (3.2 × 10^5) and digit grouping (18 000 or 18,000). With
 * anyWords, other words are ignored: a student may type "63 trees".
 */
export function readNumbers(text: string, anyWords = false): number[] | null {
  let t = text
    .replace(/\$/g, ' ')
    .replace(/(-?)\s*\\[dt]?frac\{(\d+)\}\{(\d+)\}/g, ' $1$2/$3 ')
    .replace(/\\(times|cdot)/g, '×')
    .replace(/\\(,|;|!|quad|qquad| )/g, ' ')
    .replace(/\\text\{([^}]*)\}/g, ' $1 ')
    .replace(/\\(%|pounds)/g, ' ')
    .replace(/[−–]/g, '-')
    .replace(/[   ]/g, ' ')
    .replace(/\^\{(-?\d+)\}/g, '^$1')
    .replace(/[²³]/g, (c) => (c === '²' ? '2' : '3'))
    .toLowerCase();
  // Units with a power (cm^2, m^3, s^-1) are labels, not numbers.
  t = t.replace(/\b([a-z]+)\^(-?[123])\b/g, (m, w: string) => (UNITS.has(w) ? ` ${w} ` : m)).replace(/\b([a-z]+)([23])\b/g, (m, w: string) => (UNITS.has(w) ? ` ${w} ` : m));
  // Digit grouping.
  t = t.replace(/(\d)[ ,](?=\d{3}(?!\d))/g, '$1');
  const values: number[] = [];
  const take = (v: number) => {
    values.push(v);
    return ' ';
  };
  // Standard form, mixed numbers, fractions, then plain numbers.
  t = t.replace(/(-?\d+(?:\.\d+)?)\s*(?:×|x|\*)\s*10\s*\^\s*(-?\d+)/g, (_, a: string, b: string) => take(Number(a) * 10 ** Number(b)));
  t = t.replace(/(-?\d+(?:\.\d+)?)e(-?\d+)/g, (_, a: string, b: string) => take(Number(a) * 10 ** Number(b)));
  t = t.replace(/(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)/g, (_, s: string, w: string, n: string, d: string) => take((s ? -1 : 1) * (Number(w) + Number(n) / Number(d))));
  t = t.replace(/(-?\d+)\s*\/\s*(\d+)/g, (_, n: string, d: string) => take(Number(n) / Number(d)));
  // Positions matter for order, so plain numbers are read in one pass with the ones above.
  if (values.length && /\d/.test(t)) {
    // A mix of forms: read everything again in order of appearance.
    return readInOrder(text, anyWords);
  }
  t = t.replace(/-?\d+(?:\.\d+)?/g, (m) => take(Number(m)));
  const rest = t
    .replace(/\b[a-z]\s*=/g, ' ')
    .replace(/[£%°(),;:=+]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!anyWords && rest.some((w) => !UNITS.has(w))) return null;
  return values.length && values.every(Number.isFinite) ? values : null;
}

/** Fallback for answers mixing fractions and plain numbers: split on separators and read each piece. */
function readInOrder(text: string, anyWords: boolean): number[] | null {
  const pieces = text
    .replace(/\$/g, ' ')
    .split(/\bor\b|\band\b|[,;:()]/i)
    .map((s) => s.trim())
    .filter(Boolean);
  if (pieces.length < 2) return null;
  const out: number[] = [];
  for (const piece of pieces) {
    const v = readNumbers(piece, anyWords);
    if (!v || v.length !== 1) return null;
    out.push(v[0]);
  }
  return out;
}

/** How a printed answer will be marked. */
export function marking(answer: string): Marking {
  const values = readNumbers(answer);
  if (!values || values.length > 4) return { kind: 'self' };
  // "x = 2 or x = 5" may be typed either way round; a ratio, a coordinate or "x = 2, y = 5" may not.
  return { kind: 'numbers', values, ordered: !/\bor\b/i.test(answer.replace(/\$/g, ' ')) };
}

const same = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));

/** True or false for an answer that can be marked automatically; null when the student must mark it. */
export function isCorrect(answer: string, typed: string): boolean | null {
  const m = marking(answer);
  if (m.kind === 'self') return null;
  const got = readNumbers(typed, true);
  if (!got || got.length !== m.values.length) return false;
  if (m.ordered) return got.every((g, i) => same(g, m.values[i]));
  const want = [...m.values].sort((a, b) => a - b);
  return [...got].sort((a, b) => a - b).every((g, i) => same(g, want[i]));
}

// ---------------------------------------------------------------- Feedback on a wrong answer

/** The numbers typed match these values (in order, or in any order for "x = 2 or x = 5" answers). */
const matches = (got: number[], values: number[], ordered: boolean) => {
  if (got.length !== values.length) return false;
  if (ordered) return got.every((g, i) => same(g, values[i]));
  const want = [...values].sort((a, b) => a - b);
  return [...got].sort((a, b) => a - b).every((g, i) => same(g, want[i]));
};

/** Out by a power of ten: the digits are right but the size is not. */
const powerOfTen = (g: number, a: number) => a !== 0 && g !== 0 && [10, 100, 1000].some((k) => same(g, a * k) || same(g * k, a));

/**
 * What to tell a student whose typed answer is wrong: the question type's own
 * list of common mistakes first, then checks that suit any answer (right
 * numbers in the wrong order, a rounding slip, a power of ten, the sign).
 * Null when there is nothing more useful to say than "not quite".
 */
export function diagnose(q: Question, part: number, typed: string): string | null {
  const m = marking(q.answers[part]?.text ?? '');
  if (m.kind === 'self') return null;
  const got = readNumbers(typed, true);
  if (!got || matches(got, m.values, m.ordered)) return null;

  let listed: Mistake[] = [];
  try {
    listed = q.template.mistakes?.(q.vars) ?? [];
  } catch {
    // A slip in a mistake list must never stop the answer being marked.
  }
  for (const k of listed) {
    const values = typeof k.value === 'number' ? [k.value] : typeof k.value === 'string' ? (readNumbers(k.value, true) ?? []) : k.value;
    // A "mistake" that happens to be the right answer for these numbers says nothing.
    if ((k.part ?? 0) === part && !matches(values, m.values, m.ordered) && matches(got, values, m.ordered)) return k.say;
  }

  if (got.length !== m.values.length) {
    return m.values.length > 1 ? `This part needs ${m.values.length} numbers${m.ordered ? ', in order' : ''}. Check you have given all of them.` : null;
  }
  if (m.ordered && got.length > 1 && matches(got, m.values, false)) return 'You have the right numbers, but in the wrong order. Check which one comes first.';
  const each = (test: (g: number, a: number) => boolean) => got.every((g, i) => test(g, m.values[i]) || same(g, m.values[i])) && got.some((g, i) => test(g, m.values[i]));
  if (each((g, a) => a !== 0 && !same(g, a) && same(g, -a))) return 'Check the sign: should it be positive or negative?';
  if (each(powerOfTen)) return 'Your digits look right, but the size is out by a factor of 10, 100 or 1000. Check the place value and the units (pence or pounds, cm or m).';
  // Whole numbers either side are a different answer, not a rounding slip.
  if (each((g, a) => !same(g, a) && !(Number.isInteger(a) && Number.isInteger(g)) && Math.abs(g - a) <= 0.01 * Math.abs(a) + 1e-9)) {
    return 'Very close. Check your rounding: keep full accuracy until the end, then round to the accuracy the question asks for.';
  }
  return null;
}
