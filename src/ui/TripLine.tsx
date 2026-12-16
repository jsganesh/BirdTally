import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { useSettings } from './hooks';
import { useOfflineStatus } from './useOfflineStatus';
import { useI18n } from '../i18n';

/** One line at the top of Today: the active trip and whether the phone is ready to work offline. It opens the Trip page. */
export function TripLine({ go }: { go: (tab: string) => void }) {
  const settings = useSettings();
  const { t } = useI18n();
  const { ready, info } = useOfflineStatus();
  const trip = useLiveQuery(() => (settings?.activeTripId ? db.trips.get(settings.activeTripId) : undefined), [settings?.activeTripId]);
  const name = trip && !trip.deleted ? trip.name : t('today.trip.none');
  return (
    <button className={`banner ${ready ? 'info' : ''}`} style={{ justifyContent: 'flex-start', textAlign: 'left' }} onClick={() => go('trip')}>
      <span aria-hidden>{ready ? '✓' : '⚠'}</span>
      <span className="grow">
        <strong style={{ display: 'block' }}>{name}</strong>
        <span className="small" style={{ fontWeight: 600 }}>{ready ? t('today.trip.ready') : info ? t('today.trip.notProtected') : t('today.trip.notReady')}</span>
      </span>
      <span aria-hidden>›</span>
    </button>
  );
}
