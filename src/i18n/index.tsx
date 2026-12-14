import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { pickLanguage, translate, type Catalog, type Vars } from '../core/i18n';
import { en, type MessageKey } from './en';
import { LANGUAGE_CODES, LANGUAGES } from './languages';

export type T = (key: MessageKey, vars?: Vars) => string;
interface I18n {
  lang: string;
  t: T;
}

/** The language the phone or browser asks for, among the app's languages. */
export function phoneLanguage(): string {
  const prefs = typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language];
  return pickLanguage(prefs, LANGUAGE_CODES);
}

/** The app language for a saved choice: absent or 'auto' follows the phone. */
export function resolveLanguage(choice: string | undefined): string {
  return choice && choice !== 'auto' && LANGUAGE_CODES.includes(choice) ? choice : phoneLanguage();
}

const english: I18n = { lang: 'en', t: (key, vars) => translate(key, vars, 'en', undefined, en) };
const I18nContext = createContext<I18n>(english);

/** Loads the chosen language's text (each language is its own file, cached for offline use) and sets <html lang>. */
export function I18nProvider({ choice, children }: { choice: string | undefined; children: ReactNode }) {
  const lang = resolveLanguage(choice);
  const [catalog, setCatalog] = useState<{ lang: string; messages?: Catalog<MessageKey> }>({ lang: 'en' });
  useEffect(() => {
    let live = true;
    const load = LANGUAGES.find((l) => l.code === lang)?.load;
    if (!load) setCatalog({ lang });
    else
      load()
        .then((m) => live && setCatalog({ lang, messages: m.messages }))
        .catch(() => live && setCatalog({ lang: 'en' }));
    return () => {
      live = false;
    };
  }, [lang]);
  useEffect(() => {
    document.documentElement.lang = catalog.lang;
  }, [catalog.lang]);
  const value = useMemo<I18n>(
    () => ({ lang: catalog.lang, t: (key, vars) => translate(key, vars, catalog.lang, catalog.messages, en) }),
    [catalog]
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}
