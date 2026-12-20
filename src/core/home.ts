// Home regions and trip dates. Dates are local calendar days written YYYY-MM-DD.
import type { Trip } from './types';

/** Where the person usually birds: eBird region codes, countries or areas in them (NZ, NZ-AUK). */
export interface Home {
  regions: string[];
}

const DAY_MS = 86_400_000;
const days = (key: string) => Date.parse(`${key}T00:00:00Z`) / DAY_MS;
const valid = (key?: string): key is string => !!key && /^\d{4}-\d{2}-\d{2}$/.test(key) && !Number.isNaN(days(key));

/** Today's local date as YYYY-MM-DD. */
export const localToday = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

export interface TripStatus {
  /** The trip's last day has passed. */
  over: boolean;
  /** Which day of the trip today is, from 1. Unknown without a start date, or before it starts. */
  day?: number;
  /** How many days the trip has, when both dates are known. */
  total?: number;
}

export function tripStatus(trip: Pick<Trip, 'startDate' | 'endDate'>, today: string): TripStatus {
  const start = valid(trip.startDate) ? days(trip.startDate) : undefined;
  const end = valid(trip.endDate) ? days(trip.endDate) : undefined;
  const now = days(today);
  return {
    over: end !== undefined && now > end,
    day: start !== undefined && now >= start ? now - start + 1 : undefined,
    total: start !== undefined && end !== undefined && end >= start ? end - start + 1 : undefined
  };
}

/** A region code as people type it: upper case, a country (NZ) or an area (NZ-AUK); anything else is undefined. */
export function cleanRegionCode(text: string): string | undefined {
  const code = text.trim().toUpperCase();
  return /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/.test(code) ? code : undefined;
}

/** Add a code to a list without repeats. */
export const addCode = (codes: string[], code: string) => (codes.includes(code) ? codes : [...codes, code]);

/** Trips in the same region within this many days suggest it as a home region. */
export const HOME_SUGGEST_TRIPS = 3;
export const HOME_SUGGEST_DAYS = 90;
/** After "Not now", the suggestion stays away this long. */
export const HOME_SUGGEST_QUIET_DAYS = 180;

/**
 * A region the person keeps making trips to, that is not a home region yet: at least HOME_SUGGEST_TRIPS trips that
 * started within HOME_SUGGEST_DAYS. The busiest region wins; a tie goes to the one named first. Undefined when there is
 * none, or the person said "Not now" within HOME_SUGGEST_QUIET_DAYS.
 */
export function suggestHomeRegion(
  trips: Pick<Trip, 'countryCodes' | 'startDate' | 'createdAt' | 'deleted'>[],
  home: string[],
  dismissedAt: string | undefined,
  now = new Date()
): string | undefined {
  const nowDays = Math.floor(now.getTime() / DAY_MS);
  if (dismissedAt && nowDays - Math.floor(Date.parse(dismissedAt) / DAY_MS) < HOME_SUGGEST_QUIET_DAYS) return undefined;
  const counts = new Map<string, number>();
  for (const trip of trips) {
    if (trip.deleted) continue;
    const when = valid(trip.startDate) ? days(trip.startDate) : Math.floor(Date.parse(trip.createdAt) / DAY_MS);
    if (nowDays - when > HOME_SUGGEST_DAYS || when > nowDays + 1) continue;
    for (const code of new Set(trip.countryCodes)) if (!home.includes(code)) counts.set(code, (counts.get(code) ?? 0) + 1);
  }
  let best: string | undefined;
  for (const [code, n] of counts) if (n >= HOME_SUGGEST_TRIPS && n > (counts.get(best ?? '') ?? 0)) best = code;
  return best;
}
