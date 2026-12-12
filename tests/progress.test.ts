import { describe, expect, it } from 'vitest';
import { dayKey, doneToday, loadProgress, mergeProgress, packProgress, recordQuestion, resumeTally, stars, streak, thisWeek, unpackProgress, type Progress, type Resume } from '../src/progress';

const empty = (): Progress => ({ types: {}, sessions: [], days: {}, goal: 10 });
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

describe('daily goal and streak', () => {
  it('counts questions per local day', () => {
    let p = empty();
    p = recordQuestion(p, 'a', 1, 2, at(2026, 12, 10, 9));
    p = recordQuestion(p, 'b', 2, 2, at(2026, 12, 10, 23));
    p = recordQuestion(p, 'a', 0, 1, at(2026, 12, 11, 0));
    expect(p.days).toEqual({ '2026-12-10': 2, '2026-12-11': 1 });
    expect(doneToday(p, at(2026, 12, 10))).toBe(2);
    expect(p.types.a).toMatchObject({ right: 1, total: 3 });
  });

  it('keeps a streak alive until a whole day is missed', () => {
    const p = { ...empty(), days: { '2026-12-06': 1, '2026-12-08': 3, '2026-12-09': 1, '2026-12-10': 2 } };
    expect(streak(p, at(2026, 12, 10))).toBe(3);
    // Nothing yet today, but yesterday counts.
    expect(streak(p, at(2026, 12, 11))).toBe(3);
    expect(streak(p, at(2026, 12, 12))).toBe(0);
    expect(streak(empty(), at(2026, 12, 10))).toBe(0);
  });

  it('streaks cross month and year ends', () => {
    const p = { ...empty(), days: { '2026-12-31': 1, '2027-01-01': 1 } };
    expect(streak(p, at(2027, 1, 1))).toBe(2);
    expect(dayKey(at(2027, 1, 1))).toBe('2027-01-01');
  });

  it('shows this week from Monday to Sunday', () => {
    // 10 December 2026 is a Thursday.
    const p = { ...empty(), days: { '2026-12-07': 1, '2026-12-10': 4, '2026-12-06': 1 } };
    const w = thisWeek(p, at(2026, 12, 10));
    expect(w.map((d) => d.label).join('')).toBe('MTWTFSS');
    expect(w.map((d) => d.key)[0]).toBe('2026-12-07');
    expect(w.map((d) => (d.done ? 1 : 0)).join('')).toBe('1001000');
    expect(w.findIndex((d) => d.today)).toBe(3);
    expect(w.filter((d) => d.future).length).toBe(3);
    // On a Sunday the week still starts on the Monday before.
    expect(thisWeek(p, at(2026, 12, 13))[0].key).toBe('2026-12-07');
  });

  it('loads old saved progress without days or a goal', () => {
    // No localStorage under the tests: loading falls back to an empty record with the defaults.
    const p = loadProgress();
    expect(p.days).toEqual({});
    expect(p.goal).toBe(10);
  });
});

describe('topic stars', () => {
  it('gives 1 for trying, 2 from 60%, 3 from 85% over 10 or more parts', () => {
    expect(stars(null)).toBe(0);
    expect(stars({ right: 0, total: 2 })).toBe(1);
    expect(stars({ right: 3, total: 5 })).toBe(2);
    expect(stars({ right: 5, total: 5 })).toBe(2);
    expect(stars({ right: 9, total: 10 })).toBe(3);
    expect(stars({ right: 17, total: 20 })).toBe(3);
    expect(stars({ right: 16, total: 20 })).toBe(2);
  });
});

describe('carry on where you left off', () => {
  it('counts finished questions and parts right', () => {
    const r: Resume = {
      codes: ['x', 'y', 'z'],
      title: 'Problem solving',
      label: 'GCSE Higher: mixed practice',
      tier: 'H',
      minutes: 0,
      left: null,
      index: 2,
      at: '',
      state: [
        { typed: [], tries: 1, results: ['right', 'wrong'], revealed: true, hint: false },
        { typed: [], tries: 1, results: ['right', null], revealed: false, hint: false },
        { typed: [], tries: 0, results: [null], revealed: false, hint: false },
      ],
    };
    expect(resumeTally(r)).toEqual({ finished: 1, right: 2, parts: 3 });
  });
});

describe('carrying progress to another device', () => {
  const phone: Progress = {
    types: { 'num-lcm-problems': { right: 5, total: 6, last: '2026-12-10T09:00:00.000Z' }, 'geom-vectors': { right: 1, total: 4, last: '2026-12-01T09:00:00.000Z' } },
    sessions: [{ at: '2026-12-10T09:00:00.000Z', title: 'Set', tier: 'H', right: 6, total: 10 }],
    days: { '2026-12-10': 4, '2026-12-01': 2 },
    goal: 20,
  };

  it('packs into a link-safe code and back', () => {
    const code = packProgress(phone);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = unpackProgress(code)!;
    expect(back.types['num-lcm-problems']).toEqual({ right: 5, total: 6, last: '2026-12-10' });
    expect(back.days).toEqual(phone.days);
    expect(back.sessions).toEqual(phone.sessions);
    expect(back.goal).toBe(20);
  });

  it('ignores a damaged or made-up code', () => {
    expect(unpackProgress('not a code')).toBeNull();
    expect(unpackProgress(btoa('{"t":{"x":[9,2,"2026-01-01"]}}'))!.types).toEqual({});
  });

  it('keeps the more recent record of each question type, so carrying back and forth counts nothing twice', () => {
    const laptop: Progress = { types: { 'geom-vectors': { right: 3, total: 5, last: '2026-12-05T09:00:00.000Z' } }, sessions: [], days: { '2026-12-10': 1, '2026-12-05': 3 }, goal: 10 };
    const once = mergeProgress(laptop, unpackProgress(packProgress(phone))!);
    expect(once.types['geom-vectors'].total).toBe(5);
    expect(once.types['num-lcm-problems'].total).toBe(6);
    expect(once.days).toEqual({ '2026-12-10': 4, '2026-12-05': 3, '2026-12-01': 2 });
    const twice = mergeProgress(once, unpackProgress(packProgress(phone))!);
    expect(twice.types).toEqual(once.types);
    expect(twice.sessions.length).toBe(1);
  });
});
