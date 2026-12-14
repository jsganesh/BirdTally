import { createContext, Fragment, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { pickLanguage, translate, type Catalog, type Vars } from '../core/i18n';
import { spell, type Spelling } from '../core/spelling';
import { en, type MessageKey } from './en';
import { LANGUAGE_CODES, LANGUAGES } from './languages';

export type { MessageKey };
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

function makeT(lang: string, messages: Catalog<MessageKey> | undefined, spelling: Spelling): T {
  return (key, vars) => {
    const text = translate(key, vars, lang, messages, en);
    // English text is written in US spelling; UK spelling changes only the display.
    return messages?.[key] === undefined ? spell(text, spelling) : text;
  };
}

let current: I18n = { lang: 'en', t: makeT('en', undefined, 'us') };
const I18nContext = createContext<I18n>(current);

/** The current app language, for dates and numbers formatted outside components. */
export const language = () => current.lang;

/** Text for code outside React components (confirm dialogs, helpers). Screens use useI18n(). */
export const t: T = (key, vars) => current.t(key, vars);

/** Loads the chosen language's text (each language is its own file, cached for offline use) and sets <html lang>. */
export function I18nProvider({ choice, spelling, children }: { choice: string | undefined; spelling: Spelling; children: ReactNode }) {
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
  const value = useMemo<I18n>(() => ({ lang: catalog.lang, t: makeT(catalog.lang, catalog.messages, spelling) }), [catalog, spelling]);
  current = value;
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}

/**
 * A message with React elements in its placeholders, e.g. rich(t, 'key', { name: <b>{x}</b> }).
 * Text placeholders go in `vars`; element placeholders in `nodes`.
 */
export function rich(t: T, key: MessageKey, nodes: Record<string, ReactNode>, vars?: Vars): ReactNode {
  const keep = Object.fromEntries(Object.keys(nodes).map((k) => [k, `{${k}}`]));
  const text = t(key, { ...vars, ...keep });
  return text.split(/(\{\w+\})/g).map((part, i) => {
    const name = /^\{(\w+)\}$/.exec(part)?.[1];
    return <Fragment key={i}>{name && name in nodes ? nodes[name] : part}</Fragment>;
  });
}
