import { Capacitor } from '@capacitor/core';
import { useEffect, useState } from 'react';
import { locationPermission } from '../store';
import { useTaxonomy } from './hooks';
import { useCopyStatus } from './NativeBanners';
import type { T } from '../i18n';

/** What the offline check on the Trip page reports; Today's trip line uses `ready`. `refresh` re-reads it after a download. */
export function useOfflineStatus(refresh?: unknown) {
  const { info } = useTaxonomy();
  const copy = useCopyStatus();
  const native = Capacitor.isNativePlatform();
  const [persisted, setPersisted] = useState<boolean>();
  const [geo, setGeo] = useState('unknown');
  const [swReady, setSwReady] = useState(false);
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted).catch(() => setPersisted(false));
    void locationPermission().then(setGeo);
    // The iOS app carries its own files, so it needs no service worker to work offline.
    if (native) setSwReady(true);
    else navigator.serviceWorker?.getRegistration().then((r) => setSwReady(!!r?.active));
  }, [refresh, native]);
  // In the iOS app the automatic copy in Files is what protects the notebook; the web view's own flag is not.
  const protectedNow = native ? !copy.error && !copy.offer : (persisted ?? false);
  return { info, copy, native, persisted, setPersisted, geo, swReady, protectedNow, ready: !!info && protectedNow };
}

export function copyLabel(c: ReturnType<typeof useCopyStatus>, t: T, locale: string): string {
  if (c.error) return t('setup.copy.error', { error: c.error });
  if (c.offer) return t('setup.copy.waiting');
  if (c.savedAt) return t('setup.copy.saved', { when: new Date(c.savedAt).toLocaleString(locale) });
  return t('setup.copy.none');
}
