# Building the iOS app

BirdTally's iPhone app is the same web app inside a native shell made with [Capacitor 9](https://capacitorjs.com/docs). The web code in `src/` is shared; `ios/` holds the Xcode project. Android will be added later from the same code.

## What you need

- A Mac with Xcode 27 or later (`xcodebuild -version`) and its command line tools. Capacitor 9 needs Xcode 27.
- Node 24 or later (`node -v`). Capacitor 9's command line tool needs it.
- An Apple developer account for running on a real iPhone. A free personal team is enough for your own phone; TestFlight and the App Store need the paid membership.

Swift packages are managed by Swift Package Manager, so CocoaPods is not needed.

## First build

```sh
npm ci
npm run ios:sync   # builds the web app for iOS into dist-native/ and copies it into ios/
npm run ios:open   # opens ios/App/App.xcodeproj in Xcode
```

In Xcode:

1. Select the **App** project, then the **App** target, then **Signing & Capabilities**.
2. Tick **Automatically manage signing** and choose your **Team**.
3. The bundle identifier is `com.clicksbyg.birdtally`. If you change it, change `appId` in `capacitor.config.ts` to match.
4. Choose an iPhone simulator at the top and press **Run** (⌘R).

To run on your own iPhone, plug it in, turn on **Settings › Privacy & Security › Developer Mode**, choose it as the run destination and press Run. The first time, trust the developer profile in **Settings › General › VPN & Device Management**.

## After changing the web app

Run `npm run ios:sync` again, then Run in Xcode. Xcode does not rebuild the web app itself.

## How the iOS build differs from the website

- `vite build --mode native` leaves out the service worker. The app's files are inside the app, so it works offline from the first launch, and iOS web views do not run service workers for app pages anyway. the Trip page's offline check shows "App installed, works offline".
- The Content Security Policy is the same. Inside the app the page's origin is `capacitor://localhost`, which `'self'` covers, and the only outside host is still `https://api.ebird.org`.
- iPhone only, portrait only (`TARGETED_DEVICE_FAMILY = 1`).
- Location comes from Capacitor's geolocation plugin (`@capacitor/geolocation`), not the web view's `navigator.geolocation`, which gave no fix in the app. It takes one fix per entry, as on the web.
- `Info.plist` explains the three permissions the app can ask for: location (where each bird was seen), microphone (voice notes) and camera (record photos, through the photo button's file input). iOS stops an app that asks without them. The plugin also needs `NSLocationAlwaysAndWhenInUseUsageDescription`, although the app never asks for background location. Choosing an existing photo uses iOS's photo picker, which needs no permission.
- `ITSAppUsesNonExemptEncryption` is false: the app uses only Apple's standard HTTPS.
- The app icon is `ios/App/App/AppIcon.icon`, an Icon Composer document (Xcode › Open Developer Tool › Icon Composer) made from `docs/icon/layers/`: `dawn/` is the default look, `dusk/` the dark one. The clear and tinted looks hide the sky, so the glass shows, and use pale birds and fence. Xcode allows at most four groups. Xcode also makes the flat icon for iOS 17 and 18 from it, so `AppIcon.appiconset` is only a spare.
- The launch screen is made from `public/icon.svg` on the app's dark green.

## Keeping data safe

iOS can clear a web view's storage (IndexedDB) when the phone runs short of space, and the web view's `navigator.storage.persist()` promises nothing in an app. So the app does not rely on it:

- **Automatic copy** (`src/store/autoCopy.ts`, `src/native/`): a full backup file in the app's Documents folder, which iOS never clears and which the iPhone's own backup includes. It is written 20 seconds after the last change to the notebook and when the app goes to the background, as `Automatic copy/birdtally-auto-latest.json`, keeping the one before as `…-previous.json`. A new copy is written to `…-saving.json` first and renamed, so the folder always holds one complete copy.
- **At launch**, an empty notebook next to a copy with entries means storage was cleared. A banner offers the copy back, and nothing is written until the user restores it or sets it aside (renamed `birdtally-set-aside-<time>.json`).
- `UIFileSharingEnabled` and `LSSupportsOpeningDocumentsInPlace` show the Documents folder in the Files app as On My iPhone › BirdTally.
- **Saving files**: exports and backups go through Capacitor's Share plugin (the iOS share sheet: Save to Files, AirDrop, Mail), from a copy in the app's cache that is cleared at the next launch.
- **Opening files**: BirdTally is listed for JSON files (`CFBundleDocumentTypes`, as an alternate handler). `App.swift` copies an opened file out of its security scope into the temporary folder, and the web app merges it with the same checks as **Import / merge a file**, then deletes the copy. Picking a file in Settings still uses the web view's file input, which opens the iOS document picker.

## Check on a real iPhone

These work in Safari or the simulator but need a check on the phone:

- Downloading species names and the regional list (requests to `api.ebird.org` from the app).
- **Share sheet:** Settings › Save backup file, and an eBird CSV from Checklists. Try Save to Files and AirDrop; cancelling should do nothing.
- **Import:** Settings › Import / merge a file, and History › import `MyEBirdData.csv` (document picker).
- **Open in BirdTally:** AirDrop a backup or trip file to the phone, or tap one in Files, and choose BirdTally. A note should say what was merged.
- **Automatic copy:** add a bird, wait 20 seconds or leave the app, then look in Files › On My iPhone › BirdTally › Automatic copy. Trip should show the time it was saved.
- **Restore:** in the simulator, add a few birds, leave the app, then delete the web view's data (Device › Erase is too much; instead delete `Library/WebKit` in the app's data container, found with `xcrun simctl get_app_container booted com.clicksbyg.birdtally data`). Relaunch: the restore banner should appear and **Restore it** should bring the birds back.
- The location prompt on the first bird, the camera prompt on the first photo, and recording a voice note.
- **Larger Text:** in Settings › Accessibility › Display & Text Size › Larger Text, turn on Larger Accessibility Sizes and drag to the largest size, then switch back to BirdTally. Text should grow without a restart; the Voice note, Photo and Unknown bird buttons should stack in one column; nothing should be cut off on Today, Notebook, Checklists, Settings or a bird's sheet. Then set it back to the default and check nothing changed from before. The app reads the size from the `-apple-system-body` font (`src/ui/textScale.ts`).
