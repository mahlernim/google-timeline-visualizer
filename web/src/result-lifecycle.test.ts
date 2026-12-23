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
    const endShare = lifecycle.beginShare();
    lifecycle.release();

    // UI state clears immediately, but file and URL remain alive until share finishes.
    expect(lifecycle.current()).toBeNull();
    expect(revoke).not.toHaveBeenCalled();
    expect(res.releaseMock).not.toHaveBeenCalled();

    endShare();
    expect(revoke).toHaveBeenCalledWith('blob:1');
    expect(res.releaseMock).toHaveBeenCalledTimes(1);
  });

  it('preserves download grace period when a downloaded result is shared and dismissed', () => {
    vi.useFakeTimers();
    try {
      const revoke = vi.fn();
      const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });
      const res = fakeResult('opfs');

      lifecycle.adopt(res, 'blob:dl-share');
      lifecycle.markDownloaded();
      const endShare = lifecycle.beginShare();
      lifecycle.release();
      endShare();

      // Dismissing share must not cut short the download grace period.
      expect(revoke).not.toHaveBeenCalled();
      expect(res.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(4999);
      expect(res.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      expect(revoke).toHaveBeenCalledWith('blob:dl-share');
      expect(res.releaseMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps an unsettled share on an earlier result from blocking release of later results', () => {
    const revoke = vi.fn();
    const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke });
    const first = fakeResult('opfs');
    const second = fakeResult('opfs');

    lifecycle.adopt(first, 'blob:first');
    lifecycle.beginShare(); // Intentionally never settled.
    lifecycle.adopt(second, 'blob:second');
    lifecycle.release();

    expect(first.releaseMock).not.toHaveBeenCalled();
    expect(revoke).not.toHaveBeenCalledWith('blob:first');

    expect(second.releaseMock).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith('blob:second');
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

  it('attempts best-effort release for an idle result on pagehide', () => {
    const revoke = vi.fn();
    const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke });
    const idle = fakeResult('opfs');

    lifecycle.adopt(idle, 'blob:idle');
    lifecycle.handlePageHide();

    expect(lifecycle.current()).toBeNull();
    expect(revoke).toHaveBeenCalledWith('blob:idle');
    expect(idle.releaseMock).toHaveBeenCalledTimes(1);
  });

  it('protects downloaded and actively shared results on pagehide and cancels grace timers', () => {
    vi.useFakeTimers();
    try {
      const revoke = vi.fn();
      const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });
      const downloaded = fakeResult('opfs');
      const sharing = fakeResult('opfs');

      lifecycle.adopt(downloaded, 'blob:downloaded');
      lifecycle.markDownloaded();
      lifecycle.adopt(sharing, 'blob:sharing');
      lifecycle.beginShare();
      lifecycle.handlePageHide();

      expect(lifecycle.current()).toBeNull();
      expect(revoke).toHaveBeenCalledWith('blob:downloaded');
      expect(revoke).toHaveBeenCalledWith('blob:sharing');
      expect(downloaded.releaseMock).not.toHaveBeenCalled();
      expect(sharing.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(10_000);
      expect(downloaded.releaseMock).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it('releases a downloaded result on pagehide once the grace window has elapsed', () => {
    vi.useFakeTimers();
    try {
      const revoke = vi.fn();
      const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });
      const res = fakeResult('opfs');

      lifecycle.adopt(res, 'blob:expired-dl');
      lifecycle.markDownloaded();
      vi.advanceTimersByTime(5000);
      lifecycle.handlePageHide();

      expect(revoke).toHaveBeenCalledWith('blob:expired-dl');
      expect(res.releaseMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('waits only the remaining grace window on release and deletes immediately once expired', () => {
    vi.useFakeTimers();
    try {
      const revoke = vi.fn();
      const lifecycle = createResultLifecycle({ revokeObjectUrl: revoke, downloadGraceMs: 5000 });

      const partial = fakeResult('opfs');
      lifecycle.adopt(partial, 'blob:partial');
      lifecycle.markDownloaded();
      vi.advanceTimersByTime(3000);
      lifecycle.release();
      expect(partial.releaseMock).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1999);
      expect(partial.releaseMock).not.toHaveBeenCalled();
      vi.advanceTimersByTime(1);
      expect(revoke).toHaveBeenCalledWith('blob:partial');
      expect(partial.releaseMock).toHaveBeenCalledTimes(1);

      const expired = fakeResult('opfs');
      lifecycle.adopt(expired, 'blob:expired');
      lifecycle.markDownloaded();
      vi.advanceTimersByTime(5000);
      lifecycle.release();
      expect(revoke).toHaveBeenCalledWith('blob:expired');
      expect(expired.releaseMock).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
