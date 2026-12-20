import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db';
import { createTrip, downloadTaxonomy, endTrip, requestPersistentStorage, updateSettings } from '../store';
import { localToday, tripStatus } from '../core/home';
import { Hint } from './Hint';
import { useOnline, useSettings } from './hooks';
import { RegionKeyGuide } from './RegionKeyGuide';
import { RegionList } from './RegionList';
import { dayMonth } from './util';
import { Check } from './SetupControls';
import { copyLabel, useOfflineStatus } from './useOfflineStatus';
import { useI18n } from '../i18n';

/** eBird locales that are useful here; any other eBird locale code can be typed. */
const LOCALES = ['mi', 'es', 'fr', 'de', 'pt_BR', 'ja', 'zh', 'id', 'th'];

/** A language's name in the app's language, e.g. 'pt_BR' in English is 'Portuguese (Brazil)'. */
function languageName(code: string, lang: string): string {
  try {
    return new Intl.DisplayNames([lang], { type: 'language', languageDisplay: 'standard' }).of(code.replace('_', '-')) ?? code;
  } catch {
    return code;
  }
}

/** Everything to do before a trip: which trip is active, its regions, and the offline downloads. */
export function Trip({ back }: { back: () => void }) {
  const settings = useSettings();
  const { t, lang, locale } = useI18n();
  const online = useOnline();
  const trips = useLiveQuery(() => db.trips.toArray(), []) ?? [];
  const [locales, setLocales] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [tripName, setTripName] = useState('');
  const [tripRegions, setTripRegions] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const offline = useOfflineStatus(progress);
  const { info, copy, native, persisted, geo, swReady, protectedNow, ready } = offline;

  useEffect(() => {
    if (settings && locales.length === 0) setLocales(settings.displayLocales.filter((l) => l !== 'en'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.displayLocales.join()]);

  if (!settings) return null;
  const live = trips.filter((trip) => !trip.deleted);
  const active = live.find((trip) => trip.id === settings.activeTripId);
  const when = active ? tripStatus(active, localToday()) : undefined;
  const others = live; // every trip can be made active again
  const regions = active ? active.countryCodes : settings.home?.regions ?? [];

  const download = async () => {
    setBusy(true);
    try {
      await downloadTaxonomy(locales, setProgress);
      offline.setPersisted(await requestPersistentStorage());
    } catch (e) {
      setProgress(t('setup.downloadFailed', { error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={back}>‹ {t('tabs.today')}</button>
      <h1>{t('tabs.trip')}</h1>

      {active && (
        <section className="card stack">
          <h2>{t('trip.active.title')}</h2>
          <div>
            <strong>{active.name}</strong>
            <div className="muted small">
              {[
                when?.day && when.total ? t('trip.dayOf', { day: when.day, total: when.total }) : '',
                active.startDate && active.endDate ? `${dayMonth(active.startDate, locale)} – ${dayMonth(active.endDate, locale)}` : '',
                active.countryCodes.join(', ')
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => endTrip()}>{t('trip.end')}</button>
        </section>
      )}

      <section className="card stack">
        <h2>{t('trip.new.title')}</h2>
        <Hint>{t('trip.new.hint')}</Hint>
        <input className="text" aria-label={t('setup.trip.name')} placeholder={t('setup.trip.name.placeholder')} value={tripName} onChange={(e) => setTripName(e.target.value)} />
        <div className="row">
          <label className="field grow">
            {t('trip.from')}
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </label>
          <label className="field grow">
            {t('trip.to')}
            <input type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          </label>
        </div>
        <div style={{ fontWeight: 700 }}>{t('trip.regions')}</div>
        <RegionList codes={tripRegions} onChange={setTripRegions} />
        <Hint>{t('trip.regions.hint')}</Hint>
        <button
          className="btn primary big"
          disabled={!tripName.trim()}
          onClick={async () => {
            await createTrip(tripName.trim(), tripRegions, { startDate: startDate || undefined, endDate: endDate && endDate >= startDate ? endDate : undefined });
            setTripName('');
            setTripRegions([]);
            setStartDate('');
            setEndDate('');
          }}
        >
          {t('trip.start')}
        </button>
        {others.length > 0 && (
          <label className="field">
            {t('trip.switch')}
            <select value={settings.activeTripId ?? ''} onChange={(e) => updateSettings({ activeTripId: e.target.value || undefined })}>
              <option value="">{t('setup.trip.none')}</option>
              {others.map((trip) => (
                <option key={trip.id} value={trip.id}>
                  {trip.name} ({trip.countryCodes.join(', ')})
                </option>
              ))}
            </select>
          </label>
        )}
      </section>

      <section className="card stack">
        <h2>{t('setup.offline.title')}</h2>
        <Hint>{t('setup.offline.intro')}</Hint>
        <div className="stack">
          <div style={{ fontWeight: 700 }}>{t('setup.nameLanguages')}</div>
          <div className="row wrap">
            {LOCALES.map((code) => (
              <label key={code} className="check" style={{ minWidth: 150 }}>
                <input type="checkbox" checked={locales.includes(code)} onChange={(e) => setLocales(e.target.checked ? [...locales, code] : locales.filter((x) => x !== code))} />
                {code === 'mi' ? 'Te reo Māori' : languageName(code, lang)}
              </label>
            ))}
          </div>
          <div className="row">
            <input className="text grow" aria-label={t('setup.otherLocale')} placeholder={t('setup.otherLocale.placeholder')} value={extra} onChange={(e) => setExtra(e.target.value.trim())} />
            <button className="btn small" disabled={!extra} onClick={() => (setLocales([...new Set([...locales, extra])]), setExtra(''))}>
              {t('common.add')}
            </button>
          </div>
        </div>
        <button className="btn primary big" disabled={busy || !online} onClick={download}>
          {busy ? t('setup.downloading') : online ? (info ? t('setup.updateNames') : t('setup.downloadNames')) : t('setup.connectToDownload')}
        </button>
        {progress && <div className="small" role="status">{progress}</div>}

        <div className="stack" aria-label={t('setup.offlineCheck')}>
          <div style={{ fontWeight: 800 }}>{t('setup.offlineCheck')}</div>
          <Check ok={!!info} label={info ? t('setup.check.names', { version: info.version, count: info.count, languages: info.locales.join(', ') }) : t('setup.check.noNames')} />
          <Check ok={swReady} label={swReady ? (native ? t('setup.check.nativeOffline') : t('setup.check.swReady')) : t('setup.check.swNotReady')} />
          {native ? (
            <Check ok={protectedNow} label={copyLabel(copy, t, locale)} />
          ) : (
            <Check ok={!!persisted} label={persisted ? t('setup.check.persisted') : t('setup.check.notPersisted')} />
          )}
          <Check ok={geo === 'granted'} warnOnly label={geo === 'granted' ? t('setup.check.location') : t('setup.check.noLocation')} />
          {ready && <div className="banner info">✓ {t('setup.ready')}</div>}
        </div>
      </section>

      <details className="card">
        <summary style={{ fontWeight: 700, minHeight: 44, display: 'flex', alignItems: 'center' }}>{t('trip.regionalList')}</summary>
        <div style={{ marginTop: 12 }}>
          <RegionKeyGuide regions={regions} tripKey={active?.id ?? 'home'} />
        </div>
      </details>
    </div>
  );
}
