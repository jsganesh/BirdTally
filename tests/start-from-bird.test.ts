// Birding mode offered after the first bird: it starts at that bird's time and place, and the bird joins the checklist.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../src/db';
import { addSighting, getSettings, startOuting, updateSighting } from '../src/store';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await getSettings();
});

describe('starting Birding mode from an earlier bird', () => {
  it('starts at the bird’s time and position, and the bird joins the new checklist', async () => {
    const s = await addSighting({ speciesCode: 'tui1' });
    expect(s.outingId).toBeNull();
    const position = { lat: -36.85, lng: 174.76, accuracyM: 10, at: s.observedAt };
    const o = await startOuting({ at: s.observedAt, position });
    await updateSighting(s.id, { outingId: o.id });
    expect(o.startedAt).toBe(s.observedAt);
    expect(o.startPosition).toEqual(position);
    expect((await getSettings()).activeOutingId).toBe(o.id);
    expect((await db.sightings.get(s.id))?.outingId).toBe(o.id);
  });
});
