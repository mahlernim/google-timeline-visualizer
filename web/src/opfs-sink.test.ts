import { MessageChannel } from 'node:worker_threads';
import { describe, expect, it, vi } from 'vitest';
import { AppError } from './errors';
import {
  MemoryMp4Sink,
  OPFS_STORAGE_MARGIN_BYTES,
  OpfsMp4Sink,
  canAttemptOpfs,
  createMp4OutputSink,
  createOpfsLimitTracker,
  deriveActiveMaxOutputBytes,
  hasEnoughOpfsStorage,
  probeOpfsExportLimit,
} from './mp4-sink';
import type { WorkerLike } from './mp4-sink';
import {
  MP4_EXPORT_FILENAME,
  OPFS_EXPORT_DIR,
  createOpfsWorkerHandler,
  writeAllToAccessHandle,
} from './opfs-protocol';
import type {
  OpfsDirectoryHandleLike,
  OpfsFileHandleLike,
  OpfsWorkerRequest,
  OpfsWorkerResponse,
  SyncAccessHandleLike,
} from './opfs-protocol';
import { sweepOrphanOpfsExports } from './opfs-storage';
import type { ExportLockManager } from './opfs-storage';

interface FakeOpfsOptions {
  readonly maxChunkWrite?: number;
  readonly writeErrorAtCall?: { call: number; error: unknown };
  readonly openError?: unknown;
  readonly zeroProgressOnWrite?: boolean;
  readonly events?: string[];
}

function createFakeOpfs(options: FakeOpfsOptions = {}) {
  const dirs = new Map<string, Map<string, Uint8Array>>();
  const openHandles = new Set<string>();
  const events = options.events ?? [];
  let writeCalls = 0;

  const root: OpfsDirectoryHandleLike = {
    async getDirectoryHandle(name, opts) {
      let bucket = dirs.get(name);
      if (!bucket) {
        if (!opts?.create) {
          const err = new Error('Directory not found');
          err.name = 'NotFoundError';
          throw err;
        }
        bucket = new Map();
        dirs.set(name, bucket);
      }
      const dirHandle: OpfsDirectoryHandleLike = {
        async getDirectoryHandle() {
          throw new Error('Unexpected nested directory');
        },
        async getFileHandle(fileName, fileOpts) {
          if (!bucket!.has(fileName)) {
            if (!fileOpts?.create) {
              const err = new Error('File not found');
              err.name = 'NotFoundError';
              throw err;
            }
            bucket!.set(fileName, new Uint8Array(0));
          }
          const fileHandle: OpfsFileHandleLike = {
            async getFile() {
              events.push(`getFile:${fileName}`);
              if (openHandles.has(fileName)) {
                throw new Error(`getFile called while SyncAccessHandle open for ${fileName}`);
              }
              const content = bucket!.get(fileName);
              if (!content) {
                const err = new Error('File not found');
                err.name = 'NotFoundError';
                throw err;
              }
              return new File([content.slice()], fileName, { type: 'video/mp4' });
            },
            async createSyncAccessHandle(): Promise<SyncAccessHandleLike> {
              if (options.openError) throw options.openError;
              openHandles.add(fileName);
              events.push(`openHandle:${fileName}`);
              const ensureSize = (needed: number): Uint8Array => {
                const current = bucket!.get(fileName) ?? new Uint8Array(0);
                if (needed <= current.byteLength) return current;
                const grown = new Uint8Array(needed);
                grown.set(current);
                bucket!.set(fileName, grown);
                return grown;
              };
              return {
                write(buffer, writeOpts) {
                  writeCalls += 1;
                  if (options.writeErrorAtCall && writeCalls === options.writeErrorAtCall.call) {
                    throw options.writeErrorAtCall.error;
                  }
                  if (options.zeroProgressOnWrite) return 0;
                  const at = writeOpts?.at ?? 0;
                  const view = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
                  const limit = options.maxChunkWrite ? Math.min(options.maxChunkWrite, view.byteLength) : view.byteLength;
                  const dest = ensureSize(at + limit);
                  dest.set(view.subarray(0, limit), at);
                  return limit;
                },
                read(buffer, readOpts) {
                  const at = readOpts?.at ?? 0;
                  const current = bucket!.get(fileName) ?? new Uint8Array(0);
                  const dest = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
                  const count = Math.max(0, Math.min(dest.byteLength, current.byteLength - at));
                  dest.set(current.subarray(at, at + count));
                  return count;
                },
                truncate(newSize) {
                  const current = bucket!.get(fileName) ?? new Uint8Array(0);
                  const next = new Uint8Array(newSize);
                  next.set(current.subarray(0, Math.min(current.byteLength, newSize)));
                  bucket!.set(fileName, next);
                },
                flush() {
                  events.push(`flush:${fileName}`);
                },
                close() {
                  openHandles.delete(fileName);
                  events.push(`closeHandle:${fileName}`);
                },
              };
            },
          };
          return fileHandle;
        },
        async removeEntry(fileName) {
          events.push(`remove:${fileName}`);
          if (openHandles.has(fileName)) {
            throw new Error(`removeEntry called while SyncAccessHandle open for ${fileName}`);
          }
          if (!bucket!.delete(fileName)) {
            const err = new Error('File not found');
            err.name = 'NotFoundError';
            throw err;
          }
        },
        async *entries() {
          for (const key of bucket!.keys()) yield [key, {}];
        },
      };
      return dirHandle;
    },
    async getFileHandle() { throw new Error('Unexpected root file'); },
    async removeEntry() { throw new Error('Unexpected root remove'); },
  };

  return {
    getRoot: async () => root,
    files: () => new Map(dirs.get(OPFS_EXPORT_DIR) ?? []),
    openHandles: () => new Set(openHandles),
    events,
  };
}

function createFakeLocks(): ExportLockManager & { held: () => string[] } {
  const active = new Set<string>();
  return {
    held: () => [...active],
    async request(name, options, callback) {
      if (active.has(name)) {
        if (options.ifAvailable) return callback(null);
        throw new Error(`Lock already held: ${name}`);
      }
      active.add(name);
      try {
        return await callback({ name, mode: options.mode });
      } finally {
        active.delete(name);
      }
    },
  };
}

/** Connects OpfsMp4Sink to createOpfsWorkerHandler via a real Node MessageChannel (real transfer/detachment). */
function createMessageChannelWorker(getRoot: () => Promise<OpfsDirectoryHandleLike>): WorkerLike {
  const { port1, port2 } = new MessageChannel();
  const handle = createOpfsWorkerHandler(
    (response) => { port2.postMessage(response); },
    getRoot,
  );
  port2.on('message', (request: OpfsWorkerRequest) => {
    void handle(request);
  });

  const messageListeners: Array<(event: { data: OpfsWorkerResponse }) => void> = [];
  port1.on('message', (data: OpfsWorkerResponse) => {
    for (const listener of messageListeners) listener({ data });
  });

  return {
    postMessage(message, transfer) {
      port1.postMessage(message, transfer as unknown as Array<ArrayBuffer>);
    },
    addEventListener(type, listener) {
      if (type === 'message') messageListeners.push(listener as (event: { data: OpfsWorkerResponse }) => void);
    },
    terminate() {
      port1.close();
      port2.close();
    },
  };
}

function makeMp4Bytes(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  bytes.set([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109], 0);
  return bytes;
}

describe('OPFS streaming sink and worker protocol', () => {
  it('transfers two disjoint subarray views of one buffer without detaching the sibling view', async () => {
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();
    const sink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-shared-buf.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });

    const shared = new Uint8Array(32);
    shared.set([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109], 0);
    shared.set([9, 8, 7, 6, 5, 4, 3, 2], 16);

    const firstSlice = shared.subarray(0, 12);
    const secondSlice = shared.subarray(16, 24);

    await sink.write(firstSlice, 0);
    // Sibling slice and shared buffer must remain usable after the first real transfer.
    expect(secondSlice.byteLength).toBe(8);
    expect([...secondSlice]).toEqual([9, 8, 7, 6, 5, 4, 3, 2]);

    await sink.write(secondSlice, 20);
    const result = await sink.finalize();

    expect(result.kind).toBe('opfs');
    expect(result.file.name).toBe(MP4_EXPORT_FILENAME);
    expect(result.size).toBe(28);
    const actual = new Uint8Array(await result.file.arrayBuffer());
    expect([...actual.subarray(0, 12)]).toEqual([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109]);
    expect([...actual.subarray(20, 28)]).toEqual([9, 8, 7, 6, 5, 4, 3, 2]);

    await result.release();
    expect(opfs.files().size).toBe(0);
    expect(locks.held()).toEqual([]);
  });

  it('loops on short writes and fails cleanly on zero-progress writes', () => {
    const target = new Uint8Array(10);
    let call = 0;
    const handle: SyncAccessHandleLike = {
      write(buffer, opts) {
        call += 1;
        const view = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
        const count = Math.min(3, view.byteLength);
        target.set(view.subarray(0, count), opts?.at ?? 0);
        return count;
      },
      read: () => 0,
      truncate: () => undefined,
      flush: () => undefined,
      close: () => undefined,
    };
    const payload = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    writeAllToAccessHandle(handle, payload, 2);
    expect(call).toBe(3);
    expect([...target]).toEqual([0, 0, 1, 2, 3, 4, 5, 6, 7, 8]);

    const stalledHandle: SyncAccessHandleLike = { ...handle, write: () => 0 };
    expect(() => writeAllToAccessHandle(stalledHandle, payload, 0)).toThrow('no progress');
  });

  it('handles short writes end-to-end through the OPFS worker and preserves full payload', async () => {
    const opfs = createFakeOpfs({ maxChunkWrite: 5 });
    const locks = createFakeLocks();
    const sink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-short-write.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });

    const mp4 = makeMp4Bytes(29);
    for (let i = 12; i < mp4.length; i += 1) mp4[i] = i;
    await sink.write(mp4, 0);
    const result = await sink.finalize();
    const actual = new Uint8Array(await result.file.arrayBuffer());
    expect([...actual]).toEqual([...mp4]);
    await result.release();
  });

  it('enforces write backpressure until the worker acknowledges each chunk', async () => {
    const posted: OpfsWorkerRequest[] = [];
    let onMessage: ((event: { data: OpfsWorkerResponse }) => void) | null = null;
    const worker: WorkerLike = {
      postMessage(msg) { posted.push(msg); },
      addEventListener(type, listener) {
        if (type === 'message') onMessage = listener as (event: { data: OpfsWorkerResponse }) => void;
      },
      terminate: vi.fn(),
    };
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();

    const openPromise = OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-bp.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => worker,
    });
    await vi.waitFor(() => expect(posted).toHaveLength(1));
    onMessage!({ data: { id: posted[0].id, ok: true } });
    const sink = await openPromise;

    let firstResolved = false;
    const w1 = sink.write(new Uint8Array([1, 2, 3]), 0).then(() => { firstResolved = true; });
    await vi.waitFor(() => expect(posted).toHaveLength(2));
    expect(firstResolved).toBe(false);

    // Acking chunk 1 resolves it cleanly before any second write is dispatched.
    onMessage!({ data: { id: posted[1].id, ok: true } });
    await w1;
    expect(firstResolved).toBe(true);

    const w2 = sink.write(new Uint8Array([4, 5, 6]), 3);
    await vi.waitFor(() => expect(posted).toHaveLength(3));
    onMessage!({ data: { id: posted[2].id, ok: true } });
    await w2;

    const abortPromise = sink.abort();
    await vi.waitFor(() => expect(posted).toHaveLength(4));
    onMessage!({ data: { id: posted[3].id, ok: true } });
    await abortPromise;
    expect(locks.held()).toEqual([]);
  });

  it('closes SyncAccessHandle before getFile() and before delete on abort', async () => {
    const events: string[] = [];
    const opfs = createFakeOpfs({ events });
    const locks = createFakeLocks();

    const sink1 = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-order-ok.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });
    await sink1.write(makeMp4Bytes(16), 0);
    const result = await sink1.finalize();
    const closeIdx = events.indexOf('closeHandle:export-order-ok.mp4');
    const getFileIdx = events.indexOf('getFile:export-order-ok.mp4');
    expect(closeIdx).toBeGreaterThan(-1);
    expect(getFileIdx).toBeGreaterThan(closeIdx);
    await result.release();

    events.length = 0;
    const sink2 = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-order-abort.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });
    await sink2.write(makeMp4Bytes(16), 0);
    await sink2.abort();
    const closeAbortIdx = events.indexOf('closeHandle:export-order-abort.mp4');
    const removeAbortIdx = events.indexOf('remove:export-order-abort.mp4');
    expect(closeAbortIdx).toBeGreaterThan(-1);
    expect(removeAbortIdx).toBeGreaterThan(closeAbortIdx);
    expect(opfs.files().size).toBe(0);
    expect(locks.held()).toEqual([]);
  });

  it('protects Tab A finished video during Tab B startup sweep and reclaims it after unlock', async () => {
    const opfs = createFakeOpfs();
    const sharedLocks = createFakeLocks();

    // Tab A exports and keeps the finished video displayed (lock stays held).
    const sinkA = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-tab-a.mp4',
      getRoot: opfs.getRoot,
      locks: sharedLocks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });
    await sinkA.write(makeMp4Bytes(24), 0);
    const resultA = await sinkA.finalize();
    expect(sharedLocks.held()).toContain('tlv-opfs-export:export-tab-a.mp4');

    // Tab B opens and sweeps on startup: Tab A's file must remain untouched and readable.
    const removedWhileHeld = await sweepOrphanOpfsExports({
      getRoot: opfs.getRoot,
      locks: sharedLocks,
    });
    expect(removedWhileHeld).toBe(0);
    expect(opfs.files().has('export-tab-a.mp4')).toBe(true);
    expect((await resultA.file.arrayBuffer()).byteLength).toBe(24);

    // Simulate Tab A closing unexpectedly: write an orphan file directly with no active lock.
    const root = await opfs.getRoot();
    const dir = await root.getDirectoryHandle(OPFS_EXPORT_DIR, { create: true });
    await dir.getFileHandle('export-orphan-b.mp4', { create: true });
    const removedOrphan = await sweepOrphanOpfsExports({
      getRoot: opfs.getRoot,
      locks: sharedLocks,
    });
    expect(removedOrphan).toBe(1);
    expect(opfs.files().has('export-orphan-b.mp4')).toBe(false);
    expect(opfs.files().has('export-tab-a.mp4')).toBe(true);

    // Once Tab A releases its lock, the file is deleted cleanly.
    await resultA.release();
    expect(opfs.files().size).toBe(0);
    expect(sharedLocks.held()).toEqual([]);
  });

  it('classifies QuotaExceededError as errorStorageFull and cleans up file and lock', async () => {
    const quotaError = new Error('Storage quota exceeded');
    quotaError.name = 'QuotaExceededError';
    const opfs = createFakeOpfs({ writeErrorAtCall: { call: 1, error: quotaError } });
    const locks = createFakeLocks();

    const sink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-quota.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });

    await expect(sink.write(makeMp4Bytes(16), 0)).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.code === 'errorStorageFull',
    );
    await sink.abort();
    expect(opfs.files().size).toBe(0);
    expect(opfs.openHandles().size).toBe(0);
    expect(locks.held()).toEqual([]);
  });

  it('falls back to MemoryMp4Sink when OPFS initialization fails', async () => {
    const opfs = createFakeOpfs({ openError: new Error('SyncAccessHandle unsupported') });
    const locks = createFakeLocks();

    const sink = await createMp4OutputSink({
      maxBytes: 1024,
      opfs: {
        fileName: 'export-fallback.mp4',
        getRoot: opfs.getRoot,
        locks,
        createWorker: () => createMessageChannelWorker(opfs.getRoot),
      },
    });
    expect(sink).toBeInstanceOf(MemoryMp4Sink);
    expect(sink.kind).toBe('memory');
    expect(locks.held()).toEqual([]);
    expect(opfs.files().size).toBe(0);

    await sink.write(makeMp4Bytes(16), 0);
    const result = await sink.finalize();
    expect(result.file.name).toBe(MP4_EXPORT_FILENAME);
    expect(result.size).toBe(16);
    await result.release();
  });

  it('validates ftyp header on both OPFS and memory sinks', async () => {
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();
    const opfsSink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-bad.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });
    await opfsSink.write(new Uint8Array(16).fill(1), 0);
    await expect(opfsSink.finalize()).rejects.toThrow('Invalid MP4 output');
    expect(opfs.files().size).toBe(0);
    expect(locks.held()).toEqual([]);

    const memSink = new MemoryMp4Sink(1024);
    await memSink.write(new Uint8Array(16).fill(1), 0);
    await expect(memSink.finalize()).rejects.toThrow('Invalid MP4 output');
  });

  it('requires storage.getDirectory, Worker, and Web Locks to attempt OPFS', () => {
    expect(canAttemptOpfs({ hasStorageGetDirectory: true, hasWorker: true, hasLocks: true })).toBe(true);
    expect(canAttemptOpfs({ hasStorageGetDirectory: false, hasWorker: true, hasLocks: true })).toBe(false);
    expect(canAttemptOpfs({ hasStorageGetDirectory: true, hasWorker: false, hasLocks: true })).toBe(false);
    expect(canAttemptOpfs({ hasStorageGetDirectory: true, hasWorker: true, hasLocks: false })).toBe(false);
  });

  it('falls back to MemoryMp4Sink before opening OPFS when estimated free storage is low', async () => {
    const estimate = 20 * 1024 * 1024;
    expect(await hasEnoughOpfsStorage(estimate, async () => ({
      quota: estimate + OPFS_STORAGE_MARGIN_BYTES - 1,
      usage: 0,
    }))).toBe(false);
    expect(await hasEnoughOpfsStorage(estimate, async () => ({
      quota: estimate + OPFS_STORAGE_MARGIN_BYTES,
      usage: 0,
    }))).toBe(true);

    const createWorker = vi.fn(() => { throw new Error('Should not spawn worker'); });
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();
    const sink = await createMp4OutputSink({
      maxBytes: 64 * 1024 * 1024,
      estimatedBytes: estimate,
      estimateStorage: async () => ({ quota: 10 * 1024 * 1024, usage: 0 }),
      opfs: {
        fileName: 'export-low-space.mp4',
        getRoot: opfs.getRoot,
        locks,
        createWorker,
      },
    });
    expect(sink).toBeInstanceOf(MemoryMp4Sink);
    expect(createWorker).not.toHaveBeenCalled();
  });

  it('aborts a silent open worker without falling back to memory and releases lock for retry', async () => {
    const silentWorker: WorkerLike = {
      postMessage: vi.fn(),
      addEventListener: () => undefined,
      terminate: vi.fn(),
    };
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();
    const controller = new AbortController();

    const openPromise = createMp4OutputSink({
      maxBytes: 1024,
      signal: controller.signal,
      opfs: {
        fileName: 'export-silent-open.mp4',
        abortTimeoutMs: 10,
        requestTimeoutMs: 5000,
        getRoot: opfs.getRoot,
        locks,
        createWorker: () => silentWorker,
      },
    });

    await vi.waitFor(() => expect(silentWorker.postMessage).toHaveBeenCalledTimes(1));
    controller.abort();

    await expect(openPromise).rejects.toMatchObject({ name: 'AbortError' });
    expect(silentWorker.terminate).toHaveBeenCalledTimes(1);
    expect(locks.held()).toEqual([]);

    // Retry with a healthy worker must succeed using the same filename/lock.
    const retrySink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-silent-open.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });
    await retrySink.abort();
    expect(locks.held()).toEqual([]);
  });

  it('times out a silent open worker and cleans up its lock', async () => {
    const silentWorker: WorkerLike = {
      postMessage: vi.fn(),
      addEventListener: () => undefined,
      terminate: vi.fn(),
    };
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();

    await expect(OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-timeout-open.mp4',
      requestTimeoutMs: 15,
      abortTimeoutMs: 10,
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => silentWorker,
    })).rejects.toThrow('timed out');
    expect(silentWorker.terminate).toHaveBeenCalledTimes(1);
    expect(locks.held()).toEqual([]);
  });

  it('cleans up file and lock when finalize times out on a silent worker and allows retry', async () => {
    const posted: OpfsWorkerRequest[] = [];
    let onMessage: ((event: { data: OpfsWorkerResponse }) => void) | null = null;
    const worker: WorkerLike = {
      postMessage(msg) {
        posted.push(msg);
        if (msg.kind === 'open') {
          queueMicrotask(() => onMessage?.({ data: { id: msg.id, ok: true } }));
        }
      },
      addEventListener(type, listener) {
        if (type === 'message') onMessage = listener as (event: { data: OpfsWorkerResponse }) => void;
      },
      terminate: vi.fn(),
    };
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();

    const sink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-silent-finalize.mp4',
      requestTimeoutMs: 15,
      abortTimeoutMs: 10,
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => worker,
    });

    await expect(sink.finalize()).rejects.toThrow('timed out');
    expect(posted.map((m) => m.kind)).toEqual(['open', 'finalize']);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(locks.held()).toEqual([]);
    expect(opfs.files().size).toBe(0);

    const retrySink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-silent-finalize.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });
    await retrySink.abort();
  });

  it('maps generic OPFS write failures to AppError(errorEncoderOutput)', async () => {
    const opfs = createFakeOpfs({ writeErrorAtCall: { call: 1, error: new Error('Disk I/O failure') } });
    const locks = createFakeLocks();
    const sink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      fileName: 'export-io-err.mp4',
      getRoot: opfs.getRoot,
      locks,
      createWorker: () => createMessageChannelWorker(opfs.getRoot),
    });

    await expect(sink.write(makeMp4Bytes(16), 0)).rejects.toSatisfy(
      (err: unknown) => err instanceof AppError && err.code === 'errorEncoderOutput',
    );
    await sink.abort();
    expect(opfs.files().size).toBe(0);
    expect(locks.held()).toEqual([]);
  });

  it('derives active output limit from OPFS availability and storage quota', () => {
    const MIB = 1024 * 1024;
    expect(deriveActiveMaxOutputBytes(false, { quota: 500 * MIB, usage: 0 })).toBe(64 * MIB);
    expect(deriveActiveMaxOutputBytes(true, undefined)).toBe(64 * MIB);
    expect(deriveActiveMaxOutputBytes(true, { quota: 70 * MIB, usage: 0 })).toBe(64 * MIB);
    expect(deriveActiveMaxOutputBytes(true, { quota: 180 * MIB, usage: 0 })).toBe(164 * MIB);
    expect(deriveActiveMaxOutputBytes(true, { quota: 180.9 * MIB, usage: 0 })).toBe(164 * MIB);
    expect(deriveActiveMaxOutputBytes(true, { quota: 1024 * MIB, usage: 0 })).toBe(256 * MIB);
  });

  it('probes OPFS with a real test file, cleans it up, falls back on open error, and respects abort', async () => {
    const MIB = 1024 * 1024;
    const opfs = createFakeOpfs();
    const locks = createFakeLocks();

    const ok = await probeOpfsExportLimit({
      estimateStorage: async () => ({ quota: 500 * MIB, usage: 0 }),
      opfs: {
        fileName: 'export-probe.mp4',
        getRoot: opfs.getRoot,
        locks,
        createWorker: () => createMessageChannelWorker(opfs.getRoot),
      },
    });
    expect(ok).toEqual({ opfsAvailable: true, maxOutputBytes: 256 * MIB });
    expect(opfs.files().size).toBe(0);
    expect(locks.held()).toEqual([]);

    const brokenOpfs = createFakeOpfs({ openError: new Error('blocked') });
    const fallback = await probeOpfsExportLimit({
      estimateStorage: async () => ({ quota: 500 * MIB, usage: 0 }),
      opfs: {
        fileName: 'export-probe-fail.mp4',
        getRoot: brokenOpfs.getRoot,
        locks,
        createWorker: () => createMessageChannelWorker(brokenOpfs.getRoot),
      },
    });
    expect(fallback).toEqual({ opfsAvailable: false, maxOutputBytes: 64 * MIB });
    expect(locks.held()).toEqual([]);

    const controller = new AbortController();
    controller.abort();
    await expect(probeOpfsExportLimit({
      signal: controller.signal,
      opfs: {
        fileName: 'export-probe-abort.mp4',
        getRoot: opfs.getRoot,
        locks,
        createWorker: () => createMessageChannelWorker(opfs.getRoot),
      },
    })).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('prevents a delayed startup OPFS probe from overwriting a newer Step 3 limit', async () => {
    const MIB = 1024 * 1024;
    let resolveStartup!: (value: { opfsAvailable: boolean; maxOutputBytes: number }) => void;
    let startupSignal: AbortSignal | undefined;
    const probeFn = vi.fn((opts?: { readonly signal?: AbortSignal }) => {
      if (probeFn.mock.calls.length === 1) {
        startupSignal = opts?.signal;
        return new Promise<{ opfsAvailable: boolean; maxOutputBytes: number }>((resolve) => {
          resolveStartup = resolve;
        });
      }
      return Promise.resolve({ opfsAvailable: true, maxOutputBytes: 256 * MIB });
    });

    const tracker = createOpfsLimitTracker(probeFn);
    const onStartupUpdate = vi.fn();
    const startupPromise = tracker.startStartupProbe(onStartupUpdate);

    // Step 3 finishes first with 256 MiB and must abort/invalidate the startup probe.
    const exportLimit = await tracker.probeForExport();
    expect(exportLimit).toBe(256 * MIB);
    expect(startupSignal?.aborted).toBe(true);

    // Late startup response resolves with 64 MiB after Step 3 completed.
    resolveStartup({ opfsAvailable: false, maxOutputBytes: 64 * MIB });
    await startupPromise;

    expect(tracker.currentLimit()).toBe(256 * MIB);
    expect(onStartupUpdate).not.toHaveBeenCalled();
  });

  it('invalidates an in-flight startup probe when fallback limit is set explicitly', async () => {
    const MIB = 1024 * 1024;
    let resolveStartup!: (value: { opfsAvailable: boolean; maxOutputBytes: number }) => void;
    const tracker = createOpfsLimitTracker(() => new Promise((resolve) => { resolveStartup = resolve; }));
    const onStartupUpdate = vi.fn();

    const startupPromise = tracker.startStartupProbe(onStartupUpdate);
    tracker.setLimit(64 * MIB);
    resolveStartup({ opfsAvailable: true, maxOutputBytes: 256 * MIB });
    await startupPromise;

    expect(tracker.currentLimit()).toBe(64 * MIB);
    expect(onStartupUpdate).not.toHaveBeenCalled();
  });
});
