import { OPFS_EXPORT_DIR, OPFS_FILE_PATTERN, isNotFoundError } from './opfs-protocol';
import type { OpfsDirectoryHandleLike } from './opfs-protocol';

export const OPFS_LOCK_PREFIX = 'tlv-opfs-export:';

export interface LockRequestOptions {
  readonly mode: 'exclusive';
  readonly ifAvailable?: boolean;
}

export interface ExportLockManager {
  request<T>(
    name: string,
    options: LockRequestOptions,
    callback: (lock: unknown | null) => Promise<T> | T,
  ): Promise<T>;
}

export interface HeldExportLock {
  release(): Promise<void>;
}

export interface OpfsSweepEnv {
  readonly getRoot?: () => Promise<OpfsDirectoryHandleLike>;
  readonly locks?: ExportLockManager;
}

let fallbackCounter = 0;

export function createUniqueExportFileName(): string {
  const uuid = typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : `${Date.now().toString(36)}-${(++fallbackCounter).toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `export-${uuid}.mp4`;
}

export function exportLockName(fileName: string): string {
  return OPFS_LOCK_PREFIX + fileName;
}

/**
 * Holds an exclusive Web Lock for the entire lifetime of an export file (writing, preview,
 * download, and share). Callers await the returned release() only once the file is removed.
 */
export async function acquireExportLock(
  locks: ExportLockManager,
  fileName: string,
): Promise<HeldExportLock> {
  let resolveRelease!: () => void;
  let resolveGranted!: () => void;
  let rejectGranted!: (error: unknown) => void;
  let settled = false;

  const granted = new Promise<void>((resolve, reject) => {
    resolveGranted = resolve;
    rejectGranted = reject;
  });
  const releaseSignal = new Promise<void>((resolve) => {
    resolveRelease = resolve;
  });

  const lockDone = locks.request(exportLockName(fileName), { mode: 'exclusive' }, async () => {
    settled = true;
    resolveGranted();
    await releaseSignal;
  }).catch((error) => {
    if (!settled) rejectGranted(error);
  });

  await granted;

  let released = false;
  return {
    async release(): Promise<void> {
      if (released) return lockDone;
      released = true;
      resolveRelease();
      await lockDone;
    },
  };
}

/**
 * Removes leftover temporary export files whose Web Lock is free. Files actively owned by
 * another tab (encoding or finished and still displayed/shared) are skipped safely.
 */
export async function sweepOrphanOpfsExports(env?: OpfsSweepEnv): Promise<number> {
  const locks = env?.locks ?? (globalThis.navigator as Navigator & { locks?: ExportLockManager } | undefined)?.locks;
  const getRoot = env?.getRoot ?? (
    typeof globalThis.navigator?.storage?.getDirectory === 'function'
      ? () => globalThis.navigator.storage.getDirectory() as unknown as Promise<OpfsDirectoryHandleLike>
      : undefined
  );
  if (!locks || !getRoot) return 0;

  let dir: OpfsDirectoryHandleLike;
  try {
    const root = await getRoot();
    dir = await root.getDirectoryHandle(OPFS_EXPORT_DIR, { create: false });
  } catch (error) {
    if (!isNotFoundError(error)) {
      // Best-effort sweep; never block app startup.
    }
    return 0;
  }
  if (typeof dir.entries !== 'function') return 0;

  const candidates: string[] = [];
  try {
    for await (const [name] of dir.entries()) {
      if (OPFS_FILE_PATTERN.test(name)) candidates.push(name);
    }
  } catch {
    return 0;
  }

  let removed = 0;
  for (const name of candidates) {
    try {
      const deleted = await locks.request(
        exportLockName(name),
        { mode: 'exclusive', ifAvailable: true },
        async (lock) => {
          if (lock === null) return false;
          try {
            await dir.removeEntry(name);
            return true;
          } catch (error) {
            return isNotFoundError(error);
          }
        },
      );
      if (deleted) removed += 1;
    } catch {
      // Skip entries that fail lock acquisition or deletion.
    }
  }
  return removed;
}
