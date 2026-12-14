import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { localDateKey, currentOffsetMin } from '../core/geotime';
import { tagMarks } from '../core/tags';
import { db } from '../db';
import { addMedia, addSighting, deleteSighting, startOuting, stopOuting } from '../store';
import { AddBar } from './AddBar';
import { DaySheet } from './DaySheet';
import { useNames, useSettings, useTaxonomy } from './hooks';
import { Hint } from './Hint';
import { RegionNotice } from './RegionNotice';
import { UnusualSheet } from './UnusualSheet';
import { useRegion } from './useRegion';
import { SavedToast, type ToastState } from './SavedToast';
import { SightingSheet } from './SightingSheet';
import { TodayHeader } from './TodayHeader';
import { capturePhoto, dayLabel, timeOf } from './util';
import { useVoiceNote } from './useVoiceNote';

export function Today({ go }: { go: (tab: string) => void }) {
  const settings = useSettings();
  const names = useNames();
  const { info } = useTaxonomy();
  const [toast, setToast] = useState<ToastState>();
  const [open, setOpen] = useState<string>();
  const [asking, setAsking] = useState<string>();
  const [sheet, setSheet] = useState(false);
  const region = useRegion();

  const activeOuting = useLiveQuery(() => (settings?.activeOutingId ? db.outings.get(settings.activeOutingId) : undefined), [settings?.activeOutingId]);
  const recentRows = useLiveQuery(() => db.sightings.orderBy('observedAt').reverse().limit(400).toArray(), []);
  const tripList = useLiveQuery(async () => {
    const trip = settings?.activeTripId ? await db.trips.get(settings.activeTripId) : undefined;
    const lists = await Promise.all((trip?.countryCodes ?? []).map((c) => db.tripLists.get(c)));
    return lists.flatMap((l) => l?.codes ?? []);
  }, [settings?.activeTripId]);

  const todayKey = localDateKey(new Date().toISOString(), currentOffsetMin());
  const live = (recentRows ?? []).filter((s) => !s.deleted);
  const todays = live.filter((s) => localDateKey(s.observedAt, s.utcOffsetMin) === todayKey);
  const lastFix = live.find((s) => s.tripId === settings?.activeTripId && s.position); // newest first
  const pendingCount = live.filter((s) => !s.speciesCode).length;
  const recent = useMemo(() => {
    const seen: string[] = [];
    for (const s of live) if (s.speciesCode && !seen.includes(s.speciesCode)) seen.push(s.speciesCode);
    return seen;
  }, [live]);
  const { taxa } = useTaxonomy();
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
    const t = setTimeout(() => setToast(undefined), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const add = async (code: string) => {
    if (region.needsConfirm(code)) return setAsking(code);
    const s = await addSighting({ speciesCode: code, unusualHere: region.unusual(code) || undefined });
    if (navigator.vibrate) navigator.vibrate(30);
    setToast({ id: s.id, text: `${names.name(code)} saved · ${timeOf(s.observedAt, s.utcOffsetMin)}` });
  };

  const voice = useVoiceNote(async (blob, seconds) => {
    const s = await addSighting({});
    await addMedia(s.id, blob, 'audio', seconds);
    setToast({ id: s.id, text: `Voice note saved (${seconds}s) · identification pending` });
  });

  const photo = async () => {
    const f = await capturePhoto();
    if (!f) return;
    const s = await addSighting({});
    await addMedia(s.id, f, 'photo');
    setToast({ id: s.id, text: 'Photo saved · identification pending' });
  };

  const unknown = async () => {
    const s = await addSighting({});
    setToast({ id: s.id, text: 'Unknown bird saved · add a note now or later' });
    setOpen(s.id);
  };

  const backupDue = (settings?.entriesSinceBackup ?? 0) >= 25;

  return (
    <div className="screen has-addbar">
      {!info && (
        <button className="banner" onClick={() => go('setup')}>
          ⚠ Species names are not on this device yet. Open Setup to download them before you go offline.
        </button>
      )}
      {backupDue && (
        <button className="banner" onClick={() => go('setup')}>
          💾 {settings?.entriesSinceBackup} entries since your last backup. Tap to save a backup file.
        </button>
      )}

      <TodayHeader place={settings?.place} newest={todays[0]} />

      {lastFix && (
        <RegionNotice position={lastFix.position} what={`Your last GPS fix (${names.name(lastFix.speciesCode)}, ${timeOf(lastFix.observedAt, lastFix.utcOffsetMin)})`} onSetup={() => go('setup')} />
      )}

      <div className={`card outing-banner ${activeOuting ? 'active' : ''}`}>
        {activeOuting ? (
          <>
            <span className="rec-dot" aria-hidden />
            <div className="grow">
              <div style={{ fontWeight: 800 }}>Birding mode on</div>
              <div className="muted small">
                Since {timeOf(activeOuting.startedAt, activeOuting.utcOffsetMin)} · {live.filter((s) => s.outingId === activeOuting.id).length} entries
              </div>
            </div>
            <button className="btn primary" onClick={() => stopOuting()}>
              Turn off
            </button>
          </>
        ) : (
          <>
            <div className="grow">
              <div style={{ fontWeight: 800 }}>Birding mode off</div>
              <div className="muted small">Turn on when you start birding to record your real start time and duration. Or just add birds; they are grouped into suggested checklists later.</div>
            </div>
            <button className="btn primary" onClick={() => startOuting()}>
              Turn on
            </button>
          </>
        )}
      </div>

      <div className="btn-row">
        <button className="btn" onClick={voice.toggle} aria-pressed={voice.recording} style={voice.recording ? { borderColor: 'var(--error)', color: 'var(--error)' } : undefined}>
          <span className="ico">{voice.recording ? '■' : '🎙'}</span>
          {voice.recording ? `Stop ${voice.secs}s` : 'Voice note'}
        </button>
        <button className="btn" onClick={photo}>
          <span className="ico">📷</span>Photo
        </button>
        <button className="btn" onClick={unknown}>
          <span className="ico">?</span>Unknown bird
        </button>
      </div>

      <Hint>Voice note and Photo save now so you can name the bird later. Unknown bird saves an entry and opens it for a note.</Hint>

      {chips.length > 0 && (
        <section className="stack">
          <div className="section-title">
            <h2>Recent birds</h2>
            <span className="muted small">One tap adds</span>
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

      <section className="stack">
        <div className="section-title">
          <h2>Today</h2>
          {pendingCount > 0 && (
            <button className="pill pending" onClick={() => go('notebook')}>
              {pendingCount} to identify
            </button>
          )}
          {todays.length > 0 && (
            <button className="btn small" onClick={() => setSheet(true)}>
              Day sheet
            </button>
          )}
        </div>
        {todays.length === 0 ? (
          <div className="empty card">Nothing recorded today. Type a name below to add your first bird.</div>
        ) : (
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
                      s.countMode === 'present' ? 'X' : `${s.countMode === 'estimate' ? '~' : ''}${s.count}`,
                      s.detection === 'heard' ? 'heard' : '',
                      s.mediaIds.length ? `${s.mediaIds.length} media` : '',
                      s.positionStatus === 'ok' ? '' : s.positionStatus === 'pending' ? 'GPS…' : 'no GPS',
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

      <AddBar recent={recent} regional={tripList} onPick={add} />

      {toast && (
        <SavedToast
          toast={toast}
          onUndo={async () => {
            await deleteSighting(toast.id);
            setToast({ id: toast.id, text: 'Removed', removed: true });
            setTimeout(() => setToast(undefined), 1500);
          }}
          onDetails={() => {
            setOpen(toast.id);
            setToast(undefined);
          }}
          onKeep={() => setToast({ ...toast })}
          onHold={(hold) => setToast((t) => (t && t.id === toast.id ? { ...t, hold } : t))}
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
            setToast({ id: s.id, text: `${names.name(asking)} saved as unusual · add a note now or later` });
            setOpen(s.id);
          }}
        />
      )}
    </div>
  );
}
