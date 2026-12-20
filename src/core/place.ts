// The place the user typed ("Kumarakom, lake trail"): a name people can read, next to the GPS numbers.
import { haversineKm } from './geotime';
import { SPLIT_DISTANCE_KM } from './outings';
import type { CurrentPlace, Sighting } from './types';

export const MAX_PLACE = 254; // eBird's location-name limit, since the place becomes the checklist name

/** A typed place, trimmed and cut to eBird's limit; empty means none. */
export const cleanPlace = (name: string) => name.trim().slice(0, MAX_PLACE) || undefined;

/**
 * How far the newest entry is from where the current place was first located, when that is beyond the distance that
 * splits a birding session: the place may be out of date.
 */
export function stillThere(place: CurrentPlace | undefined, newest: Sighting | undefined): { km: number } | undefined {
  if (!place?.position || !newest?.position || newest.place !== place.name) return undefined;
  const km = haversineKm(place.position, newest.position);
  return km > SPLIT_DISTANCE_KM ? { km: Math.round(km * 10) / 10 } : undefined;
}
