import { useEffect, useState, useSyncExternalStore } from 'react';
import { keeper, onIncomingFile } from '../native/boot';
import { readIncoming, removeIncoming } from '../native/files';
import { importFile, MAX_IMPORT_BYTES, type ImportSummary } from '../store';
import type { CopyStatus } from '../store/autoCopy';
import { importSummaryText } from './util';

/** The automatic copy's state (iOS app only). */
export function useCopyStatus(): CopyStatus {
  return useSyncExternalStore(
    (fn) => keeper.subscribe(fn),
    () => keeper.status
  );
}

/** Shown when the notebook is empty but the automatic copy is not: iOS has most likely cleared the app's storage. */
export function CopyOfferBanner() {
  const { offer } = useCopyStatus();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>();
  if (msg)
    return (
      <div className="banner info" role="status" style={{ margin: '10px 16px 0' }}>
        <span className="grow">{msg}</span>
        <button className="btn small" onClick={() => setMsg(undefined)}>OK</button>
      </div>
    );
  if (!offer) return null;
  const choose = async (choice: 'restore' | 'set-aside') => {
    setBusy(true);
    try {
      const r = await keeper.resolveOffer(choice);
      setMsg(
        choice === 'restore'
          ? `Restored ${(r as ImportSummary).added} records from the automatic copy. Download species names again in Setup before you go offline.`
          : `The old copy is kept in Files › On My iPhone › BirdTally › Automatic copy as ${String(r).split('/').pop()}.`
      );
    } catch (e) {
      setMsg(`Could not do that: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="banner" role="alert" style={{ margin: '10px 16px 0', flexWrap: 'wrap' }}>
      <span className="grow">
        Your notebook on this iPhone is empty, but BirdTally has an automatic copy from {new Date(offer.savedAt).toLocaleString()} with {offer.entries}{' '}
        {offer.entries === 1 ? 'entry' : 'entries'}. iOS may have cleared the app’s storage to free space.
      </span>
      <button className="btn small primary" disabled={busy} onClick={() => choose('restore')}>Restore it</button>
      <button className="btn small" disabled={busy} onClick={() => choose('set-aside')}>Start empty, keep the copy</button>
    </div>
  );
}

/** Merges a BirdTally file opened from Files, AirDrop or Mail, and says what it did. */
export function IncomingFileBanner() {
  const [msg, setMsg] = useState<string>();
  useEffect(
    () =>
      onIncomingFile(async (url) => {
        try {
          setMsg(importSummaryText(await importFile(await readIncoming(url, MAX_IMPORT_BYTES))));
        } catch (e) {
          setMsg(`Could not import that file: ${(e as Error).message}`);
        } finally {
          void removeIncoming(url);
        }
      }),
    []
  );
  if (!msg) return null;
  return (
    <div className="banner info" role="status" style={{ margin: '10px 16px 0' }}>
      <span className="grow">{msg}</span>
      <button className="btn small" onClick={() => setMsg(undefined)}>OK</button>
    </div>
  );
}
