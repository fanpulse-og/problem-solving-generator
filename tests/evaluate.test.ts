import { describe, expect, it } from 'vitest';
import { evaluate, sameExpression } from '../src/engine/evaluate';

describe('expression evaluator (used by independent checks)', () => {
  it('reads numbers, powers, fractions and roots', () => {
    expect(evaluate('2^{5}')).toBe(32);
    expect(evaluate('-\\frac{1}{4}')).toBe(-0.25);
    expect(evaluate('3 + 4 \\times 5')).toBe(23);
    expect(evaluate('20 - 12 \\div 4 + 1')).toBe(18);
    expect(evaluate('(-3)^2')).toBe(9);
    expect(evaluate('-3^2')).toBe(-9);
    expect(evaluate('\\sqrt{49} + 2')).toBe(9);
    expect(evaluate('5^{-2}')).toBeCloseTo(0.04);
  });
  it('reads algebra with implicit multiplication', () => {
    expect(evaluate('6x^2 - 12xy + 15', { x: 2, y: 1 })).toBe(15);
    expect(evaluate('(x - 2)(x + 5)', { x: 3 })).toBe(8);
    expect(evaluate('2(x + 1)^2', { x: 1 })).toBe(8);
    expect(evaluate('\\frac{y - 3}{2}', { y: 7 })).toBe(2);
  });
  it('compares expressions', () => {
    expect(sameExpression('3(x + 4)', '3x + 12')).toBe(true);
    expect(sameExpression('(x + 3)(x - 4)', 'x^2 - x - 12')).toBe(true);
    expect(sameExpression('(x + 3)(x - 4)', 'x^2 + x - 12')).toBe(false);
    expect(sameExpression('4x(2x + 3y)', '8x^2 + 12xy')).toBe(true);
  });
  it('rejects what it cannot read', () => {
    expect(() => evaluate('3z', { x: 1 })).toThrow();
    expect(() => evaluate('3 +')).toThrow();
  });
});
