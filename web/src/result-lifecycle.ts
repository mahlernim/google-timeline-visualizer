import type { Mp4ExportResult } from './mp4-sink';

export interface ActiveExportResult {
  readonly result: Mp4ExportResult;
  readonly url: string;
}

export interface ResultLifecycleOptions {
  readonly revokeObjectUrl: (url: string) => void;
  readonly downloadGraceMs?: number;
  readonly setTimer?: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimer?: (timer: ReturnType<typeof setTimeout>) => void;
}

export interface ResultLifecycle {
  adopt(result: Mp4ExportResult, url: string): void;
  current(): ActiveExportResult | null;
  beginShare(): void;
  endShare(): void;
  markDownloaded(): void;
  release(options?: { immediate?: boolean }): void;
  handlePageHide(): void;
}

interface DetachedEntry {
  readonly result: Mp4ExportResult;
  readonly url: string;
  timer: ReturnType<typeof setTimeout> | null;
  released: boolean;
}

/**
 * Coordinates finished MP4 lifetime across UI replacement, Web Share, downloads, and pagehide.
 * - Active shares defer file removal and Web Lock release until share() settles.
 * - Downloaded OPFS files remain on disk for a grace period so the browser download can finish.
 * - pagehide cancels timers and revokes object URLs without racy teardown deletes; closing the
 *   tab releases the Web Lock so the next startup sweep reclaims any remaining OPFS file.
 */
export function createResultLifecycle(options: ResultLifecycleOptions): ResultLifecycle {
  const downloadGraceMs = options.downloadGraceMs ?? 60_000;
  const setTimer = options.setTimer ?? ((cb, ms) => setTimeout(cb, ms));
  const clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer));

  let active: { result: Mp4ExportResult; url: string; downloaded: boolean } | null = null;
  let shareDepth = 0;
  const pendingShareReleases: Array<{ result: Mp4ExportResult; url: string }> = [];
  const graceEntries = new Set<DetachedEntry>();

  const executeRelease = (entry: { result: Mp4ExportResult; url: string }): void => {
    options.revokeObjectUrl(entry.url);
    void entry.result.release().catch(() => undefined);
  };

  const clearEntry = (entry: DetachedEntry): void => {
    if (entry.released) return;
    entry.released = true;
    if (entry.timer !== null) {
      clearTimer(entry.timer);
      entry.timer = null;
    }
    graceEntries.delete(entry);
    executeRelease(entry);
  };

  const release = (releaseOptions?: { immediate?: boolean }): void => {
    if (!active) return;
    const current = active;
    active = null;

    if (shareDepth > 0 && !releaseOptions?.immediate) {
      pendingShareReleases.push({ result: current.result, url: current.url });
      return;
    }

    if (current.downloaded && current.result.kind === 'opfs' && !releaseOptions?.immediate) {
      const entry: DetachedEntry = {
        result: current.result,
        url: current.url,
        timer: null,
        released: false,
      };
      entry.timer = setTimer(() => clearEntry(entry), downloadGraceMs);
      graceEntries.add(entry);
      return;
    }

    executeRelease(current);
  };

  return {
    adopt(result, url) {
      release();
      active = { result, url, downloaded: false };
    },
    current() {
      return active ? { result: active.result, url: active.url } : null;
    },
    beginShare() {
      shareDepth += 1;
    },
    endShare() {
      shareDepth = Math.max(0, shareDepth - 1);
      if (shareDepth === 0 && pendingShareReleases.length > 0) {
        const queued = pendingShareReleases.splice(0);
        for (const entry of queued) executeRelease(entry);
      }
    },
    markDownloaded() {
      if (active) active.downloaded = true;
    },
    release,
    handlePageHide() {
      for (const entry of [...graceEntries]) {
        if (entry.timer !== null) {
          clearTimer(entry.timer);
          entry.timer = null;
        }
        options.revokeObjectUrl(entry.url);
        entry.released = true;
      }
      graceEntries.clear();
      if (active) {
        options.revokeObjectUrl(active.url);
        active = null;
      }
      for (const entry of pendingShareReleases.splice(0)) {
        options.revokeObjectUrl(entry.url);
      }
    },
  };
}
