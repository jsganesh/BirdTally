import { Capacitor } from '@capacitor/core';
import { tripStatus } from '../core/home';
import { cleanPlace } from '../core/place';
import { newId, newMeta } from '../core/records';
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

export async function createTrip(name: string, countryCodes: string[], dates: { startDate?: string; endDate?: string } = {}): Promise<Trip> {
  const st = await getSettings();
  const t: Trip = { ...newMeta(st.deviceId), name, countryCodes, ...(dates.startDate ? { startDate: dates.startDate } : {}), ...(dates.endDate ? { endDate: dates.endDate } : {}) };
  await db.transaction('rw', db.trips, db.settings, async () => {
    await db.trips.put(t);
    await db.settings.update('main', { activeTripId: t.id });
  });
  return t;
}

/** Stop tagging new entries with the active trip. The trip and its entries stay. */
export async function endTrip() {
  await db.settings.update('main', { activeTripId: undefined });
}

/** A trip whose last day has passed ends by itself. Called when the app opens. */
export async function endExpiredTrip(today: string) {
  const st = await db.settings.get('main');
  const trip = st?.activeTripId ? await db.trips.get(st.activeTripId) : undefined;
  if (trip && tripStatus(trip, today).over) await endTrip();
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
