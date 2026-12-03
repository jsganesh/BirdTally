import { clearable, stripSighting } from '../core/clearing';
import { steppedCount, typedCount } from '../core/count';
import { currentOffsetMin, currentZone } from '../core/geotime';
import { newMeta, touch } from '../core/records';
import { toggled, type Tag } from '../core/tags';
import type { CountMode, Detection, GeoPoint, ID, MediaMeta, Outing, Sighting } from '../core/types';
import { db } from '../db';
import { withLifer } from './history';
import { bumpOutingTx, editOutingTx } from './outings';
import { getPosition, getSettings } from './settings';


// ---------- sightings ----------

export interface NewSighting {
  speciesCode?: string;
  countMode?: CountMode;
  count?: number;
  detection?: Detection;
  note?: string;
  unusualHere?: boolean;
}

/** Save immediately (no waiting for GPS); the position is filled in when it arrives. */
export async function addSighting(input: NewSighting): Promise<Sighting> {
  const st = await getSettings();
  const now = new Date();
  const iso = now.toISOString();
  const s: Sighting = {
    ...newMeta(st.deviceId, iso),
    tripId: st.activeTripId,
    outingId: st.activeOutingId ?? null,
    observedAt: iso,
    tz: currentZone(),
    utcOffsetMin: currentOffsetMin(now),
    positionStatus: 'pending',
    speciesCode: input.speciesCode,
    countMode: input.countMode ?? 'present',
    count: input.count,
    detection: input.detection ?? 'seen',
    note: input.note,
    unusualHere: input.unusualHere,
    place: st.place?.name,
    mediaIds: [],
    idHistory: input.speciesCode ? [{ at: iso, speciesCode: input.speciesCode, source: 'me' }] : []
  };
  await db.transaction('rw', db.sightings, db.settings, db.outings, db.history, db.taxonomy, async () => {
    if (s.speciesCode) s.tags = await withLifer(s.tags, s.speciesCode, s.id);
    await db.sightings.put(s);
    await db.settings.where('key').equals('main').modify((row) => void (row.entriesSinceBackup = (row.entriesSinceBackup ?? 0) + 1));
    if (s.outingId) await editOutingTx(s.outingId, await nameFromPlace(s), st.deviceId);
  });
  void getPosition().then(({ pos, status }) =>
    db.transaction('rw', db.sightings, db.settings, async () => {
      const cur = await db.sightings.get(s.id);
      if (cur && cur.positionStatus === 'pending') await db.sightings.put(touch(cur, { position: pos, positionStatus: status }, st.deviceId));
      await anchorPlaceTx(s.place, pos);
    })
  );
  return s;
}

/** The entry's place names its checklist, if the checklist has no name yet. */
async function nameFromPlace(s: Sighting): Promise<Partial<Outing>> {
  const o = s.outingId ? await db.outings.get(s.outingId) : undefined;
  return s.place && o && !o.locationName ? { locationName: s.place } : {};
}

/** The current place gets its position from the first located entry made there. */
async function anchorPlaceTx(place: string | undefined, pos: GeoPoint | undefined) {
  const row = await db.settings.get('main');
  if (pos && place && row?.place?.name === place && !row.place.position) await db.settings.update('main', { place: { name: place, position: pos } });
}

// Every read-modify-write runs inside a transaction so two quick edits (e.g. typing a field
// and immediately tapping a button) are applied one after the other instead of overwriting.
export async function updateSighting(id: ID, changes: Partial<Sighting>) {
  const { deviceId } = await getSettings();
  await db.transaction('rw', db.sightings, db.outings, db.settings, db.history, db.taxonomy, async () => {
    const cur = await db.sightings.get(id);
    if (!cur) return;
    const next = { ...changes };
    if ('speciesCode' in changes && changes.speciesCode !== cur.speciesCode) {
      next.idHistory = [...cur.idHistory, { at: new Date().toISOString(), speciesCode: changes.speciesCode, source: 'me' }];
      if (changes.speciesCode) next.tags = await withLifer(cur.tags, changes.speciesCode, id);
    }
    await db.sightings.put(touch(cur, next, deviceId));
    if (cur.outingId) await bumpOutingTx(cur.outingId, deviceId);
    if (changes.outingId && changes.outingId !== cur.outingId) await bumpOutingTx(changes.outingId, deviceId);
  });
}

/** Switch one notebook tag on or off. Read and write in one transaction, so two quick taps both count. */
export async function toggleTag(id: ID, tag: Tag) {
  const { deviceId } = await getSettings();
  await db.transaction('rw', db.sightings, db.outings, async () => {
    const cur = await db.sightings.get(id);
    if (!cur) return;
    await db.sightings.put(touch(cur, { tags: toggled(cur.tags, tag) }, deviceId));
    if (cur.outingId) await bumpOutingTx(cur.outingId, deviceId);
  });
}

/**
 * Change an entry's count by `delta` (the Saved bar's − / + / +10), or set it from typed text.
 * Read and write in one transaction, so fast taps on a flock all count.
 */
export async function stepCount(id: ID, delta: number | string) {
  const { deviceId } = await getSettings();
  await db.transaction('rw', db.sightings, db.outings, async () => {
    const cur = await db.sightings.get(id);
    if (!cur || cur.deleted) return;
    const next = typeof delta === 'number' ? steppedCount(cur, delta) : typedCount(cur, delta);
    if (next.countMode === cur.countMode && next.count === cur.count) return;
    await db.sightings.put(touch(cur, next, deviceId));
    if (cur.outingId) await bumpOutingTx(cur.outingId, deviceId);
  });
}

/**
 * A GPS fix that was still pending when the app closed never arrives, so its entry would say
 * "Getting GPS…" forever. Fixes get 15 s, so anything pending for minutes is over.
 */
export async function settleStalePositions(now = Date.now(), staleMs = 5 * 60_000) {
  const { deviceId } = await getSettings();
  await db.transaction('rw', db.sightings, async () => {
    const stale = (await db.sightings.toArray()).filter((s) => s.positionStatus === 'pending' && now - Date.parse(s.createdAt) > staleMs);
    for (const s of stale) await db.sightings.put(touch(s, { positionStatus: 'unavailable' }, deviceId));
  });
}

export async function deleteSighting(id: ID) {
  await updateSighting(id, { deleted: true });
}

export async function restoreSighting(id: ID) {
  await updateSighting(id, { deleted: false });
}

/**
 * Permanently remove the details and the photo and voice-note files of deleted entries deleted at least `minAgeDays` ago.
 * The media rows stay (small) so a file that still lists them cannot add the files back. One transaction.
 */
export async function clearDeleted(minAgeDays = 0): Promise<{ entries: number; bytes: number }> {
  const { deviceId } = await getSettings();
  return db.transaction('rw', db.sightings, db.media, db.mediaBlobs, async () => {
    const now = Date.now();
    const rows = await db.sightings.filter((s) => clearable(s, now, minAgeDays)).toArray();
    const mediaIds = rows.flatMap((s) => s.mediaIds);
    const metas = (await db.media.bulkGet(mediaIds)).filter((m): m is MediaMeta => !!m);
    await db.mediaBlobs.bulkDelete(mediaIds);
    await db.sightings.bulkPut(rows.map((s) => touch(stripSighting(s), {}, deviceId)));
    return { entries: rows.length, bytes: metas.reduce((sum, m) => sum + m.bytes, 0) };
  });
}

// ---------- media (voice notes, phone photos) ----------

export async function addMedia(sightingId: ID, blob: Blob, kind: 'audio' | 'photo', durationSec?: number) {
  const st = await getSettings();
  const meta: MediaMeta = {
    ...newMeta(st.deviceId),
    sightingId,
    kind,
    mime: blob.type || (kind === 'audio' ? 'audio/mp4' : 'image/jpeg'),
    bytes: blob.size,
    capturedAt: new Date().toISOString(),
    durationSec
  };
  await db.transaction('rw', db.media, db.mediaBlobs, db.sightings, async () => {
    await db.mediaBlobs.put({ id: meta.id, blob });
    await db.media.put(meta);
    const s = await db.sightings.get(sightingId);
    if (s) await db.sightings.put(touch(s, { mediaIds: [...s.mediaIds, meta.id] }, st.deviceId));
  });
  return meta;
}
