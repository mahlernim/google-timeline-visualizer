import type { TextKey } from './i18n';

/**
 * An error whose text the user will see, carrying the catalog key rather than the message.
 *
 * renderer.ts and video.ts stay locale-free: they throw AppError with a stable code and an
 * English message, and main.ts turns the code into text with the active catalog. The English
 * message is what reaches the console and any caller that does not know about codes.
 */
export class AppError extends Error {
  constructor(public readonly code: TextKey, message: string) {
    super(message);
    this.name = 'AppError';
  }
}

export type VectorMapFailureReason = 'timeout' | 'rateLimited' | 'network' | 'webgl' | 'unknown';

/** Never include provider response text or credential-bearing URLs. */
export class VectorMapError extends Error {
  constructor(public readonly reason: VectorMapFailureReason = 'unknown') {
    super('Vector map unavailable');
    this.name = 'VectorMapError';
  }
}

export type TileErrorCode = 'errorTileFetch' | 'errorTileDecode' | 'errorTileBudget';

/** Never include tile URLs, API keys, or provider response bodies. */
export class TileLoadError extends Error {
  constructor(
    public readonly code: TileErrorCode,
    message = 'Map images could not be loaded.',
  ) {
    super(message);
    this.name = 'TileLoadError';
  }
}

/** Mid-export WebCodecs or muxer failure, distinct from storage/output validation. */
export class EncoderError extends Error {
  readonly code = 'errorEncoderFailed' as const;
  constructor(message = 'Video encoding failed.', options?: ErrorOptions) {
    super(message, options);
    this.name = 'EncoderError';
  }
}

export function fallbackErrorTextKey(
  error: unknown,
  fallbackKey: 'errorPreviewFailed' | 'errorExportFailed' = 'errorPreviewFailed',
): TextKey {
  if (error instanceof TileLoadError) return 'errorMapTilesFailed';
  if (error instanceof EncoderError) return 'errorExportFailed';
  if (error instanceof AppError) return error.code;
  return fallbackKey;
}
