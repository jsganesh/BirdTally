export type Spelling = 'us' | 'uk';

/** Words the app writes in US form and shows in UK form when the user picks UK spelling. */
const UK_FORMS: [RegExp, string][] = [
  [/\bKilometers\b/g, 'Kilometres'],
  [/\bkilometers\b/g, 'kilometres'],
  [/\blicense\b/g, 'licence'],
  [/\bbehavior\b/g, 'behaviour']
];

/** Text is written in US spelling. Only the display changes: files made for eBird always stay US. */
export function spell(text: string, mode: Spelling): string {
  return mode === 'uk' ? UK_FORMS.reduce((t, [from, to]) => t.replace(from, to), text) : text;
}

/** The saved choice, else UK for English devices set to a UK-style region, else US. */
export function spellingOf(saved: Spelling | undefined, language: string | undefined): Spelling {
  if (saved) return saved;
  return /^en-(GB|NZ|AU|IE|IN|ZA)\b/i.test(language ?? '') ? 'uk' : 'us';
}
