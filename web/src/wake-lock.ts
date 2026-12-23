export interface WakeLockLike {
  readonly released: boolean;
  release(): Promise<void>;
  addEventListener?(type: 'release', listener: () => void): void;
  removeEventListener?(type: 'release', listener: () => void): void;
}

export interface VisibilityDocumentLike {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface ExportWakeLockController {
  acquire(): Promise<void>;
  release(): Promise<void>;
}

/**
 * Holds a screen wake lock for the duration of an export and re-acquires it when the page
 * returns to the foreground while the same export is still active. Any request that resolves
 * after release() is released immediately so a cancelled export never keeps the screen awake.
 */
export function createExportWakeLock(
  requestLock: () => Promise<WakeLockLike | null>,
  doc: VisibilityDocumentLike,
): ExportWakeLockController {
  let active = false;
  let sentinel: WakeLockLike | null = null;
  let pending: Promise<void> | null = null;

  const onSentinelRelease = (): void => {
    sentinel = null;
  };

  const attach = (lock: WakeLockLike): void => {
    sentinel = lock;
    lock.addEventListener?.('release', onSentinelRelease);
  };

  const detach = (lock: WakeLockLike | null): void => {
    lock?.removeEventListener?.('release', onSentinelRelease);
  };

  const requestOnce = (): Promise<void> => {
    if (!active || pending || (sentinel && !sentinel.released)) return pending ?? Promise.resolve();
    const run = (async () => {
      let acquired: WakeLockLike | null = null;
      try {
        acquired = await requestLock();
      } catch {
        acquired = null;
      }
      if (!acquired) return;
      if (!active) {
        await acquired.release().catch(() => undefined);
        return;
      }
      attach(acquired);
    })();
    const task = run.finally(() => {
      if (pending === task) pending = null;
    });
    pending = task;
    return task;
  };

  const onVisibilityChange = (): void => {
    if (active && doc.visibilityState === 'visible' && !pending && (!sentinel || sentinel.released)) {
      void requestOnce();
    }
  };

  return {
    async acquire(): Promise<void> {
      if (active) return;
      active = true;
      doc.addEventListener('visibilitychange', onVisibilityChange);
      await requestOnce();
    },
    async release(): Promise<void> {
      if (!active) return;
      active = false;
      doc.removeEventListener('visibilitychange', onVisibilityChange);
      const current = sentinel;
      sentinel = null;
      detach(current);
      await current?.release().catch(() => undefined);
      await pending?.catch(() => undefined);
    },
  };
}

export function createBrowserExportWakeLock(): ExportWakeLockController {
  return createExportWakeLock(
    () => navigator.wakeLock?.request('screen').catch(() => null) ?? Promise.resolve(null),
    document,
  );
}
