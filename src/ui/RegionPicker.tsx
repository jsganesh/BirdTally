import { useRef, useState } from 'react';
import { listRegions, type RegionOption } from '../store';
import { useCountries } from './useCountries';
import { useI18n } from '../i18n';

/** Choose a trip region from eBird's own lists instead of typing a code. Needs the saved key and a connection. */
export function RegionPicker({ onAdd }: { onAdd: (code: string) => void }) {
  const { key, online, countries, error, retry } = useCountries();
  const [areas, setAreas] = useState<RegionOption[]>([]);
  const [country, setCountry] = useState('');
  const [area, setArea] = useState('');
  const [areaError, setAreaError] = useState('');
  const { t } = useI18n();
  const latest = useRef(0); // a slow answer for an earlier country must not overwrite a newer choice

  const chooseCountry = async (code: string) => {
    const mine = ++latest.current;
    setCountry(code);
    setArea('');
    setAreas([]);
    setAreaError('');
    if (!code) return;
    try {
      const list = await listRegions('subnational1', code, key!);
      if (mine === latest.current) setAreas(list);
    } catch (e) {
      if (mine === latest.current) setAreaError((e as Error).message);
    }
  };

  if (!key) return <p className="muted small" style={{ margin: 0 }}>{t('regions.tipKey')}</p>;
  if (!online) return <p className="muted small" style={{ margin: 0 }}>{t('regions.offline')}</p>;
  if (error)
    return (
      <div className="stack">
        <div className="issue error" role="alert">{t('regions.countryError', { error })}</div>
        <div><button className="btn small" onClick={retry}>{t('common.tryAgain')}</button></div>
      </div>
    );

  return (
    <div className="stack">
      <div className="row wrap">
        <select className="text grow" aria-label={t('regions.country')} value={country} onChange={(e) => chooseCountry(e.target.value)}>
          <option value="">{countries ? t('regions.chooseCountry') : t('regions.loadingCountries')}</option>
          {countries?.map((c) => (
            <option key={c.code} value={c.code}>{c.name} ({c.code})</option>
          ))}
        </select>
        {areas.length > 0 && (
          <select className="text grow" aria-label={t('regions.area')} value={area} onChange={(e) => setArea(e.target.value)}>
            <option value="">{t('regions.wholeCountry')}</option>
            {areas.map((a) => (
              <option key={a.code} value={a.code}>{a.name} ({a.code})</option>
            ))}
          </select>
        )}
        <button className="btn small" disabled={!country} onClick={() => onAdd(area || country)}>{t('regions.add')}</button>
      </div>
      {areaError && <div className="small" role="status">{t('regions.areaError', { error: areaError })}</div>}
    </div>
  );
}
