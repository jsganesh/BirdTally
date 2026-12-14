import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import { missingRegions, regionsToFetch } from '../core/region';
import type { Trip } from '../core/types';
import { db } from '../db';
import { cleanApiKey, downloadRegionList, updateSettings } from '../store';
import { DraftField } from './DraftField';
import { useOnline, useSettings } from './hooks';
import { useCountries } from './useCountries';
import { rich, useI18n, type T } from '../i18n';

const steps = (t: T) => (
  <ol className="small stack" style={{ margin: 0, paddingLeft: 20 }}>
    <li>{t('key.step1')}</li>
    <li>
      {rich(t, 'key.step2', { link: <a href="https://ebird.org/api/keygen" target="_blank" rel="noreferrer">{t('key.step2.link')}</a> })}
    </li>
    <li>{t('key.step3')}</li>
  </ol>
);

/**
 * The optional step that turns on unusual-bird warnings. The key is set up once; after that each trip
 * region needs only its list, which downloads by itself when the device is online.
 */
export function RegionKeyGuide({ trips }: { trips: Trip[] }) {
  const settings = useSettings();
  const { t } = useI18n();
  const online = useOnline();
  const check = useCountries();
  const lists = useLiveQuery(() => db.tripLists.toArray(), []) ?? [];
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [changing, setChanging] = useState(false);
  const tried = useRef('');
  const key = settings?.ebirdApiKey;
  const trip = trips.find((tr) => tr.id === settings?.activeTripId);
  const regions = trip?.countryCodes ?? [];
  const missing = missingRegions(regions, lists.map((l) => l.key));
  const toFetch = regionsToFetch(regions, lists); // also lists saved before bounding boxes existed

  const download = async (codes: string[]) => {
    setBusy(true);
    try {
      const counts = await Promise.all(codes.map((c) => downloadRegionList(c, key!)));
      setMsg(t('key.saved', { count: counts.reduce((a, b) => a + b, 0), regions: codes.join(', ') }));
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Once per trip and set of regions to fetch, so a refused key or a bad code is not retried in a loop.
  useEffect(() => {
    const signature = `${trip?.id}:${toFetch.join()}`;
    if (!key || !online || !toFetch.length || busy || tried.current === signature) return;
    tried.current = signature;
    void download(toFetch);
  });

  const status = !regions.length ? t('key.status.noRegion') : missing.length ? t('key.status.noList', { regions: missing.join(', ') }) : t('key.status.on', { regions: regions.join(', ') });
  const saved = !!key && !changing;

  return (
    <div className="stack">
      <h3>{t('key.title')}</h3>
      {saved ? (
        <div className="row">
          <span className="grow">✓ {t('key.savedKey')}</span>
          <button className="btn small" onClick={() => setChanging(true)}>{t('key.change')}</button>
        </div>
      ) : (
        <>
          <p className="muted small" style={{ margin: 0 }}>
            {t('key.intro')}
          </p>
          {steps(t)}
          <DraftField className="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" placeholder={t('key.field')} aria-label={t('key.field')} stored={key ?? ''} onSave={(v) => updateSettings({ ebirdApiKey: cleanApiKey(v) || undefined })} />
          {key && <button className="btn small" onClick={() => setChanging(false)}>{t('common.done')}</button>}
        </>
      )}
      {key && online && (
        <div className="small" role="status">
          {check.error ? `✕ ${check.error}` : check.countries ? `✓ ${t('key.accepted')}` : t('key.checking')}
        </div>
      )}
      {key && regions.length > 0 && (
        <button className="btn small" disabled={busy || !online} onClick={() => download(toFetch.length ? toFetch : regions)}>
          {busy ? t('setup.downloading') : missing.length ? t('key.downloadFor', { regions: missing.join(', ') }) : t('key.updateLists')}
        </button>
      )}
      {msg && <div className="small" role="status">{msg}</div>}
      <div className="small" role="status">{t('key.status', { status })}{key && missing.length > 0 && !online ? ` ${t('key.whenOnline')}` : ''}</div>
      <div className="muted small">
        {rich(t, 'key.credit', {
          ebird: <a href="https://ebird.org" target="_blank" rel="noreferrer">eBird.org</a>,
          terms: <a href="https://www.birds.cornell.edu/home/ebird-api-terms-of-use/" target="_blank" rel="noreferrer">{t('key.credit.terms')}</a>
        })}
      </div>
    </div>
  );
}
