import { describe, expect, it, vi } from 'vitest';
import type { Mp4ExportResult } from './mp4-sink';
import { createResultLifecycle } from './result-lifecycle';

function fakeResult(kind: 'opfs' | 'memory' = 'opfs'): Mp4ExportResult & { releaseMock: ReturnType<typeof vi.fn> } {
  const releaseMock = vi.fn(async () => undefined);
  return {
    file: new File([new Uint8Array(12)], 'timeline-journey.mp4', { type: 'video/mp4' }),
    size: 12,
    kind,
    release: releaseMock,
    releaseMock,
  };
}

describe('result lifecycle', () => {
  it('defers object URL revocation and OPFS deletion while share() is pending', () => {
    const revoke = vi.fn();
    const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke });
    const res = fakeResult('opfs');

    lifecycle.adopt(res, 'blob:1');
    lifecycle.beginShare();
    lifecycle.release();

    // UI state clears immediately, but file and URL remain alive until share finishes.
    expect(lifecycle.current()).toBeNull();
    expect(revoke).not.toHaveBeenCalled();
    expect(res.releaseMock).not.toHaveBeenCalled();

    lifecycle.endShare();
    expect(revoke).toHaveBeenCalledWith('blob:1');
    expect(res.releaseMock).toHaveBeenCalledTimes(1);
  });

  it('keeps a downloaded OPFS file alive for the grace period before releasing it', () => {
    vi.useFakeTimers();
    try {
      const revoke = vi.fn();
      const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });
      const res = fakeResult('opfs');

      lifecycle.adopt(res, 'blob:dl');
      lifecycle.markDownloaded();
      lifecycle.release();

      expect(lifecycle.current()).toBeNull();
      expect(revoke).not.toHaveBeenCalled();
      expect(res.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(4999);
      expect(res.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(revoke).toHaveBeenCalledWith('blob:dl');
      expect(res.releaseMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('releases memory results immediately even after a download click', () => {
    const revoke = vi.fn();
    const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });
    const res = fakeResult('memory');

    lifecycle.adopt(res, 'blob:mem');
    lifecycle.markDownloaded();
    lifecycle.release();

    expect(revoke).toHaveBeenCalledWith('blob:mem');
    expect(res.releaseMock).toHaveBeenCalledTimes(1);
  });

  it('cancels timers and revokes URLs on pagehide without running racy async deletes', () => {
    vi.useFakeTimers();
    try {
      const revoke = vi.fn();
      const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });
      const first = fakeResult('opfs');
      const second = fakeResult('opfs');

      lifecycle.adopt(first, 'blob:first');
      lifecycle.markDownloaded();
      lifecycle.adopt(second, 'blob:second');
      lifecycle.handlePageHide();

      expect(lifecycle.current()).toBeNull();
      expect(revoke).toHaveBeenCalledWith('blob:first');
      expect(revoke).toHaveBeenCalledWith('blob:second');
      expect(first.releaseMock).not.toHaveBeenCalled();
      expect(second.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(10_000);
      expect(first.releaseMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
