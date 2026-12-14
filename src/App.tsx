import { Capacitor } from '@capacitor/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { db } from './db';
import { I18nProvider, useI18n } from './i18n';
import type { MessageKey } from './i18n/en';
import { Checklists } from './ui/Checklists';
import { HintsContext } from './ui/Hint';
import { hintsOn } from './core/hints';
import { spellingOf } from './core/spelling';
import { SpellingContext } from './ui/spelling';
import { FailureBanner } from './ui/FailureBanner';
import { TaxonomyProvider, useOnline, useSettings } from './ui/hooks';
import { CopyOfferBanner, IncomingFileBanner } from './ui/NativeBanners';
import { Notebook } from './ui/Notebook';
import { Setup } from './ui/Setup';
import { Today } from './ui/Today';

type Tab = 'today' | 'notebook' | 'checklists' | 'setup';
const TABS: { id: Tab; label: MessageKey; ico: string }[] = [
  { id: 'today', label: 'tabs.today', ico: '＋' },
  { id: 'notebook', label: 'tabs.notebook', ico: '☰' },
  { id: 'checklists', label: 'tabs.checklists', ico: '✓' },
  { id: 'setup', label: 'tabs.setup', ico: '⚙' }
];

export function App() {
  const settings = useSettings();
  return (
    <I18nProvider choice={settings?.appLanguage}>
      <Shell />
    </I18nProvider>
  );
}

function Shell() {
  const settings = useSettings();
  const { t } = useI18n();
  const online = useOnline();
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'today');
  const pending = useLiveQuery(() => db.sightings.filter((s) => !s.deleted && !s.speciesCode).count(), []) ?? 0;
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

  if (!settings) return null;

  return (
    <TaxonomyProvider locales={settings.displayLocales}>
      <SpellingContext.Provider value={spellingOf(settings?.spelling, navigator.language)}>
      <HintsContext.Provider value={hintsOn(settings)}>
        <div className="app">
          <header className="topbar">
            <span className="brand grow">BirdTally</span>
            {settings.activeTripId && <TripName id={settings.activeTripId} />}
            <span className={`pill ${online ? 'online' : 'offline'}`} role="status">
              <span className="dot" aria-hidden />
              {online ? 'Online' : 'Offline, saving on device'}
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
              <span className="grow">A new version of BirdTally is ready.</span>
              <button className="btn small" onClick={() => updateServiceWorker(true)}>Update</button>
            </div>
          )}
          <main>
            {tab === 'today' && <Today go={(t) => setTab(t as Tab)} />}
            {tab === 'notebook' && <Notebook />}
            {tab === 'checklists' && <Checklists />}
            {tab === 'setup' && <Setup />}
          </main>
          <nav className="tabs" aria-label="Main">
            {TABS.map((item) => {
              const n = item.id === 'notebook' ? pending : item.id === 'checklists' ? toReview : 0;
              return (
                <button key={item.id} aria-current={tab === item.id ? 'page' : undefined} onClick={() => setTab(item.id)}>
                  <span className={`ico ${n ? 'badge' : ''}`} data-n={n || undefined} aria-hidden>
                    {item.ico}
                  </span>
                  {t(item.label)}
                  {n ? <span className="visually-hidden"> ({n})</span> : null}
                </button>
              );
            })}
          </nav>
        </div>
      </HintsContext.Provider>
      </SpellingContext.Provider>
    </TaxonomyProvider>
  );
}

function TripName({ id }: { id: string }) {
  const t = useLiveQuery(() => db.trips.get(id), [id]);
  return t ? <span className="pill">{t.name}</span> : null;
}
