/**
 * App text in other languages. Pure rules, no browser APIs.
 * English is the source: every other language may leave a message out, and English is shown instead.
 */

/** A message: plain text, or one text per plural form ("one", "other", ...) chosen by the number in {count}. */
export type Message = string | Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };
export type Catalog<K extends string = string> = Partial<Record<K, Message>>;
export type Vars = Record<string, string | number>;

/**
 * The app language for a list of preferred languages (the phone's, best first).
 * An exact match wins ("pt-BR"), then the same base language ("es-MX" gets "es", "pt-PT" gets "pt-BR").
 */
export function pickLanguage(preferred: readonly string[], available: readonly string[], fallback = 'en'): string {
  const lower = available.map((a) => a.toLowerCase());
  for (const p of preferred) {
    const want = p.toLowerCase();
    const exact = lower.indexOf(want);
    if (exact >= 0) return available[exact];
    const base = want.split('-')[0];
    const sameBase = lower.findIndex((a) => a.split('-')[0] === base);
    if (sameBase >= 0) return available[sameBase];
  }
  return fallback;
}

/** Fill {name} placeholders, choosing the plural form from vars.count. Unknown placeholders are left as they are. */
export function format(message: Message, vars: Vars | undefined, lang: string): string {
  let text: string;
  if (typeof message === 'string') text = message;
  else {
    const n = Number(vars?.count ?? 0);
    const form = new Intl.PluralRules(lang).select(n);
    text = message[form] ?? message.other;
  }
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => {
    const v = vars[name];
    if (v === undefined) return whole;
    return typeof v === 'number' ? v.toLocaleString(lang) : v;
  });
}

/** Look a key up in the language's catalog, falling back to English. */
export function translate<K extends string>(key: K, vars: Vars | undefined, lang: string, catalog: Catalog<K> | undefined, english: Record<K, Message>): string {
  const own = catalog?.[key];
  return own !== undefined ? format(own, vars, lang) : format(english[key], vars, 'en');
}

/** The placeholder names in a message, so a translation can be checked against English. */
export function placeholders(message: Message): string[] {
  const texts = typeof message === 'string' ? [message] : Object.values(message);
  return [...new Set(texts.flatMap((t) => [...(t ?? '').matchAll(/\{(\w+)\}/g)].map((m) => m[1])))].sort();
}
