import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { cleanPlace } from '../core/place';
import type { CountMode, Detection, Sighting } from '../core/types';
import { db } from '../db';
import { addMedia, deleteSighting, restoreSighting, updateSighting } from '../store';
import { Dialog } from './Dialog';
import { Hint } from './Hint';
import { TagRow } from './TagRow';
import { DraftField } from './DraftField';
import { useNames } from './hooks';
import { VoiceRecorder } from './recorder';
import { UnusualSheet } from './UnusualSheet';
import { useRegion } from './useRegion';
import { foldedLabel, useSpeciesSearch } from './useSpeciesSearch';
import { useVoiceNote } from './useVoiceNote';
import { capturePhoto, dayLabel, timeOf } from './util';
import { useI18n } from '../i18n';

function MediaView({ id, alt }: { id: string; alt: string }) {
  const rec = useLiveQuery(() => Promise.all([db.media.get(id), db.mediaBlobs.get(id)]), [id]);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!rec?.[1]) return;
    const u = URL.createObjectURL(rec[1].blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [rec]);
  if (!rec?.[0] || !url) return null;
  return rec[0].kind === 'audio' ? <audio controls src={url} /> : <img src={url} alt={alt} />;
}

export function SightingSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const s = useLiveQuery(() => db.sightings.get(id), [id]);
  const names = useNames();
  const { t, locale } = useI18n();
  const [changing, setChanging] = useState(false);
  const [q, setQ] = useState('');
  const [asking, setAsking] = useState<string>();
  const region = useRegion();
  const voice = useVoiceNote(async (blob, seconds) => {
    await addMedia(id, blob, 'audio', seconds);
  });
  const { hits, hidden, showFolded } = useSpeciesSearch(q, 8);

  if (!s) return null;
  const set = (c: Partial<Sighting>) => updateSighting(s.id, c);
  const identify = async (code: string, unusual: boolean) => {
    await set({ speciesCode: code, unusualHere: unusual || undefined });
    setAsking(undefined);
    setChanging(false);
    setQ('');
  };
  const pending = !s.speciesCode;

  // A deleted entry offers only Restore, so it can't be deleted twice or edited unseen.
  if (s.deleted)
    return (
      <Dialog label={t('sighting.label')} onClose={onClose}>
        <div className="sheet-head">
          <h2 className="grow">{names.name(s.speciesCode)}</h2>
          <button className="btn small" onClick={onClose}>{t('common.close')}</button>
        </div>
        <div className="issue warning">{t('sighting.deleted')}</div>
        <button className="btn primary" onClick={() => restoreSighting(s.id)}>{t('common.restore')}</button>
      </Dialog>
    );

  return (
    <Dialog label={t('sighting.label')} onClose={onClose}>
      <div className="sheet-head">
        <div className="grow">
          <h2 style={{ color: pending ? 'var(--pending)' : undefined }}>{names.name(s.speciesCode)}</h2>
          <div className="muted small">
            {[names.alt(s.speciesCode), names.sci(s.speciesCode)].filter(Boolean).join(' · ')}
          </div>
        </div>
        <button className="btn small danger" onClick={() => deleteSighting(s.id)}>{t('common.delete')}</button>
        <button className="btn small" onClick={onClose}>{t('common.done')}</button>
      </div>

      <div className="muted small">
        {dayLabel(s.observedAt, s.utcOffsetMin)} {timeOf(s.observedAt, s.utcOffsetMin)} ({s.tz}) ·{' '}
        {s.position
          ? `GPS ${s.position.lat.toFixed(5)}, ${s.position.lng.toFixed(5)}${s.position.accuracyM ? ` ±${s.position.accuracyM} m` : ''}`
          : s.positionStatus === 'pending'
            ? t('sighting.gpsPending')
            : s.positionStatus === 'denied'
              ? t('sighting.gpsDenied')
              : t('sighting.gpsNoFix')}
      </div>

      {changing || pending ? (
        <div className="stack">
          <label className="field">
            {pending ? t('sighting.identify') : t('sighting.change')}
            <input autoFocus={changing} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('sighting.nameOrCode')} autoComplete="off" autoCapitalize="none" />
          </label>
          {hits.length > 0 && (
            <div className="list">
              {hits.map((h) => (
                <button
                  key={h.taxon.code}
                  className="item"
                  onClick={() => (region.needsConfirm(h.taxon.code) ? setAsking(h.taxon.code) : identify(h.taxon.code, region.unusual(h.taxon.code)))}
                >
                  <span className="grow">
                    <span className="title">{h.taxon.en}</span>
                    <span className="sub" style={{ display: 'block' }}>{region.unusual(h.taxon.code) ? `${t('sighting.unusualHere')} · ` : ''}{h.taxon.sci}</span>
                  </span>
                </button>
              ))}
              {hidden > 0 && (
                <button className="item" onClick={showFolded}>
                  <span className="sub">{foldedLabel(hidden, t)}</span>
                </button>
              )}
            </div>
          )}
          {changing && <button className="btn small" onClick={() => setChanging(false)}>{t('common.cancel')}</button>}
        </div>
      ) : (
        <div className="stack">
          <div className="row wrap">
            <button className="btn small" onClick={() => setChanging(true)}>{t('sighting.change')}</button>
            <button className="btn small" onClick={() => set({ speciesCode: undefined, unusualHere: undefined })}>{t('sighting.markPending')}</button>
          </div>
          <Hint>{t('sighting.markPending.hint')}</Hint>
        </div>
      )}

      <div className="stack">
        <TagRow id={s.id} tags={s.tags} />
        <Hint>{t('sighting.tags.hint')}</Hint>
      </div>

      <div className="stack">
        <div className="seg" role="group" aria-label={t('count.count')}>
          {(['present', 'estimate', 'exact'] as CountMode[]).map((m) => (
            <button
              key={m}
              aria-pressed={s.countMode === m}
              onClick={() => set({ countMode: m, count: m === 'present' ? undefined : (s.count ?? 1) })}
            >
              {m === 'present' ? t('sighting.present') : m === 'estimate' ? t('sighting.about') : t('sighting.exactly')}
            </button>
          ))}
        </div>
        <Hint>{t('sighting.present.hint')}</Hint>
        {s.countMode !== 'present' && (
          <div className="stepper">
            <button aria-label={t('count.fewer')} onClick={() => set({ count: Math.max(1, (s.count ?? 1) - 1) })}>−</button>
            <DraftField
              aria-label={t('count.count')}
              inputMode="numeric"
              stored={String(s.count ?? '')}
              onSave={(text) => {
                const v = parseInt(text, 10);
                set({ count: Number.isFinite(v) && v > 0 ? v : undefined });
              }}
            />
            <button aria-label={t('count.more')} onClick={() => set({ count: (s.count ?? 0) + 1 })}>+</button>
            <button className="btn small" onClick={() => set({ count: (s.count ?? 0) + 10 })}>+10</button>
          </div>
        )}
        <div className="seg" role="group" aria-label={t('sighting.detection')}>
          {(['seen', 'heard', 'both'] as Detection[]).map((d) => (
            <button key={d} aria-pressed={s.detection === d} onClick={() => set({ detection: d })}>
              {d === 'seen' ? t('sighting.seen') : d === 'heard' ? t('sighting.heard') : t('sighting.both')}
            </button>
          ))}
        </div>
      </div>

      <label className="field">
        {t('sighting.note')}
        <DraftField multiline stored={s.note ?? ''} onSave={(v) => set({ note: v || undefined })} />
      </label>
      <label className="field">
        {t('sighting.place')}
        <DraftField stored={s.place ?? ''} placeholder={t('sighting.place.placeholder')} onSave={(v) => set({ place: cleanPlace(v) })} />
      </label>
      <label className="field">
        {t('sighting.merlin')}
        <DraftField stored={s.merlinSuggestion ?? ''} onSave={(v) => set({ merlinSuggestion: v || undefined })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={!!s.possibleCaptive} onChange={(e) => set({ possibleCaptive: e.target.checked })} />
        {t('sighting.captive')}
      </label>

      {s.mediaIds.length > 0 && (
        <div className="stack thumbs">
          {s.mediaIds.map((m) => (
            <MediaView key={m} id={m} alt={t('sighting.photo')} />
          ))}
        </div>
      )}
      <div className="row wrap">
        {VoiceRecorder.supported() && (
          <button className="btn small" onClick={voice.toggle}>
            {voice.recording ? `■ ${t('sighting.stopRecording')}` : `🎙 ${t('sighting.addVoice')}`}
          </button>
        )}
        <button
          className="btn small"
          onClick={async () => {
            const f = await capturePhoto();
            if (f) await addMedia(s.id, f, 'photo');
          }}
        >
          📷 {t('sighting.addPhoto')}
        </button>
      </div>

      {s.idHistory.length > 1 && (
        <details>
          <summary className="small">{t('sighting.idHistory', { count: s.idHistory.length })}</summary>
          <ul className="small">
            {s.idHistory.map((h, i) => (
              <li key={i}>
                {new Date(h.at).toLocaleString(locale)}: {names.name(h.speciesCode)}
              </li>
            ))}
          </ul>
        </details>
      )}
      {asking && <UnusualSheet name={names.name(asking)} regions={region.label} onCancel={() => setAsking(undefined)} onRecord={() => identify(asking, true)} />}
    </Dialog>
  );
}
