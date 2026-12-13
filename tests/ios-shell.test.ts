import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import config from '../capacitor.config';

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('iOS shell', () => {
  it('ships the native bundle, which has no service worker', () => {
    expect(config.webDir).toBe('dist-native');
    expect(JSON.parse(read('package.json')).scripts['build:native']).toContain('--mode native --outDir dist-native');
    expect(read('vite.config.ts')).toContain("disable: mode === 'native'");
  });

  it('is an iPhone-only, portrait app', () => {
    expect(read('ios/App/App.xcodeproj/project.pbxproj')).not.toMatch(/TARGETED_DEVICE_FAMILY = "1,2"/);
    const plist = read('ios/App/App/Info.plist');
    expect(plist).not.toContain('UIInterfaceOrientationLandscape');
    expect(plist).not.toContain('~ipad');
  });

  it('includes the native plugins in the Xcode project', () => {
    const pkg = read('ios/App/CapApp-SPM/Package.swift');
    // Location, the share sheet, the file system (automatic copy, shared files) and opened files.
    for (const p of ['CapacitorGeolocation', 'CapacitorShare', 'CapacitorFilesystem', 'CapacitorApp']) expect(pkg).toContain(p);
  });

  it('shows the automatic copy in Files and opens BirdTally files', () => {
    const plist = read('ios/App/App/Info.plist');
    expect(plist).toMatch(/<key>UIFileSharingEnabled<\/key>\s*<true\/>/);
    expect(plist).toMatch(/<key>LSSupportsOpeningDocumentsInPlace<\/key>\s*<true\/>/);
    expect(plist).toContain('<string>public.json</string>');
    // Opened files are security-scoped; the app copies them somewhere the web layer can read.
    expect(read('ios/App/App/App.swift')).toContain('IncomingFile.readableCopy(of: url)');
  });

  it('explains every permission the web app asks for', () => {
    const plist = read('ios/App/App/Info.plist');
    // Location for each sighting (store/settings.ts), voice notes (ui/recorder.ts) and record photos
    // (capturePhoto in ui/util.ts): iOS stops the app without these.
    expect(plist).toMatch(/<key>NSLocationWhenInUseUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/);
    expect(plist).toMatch(/<key>NSMicrophoneUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/);
    expect(plist).toMatch(/<key>NSCameraUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/);
  });
});
