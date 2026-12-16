import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { hintsOn, shouldOfferHintsOff } from '../src/core/hints';
import { db } from '../src/db';
import { getSettings, updateSettings } from '../src/store';
import { recordAppUse } from '../src/store/settings';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('hints switch', () => {
  it('is on by default, including for settings saved before the switch existed', () => {
    expect(hintsOn(undefined)).toBe(true);
    expect(hintsOn({})).toBe(true);
    expect(hintsOn({ showHints: true })).toBe(true);
  });
  it('is off only when switched off', () => expect(hintsOn({ showHints: false })).toBe(false));
  it('a new device starts with hints on, and the choice is kept', async () => {
    expect(hintsOn(await getSettings())).toBe(true);
    await updateSettings({ showHints: false });
    expect(hintsOn(await getSettings())).toBe(false);
    await updateSettings({ showHints: true });
    expect(hintsOn(await getSettings())).toBe(true);
  });
});

describe('hints-off page', () => {
  it('waits for 5 days of use or 10 birds', () => {
    expect(shouldOfferHintsOff({ activeDays: 4 }, 9)).toBe(false);
    expect(shouldOfferHintsOff({ activeDays: 5 }, 0)).toBe(true);
    expect(shouldOfferHintsOff({ activeDays: 1 }, 10)).toBe(true);
  });
  it('never shows once answered or when hints are already off', () => {
    expect(shouldOfferHintsOff({ activeDays: 9, hintsPageSeen: true }, 50)).toBe(false);
    expect(shouldOfferHintsOff({ activeDays: 9, showHints: false }, 50)).toBe(false);
  });
  it('counts a day of use once per date', async () => {
    expect(await recordAppUse('2026-12-16')).toBe(1);
    expect(await recordAppUse('2026-12-16')).toBe(1);
    expect(await recordAppUse('2026-12-17')).toBe(2);
  });
});
