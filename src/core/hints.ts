/** Hints are on unless the user switched them off, including for settings saved before the switch existed. */
export const hintsOn = (settings?: { showHints?: boolean }): boolean => settings?.showHints !== false;

/** The one-time "you can turn hints off" page comes after this many days of use, or this many birds. */
export const HINTS_OFF_DAYS = 5;
export const HINTS_OFF_BIRDS = 10;

export function shouldOfferHintsOff(
  settings: { showHints?: boolean; hintsPageSeen?: boolean; activeDays?: number },
  birdCount: number
): boolean {
  if (!hintsOn(settings) || settings.hintsPageSeen) return false;
  return (settings.activeDays ?? 0) >= HINTS_OFF_DAYS || birdCount >= HINTS_OFF_BIRDS;
}
