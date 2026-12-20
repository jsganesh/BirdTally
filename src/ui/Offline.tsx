import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { db } from '../db';
import { downloadTaxonomy, requestPersistentStorage } from '../store';
import { Hint } from './Hint';
import { useOnline, useSettings } from './hooks';
import { RegionKeyGuide } from './RegionKeyGuide';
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

/** Everything to download so the phone works without a connection: species names, and the regional lists for home and the active trip. */
export function Offline({ back }: { back: () => void }) {
  const settings = useSettings();
  const { t, lang, locale } = useI18n();
  const online = useOnline();
  const [locales, setLocales] = useState<string[]>([]);
  const [extra, setExtra] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);
  const offline = useOfflineStatus(progress);
  const { info, copy, native, persisted, geo, swReady, protectedNow, ready } = offline;
  const trip = useLiveQuery(() => (settings?.activeTripId ? db.trips.get(settings.activeTripId) : undefined), [settings?.activeTripId]);

  useEffect(() => {
    if (settings && locales.length === 0) setLocales(settings.displayLocales.filter((l) => l !== 'en'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.displayLocales.join()]);

  if (!settings) return null;
  // Lists for home and for the active trip download together.
  const regions = [...new Set([...(settings.home?.regions ?? []), ...(trip && !trip.deleted ? trip.countryCodes : [])])];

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
      <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={back}>‹ {t('common.back')}</button>
      <h1>{t('tabs.offline')}</h1>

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
          <Check ok={!!info} label={info ? t('setup.check.names', { version: String(info.version), count: info.count, languages: info.locales.join(', ') }) : t('setup.check.noNames')} />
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
          <RegionKeyGuide regions={regions} tripKey="offline" />
        </div>
      </details>
    </div>
  );
}
