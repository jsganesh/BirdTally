// A typed count on the checklist replaces "X" or the largest of several entries, and it is kept.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildLines } from '../src/core/checklist';
import { db } from '../src/db';
import { addSighting, getSettings, startOuting, updateOuting } from '../src/store';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await getSettings();
});

describe('count override on a checklist line', () => {
  it('turns X into a number and keeps it', async () => {
    const o = await startOuting();
    await addSighting({ speciesCode: 'tui1' });
    await addSighting({ speciesCode: 'tui1' });
    const read = async () => buildLines((await db.outings.get(o.id))!, await db.sightings.toArray(), new Map())[0];
    expect((await read()).count).toBe('X');
    await updateOuting(o.id, { countOverrides: { tui1: 5 } }, true);
    const line = await read();
    expect(line.count).toBe(5);
    expect(line.countBasis).toBe('your override');
  });
});
