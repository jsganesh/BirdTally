import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { localDateKey, currentOffsetMin } from '../core/geotime';
import { tagMarks } from '../core/tags';
import { db } from '../db';
import { addMedia, addSighting, deleteSighting, startOuting, stopOuting, updateSighting } from '../store';
import { AddBar } from './AddBar';
import { DaySheet } from './DaySheet';
import { Hint } from './Hint';
import { useNames, useSettings, useTaxonomy } from './hooks';
import { RegionNotice } from './RegionNotice';
import { UnusualSheet } from './UnusualSheet';
import { useRegion } from './useRegion';
import { SavedToast, type ToastState } from './SavedToast';
import { SightingSheet } from './SightingSheet';
import { TodayHeader } from './TodayHeader';
import { TripLine } from './TripLine';
import { TripSuggestion } from './TripSuggestion';
import { capturePhoto, dayLabel, timeOf } from './util';
import { useVoiceNote } from './useVoiceNote';
import { useI18n } from '../i18n';
import { Icon } from './Icon';

export function Today({ go }: { go: (tab: string) => void }) {
  const settings = useSettings();
  const names = useNames();
  const { t } = useI18n();
  const [toast, setToast] = useState<ToastState>();
  const [open, setOpen] = useState<string>();
  const [asking, setAsking] = useState<string>();
  const [sheet, setSheet] = useState(false);
  const region = useRegion();
  const { info, taxa, loading } = useTaxonomy();

  const activeOuting = useLiveQuery(() => (settings?.activeOutingId ? db.outings.get(settings.activeOutingId) : undefined), [settings?.activeOutingId]);
  const recentRows = useLiveQuery(() => db.sightings.orderBy('observedAt').reverse().limit(400).toArray(), []);
  const tripList = useLiveQuery(async () => {
    const trip = settings?.activeTripId ? await db.trips.get(settings.activeTripId) : undefined;
    const lists = await Promise.all((trip ? trip.countryCodes : settings?.home?.regions ?? []).map((c) => db.tripLists.get(c)));
    return lists.flatMap((l) => l?.codes ?? []);
  }, [settings?.activeTripId, settings?.home?.regions.join()]);

  const todayKey = localDateKey(new Date().toISOString(), currentOffsetMin());
  const live = (recentRows ?? []).filter((s) => !s.deleted);
  const todays = live.filter((s) => localDateKey(s.observedAt, s.utcOffsetMin) === todayKey);
  const lastFix = settings?.activeTripId ? live.find((s) => s.tripId === settings.activeTripId && s.position) : undefined; // newest first
  const homeFix = live.find((s) => s.position); // newest entry with a position
  const pendingCount = live.filter((s) => !s.speciesCode).length;
  const recent = useMemo(() => {
    const seen: string[] = [];
    for (const s of live) if (s.speciesCode && !seen.includes(s.speciesCode)) seen.push(s.speciesCode);
    return seen;
  }, [live]);
  const chips = useMemo(() => {
    const out = recent.slice(0, 12);
    // Fill remaining slots from the downloaded trip list (needs the user's own eBird key).
    for (const c of tripList ?? []) {
      if (out.length >= 12) break;
      if (!out.includes(c) && taxa.has(c)) out.push(c);
    }
    return out;
  }, [recent, tripList, taxa]);

  useEffect(() => {
    if (!toast || toast.hold) return;
    const timer = setTimeout(() => setToast(undefined), toast.offerBirding ? 9000 : 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  const add = async (code: string) => {
    if (region.needsConfirm(code)) return setAsking(code);
    const first = !activeOuting && todays.length === 0;
    const s = await addSighting({ speciesCode: code, unusualHere: region.unusual(code) || undefined });
    if (navigator.vibrate) navigator.vibrate(30);
    setToast({ id: s.id, text: t('today.saved', { name: names.name(code), time: timeOf(s.observedAt, s.utcOffsetMin) }), offerBirding: first || undefined });
  };

  const voice = useVoiceNote(async (blob, seconds) => {
    const s = await addSighting({});
    await addMedia(s.id, blob, 'audio', seconds);
    setToast({ id: s.id, text: t('today.voiceSaved', { seconds }) });
  });

  const photo = async () => {
    const f = await capturePhoto();
    if (!f) return;
    const s = await addSighting({});
    await addMedia(s.id, f, 'photo');
    setToast({ id: s.id, text: t('today.photoSaved') });
  };

  const unknown = async () => {
    const s = await addSighting({});
    setToast({ id: s.id, text: t('today.unknownSaved') });
    setOpen(s.id);
  };

  const backupDue = (settings?.entriesSinceBackup ?? 0) >= 25;

  return (
    <div className="screen">
      {!loading && !info && (
        <button className="banner" onClick={() => go('offline')}>
          ⚠ {t('today.noNames')}
        </button>
      )}
      <TripLine go={go} />
      <TripSuggestion go={go} newest={homeFix} />
      {backupDue && (
        <button className="banner" onClick={() => go('setup')}>
          💾 {t('today.backupDue', { count: settings?.entriesSinceBackup ?? 0 })}
        </button>
      )}

      <TodayHeader place={settings?.place} newest={todays[0]} />

      {lastFix && (
        <RegionNotice position={lastFix.position} what={t('today.lastFix', { name: names.name(lastFix.speciesCode), time: timeOf(lastFix.observedAt, lastFix.utcOffsetMin) })} onSetup={() => go('trip')} />
      )}

      <div className={`card outing-banner ${activeOuting ? 'active' : ''}`}>
        {activeOuting ? (
          <>
            <span className="rec-dot" aria-hidden />
            <div className="grow">
              <div style={{ fontWeight: 800 }}>{t('today.birdingOn')}</div>
              <div className="muted small">
                {t('today.since', { time: timeOf(activeOuting.startedAt, activeOuting.utcOffsetMin) })} · {t('common.entries', { count: live.filter((s) => s.outingId === activeOuting.id).length })}
              </div>
            </div>
            <button className="btn primary" onClick={() => stopOuting()}>
              {t('today.turnOff')}
            </button>
          </>
        ) : (
          <>
            <div className="grow">
              <div style={{ fontWeight: 800 }}>{t('today.birdingOff')}</div>
              <Hint>{t('today.birdingOff.help')}</Hint>
            </div>
            <button className="btn primary" onClick={() => startOuting()}>
              {t('today.turnOn')}
            </button>
          </>
        )}
      </div>

      <AddBar recent={recent} regional={tripList} onPick={add} />

      <div className="btn-row">
        <button className="btn" onClick={voice.toggle} aria-pressed={voice.recording} style={voice.recording ? { borderColor: 'var(--error)', color: 'var(--error)' } : undefined}>
          <span className="ico"><Icon name={voice.recording ? 'stop' : 'mic'} /></span>
          {voice.recording ? t('today.stopVoice', { seconds: voice.secs }) : t('today.voice')}
        </button>
        <button className="btn" onClick={photo}>
          <span className="ico"><Icon name="camera" /></span>{t('today.photo')}
        </button>
        <button className="btn" onClick={unknown}>
          <span className="ico"><Icon name="unknown" /></span>{t('today.unknown')}
        </button>
      </div>


      {chips.length > 0 && (
        <section className="stack">
          <div className="section-title">
            <h2>{t('today.recent')}</h2>
          </div>
          <div className="chips">
            {chips.map((c) => (
              <button key={c} className="chip" onClick={() => add(c)}>
                {names.name(c)}
                {names.alt(c) && <span className="alt">{names.alt(c)}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      {(todays.length > 0 || pendingCount > 0) && (
      <section className="stack">
        <div className="section-title">
          <h2>{t('tabs.today')}</h2>
          {pendingCount > 0 && (
            <button className="pill pending" onClick={() => go('notebook')}>
              {t('today.toIdentify', { count: pendingCount })}
            </button>
          )}
          {todays.length > 0 && (
            <button className="btn small" onClick={() => setSheet(true)}>
              {t('daySheet.title')}
            </button>
          )}
        </div>
        {todays.length > 0 && (
          <div className="list">
            {todays.slice(0, 30).map((s) => (
              <button key={s.id} className={`item ${s.speciesCode ? '' : 'pending'}`} onClick={() => setOpen(s.id)}>
                <span className="time">{timeOf(s.observedAt, s.utcOffsetMin)}</span>
                <span className="grow">
                  <span className="title">
                    {names.name(s.speciesCode)}
                    {s.tags?.length ? <span className="marks">{tagMarks(s.tags)}</span> : null}
                  </span>
                  <span className="sub" style={{ display: 'block' }}>
                    {[
                      s.countMode === 'present' ? t('count.notCounted') : `${s.countMode === 'estimate' ? '~' : ''}${s.count}`,
                      s.detection === 'heard' ? t('today.heard') : '',
                      s.mediaIds.length ? t('today.media', { count: s.mediaIds.length }) : '',
                      s.positionStatus === 'ok' ? '' : s.positionStatus === 'pending' ? 'GPS…' : t('review.entryNoGps'),
                      s.note ?? ''
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      )}

      {toast && (
        <SavedToast
          toast={toast}
          onUndo={async () => {
            await deleteSighting(toast.id);
            setToast({ id: toast.id, text: t('today.removed'), removed: true });
            setTimeout(() => setToast(undefined), 1500);
          }}
          onDetails={() => {
            setOpen(toast.id);
            setToast(undefined);
          }}
          onBirding={async () => {
            const s = await db.sightings.get(toast.id);
            setToast(undefined);
            if (!s) return;
            const o = await startOuting({ at: s.observedAt, position: s.position });
            await updateSighting(s.id, { outingId: o.id });
          }}
          onKeep={() => setToast({ ...toast })}
          onHold={(hold) => setToast((cur) => (cur && cur.id === toast.id ? { ...cur, hold } : cur))}
        />
      )}
      {sheet && <DaySheet dayKey={todayKey} title={dayLabel(new Date().toISOString(), currentOffsetMin())} onClose={() => setSheet(false)} />}
      {open && <SightingSheet id={open} onClose={() => setOpen(undefined)} />}
      {asking && (
        <UnusualSheet
          name={names.name(asking)}
          regions={region.label}
          onCancel={() => setAsking(undefined)}
          onRecord={async () => {
            const s = await addSighting({ speciesCode: asking, unusualHere: true });
            setAsking(undefined);
            setToast({ id: s.id, text: t('today.unusualSaved', { name: names.name(asking) }) });
            setOpen(s.id);
          }}
        />
      )}
    </div>
  );
}
