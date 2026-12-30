import type { PlatformLayout } from './device';
import { AppError, EncoderError, TileLoadError, VectorMapError, type VectorMapFailureReason } from './errors';
import { ImportError } from './import-types';
import type { MapAssignment, VectorMapProvider } from './vector-provider';
import type { VideoAspectRatio } from './video-format';

export type FileSizeBucket = '<1mb' | '1-10mb' | '10-50mb' | '50-200mb' | '200mb+';
export type OutputSizeBucket = '<5mb' | '5-16mb' | '16-32mb' | '32-64mb' | '64mb+';
export type LandingCta =
  | 'open_web'
  | 'play_store'
  | 'apk_download'
  | 'open_testing'
  | 'share_app'
  | 'copy_in_app_link'
  | 'demo_play';
export type MapStyleValue = 'vector' | 'raster';
export type ShareOutcome = 'success' | 'cancelled' | 'unavailable';

export type ImportErrorCode =
  | 'malformed-json'
  | 'empty-file'
  | 'truncated-json'
  | 'file-unreadable'
  | 'legacy-format'
  | 'unsupported-format'
  | 'no-usable-locations'
  | 'rangeTooLarge'
  | 'invalidDates'
  | 'invalidSettings'
  | 'importFailed'
  | 'errorTooFewPoints'
  | 'unknown';

export type ExportBlockReason = 'outputTooLarge' | 'errorNoEncoder' | 'errorFormatUnsupported';

export type ExportErrorCode =
  | 'outputTooLarge'
  | 'errorNoEncoder'
  | 'errorFormatUnsupported'
  | 'errorCanvasSize'
  | 'errorEncoderOutput'
  | 'errorEncoderFailed'
  | 'errorStorageFull'
  | 'errorCanvasUnavailable'
  | 'errorAspectRatio'
  | 'errorTileFetch'
  | 'errorTileDecode'
  | 'errorTileBudget'
  | 'errorPreviewFailed'
  | 'errorTooFewPoints'
  | 'vectorFailed'
  | 'unknown';

export type PreviewErrorCode =
  | 'vectorFailed'
  | 'errorCanvasUnavailable'
  | 'errorAspectRatio'
  | 'errorTileFetch'
  | 'errorTileDecode'
  | 'errorTileBudget'
  | 'errorPreviewFailed'
  | 'errorTooFewPoints'
  | 'unknown';

export type ExportCancelReason =
  | 'cancel_button'
  | 'back'
  | 'step_nav'
  | 'map_style_change'
  | 'new_file';

export type StopReason =
  | ExportCancelReason
  | 'pagehide'
  | 'visibility_hidden'
  | 'raw_dialog_cancel';

export interface ExportFormatMeta {
  aspect_ratio: VideoAspectRatio;
  resolution: number;
  frame_rate: number;
  duration_seconds: number;
}

export interface ExportAttemptMeta extends ExportFormatMeta {
  map_style: MapStyleValue;
  map_provider?: VectorMapProvider;
  map_assignment?: MapAssignment;
}

export interface DeviceContext {
  readonly platform_layout: PlatformLayout;
  readonly is_in_app_browser: boolean;
}

export interface AnalyticsEventMap {
  landing_view: DeviceContext;
  landing_cta: { cta: LandingCta } & DeviceContext;
  step_view: { step: 0 | 1 | 2 | 3 } & DeviceContext;
  export_help_open: { help_platform: 'android' | 'ios' } & DeviceContext;
  timeline_import_success: { has_semantic: boolean; has_raw: boolean; file_size_bucket: FileSizeBucket } & DeviceContext;
  timeline_import_error: { error_code: ImportErrorCode; step: 0 | 1; file_size_bucket?: FileSizeBucket } & DeviceContext;
  map_consent_accept: { map_style: MapStyleValue; map_provider?: VectorMapProvider; map_assignment?: MapAssignment } & DeviceContext;
  preview_start: { map_style: MapStyleValue; map_provider?: VectorMapProvider; map_assignment?: MapAssignment; aspect_ratio: VideoAspectRatio } & DeviceContext;
  preview_complete: { map_style: MapStyleValue; map_provider?: VectorMapProvider; map_assignment?: MapAssignment; aspect_ratio: VideoAspectRatio } & DeviceContext;
  preview_error: {
    map_style: MapStyleValue;
    map_provider?: VectorMapProvider;
    map_assignment?: MapAssignment;
    error_code: PreviewErrorCode;
    vector_fail_reason?: VectorMapFailureReason;
  } & DeviceContext;
  export_blocked: ExportFormatMeta & { block_reason: ExportBlockReason } & DeviceContext;
  export_start: ExportAttemptMeta & DeviceContext;
  export_complete: ExportAttemptMeta & { output_size_bucket: OutputSizeBucket } & DeviceContext;
  export_error: ExportAttemptMeta & {
    error_code: ExportErrorCode;
    vector_fail_reason?: VectorMapFailureReason;
  } & DeviceContext;
  export_cancel: ExportFormatMeta & {
    cancel_reason: ExportCancelReason;
    map_style?: MapStyleValue;
    map_provider?: VectorMapProvider;
    map_assignment?: MapAssignment;
  } & DeviceContext;
  export_share: { outcome: ShareOutcome } & DeviceContext;
  export_download: DeviceContext;
  export_android_cta: { cta: 'play_store' | 'apk_download' | 'dismiss' | 'error_rescue_play' } & DeviceContext;
}

export type AnalyticsEventName = keyof AnalyticsEventMap;

export type GtagFn = (command: 'event', eventName: string, params?: Record<string, string | number | boolean>) => void;

export interface AnalyticsEnv {
  hostname: string;
  gtag?: GtagFn;
}

const ALLOWED_KEYS: { [K in AnalyticsEventName]: ReadonlyArray<keyof AnalyticsEventMap[K]> } = {
  landing_view: ['platform_layout', 'is_in_app_browser'],
  landing_cta: ['cta', 'platform_layout', 'is_in_app_browser'],
  step_view: ['step', 'platform_layout', 'is_in_app_browser'],
  export_help_open: ['help_platform', 'platform_layout', 'is_in_app_browser'],
  timeline_import_success: ['has_semantic', 'has_raw', 'file_size_bucket', 'platform_layout', 'is_in_app_browser'],
  timeline_import_error: ['error_code', 'step', 'file_size_bucket', 'platform_layout', 'is_in_app_browser'],
  map_consent_accept: ['map_style', 'map_provider', 'map_assignment', 'platform_layout', 'is_in_app_browser'],
  preview_start: ['map_style', 'map_provider', 'map_assignment', 'aspect_ratio', 'platform_layout', 'is_in_app_browser'],
  preview_complete: ['map_style', 'map_provider', 'map_assignment', 'aspect_ratio', 'platform_layout', 'is_in_app_browser'],
  preview_error: ['map_style', 'map_provider', 'map_assignment', 'error_code', 'vector_fail_reason', 'platform_layout', 'is_in_app_browser'],
  export_blocked: ['block_reason', 'aspect_ratio', 'resolution', 'frame_rate', 'duration_seconds', 'platform_layout', 'is_in_app_browser'],
  export_start: ['aspect_ratio', 'resolution', 'frame_rate', 'duration_seconds', 'map_style', 'map_provider', 'map_assignment', 'platform_layout', 'is_in_app_browser'],
  export_complete: ['aspect_ratio', 'resolution', 'frame_rate', 'duration_seconds', 'map_style', 'map_provider', 'map_assignment', 'output_size_bucket', 'platform_layout', 'is_in_app_browser'],
  export_error: ['error_code', 'vector_fail_reason', 'aspect_ratio', 'resolution', 'frame_rate', 'duration_seconds', 'map_style', 'map_provider', 'map_assignment', 'platform_layout', 'is_in_app_browser'],
  export_cancel: ['cancel_reason', 'aspect_ratio', 'resolution', 'frame_rate', 'duration_seconds', 'map_style', 'map_provider', 'map_assignment', 'platform_layout', 'is_in_app_browser'],
  export_share: ['outcome', 'platform_layout', 'is_in_app_browser'],
  export_download: ['platform_layout', 'is_in_app_browser'],
  export_android_cta: ['cta', 'platform_layout', 'is_in_app_browser'],
};

const IMPORT_ERROR_CODES = new Set<ImportErrorCode>([
  'malformed-json',
  'empty-file',
  'truncated-json',
  'file-unreadable',
  'legacy-format',
  'unsupported-format',
  'no-usable-locations',
  'rangeTooLarge',
  'invalidDates',
  'invalidSettings',
  'importFailed',
  'errorTooFewPoints',
]);

const EXPORT_ERROR_CODES = new Set<ExportErrorCode>([
  'outputTooLarge',
  'errorNoEncoder',
  'errorFormatUnsupported',
  'errorCanvasSize',
  'errorEncoderOutput',
  'errorEncoderFailed',
  'errorStorageFull',
  'errorCanvasUnavailable',
  'errorAspectRatio',
  'errorTileFetch',
  'errorTileDecode',
  'errorTileBudget',
  'errorPreviewFailed',
  'errorTooFewPoints',
  'vectorFailed',
]);

const PREVIEW_ERROR_CODES = new Set<PreviewErrorCode>([
  'errorCanvasUnavailable',
  'errorAspectRatio',
  'errorTileFetch',
  'errorTileDecode',
  'errorTileBudget',
  'errorPreviewFailed',
  'errorTooFewPoints',
]);

const EXPORT_CANCEL_REASONS = new Set<ExportCancelReason>([
  'cancel_button',
  'back',
  'step_nav',
  'map_style_change',
  'new_file',
]);

const VECTOR_FAIL_REASONS = new Set<VectorMapFailureReason>([
  'timeout',
  'rateLimited',
  'network',
  'webgl',
  'unknown',
]);

const MIB = 1024 * 1024;

export function isAnalyticsHost(hostname: string): boolean {
  return hostname !== '' && hostname !== 'localhost' && hostname !== '127.0.0.1' && hostname !== '[::1]';
}

export function fileSizeBucket(bytes: number): FileSizeBucket {
  if (bytes < MIB) return '<1mb';
  if (bytes < 10 * MIB) return '1-10mb';
  if (bytes < 50 * MIB) return '10-50mb';
  if (bytes < 200 * MIB) return '50-200mb';
  return '200mb+';
}

export function outputSizeBucket(bytes: number): OutputSizeBucket {
  if (bytes < 5 * MIB) return '<5mb';
  if (bytes < 16 * MIB) return '5-16mb';
  if (bytes < 32 * MIB) return '16-32mb';
  if (bytes < 64 * MIB) return '32-64mb';
  return '64mb+';
}

function rawErrorCode(error: unknown): string {
  if (error instanceof ImportError) return error.code;
  if (error instanceof AppError) return error.code;
  if (error instanceof TileLoadError) return error.code;
  if (error instanceof EncoderError) return error.code;
  if (error instanceof VectorMapError) return 'vectorFailed';
  if (error instanceof Error) return error.message;
  return '';
}

export function classifyImportError(error: unknown): ImportErrorCode {
  const code = rawErrorCode(error);
  return IMPORT_ERROR_CODES.has(code as ImportErrorCode) ? code as ImportErrorCode : 'unknown';
}

export function classifyExportError(error: unknown): ExportErrorCode {
  const code = rawErrorCode(error);
  return EXPORT_ERROR_CODES.has(code as ExportErrorCode) ? code as ExportErrorCode : 'unknown';
}

export function classifyPreviewError(error: unknown): PreviewErrorCode {
  if (error instanceof VectorMapError) return 'vectorFailed';
  if (error instanceof TileLoadError) return error.code;
  if (error instanceof AppError && PREVIEW_ERROR_CODES.has(error.code as PreviewErrorCode)) {
    return error.code as PreviewErrorCode;
  }
  return 'unknown';
}

export function classifyVectorFailReason(error: unknown): VectorMapFailureReason | undefined {
  if (!(error instanceof VectorMapError)) return undefined;
  return VECTOR_FAIL_REASONS.has(error.reason) ? error.reason : 'unknown';
}

export function sanitizeEventParams<K extends AnalyticsEventName>(
  event: K,
  params: AnalyticsEventMap[K],
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  const source = params as unknown as Record<string, unknown>;
  for (const key of ALLOWED_KEYS[event]) {
    const value = source[key as string];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      clean[key as string] = value;
    }
  }
  return clean;
}

export function trackEvent<K extends AnalyticsEventName>(
  event: K,
  params: AnalyticsEventMap[K],
  env?: AnalyticsEnv,
): boolean {
  const runtime = env ?? {
    hostname: typeof globalThis.location?.hostname === 'string' ? globalThis.location.hostname : '',
    gtag: (globalThis as { gtag?: GtagFn }).gtag,
  };
  if (!isAnalyticsHost(runtime.hostname) || typeof runtime.gtag !== 'function') return false;
  try {
    runtime.gtag('event', event, sanitizeEventParams(event, params));
    return true;
  } catch {
    return false;
  }
}

export type AnalyticsEmit = <K extends AnalyticsEventName>(event: K, params: AnalyticsEventMap[K]) => boolean;

export interface ExportAnalyticsTracker {
  blocked(reason: ExportBlockReason, meta: ExportFormatMeta): void;
  start(meta: ExportAttemptMeta): void;
  complete(outputBytes: number): void;
  fail(error: unknown): void;
  stop(reason: StopReason): void;
}

export function createExportAnalyticsTracker(
  emit: AnalyticsEmit = trackEvent,
  device: DeviceContext = { platform_layout: 'other', is_in_app_browser: false },
): ExportAnalyticsTracker {
  let active: ExportAttemptMeta | null = null;
  return {
    blocked(reason, meta) {
      emit('export_blocked', {
        block_reason: reason,
        aspect_ratio: meta.aspect_ratio,
        resolution: meta.resolution,
        frame_rate: meta.frame_rate,
        duration_seconds: meta.duration_seconds,
        ...device,
      });
    },
    start(meta) {
      active = { ...meta };
      emit('export_start', { ...active, ...device });
    },
    complete(outputBytes) {
      if (!active) return;
      const current = active;
      active = null;
      emit('export_complete', { ...current, output_size_bucket: outputSizeBucket(outputBytes), ...device });
    },
    fail(error) {
      if (!active) return;
      const current = active;
      active = null;
      const vectorFailReason = classifyVectorFailReason(error);
      emit('export_error', {
        ...current,
        error_code: classifyExportError(error),
        ...(vectorFailReason ? { vector_fail_reason: vectorFailReason } : {}),
        ...device,
      });
    },
    stop(reason) {
      if (!active) return;
      const current = active;
      active = null;
      if (EXPORT_CANCEL_REASONS.has(reason as ExportCancelReason)) {
        emit('export_cancel', {
          cancel_reason: reason as ExportCancelReason,
          aspect_ratio: current.aspect_ratio,
          resolution: current.resolution,
          frame_rate: current.frame_rate,
          duration_seconds: current.duration_seconds,
          map_style: current.map_style,
          ...(current.map_provider ? { map_provider: current.map_provider } : {}),
          ...(current.map_assignment ? { map_assignment: current.map_assignment } : {}),
          ...device,
        });
      }
    },
  };
}

export interface HelpOpenTracker {
  setOpen(details: { open: boolean }, open: boolean): void;
  handleToggle(isOpen: boolean): void;
}

/**
 * Distinguishes programmatic `<details>` expansion/collapse from user-initiated opens.
 * Browsers queue `<details>` `toggle` events asynchronously, so registering the listener
 * after setting `details.open = true` does not prevent the automatic event from firing.
 */
export function createHelpOpenTracker(onUserOpen: () => void): HelpOpenTracker {
  let ignoreNextOpen = false;
  return {
    setOpen(details, open) {
      if (open && !details.open) ignoreNextOpen = true;
      else if (!open) ignoreNextOpen = false;
      details.open = open;
    },
    handleToggle(isOpen) {
      if (!isOpen) {
        ignoreNextOpen = false;
        return;
      }
      if (ignoreNextOpen) {
        ignoreNextOpen = false;
        return;
      }
      onUserOpen();
    },
  };
}
