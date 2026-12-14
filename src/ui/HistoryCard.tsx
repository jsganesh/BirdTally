import { useState } from 'react';
import { importHistory, removeHistory } from '../store';
import { Hint } from './Hint';
import { useSettings } from './hooks';
import { pickFile } from './util';

/** Setup: bring in eBird's "Download My Data" file, so lifers and your known birds are recognised. */
export function HistoryCard() {
  const status = useSettings()?.history;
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
      <h2>4 · eBird history</h2>
      <p className="muted small" style={{ margin: 0 }}>
        On eBird, open My eBird → Download My Data. eBird emails you a zip containing MyEBirdData.csv. Unzip it (on iPhone, tap the zip in Files).
        Don’t open the CSV in Excel or Numbers first, because they change the dates. The file stays on this device.
      </p>
      <Hint>Marks new species with ★, ranks your birds first in search, and adds your life list to Notebook. Needs step 1.</Hint>
      <div className="row wrap">
        <button className="btn primary" disabled={busy} onClick={pick}>{busy ? 'Reading…' : 'Import MyEBirdData.csv'}</button>
        {status && <button className="btn" onClick={() => removeHistory()}>Remove</button>}
      </div>
      {msg && <div className="issue warning" role="alert">{msg}</div>}
      {status && (
        <div className="small" role="status">
          Imported {new Date(status.importedAt).toLocaleDateString()}: {status.observations} observations, {status.species} species.
          {status.unmatched.length > 0 && (
            <details>
              <summary>{status.unmatched.length} names not matched (taxonomy changes?)</summary>
              <p className="muted">{status.unmatched.join(', ')}</p>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
