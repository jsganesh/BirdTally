import { useState } from 'react';
import type { Outing, Sighting } from '../core/types';
import { deleteOuting } from '../store';
import { Dialog } from './Dialog';
import { useNames } from './hooks';
import { dayLabel, timeOf } from './util';
import { rich, useI18n } from '../i18n';
import { TabLink } from './TabLink';

/** Asks what happens to a checklist's birds before deleting it. Birds are kept unless ticked. */
export function DeleteChecklist({ outing: o, birds, active, onClose, onDeleted }: { outing: Outing; birds: Sighting[]; active: boolean; onClose: () => void; onDeleted: () => void }) {
  const names = useNames();
  const { t } = useI18n();
  const [alsoBirds, setAlsoBirds] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const chosen = alsoBirds ? [...picked] : [];
  const exported = o.submission === 'exported' || o.submission === 'submitted';

  const toggle = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Dialog label={t('deleteChecklist.label')} onClose={onClose}>
      <h2>{t('deleteChecklist.title')}</h2>
      <div className="muted small">
        {o.locationName || t('common.unnamedLocation')} · {dayLabel(o.startedAt, o.utcOffsetMin)} · {t('common.entries', { count: birds.length })}
      </div>

      {birds.length > 0 && (
        <fieldset className="card stack" style={{ margin: 0 }}>
          <legend className="visually-hidden">{t('deleteChecklist.birdsLegend')}</legend>
          <label className="check" style={{ alignItems: 'flex-start' }}>
            <input type="radio" name="birds" checked={!alsoBirds} onChange={() => setAlsoBirds(false)} />
            <span>
              {t('deleteChecklist.keepBirds')}
              <span className="sub muted small" style={{ display: 'block', fontWeight: 400 }}>{rich(t, 'deleteChecklist.keepBirds.help', { myBirds: <TabLink tab="notebook" onGo={onClose}>{t('tabs.notebook')}</TabLink> })}</span>
            </span>
          </label>
          <label className="check" style={{ alignItems: 'flex-start' }}>
            <input type="radio" name="birds" checked={alsoBirds} onChange={() => setAlsoBirds(true)} />
            <span>
              {t('deleteChecklist.alsoBirds')}
              <span className="sub muted small" style={{ display: 'block', fontWeight: 400 }}>{rich(t, 'deleteChecklist.alsoBirds.help', { myBirds: <TabLink tab="notebook" onGo={onClose}>{t('tabs.notebook')}</TabLink> })}</span>
            </span>
          </label>
          {alsoBirds && (
            <>
              <button className="btn small" onClick={() => setPicked(picked.size === birds.length ? new Set() : new Set(birds.map((b) => b.id)))}>
                {picked.size === birds.length ? t('common.selectNone') : t('common.selectAll')}
              </button>
              {birds.map((b) => (
                <label key={b.id} className="check">
                  <input type="checkbox" checked={picked.has(b.id)} onChange={() => toggle(b.id)} />
                  {timeOf(b.observedAt, b.utcOffsetMin)} · {names.name(b.speciesCode)}
                </label>
              ))}
            </>
          )}
        </fieldset>
      )}

      {exported && <div className="issue warning">⚠ {t('deleteChecklist.exported')}</div>}
      {active && <div className="issue warning">⚠ {t('deleteChecklist.active')}</div>}

      <div className="row wrap">
        <button className="btn grow" onClick={onClose}>{t('common.cancel')}</button>
        <button
          className="btn danger grow"
          onClick={async () => {
            await deleteOuting(o.id, chosen);
            onDeleted();
          }}
        >
          {chosen.length ? t('deleteChecklist.deleteWithBirds', { count: chosen.length }) : t('deleteChecklist.label')}
        </button>
      </div>
    </Dialog>
  );
}
