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

- `vite build --mode native` leaves out the service worker. The app's files are inside the app, so it works offline from the first launch, and iOS web views do not run service workers for app pages anyway. Setup's offline check shows "App installed, works offline".
- The Content Security Policy is the same. Inside the app the page's origin is `capacitor://localhost`, which `'self'` covers, and the only outside host is still `https://api.ebird.org`.
- iPhone only, portrait only (`TARGETED_DEVICE_FAMILY = 1`).
- Location comes from Capacitor's geolocation plugin (`@capacitor/geolocation`), not the web view's `navigator.geolocation`, which gave no fix in the app. It takes one fix per entry, as on the web.
- `Info.plist` explains the two permissions the app asks for: location (where each bird was seen) and microphone (voice notes). iOS stops an app that asks without them. The plugin also needs `NSLocationAlwaysAndWhenInUseUsageDescription`, although the app never asks for background location.
- `ITSAppUsesNonExemptEncryption` is false: the app uses only Apple's standard HTTPS.
- The app icon and launch screen are made from `public/icon.svg` on the app's dark green.

## Check on a real iPhone

These work in Safari but have not yet been tried inside the app:

- Downloading species names and the regional list (requests to `api.ebird.org` from the app).
- Saving an export or backup (share sheet), and importing a backup or `MyEBirdData.csv` (file picker).
- The location prompt on the first bird, and recording a voice note.
- Notebook data staying after the app is closed and reopened.

Keeping data safe on the phone (storage that iOS never clears, backups) is the next stage, not part of this one.
