export const OPFS_EXPORT_DIR = 'timeline-exports';
export const OPFS_FILE_PATTERN = /^export-[A-Za-z0-9-]+\.mp4$/;
export const MP4_EXPORT_FILENAME = 'timeline-journey.mp4';

export type OpfsErrorCode =
  | 'errorStorageFull'
  | 'outputTooLarge'
  | 'invalidOutput'
  | 'openFailed'
  | 'writeFailed'
  | 'finalizeFailed';

export type OpfsWorkerRequest =
  | { readonly id: number; readonly kind: 'open'; readonly fileName: string; readonly maxBytes: number }
  | { readonly id: number; readonly kind: 'write'; readonly data: Uint8Array; readonly position: number }
  | { readonly id: number; readonly kind: 'finalize' }
  | { readonly id: number; readonly kind: 'abort' };

export type OpfsWorkerResponse =
  | { readonly id: number; readonly ok: true; readonly size?: number }
  | { readonly id: number; readonly ok: false; readonly code: OpfsErrorCode; readonly message: string };

export interface SyncAccessHandleLike {
  write(buffer: ArrayBufferView, options?: { at?: number }): number;
  read(buffer: ArrayBufferView, options?: { at?: number }): number;
  truncate(newSize: number): void;
  flush(): void;
  close(): void;
}

export interface OpfsFileHandleLike {
  getFile(): Promise<File>;
  createSyncAccessHandle(): Promise<SyncAccessHandleLike>;
}

export interface OpfsDirectoryHandleLike {
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<OpfsDirectoryHandleLike>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<OpfsFileHandleLike>;
  removeEntry(name: string): Promise<void>;
  entries?(): AsyncIterableIterator<[string, unknown]>;
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { name?: unknown; code?: unknown };
  return candidate.name === 'QuotaExceededError'
    || candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED'
    || candidate.code === 22
    || candidate.code === 1014;
}

export function isNotFoundError(error: unknown): boolean {
  return !!error && typeof error === 'object' && (error as { name?: unknown }).name === 'NotFoundError';
}

export function hasFtypSignature(bytes: Uint8Array): boolean {
  if (bytes.byteLength < 12) return false;
  return String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]) === 'ftyp';
}

export function writeAllToAccessHandle(
  handle: SyncAccessHandleLike,
  data: Uint8Array,
  position: number,
): void {
  let offset = 0;
  while (offset < data.byteLength) {
    const view = data.subarray(offset);
    const written = handle.write(view, { at: position + offset });
    if (!Number.isFinite(written) || written <= 0) {
      throw new Error('OPFS write made no progress.');
    }
    offset += written;
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Pure request handler shared by the dedicated OPFS module worker and Node MessageChannel tests.
 * Operations are serialized so close/delete cannot interleave with an in-flight write.
 */
export function createOpfsWorkerHandler(
  post: (response: OpfsWorkerResponse) => void,
  getRoot: () => Promise<OpfsDirectoryHandleLike>,
): (request: OpfsWorkerRequest) => Promise<void> {
  let dir: OpfsDirectoryHandleLike | null = null;
  let accessHandle: SyncAccessHandleLike | null = null;
  let fileName: string | null = null;
  let maxBytes = 0;
  let length = 0;
  let queue: Promise<void> = Promise.resolve();

  const closeHandle = (): void => {
    const active = accessHandle;
    accessHandle = null;
    if (active) {
      try { active.close(); } catch { /* Best-effort close on teardown. */ }
    }
  };

  const removeFile = async (): Promise<void> => {
    const targetDir = dir;
    const targetName = fileName;
    if (!targetDir || !targetName) return;
    try {
      await targetDir.removeEntry(targetName);
    } catch (error) {
      if (!isNotFoundError(error)) {
        // Ignore cleanup errors during abort/error recovery; startup sweep handles orphans.
      }
    }
  };

  const handleRequest = async (request: OpfsWorkerRequest): Promise<void> => {
    if (request.kind === 'open') {
      closeHandle();
      fileName = request.fileName;
      maxBytes = request.maxBytes;
      length = 0;
      if (!OPFS_FILE_PATTERN.test(request.fileName)) {
        post({ id: request.id, ok: false, code: 'openFailed', message: 'Invalid export filename.' });
        return;
      }
      if (!Number.isSafeInteger(request.maxBytes) || request.maxBytes <= 0) {
        post({ id: request.id, ok: false, code: 'openFailed', message: 'Invalid export size limit.' });
        return;
      }
      try {
        const root = await getRoot();
        dir = await root.getDirectoryHandle(OPFS_EXPORT_DIR, { create: true });
        const fileHandle = await dir.getFileHandle(request.fileName, { create: true });
        if (typeof fileHandle.createSyncAccessHandle !== 'function') {
          await removeFile();
          post({ id: request.id, ok: false, code: 'openFailed', message: 'SyncAccessHandle unavailable.' });
          return;
        }
        accessHandle = await fileHandle.createSyncAccessHandle();
        accessHandle.truncate(0);
        post({ id: request.id, ok: true });
      } catch (error) {
        closeHandle();
        await removeFile();
        post({
          id: request.id,
          ok: false,
          code: isQuotaExceededError(error) ? 'errorStorageFull' : 'openFailed',
          message: errorMessage(error),
        });
      }
      return;
    }

    if (request.kind === 'write') {
      if (!accessHandle) {
        post({ id: request.id, ok: false, code: 'writeFailed', message: 'OPFS handle is closed.' });
        return;
      }
      const end = request.position + request.data.byteLength;
      if (!Number.isSafeInteger(request.position) || request.position < 0 || !Number.isSafeInteger(end) || end > maxBytes) {
        post({ id: request.id, ok: false, code: 'outputTooLarge', message: 'outputTooLarge' });
        return;
      }
      try {
        writeAllToAccessHandle(accessHandle, request.data, request.position);
        length = Math.max(length, end);
        post({ id: request.id, ok: true });
      } catch (error) {
        closeHandle();
        await removeFile();
        post({
          id: request.id,
          ok: false,
          code: isQuotaExceededError(error) ? 'errorStorageFull' : 'writeFailed',
          message: errorMessage(error),
        });
      }
      return;
    }

    if (request.kind === 'finalize') {
      if (!accessHandle) {
        post({ id: request.id, ok: false, code: 'finalizeFailed', message: 'OPFS handle is closed.' });
        return;
      }
      try {
        if (length < 12) {
          throw new Error('Invalid MP4 output');
        }
        const header = new Uint8Array(12);
        let readOffset = 0;
        while (readOffset < header.byteLength) {
          const read = accessHandle.read(header.subarray(readOffset), { at: readOffset });
          if (!Number.isFinite(read) || read <= 0) {
            throw new Error('Invalid MP4 output');
          }
          readOffset += read;
        }
        if (!hasFtypSignature(header)) {
          throw new Error('Invalid MP4 output');
        }
        accessHandle.flush();
        closeHandle();
        post({ id: request.id, ok: true, size: length });
      } catch (error) {
        closeHandle();
        await removeFile();
        const code: OpfsErrorCode = isQuotaExceededError(error)
          ? 'errorStorageFull'
          : errorMessage(error) === 'Invalid MP4 output'
            ? 'invalidOutput'
            : 'finalizeFailed';
        post({ id: request.id, ok: false, code, message: errorMessage(error) });
      }
      return;
    }

    // abort: close SyncAccessHandle before deleting so Safari releases the file lock first.
    closeHandle();
    await removeFile();
    post({ id: request.id, ok: true });
  };

  return (request) => {
    const task = queue.then(() => handleRequest(request));
    queue = task.catch(() => undefined);
    return task;
  };
}
