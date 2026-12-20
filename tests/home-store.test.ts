import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { addHomeRegion, createTrip, dismissHomeSuggestion, endExpiredTrip, endTrip, getSettings, setHome } from '../src/store';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('home regions', () => {
  it('saves home and finishes the welcome screens', async () => {
    await setHome(['NZ-AUK', 'NZ-WKO']);
    const st = await getSettings();
    expect(st.home).toEqual({ regions: ['NZ-AUK', 'NZ-WKO'] });
    expect(st.welcomeDone).toBe(true);
  });
  it('adds a region once', async () => {
    await setHome(['NZ-AUK']);
    await addHomeRegion('NZ-WKO');
    await addHomeRegion('NZ-WKO');
    expect((await getSettings()).home?.regions).toEqual(['NZ-AUK', 'NZ-WKO']);
  });
  it('remembers Not now', async () => {
    await dismissHomeSuggestion();
    expect((await getSettings()).homeSuggestDismissedAt).toBeTruthy();
  });
});

describe('trips with dates', () => {
  it('stores dates and makes the trip active', async () => {
    const t = await createTrip('Fiordland', ['NZ-STL', 'NZ-OTA'], { startDate: '2026-12-20', endDate: '2026-12-24' });
    expect(t.startDate).toBe('2026-12-20');
    expect((await getSettings()).activeTripId).toBe(t.id);
  });
  it('ends by itself the day after its last day', async () => {
    const t = await createTrip('Fiordland', ['NZ-STL'], { startDate: '2026-12-20', endDate: '2026-12-24' });
    await endExpiredTrip('2026-12-24');
    expect((await getSettings()).activeTripId).toBe(t.id);
    await endExpiredTrip('2026-12-25');
    expect((await getSettings()).activeTripId).toBeUndefined();
    expect(await db.trips.get(t.id)).toBeTruthy(); // the trip itself stays
  });
  it('a trip with no end date keeps going until ended', async () => {
    const t = await createTrip('Open', ['NZ']);
    await endExpiredTrip('2030-01-01');
    expect((await getSettings()).activeTripId).toBe(t.id);
    await endTrip();
    expect((await getSettings()).activeTripId).toBeUndefined();
  });
});
