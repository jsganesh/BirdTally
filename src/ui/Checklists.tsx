import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { validateChecklist } from '../core/checklist';
import { proposeOutings } from '../core/outings';
import type { Outing } from '../core/types';
import { db } from '../db';
import { confirmProposal } from '../store';
import { Review } from './ChecklistReview';
import { DeleteChecklist } from './DeleteChecklist';
import { ExportPanel } from './ExportPanel';
import { Hint } from './Hint';
import { useSettings, useTaxonomy } from './hooks';
import { dayLabel, timeOf } from './util';
import { rich, useI18n } from '../i18n';
import { TabLink } from './TabLink';

export function Checklists() {
  const sightings = useLiveQuery(() => db.sightings.toArray(), []) ?? [];
  const outings = (useLiveQuery(() => db.outings.orderBy('startedAt').reverse().toArray(), []) ?? []).filter((o) => !o.deleted);
  const settings = useSettings();
  const { t } = useI18n();
  const { taxa } = useTaxonomy();
  const [openId, setOpenId] = useState<string>();
  const [exporting, setExporting] = useState(false);
  const [deletingId, setDeletingId] = useState<string>();
  const proposals = useMemo(() => proposeOutings(sightings.filter((s) => !s.deleted && !(s.outingId && s.outingId === settings?.activeOutingId))), [sightings, settings?.activeOutingId]);
  const live = sightings.filter((s) => !s.deleted);
  const deleting = outings.find((o) => o.id === deletingId);

  if (openId) {
    const o = outings.find((x) => x.id === openId);
    if (o) return <Review outing={o} sightings={live} outings={outings} onBack={() => setOpenId(undefined)} />;
  }
  if (exporting) return <ExportPanel outings={outings} sightings={live} onBack={() => setExporting(false)} />;

  const groups: [string, Outing[]][] = [
    [t('checklists.toReview'), outings.filter((o) => o.submission === 'draft' || o.submission === 'needs_correction')],
    [t('checklists.ready'), outings.filter((o) => o.submission === 'ready')],
    [t('checklists.exported'), outings.filter((o) => o.submission === 'exported')],
    [t('checklists.submitted'), outings.filter((o) => o.submission === 'submitted')]
  ];

  const anyReady = outings.some((o) => o.submission === 'ready');

  return (
    <div className="screen">
      <div className="section-title">
        <h1>{t('tabs.checklists')}</h1>
        {anyReady && (
          <button className="btn small primary" onClick={() => setExporting(true)}>
            {t('checklists.export')}
          </button>
        )}
      </div>
      {anyReady ? <Hint>{t('checklists.export.hint')}</Hint> : <div className="muted small">{t('checklists.export.none')}</div>}

      {proposals.length > 0 && (
        <section className="stack">
          <h2>{t('checklists.suggested')}</h2>
          <Hint>
            {t('checklists.suggested.intro')}
          </Hint>
          {proposals.map((p) => {
            const list = live.filter((s) => p.sightingIds.includes(s.id));
            const species = new Set(list.filter((s) => s.speciesCode).map((s) => s.speciesCode)).size;
            return (
              <div key={p.sightingIds[0]} className="card stack">
                <div className="row">
                  <div className="grow">
                    <div style={{ fontWeight: 800 }}>
                      {dayLabel(p.firstAt, p.utcOffsetMin)} · {timeOf(p.firstAt, p.utcOffsetMin)}
                      {timeOf(p.lastAt, p.utcOffsetMin) !== timeOf(p.firstAt, p.utcOffsetMin) && `–${timeOf(p.lastAt, p.utcOffsetMin)}`}
                    </div>
                    <div className="muted small">
                      {/* Why the group starts here matters only when it splits from earlier birds. */}
                      {[t('checklists.proposal', { entries: list.length, species }), p.why.key === 'proposal.first' ? '' : t(p.why.key, p.why.vars)].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                  <button className="btn primary small" onClick={() => confirmProposal(p)}>
                    {t('checklists.confirm')}
                  </button>
                </div>
                {p.noteMsgs.map((n) => (
                  <div key={n.key} className="issue warning">⚠ {t(n.key, n.vars)}</div>
                ))}
              </div>
            );
          })}
        </section>
      )}

      {outings.length === 0 && proposals.length === 0 && (
        <div className="empty card">{rich(t, 'checklists.empty', { today: <TabLink tab="today">{t('tabs.today')}</TabLink> })}</div>
      )}

      {groups.map(([title, list]) =>
        list.length === 0 ? null : (
          <section key={title} className="stack">
            <h2>{title}</h2>
            <div className="list">
              {list.map((o) => {
                const mine = live.filter((s) => s.outingId === o.id);
                const nSpecies = new Set(mine.filter((s) => s.speciesCode).map((s) => s.speciesCode)).size;
                const issues = validateChecklist(o, live, taxa);
                const errors = issues.filter((i) => i.severity === 'error').length;
                return (
                  <div key={o.id} className="row" style={{ borderBottom: '1px solid var(--line)' }}>
                    <button className="item" style={{ borderBottom: 0 }} onClick={() => setOpenId(o.id)}>
                      <span className="grow">
                        <span className="title">
                          {o.locationName || t('common.unnamedLocation')} · {dayLabel(o.startedAt, o.utcOffsetMin)}
                        </span>
                        <span className="sub" style={{ display: 'block' }}>
                          {timeOf(o.startedAt, o.utcOffsetMin)} · {t('common.species', { count: nSpecies })} · {o.protocol ? t(`protocol.${o.protocol}`) : t('checklists.noProtocol')}
                          {o.ebirdChecklistId ? ` · ${o.ebirdChecklistId}` : ''}
                          {o.id === settings?.activeOutingId ? ` · ${t('checklists.birdingOn')}` : ''}
                          {errors ? ` · ${t('checklists.toFix', { count: errors })}` : ''}
                        </span>
                      </span>
                      <span className={`pill state-${o.submission}`}>{t(`state.short.${o.submission}`)}</span>
                    </button>
                    {mine.length === 0 && (
                      <button className="btn small danger" style={{ marginRight: 10 }} onClick={() => setDeletingId(o.id)}>
                        {t('common.delete')}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )
      )}
      {deleting && <DeleteChecklist outing={deleting} birds={[]} active={deleting.id === settings?.activeOutingId} onClose={() => setDeletingId(undefined)} onDeleted={() => setDeletingId(undefined)} />}
    </div>
  );
}
