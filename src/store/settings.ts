import { Capacitor } from '@capacitor/core';
import { localToday, tripStatus } from '../core/home';
import { cleanPlace } from '../core/place';
import { newId, newMeta, touch } from '../core/records';
import type { GeoPoint, Sighting, Trip } from '../core/types';
import { db, type SettingsRow } from '../db';


// ---------- settings ----------

export async function getSettings(): Promise<SettingsRow> {
  const s = await db.settings.get('main');
  if (s) return s;
  const fresh: SettingsRow = {
    key: 'main',
    deviceId: newId(),
    deviceName: guessDeviceName(),
    units: 'km',
    displayLocales: ['en'],
    defaultObservers: 1,
    showHints: true,
    theme: 'auto',
    entriesSinceBackup: 0
  };
  await db.settings.put(fresh);
  return fresh;
}

function guessDeviceName(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPad/.test(ua)) return 'iPad';
  if (/iPhone/.test(ua)) return 'iPhone';
  if (/Android/.test(ua)) return 'Android';
  if (/Mac/.test(ua)) return 'Mac';
  return 'Device';
}

export async function updateSettings(changes: Partial<SettingsRow>) {
  await getSettings();
  await db.settings.update('main', changes);
}

/** Count today as a day of use, once per local date. Returns the new count. */
export async function recordAppUse(day: string): Promise<number> {
  const st = await getSettings();
  if (st.lastActiveDay === day) return st.activeDays ?? 0;
  const activeDays = (st.activeDays ?? 0) + 1;
  await db.settings.update('main', { activeDays, lastActiveDay: day });
  return activeDays;
}

/** Set the place typed on Today. A new name forgets the old one's position; empty clears it. */
export async function setPlace(name: string) {
  const st = await getSettings();
  const clean = cleanPlace(name);
  if (clean === st.place?.name) return;
  await db.settings.update('main', { place: clean ? { name: clean } : undefined });
}

/** "Yes, still here": the place now starts from this position. */
export async function confirmPlace(position: GeoPoint) {
  const { place } = await getSettings();
  if (place) await db.settings.update('main', { place: { ...place, position } });
}

// ---------- location: one fix per entry, never continuous tracking ----------

type Fix = { pos?: GeoPoint; status: Sighting['positionStatus'] };
const OPTIONS = { enableHighAccuracy: true, maximumAge: 30_000 };

export function getPosition(timeoutMs = 15000): Promise<Fix> {
  if (Capacitor.isNativePlatform()) return nativePosition(timeoutMs);
  return new Promise((resolve) => {
    if (!('geolocation' in navigator)) return resolve({ status: 'unavailable' });
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          status: 'ok',
          pos: { lat: p.coords.latitude, lng: p.coords.longitude, accuracyM: Math.round(p.coords.accuracy), at: new Date(p.timestamp).toISOString() }
        }),
      (e) => resolve({ status: e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable' }),
      { ...OPTIONS, timeout: timeoutMs }
    );
  });
}

/** In the iOS app the web view's own location API is unreliable, so ask iOS through Capacitor's plugin. */
async function nativePosition(timeoutMs: number): Promise<Fix> {
  const { Geolocation } = await import('@capacitor/geolocation');
  try {
    let perm = await Geolocation.checkPermissions();
    if (perm.location === 'prompt' || perm.location === 'prompt-with-rationale') perm = await Geolocation.requestPermissions({ permissions: ['location'] });
    if (perm.location === 'denied') return { status: 'denied' };
    const p = await Geolocation.getCurrentPosition({ ...OPTIONS, timeout: timeoutMs });
    return {
      status: 'ok',
      pos: { lat: p.coords.latitude, lng: p.coords.longitude, accuracyM: Math.round(p.coords.accuracy), at: new Date(p.timestamp).toISOString() }
    };
  } catch {
    return { status: 'unavailable' };
  }
}

/** Location permission for Setup's offline check: granted, denied, prompt or unknown. */
export async function locationPermission(): Promise<string> {
  try {
    if (Capacitor.isNativePlatform()) {
      const { Geolocation } = await import('@capacitor/geolocation');
      return (await Geolocation.checkPermissions()).location;
    }
    return (await navigator.permissions.query({ name: 'geolocation' as PermissionName })).state;
  } catch {
    return 'unknown';
  }
}

// ---------- trips ----------

export async function createTrip(
  name: string,
  countryCodes: string[],
  dates: { startDate?: string; endDate?: string } = {},
  today = localToday()
): Promise<Trip> {
  const st = await getSettings();
  const t: Trip = { ...newMeta(st.deviceId), name, countryCodes, ...(dates.startDate ? { startDate: dates.startDate } : {}), ...(dates.endDate ? { endDate: dates.endDate } : {}) };
  // A trip that starts later waits: entries made at home until then stay out of it.
  const later = !!t.startDate && t.startDate > today;
  await db.transaction('rw', db.trips, db.settings, async () => {
    await db.trips.put(t);
    await db.settings.update('main', later ? { tripDates: { ...st.tripDates, [t.id]: 'planned' } } : { activeTripId: t.id });
  });
  return t;
}

/** Change a trip's name, regions or dates. Its dates count afresh, so a trip moved later waits again. */
export async function updateTrip(id: string, changes: { name: string; countryCodes: string[]; startDate?: string; endDate?: string }, today = localToday()) {
  const st = await getSettings();
  await db.transaction('rw', db.trips, db.settings, async () => {
    const trip = await db.trips.get(id);
    if (!trip) return;
    await db.trips.put(touch(trip, { ...changes, startDate: changes.startDate || undefined, endDate: changes.endDate || undefined }, st.deviceId));
    const later = !!changes.startDate && changes.startDate > today;
    const tripDates = { ...st.tripDates };
    delete tripDates[id];
    if (later) tripDates[id] = 'planned';
    await db.settings.update('main', { tripDates, ...(later && st.activeTripId === id ? { activeTripId: undefined } : {}) });
  });
  await settleTripDates(today);
}

/** Stop tagging new entries with the active trip. The trip and its entries stay. */
export async function endTrip() {
  await db.settings.update('main', { activeTripId: undefined });
}

/**
 * Let the dates start and end trips. Called when the app opens and when it comes back to the front. A trip that is
 * over ends once; a planned trip starts on its first day once. Picking a trip again, or ending one, then stands.
 */
export async function settleTripDates(today: string) {
  const st = await getSettings();
  const marks = { ...st.tripDates };
  let activeTripId = st.activeTripId;
  const active = activeTripId ? await db.trips.get(activeTripId) : undefined;
  if (active && marks[active.id] !== 'ended' && tripStatus(active, today).over) {
    marks[active.id] = 'ended';
    activeTripId = undefined;
  }
  if (!activeTripId) {
    const planned = (await db.trips.toArray()).filter((t) => !t.deleted && marks[t.id] === 'planned' && t.startDate && t.startDate <= today && !tripStatus(t, today).over);
    const next = planned.sort((a, b) => (a.startDate! < b.startDate! ? -1 : 1))[0];
    if (next) {
      marks[next.id] = 'started';
      activeTripId = next.id;
    }
  }
  if (activeTripId !== st.activeTripId || JSON.stringify(marks) !== JSON.stringify(st.tripDates ?? {}))
    await db.settings.update('main', { activeTripId, tripDates: marks });
}

/** Set the home regions (replacing the list), and finish the welcome screens. */
export async function setHome(regions: string[]) {
  await getSettings();
  await db.settings.update('main', { home: { regions }, welcomeDone: true });
}

/** Add a region to home, keeping the rest. */
export async function addHomeRegion(code: string) {
  const st = await getSettings();
  await setHome([...new Set([...(st.home?.regions ?? []), code])]);
}

/** "Not now" on the home-region suggestion. */
export async function dismissHomeSuggestion() {
  await getSettings();
  await db.settings.update('main', { homeSuggestDismissedAt: new Date().toISOString() });
}

/** "Not now" on the trip suggestion. */
export async function dismissTripSuggestion() {
  await getSettings();
  await db.settings.update('main', { suggestDismissedAt: new Date().toISOString() });
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
