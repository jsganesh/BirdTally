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

  it('includes the native location plugin in the Xcode project', () => {
    expect(read('ios/App/CapApp-SPM/Package.swift')).toContain('CapacitorGeolocation');
  });

  it('explains every permission the web app asks for', () => {
    const plist = read('ios/App/App/Info.plist');
    // Location for each sighting (store/settings.ts) and voice notes (ui/recorder.ts): iOS crashes without these.
    expect(plist).toMatch(/<key>NSLocationWhenInUseUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/);
    expect(plist).toMatch(/<key>NSMicrophoneUsageDescription<\/key>\s*<string>[^<]{20,}<\/string>/);
  });
});
