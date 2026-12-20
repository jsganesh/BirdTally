import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { useContext, useEffect, useState } from 'react';
import {
  buildBackup,
  importFile,
  markBackedUp,
  MAX_IMPORT_BYTES,
  setHome,
  updateSettings,
  type ImportSummary
} from '../store';
import { hintsOn } from '../core/hints';
import { spellingOf } from '../core/spelling';
import { Hint, HintList } from './Hint';
import { RegionList } from './RegionList';
import { GoContext } from './TabLink';
import { useSettings } from './hooks';
import { AppLanguage } from './AppLanguage';
import { Conflicts } from './Conflicts';
import { SupportCard } from './Support';
import { DraftField } from './DraftField';
import { HistoryCard } from './HistoryCard';
import { useCopyStatus } from './NativeBanners';
import { copyLabel } from './useOfflineStatus';
import { importSummaryText, pickFile, saveFile, sha256, stamp } from './util';
import { useI18n } from '../i18n';

export function Setup() {
  const settings = useSettings();
  const { t, lang, locale } = useI18n();
  const native = Capacitor.isNativePlatform();
  const copy = useCopyStatus();
  const [importMsg, setImportMsg] = useState<string>();
  const go = useContext(GoContext);

  if (!settings) return null;
  const spelling = spellingOf(settings.spelling, navigator.language);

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

  return (
    <div className="screen">
      <h1>{t('tabs.setup')}</h1>

      <section className="card stack">
        <h2>{t('home.title')}</h2>
        <Hint>{t('home.hint')}</Hint>
        <RegionList codes={settings.home?.regions ?? []} onChange={(regions) => setHome(regions)} />
        <div className="row wrap">
          <button className="btn" onClick={() => go('trip')}>{t('home.openTrip')}</button>
          <button className="btn" onClick={() => go('offline')}>{t('home.openOffline')}</button>
        </div>
      </section>

      <section className="card stack">
        <h2>{t('setup.backup.title')}</h2>
        <div className="muted small"><HintList keys={4} prefix="setup.backup.intro" t={t} /></div>
        <div className="muted small">
          {t('setup.backup.last', { when: settings.lastBackupAt ? new Date(settings.lastBackupAt).toLocaleString(locale) : t('setup.backup.never'), count: settings.entriesSinceBackup })}
        </div>
        {native && (
          <div className="muted small">
            {copyLabel(copy, t, locale)}
            <HintList keys={2} prefix="setup.backup.autoCopy" t={t} />
            {/* The copy dies with the phone or the app: say so even with hints off. */}
            <ul className="bullets">
              <li>{t('setup.backup.autoCopy3')}</li>
              <li>{t('setup.backup.autoCopy4')}</li>
            </ul>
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

      <details className="card">
        <summary style={{ fontWeight: 700, fontSize: '1.17em', minHeight: 44, display: 'flex', alignItems: 'center' }}>{t('setup.prefs.title')}</summary>
        <div className="stack" style={{ marginTop: 12 }}>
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
          <Hint>{t('setup.prefs.unitsHelp')}</Hint>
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
        <label className="check" id="pref-hints">
          <input type="checkbox" checked={hintsOn(settings)} onChange={(e) => updateSettings({ showHints: e.target.checked })} />
          {t('setup.prefs.hints')}
        </label>
        <label className="field">
          {t('setup.prefs.observers')}
          <DraftField inputMode="numeric" stored={String(settings.defaultObservers)} onSave={(v) => updateSettings({ defaultObservers: Math.max(1, parseInt(v, 10) || 1) })} />
        </label>
      </div>
      </details>

      <button className="link" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={() => updateSettings({ welcomeDone: false })}>{t('home.showWelcome')}</button>

      <SupportCard />

      <section className="stack small muted">
        <div>
          {t('setup.about')}
        </div>
        <div className="row wrap">
          <a href="https://clicksbyg.com/birdtally/privacy/" target="_blank" rel="noreferrer">{t('setup.privacy')}</a>
          <a href="https://clicksbyg.com/birdtally/support/" target="_blank" rel="noreferrer">{t('setup.support')}</a>
          <a href="https://github.com/jsganesh/BirdTally/blob/main/LICENSE" target="_blank" rel="noreferrer">{t('setup.license')}</a>
        </div>
        <AppVersion />
      </section>
    </div>
  );
}

/** "Version 1.0 (3)" in the iOS app, "Version 0.1.0" on the web: so Support can tell which build someone has. */
function AppVersion() {
  const { t } = useI18n();
  const [version, setVersion] = useState(Capacitor.isNativePlatform() ? '' : __APP_VERSION__);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    App.getInfo()
      .then((info) => setVersion(`${info.version} (${info.build})`))
      .catch(() => undefined);
  }, []);
  return version ? <div>{t('setup.version', { version })}</div> : null;
}
