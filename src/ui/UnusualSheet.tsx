import { Dialog } from './Dialog';
import { rich, useI18n } from '../i18n';

/** Asks before recording a bird that is not on the trip's regional species lists. */
export function UnusualSheet({ name, regions, onRecord, onCancel }: { name: string; regions: string; onRecord: () => void; onCancel: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog label={t('unusual.label')} onClose={onCancel}>
      <h2>{t('unusual.title', { name })}</h2>
      <p style={{ margin: 0 }}>{rich(t, 'unusual.body', { ebird: <a href="https://ebird.org" target="_blank" rel="noreferrer">eBird.org</a> }, { regions })}</p>
      <div className="row wrap">
        <button className="btn grow" onClick={onCancel}>{t('common.cancel')}</button>
        <button className="btn primary grow" onClick={onRecord}>{t('unusual.record')}</button>
      </div>
    </Dialog>
  );
}
