import { useRef } from 'react';
import { gpsLabel } from '../core/day';
import { currentOffsetMin } from '../core/geotime';
import { stillThere } from '../core/place';
import type { CurrentPlace, Sighting } from '../core/types';
import { confirmPlace, setPlace } from '../store';
import { DraftField } from './DraftField';
import { Hint } from './Hint';
import { dayLabel } from './util';
import { useI18n } from '../i18n';

/**
 * Day, date and place, as a paper day list starts. The place is copied onto every new entry until changed, and the
 * app asks when the latest entry is far from where the place was first located.
 */
export function TodayHeader({ place, newest }: { place?: CurrentPlace; newest?: Sighting }) {
  const field = useRef<HTMLLabelElement>(null);
  const away = stillThere(place, newest);
  const { t } = useI18n();

  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <strong>{dayLabel(new Date().toISOString(), currentOffsetMin())}</strong>
        <span className="muted small">{gpsLabel(newest, t)}</span>
      </div>
      <label className="field" ref={field}>
        <span className="visually-hidden">{t('sighting.place')}</span>
        <DraftField stored={place?.name ?? ''} placeholder={t('today.place.placeholder')} onSave={setPlace} />
      </label>
      {away && place && newest?.position && (
        <div className="issue warning row wrap" style={{ gap: 8 }}>
          <span className="grow">
            {t('today.stillThere', { place: place.name, km: String(away.km) })}
          </span>
          <button className="btn small" onClick={() => field.current?.querySelector('input')?.focus()}>{t('today.changePlace')}</button>
          <button className="btn small" onClick={() => confirmPlace(newest.position!)}>{t('common.yes')}</button>
        </div>
      )}
      <Hint>{t('today.header.hint')}</Hint>
    </div>
  );
}
