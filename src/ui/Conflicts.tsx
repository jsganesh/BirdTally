import { useLiveQuery } from 'dexie-react-hooks';
import type { Conflict, Outing, Sighting, Trip } from '../core/types';
import { db } from '../db';
import { resolveConflict } from '../store';
import { useNames } from './hooks';
import { useI18n } from '../i18n';


/** Records that were changed on two devices; the user picks which version stays. */
export function Conflicts() {
  const names = useNames();
  const { t, locale } = useI18n();
  const conflicts = useLiveQuery(() => db.conflicts.filter((c) => !c.resolved).toArray(), []) ?? [];
  if (conflicts.length === 0) return null;

  const summary = (table: Conflict['table'], rec: unknown) => {
    const r = rec as Sighting & Outing & Trip;
    if (r.deleted) return t('conflicts.deleted');
    if (table === 'sightings') return [names.name(r.speciesCode), r.count, r.note].filter((x) => x !== undefined && x !== '').join(' · ');
    if (table === 'outings') return [r.locationName ?? t('common.unnamedLocation'), r.protocol, r.comments].filter(Boolean).join(' · ');
    return r.name;
  };

  return (
    <div className="stack">
      <h3>{t('conflicts.title', { count: conflicts.length })}</h3>
      {conflicts.map((c) => (
        <div key={c.id} className="card stack">
          <div className="small">{t(`conflicts.changed.${c.table}`)}</div>
          {(['kept', 'other'] as const).map((side) => (
            <div key={side} className="small">
              {side === 'kept' ? t('conflicts.now') : t('conflicts.other')}: <b>{summary(c.table, c[side])}</b> ({new Date((c[side] as { updatedAt: string }).updatedAt).toLocaleString(locale)})
            </div>
          ))}
          <div className="row">
            <button className="btn small" onClick={() => resolveConflict(c.id, false)}>{t('conflicts.keep')}</button>
            <button className="btn small" onClick={() => resolveConflict(c.id, true)}>{t('conflicts.useOther')}</button>
          </div>
        </div>
      ))}
    </div>
  );
}
