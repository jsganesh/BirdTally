import type { CapacitorConfig } from '@capacitor/cli';

// iOS app shell. `npm run ios:sync` builds the web app for it (vite --mode native, into dist-native/) and copies it into ios/.
const config: CapacitorConfig = {
  appId: 'com.clicksbyg.birdtally',
  appName: 'BirdTally',
  webDir: 'dist-native',
  backgroundColor: '#141614',
  ios: {
    // Matches the theme colour, so there is no white flash before the page paints.
    backgroundColor: '#141614',
    // The page already pads for the notch and home bar with env(safe-area-inset-*).
    contentInset: 'never'
  }
};

export default config;
