import { useEffect, useState, useSyncExternalStore } from 'react';
import { keeper, onIncomingFile } from '../native/boot';
import { readIncoming, removeIncoming } from '../native/files';
import { importFile, MAX_IMPORT_BYTES, type ImportSummary } from '../store';
import type { CopyStatus } from '../store/autoCopy';
import { importSummaryText } from './util';
import { useI18n } from '../i18n';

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
  const { t, locale } = useI18n();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string>();
  if (msg)
    return (
      <div className="banner info" role="status" style={{ margin: '10px 16px 0' }}>
        <span className="grow">{msg}</span>
        <button className="btn small" onClick={() => setMsg(undefined)}>{t('common.ok')}</button>
      </div>
    );
  if (!offer) return null;
  const choose = async (choice: 'restore' | 'set-aside') => {
    setBusy(true);
    try {
      const r = await keeper.resolveOffer(choice);
      setMsg(
        choice === 'restore'
          ? t('copy.restored', { count: (r as ImportSummary).added })
          : t('copy.setAside', { name: String(r).split('/').pop() ?? '' })
      );
    } catch (e) {
      setMsg(t('copy.failed', { error: (e as Error).message }));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="banner" role="alert" style={{ margin: '10px 16px 0', flexWrap: 'wrap' }}>
      <span className="grow" style={{ flexBasis: '14em' }}>
        {t('copy.offer', { when: new Date(offer.savedAt).toLocaleString(locale), count: offer.entries })}
      </span>
      <button className="btn small primary" disabled={busy} onClick={() => choose('restore')}>{t('copy.restore')}</button>
      <button className="btn small" disabled={busy} onClick={() => choose('set-aside')}>{t('copy.startEmpty')}</button>
    </div>
  );
}

/** Merges a BirdTally file opened from Files, AirDrop or Mail, and says what it did. */
export function IncomingFileBanner() {
  const [msg, setMsg] = useState<string>();
  const { t } = useI18n();
  useEffect(
    () =>
      onIncomingFile(async (url) => {
        try {
          setMsg(importSummaryText(await importFile(await readIncoming(url, MAX_IMPORT_BYTES))));
        } catch (e) {
          setMsg(t('copy.importFailed', { error: (e as Error).message }));
        } finally {
          void removeIncoming(url);
        }
      }),
    [t]
  );
  if (!msg) return null;
  return (
    <div className="banner info" role="status" style={{ margin: '10px 16px 0' }}>
      <span className="grow">{msg}</span>
      <button className="btn small" onClick={() => setMsg(undefined)}>{t('common.ok')}</button>
    </div>
  );
}
