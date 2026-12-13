import { describe, expect, it } from 'vitest';
import { SUPPORT_LINES, SUPPORT_URL, supportLink } from '../src/core/support';

describe('support screen', () => {
  it('only opens plain https links', () => {
    expect(supportLink('https://example.org/give')).toBe('https://example.org/give');
    expect(supportLink('http://example.org')).toBeNull();
    expect(supportLink('javascript:alert(1)')).toBeNull();
    expect(supportLink('not a url')).toBeNull();
    expect(supportLink(null)).toBeNull();
  });
  it('shipped link is null or https', () => {
    expect(SUPPORT_URL === null || supportLink() !== null).toBe(true);
  });
  it('wording names no organisation and says the app takes no money', () => {
    const text = SUPPORT_LINES.join(' ');
    expect(text).not.toMatch(/birdlife|cornell|ebird/i);
    expect(text).toMatch(/never takes payments/);
  });
});
