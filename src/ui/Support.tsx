import { useState } from 'react';
import { supportLink } from '../core/support';
import { useI18n } from '../i18n';
import { Dialog } from './Dialog';

/** A card in Settings that opens the "Support birds" sheet. */
export function SupportCard() {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const link = supportLink();
  return (
    <section className="card stack">
      <h2>{t('support.title')}</h2>
      <p className="small muted">{t('support.free')}</p>
      <button className="btn" onClick={() => setOpen(true)}>{t('support.more')}</button>
      {open && (
        <Dialog label={t('support.title')} onClose={() => setOpen(false)}>
          <div className="stack">
            <h2>{t('support.title')}</h2>
            <p>{t('support.free')}</p>
            <p>{t('support.give')}</p>
            <p>{t('support.safe')}</p>
            {link && (
              <a className="btn primary" href={link} target="_blank" rel="noopener noreferrer">{t('support.open')}</a>
            )}
            <button className="btn" onClick={() => setOpen(false)}>{t('support.close')}</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
