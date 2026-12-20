import { useEffect, useMemo, useState } from 'react';
import type { RegionData } from '../core/regionNames';
import { useI18n } from '../i18n';

let cache: RegionData | undefined;

/**
 * The offline list of countries and areas, loaded on first use (it ships with the app, so no connection is needed),
 * and country names in the app's language.
 */
export function useRegionNames() {
  const { lang } = useI18n();
  const [data, setData] = useState(cache);
  useEffect(() => {
    if (cache) return;
    let live = true;
    void import('../core/regionNames.json').then((m) => {
      cache = m.default as unknown as RegionData;
      if (live) setData(cache);
    });
    return () => {
      live = false;
    };
  }, []);
  const country = useMemo(() => {
    let names: Intl.DisplayNames | undefined;
    try {
      names = new Intl.DisplayNames([lang, 'en'], { type: 'region' });
    } catch {
      names = undefined;
    }
    return (code: string) => names?.of(code) ?? code;
  }, [lang]);
  return { data, country };
}
