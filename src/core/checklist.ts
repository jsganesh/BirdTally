import { KM_PER_MILE, localDateKey, spanKm } from './geotime';
import { EVIDENCE_TAGS, tagComments } from './tags';
import type { GeoPoint, Outing, Sighting, Taxon } from './types';
import type { Vars } from './i18n';
import { english, type MessageKey } from '../i18n/en';

export interface ChecklistLine {
  speciesCode: string;
  taxon?: Taxon;
  sightingIds: string[];
  /** Number, or 'X' for present / not counted. */
  count: number | 'X';
  /** How the count was arrived at — shown in review. */
  countBasis: 'single entry' | 'your override' | 'largest of several entries' | 'present (X)';
  comments: string;
}

export type Severity = 'error' | 'warning';
export interface Issue {
  severity: Severity;
  /** English text; screens show `key` in the user's language. */
  message: string;
  key: MessageKey;
  vars?: Vars;
  field?: string;
}

/**
 * Build one line per species. Several entries of the same species are NOT added together:
 * they may be the same bird. The default is the largest single count, with a warning,
 * until the user sets a count at review.
 */
export function buildLines(outing: Outing, sightings: Sighting[], taxa: Map<string, Taxon>): ChecklistLine[] {
  const by = new Map<string, Sighting[]>();
  for (const s of sightings) {
    if (s.deleted || s.outingId !== outing.id || !s.speciesCode) continue;
    const list = by.get(s.speciesCode) ?? [];
    list.push(s);
    by.set(s.speciesCode, list);
  }
  const lines: ChecklistLine[] = [];
  for (const [code, list] of by) {
    const override = outing.countOverrides[code];
    const numeric = list.filter((s) => s.countMode !== 'present' && typeof s.count === 'number').map((s) => s.count!);
    let count: number | 'X';
    let countBasis: ChecklistLine['countBasis'];
    if (override !== undefined) {
      count = override;
      countBasis = 'your override';
    } else if (numeric.length === 0) {
      count = 'X';
      countBasis = 'present (X)';
    } else if (list.length === 1) {
      count = numeric[0];
      countBasis = 'single entry';
    } else {
      count = Math.max(...numeric);
      countBasis = 'largest of several entries';
    }
    const notes: string[] = [];
    if (list.every((s) => s.detection === 'heard')) notes.push('Heard only.');
    for (const s of list) if (s.note) notes.push(s.note);
    if (list.some((s) => s.countMode === 'estimate') && typeof count === 'number' && countBasis !== 'your override')
      notes.push('Count estimated.');
    notes.push(...tagComments(list));
    lines.push({ speciesCode: code, taxon: taxa.get(code), sightingIds: list.map((s) => s.id), count, countBasis, comments: notes.join(' ') });
  }
  lines.sort((a, b) => (a.taxon?.order ?? 1e9) - (b.taxon?.order ?? 1e9));
  return lines;
}

export function outingPoints(outing: Outing, sightings: Sighting[]): GeoPoint[] {
  const pts = sightings.filter((s) => s.outingId === outing.id && !s.deleted && s.position).map((s) => s.position!);
  if (outing.startPosition) pts.unshift(outing.startPosition);
  return pts;
}

/** Location written to eBird: the start position, else the first located entry. */
export function outingLocation(outing: Outing, sightings: Sighting[]): GeoPoint | undefined {
  if (outing.startPosition) return outing.startPosition;
  return sightings
    .filter((s) => s.outingId === outing.id && !s.deleted && s.position)
    .sort((a, b) => a.observedAt.localeCompare(b.observedAt))[0]?.position;
}

/** Species recorded as unusual here where no entry has a note or media to back it up. */
function unusualWithoutEvidence(lines: ChecklistLine[], mine: Sighting[]): string[] {
  return lines
    .filter((l) => {
      const own = mine.filter((s) => s.speciesCode === l.speciesCode);
      return own.some((s) => s.unusualHere) && !own.some((s) => s.note || s.mediaIds.length || s.tags?.some((t) => EVIDENCE_TAGS.includes(t)));
    })
    .map((l) => l.taxon?.en ?? l.speciesCode);
}

/** Validate an outing as an eBird checklist. Errors block export; warnings need a look. */
export function validateChecklist(outing: Outing, sightings: Sighting[], taxa: Map<string, Taxon>): Issue[] {
  const issues: Issue[] = [];
  const mine = sightings.filter((s) => s.outingId === outing.id && !s.deleted);
  const lines = buildLines(outing, sightings, taxa);
  const add = (severity: Severity, key: MessageKey, vars?: Vars, field?: string) => issues.push({ severity, message: english(key, vars), key, vars, field });
  const err = (key: MessageKey, vars?: Vars, field?: string) => add('error', key, vars, field);
  const warn = (key: MessageKey, vars?: Vars, field?: string) => add('warning', key, vars, field);

  if (lines.length === 0) err('check.noSpecies');
  for (const l of lines) if (!l.taxon) err('check.unknownCode', { code: l.speciesCode });

  const dates = new Set(mine.map((s) => localDateKey(s.observedAt, s.utcOffsetMin)));
  dates.add(localDateKey(outing.startedAt, outing.utcOffsetMin));
  if (dates.size > 1) err('check.severalDates', { count: dates.size, dates: [...dates].sort().join(', ') });

  const loc = outingLocation(outing, sightings);
  if (!loc && !outing.locationName?.trim()) err('check.noLocation', undefined, 'locationName');
  else if (!loc) warn('check.noCoordinates');
  const pts = outingPoints(outing, sightings);
  const span = spanKm(pts);
  if (span > 2) warn('check.spread', { km: span.toFixed(1) });

  const pending = mine.filter((s) => !s.speciesCode).length;
  if (pending) warn('check.pending', { count: pending });

  for (const l of lines) {
    if (l.countBasis === 'largest of several entries')
      warn('check.largest', { name: l.taxon?.en ?? l.speciesCode, entries: l.sightingIds.length, largest: String(l.count) }, `count:${l.speciesCode}`);
    if (typeof l.count === 'number' && (l.count < 1 || l.count > 999999 || !Number.isInteger(l.count))) err('check.badCount', { name: l.taxon?.en ?? l.speciesCode });
  }
  for (const name of unusualWithoutEvidence(lines, mine))
    warn('check.unusual', { name });
  const toCheck = mine.filter((s) => s.tags?.includes('checkId')).length;
  if (toCheck) warn('check.checkId', { count: toCheck });
  if (mine.some((s) => s.possibleCaptive)) warn('check.captive');
  if (mine.some((s) => s.tz !== outing.tz)) warn('check.timeZone');

  const p = outing.protocol;
  if (!p) err('check.protocol', undefined, 'protocol');
  if (p === 'Stationary' || p === 'Traveling') {
    if (!outing.durationMin || outing.durationMin < 1) err(`check.duration.${p}`, undefined, 'durationMin');
    else if (outing.durationMin >= 1440) err('check.durationMax', undefined, 'durationMin');
    if (outing.origin !== 'tapped') warn('check.notTapped');
  }
  if (p === 'Stationary' && span > 0.03) warn('check.stationarySpread', { metres: String(Math.round(span * 1000)) });
  if (p === 'Traveling') {
    if (outing.distanceKm === undefined || outing.distanceKm <= 0) err('check.distance', undefined, 'distanceKm');
    else if (outing.distanceKm / KM_PER_MILE > 5) warn('check.travelingLong');
    if (outing.distanceKm !== undefined && outing.distanceKm + 0.05 < span) warn('check.distanceShort', { km: String(outing.distanceKm), span: span.toFixed(2) });
  }
  if (p === 'Stationary' && (outing.durationMin ?? 0) > 180) warn('check.stationaryLong');

  if (p && p !== 'Incidental' && outing.allReported === null)
    err('check.allReported', undefined, 'allReported');
  if (p === 'Incidental' && outing.allReported === 'yes') warn('check.incidentalComplete');
  if (outing.origin === 'confirmed-proposal' && outing.allReported === 'yes')
    warn('check.afterFactComplete');

  if ((outing.locationName?.length ?? 0) > 254) err('check.locationLong');
  if ((outing.comments?.length ?? 0) > 4000) err('check.commentsLong');
  if (outing.countryCode && !/^[A-Z]{2}$/.test(outing.countryCode)) err('check.country');
  if (outing.stateCode && !/^[A-Z0-9]{1,3}$/.test(outing.stateCode)) err('check.state');

  if (outing.submission === 'exported' && outing.exportedVersion !== undefined && outing.version > outing.exportedVersion)
    warn('check.editedAfterExport');
  if (outing.submission === 'submitted') warn('check.alreadySubmitted');

  return issues;
}

export const hasErrors = (issues: Issue[]) => issues.some((i) => i.severity === 'error');
