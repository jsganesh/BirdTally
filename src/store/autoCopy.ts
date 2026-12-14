import Dexie from 'dexie';
import type { BirdTallyFile } from '../core/merge';
import { validateFile } from '../core/validate';
import { db } from '../db';
import { buildBackup, importFile, type ImportSummary } from './backup';
import { t } from '../i18n';

// ---------- automatic copy (iOS app) ----------
//
// iOS can clear a web view's storage when the phone runs short of space. The app therefore keeps a full backup,
// in the backup file format, in its own Documents folder, which iOS never clears, which the iPhone's own backup
// includes, and which the Files app shows as On My iPhone › BirdTally. If the notebook is ever found empty while a
// copy exists, the user is offered the copy back. Like any backup it leaves out the eBird history and the API key.

/** The few file operations the copy needs, so tests can use memory instead of the phone's file system. */
export interface CopyFiles {
  read(path: string): Promise<string | undefined>;
  write(path: string, text: string): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  remove(path: string): Promise<void>;
}

export const COPY_FOLDER = 'Automatic copy';
const LATEST = `${COPY_FOLDER}/birdtally-auto-latest.json`;
const PREVIOUS = `${COPY_FOLDER}/birdtally-auto-previous.json`;
const SAVING = `${COPY_FOLDER}/birdtally-auto-saving.json`;
/** Newest first. SAVING is only complete when LATEST is missing; a half-written one fails validation and is skipped. */
const READ_ORDER = [LATEST, SAVING, PREVIOUS];

export interface FoundCopy {
  path: string;
  text: string;
  savedAt: string;
  entries: number;
}

export interface CopyStatus {
  savedAt?: string;
  bytes?: number;
  error?: string;
  /** A copy is waiting for the user to restore it or set it aside; nothing is written until then. */
  offer?: Omit<FoundCopy, 'text'>;
}

const entriesIn = (f: BirdTallyFile) => f.sightings.filter((s) => !s.deleted).length;

/** The newest copy that is a complete, valid BirdTally file. */
export async function findCopy(files: CopyFiles): Promise<FoundCopy | undefined> {
  for (const path of READ_ORDER) {
    const text = await files.read(path).catch(() => undefined);
    if (!text) continue;
    try {
      const f = validateFile(JSON.parse(text));
      return { path, text, savedAt: f.exportedAt, entries: entriesIn(f) };
    } catch {
      /* damaged or half written: try the next one */
    }
  }
  return undefined;
}

/** Writes a new copy without ever leaving the folder with no complete copy in it. */
export async function writeCopy(files: CopyFiles): Promise<{ savedAt: string; bytes: number }> {
  const file = await buildBackup('backup');
  const text = JSON.stringify(file);
  await files.write(SAVING, text);
  const hadLatest = (await files.read(LATEST).catch(() => undefined)) !== undefined;
  if (hadLatest) {
    await files.remove(PREVIOUS).catch(() => undefined);
    await files.rename(LATEST, PREVIOUS);
  }
  await files.rename(SAVING, LATEST);
  return { savedAt: file.exportedAt, bytes: text.length };
}

async function notebookIsEmpty() {
  return (await db.trips.count()) + (await db.outings.count()) + (await db.sightings.count()) === 0;
}

/**
 * Decides what to do at launch. An empty notebook next to a copy with entries means storage was cleared:
 * offer the copy back and write nothing until the user chooses. A notebook with entries and no copy (the first
 * launch of this version) gets its first copy now.
 */
export async function checkAtLaunch(files: CopyFiles): Promise<{ offer?: FoundCopy; wrote?: { savedAt: string; bytes: number } }> {
  const copy = await findCopy(files);
  const empty = await notebookIsEmpty();
  if (empty && copy && copy.entries > 0) return { offer: copy };
  if (!empty && !copy) return { wrote: await writeCopy(files) };
  return {};
}

/** Merges the copy into the notebook, through the same checks as any imported file. */
export async function restoreCopy(copy: FoundCopy): Promise<ImportSummary> {
  return importFile(copy.text);
}

/** Keeps the copy under another name, so starting afresh can never overwrite it. */
export async function setCopyAside(files: CopyFiles, copy: FoundCopy, now = new Date()): Promise<string> {
  const to = `${COPY_FOLDER}/birdtally-set-aside-${now.toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
  await files.rename(copy.path, to);
  return to;
}

// ---------- keeping the copy current ----------

const WATCHED = /^idb:\/\/[^/]+\/(trips|outings|sightings|media|mediaBlobs|exports|conflicts)\//;

/** Keeps the copy current: 20 seconds after the last change, and whenever the app goes to the background. */
export class CopyKeeper {
  status: CopyStatus = {};
  private listeners = new Set<() => void>();
  private dirty = false;
  private paused = true;
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;

  constructor(
    private files: CopyFiles,
    private quietMs = 20_000
  ) {}

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  private set(next: CopyStatus) {
    this.status = next;
    this.listeners.forEach((fn) => fn());
  }

  /** Starts watching the database. Call once. */
  async start() {
    Dexie.on('storagemutated', (parts) => {
      if (Object.keys(parts).some((k) => WATCHED.test(k))) this.changed();
    });
    try {
      const r = await checkAtLaunch(this.files);
      if (r.offer) {
        const { text: _text, ...offer } = r.offer;
        return this.set({ offer });
      }
      const found = r.wrote ?? (await findCopy(this.files).then((c) => c && { savedAt: c.savedAt, bytes: c.text.length }));
      this.set({ ...found });
    } catch (e) {
      this.set({ error: (e as Error).message });
    }
    this.paused = false;
    if (this.dirty) this.schedule();
  }

  changed() {
    this.dirty = true;
    if (!this.paused) this.schedule();
  }

  private schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), this.quietMs);
  }

  /** Writes now if anything changed. Safe to call often. */
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.paused || !this.dirty) return this.running;
    if (this.running) return this.running.then(() => this.flush());
    this.dirty = false;
    this.running = writeCopy(this.files)
      .then((w) => this.set({ savedAt: w.savedAt, bytes: w.bytes }))
      .catch((e) => {
        this.dirty = true;
        this.set({ ...this.status, error: (e as Error).message });
      })
      .finally(() => (this.running = undefined));
    return this.running;
  }

  /** The user chose: restore the copy, or keep it aside and start with an empty notebook. Writing resumes either way. */
  async resolveOffer(choice: 'restore' | 'set-aside'): Promise<ImportSummary | string> {
    const copy = await findCopy(this.files);
    if (!copy) throw new Error(t('copy.gone'));
    const result = choice === 'restore' ? await restoreCopy(copy) : await setCopyAside(this.files, copy);
    this.set({ savedAt: copy.savedAt, bytes: copy.text.length });
    this.paused = false;
    this.dirty = true;
    await this.flush();
    return result;
  }
}
