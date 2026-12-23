import { AppError } from './errors';
import { Mp4Buffer } from './mp4-buffer';
import {
  MP4_EXPORT_FILENAME,
  OPFS_EXPORT_DIR,
  isNotFoundError,
} from './opfs-protocol';
import type {
  OpfsDirectoryHandleLike,
  OpfsErrorCode,
  OpfsWorkerRequest,
  OpfsWorkerResponse,
} from './opfs-protocol';
import { acquireExportLock, createUniqueExportFileName } from './opfs-storage';
import type { ExportLockManager, HeldExportLock } from './opfs-storage';
import { MAX_OPFS_OUTPUT_BYTES, MAX_OUTPUT_BYTES } from './video-format';

const MIB = 1024 * 1024;

export const OPFS_STORAGE_MARGIN_BYTES = 16 * 1024 * 1024;
export const DEFAULT_OPFS_REQUEST_TIMEOUT_MS = 30_000;
export const DEFAULT_OPFS_ABORT_TIMEOUT_MS = 5_000;

export interface Mp4ExportResult {
  readonly file: File;
  readonly size: number;
  readonly kind: 'opfs' | 'memory';
  release(): Promise<void>;
}

export interface Mp4OutputSink {
  readonly kind: 'opfs' | 'memory';
  write(data: Uint8Array, position: number, signal?: AbortSignal): Promise<void>;
  finalize(signal?: AbortSignal): Promise<Mp4ExportResult>;
  abort(): Promise<void>;
}

export interface WorkerLike {
  postMessage(message: OpfsWorkerRequest, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: { data: OpfsWorkerResponse }) => void): void;
  addEventListener(type: 'error', listener: (event: unknown) => void): void;
  terminate(): void;
}

export interface StorageEstimateLike {
  readonly quota?: number;
  readonly usage?: number;
}

export type EstimateStorageFn = () => Promise<StorageEstimateLike>;

export interface OpfsSinkOptions {
  readonly maxBytes: number;
  readonly fileName?: string;
  readonly signal?: AbortSignal;
  readonly requestTimeoutMs?: number;
  readonly abortTimeoutMs?: number;
  readonly getRoot?: () => Promise<OpfsDirectoryHandleLike>;
  readonly locks?: ExportLockManager;
  readonly createWorker?: () => WorkerLike;
}

export interface CreateSinkOptions {
  readonly maxBytes?: number;
  readonly estimatedBytes?: number;
  readonly signal?: AbortSignal;
  readonly estimateStorage?: EstimateStorageFn;
  readonly opfs?: Omit<OpfsSinkOptions, 'maxBytes' | 'signal'>;
  readonly sinkFactory?: () => Promise<Mp4OutputSink> | Mp4OutputSink;
}

function createAbortError(message = 'Video creation was cancelled.'): DOMException {
  return new DOMException(message, 'AbortError');
}

function isAbortError(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as { name?: unknown }).name === 'AbortError';
}

function mapWorkerError(code: OpfsErrorCode, message: string): Error {
  if (code === 'errorStorageFull') {
    return new AppError(
      'errorStorageFull',
      'Not enough storage space to create the video. Free up device storage or choose a shorter duration or lower quality.',
    );
  }
  if (code === 'outputTooLarge') return new Error('outputTooLarge');
  if (code === 'invalidOutput' || code === 'writeFailed' || code === 'finalizeFailed') {
    return new AppError('errorEncoderOutput', message || 'The video encoder did not produce a valid MP4 file.');
  }
  return new Error(message || 'OPFS export failed');
}

export async function hasEnoughOpfsStorage(
  estimatedBytes: number | undefined,
  estimateStorage?: EstimateStorageFn,
  marginBytes: number = OPFS_STORAGE_MARGIN_BYTES,
): Promise<boolean> {
  if (estimatedBytes === undefined || estimatedBytes <= 0) return true;
  const estimate = estimateStorage ?? (
    typeof globalThis.navigator?.storage?.estimate === 'function'
      ? () => globalThis.navigator.storage.estimate()
      : undefined
  );
  if (!estimate) return true;
  try {
    const info = await estimate();
    if (typeof info.quota !== 'number' || typeof info.usage !== 'number') return true;
    if (!Number.isFinite(info.quota) || !Number.isFinite(info.usage)) return true;
    return (info.quota - info.usage) >= estimatedBytes + marginBytes;
  } catch {
    return true;
  }
}

export function deriveActiveMaxOutputBytes(
  opfsAvailable: boolean,
  estimate?: StorageEstimateLike,
  marginBytes: number = OPFS_STORAGE_MARGIN_BYTES,
): number {
  if (!opfsAvailable || !estimate) return MAX_OUTPUT_BYTES;
  if (typeof estimate.quota !== 'number' || typeof estimate.usage !== 'number') return MAX_OUTPUT_BYTES;
  if (!Number.isFinite(estimate.quota) || !Number.isFinite(estimate.usage)) return MAX_OUTPUT_BYTES;
  const freeBytes = Math.max(0, estimate.quota - estimate.usage);
  const usable = freeBytes - marginBytes;
  if (usable < MAX_OUTPUT_BYTES) return MAX_OUTPUT_BYTES;
  const roundedMiB = Math.floor(usable / MIB) * MIB;
  return Math.max(MAX_OUTPUT_BYTES, Math.min(MAX_OPFS_OUTPUT_BYTES, roundedMiB));
}

export interface OpfsProbeResult {
  readonly opfsAvailable: boolean;
  readonly maxOutputBytes: number;
}

export async function probeOpfsExportLimit(options: {
  readonly signal?: AbortSignal;
  readonly estimateStorage?: EstimateStorageFn;
  readonly opfs?: Omit<OpfsSinkOptions, 'maxBytes' | 'signal'>;
} = {}): Promise<OpfsProbeResult> {
  if (options.signal?.aborted) throw createAbortError();
  const injectedOpfs = !!(options.opfs?.getRoot && options.opfs?.locks && options.opfs?.createWorker);
  if (!injectedOpfs && !canAttemptOpfs()) {
    return { opfsAvailable: false, maxOutputBytes: MAX_OUTPUT_BYTES };
  }

  let testSink: OpfsMp4Sink | null = null;
  try {
    testSink = await OpfsMp4Sink.open({
      maxBytes: 1024,
      signal: options.signal,
      ...options.opfs,
    });
  } catch (error) {
    if (isAbortError(error) || options.signal?.aborted) {
      throw isAbortError(error) ? error : createAbortError();
    }
    return { opfsAvailable: false, maxOutputBytes: MAX_OUTPUT_BYTES };
  } finally {
    if (testSink) await testSink.abort().catch(() => undefined);
  }

  if (options.signal?.aborted) throw createAbortError();
  const estimateFn = options.estimateStorage ?? (
    typeof globalThis.navigator?.storage?.estimate === 'function'
      ? () => globalThis.navigator.storage.estimate()
      : undefined
  );
  let estimate: StorageEstimateLike | undefined;
  if (estimateFn) {
    try {
      estimate = await estimateFn();
    } catch {
      estimate = undefined;
    }
  }
  return {
    opfsAvailable: true,
    maxOutputBytes: deriveActiveMaxOutputBytes(true, estimate),
  };
}

export interface OpfsLimitTracker {
  currentLimit(): number;
  startStartupProbe(onUpdate?: (limit: number) => void): Promise<number>;
  probeForExport(signal?: AbortSignal): Promise<number>;
  setLimit(maxOutputBytes: number): void;
}

/**
 * Serializes startup and Step 3 OPFS probes with a generation token and AbortController so a
 * delayed startup response can never overwrite a newer Step 3 export limit or fallback limit.
 */
export function createOpfsLimitTracker(
  probeFn: (options?: { readonly signal?: AbortSignal }) => Promise<OpfsProbeResult> = probeOpfsExportLimit,
): OpfsLimitTracker {
  let limit = MAX_OUTPUT_BYTES;
  let generation = 0;
  let startupController: AbortController | null = null;

  const cancelStartup = (): void => {
    if (startupController) {
      startupController.abort();
      startupController = null;
    }
  };

  return {
    currentLimit: () => limit,
    async startStartupProbe(onUpdate) {
      cancelStartup();
      const gen = ++generation;
      const controller = new AbortController();
      startupController = controller;
      try {
        const result = await probeFn({ signal: controller.signal });
        if (gen !== generation) return limit;
        limit = result.maxOutputBytes;
        onUpdate?.(limit);
      } catch {
        // Best-effort background probe; ignore cancellations and probe errors.
      } finally {
        if (startupController === controller) startupController = null;
      }
      return limit;
    },
    async probeForExport(signal) {
      cancelStartup();
      const gen = ++generation;
      const result = await probeFn({ signal });
      if (gen === generation) {
        limit = result.maxOutputBytes;
      }
      return limit;
    },
    setLimit(maxOutputBytes) {
      cancelStartup();
      generation += 1;
      limit = Math.max(MAX_OUTPUT_BYTES, maxOutputBytes);
    },
  };
}

export class MemoryMp4Sink implements Mp4OutputSink {
  readonly kind = 'memory' as const;
  private readonly buffer = new Mp4Buffer();
  private readonly maxBytes: number;

  constructor(maxBytes: number = MAX_OUTPUT_BYTES) {
    this.maxBytes = maxBytes;
  }

  async write(data: Uint8Array, position: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) throw createAbortError();
    if (!Number.isSafeInteger(position) || position < 0 || position + data.byteLength > this.maxBytes) {
      throw new Error('outputTooLarge');
    }
    this.buffer.write(data, position);
  }

  async finalize(signal?: AbortSignal): Promise<Mp4ExportResult> {
    try {
      if (signal?.aborted) throw createAbortError();
      const blob = this.buffer.blob();
      const file = new File([blob], MP4_EXPORT_FILENAME, { type: 'video/mp4' });
      let released = false;
      return {
        file,
        size: file.size,
        kind: 'memory',
        async release(): Promise<void> {
          if (released) return;
          released = true;
        },
      };
    } finally {
      this.buffer.dispose();
    }
  }

  async abort(): Promise<void> {
    this.buffer.dispose();
  }
}

interface PendingRequest {
  resolve(response: OpfsWorkerResponse): void;
  reject(error: Error): void;
  cleanup(): void;
}

export class OpfsMp4Sink implements Mp4OutputSink {
  readonly kind = 'opfs' as const;
  private readonly worker: WorkerLike;
  private readonly getRoot: () => Promise<OpfsDirectoryHandleLike>;
  private readonly fileName: string;
  private readonly lock: HeldExportLock;
  private readonly requestTimeoutMs: number;
  private readonly abortTimeoutMs: number;
  private readonly pending = new Map<number, PendingRequest>();
  private nextId = 1;
  private workerTerminated = false;
  private finalized = false;
  private aborted = false;

  private constructor(
    worker: WorkerLike,
    getRoot: () => Promise<OpfsDirectoryHandleLike>,
    fileName: string,
    lock: HeldExportLock,
    requestTimeoutMs: number,
    abortTimeoutMs: number,
  ) {
    this.worker = worker;
    this.getRoot = getRoot;
    this.fileName = fileName;
    this.lock = lock;
    this.requestTimeoutMs = requestTimeoutMs;
    this.abortTimeoutMs = abortTimeoutMs;

    this.worker.addEventListener('message', (event) => {
      const response = event.data;
      const entry = this.pending.get(response.id);
      if (!entry) return;
      this.pending.delete(response.id);
      entry.cleanup();
      entry.resolve(response);
    });
    this.worker.addEventListener('error', () => {
      this.rejectAll(new Error('OPFS worker error.'));
    });
  }

  static async open(options: OpfsSinkOptions): Promise<OpfsMp4Sink> {
    if (options.signal?.aborted) throw createAbortError();
    const getRoot = options.getRoot ?? (() => navigator.storage.getDirectory() as unknown as Promise<OpfsDirectoryHandleLike>);
    const locks = options.locks ?? (navigator as Navigator & { locks?: ExportLockManager }).locks;
    if (!locks) throw new Error('Web Locks API unavailable.');
    const createWorker = options.createWorker ?? (
      () => new Worker(new URL('./opfs-export.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike
    );
    const fileName = options.fileName ?? createUniqueExportFileName();
    const lock = await acquireExportLock(locks, fileName);

    if (options.signal?.aborted) {
      await lock.release();
      throw createAbortError();
    }

    let worker: WorkerLike | null = null;
    try {
      worker = createWorker();
    } catch (error) {
      await lock.release();
      throw error;
    }

    const sink = new OpfsMp4Sink(
      worker,
      getRoot,
      fileName,
      lock,
      options.requestTimeoutMs ?? DEFAULT_OPFS_REQUEST_TIMEOUT_MS,
      options.abortTimeoutMs ?? DEFAULT_OPFS_ABORT_TIMEOUT_MS,
    );
    try {
      const response = await sink.send(
        {
          kind: 'open',
          fileName,
          maxBytes: options.maxBytes,
        },
        undefined,
        options.signal,
        sink.requestTimeoutMs,
      );
      if (!response.ok) throw mapWorkerError(response.code, response.message);
      return sink;
    } catch (error) {
      await sink.abort();
      throw error;
    }
  }

  private rejectAll(error: Error): void {
    const entries = [...this.pending.values()];
    this.pending.clear();
    for (const entry of entries) {
      entry.cleanup();
      entry.reject(error);
    }
  }

  private send(
    payload:
      | { readonly kind: 'open'; readonly fileName: string; readonly maxBytes: number }
      | { readonly kind: 'write'; readonly data: Uint8Array; readonly position: number }
      | { readonly kind: 'finalize' }
      | { readonly kind: 'abort' },
    transfer?: Transferable[],
    signal?: AbortSignal,
    timeoutMs: number = this.requestTimeoutMs,
  ): Promise<OpfsWorkerResponse> {
    if (signal?.aborted) {
      return Promise.reject(createAbortError());
    }
    if (this.workerTerminated) {
      return Promise.reject(new Error('OPFS worker already terminated.'));
    }
    const id = this.nextId++;
    const message = { id, ...payload } as OpfsWorkerRequest;
    return new Promise((resolve, reject) => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const onAbort = (): void => {
        const active = this.pending.get(id);
        if (!active) return;
        this.pending.delete(id);
        active.cleanup();
        active.reject(createAbortError());
      };
      const cleanup = (): void => {
        if (timer !== undefined) {
          clearTimeout(timer);
          timer = undefined;
        }
        signal?.removeEventListener('abort', onAbort);
      };

      this.pending.set(id, { resolve, reject, cleanup });
      signal?.addEventListener('abort', onAbort, { once: true });
      if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
        timer = setTimeout(() => {
          const active = this.pending.get(id);
          if (!active) return;
          this.pending.delete(id);
          active.cleanup();
          active.reject(new Error('OPFS worker request timed out.'));
        }, timeoutMs);
      }

      try {
        if (transfer && transfer.length > 0) this.worker.postMessage(message, transfer);
        else this.worker.postMessage(message);
      } catch (error) {
        const active = this.pending.get(id);
        if (active) {
          this.pending.delete(id);
          active.cleanup();
        }
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    });
  }

  private terminateWorker(): void {
    if (this.workerTerminated) return;
    this.workerTerminated = true;
    this.rejectAll(new Error('OPFS worker terminated.'));
    try { this.worker.terminate(); } catch { /* Best-effort terminate. */ }
  }

  private async removeFileFallback(): Promise<void> {
    try {
      const root = await this.getRoot();
      const dir = await root.getDirectoryHandle(OPFS_EXPORT_DIR, { create: false });
      await dir.removeEntry(this.fileName);
    } catch (error) {
      if (!isNotFoundError(error)) {
        // Ignore cleanup failures; startup sweep handles orphans.
      }
    }
  }

  async write(data: Uint8Array, position: number, signal?: AbortSignal): Promise<void> {
    if (signal?.aborted) throw createAbortError();
    if (this.finalized || this.aborted) {
      throw new Error('OPFS sink is no longer writable.');
    }
    // Always copy before transfer: StreamTarget(chunked: true) may emit sibling subarray views
    // backed by one ArrayBuffer, and transferring the shared buffer detaches the other slices.
    const copy = data.slice();
    const response = await this.send(
      { kind: 'write', data: copy, position },
      [copy.buffer],
      signal,
    );
    if (!response.ok) throw mapWorkerError(response.code, response.message);
  }

  async finalize(signal?: AbortSignal): Promise<Mp4ExportResult> {
    if (signal?.aborted) {
      await this.abort();
      throw createAbortError();
    }
    if (this.finalized || this.aborted) {
      throw new Error('OPFS sink already finalized or aborted.');
    }
    this.finalized = true;
    try {
      const response = await this.send({ kind: 'finalize' }, undefined, signal);
      if (!response.ok) throw mapWorkerError(response.code, response.message);
      this.terminateWorker();

      if (signal?.aborted) {
        await this.removeFileFallback();
        await this.lock.release();
        throw createAbortError();
      }

      const root = await this.getRoot();
      const dir = await root.getDirectoryHandle(OPFS_EXPORT_DIR, { create: false });
      const fileHandle = await dir.getFileHandle(this.fileName, { create: false });
      const opfsFile = await fileHandle.getFile();
      const file = new File([opfsFile], MP4_EXPORT_FILENAME, { type: 'video/mp4' });

      let released = false;
      const removeAndUnlock = async (): Promise<void> => {
        if (released) return;
        released = true;
        try {
          await dir.removeEntry(this.fileName);
        } catch (error) {
          if (!isNotFoundError(error)) {
            // Startup sweep will reclaim any file that failed removal.
          }
        } finally {
          await this.lock.release();
        }
      };

      return {
        file,
        size: file.size,
        kind: 'opfs',
        release: removeAndUnlock,
      };
    } catch (error) {
      this.terminateWorker();
      await this.removeFileFallback();
      await this.lock.release();
      throw error;
    }
  }

  async abort(): Promise<void> {
    if (this.aborted || this.finalized) return;
    this.aborted = true;
    let acked = false;
    try {
      if (!this.workerTerminated) {
        await this.send({ kind: 'abort' }, undefined, undefined, this.abortTimeoutMs)
          .then((response) => { acked = response.ok; })
          .catch(() => undefined);
      }
    } finally {
      this.terminateWorker();
      if (!acked) await this.removeFileFallback();
      await this.lock.release();
    }
  }
}

export function canAttemptOpfs(env?: {
  hasStorageGetDirectory?: boolean;
  hasWorker?: boolean;
  hasLocks?: boolean;
}): boolean {
  const hasStorage = env?.hasStorageGetDirectory
    ?? (typeof globalThis.navigator?.storage?.getDirectory === 'function');
  const hasWorker = env?.hasWorker ?? (typeof globalThis.Worker === 'function');
  const hasLocks = env?.hasLocks
    ?? (typeof (globalThis.navigator as Navigator & { locks?: ExportLockManager } | undefined)?.locks?.request === 'function');
  return hasStorage && hasWorker && hasLocks;
}

export async function createMp4OutputSink(options: CreateSinkOptions = {}): Promise<Mp4OutputSink> {
  if (options.signal?.aborted) throw createAbortError();
  if (options.sinkFactory) return options.sinkFactory();
  const maxBytes = options.maxBytes ?? MAX_OUTPUT_BYTES;
  const injectedOpfs = options.opfs?.getRoot && options.opfs?.locks && options.opfs?.createWorker;
  if (injectedOpfs || canAttemptOpfs()) {
    const enoughSpace = await hasEnoughOpfsStorage(options.estimatedBytes, options.estimateStorage);
    if (options.signal?.aborted) throw createAbortError();
    if (enoughSpace) {
      try {
        return await OpfsMp4Sink.open({ maxBytes, signal: options.signal, ...options.opfs });
      } catch (error) {
        if (isAbortError(error) || options.signal?.aborted) {
          throw isAbortError(error) ? error : createAbortError();
        }
        // Fall back safely to the 64 MiB in-memory buffer if OPFS initialization fails.
      }
    }
  }
  return new MemoryMp4Sink(maxBytes);
}
