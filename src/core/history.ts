// eBird "Download My Data" history: read the file, roll names up to species, answer life-list questions.
import { localDateKey } from './geotime';
import { lifeCode, normalize, parseCsv } from './taxonomy';
import type { Outing, Sighting, Taxon } from './types';

export const MAX_HISTORY_BYTES = 100 * 1024 * 1024;
export const SPREADSHEET_DATES =
  "This file's dates were changed, perhaps by opening it in a spreadsheet. Download it again from eBird and import it without opening it.";

const REQUIRED = ['Submission ID', 'Common Name', 'Scientific Name', 'Date'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface HistoryRow {
  code: string;
  submissionId: string;
  date: string;
  place?: string;
}
export type ParsedHistory = { rows: HistoryRow[]; observations: number; unmatched: string[] } | { error: string };

/** Key that makes a subspecies and its species equal; names that are not species stay themselves. */
const speciesKey = (taxa: Map<string, Taxon>, code: string) => lifeCode(taxa.get(code)) ?? code;

/** Every taxon code that counts as the same life-list species as `code`; empty when `code` is not countable. */
export function sameSpecies(taxa: Map<string, Taxon>, code: string): string[] {
  const life = lifeCode(taxa.get(code));
  if (!life) return [];
  return [...taxa.values()].filter((t) => lifeCode(t) === life).map((t) => t.code);
}

function matcher(taxa: Taxon[]) {
  const bySci = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const t of taxa) {
    if (!bySci.has(normalize(t.sci))) bySci.set(normalize(t.sci), t.code);
    if (!byName.has(normalize(t.en))) byName.set(normalize(t.en), t.code);
  }
  return (sci: string, name: string) => bySci.get(normalize(sci)) ?? byName.get(normalize(name));
}

/** Columns are found by header name, so eBird adding or moving one does not break the import. */
export function parseHistory(text: string, taxa: Taxon[]): ParsedHistory {
  const [head = [], ...body] = parseCsv(text);
  const col = new Map(head.map((h, i) => [h.trim(), i]));
  const missing = REQUIRED.filter((c) => !col.has(c));
  if (missing.length) return { error: `This is not an eBird history file: no ${missing.join(', ')} column.` };

  const cell = (r: string[], c: string) => (r[col.get(c) ?? -1] ?? '').trim();
  const find = matcher(taxa);
  const rows: HistoryRow[] = [];
  const unmatched = new Set<string>();
  for (const r of body) {
    const date = cell(r, 'Date');
    if (!ISO_DATE.test(date)) return { error: SPREADSHEET_DATES };
    const code = find(cell(r, 'Scientific Name'), cell(r, 'Common Name'));
    if (!code) unmatched.add(cell(r, 'Common Name'));
    else rows.push({ code, submissionId: cell(r, 'Submission ID'), date, place: cell(r, 'Location') || undefined });
  }
  return { rows, observations: body.length, unmatched: [...unmatched].sort() };
}

export interface LifeEntry {
  code: string;
  firstDate: string;
  place?: string;
  checklists: number;
}

/** Life list = eBird history plus identified notebook entries, one line per species. */
export function lifeList(history: HistoryRow[], entries: Sighting[], taxa: Map<string, Taxon>): LifeEntry[] {
  const seen = new Map<string, LifeEntry & { lists: Set<string> }>();
  const add = (code: string, date: string, place: string | undefined, list: string) => {
    const life = lifeCode(taxa.get(code));
    if (!life) return;
    const cur = seen.get(life) ?? { code: life, firstDate: date, place, checklists: 0, lists: new Set<string>() };
    if (date < cur.firstDate) Object.assign(cur, { firstDate: date, place });
    cur.lists.add(list);
    seen.set(life, cur);
  };
  for (const h of history) add(h.code, h.date, h.place, h.submissionId);
  for (const s of entries) {
    if (s.speciesCode && !s.deleted && !s.cleared) add(s.speciesCode, localDateKey(s.observedAt, s.utcOffsetMin), s.place, s.outingId ?? s.id);
  }
  return [...seen.values()].map(({ lists, ...e }) => ({ ...e, checklists: lists.size }));
}

/** Notebook entries eBird has not seen: no S-number on the checklist, and no history row for that species that day. */
export function notOnEbird(entries: Sighting[], outings: Map<string, Outing>, history: HistoryRow[], taxa: Map<string, Taxon>): Sighting[] {
  const onEbird = new Set(history.map((h) => `${speciesKey(taxa, h.code)}|${h.date}`));
  return entries.filter((s) => {
    if (!s.speciesCode || s.deleted || s.cleared) return false;
    if (s.outingId && outings.get(s.outingId)?.ebirdChecklistId) return false;
    return !onEbird.has(`${speciesKey(taxa, s.speciesCode)}|${localDateKey(s.observedAt, s.utcOffsetMin)}`);
  });
}
