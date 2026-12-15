import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LANGUAGE_CODES } from '../src/i18n/languages';

const plist = readFileSync('ios/App/App/Info.plist', 'utf8');
const catalog = JSON.parse(readFileSync('ios/App/App/InfoPlist.xcstrings', 'utf8')) as {
  sourceLanguage: string;
  strings: Record<string, { localizations: Record<string, { stringUnit: { value: string } }> }>;
};
const pbx = readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8');

/** The permission texts in Info.plist: key to English text. */
const usage = Object.fromEntries([...plist.matchAll(/<key>(NS\w+UsageDescription)<\/key>\s*<string>([^<]*)<\/string>/g)].map((m) => [m[1], m[2]]));

describe('iPhone permission texts', () => {
  it('has an English entry in InfoPlist.xcstrings that matches Info.plist, so the two cannot drift', () => {
    expect(Object.keys(usage).length).toBeGreaterThan(0);
    expect(catalog.sourceLanguage).toBe('en');
    for (const [key, text] of Object.entries(usage)) expect(catalog.strings[key]?.localizations.en.stringUnit.value, key).toBe(text);
  });
  it('is translated into every app language', () => {
    for (const key of Object.keys(usage))
      for (const code of LANGUAGE_CODES) expect(catalog.strings[key].localizations[code]?.stringUnit.value, `${key} ${code}`).toBeTruthy();
  });
  it('is part of the Xcode project, with every language a known region', () => {
    expect(pbx).toContain('InfoPlist.xcstrings in Resources');
    for (const code of LANGUAGE_CODES.filter((c) => c !== 'en')) expect(pbx).toMatch(new RegExp(`knownRegions = \\([^)]*"?${code}"?,`));
  });
});
