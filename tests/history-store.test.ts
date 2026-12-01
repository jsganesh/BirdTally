// Importing eBird history replaces the old one all at once, and entries get ★ lifer by themselves once a history exists.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { MAX_HISTORY_BYTES } from '../src/core/history';
import type { Taxon } from '../src/core/types';
import { db } from '../src/db';
import { addSighting, getSettings, importHistory, removeHistory, toggleTag, updateSighting } from '../src/store';

const taxon = (code: string, en: string, sci: string, category = 'species', reportAs?: string): Taxon => ({ code, en, sci, category, order: 1, codes: [], reportAs, names: {} });
const taxa = [
  taxon('houspa', 'House Sparrow', 'Passer domesticus'),
  taxon('houspa1', 'House Sparrow (Indian)', 'Passer domesticus indicus', 'issf', 'houspa'),
  taxon('eurgol', 'European Goldfinch', 'Carduelis carduelis'),
  taxon('commyn', 'Common Myna', 'Acridotheres tristis'),
  taxon('y00001', 'Goldfinch sp.', 'Carduelis sp.', 'spuh')
];
const HEAD = 'Submission ID,Common Name,Scientific Name,Location,Date';
const csv = (...rows: string[]) => new File([[HEAD, ...rows].join('\n')], 'MyEBirdData.csv');
const ONE = csv('S1,House Sparrow,Passer domesticus,Park,2025-01-02', 'S2,Lost Bird,Nowhere nowhere,Park,2025-01-03');
const tagsOf = async (id: string) => (await db.sightings.get(id))!.tags;

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await getSettings();
  await db.taxonomy.put({ key: 'current', version: 1, locales: ['en'], downloadedAt: '2026-11-26', count: taxa.length, taxa });
});

describe('importHistory', () => {
  it('stores rows and a status line, and a second import replaces the first', async () => {
    expect(await importHistory(ONE)).toEqual({ ok: true });
    expect(await db.history.count()).toBe(1);
    expect((await getSettings()).history).toMatchObject({ observations: 2, species: 1, unmatched: ['Lost Bird'] });

    await importHistory(csv('S3,Mallard,Passer domesticus,Pond,2025-02-02', 'S4,Common Myna,Acridotheres tristis,Pond,2025-02-03'));
    expect((await db.history.toArray()).map((r) => r.submissionId)).toEqual(['S3', 'S4']);
  });

  it('keeps the old history when the new file is refused', async () => {
    await importHistory(ONE);
    const bad = await importHistory(csv('S5,House Sparrow,Passer domesticus,Park,9/13/2026'));
    expect(bad).toMatchObject({ error: expect.stringContaining('dates were changed') });
    expect((await db.history.toArray()).map((r) => r.submissionId)).toEqual(['S1']);
    expect((await getSettings()).history?.observations).toBe(2);
  });

  it('refuses an over-size file before reading it, and a file when no species list is downloaded', async () => {
    const big = Object.defineProperty(new File([''], 'x.csv'), 'size', { value: MAX_HISTORY_BYTES + 1 });
    expect(await importHistory(big)).toMatchObject({ error: expect.stringContaining('100 MB') });
    await db.taxonomy.clear();
    expect(await importHistory(ONE)).toMatchObject({ error: expect.stringContaining('species list') });
  });

  it('removes the history', async () => {
    await importHistory(ONE);
    await removeHistory();
    expect(await db.history.count()).toBe(0);
    expect((await getSettings()).history).toBeUndefined();
  });
});

describe('automatic lifer tag', () => {
  it('marks a new species once, not a second entry, and not the species or a subspecies already in the history', async () => {
    await importHistory(ONE);
    const first = await addSighting({ speciesCode: 'eurgol' });
    const second = await addSighting({ speciesCode: 'eurgol' });
    expect(await tagsOf(first.id)).toEqual(['lifer']);
    expect(await tagsOf(second.id)).toBeUndefined();
    expect(await tagsOf((await addSighting({ speciesCode: 'houspa' })).id)).toBeUndefined();
    expect(await tagsOf((await addSighting({ speciesCode: 'houspa1' })).id)).toBeUndefined();
    expect(await tagsOf((await addSighting({ speciesCode: 'y00001' })).id)).toBeUndefined();
  });

  it('adds nothing without a history', async () => {
    expect(await tagsOf((await addSighting({ speciesCode: 'eurgol' })).id)).toBeUndefined();
  });

  it('marks an entry identified later, and does not bring the mark back after it is untapped', async () => {
    await importHistory(ONE);
    const s = await addSighting({});
    await updateSighting(s.id, { speciesCode: 'commyn' });
    expect(await tagsOf(s.id)).toEqual(['lifer']);
    await toggleTag(s.id, 'lifer');
    await updateSighting(s.id, { note: 'on the wire' });
    expect(await tagsOf(s.id)).toEqual([]);
  });

  it('moves the mark off an entry whose species changes to one already known', async () => {
    await importHistory(ONE);
    const s = await addSighting({ speciesCode: 'commyn' });
    await updateSighting(s.id, { speciesCode: 'houspa' });
    expect(await tagsOf(s.id)).toEqual([]);
  });
});
