import { useState } from 'react';
import { clearDeleted } from '../store';
import { Dialog } from './Dialog';
import { CLEAR_AFTER_DAYS, useDeleted, type Scope } from './useDeleted';
import { formatBytes } from './util';
import { t, useI18n } from '../i18n';

const describe = (s: Scope) =>
  s.bytes ? t('deleted.describeWithMedia', { count: s.entries, size: formatBytes(s.bytes) }) : t('deleted.describe', { count: s.entries });

/** Asks before permanently clearing deleted entries; says exactly what goes and that it cannot be undone. */
function Confirm({ days, scope, onClose }: { days: number; scope: Scope; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const { t } = useI18n();
  return (
    <Dialog label={t('deleted.clearLabel')} onClose={onClose}>
      <h2>{t('deleted.clearTitle', { what: describe(scope) })}</h2>
      <p style={{ margin: 0 }}>{t('deleted.clearBody')}</p>
      <div className="row wrap">
        <button className="btn grow" onClick={onClose}>{t('common.cancel')}</button>
        <button
          className="btn danger grow"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await clearDeleted(days);
            onClose();
          }}
        >
          {t('deleted.clearForGood')}
        </button>
      </div>
    </Dialog>
  );
}

/**
 * Deleted entries are kept so they can be restored and so a delete reaches other phones. This offers to clear them
 * once they are not wanted: all, or those deleted over a month ago. `nudge` is the one-line version shown after a checklist is submitted.
 */
export function DeletedCleaner({ nudge }: { nudge?: boolean }) {
  const { all, old } = useDeleted();
  const { t } = useI18n();
  const [days, setDays] = useState<number>();
  if (all.entries === 0) return null;
  return (
    <div className={nudge ? 'row wrap' : 'card stack'}>
      <span className={nudge ? 'grow small' : 'small'}>
        {nudge ? t('deleted.nudge', { what: describe(all) }) + ' ' : t('deleted.canClear', { what: describe(all) })}
      </span>
      <div className="row wrap">
        <button className="btn small danger" onClick={() => setDays(0)}>{nudge ? t('deleted.clear') : t('deleted.clearAll')}</button>
        {!nudge && old.entries > 0 && old.entries < all.entries && (
          <button className="btn small danger" onClick={() => setDays(CLEAR_AFTER_DAYS)}>{t('deleted.clearOld', { days: CLEAR_AFTER_DAYS, count: old.entries })}</button>
        )}
      </div>
      {days !== undefined && <Confirm days={days} scope={days === 0 ? all : old} onClose={() => setDays(undefined)} />}
    </div>
  );
}
