import { describe, expect, it } from 'vitest';
import { LARGE_TEXT_SCALE, scaleFromBodyPx } from '../src/ui/textScale';

describe('text size follows the iPhone setting', () => {
  it('is 1 at the iOS default body size of 17px', () => {
    expect(scaleFromBodyPx(17)).toBe(1);
  });
  it('grows with Larger Text up to the largest accessibility size', () => {
    expect(scaleFromBodyPx(23)).toBe(1.35); // largest standard size
    expect(scaleFromBodyPx(40)).toBe(2.35); // accessibility 3
    expect(scaleFromBodyPx(53)).toBe(3.12); // accessibility 5
    expect(scaleFromBodyPx(40)).toBeGreaterThanOrEqual(LARGE_TEXT_SCALE);
    expect(scaleFromBodyPx(23)).toBeLessThan(LARGE_TEXT_SCALE);
  });
  it('stays within what iOS can report, and falls back to 1 on a bad reading', () => {
    expect(scaleFromBodyPx(80)).toBe(3.12);
    expect(scaleFromBodyPx(10)).toBe(0.82);
    expect(scaleFromBodyPx(NaN)).toBe(1);
    expect(scaleFromBodyPx(0)).toBe(1);
  });
});
