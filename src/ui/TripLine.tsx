import { useLiveQuery } from 'dexie-react-hooks';
import { localToday, tripStatus } from '../core/home';
import { db } from '../db';
import { dayMonth } from './util';
import { useSettings } from './hooks';
import { useOfflineStatus } from './useOfflineStatus';
import { useI18n } from '../i18n';

/** Shown on Today only while a trip is active: its name, dates and whether the phone is ready for it. Opens the Trip page. */
export function TripLine({ go }: { go: (tab: string) => void }) {
  const settings = useSettings();
  const { t, locale } = useI18n();
  const { info } = useOfflineStatus();
  const trip = useLiveQuery(() => (settings?.activeTripId ? db.trips.get(settings.activeTripId) : undefined), [settings?.activeTripId]);
  if (!trip || trip.deleted) return null;
  const status = tripStatus(trip, localToday());
  const ready = !!info;
  const parts = [
    status.day && status.total ? t('trip.dayOf', { day: status.day, total: status.total }) : status.day ? t('trip.day', { day: status.day }) : '',
    trip.startDate && trip.endDate ? `${dayMonth(trip.startDate, locale)} – ${dayMonth(trip.endDate, locale)}` : '',
    // Missing species names have their own banner above, so only the good news is repeated here.
    ready ? `✓ ${t('today.trip.ready')}` : ''
  ].filter(Boolean);
  return (
    <button className="banner info" style={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: 500, border: 0 }} onClick={() => go('trip')}>
      <span className="grow">
        <strong style={{ display: 'block' }}>{trip.name}</strong>
        <span className="small">{parts.join(' · ')}</span>
      </span>
      <span aria-hidden>›</span>
    </button>
  );
}
