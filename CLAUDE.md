# BirdTally

Offline field notebook for bird photographers. Installable PWA: log birds with no signal, then export eBird Record Format CSV files that the user uploads to eBird themselves. Release 1 (version 0.1.0). Not affiliated with the Cornell Lab of Ornithology.

## Commands
Node 24 or later (Capacitor 9's CLI needs it).
```sh
npm ci            # install (package versions are pinned exactly: .npmrc save-exact=true)
npm test          # vitest run: unit, storage, end-to-end and property tests
npm run typecheck # tsc -b
npm run dev       # Vite dev server on 127.0.0.1 (port 5173)
npm run build     # tsc -b && vite build, into dist/
npm run preview   # serves dist/ on 127.0.0.1; use this to test the service worker (port 4173)
npm run ios:sync  # vite build --mode native into dist-native/ (no service worker), then cap sync ios
npm run ios:open  # opens the Xcode project (macOS, Xcode 27+)
```
`.claude/launch.json` defines `birdtally` (preview, 4173) and `birdtally-dev` (dev, 5173).

## Deploy
Every pull request except `*.md` or `docs/`-only ones runs `.github/workflows/test.yml` (`npm ci`, `npm test`, `npm run build`, then `npm run ios:sync` and a check that `ios/` matches what is committed).
Pushing to `main` runs `.github/workflows/pages.yml` (pushes that change only `*.md` or `docs/` skip it): `npm ci`, `npm test`, `npm run build`, then publishes `dist/` to GitHub Pages. Failing tests block the deploy.

## Git
- Branch from up-to-date `main` (`claude/<topic>`). Never commit to `main`.
- Run the tests, commit, push and open a pull request without asking. Give the owner the link.
- Wait for every check to finish (they can take a minute to appear). All green: merge with a merge commit, delete the branch, update local `main` if there is one. Tell the owner.
- Never merge on red, pending or no checks. Say which and stop.
- Never use auto-merge: GitHub requires no checks here, so it merges at once.
- Merging to `main` publishes the web app.
- The iOS app ships separately: ask before tags, releases, TestFlight or App Store uploads. Never touch Keychain secrets.
- CI checks that `ios/` is in sync but does not build the iOS app. If a change touches `ios/`, `src/native/` or Capacitor, build the app before merging. Where Xcode is not available, ask the owner and do not merge.
- These rules replace any "ask before every push" in project instructions or memory.

## Stack
React 19, TypeScript 7, Vite 8, Dexie (IndexedDB), vite-plugin-pwa, Vitest 5 with fake-indexeddb. No backend.
iOS app: Capacitor 9 shell with Swift Package Manager (`capacitor.config.ts`, `ios/`). See `docs/IOS.md`.

## Layout
```
src/core/    pure TypeScript rules, no browser APIs: types, taxonomy, outings, checklist, ebirdCsv, merge, records, region, validate, geotime, clearing, hints, history
src/db.ts    Dexie schema
src/store/   every user action is one atomic local write (settings, sightings, outings, backup, conflicts, ebirdApi, history)
src/i18n/    app text: en.ts (English source), one file per language, languages.ts (see docs/TRANSLATION.md)
src/ui/      React screens: Today, Notebook, Checklists, Setup, and dialogs
src/native/  iOS app only: Capacitor file system, share sheet and opened files (src/store/autoCopy.ts keeps the automatic copy)
ios/         Xcode project (Capacitor). Info.plist holds the location, microphone and camera permission texts
tests/       one *.test.ts per area, plus e2e.test.ts through the real storage layer
docs/        01-feasibility-and-architecture.md, 02-requirements.md, USER-GUIDE.md, superpowers/specs/
```

## Constraints
- Keep `src/core/` free of browser APIs so it can be reused on other platforms.
- Data stays on the device in IndexedDB. In the iOS app, an automatic copy in the backup format is also kept in the app's Documents folder, because iOS can clear a web view's storage. The only network calls are the eBird taxonomy download (`api.ebird.org`, no key) and, when the user adds their own key, the regional species list.
- The built app sets a Content Security Policy through a `<meta>` tag (`POLICY` in `vite.config.ts`, build only). `connect-src` allows only `'self'` and `https://api.ebird.org`. A new network host needs a change there. The iOS app uses the same policy ('self' is `capacitor://localhost` there).
- eBird has no public submission API. The app never signs in to eBird or Merlin and never submits for the user. A file is "Ready", then "Exported", then "Submitted" only when the user records the S-number.
- eBird CSV export: 19 columns, no header row, at most 1 MB per file, no double quotes and no line breaks in fields.
- Backup and trip file: JSON with `format: "birdtally"`, `formatVersion: 2`. Version 1 files must keep importing. Each record carries `updatedAt`, `deviceId` and an edit `history`. Merging keeps both versions on a clash. An imported file is validated first, and a damaged file stores nothing.
- Deleted entries stay restorable until the user clears them. Clearing keeps a blank "deleted" mark so merges and old backups cannot bring them back.
- The eBird history (`MyEBirdData.csv` import, table `history`) stays on the device and is never part of backups or trip files. Never commit a user's file.
- Never store or commit the user's eBird API key. It lives only on the device.
- A species line is never silently summed (`checklist.ts`).

## Docs
- `docs/TRANSLATION.md`: how app text is translated; eBird files stay in English.
- `docs/01-feasibility-and-architecture.md`: what eBird allows, with sources. It calls the app "Field Ledger", a working name.
- `docs/02-requirements.md`, `docs/USER-GUIDE.md`, `docs/IOS.md` (building the iPhone app).
- `docs/superpowers/specs/`: design specs for the GPS cross-check and the unusual-bird warning.
- `SECURITY.md`: vulnerability reporting.
