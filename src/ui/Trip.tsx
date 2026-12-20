import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db';
import { createTrip, endTrip, updateSettings, updateTrip } from '../store';
import { addCode, localToday, tripStatus } from '../core/home';
import type { Trip as TripRecord } from '../core/types';
import { Hint } from './Hint';
import { useSettings } from './hooks';
import { RegionList } from './RegionList';
import { dayMonth } from './util';
import { useI18n } from '../i18n';

/** Everything to do before a trip: which trip is active, its regions, and the offline downloads. */
export function Trip({ back }: { back: () => void }) {
  const settings = useSettings();
  const { t, locale } = useI18n();
  const trips = useLiveQuery(() => db.trips.toArray(), []) ?? [];
  const [editing, setEditing] = useState<string>(); // the trip being edited; none means a new trip
  const [tripName, setTripName] = useState('');
  const [tripRegions, setTripRegions] = useState<string[]>([]);
  const [pending, setPending] = useState<string>();
  const [round, setRound] = useState(0); // a new form also empties the region field
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  if (!settings) return null;
  const live = trips.filter((trip) => !trip.deleted);
  const active = live.find((trip) => trip.id === settings.activeTripId);
  const today = localToday();
  const when = active ? tripStatus(active, today) : undefined;
  const planned = live
    .filter((trip) => trip.id !== settings.activeTripId && settings.tripDates?.[trip.id] === 'planned' && !!trip.startDate && trip.startDate > today)
    .sort((a, b) => (a.startDate! < b.startDate! ? -1 : 1));
  const others = live; // every trip can be made active again

  const clear = () => {
    setRound((n) => n + 1);
    setEditing(undefined);
    setTripName('');
    setTripRegions([]);
    setStartDate('');
    setEndDate('');
  };
  const edit = (trip: TripRecord) => {
    setEditing(trip.id);
    setTripName(trip.name);
    setTripRegions(trip.countryCodes);
    setStartDate(trip.startDate ?? '');
    setEndDate(trip.endDate ?? '');
    window.scrollTo(0, 0);
  };
  const save = async () => {
    const regions = pending ? addCode(tripRegions, pending) : tripRegions;
    const dates = { startDate: startDate || undefined, endDate: endDate && endDate >= startDate ? endDate : undefined };
    if (editing) await updateTrip(editing, { name: tripName.trim(), countryCodes: regions, ...dates });
    else await createTrip(tripName.trim(), regions, dates);
    clear();
    window.scrollTo(0, 0); // the saved trip shows at the top, as active or planned
  };
  const dates = (trip: TripRecord) =>
    trip.startDate && trip.endDate ? `${dayMonth(trip.startDate, locale)} – ${dayMonth(trip.endDate, locale)}` : trip.startDate ? t('trip.startsOn', { date: dayMonth(trip.startDate, locale) }) : '';

  const form = (
    <section className="card stack">
      <h2>{editing ? t('trip.edit.title') : t('trip.new.title')}</h2>
      {!editing && <Hint>{t('trip.new.hint')}</Hint>}
      <input className="text" aria-label={t('setup.trip.name')} placeholder={t('setup.trip.name.placeholder')} value={tripName} onChange={(e) => setTripName(e.target.value)} />
      <div className="row">
        <label className="field grow">
          {t('trip.from')}
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </label>
        <label className="field grow">
          {t('trip.to')}
          <input type="date" min={startDate || undefined} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </label>
      </div>
      <div style={{ fontWeight: 700 }}>{t('trip.regions')}</div>
      <RegionList key={`${editing ?? 'new'}-${round}`} codes={tripRegions} onChange={setTripRegions} onPending={setPending} />
      <Hint>{t('trip.regions.hint')}</Hint>
      <button className="btn primary big" disabled={!tripName.trim()} onClick={save}>
        {editing ? t('trip.save') : startDate > today ? t('trip.plan') : t('trip.start')}
      </button>
      {editing && (
        <button className="btn" onClick={clear}>
          {t('common.cancel')}
        </button>
      )}
      {!editing && others.length > 0 && (
        <label className="field">
          {t('trip.switch')}
          <select value={settings.activeTripId ?? ''} onChange={(e) => updateSettings({ activeTripId: e.target.value || undefined })}>
            <option value="">{t('setup.trip.none')}</option>
            {others.map((trip) => (
              <option key={trip.id} value={trip.id}>
                {trip.name} ({trip.countryCodes.join(', ')})
              </option>
            ))}
          </select>
        </label>
      )}
    </section>
  );

  return (
    <div className="screen">
      <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={back}>‹ {t('common.back')}</button>
      <h1>{t('tabs.trip')}</h1>

      {editing && form}

      {active && editing !== active.id && (
        <section className="card stack">
          <h2>{t('trip.active.title')}</h2>
          <div>
            <strong>{active.name}</strong>
            <div className="muted small">
              {[when?.day && when.total ? t('trip.dayOf', { day: when.day, total: when.total }) : '', dates(active), active.countryCodes.join(', ')].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="row wrap">
            <button className="btn small" onClick={() => edit(active)}>{t('trip.edit')}</button>
            <button className="btn small" onClick={() => endTrip()}>{t('trip.end')}</button>
          </div>
        </section>
      )}

      {planned.length > 0 && (
        <section className="card stack">
          <h2>{t('trip.planned.title')}</h2>
          {planned
            .filter((trip) => trip.id !== editing)
            .map((trip) => (
              <div key={trip.id} className="row">
                <div className="grow">
                  <strong>{trip.name}</strong>
                  <div className="muted small">{[dates(trip), trip.countryCodes.join(', ')].filter(Boolean).join(' · ')}</div>
                </div>
                <button className="btn small" onClick={() => edit(trip)}>{t('trip.edit')}</button>
              </div>
            ))}
        </section>
      )}

      {!editing && form}
    </div>
  );
}
