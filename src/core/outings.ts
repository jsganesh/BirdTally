import { haversineKm, localDateKey, minutesBetween } from './geotime';
import { english, type MessageKey, type Msg } from '../i18n/en';
import type { Sighting } from './types';

/** Thresholds for proposing a new outing. Proposals only — the user confirms every one. */
export const SPLIT_GAP_MIN = 90;
export const SPLIT_DISTANCE_KM = 2;

export interface OutingProposal {
  sightingIds: string[];
  firstAt: string;
  lastAt: string;
  utcOffsetMin: number;
  tz: string;
  dateKey: string;
  /** Why this group starts where it does, in English; `why` is the same for the user's language. */
  reason: string;
  why: Msg;
  /** Warnings the user should see before confirming, in English; `noteMsgs` are the same for the user's language. */
  notes: string[];
  noteMsgs: Msg[];
}

function addNote(p: OutingProposal, key: MessageKey) {
  p.notes.push(english(key));
  p.noteMsgs.push({ key });
}

/**
 * Group sightings that are not yet in an outing into proposed outings.
 * Splits on: a new local calendar date, a gap longer than SPLIT_GAP_MIN, or a position more
 * than SPLIT_DISTANCE_KM from the group's first located entry.
 */
export function proposeOutings(sightings: Sighting[]): OutingProposal[] {
  const pending = sightings
    .filter((s) => !s.deleted && !s.outingId)
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const out: OutingProposal[] = [];
  let cur: OutingProposal | null = null;
  let anchor: { lat: number; lng: number } | undefined;
  let prev: Sighting | null = null;

  for (const s of pending) {
    const dateKey = localDateKey(s.observedAt, s.utcOffsetMin);
    let why: Msg | undefined;
    if (!cur || !prev) why = { key: 'proposal.first' };
    else if (dateKey !== cur.dateKey) why = { key: 'proposal.newDate', vars: { date: dateKey } };
    else if (minutesBetween(prev.observedAt, s.observedAt) > SPLIT_GAP_MIN)
      why = { key: 'proposal.gap', vars: { minutes: String(minutesBetween(prev.observedAt, s.observedAt)) } };
    else if (anchor && s.position && haversineKm(anchor, s.position) > SPLIT_DISTANCE_KM)
      why = { key: 'proposal.moved', vars: { km: haversineKm(anchor, s.position).toFixed(1) } };

    if (why) {
      cur = {
        sightingIds: [],
        firstAt: s.observedAt,
        lastAt: s.observedAt,
        utcOffsetMin: s.utcOffsetMin,
        tz: s.tz,
        dateKey,
        reason: english(why.key, why.vars),
        why,
        notes: [],
        noteMsgs: []
      };
      out.push(cur);
      anchor = s.position ? { lat: s.position.lat, lng: s.position.lng } : undefined;
    }
    cur!.sightingIds.push(s.id);
    cur!.lastAt = s.observedAt;
    if (!anchor && s.position) anchor = { lat: s.position.lat, lng: s.position.lng };
    if (s.tz !== cur!.tz && !cur!.noteMsgs.some((n) => n.key === 'proposal.timeZone')) addNote(cur!, 'proposal.timeZone');
    prev = s;
  }

  for (const p of out) {
    const group = pending.filter((s) => p.sightingIds.includes(s.id));
    if (group.every((s) => !s.position)) addNote(p, 'proposal.noGps');
  }
  return out;
}
