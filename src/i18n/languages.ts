import type { Catalog } from '../core/i18n';
import type { MessageKey } from './en';

/**
 * The app's languages. To add one: write src/i18n/<code>.ts exporting `messages`, then add a line here.
 * `name` is the language's own name for itself, so people can find it whatever language the app is in.
 */
export const LANGUAGES: { code: string; name: string; load?: () => Promise<{ messages: Catalog<MessageKey> }> }[] = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español', load: () => import('./es') },
  { code: 'fr', name: 'Français', load: () => import('./fr') },
  { code: 'de', name: 'Deutsch', load: () => import('./de') },
  { code: 'pt-BR', name: 'Português (Brasil)', load: () => import('./pt-BR') }
];

export const LANGUAGE_CODES = LANGUAGES.map((l) => l.code);

/** Where people send translation fixes. */
export const TRANSLATION_EMAIL = 'philatallypro@gmail.com';
