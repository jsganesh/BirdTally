# Translating BirdTally

The app's screens are web code, so their text is translated in `src/i18n/`, not in Xcode. The same files serve the website, the iPhone app and a later Android app.

## How it works
- `src/i18n/en.ts` holds the English text, keyed by where it appears (`tabs.today`). English is the source for every translation.
- Each other language is one file, `src/i18n/<code>.ts`, exporting `messages` with some or all of the English keys. A key it leaves out shows in English, so a language can ship half done.
- `src/i18n/languages.ts` lists the languages. Each file loads only when chosen, and the service worker caches it for offline use.
- The app follows the phone's language (`es-MX` gets Spanish, `pt-PT` gets Portuguese (Brazil)), and Setup › App language can override it (`appLanguage` in settings). The picker stays hidden while English is the only language.
- Placeholders are written `{name}`. A message that depends on a number gives plural forms, e.g. `{ one: '{count} bird', other: '{count} birds' }`; the form is chosen per language with `Intl.PluralRules`. Numbers are written the language's way.
- `tests/i18n.test.ts` checks that every translation uses only English keys and the same placeholders.

## What is not translated
- eBird import files stay in English: that is eBird's format.
- Bird names follow Setup › Name languages, from the eBird taxonomy, not the app language.

## Plan
1. Move each screen's text into `en.ts` once the English wording review is merged, so nothing is translated twice.
2. First languages: Spanish (`es`), French (`fr`), German (`de`) and Portuguese (Brazil) (`pt-BR`). Machine translated, with a note in Setup inviting fixes by email.
3. The iPhone's own texts (app name, location, camera and microphone permission messages) go in an `InfoPlist.xcstrings` string catalog in Xcode, which Xcode 27 can translate with a coding agent.
4. Localise the App Store listing and screenshots per language.

## Adding a language
Write `src/i18n/<code>.ts` (`export const messages = { ... }`), add `{ code, name, load: () => import('./<code>') }` to `languages.ts` with the language's own name for itself, then run `npm test`.
