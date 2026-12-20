import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { addHomeRegion, createTrip, dismissHomeSuggestion, endTrip, getSettings, setHome, settleTripDates, updateSettings, updateTrip } from '../src/store';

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
    const t = await createTrip('Fiordland', ['NZ-STL', 'NZ-OTA'], { startDate: '2026-12-20', endDate: '2026-12-24' }, '2026-12-20');
    expect(t.startDate).toBe('2026-12-20');
    expect((await getSettings()).activeTripId).toBe(t.id);
  });
  it('ends by itself the day after its last day', async () => {
    const t = await createTrip('Fiordland', ['NZ-STL'], { startDate: '2026-12-20', endDate: '2026-12-24' }, '2026-12-20');
    await settleTripDates('2026-12-24');
    expect((await getSettings()).activeTripId).toBe(t.id);
    await settleTripDates('2026-12-25');
    expect((await getSettings()).activeTripId).toBeUndefined();
    expect(await db.trips.get(t.id)).toBeTruthy(); // the trip itself stays
  });
  it('a trip with no end date keeps going until ended', async () => {
    const t = await createTrip('Open', ['NZ']);
    await settleTripDates('2030-01-01');
    expect((await getSettings()).activeTripId).toBe(t.id);
    await endTrip();
    expect((await getSettings()).activeTripId).toBeUndefined();
  });
  it('a trip picked again after it ended stays active', async () => {
    const t = await createTrip('Fiordland', ['NZ-STL'], { startDate: '2026-12-01', endDate: '2026-12-05' }, '2026-12-01');
    await settleTripDates('2026-12-20');
    expect((await getSettings()).activeTripId).toBeUndefined();
    await updateSettings({ activeTripId: t.id }); // Go back to an earlier trip, to add late entries
    await settleTripDates('2026-12-21');
    await settleTripDates('2026-12-22');
    expect((await getSettings()).activeTripId).toBe(t.id);
  });
  it('a trip that starts later waits, then starts on its first day', async () => {
    const t = await createTrip('Borneo', ['MY-12'], { startDate: '2027-01-10', endDate: '2027-01-20' }, '2026-12-20');
    expect((await getSettings()).activeTripId).toBeUndefined();
    await settleTripDates('2027-01-09');
    expect((await getSettings()).activeTripId).toBeUndefined();
    await settleTripDates('2027-01-10');
    expect((await getSettings()).activeTripId).toBe(t.id);
    await endTrip(); // ended by hand: the dates do not start it again
    await settleTripDates('2027-01-11');
    expect((await getSettings()).activeTripId).toBeUndefined();
  });
  it('a planned trip does not replace an active one', async () => {
    const now = await createTrip('Now', ['NZ'], {}, '2026-12-20');
    await createTrip('Later', ['AU'], { startDate: '2027-01-10' }, '2026-12-20');
    await settleTripDates('2027-01-10');
    expect((await getSettings()).activeTripId).toBe(now.id);
  });
  it('edits a trip and keeps its history', async () => {
    const t = await createTrip('Fiordland', ['NZ-STL'], { startDate: '2026-12-20', endDate: '2026-12-21' }, '2026-12-20');
    await updateTrip(t.id, { name: 'Fiordland and Otago', countryCodes: ['NZ-STL', 'NZ-OTA'], startDate: '2026-12-20', endDate: '2026-12-28' }, '2026-12-20');
    const saved = await db.trips.get(t.id);
    expect(saved).toMatchObject({ name: 'Fiordland and Otago', countryCodes: ['NZ-STL', 'NZ-OTA'], endDate: '2026-12-28' });
    expect(saved!.history).toContain(t.updatedAt);
    await settleTripDates('2026-12-25'); // the old end date has passed, the new one has not
    expect((await getSettings()).activeTripId).toBe(t.id);
  });
  it('moving the active trip later makes it wait', async () => {
    const t = await createTrip('Borneo', ['MY-12'], {}, '2026-12-20');
    await updateTrip(t.id, { name: 'Borneo', countryCodes: ['MY-12'], startDate: '2027-01-10' }, '2026-12-20');
    expect((await getSettings()).activeTripId).toBeUndefined();
    await settleTripDates('2027-01-10');
    expect((await getSettings()).activeTripId).toBe(t.id);
  });
});
