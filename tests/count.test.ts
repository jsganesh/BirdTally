// A flock is one entry with a count, set from the Saved bar: − / + / +10 or a typed number.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { buildLines } from '../src/core/checklist';
import { steppedCount, typedCount } from '../src/core/count';
import type { Taxon } from '../src/core/types';
import { db } from '../src/db';
import { addSighting, getSettings, startOuting, stepCount } from '../src/store';

const settle = () => new Promise((r) => setTimeout(r, 20));
const taxa = new Map<string, Taxon>([['mallar3', { code: 'mallar3', sci: 'Anas platyrhynchos', en: 'Mallard', category: 'species', order: 1, codes: [], names: {} }]]);

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await getSettings();
});

describe('quick count rules', () => {
  it('turns Present (X) into an exact count on the first +', () => {
    expect(steppedCount({ countMode: 'present' }, 1)).toEqual({ countMode: 'exact', count: 2 });
    expect(steppedCount({ countMode: 'present' }, 10)).toEqual({ countMode: 'exact', count: 11 });
    expect(steppedCount({ countMode: 'present' }, -1)).toEqual({ countMode: 'present' });
  });

  it('never goes below one and keeps About as About', () => {
    expect(steppedCount({ countMode: 'exact', count: 1 }, -1)).toEqual({ countMode: 'exact', count: 1 });
    expect(steppedCount({ countMode: 'estimate', count: 20 }, 10)).toEqual({ countMode: 'estimate', count: 30 });
  });

  it('takes a typed whole number and ignores anything else', () => {
    expect(typedCount({ countMode: 'present' }, ' 25 ')).toEqual({ countMode: 'exact', count: 25 });
    expect(typedCount({ countMode: 'estimate', count: 3 }, '40')).toEqual({ countMode: 'estimate', count: 40 });
    for (const bad of ['', '0', '-3', '2.5', 'abc']) expect(typedCount({ countMode: 'present' }, bad)).toEqual({ countMode: 'present' });
  });
});

describe('counting a flock from the Saved bar', () => {
  it('keeps every fast tap and reaches the checklist as one line', async () => {
    const o = await startOuting();
    const s = await addSighting({ speciesCode: 'mallar3' });
    await settle();
    await Promise.all([stepCount(s.id, 10), stepCount(s.id, 10), stepCount(s.id, 1), stepCount(s.id, 1), stepCount(s.id, 1), stepCount(s.id, 1)]);
    const cur = (await db.sightings.get(s.id))!;
    expect(cur).toMatchObject({ countMode: 'exact', count: 25 });
    expect(cur.history?.length ?? 0).toBeGreaterThan(0);
    const lines = buildLines((await db.outings.get(o.id))!, [cur], taxa);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ count: 25, countBasis: 'single entry' });
  });

  it('sets a typed count and leaves a deleted entry alone', async () => {
    const s = await addSighting({ speciesCode: 'mallar3' });
    await stepCount(s.id, '120');
    expect(await db.sightings.get(s.id)).toMatchObject({ countMode: 'exact', count: 120 });
    await db.sightings.update(s.id, { deleted: true });
    await stepCount(s.id, 1);
    expect((await db.sightings.get(s.id))!.count).toBe(120);
  });
});
