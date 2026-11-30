import { useRef } from 'react';
import { gpsLabel } from '../core/day';
import { currentOffsetMin } from '../core/geotime';
import { stillThere } from '../core/place';
import type { CurrentPlace, Sighting } from '../core/types';
import { confirmPlace, setPlace } from '../store';
import { DraftField } from './DraftField';
import { Hint } from './Hint';
import { dayLabel } from './util';

/**
 * Day, date and place, as a paper day list starts. The place is copied onto every new entry until changed, and the
 * app asks when the latest entry is far from where the place was first located.
 */
export function TodayHeader({ place, newest }: { place?: CurrentPlace; newest?: Sighting }) {
  const field = useRef<HTMLLabelElement>(null);
  const away = stillThere(place, newest);

  return (
    <div className="stack" style={{ gap: 4 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        <strong>{dayLabel(new Date().toISOString(), currentOffsetMin())}</strong>
        <span className="muted small">{gpsLabel(newest)}</span>
      </div>
      <label className="field" ref={field}>
        <span className="visually-hidden">Place</span>
        <DraftField stored={place?.name ?? ''} placeholder="Where are you? e.g. Kumarakom, lake trail" onSave={setPlace} />
      </label>
      {away && place && newest?.position && (
        <div className="issue warning row wrap" style={{ gap: 8 }}>
          <span className="grow">
            Still at {place.name}? Your last entry is {away.km} km away.
          </span>
          <button className="btn small" onClick={() => field.current?.querySelector('input')?.focus()}>Change place</button>
          <button className="btn small" onClick={() => confirmPlace(newest.position!)}>Yes</button>
        </div>
      )}
      <Hint>Date, time and GPS are saved with every entry automatically. The place you type is added to each new entry until you change it.</Hint>
    </div>
  );
}
