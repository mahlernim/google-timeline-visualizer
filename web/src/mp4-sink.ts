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
import { MAX_OUTPUT_BYTES } from './video-format';

export interface Mp4ExportResult {
  readonly file: File;
  readonly size: number;
  readonly kind: 'opfs' | 'memory';
  release(): Promise<void>;
}

export interface Mp4OutputSink {
  readonly kind: 'opfs' | 'memory';
  write(data: Uint8Array, position: number): Promise<void>;
  finalize(): Promise<Mp4ExportResult>;
  abort(): Promise<void>;
}

export interface WorkerLike {
  postMessage(message: OpfsWorkerRequest, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: { data: OpfsWorkerResponse }) => void): void;
  addEventListener(type: 'error', listener: (event: unknown) => void): void;
  terminate(): void;
}

export interface OpfsSinkOptions {
  readonly maxBytes: number;
  readonly fileName?: string;
  readonly abortTimeoutMs?: number;
  readonly getRoot?: () => Promise<OpfsDirectoryHandleLike>;
  readonly locks?: ExportLockManager;
  readonly createWorker?: () => WorkerLike;
}

export interface CreateSinkOptions {
  readonly maxBytes?: number;
  readonly opfs?: Omit<OpfsSinkOptions, 'maxBytes'>;
  readonly sinkFactory?: () => Promise<Mp4OutputSink> | Mp4OutputSink;
}

function mapWorkerError(code: OpfsErrorCode, message: string): Error {
  if (code === 'errorStorageFull') {
    return new AppError(
      'errorStorageFull',
      'Not enough storage space to create the video. Free up device storage or choose a shorter duration or lower quality.',
    );
  }
  if (code === 'outputTooLarge') return new Error('outputTooLarge');
  if (code === 'invalidOutput') return new Error('Invalid MP4 output');
  return new Error(message || 'OPFS export failed');
}

export class MemoryMp4Sink implements Mp4OutputSink {
  readonly kind = 'memory' as const;
  private readonly buffer = new Mp4Buffer();
  private readonly maxBytes: number;

  constructor(maxBytes: number = MAX_OUTPUT_BYTES) {
    this.maxBytes = maxBytes;
  }

  async write(data: Uint8Array, position: number): Promise<void> {
    if (!Number.isSafeInteger(position) || position < 0 || position + data.byteLength > this.maxBytes) {
      throw new Error('outputTooLarge');
    }
    this.buffer.write(data, position);
  }

  async finalize(): Promise<Mp4ExportResult> {
    try {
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
}

export class OpfsMp4Sink implements Mp4OutputSink {
  readonly kind = 'opfs' as const;
  private readonly worker: WorkerLike;
  private readonly getRoot: () => Promise<OpfsDirectoryHandleLike>;
  private readonly fileName: string;
  private readonly lock: HeldExportLock;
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
    abortTimeoutMs: number,
  ) {
    this.worker = worker;
    this.getRoot = getRoot;
    this.fileName = fileName;
    this.lock = lock;
    this.abortTimeoutMs = abortTimeoutMs;

    this.worker.addEventListener('message', (event) => {
      const response = event.data;
      const entry = this.pending.get(response.id);
      if (!entry) return;
      this.pending.delete(response.id);
      entry.resolve(response);
    });
    this.worker.addEventListener('error', () => {
      this.rejectAll(new Error('OPFS worker error.'));
    });
  }

  static async open(options: OpfsSinkOptions): Promise<OpfsMp4Sink> {
    const getRoot = options.getRoot ?? (() => navigator.storage.getDirectory() as unknown as Promise<OpfsDirectoryHandleLike>);
    const locks = options.locks ?? (navigator as Navigator & { locks?: ExportLockManager }).locks;
    if (!locks) throw new Error('Web Locks API unavailable.');
    const createWorker = options.createWorker ?? (
      () => new Worker(new URL('./opfs-export.worker.ts', import.meta.url), { type: 'module' }) as unknown as WorkerLike
    );
    const fileName = options.fileName ?? createUniqueExportFileName();
    const lock = await acquireExportLock(locks, fileName);

    let worker: WorkerLike | null = null;
    try {
      worker = createWorker();
    } catch (error) {
      await lock.release();
      throw error;
    }

    const sink = new OpfsMp4Sink(worker, getRoot, fileName, lock, options.abortTimeoutMs ?? 5000);
    try {
      const response = await sink.send({
        kind: 'open',
        fileName,
        maxBytes: options.maxBytes,
      });
      if (!response.ok) throw mapWorkerError(response.code, response.message);
      return sink;
    } catch (error) {
      await sink.abort();
      throw error;
    }
  }

  private rejectAll(error: Error): void {
    for (const entry of this.pending.values()) entry.reject(error);
    this.pending.clear();
  }

  private send(
    payload:
      | { readonly kind: 'open'; readonly fileName: string; readonly maxBytes: number }
      | { readonly kind: 'write'; readonly data: Uint8Array; readonly position: number }
      | { readonly kind: 'finalize' }
      | { readonly kind: 'abort' },
    transfer?: Transferable[],
  ): Promise<OpfsWorkerResponse> {
    if (this.workerTerminated) {
      return Promise.reject(new Error('OPFS worker already terminated.'));
    }
    const id = this.nextId++;
    const message = { id, ...payload } as OpfsWorkerRequest;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        if (transfer && transfer.length > 0) this.worker.postMessage(message, transfer);
        else this.worker.postMessage(message);
      } catch (error) {
        this.pending.delete(id);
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

  async write(data: Uint8Array, position: number): Promise<void> {
    if (this.finalized || this.aborted) {
      throw new Error('OPFS sink is no longer writable.');
    }
    // Always copy before transfer: StreamTarget(chunked: true) may emit sibling subarray views
    // backed by one ArrayBuffer, and transferring the shared buffer detaches the other slices.
    const copy = data.slice();
    const response = await this.send(
      { kind: 'write', data: copy, position },
      [copy.buffer],
    );
    if (!response.ok) throw mapWorkerError(response.code, response.message);
  }

  async finalize(): Promise<Mp4ExportResult> {
    if (this.finalized || this.aborted) {
      throw new Error('OPFS sink already finalized or aborted.');
    }
    this.finalized = true;
    try {
      const response = await this.send({ kind: 'finalize' });
      if (!response.ok) throw mapWorkerError(response.code, response.message);
      this.terminateWorker();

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
        const ackPromise = this.send({ kind: 'abort' }).then(() => { acked = true; });
        let timer: ReturnType<typeof setTimeout> | undefined;
        const timeoutPromise = new Promise<void>((resolve) => {
          timer = setTimeout(resolve, this.abortTimeoutMs);
        });
        try {
          await Promise.race([ackPromise.catch(() => undefined), timeoutPromise]);
        } finally {
          if (timer !== undefined) clearTimeout(timer);
        }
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
  if (options.sinkFactory) return options.sinkFactory();
  const maxBytes = options.maxBytes ?? MAX_OUTPUT_BYTES;
  const injectedOpfs = options.opfs?.getRoot && options.opfs?.locks && options.opfs?.createWorker;
  if (injectedOpfs || canAttemptOpfs()) {
    try {
      return await OpfsMp4Sink.open({ maxBytes, ...options.opfs });
    } catch {
      // Fall back safely to the 64 MiB in-memory buffer if OPFS initialization fails.
    }
  }
  return new MemoryMp4Sink(maxBytes);
}
