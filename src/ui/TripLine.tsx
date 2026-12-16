import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useSettings } from './hooks';
import { useOfflineStatus } from './useOfflineStatus';
import { useI18n } from '../i18n';

/** One line at the top of Today: the active trip and whether the phone is ready to work offline. It opens the Trip page. */
export function TripLine({ go }: { go: (tab: string) => void }) {
  const settings = useSettings();
  const { t } = useI18n();
  const { info } = useOfflineStatus();
  const trip = useLiveQuery(() => (settings?.activeTripId ? db.trips.get(settings.activeTripId) : undefined), [settings?.activeTripId]);
  const active = !!trip && !trip.deleted;
  const ready = !!info;
  // Having no trip is normal, so it gets a calm line. Only a trip that is not ready offline gets the warning.
  const warn = active && !ready;
  return (
    <button className={`banner ${warn ? '' : 'info'}`} style={{ justifyContent: 'flex-start', textAlign: 'left', fontWeight: 500, border: 0 }} onClick={() => go('trip')}>
      <span className="grow">
        <strong style={{ display: 'block' }}>{active ? trip.name : t('today.trip.none')}</strong>
        {active && <span className="small">{ready ? `✓ ${t('today.trip.ready')}` : `⚠ ${t('today.trip.notReady')}`}</span>}
      </span>
      <span aria-hidden>›</span>
    </button>
  );
}
