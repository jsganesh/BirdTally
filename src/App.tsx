import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db } from './db';
import { I18nProvider, useI18n } from './i18n';
import type { MessageKey } from './i18n/en';
import { Checklists } from './ui/Checklists';
import { HintsContext } from './ui/Hint';
import { hintsOn, shouldOfferHintsOff } from './core/hints';
import { recordAppUse, settleTripDates, updateSettings } from './store/settings';
import { localToday } from './core/home';
import { Welcome } from './ui/Welcome';
import { HintsOffPage } from './ui/HintsOffPage';
import { spellingOf } from './core/spelling';
import { FailureBanner } from './ui/FailureBanner';
import { TaxonomyProvider, useOnline, useSettings } from './ui/hooks';
import { CopyOfferBanner, IncomingFileBanner } from './ui/NativeBanners';
import { Notebook } from './ui/Notebook';
import { GoContext } from './ui/TabLink';
import { Setup } from './ui/Setup';
import { Offline } from './ui/Offline';
import { Trip } from './ui/Trip';
import { Today } from './ui/Today';
import { Icon, type IconName } from './ui/Icon';

type Tab = 'today' | 'notebook' | 'checklists' | 'setup' | 'trip' | 'offline';
const TABS: { id: Exclude<Tab, 'trip' | 'offline'>; label: MessageKey; ico: IconName }[] = [
  { id: 'today', label: 'tabs.today', ico: 'add' },
  { id: 'notebook', label: 'tabs.notebook', ico: 'notebook' },
  { id: 'checklists', label: 'tabs.checklists', ico: 'checklist' },
  { id: 'setup', label: 'tabs.setup', ico: 'settings' }
];

export function App() {
  const settings = useSettings();
  return (
    <I18nProvider choice={settings?.appLanguage} spelling={spellingOf(settings?.spelling, navigator.language)}>
      <Shell />
    </I18nProvider>
  );
}

function Shell() {
  const settings = useSettings();
  const { t } = useI18n();
  const online = useOnline();
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'today');
  const [offer, setOffer] = useState<boolean | null>(null);
  const [flash, setFlash] = useState(false);
  const [from, setFrom] = useState<Tab>('today'); // where the Trip and Offline pages go Back to
  const pending = useLiveQuery(() => db.sightings.filter((s) => !s.deleted && !s.speciesCode).count(), []) ?? 0;
  const sightingCount = useLiveQuery(() => db.sightings.count(), []);
  const toReview = useLiveQuery(() => db.outings.filter((o) => !o.deleted && (o.submission === 'draft' || o.submission === 'needs_correction')).count(), []) ?? 0;
  const {
    needRefresh: [needRefresh],
    updateServiceWorker
  } = useRegisterSW();

  useEffect(() => {
    history.replaceState(null, '', `#${tab}`);
    window.scrollTo(0, 0);
  }, [tab]);
  useEffect(() => {
    const root = document.documentElement;
    if (!settings || settings.theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', settings.theme);
  }, [settings?.theme]);

  const loaded = !!settings;
  useEffect(() => {
    if (!loaded) return;
    const settle = () => {
      if (document.visibilityState === 'visible') void settleTripDates(localToday());
    };
    settle();
    // A phone left open over midnight, or brought back days later, starts and ends trips too.
    document.addEventListener('visibilitychange', settle);
    return () => document.removeEventListener('visibilitychange', settle);
  }, [loaded]);
  useEffect(() => {
    if (!loaded || offer !== null) return;
    void (async () => {
      const now = new Date();
      const day = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
      const activeDays = await recordAppUse(day);
      const birds = await db.sightings.filter((s) => !s.deleted).count();
      const st = await db.settings.get('main');
      setOffer(!!st && shouldOfferHintsOff({ ...st, activeDays }, birds));
    })();
  }, [loaded, offer]);
  useEffect(() => {
    if (!flash || tab !== 'setup') return;
    let tries = 0;
    let timer = 0;
    const look = () => {
      const el = document.getElementById('pref-hints');
      if (!el) {
        if (++tries < 20) timer = window.setTimeout(look, 50);
        return;
      }
      el.closest('details')?.setAttribute('open', '');
      el.scrollIntoView({ block: 'center' });
      el.classList.add('flash');
      timer = window.setTimeout(() => el.classList.remove('flash'), 2500);
      setFlash(false);
    };
    look();
    return () => window.clearTimeout(timer);
  }, [flash, tab]);

  if (!settings) return null;
  // New installs see the welcome screens; someone who already has entries never does unless they ask in Settings.
  const welcome = settings.welcomeDone === false || (settings.welcomeDone === undefined && sightingCount === 0);
  const go = (next: string) => {
    if (next === 'trip' || next === 'offline') setFrom(tab === 'trip' || tab === 'offline' ? from : tab);
    setTab(next as Tab);
  };
  const closeOffer = async (changes: { showHints?: boolean }) => {
    setOffer(false);
    await updateSettings({ ...changes, hintsPageSeen: true });
  };

  return (
    <TaxonomyProvider locales={settings.displayLocales}>
      <HintsContext.Provider value={hintsOn(settings)}>
        <div className="app">
          <header className="topbar">
            <span className="brand grow">BirdTally</span>
            {/* The app works the same offline; only say so when it is offline. */}
            <span role="status">
              {!online && (
                <span className="pill offline">
                  <span className="dot" aria-hidden />
                  {t('app.offline')}
                </span>
              )}
            </span>
          </header>
          <FailureBanner />
          {Capacitor.isNativePlatform() && (
            <>
              <CopyOfferBanner />
              <IncomingFileBanner />
            </>
          )}
          {needRefresh && (
            <div className="banner info" style={{ margin: '10px 16px 0' }}>
              <span className="grow">{t('app.updateReady')}</span>
              <button className="btn small" onClick={() => updateServiceWorker(true)}>{t('app.update')}</button>
            </div>
          )}
          <GoContext.Provider value={go}>
          <main>
            {offer && !welcome && (
              <HintsOffPage
                onTurnOff={() => void closeOffer({ showHints: false })}
                onSetup={() => {
                  void closeOffer({});
                  setTab('setup');
                  setFlash(true);
                }}
                onKeep={() => void closeOffer({})}
              />
            )}
            {welcome && <Welcome />}
            {!welcome && !offer && tab === 'today' && <Today go={go} />}
            {!welcome && !offer && tab === 'trip' && <Trip back={() => setTab(from)} />}
            {!welcome && !offer && tab === 'offline' && <Offline back={() => setTab(from)} />}
            {!welcome && !offer && tab === 'notebook' && <Notebook />}
            {!welcome && !offer && tab === 'checklists' && <Checklists />}
            {!welcome && !offer && tab === 'setup' && <Setup />}
          </main>
          </GoContext.Provider>
          {!welcome && <nav className="tabs" aria-label={t('app.mainNav')}>
            {TABS.map((item) => {
              const n = item.id === 'notebook' ? pending : item.id === 'checklists' ? toReview : 0;
              return (
                <button key={item.id} aria-current={tab === item.id || (item.id === from && (tab === 'trip' || tab === 'offline')) ? 'page' : undefined} onClick={() => setTab(item.id)}>
                  <span className={`ico ${n ? 'badge' : ''}`} data-n={n || undefined} aria-hidden>
                    <Icon name={item.ico} />
                  </span>
                  {t(item.label)}
                  {n ? <span className="visually-hidden"> ({n})</span> : null}
                </button>
              );
            })}
          </nav>}
        </div>
      </HintsContext.Provider>
    </TaxonomyProvider>
  );
}
