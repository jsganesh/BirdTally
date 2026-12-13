// iOS app only: the phone's file system and share sheet, through Capacitor's plugins. The website bundles these
// small modules too but never calls them (every caller checks Capacitor.isNativePlatform() first).
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { CopyFiles } from '../store/autoCopy';

/** The app's Documents folder: kept by iOS, in the iPhone's backup, and shown in Files as On My iPhone › BirdTally. */
export const documentFiles: CopyFiles = {
  async read(path) {
    try {
      return (await Filesystem.readFile({ path, directory: Directory.Documents, encoding: Encoding.UTF8 })).data as string;
    } catch {
      return undefined;
    }
  },
  async write(path, text) {
    await Filesystem.writeFile({ path, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
  },
  async rename(from, to) {
    await Filesystem.rename({ from, to, directory: Directory.Documents, toDirectory: Directory.Documents });
  },
  async remove(path) {
    await Filesystem.deleteFile({ path, directory: Directory.Documents });
  }
};

const SHARE_FOLDER = 'Share';

function blobToBase64(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

/**
 * Opens the iOS share sheet for a file (Save to Files, AirDrop, Mail…). The file is written to the app's cache
 * first, because the sheet shares files by path. Cancelling throws an AbortError, as the web share sheet does.
 */
export async function shareFile(name: string, data: string | Blob): Promise<void> {
  const path = `${SHARE_FOLDER}/${name}`;
  const written =
    typeof data === 'string'
      ? await Filesystem.writeFile({ path, data, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true })
      : await Filesystem.writeFile({ path, data: await blobToBase64(data), directory: Directory.Cache, recursive: true });
  try {
    await Share.share({ title: name, files: [written.uri] });
  } catch (e) {
    if (/cancel/i.test((e as Error).message ?? '')) throw new DOMException('Share cancelled', 'AbortError');
    throw e;
  }
}

/** Shared files are copies; remove the ones left from earlier sessions so backups do not pile up in the cache. */
export async function clearShareCache(): Promise<void> {
  await Filesystem.rmdir({ path: SHARE_FOLDER, directory: Directory.Cache, recursive: true }).catch(() => undefined);
}

/** Reads a file another app handed to BirdTally (the native side has already copied it somewhere readable). */
export async function readIncoming(url: string, maxBytes: number): Promise<string> {
  const { size } = await Filesystem.stat({ path: url });
  if (size > maxBytes) throw new Error(`the file is ${(size / 1e6).toFixed(0)} MB; the limit is ${maxBytes / 1e6} MB.`);
  return (await Filesystem.readFile({ path: url, encoding: Encoding.UTF8 })).data as string;
}

export async function removeIncoming(url: string): Promise<void> {
  await Filesystem.deleteFile({ path: url }).catch(() => undefined);
}
