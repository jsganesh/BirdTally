import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { db } from '../db';
import { createTrip, endTrip, updateSettings } from '../store';
import { localToday, tripStatus } from '../core/home';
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
  const [tripName, setTripName] = useState('');
  const [tripRegions, setTripRegions] = useState<string[]>([]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  if (!settings) return null;
  const live = trips.filter((trip) => !trip.deleted);
  const active = live.find((trip) => trip.id === settings.activeTripId);
  const when = active ? tripStatus(active, localToday()) : undefined;
  const others = live; // every trip can be made active again

  return (
    <div className="screen">
      <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={back}>‹ {t('tabs.today')}</button>
      <h1>{t('tabs.trip')}</h1>

      {active && (
        <section className="card stack">
          <h2>{t('trip.active.title')}</h2>
          <div>
            <strong>{active.name}</strong>
            <div className="muted small">
              {[
                when?.day && when.total ? t('trip.dayOf', { day: when.day, total: when.total }) : '',
                active.startDate && active.endDate ? `${dayMonth(active.startDate, locale)} – ${dayMonth(active.endDate, locale)}` : '',
                active.countryCodes.join(', ')
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          <button className="btn small" style={{ alignSelf: 'flex-start' }} onClick={() => endTrip()}>{t('trip.end')}</button>
        </section>
      )}

      <section className="card stack">
        <h2>{t('trip.new.title')}</h2>
        <Hint>{t('trip.new.hint')}</Hint>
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
        <RegionList codes={tripRegions} onChange={setTripRegions} />
        <Hint>{t('trip.regions.hint')}</Hint>
        <button
          className="btn primary big"
          disabled={!tripName.trim()}
          onClick={async () => {
            await createTrip(tripName.trim(), tripRegions, { startDate: startDate || undefined, endDate: endDate && endDate >= startDate ? endDate : undefined });
            setTripName('');
            setTripRegions([]);
            setStartDate('');
            setEndDate('');
          }}
        >
          {t('trip.start')}
        </button>
        {others.length > 0 && (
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
    </div>
  );
}
