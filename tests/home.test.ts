import { describe, expect, it } from 'vitest';
import { addCode, cleanRegionCode, localToday, suggestHomeRegion, tripStatus } from '../src/core/home';

describe('trip dates', () => {
  it('counts the day of the trip', () => {
    expect(tripStatus({ startDate: '2026-12-20', endDate: '2026-12-24' }, '2026-12-21')).toEqual({ over: false, day: 2, total: 5 });
  });
  it('is not over on the last day, and is over the day after', () => {
    expect(tripStatus({ startDate: '2026-12-20', endDate: '2026-12-24' }, '2026-12-24').over).toBe(false);
    expect(tripStatus({ startDate: '2026-12-20', endDate: '2026-12-24' }, '2026-12-25').over).toBe(true);
  });
  it('has no day number before the start, or without a start', () => {
    expect(tripStatus({ startDate: '2026-12-20' }, '2026-12-19').day).toBeUndefined();
    expect(tripStatus({}, '2026-12-19')).toEqual({ over: false, day: undefined, total: undefined });
  });
  it('never ends a trip with no end date', () => {
    expect(tripStatus({ startDate: '2026-01-01' }, '2030-01-01').over).toBe(false);
  });
  it('ignores dates that are not dates', () => {
    expect(tripStatus({ startDate: 'soon', endDate: '2026-13-45' }, '2026-12-20')).toEqual({ over: false, day: undefined, total: undefined });
  });
  it('writes the local day', () => {
    expect(localToday(new Date(2026, 11, 5))).toBe('2026-12-05');
  });
});

describe('region codes', () => {
  it('accepts countries and areas, upper-cased', () => {
    expect(cleanRegionCode(' nz-auk ')).toBe('NZ-AUK');
    expect(cleanRegionCode('NZ')).toBe('NZ');
  });
  it('rejects anything else', () => {
    expect(cleanRegionCode('new zealand')).toBeUndefined();
    expect(cleanRegionCode('')).toBeUndefined();
  });
  it('adds a code once', () => {
    expect(addCode(['NZ'], 'NZ-AUK')).toEqual(['NZ', 'NZ-AUK']);
    expect(addCode(['NZ'], 'NZ')).toEqual(['NZ']);
  });
});

describe('suggesting a home region', () => {
  const now = new Date('2026-12-20T00:00:00Z');
  const trip = (codes: string[], startDate: string) => ({ countryCodes: codes, startDate, createdAt: `${startDate}T00:00:00Z` });
  it('suggests a region with three trips in 90 days', () => {
    const trips = [trip(['NZ-WKO'], '2026-12-01'), trip(['NZ-WKO', 'NZ-AUK'], '2026-11-01'), trip(['NZ-WKO'], '2026-10-05')];
    expect(suggestHomeRegion(trips, [], undefined, now)).toBe('NZ-WKO');
  });
  it('needs three trips, all recent', () => {
    expect(suggestHomeRegion([trip(['NZ-WKO'], '2026-12-01'), trip(['NZ-WKO'], '2026-11-01')], [], undefined, now)).toBeUndefined();
    expect(suggestHomeRegion([trip(['NZ-WKO'], '2026-12-01'), trip(['NZ-WKO'], '2026-11-01'), trip(['NZ-WKO'], '2026-06-01')], [], undefined, now)).toBeUndefined();
  });
  it('skips regions that are already home, and deleted trips', () => {
    const trips = [trip(['NZ-WKO'], '2026-12-01'), trip(['NZ-WKO'], '2026-11-01'), trip(['NZ-WKO'], '2026-10-05')];
    expect(suggestHomeRegion(trips, ['NZ-WKO'], undefined, now)).toBeUndefined();
    expect(suggestHomeRegion(trips.map((t, i) => ({ ...t, deleted: i === 0 })), [], undefined, now)).toBeUndefined();
  });
  it('stays quiet for 180 days after Not now', () => {
    const trips = [trip(['NZ-WKO'], '2026-12-01'), trip(['NZ-WKO'], '2026-11-01'), trip(['NZ-WKO'], '2026-10-05')];
    expect(suggestHomeRegion(trips, [], '2026-09-01T00:00:00Z', now)).toBeUndefined();
    expect(suggestHomeRegion(trips, [], '2026-03-01T00:00:00Z', now)).toBe('NZ-WKO');
  });
});
