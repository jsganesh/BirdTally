import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { notOnEbird } from '../core/history';
import { normalize } from '../core/taxonomy';
import { db } from '../db';
import { useNames, useTaxonomy } from './hooks';
import { Hint } from './Hint';
import { useLife } from './useLife';
import { dayLabel } from './util';
import { useI18n } from '../i18n';

const matches = (hay: string, q: string) => {
  const nq = normalize(q);
  return !nq || nq.split(' ').every((tk) => normalize(hay).includes(tk));
};

/** Every species you have seen, newest first: eBird history plus identified notebook entries. */
export function LifeList({ q }: { q: string }) {
  const names = useNames();
  const { list } = useLife();
  const { t } = useI18n();
  const rows = useMemo(
    () => list.filter((e) => matches(`${names.name(e.code)} ${names.sci(e.code)} ${e.place ?? ''} ${e.firstDate}`, q)).sort((a, b) => b.firstDate.localeCompare(a.firstDate)),
    [list, q, names, t]
  );
  return (
    <>
      <div className="muted small">{t('life.count', { shown: rows.length, total: list.length })}</div>
      {rows.length === 0 && <div className="empty card">{t('life.empty')}</div>}
      <div className="list">
        {rows.map((e) => (
          <div key={e.code} className="item">
            <span className="grow">
              <span className="title">{names.name(e.code)}</span>
              <span className="sub" style={{ display: 'block' }}>
                {[e.firstDate, e.place, t('common.checklists', { count: e.checklists })].filter(Boolean).join(' · ')}
              </span>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Notebook entries eBird has not seen: the ones to submit, or to find in your eBird account. */
export function NotOnEbird({ q, onOpen }: { q: string; onOpen: (id: string) => void }) {
  const names = useNames();
  const { taxa } = useTaxonomy();
  const { history, entries } = useLife();
  const { t } = useI18n();
  const outings = useLiveQuery(() => db.outings.toArray(), []);
  const rows = useMemo(() => {
    const byId = new Map((outings ?? []).map((o) => [o.id, o]));
    return notOnEbird(entries ?? [], byId, history ?? [], taxa)
      .filter((s) => matches(`${names.name(s.speciesCode)} ${s.place ?? ''} ${s.note ?? ''}`, q))
      .sort((a, b) => b.observedAt.localeCompare(a.observedAt));
  }, [entries, outings, history, taxa, q, names]);
  return (
    <>
      <Hint>{t('notOnEbird.hint')}</Hint>
      <div className="muted small">{t('common.entries', { count: rows.length })}</div>
      {rows.length === 0 && <div className="empty card">{t('notOnEbird.empty')}</div>}
      <div className="list">
        {rows.map((s) => (
          <button key={s.id} className="item" onClick={() => onOpen(s.id)}>
            <span className="grow">
              <span className="title">{names.name(s.speciesCode)}</span>
              <span className="sub" style={{ display: 'block' }}>{[dayLabel(s.observedAt, s.utcOffsetMin), s.place].filter(Boolean).join(' · ')}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
