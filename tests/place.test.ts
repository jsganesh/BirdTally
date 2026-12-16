// A typed place ("Kumarakom, lake trail") on every entry, because GPS numbers mean nothing to a person and the app
// cannot look names up offline.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { stripSighting } from '../src/core/clearing';
import { proposeOutings } from '../src/core/outings';
import { isNewPlace, stillThere } from '../src/core/place';
import type { Sighting } from '../src/core/types';
import { validateFile } from '../src/core/validate';
import { db } from '../src/db';
import { addSighting, confirmPlace, confirmProposal, getSettings, setPlace, startOuting, updateOuting } from '../src/store';

const settle = () => new Promise((r) => setTimeout(r, 20));
const AT = '2026-11-30T01:00:00.000Z';
const fix = (lat: number, lng: number) => ({ lat, lng, accuracyM: 5, at: AT });
/** The phone answers every GPS request with this fix. */
const located = (lat: number, lng: number) =>
  vi.stubGlobal('navigator', { geolocation: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: lat, longitude: lng, accuracy: 5 }, timestamp: Date.parse(AT) } as GeolocationPosition) } });

beforeEach(async () => {
  vi.unstubAllGlobals();
  await Promise.all(db.tables.map((t) => t.clear()));
  await getSettings();
});

describe('current place', () => {
  it('is copied onto each new entry until changed or cleared', async () => {
    await setPlace('  Lake trail ');
    const a = await addSighting({ speciesCode: 'eurgol' });
    await setPlace('Marsh');
    const b = await addSighting({ speciesCode: 'eurgol' });
    await setPlace('');
    const c = await addSighting({ speciesCode: 'eurgol' });
    expect([a.place, b.place, c.place]).toEqual(['Lake trail', 'Marsh', undefined]);
    expect((await db.sightings.get(a.id))!.place).toBe('Lake trail');
  });

  it('takes its position from the first located entry, and Yes moves it', async () => {
    located(9.6, 76.4);
    await setPlace('Lake trail');
    await addSighting({ speciesCode: 'eurgol' });
    await settle();
    expect((await getSettings()).place).toEqual({ name: 'Lake trail', position: fix(9.6, 76.4) });
    await confirmPlace(fix(9.7, 76.4));
    expect((await getSettings()).place?.position).toEqual(fix(9.7, 76.4));
  });

  it('names an unnamed checklist, and leaves a named one alone', async () => {
    const o = await startOuting();
    await setPlace('Lake trail');
    await addSighting({ speciesCode: 'eurgol' });
    expect((await db.outings.get(o.id))!.locationName).toBe('Lake trail');
    await updateOuting(o.id, { locationName: 'Kumarakom' });
    await setPlace('Marsh');
    await addSighting({ speciesCode: 'eurgol' });
    expect((await db.outings.get(o.id))!.locationName).toBe('Kumarakom');
  });

  it('names a confirmed suggestion after its first entry', async () => {
    await setPlace('Lake trail');
    await addSighting({ speciesCode: 'eurgol' });
    await settle();
    const live = (await db.sightings.toArray()).filter((s) => !s.deleted);
    const o = await confirmProposal(proposeOutings(live)[0]);
    expect(o.locationName).toBe('Lake trail');
  });

  it('is dropped when a deleted entry is cleared', () => {
    expect(stripSighting({ place: 'Lake', deleted: true } as Sighting).place).toBeUndefined();
  });
});

describe('stillThere', () => {
  const place = { name: 'Lake', position: fix(9.6, 76.4) };
  const entry = (lat: number, name = 'Lake') => ({ place: name, position: fix(lat, 76.4) }) as Sighting;

  it('says nothing within 2 km, without positions, or after the place changed', () => {
    expect(stillThere(place, entry(9.61))).toBeUndefined();
    expect(stillThere({ name: 'Lake' }, entry(9.7))).toBeUndefined();
    expect(stillThere(place, { place: 'Lake' } as Sighting)).toBeUndefined();
    expect(stillThere(place, entry(9.7, 'Marsh'))).toBeUndefined();
  });

  it('gives the distance, to 0.1 km, beyond 2 km', () => {
    expect(stillThere(place, entry(9.63))).toEqual({ km: 3.3 });
  });
});

describe('import', () => {
  const file = (place: unknown) => ({ format: 'birdtally', formatVersion: 2, kind: 'backup', exportedAt: '2026-11-30T01:00:00.000Z', deviceId: 'd', deviceName: 'x', trips: [], outings: [], sightings: [{ id: 's', createdAt: '2026-11-30T01:00:00.000Z', updatedAt: '2026-11-30T01:00:00.000Z', deviceId: 'd', observedAt: '2026-11-30T01:00:00.000Z', tz: 'UTC', utcOffsetMin: 0, positionStatus: 'ok', countMode: 'present', detection: 'seen', mediaIds: [], idHistory: [], place }], media: [], exports: [], conflicts: [] });

  it('accepts a place and refuses a wrong one', () => {
    expect(() => validateFile(file('Lake'))).not.toThrow();
    expect(() => validateFile(file(5))).toThrow(/place/);
    expect(() => validateFile(file('x'.repeat(255)))).toThrow(/place/);
  });
});

describe('a place that opens the Trip page', () => {
  it('is new when no trip is active and nothing has used the name', () => {
    expect(isNewPlace('Milford Sound', undefined, ['Fiordland'], ['Kumarakom'])).toBe(true);
  });
  it('is not new when a trip is active', () => {
    expect(isNewPlace('Milford Sound', 'trip1', [], [])).toBe(false);
  });
  it('is not new when a trip or an earlier entry already uses the name, ignoring case', () => {
    expect(isNewPlace('fiordland', undefined, ['Fiordland'], [])).toBe(false);
    expect(isNewPlace(' Kumarakom ', undefined, [], ['kumarakom'])).toBe(false);
  });
  it('is not new when cleared', () => {
    expect(isNewPlace('  ', undefined, [], [])).toBe(false);
  });
});
