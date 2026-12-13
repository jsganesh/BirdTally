// The iOS app's automatic copy, through the real storage layer (fake-indexeddb) and a file system kept in memory.
import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newMeta } from '../src/core/records';
import type { Sighting } from '../src/core/types';
import { db } from '../src/db';
import { getSettings, updateSettings } from '../src/store';
import { checkAtLaunch, COPY_FOLDER, CopyKeeper, findCopy, writeCopy, type CopyFiles } from '../src/store/autoCopy';

const LATEST = `${COPY_FOLDER}/birdtally-auto-latest.json`;
const PREVIOUS = `${COPY_FOLDER}/birdtally-auto-previous.json`;
const SAVING = `${COPY_FOLDER}/birdtally-auto-saving.json`;

function memoryFiles() {
  const m = new Map<string, string>();
  const files: CopyFiles = {
    read: async (p) => m.get(p),
    write: async (p, t) => void m.set(p, t),
    rename: async (from, to) => {
      const t = m.get(from);
      if (t === undefined) throw new Error(`no file ${from}`);
      if (m.has(to)) throw new Error(`${to} exists`); // iOS will not rename onto an existing file
      m.delete(from);
      m.set(to, t);
    },
    remove: async (p) => {
      if (!m.delete(p)) throw new Error(`no file ${p}`);
    }
  };
  return { m, files };
}

function sighting(id: string): Sighting {
  return {
    ...newMeta('phoneA', '2026-12-01T18:10:00.000Z'),
    id,
    outingId: null,
    observedAt: '2026-12-01T18:10:00.000Z',
    tz: 'Pacific/Auckland',
    utcOffsetMin: 780,
    positionStatus: 'ok',
    speciesCode: 'tui1',
    countMode: 'present',
    detection: 'seen',
    mediaIds: [],
    idHistory: []
  };
}

const clearAll = () => Promise.all(db.tables.map((t) => t.clear()));

beforeEach(async () => {
  await clearAll();
  await getSettings();
});

describe('writing the copy', () => {
  it('keeps the latest and the one before, and never leaves the folder without a complete copy', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.put(sighting('s1'));
    await writeCopy(files);
    expect([...m.keys()]).toEqual([LATEST]);
    await db.sightings.put(sighting('s2'));
    await writeCopy(files);
    expect([...m.keys()].sort()).toEqual([LATEST, PREVIOUS].sort());
    expect((await findCopy(files))?.entries).toBe(2);
    expect(JSON.parse(m.get(PREVIOUS)!).sightings).toHaveLength(1);
  });

  it('leaves out the eBird history and the API key, like any backup', async () => {
    const { m, files } = memoryFiles();
    await updateSettings({ ebirdApiKey: 'secretkey123' });
    await db.history.add({ code: 'tui1', date: '2026-01-01' } as never);
    await db.sightings.put(sighting('s1'));
    await writeCopy(files);
    expect(m.get(LATEST)).not.toContain('secretkey123');
    expect(JSON.parse(m.get(LATEST)!).history).toBeUndefined();
  });
});

describe('finding the copy', () => {
  it('skips a half-written file and uses the complete one', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.put(sighting('s1'));
    await writeCopy(files);
    m.set(SAVING, m.get(LATEST)!.slice(0, 50));
    expect((await findCopy(files))?.path).toBe(LATEST);
  });

  it('uses a complete new copy when the app stopped before renaming it', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.put(sighting('s1'));
    await writeCopy(files);
    await db.sightings.put(sighting('s2'));
    await writeCopy(files);
    // Stopped between "latest → previous" and "saving → latest".
    m.set(SAVING, m.get(LATEST)!);
    m.delete(LATEST);
    const found = await findCopy(files);
    expect(found?.path).toBe(SAVING);
    expect(found?.entries).toBe(2);
  });

  it('finds nothing in an empty or damaged folder', async () => {
    const { m, files } = memoryFiles();
    expect(await findCopy(files)).toBeUndefined();
    m.set(LATEST, '{"format":"birdtally"}');
    expect(await findCopy(files)).toBeUndefined();
  });
});

describe('at launch', () => {
  it('offers the copy back when the notebook is empty, and writes nothing', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.put(sighting('s1'));
    await writeCopy(files);
    const before = new Map(m);
    await clearAll(); // iOS cleared the web view's storage
    const r = await checkAtLaunch(files);
    expect(r.offer?.entries).toBe(1);
    expect(m).toEqual(before);
  });

  it('makes the first copy of a notebook that has none', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.put(sighting('s1'));
    expect((await checkAtLaunch(files)).wrote).toBeDefined();
    expect(m.has(LATEST)).toBe(true);
  });

  it('does nothing for a new, empty notebook', async () => {
    const { m, files } = memoryFiles();
    expect(await checkAtLaunch(files)).toEqual({});
    expect(m.size).toBe(0);
  });
});

describe('CopyKeeper', () => {
  it('does not overwrite the copy while the offer is open, then restores it', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.bulkPut([sighting('s1'), sighting('s2')]);
    await writeCopy(files);
    const saved = m.get(LATEST);
    await clearAll();

    const keeper = new CopyKeeper(files);
    await keeper.start();
    expect(keeper.status.offer?.entries).toBe(2);
    await db.sightings.put(sighting('new')); // the user starts logging before answering
    keeper.changed();
    await keeper.flush();
    expect(m.get(LATEST)).toBe(saved);

    await keeper.resolveOffer('restore');
    expect(keeper.status.offer).toBeUndefined();
    expect((await db.sightings.toArray()).map((s) => s.id).sort()).toEqual(['new', 's1', 's2']);
    expect((await findCopy(files))?.entries).toBe(3);
  });

  it('keeps the old copy under another name when the user starts empty', async () => {
    const { m, files } = memoryFiles();
    await db.sightings.put(sighting('s1'));
    await writeCopy(files);
    const saved = m.get(LATEST);
    await clearAll();

    const keeper = new CopyKeeper(files);
    await keeper.start();
    const to = await keeper.resolveOffer('set-aside');
    expect(m.get(to as string)).toBe(saved);
    expect(await db.sightings.count()).toBe(0);
  });

  it('writes once the changes go quiet, not on every change', async () => {
    const { m, files } = memoryFiles();
    const keeper = new CopyKeeper(files, 150);
    await keeper.start();
    const writes = vi.spyOn(files, 'write');
    for (const id of ['s1', 's2', 's3']) {
      await db.sightings.put(sighting(id));
      keeper.changed();
      await new Promise((r) => setTimeout(r, 30));
    }
    expect(m.has(LATEST)).toBe(false);
    await vi.waitFor(() => expect(m.has(LATEST)).toBe(true));
    expect(writes).toHaveBeenCalledTimes(1);
    expect((await findCopy(files))?.entries).toBe(3);
  });

  it('notices changes to the notebook by itself', async () => {
    const { m, files } = memoryFiles();
    const keeper = new CopyKeeper(files, 50);
    await keeper.start();
    await db.sightings.put(sighting('s1'));
    await vi.waitFor(() => expect(m.has(LATEST)).toBe(true));
  });

  it('reports a failed write and tries again on the next change', async () => {
    const { files } = memoryFiles();
    const keeper = new CopyKeeper({ ...files, write: async () => Promise.reject(new Error('disk full')) });
    await keeper.start();
    await db.sightings.put(sighting('s1'));
    keeper.changed();
    await keeper.flush();
    expect(keeper.status.error).toBe('disk full');
  });
});
