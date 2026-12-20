import { useLiveQuery } from 'dexie-react-hooks';
import { HOME_SUGGEST_DAYS, suggestHomeRegion } from '../core/home';
import type { Sighting } from '../core/types';
import { db } from '../db';
import { addHomeRegion, dismissHomeSuggestion, dismissTripSuggestion } from '../store';
import { useSettings } from './hooks';
import { useRegion } from './useRegion';
import { useI18n } from '../i18n';

/**
 * Two quiet lines on Today, never more than one at a time and never opened by themselves:
 * "Start a trip?" when the newest entry with a position is outside the home regions and no trip is active, and
 * "Make it a home region?" for a region the person keeps making trips to.
 */
export function TripSuggestion({ go, newest }: { go: (tab: string) => void; newest?: Sighting }) {
  const settings = useSettings();
  const { t } = useI18n();
  const region = useRegion();
  const trips = useLiveQuery(() => db.trips.toArray(), []) ?? [];
  if (!settings) return null;

  const outside =
    !settings.activeTripId &&
    !!settings.home?.regions.length &&
    !!newest?.position &&
    region.outside(newest.position) &&
    (!settings.suggestDismissedAt || newest.observedAt > settings.suggestDismissedAt);
  if (outside)
    return (
      <div className="banner info stack" style={{ alignItems: 'stretch', gap: 8 }}>
        <span style={{ fontWeight: 500 }}>{t('suggest.trip')}</span>
        <span className="row">
          <button className="btn small primary" onClick={() => go('trip')}>{t('suggest.trip.start')}</button>
          <button className="btn small" onClick={() => dismissTripSuggestion()}>{t('common.notNow')}</button>
        </span>
      </div>
    );

  const often = suggestHomeRegion(trips, settings.home?.regions ?? [], settings.homeSuggestDismissedAt);
  if (!often || settings.activeTripId) return null;
  return (
    <div className="banner info stack" style={{ alignItems: 'stretch', gap: 8 }}>
      <span style={{ fontWeight: 500 }}>{t('suggest.home', { region: often, days: HOME_SUGGEST_DAYS })}</span>
      <span className="row">
        <button className="btn small primary" onClick={() => addHomeRegion(often)}>{t('suggest.home.set')}</button>
        <button className="btn small" onClick={() => dismissHomeSuggestion()}>{t('common.notNow')}</button>
      </span>
    </div>
  );
}
