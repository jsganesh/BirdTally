import { describe, expect, it } from 'vitest';
import { SUPPORT_URL, supportLink } from '../src/core/support';
import { en } from '../src/i18n/en';

describe('support screen', () => {
  it('only opens plain https links', () => {
    expect(supportLink('https://example.org/give')).toBe('https://example.org/give');
    expect(supportLink('http://example.org')).toBeNull();
    expect(supportLink('javascript:alert(1)')).toBeNull();
    expect(supportLink('not a url')).toBeNull();
    expect(supportLink(null)).toBeNull();
  });
  it('the shipped link is a valid https address', () => {
    expect(supportLink()).toBe(SUPPORT_URL);
  });
  it('wording says no affiliation and no payments, and names no other organisation', () => {
    const text = Object.entries(en).filter(([k]) => k.startsWith('support.')).map(([, v]) => String(v)).join(' ');
    expect(text).toMatch(/not affiliated with or endorsed by/);
    expect(text).toMatch(/takes no payments/);
    expect(text).not.toMatch(/birdlife|cornell|ebird/i);
  });
});
