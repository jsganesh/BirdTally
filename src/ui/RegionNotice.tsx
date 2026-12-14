import { useState } from 'react';
import type { GeoPoint } from '../core/types';
import { useRegion } from './useRegion';
import { useI18n } from '../i18n';

/**
 * Says when a GPS position is outside every region of the trip, because then the unusual-bird warnings are judged
 * against the wrong place. A notice only: it never blocks or changes anything.
 */
export function RegionNotice({ position, what, tripId, onSetup }: { position?: GeoPoint; what: string; tripId?: string; onSetup?: () => void }) {
  const region = useRegion(tripId);
  const [hidden, setHidden] = useState(false);
  const { t } = useI18n();
  if (hidden || !region.outside(position)) return null;
  return (
    <div className="banner" role="status">
      <span className="grow">
        {t(onSetup ? 'regionNotice.textSetup' : 'regionNotice.text', { what, region: region.label })}
      </span>
      {onSetup && <button className="btn small" onClick={onSetup}>{t('regionNotice.openSetup')}</button>}
      <button className="btn small" onClick={() => setHidden(true)}>{t('common.dismiss')}</button>
    </div>
  );
}
