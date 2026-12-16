import { describe, expect, it } from 'vitest';
import { format, pickLanguage, placeholders, translate } from '../src/core/i18n';
import { en } from '../src/i18n/en';
import { LANGUAGES } from '../src/i18n/languages';

describe('choosing the app language', () => {
  const available = ['en', 'es', 'fr', 'de', 'pt-BR'];
  it('takes the first preferred language the app has', () => {
    expect(pickLanguage(['ja', 'fr-CA', 'es'], available)).toBe('fr');
    expect(pickLanguage(['pt-BR'], available)).toBe('pt-BR');
  });
  it('matches a regional variant to the same base language', () => {
    expect(pickLanguage(['es-MX'], available)).toBe('es');
    expect(pickLanguage(['pt-PT'], available)).toBe('pt-BR');
    expect(pickLanguage(['DE-at'], available)).toBe('de');
  });
  it('falls back to English', () => {
    expect(pickLanguage(['ja', 'mi'], available)).toBe('en');
    expect(pickLanguage([], available)).toBe('en');
  });
});

describe('formatting messages', () => {
  it('fills placeholders and leaves unknown ones alone', () => {
    expect(format('Hello {name}, {other}', { name: 'Kea' }, 'en')).toBe('Hello Kea, {other}');
  });
  it('writes numbers the language’s way', () => {
    expect(format('{count} birds', { count: 1234 }, 'de')).toBe('1.234 birds');
  });
  it('chooses plural forms by language', () => {
    const msg = { one: '{count} bird', other: '{count} birds' };
    expect(format(msg, { count: 1 }, 'en')).toBe('1 bird');
    expect(format(msg, { count: 0 }, 'en')).toBe('0 birds');
    // French counts 0 as singular
    expect(format({ one: '{count} oiseau', other: '{count} oiseaux' }, { count: 0 }, 'fr')).toBe('0 oiseau');
  });
  it('uses English for a key the language has not translated', () => {
    const english = { a: 'Apple', b: 'Bird' };
    expect(translate<'a' | 'b'>('a', undefined, 'es', { b: 'Pájaro' }, english)).toBe('Apple');
    expect(translate<'a' | 'b'>('b', undefined, 'es', { b: 'Pájaro' }, english)).toBe('Pájaro');
  });
});

describe('translation files', () => {
  it('list English first, with unique codes', () => {
    expect(LANGUAGES[0].code).toBe('en');
    expect(new Set(LANGUAGES.map((l) => l.code)).size).toBe(LANGUAGES.length);
  });
  for (const lang of LANGUAGES.filter((l) => l.load)) {
    it(`${lang.code} uses only English keys and the same placeholders`, async () => {
      const { messages } = await lang.load!();
      for (const [key, msg] of Object.entries(messages)) {
        expect(key in en, `${lang.code}: unknown key ${key}`).toBe(true);
        expect(placeholders(msg!), `${lang.code}: ${key}`).toEqual(placeholders(en[key as keyof typeof en]));
      }
    });
  }
});

describe('English text', () => {
  it('keeps every checklist check readable in English', async () => {
    const { english } = await import('../src/i18n/en');
    expect(english('check.pending', { count: 1 })).toBe('1 entry is still "identification pending" and will be left out.');
    expect(english('check.pending', { count: 3 })).toBe('3 entries are still "identification pending" and will be left out.');
  });
  it('uses UK spelling only when chosen', async () => {
    const { spell } = await import('../src/core/spelling');
    expect(spell(en['setup.prefs.km'], 'uk')).toBe('Kilometres');
    expect(spell(en['setup.license'], 'uk')).toBe('MIT licence');
    expect(spell(en['tag.breeding'], 'uk')).toBe('Breeding behaviour or nest');
  });
});

describe('translation coverage', () => {
  // Keys a language may leave to English: the raw detail text from a file check.
  const optional = new Set(['history.notHistory']);
  for (const lang of LANGUAGES.filter((l) => l.load)) {
    it(`${lang.code} translates every English message`, async () => {
      const { messages } = await lang.load!();
      const missing = Object.keys(en).filter((k) => !(k in messages) && !optional.has(k));
      expect(missing).toEqual([]);
    });
    it(`${lang.code} gives plural messages the forms its language needs`, async () => {
      const { messages } = await lang.load!();
      const needed = new Intl.PluralRules(lang.code).resolvedOptions().pluralCategories;
      for (const [key, msg] of Object.entries(messages)) {
        if (typeof msg === 'string') continue;
        for (const form of ['other', ...needed.filter((n) => n === 'one')]) expect(form in msg, `${lang.code}: ${key} lacks ${form}`).toBe(true);
      }
    });
  }
});
