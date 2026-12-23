import type { Mp4ExportResult } from './mp4-sink';

export interface ActiveExportResult {
  readonly result: Mp4ExportResult;
  readonly url: string;
}

export interface ResultLifecycleOptions {
  readonly revokeObjectUrl: (url: string) => void;
  readonly downloadGraceMs?: number;
  readonly now?: () => number;
  readonly setTimer?: (callback: () => void, ms: number) => ReturnType<typeof setTimeout>;
  readonly clearTimer?: (timer: ReturnType<typeof setTimeout>) => void;
}

export interface ResultLifecycle {
  adopt(result: Mp4ExportResult, url: string): void;
  current(): ActiveExportResult | null;
  beginShare(): () => void;
  markDownloaded(): void;
  release(options?: { immediate?: boolean }): void;
  handlePageHide(): void;
}

interface ResultRecord {
  readonly result: Mp4ExportResult;
  readonly url: string;
  downloadedAt: number | null;
  pendingShares: number;
  retired: boolean;
  released: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

/**
 * Coordinates finished MP4 lifetime across UI replacement, Web Share, downloads, and pagehide.
 * - Pending shares are tracked per result so an unsettled share on an older result cannot block
 *   cleanup of later results, and a downloaded result keeps its grace period after share settles.
 * - Downloaded OPFS files remain on disk for a grace period so the browser download can finish.
 * - pagehide attempts best-effort release for idle results while leaving active shares/downloads
 *   untouched (leftovers are reclaimed by the next startup sweep).
 */
export function createResultLifecycle(options: ResultLifecycleOptions): ResultLifecycle {
  const downloadGraceMs = options.downloadGraceMs ?? 60_000;
  const now = options.now ?? (() => Date.now());
  const setTimer = options.setTimer ?? ((cb, ms) => setTimeout(cb, ms));
  const clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer));

  let active: ResultRecord | null = null;
  const detached = new Set<ResultRecord>();

  const remainingDownloadGraceMs = (record: ResultRecord): number => {
    if (record.downloadedAt === null || record.result.kind !== 'opfs') return 0;
    return Math.max(0, downloadGraceMs - (now() - record.downloadedAt));
  };

  const cancelTimer = (record: ResultRecord): void => {
    if (record.timer !== null) {
      clearTimer(record.timer);
      record.timer = null;
    }
  };

  const executeRelease = (record: ResultRecord): void => {
    if (record.released) return;
    record.released = true;
    cancelTimer(record);
    detached.delete(record);
    options.revokeObjectUrl(record.url);
    void record.result.release().catch(() => undefined);
  };

  const scheduleGrace = (record: ResultRecord, delayMs: number): void => {
    if (record.released || record.timer !== null) return;
    detached.add(record);
    record.timer = setTimer(() => executeRelease(record), delayMs);
  };

  const settleRetired = (record: ResultRecord, immediate: boolean): void => {
    if (record.released) return;
    if (record.pendingShares > 0 && !immediate) {
      detached.add(record);
      return;
    }
    const remaining = remainingDownloadGraceMs(record);
    if (remaining > 0 && !immediate) {
      scheduleGrace(record, remaining);
      return;
    }
    executeRelease(record);
  };

  const release = (releaseOptions?: { immediate?: boolean }): void => {
    if (!active) return;
    const current = active;
    active = null;
    current.retired = true;
    settleRetired(current, releaseOptions?.immediate === true);
  };

  return {
    adopt(result, url) {
      release();
      active = {
        result,
        url,
        downloadedAt: null,
        pendingShares: 0,
        retired: false,
        released: false,
        timer: null,
      };
    },
    current() {
      return active ? { result: active.result, url: active.url } : null;
    },
    beginShare() {
      const record = active;
      if (!record) return () => undefined;
      record.pendingShares += 1;
      let ended = false;
      return () => {
        if (ended) return;
        ended = true;
        record.pendingShares = Math.max(0, record.pendingShares - 1);
        if (record.retired && record.pendingShares === 0) {
          settleRetired(record, false);
        }
      };
    },
    markDownloaded() {
      if (active) active.downloadedAt = now();
    },
    release,
    handlePageHide() {
      for (const record of [...detached]) {
        cancelTimer(record);
        options.revokeObjectUrl(record.url);
        record.released = true;
      }
      detached.clear();
      if (active) {
        const current = active;
        active = null;
        current.retired = true;
        if (current.pendingShares === 0 && remainingDownloadGraceMs(current) === 0) {
          executeRelease(current);
        } else {
          options.revokeObjectUrl(current.url);
          current.released = true;
        }
      }
    },
  };
}
