// iOS app only: started once from main.tsx. Keeps the automatic copy current and receives files that other apps
// (Files, AirDrop, Mail) open in BirdTally.
import { App } from '@capacitor/app';
import { requestPersistentStorage } from '../store';
import { CopyKeeper } from '../store/autoCopy';
import { clearShareCache, documentFiles } from './files';

export const keeper = new CopyKeeper(documentFiles);

type IncomingListener = (url: string) => void;
const incoming = new Set<IncomingListener>();
const queued: string[] = [];
const seen = new Set<string>();

function receive(url: string) {
  // Only files. The native side copies each one to a fresh temporary path, so a path seen before is a repeat.
  if (!url.startsWith('file:') || seen.has(url)) return;
  seen.add(url);
  if (incoming.size) incoming.forEach((fn) => fn(url));
  else queued.push(url);
}

/** Calls back with the file:// URL of each file opened in BirdTally, including one that launched the app. */
export function onIncomingFile(fn: IncomingListener) {
  incoming.add(fn);
  queued.splice(0).forEach(fn);
  return () => void incoming.delete(fn);
}

export async function startNative() {
  void requestPersistentStorage();
  void clearShareCache();
  void keeper.start();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void keeper.flush();
  });
  await App.addListener('pause', () => void keeper.flush());
  await App.addListener('appUrlOpen', (e) => receive(e.url));
  const launch = await App.getLaunchUrl();
  if (launch?.url) receive(launch.url);
}
