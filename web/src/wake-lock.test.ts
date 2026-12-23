import { describe, expect, it, vi } from 'vitest';
import { createExportWakeLock } from './wake-lock';
import type { VisibilityDocumentLike, WakeLockLike } from './wake-lock';

class FakeVisibilityDocument implements VisibilityDocumentLike {
  visibilityState: DocumentVisibilityState = 'visible';
  private listeners = new Set<() => void>();

  addEventListener(_type: 'visibilitychange', listener: () => void): void {
    this.listeners.add(listener);
  }

  removeEventListener(_type: 'visibilitychange', listener: () => void): void {
    this.listeners.delete(listener);
  }

  setState(state: DocumentVisibilityState): void {
    this.visibilityState = state;
    for (const listener of [...this.listeners]) listener();
  }

  get listenerCount(): number {
    return this.listeners.size;
  }
}

interface FakeSentinel extends WakeLockLike {
  releaseCount: number;
  simulateSystemRelease(): void;
}

function createFakeSentinel(): FakeSentinel {
  const releaseListeners = new Set<() => void>();
  let released = false;
  const sentinel: FakeSentinel = {
    releaseCount: 0,
    get released() {
      return released;
    },
    async release() {
      if (released) return;
      released = true;
      sentinel.releaseCount += 1;
      for (const listener of [...releaseListeners]) listener();
    },
    simulateSystemRelease() {
      if (released) return;
      released = true;
      for (const listener of [...releaseListeners]) listener();
    },
    addEventListener(_type: 'release', listener: () => void) {
      releaseListeners.add(listener);
    },
    removeEventListener(_type: 'release', listener: () => void) {
      releaseListeners.delete(listener);
    },
  };
  return sentinel;
}

describe('createExportWakeLock', () => {
  it('acquires a lock and releases it cleanly when export ends', async () => {
    const doc = new FakeVisibilityDocument();
    const sentinel = createFakeSentinel();
    const requestLock = vi.fn(async () => sentinel);
    const wakeLock = createExportWakeLock(requestLock, doc);

    await wakeLock.acquire();
    expect(requestLock).toHaveBeenCalledTimes(1);
    expect(doc.listenerCount).toBe(1);
    expect(sentinel.releaseCount).toBe(0);

    await wakeLock.release();
    expect(sentinel.releaseCount).toBe(1);
    expect(doc.listenerCount).toBe(0);
  });

  it('re-acquires the lock after a background and foreground round trip while export is active', async () => {
    const doc = new FakeVisibilityDocument();
    const first = createFakeSentinel();
    const second = createFakeSentinel();
    const requestLock = vi.fn()
      .mockResolvedValueOnce(first)
      .mockResolvedValueOnce(second);
    const wakeLock = createExportWakeLock(requestLock, doc);

    await wakeLock.acquire();
    expect(requestLock).toHaveBeenCalledTimes(1);

    // Browser drops the lock when the page goes to background.
    first.simulateSystemRelease();
    doc.setState('hidden');
    expect(requestLock).toHaveBeenCalledTimes(1);

    // Returning to foreground re-acquires while the export is still active.
    doc.setState('visible');
    await Promise.resolve();
    await Promise.resolve();
    expect(requestLock).toHaveBeenCalledTimes(2);
    expect(second.releaseCount).toBe(0);

    await wakeLock.release();
    expect(second.releaseCount).toBe(1);

    // After release, visibility changes never re-acquire.
    doc.setState('hidden');
    doc.setState('visible');
    await Promise.resolve();
    expect(requestLock).toHaveBeenCalledTimes(2);
  });

  it('releases a late-resolving initial request if export is cancelled while pending', async () => {
    const doc = new FakeVisibilityDocument();
    const lateSentinel = createFakeSentinel();
    let resolveRequest!: (value: WakeLockLike | null) => void;
    const requestLock = vi.fn(() => new Promise<WakeLockLike | null>((resolve) => {
      resolveRequest = resolve;
    }));
    const wakeLock = createExportWakeLock(requestLock, doc);

    const acquirePromise = wakeLock.acquire();
    const releasePromise = wakeLock.release();

    resolveRequest(lateSentinel);
    await Promise.all([acquirePromise, releasePromise]);

    expect(lateSentinel.released).toBe(true);
    expect(lateSentinel.releaseCount).toBe(1);
    expect(doc.listenerCount).toBe(0);
  });

  it('releases a late-resolving re-acquire request if export ends while pending', async () => {
    const doc = new FakeVisibilityDocument();
    const first = createFakeSentinel();
    const lateSecond = createFakeSentinel();
    let resolveSecond!: (value: WakeLockLike | null) => void;
    const requestLock = vi.fn()
      .mockResolvedValueOnce(first)
      .mockImplementationOnce(() => new Promise<WakeLockLike | null>((resolve) => {
        resolveSecond = resolve;
      }));
    const wakeLock = createExportWakeLock(requestLock, doc);

    await wakeLock.acquire();
    first.simulateSystemRelease();
    doc.setState('hidden');
    doc.setState('visible');
    expect(requestLock).toHaveBeenCalledTimes(2);

    const releasePromise = wakeLock.release();
    resolveSecond(lateSecond);
    await releasePromise;

    expect(lateSecond.released).toBe(true);
    expect(lateSecond.releaseCount).toBe(1);
    expect(doc.listenerCount).toBe(0);
  });
});
