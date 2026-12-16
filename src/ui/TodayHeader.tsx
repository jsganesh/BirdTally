import { useRef } from 'react';
import { currentOffsetMin } from '../core/geotime';
import { cleanPlace, isNewPlace, stillThere } from '../core/place';
import type { CurrentPlace, Sighting } from '../core/types';
import { confirmPlace, setPlace } from '../store';
import { db } from '../db';
import { DraftField } from './DraftField';
import { Hint } from './Hint';
import { dayLabel } from './util';
import { useI18n } from '../i18n';

/**
 * Day, date and place, as a paper day list starts. The place is copied onto every new entry until changed, and the
 * app asks when the latest entry is far from where the place was first located.
 */
export function TodayHeader({ place, newest, onNewPlace }: { place?: CurrentPlace; newest?: Sighting; onNewPlace?: (place: string) => void }) {
  const field = useRef<HTMLLabelElement>(null);
  const away = stillThere(place, newest);
  const { t } = useI18n();

  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <strong>{dayLabel(new Date().toISOString(), currentOffsetMin())}</strong>
      </div>
      <label className="field" ref={field}>
        <span className="visually-hidden">{t('sighting.place')}</span>
        <DraftField stored={place?.name ?? ''} placeholder={t('today.place.placeholder')} onSave={async (name) => {
            // A place no trip or earlier entry uses, with no trip active, opens the Trip page once.
            const st = await db.settings.get('main');
            const trips = await db.trips.filter((x) => !x.deleted).toArray();
            const known = new Set<string>();
            await db.sightings.each((x) => x.place && known.add(x.place));
            await setPlace(name);
            const clean = cleanPlace(name);
            if (clean && clean !== st?.place?.name && isNewPlace(clean, st?.activeTripId, trips.map((x) => x.name), known)) onNewPlace?.(clean);
          }} />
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
