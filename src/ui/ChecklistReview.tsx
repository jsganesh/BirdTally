import { useState } from 'react';
import { buildLines, hasErrors, outingLocation, outingPoints, validateChecklist } from '../core/checklist';
import { formatDistance, KM_PER_MILE, localDateKey, spanKm } from '../core/geotime';
import type { Outing, Protocol, Sighting, SubmissionState } from '../core/types';
import { mergeOutings, splitOutingAt, updateOuting, updateSighting } from '../store';
import { DeleteChecklist } from './DeleteChecklist';
import { DeletedCleaner } from './DeletedCleaner';
import { Hint } from './Hint';
import { DraftField } from './DraftField';
import { EntrySheet } from './ExportPanel';
import { useNames, useSettings, useTaxonomy } from './hooks';
import { RegionNotice } from './RegionNotice';
import { SightingSheet } from './SightingSheet';
import { dayLabel, parseChecklistId, timeOf } from './util';
import { rich, useI18n, type MessageKey } from '../i18n';
import { TabLink } from './TabLink';

const STATE: Record<SubmissionState, MessageKey> = {
  draft: 'state.draft',
  ready: 'state.ready',
  exported: 'state.exported',
  submitted: 'state.submitted',
  needs_correction: 'state.needs_correction'
};
const BASIS: Record<ReturnType<typeof buildLines>[number]['countBasis'], MessageKey> = {
  'single entry': 'review.basis.single',
  'your override': 'review.basis.override',
  'largest of several entries': 'review.basis.largest',
  'present (X)': 'review.basis.present'
};

export function Review({ outing: o, sightings, outings, onBack }: { outing: Outing; sightings: Sighting[]; outings: Outing[]; onBack: () => void }) {
  const { taxa } = useTaxonomy();
  const names = useNames();
  const settings = useSettings();
  const { t } = useI18n();
  const [open, setOpen] = useState<string>();
  const [deleting, setDeleting] = useState(false);
  const [subInput, setSubInput] = useState('');
  const units = settings?.units ?? 'km';
  const mine = sightings.filter((s) => s.outingId === o.id).sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const lines = buildLines(o, sightings, taxa);
  const issues = validateChecklist(o, sightings, taxa);
  const blocked = hasErrors(issues);
  const loc = outingLocation(o, sightings);
  const span = spanKm(outingPoints(o, sightings));
  const set = (c: Partial<Outing>, content = true) => updateOuting(o.id, c, content);
  const sameDay = outings.filter((x) => x.id !== o.id && localDateKey(x.startedAt, x.utcOffsetMin) === localDateKey(o.startedAt, o.utcOffsetMin) && x.submission !== 'submitted');
  const fieldIssue = (f: string) => issues.find((i) => i.field === f);
  const distDisplay = o.distanceKm === undefined ? '' : units === 'mi' ? +(o.distanceKm / KM_PER_MILE).toFixed(2) : o.distanceKm;

  const protocols: { p: Protocol; help: string }[] = [
    { p: 'Incidental', help: t('protocol.Incidental.help') },
    { p: 'Stationary', help: t('protocol.Stationary.help') },
    { p: 'Traveling', help: t('protocol.Traveling.help') },
    { p: 'Historical', help: t('protocol.Historical.help') }
  ];

  return (
    <div className="screen">
      <div className="row">
        <button className="btn small" onClick={onBack}>‹ {t('common.back')}</button>
        <span className={`pill state-${o.submission}`}>{t(STATE[o.submission])}</span>
      </div>
      <h1>
        {dayLabel(o.startedAt, o.utcOffsetMin)} · {timeOf(o.startedAt, o.utcOffsetMin)}
      </h1>
      <div className="muted small">
        {o.origin === 'tapped' ? t('review.origin.tapped') : t('review.origin.after')}{' '}
        {loc ? t('review.location', { lat: loc.lat.toFixed(5), lng: loc.lng.toFixed(5) }) : t('review.noGps')} {span > 0 ? t('review.span', { distance: formatDistance(span, units) }) : ''}
      </div>

      <RegionNotice position={loc} tripId={o.tripId} what={t('review.thisLocation')} />

      <div className="two-col">
        <div className="stack">
          <label className="field">
            {t('review.locationName')}
            <DraftField stored={o.locationName ?? ''} placeholder={t('review.locationName.placeholder')} onSave={(v) => set({ locationName: v || undefined })} />
          </label>
          <div className="row">
            <label className="field grow">
              {t('review.country')}
              <DraftField stored={o.countryCode ?? ''} maxLength={2} placeholder="NZ" onSave={(v) => set({ countryCode: v.toUpperCase() || undefined })} />
            </label>
            <label className="field grow">
              {t('review.state')}
              <DraftField stored={o.stateCode ?? ''} maxLength={3} placeholder="AUK" onSave={(v) => set({ stateCode: v.toUpperCase() || undefined })} />
            </label>
          </div>

          <fieldset className="card stack" style={{ margin: 0 }}>
            <legend style={{ fontWeight: 800 }}>{t('review.protocol')}</legend>
            {protocols.map(({ p, help }) => (
              <label key={p} className="check" style={{ alignItems: 'flex-start' }}>
                <input type="radio" name="protocol" aria-label={t(`protocol.${p}`)} style={{ width: 24, height: 24, flex: 'none' }} checked={o.protocol === p} onChange={() => set({ protocol: p, allReported: p === 'Incidental' ? 'no' : o.allReported })} />
                <span>
                  {t(`protocol.${p}`)}
                  <span className="sub muted small" style={{ display: 'block', fontWeight: 400 }}>{help}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {(o.protocol === 'Stationary' || o.protocol === 'Traveling') && (
            <div className="row wrap">
              <label className="field grow">
                {t('review.duration')}
                <DraftField inputMode="numeric" stored={String(o.durationMin ?? '')} onSave={(v) => set({ durationMin: parseInt(v, 10) || undefined })} />
              </label>
              {o.protocol === 'Traveling' && (
                <label className="field grow">
                  {t('review.distance', { units })}
                  <DraftField
                    inputMode="decimal"
                    stored={String(distDisplay)}
                    placeholder={span ? t('review.atLeast', { distance: formatDistance(span, units) }) : ''}
                    onSave={(text) => {
                      const v = parseFloat(text);
                      set({ distanceKm: Number.isFinite(v) && v > 0 ? (units === 'mi' ? v * KM_PER_MILE : v) : undefined });
                    }}
                  />
                </label>
              )}
              <label className="field" style={{ width: 120 }}>
                {t('review.observers')}
                <DraftField inputMode="numeric" stored={String(o.observers ?? 1)} onSave={(v) => set({ observers: parseInt(v, 10) || 1 })} />
              </label>
            </div>
          )}
          {fieldIssue('durationMin') && <div className="issue error">{t(fieldIssue('durationMin')!.key, fieldIssue('durationMin')!.vars)}</div>}

          {o.protocol && o.protocol !== 'Incidental' && (
            <div className="card stack">
              <div style={{ fontWeight: 800 }}>{t('review.complete.question')}</div>
              <Hint>{t('review.complete.help')}</Hint>
              <div className="seg">
                <button aria-pressed={o.allReported === 'yes'} onClick={() => set({ allReported: 'yes' })}>{t('review.complete.yes')}</button>
                <button aria-pressed={o.allReported === 'no'} onClick={() => set({ allReported: 'no' })}>{t('review.complete.no')}</button>
              </div>
            </div>
          )}

          <label className="field">
            {t('review.comments')}
            <DraftField multiline stored={o.comments ?? ''} onSave={(v) => set({ comments: v || undefined })} />
          </label>
        </div>

        <div className="stack">
          <h2>{t('review.species', { count: lines.length })}</h2>
          {lines.length === 0 && <div className="empty card">{t('review.noSpecies')}</div>}
          <div className="list">
            {lines.map((l) => (
              <div key={l.speciesCode} className="item" style={{ flexWrap: 'wrap' }}>
                <span className="grow">
                  <span className="title">{l.taxon?.en ?? l.speciesCode}</span>
                  <span className="sub" style={{ display: 'block' }}>
                    {t('common.entries', { count: l.sightingIds.length })} · {t('review.countBasis', { basis: t(BASIS[l.countBasis]) })}
                    {l.comments ? ` · ${l.comments}` : ''}
                  </span>
                </span>
                <DraftField
                  aria-label={t('review.countFor', { name: l.taxon?.en ?? l.speciesCode })}
                  className="text"
                  style={{ width: 84, textAlign: 'center', fontWeight: 800 }}
                  stored={String(l.count)}
                  onSave={(text) => {
                    const v = text.trim().toUpperCase();
                    const next = { ...o.countOverrides };
                    if (v === '' || v === String(l.count)) return;
                    if (v === 'X') next[l.speciesCode] = 'X';
                    else if (/^\d+$/.test(v)) next[l.speciesCode] = parseInt(v, 10);
                    else return;
                    set({ countOverrides: next });
                  }}
                />
              </div>
            ))}
          </div>
          <Hint>{t('review.countHelp')}</Hint>

          <h2>{t('review.entries', { count: mine.length })}</h2>
          <Hint>{rich(t, mine.length > 1 ? 'review.entries.hint' : 'review.entries.hint.remove', { myBirds: <TabLink tab="notebook">{t('tabs.notebook')}</TabLink> })}</Hint>
          <div className="list">
            {mine.map((s, i) => (
              <div key={s.id} className="row" style={{ borderBottom: '1px solid var(--line)' }}>
                <button className={`item ${s.speciesCode ? '' : 'pending'}`} style={{ borderBottom: 0 }} onClick={() => setOpen(s.id)}>
                  <span className="time">{timeOf(s.observedAt, s.utcOffsetMin)}</span>
                  <span className="grow">
                    <span className="title">{names.name(s.speciesCode)}</span>
                    <span className="sub" style={{ display: 'block' }}>
                      {s.countMode === 'present' ? 'X' : `${s.countMode === 'estimate' ? '~' : ''}${s.count}`}
                      {s.position ? '' : ` · ${t('review.entryNoGps')}`}
                    </span>
                  </span>
                </button>
                {i > 0 && (
                  <button className="btn small" style={{ marginRight: 6, padding: '0 10px' }} aria-label={t('review.split.label')} title={t('review.split.title')} onClick={() => confirm(t('review.split.confirm')) && splitOutingAt(o.id, s.id)}>
                    {t('review.split')}
                  </button>
                )}
                <button className="btn small" style={{ marginRight: 10, padding: '0 10px' }} aria-label={t('review.remove.label')} title={t('review.remove.title')} onClick={() => updateSighting(s.id, { outingId: null })}>
                  {t('common.remove')}
                </button>
              </div>
            ))}
          </div>
          {sameDay.length > 0 && (
            <div className="card stack">
              <div className="small muted">{t('review.merge.intro')}</div>
              {sameDay.map((x) => (
                <button key={x.id} className="btn small" onClick={() => confirm(t('review.merge.confirm')) && mergeOutings(o.id, x.id)}>
                  {t('review.merge', { time: timeOf(x.startedAt, x.utcOffsetMin), place: x.locationName ?? '' })}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <section className="stack">
        <h2>{t('review.checks')}</h2>
        {issues.length === 0 && <div className="issue warning" style={{ background: 'var(--accent-soft)', color: 'var(--text)' }}>✓ {t('review.noProblems')}</div>}
        {issues.map((i, k) => (
          <div key={k} className={`issue ${i.severity}`}>
            {i.severity === 'error' ? '✕' : '⚠'} {t(i.key, i.vars)}
          </div>
        ))}
      </section>

      <section className="card stack">
        <h2>{t('review.status')}</h2>
        {o.submission === 'draft' || o.submission === 'needs_correction' ? (
          <>
            <button className="btn primary" disabled={blocked} onClick={() => set({ submission: 'ready' }, false)}>
              {blocked ? t('review.fixFirst') : t('review.markReady')}
            </button>
            <Hint>{t('review.markReady.hint')}</Hint>
          </>
        ) : o.submission === 'ready' ? (
          <Hint>{rich(t, 'review.readyHelp', { checklists: <TabLink tab="checklists" onGo={onBack}>{t('tabs.checklists')}</TabLink> })}</Hint>
        ) : null}
        {(o.submission === 'exported' || o.submission === 'ready' || o.submission === 'submitted') && (
          <>
            <label className="field">
              {t('review.checklistId')}
              <input placeholder="https://ebird.org/checklist/S123456789" value={subInput || o.ebirdChecklistId || ''} onChange={(e) => setSubInput(e.target.value)} />
            </label>
            <div className="row wrap">
              <button
                className="btn primary small"
                onClick={() => {
                  const id = parseChecklistId(subInput || o.ebirdChecklistId || '');
                  if (!id) return alert(t('review.badId'));
                  set({ ebirdChecklistId: id, submission: 'submitted' }, false);
                }}
              >
                {t('review.confirmSubmitted')}
              </button>
              {o.ebirdChecklistId && (
                <a className="btn small" href={`https://ebird.org/checklist/${o.ebirdChecklistId}`} target="_blank" rel="noreferrer">
                  {t('review.openInEbird')}
                </a>
              )}
              {o.submission !== 'submitted' && (
                <button className="btn small" onClick={() => set({ submission: 'needs_correction' }, false)}>
                  {t('state.needs_correction')}
                </button>
              )}
            </div>
            <Hint>{t('review.needsCorrection.hint')}</Hint>
          </>
        )}
        {o.submission === 'submitted' && <DeletedCleaner nudge />}
        <EntrySheet outing={o} sightings={sightings} />
      </section>
      <button className="btn danger" onClick={() => setDeleting(true)}>{t('review.delete')}</button>
      {open && <SightingSheet id={open} onClose={() => setOpen(undefined)} />}
      {deleting && <DeleteChecklist outing={o} birds={mine} active={o.id === settings?.activeOutingId} onClose={() => setDeleting(false)} onDeleted={onBack} />}
    </div>
  );
}

/** Compact view for typing a checklist into eBird Mobile or ebird.org/submit by hand. */
