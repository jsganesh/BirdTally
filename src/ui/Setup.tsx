import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db';
import {
  buildBackup,
  createTrip,
  downloadTaxonomy,
  importFile,
  locationPermission,
  markBackedUp,
  MAX_IMPORT_BYTES,
  requestPersistentStorage,
  updateSettings,
  type ImportSummary
} from '../store';
import { hintsOn } from '../core/hints';
import { spellingOf } from '../core/spelling';
import { addRegionCode } from '../core/region';
import { useOnline, useSettings, useTaxonomy } from './hooks';
import { AppLanguage } from './AppLanguage';
import { Conflicts } from './Conflicts';
import { DraftField } from './DraftField';
import { HistoryCard } from './HistoryCard';
import { RegionKeyGuide } from './RegionKeyGuide';
import { RegionPicker } from './RegionPicker';
import { Check } from './SetupControls';
import { useCopyStatus } from './NativeBanners';
import { importSummaryText, pickFile, saveFile, sha256, stamp } from './util';
import { useI18n, type T } from '../i18n';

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

export function Setup() {
  const settings = useSettings();
  const { t, lang, locale } = useI18n();
  const online = useOnline();
  const { info } = useTaxonomy();
  const trips = useLiveQuery(() => db.trips.toArray(), []) ?? [];
  const [locales, setLocales] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const [persisted, setPersisted] = useState<boolean>();
  const [geo, setGeo] = useState<string>('unknown');
  const [swReady, setSwReady] = useState(false);
  const native = Capacitor.isNativePlatform();
  const copy = useCopyStatus();
  const [tripName, setTripName] = useState('');
  const [tripCountries, setTripCountries] = useState('');
  const [importMsg, setImportMsg] = useState<string>();

  useEffect(() => {
    if (settings && locales.length === 0) setLocales(settings.displayLocales.filter((l) => l !== 'en'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.displayLocales.join()]);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(false));
    void locationPermission().then(setGeo);
    // The iOS app carries its own files, so it needs no service worker to work offline.
    if (native) setSwReady(true);
    else navigator.serviceWorker?.getRegistration().then((r) => setSwReady(!!r?.active));
  }, [progress]);

  if (!settings) return null;
  const spelling = spellingOf(settings.spelling, navigator.language);

  const download = async () => {
    setBusy(true);
    try {
      await downloadTaxonomy(locales, setProgress);
      setPersisted(await requestPersistentStorage());
    } catch (e) {
      setProgress(t('setup.downloadFailed', { error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };

  const backup = async (kind: 'backup' | 'trip') => {
    const data = await buildBackup(kind);
    const text = JSON.stringify(data);
    const name = `birdtally-${kind}-${settings.deviceName.replace(/\W+/g, '')}-${stamp()}.json`;
    try {
      await saveFile(name, text, 'application/json');
      if (kind === 'backup') await markBackedUp();
      setImportMsg(t('setup.saved', { name, size: (text.length / 1024 / 1024).toFixed(2), sha: (await sha256(text)).slice(0, 10) }));
    } catch {
      /* share cancelled */
    }
  };

  const doImport = async () => {
    const f = await pickFile('application/json,.json');
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) return setImportMsg(t('setup.importTooBig', { size: Math.round(f.size / 1e6), limit: MAX_IMPORT_BYTES / 1e6 }));
    try {
      const r: ImportSummary = await importFile(await f.text());
      setImportMsg(importSummaryText(r));
    } catch (e) {
      setImportMsg(t('setup.importFailed', { error: (e as Error).message }));
    }
  };

  // In the iOS app the automatic copy in Files is what protects the notebook; the web view's own flag is not.
  const protectedNow = native ? !copy.error && !copy.offer : (persisted ?? false);
  const ready = !!info && protectedNow;

  return (
    <div className="screen">
      <h1>{t('tabs.setup')}</h1>

      <section className="card stack">
        <h2>{t('setup.offline.title')}</h2>
        <p className="muted small" style={{ margin: 0 }}>
          {t('setup.offline.intro')}
        </p>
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

      <section className="card stack">
        <h2>{t('setup.trip.title')}</h2>
        <p className="muted small" style={{ margin: 0 }}>
          {t('setup.trip.intro')}
        </p>
        {trips.length > 0 && (
          <label className="field">
            {t('setup.trip.active')}
            <select value={settings.activeTripId ?? ''} onChange={(e) => updateSettings({ activeTripId: e.target.value || undefined })}>
              <option value="">{t('setup.trip.none')}</option>
              {trips
                .filter((trip) => !trip.deleted)
                .map((trip) => (
                  <option key={trip.id} value={trip.id}>
                    {trip.name} ({trip.countryCodes.join(', ')})
                  </option>
                ))}
            </select>
          </label>
        )}
        <RegionPicker onAdd={(code) => setTripCountries(addRegionCode(tripCountries, code))} />
        <div className="row wrap">
          <input className="text" style={{ flex: '1 1 100%' }} aria-label={t('setup.trip.name')} placeholder={t('setup.trip.name.placeholder')} value={tripName} onChange={(e) => setTripName(e.target.value)} />
          <input className="text grow" aria-label={t('setup.trip.regions')} placeholder={t('setup.trip.regions.placeholder')} value={tripCountries} onChange={(e) => setTripCountries(e.target.value)} />
          <button
            className="btn small"
            disabled={!tripName.trim()}
            onClick={async () => {
              await createTrip(
                tripName.trim(),
                tripCountries
                  .split(/[ ,]+/)
                  .map((c) => c.trim().toUpperCase())
                  .filter((c) => /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/.test(c))
              );
              setTripName('');
              setTripCountries('');
            }}
          >
            {t('setup.trip.create')}
          </button>
        </div>
        <RegionKeyGuide trips={trips} />
      </section>

      <section className="card stack">
        <h2>{t('setup.backup.title')}</h2>
        <p className="muted small" style={{ margin: 0 }}>
          {t('setup.backup.intro')}
        </p>
        <p className="muted small" style={{ margin: 0 }}>
          {t('setup.backup.private')}
        </p>
        <div className="muted small">
          {t('setup.backup.last', { when: settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString(locale) : t('setup.backup.never'), count: settings.entriesSinceBackup })}
        </div>
        {native && (
          <div className="muted small">
            {copyLabel(copy, t, locale)}. {t('setup.backup.autoCopy')}
          </div>
        )}
        <div className="row wrap">
          <button className="btn primary" onClick={() => backup('backup')}>{t('setup.backup.save')}</button>
          {settings.activeTripId && <button className="btn" onClick={() => backup('trip')}>{t('setup.backup.saveTrip')}</button>}
          <button className="btn" onClick={doImport}>{t('setup.backup.import')}</button>
        </div>
        {importMsg && <div className="small" role="status">{importMsg}</div>}
        <Conflicts />
      </section>

      <HistoryCard />

      <section className="card stack">
        <h2>{t('setup.prefs.title')}</h2>
        <label className="field">
          {t('setup.prefs.deviceName')}
          <DraftField stored={settings.deviceName} onSave={(v) => updateSettings({ deviceName: v || 'Device' })} />
        </label>
        <AppLanguage choice={settings.appLanguage} />
        <div className="stack">
          <div style={{ fontWeight: 700 }}>{t('setup.prefs.units')}</div>
          <div className="seg">
            <button aria-pressed={settings.units === 'km'} onClick={() => updateSettings({ units: 'km' })}>{t('setup.prefs.km')}</button>
            <button aria-pressed={settings.units === 'mi'} onClick={() => updateSettings({ units: 'mi' })}>{t('setup.prefs.mi')}</button>
          </div>
          <div className="muted small">{t('setup.prefs.unitsHelp')}</div>
        </div>
        <div className="stack">
          <div style={{ fontWeight: 700 }}>{t('setup.prefs.appearance')}</div>
          <div className="seg">
            {(['auto', 'light', 'dark'] as const).map((theme) => (
              <button key={theme} aria-pressed={settings.theme === theme} onClick={() => updateSettings({ theme })}>
                {theme === 'auto' ? t('setup.prefs.themeAuto') : theme === 'light' ? t('setup.prefs.themeLight') : t('setup.prefs.themeDark')}
              </button>
            ))}
          </div>
        </div>
        {lang === 'en' && <div className="stack">
          <div style={{ fontWeight: 700 }}>Spelling</div>
          <div className="seg">
            <button aria-pressed={spelling === 'us'} onClick={() => updateSettings({ spelling: 'us' })}>US (color)</button>
            <button aria-pressed={spelling === 'uk'} onClick={() => updateSettings({ spelling: 'uk' })}>UK (colour)</button>
          </div>
        </div>}
        <label className="check">
          <input type="checkbox" checked={hintsOn(settings)} onChange={(e) => updateSettings({ showHints: e.target.checked })} />
          {t('setup.prefs.hints')}
        </label>
        <label className="field">
          {t('setup.prefs.observers')}
          <DraftField inputMode="numeric" stored={String(settings.defaultObservers)} onSave={(v) => updateSettings({ defaultObservers: Math.max(1, parseInt(v, 10) || 1) })} />
        </label>
      </section>

      <section className="stack small muted">
        <div>
          {t('setup.about')}
        </div>
        <div className="row wrap">
          <a href="https://clicksbyg.com/birdtally/privacy/" target="_blank" rel="noreferrer">{t('setup.privacy')}</a>
          <a href="https://clicksbyg.com/birdtally/support/" target="_blank" rel="noreferrer">{t('setup.support')}</a>
          <a href="https://github.com/jsganesh/BirdTally/blob/main/LICENSE" target="_blank" rel="noreferrer">{t('setup.license')}</a>
        </div>
      </section>
    </div>
  );
}

function copyLabel(c: ReturnType<typeof useCopyStatus>, t: T, locale: string): string {
  if (c.error) return t('setup.copy.error', { error: c.error });
  if (c.offer) return t('setup.copy.waiting');
  if (c.savedAt) return t('setup.copy.saved', { when: new Date(c.savedAt).toLocaleString(locale) });
  return t('setup.copy.none');
}
