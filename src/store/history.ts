// eBird history (from "Download My Data"): one import replaces the old one in a single transaction.
import { lifeList, MAX_HISTORY_BYTES, parseHistory, sameSpecies, SPREADSHEET_DATES } from '../core/history';
import { toggled } from '../core/tags';
import type { ID, Taxon } from '../core/types';
import { db } from '../db';
import { getSettings } from './settings';
import { t } from '../i18n';

export type ImportResult = { ok: true } | { error: string };

const taxaById = (taxa: Taxon[]) => new Map(taxa.map((t) => [t.code, t]));

export async function importHistory(file: File): Promise<ImportResult> {
  if (file.size > MAX_HISTORY_BYTES) return { error: t('history.tooBig') };
  const tax = await db.taxonomy.get('current');
  if (!tax) return { error: t('history.needNames') };

  const parsed = parseHistory(await file.text(), tax.taxa);
  if ('error' in parsed) return { error: parsed.error === SPREADSHEET_DATES ? t('history.spreadsheetDates') : t('history.notHistory', { detail: parsed.error }) };

  await getSettings();
  const species = lifeList(parsed.rows, [], taxaById(tax.taxa)).length;
  await db.transaction('rw', db.history, db.settings, async () => {
    await db.history.clear();
    await db.history.bulkAdd(parsed.rows);
    await db.settings.update('main', { history: { importedAt: new Date().toISOString(), observations: parsed.observations, species, unmatched: parsed.unmatched } });
  });
  return { ok: true };
}

export async function removeHistory() {
  await getSettings();
  await db.transaction('rw', db.history, db.settings, async () => {
    await db.history.clear();
    await db.settings.update('main', { history: undefined });
  });
}

/**
 * Tags for an entry that was just given `code`: ★ lifer is added when no history row and no other live entry has the
 * species, and dropped when it no longer fits. Without a history nothing is automatic, since every bird would look new.
 * Call inside a transaction on history, taxonomy, settings and sightings.
 */
export async function withLifer(tags: string[] | undefined, code: string, selfId: ID): Promise<string[] | undefined> {
  const had = tags?.includes('lifer');
  const base = had ? tags!.filter((t) => t !== 'lifer') : tags;
  const row = await db.settings.get('main');
  const tax = row?.history ? await db.taxonomy.get('current') : undefined;
  const same = tax ? sameSpecies(taxaById(tax.taxa), code) : [];
  if (!same.length) return had ? base : tags;

  const known = (await db.history.where('code').anyOf(same).count()) || (await db.sightings.where('speciesCode').anyOf(same).filter((s) => s.id !== selfId && !s.deleted && !s.cleared).count());
  return known ? base : toggled(base, 'lifer');
}
