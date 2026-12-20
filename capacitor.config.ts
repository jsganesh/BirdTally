import type { CapacitorConfig } from '@capacitor/cli';

// iOS app shell. `npm run ios:sync` builds the web app for it (vite --mode native, into dist-native/) and copies it into ios/.
const config: CapacitorConfig = {
  appId: 'com.clicksbyg.birdtally',
  appName: 'BirdTally',
  webDir: 'dist-native',
  ios: {
    // No fixed background colour: the web view then uses the system background, white in light mode and black in
    // dark mode, like the launch screen, so neither mode flashes the other's colour before the page paints.
    // The page already pads for the notch and home bar with env(safe-area-inset-*).
    contentInset: 'never'
  }
};

export default config;
