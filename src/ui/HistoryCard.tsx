import { useState } from 'react';
import { importHistory, removeHistory } from '../store';
import { Hint } from './Hint';
import { useSettings } from './hooks';
import { pickFile } from './util';
import { rich, useI18n } from '../i18n';
import { TabLink } from './TabLink';

/** Setup: bring in eBird's "Download My Data" file, so lifers and your known birds are recognised. */
export function HistoryCard() {
  const status = useSettings()?.history;
  const { t, locale } = useI18n();
  const [msg, setMsg] = useState<string>();
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    const f = await pickFile('text/csv,.csv');
    if (!f) return;
    setBusy(true);
    setMsg(undefined);
    const r = await importHistory(f);
    setBusy(false);
    setMsg('error' in r ? r.error : undefined);
  };

  return (
    <section className="card stack">
      <h2>{t('history.title')}</h2>
      <p className="muted small" style={{ margin: 0 }}>
        {t('history.intro')}
      </p>
      <Hint>{rich(t, 'history.hint', { myBirds: <TabLink tab="notebook">{t('tabs.notebook')}</TabLink> })}</Hint>
      <div className="row wrap">
        <button className="btn primary" disabled={busy} onClick={pick}>{busy ? t('history.reading') : t('history.import')}</button>
        {status && <button className="btn" onClick={() => removeHistory()}>{t('common.remove')}</button>}
      </div>
      {msg && <div className="issue warning" role="alert">{msg}</div>}
      {status && (
        <div className="small" role="status">
          {t('history.imported', { date: new Date(status.importedAt).toLocaleDateString(locale), observations: status.observations, species: status.species })}
          {status.unmatched.length > 0 && (
            <details>
              <summary>{t('history.unmatched', { count: status.unmatched.length })}</summary>
              <p className="muted">{status.unmatched.join(', ')}</p>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
