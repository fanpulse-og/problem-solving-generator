import { describe, expect, it } from 'vitest';
import { challengeParam, challengeResult, completionCode, readChallenge, readCompletion, setPrint } from '../src/engine/share';

const set = setPrint(['num-lcm-problems.core.H.nc.abc123', 'geom-vectors.core.H.nc.def456']);

describe('homework completion codes', () => {
  const c = { name: 'Zara Khan', right: 7, total: 10, set, day: '2027-03-01' };

  it('read back exactly what was sealed', () => {
    const code = completionCode(c);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(readCompletion(code)).toEqual({ ...c, ok: true });
    expect(readCompletion(`  ${code}\n`)?.ok).toBe(true);
  });

  it('keep names with any letters', () => {
    expect(readCompletion(completionCode({ ...c, name: 'Zoë O’Brien-Łukasz' }))?.name).toBe('Zoë O’Brien-Łukasz');
  });

  it('flag a code whose score was changed', () => {
    const body = atob(completionCode(c).replace(/-/g, '+').replace(/_/g, '/'));
    const forged = btoa(body.replace('|7|10|', '|10|10|')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    expect(readCompletion(forged)).toMatchObject({ right: 10, ok: false });
  });

  it('tell different sets apart and ignore junk', () => {
    expect(setPrint(['a'])).not.toBe(setPrint(['b']));
    expect(readCompletion('hello')).toBeNull();
    expect(readCompletion('')).toBeNull();
  });
});

describe('challenges', () => {
  it('round-trip the score and time', () => {
    expect(readChallenge(challengeParam({ right: 7, total: 10, seconds: 251.6 }))).toEqual({ right: 7, total: 10, seconds: 252 });
    expect(readChallenge('11-10-5')).toBeNull();
    expect(readChallenge('x')).toBeNull();
  });

  it('more right wins, then faster', () => {
    expect(challengeResult({ right: 8, total: 10, seconds: 500 }, { right: 7, total: 10, seconds: 100 })).toBe('win');
    expect(challengeResult({ right: 7, total: 10, seconds: 200 }, { right: 7, total: 10, seconds: 100 })).toBe('lose');
    expect(challengeResult({ right: 7, total: 10, seconds: 100 }, { right: 7, total: 10, seconds: 100 })).toBe('draw');
  });
});
