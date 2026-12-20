/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// Shown at the bottom of Settings in the web app. The iOS app shows its own version and build number instead.
const VERSION: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version;

const POLICY = [
  "default-src 'self'",
  "connect-src 'self' https://api.ebird.org",
  "img-src 'self' blob: data:",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'"
].join('; ');

// The same policy serves the iOS app: there 'self' is capacitor://localhost, and Capacitor's bridge is injected
// natively, so it is not blocked. Native plugins that make their own requests are not covered by connect-src.
// GitHub Pages cannot send headers, so the policy is a <meta> tag. Build only: the dev server injects inline scripts.
const csp = (): Plugin => ({
  name: 'csp-meta',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', injectTo: 'head-prepend', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY } }]
});

// `vite build --mode native` makes the bundle for the iOS app (Capacitor). The app's files ship inside it, so it
// works offline without a service worker, and WKWebView does not run service workers for the app's own pages.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(VERSION) },
  plugins: [
    react(),
    csp(),
    VitePWA({
      disable: mode === 'native',
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'BirdTally',
        short_name: 'BirdTally',
        description: 'Offline bird notebook for photographers',
        theme_color: '#24503a',
        background_color: '#141614',
        display: 'standalone',
        orientation: 'portrait',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff2}'],
        // Taxonomy is stored in IndexedDB, never fetched at runtime by the service worker.
        navigateFallback: 'index.html'
      }
    })
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts']
  }
}));
