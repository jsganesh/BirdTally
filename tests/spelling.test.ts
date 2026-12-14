import { describe, expect, it } from 'vitest';
import { spell, spellingOf } from '../src/core/spelling';

describe('spelling', () => {
  it('leaves US text alone and converts the listed words for UK', () => {
    expect(spell('Kilometers', 'us')).toBe('Kilometers');
    expect(spell('Kilometers', 'uk')).toBe('Kilometres');
    expect(spell('MIT license', 'uk')).toBe('MIT licence');
    expect(spell('Breeding behavior or nest', 'uk')).toBe('Breeding behaviour or nest');
  });
  it('uses the saved choice, else the device region', () => {
    expect(spellingOf('us', 'en-NZ')).toBe('us');
    expect(spellingOf(undefined, 'en-NZ')).toBe('uk');
    expect(spellingOf(undefined, 'en-US')).toBe('us');
    expect(spellingOf(undefined, undefined)).toBe('us');
  });
});
