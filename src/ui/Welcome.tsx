import { useState } from 'react';
import { hintsOn } from '../core/hints';
import { setHome, updateSettings } from '../store';
import { AppLanguage } from './AppLanguage';
import { RegionKeyGuide } from './RegionKeyGuide';
import { RegionList } from './RegionList';
import { addCode } from '../core/home';
import { useSettings } from './hooks';
import { useI18n } from '../i18n';

/** First launch: language, units and hints, then the regions the person usually birds in. Every step can be skipped. */
export function Welcome() {
  const settings = useSettings();
  const { t } = useI18n();
  const [step, setStep] = useState(0);
  const [regions, setRegions] = useState<string[]>([]);
  const [pending, setPending] = useState<string>();
  if (!settings) return null;
  const skip = () => updateSettings({ welcomeDone: true });

  if (step === 0)
    return (
      <div className="screen">
        <h1>{t('welcome.title')}</h1>
        <p style={{ margin: 0 }}>{t('welcome.privacy')}</p>
        <section className="card stack">
          <AppLanguage choice={settings.appLanguage} />
          <div className="stack">
            <div style={{ fontWeight: 700 }}>{t('setup.prefs.units')}</div>
            <div className="seg">
              <button aria-pressed={settings.units === 'km'} onClick={() => updateSettings({ units: 'km' })}>{t('setup.prefs.km')}</button>
              <button aria-pressed={settings.units === 'mi'} onClick={() => updateSettings({ units: 'mi' })}>{t('setup.prefs.mi')}</button>
            </div>
          </div>
          <label className="check">
            <input type="checkbox" checked={hintsOn(settings)} onChange={(e) => updateSettings({ showHints: e.target.checked })} />
            {t('setup.prefs.hints')}
          </label>
        </section>
        <button className="btn primary big" onClick={() => setStep(1)}>{t('welcome.next')}</button>
        <button className="link" style={{ alignSelf: 'center', minHeight: 44 }} onClick={skip}>{t('welcome.skip')}</button>
      </div>
    );

  return (
    <div className="screen">
      <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => setStep(0)}>‹ {t('common.back')}</button>
      <h1>{t('welcome.home.title')}</h1>
      <p className="muted" style={{ margin: 0 }}>{t('welcome.home.later')}</p>
      <section className="card stack">
        <RegionList codes={regions} onChange={setRegions} onPending={setPending} />
      </section>
      <p className="muted small" style={{ margin: 0 }}>{t('welcome.home.note')}</p>
      <details className="card">
        <summary style={{ fontWeight: 700, minHeight: 44, display: 'flex', alignItems: 'center' }}>{t('trip.regionalList')}</summary>
        <div style={{ marginTop: 12 }}>
          <RegionKeyGuide regions={regions} tripKey="welcome" />
        </div>
      </details>
      <button className="btn primary big" disabled={regions.length === 0 && !pending} onClick={() => setHome(pending ? addCode(regions, pending) : regions)}>{t('welcome.home.save')}</button>
      <button className="link" style={{ alignSelf: 'center', minHeight: 44 }} onClick={skip}>{t('welcome.skip')}</button>
    </div>
  );
}
