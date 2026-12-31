import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  classifyExportError,
  classifyImportError,
  classifyPreviewError,
  classifyVectorFailReason,
  createExportAnalyticsTracker,
  createHelpOpenTracker,
  fileSizeBucket,
  isAnalyticsHost,
  outputSizeBucket,
  sanitizeEventParams,
  trackEvent,
} from './analytics';
import type { AnalyticsEmit, AnalyticsEventName, DeviceContext, ExportFormatMeta } from './analytics';
import { AppError, EncoderError, fallbackErrorTextKey, TileLoadError, VectorMapError } from './errors';
import { ImportError } from './import-types';

const MIB = 1024 * 1024;

const IOS_IN_APP: DeviceContext = {
  platform_layout: 'ios',
  is_in_app_browser: true,
};

const BASE_META: ExportFormatMeta = {
  aspect_ratio: 'portrait',
  resolution: 1080,
  frame_rate: 30,
  duration_seconds: 60,
};

const LOWER_META: ExportFormatMeta = {
  aspect_ratio: 'square',
  resolution: 480,
  frame_rate: 15,
  duration_seconds: 15,
};

describe('web funnel analytics', () => {
  it('enables analytics only outside localhost hosts', () => {
    expect(isAnalyticsHost('ahn-lab.org')).toBe(true);
    expect(isAnalyticsHost('localhost')).toBe(false);
    expect(isAnalyticsHost('127.0.0.1')).toBe(false);
    expect(isAnalyticsHost('[::1]')).toBe(false);
    expect(isAnalyticsHost('')).toBe(false);
  });

  it('no-ops safely on localhost, when gtag is missing, or when gtag throws', () => {
    const gtag = vi.fn();
    expect(trackEvent('export_download', IOS_IN_APP, { hostname: 'localhost', gtag })).toBe(false);
    expect(trackEvent('export_download', IOS_IN_APP, { hostname: 'ahn-lab.org', gtag: undefined })).toBe(false);
    expect(gtag).not.toHaveBeenCalled();

    const throwing = vi.fn(() => { throw new Error('blocked'); });
    expect(trackEvent('export_download', IOS_IN_APP, { hostname: 'ahn-lab.org', gtag: throwing })).toBe(false);
    expect(throwing).toHaveBeenCalledTimes(1);
  });

  it('strips unexpected or sensitive keys from event payloads', () => {
    const unsafe = {
      has_semantic: true,
      has_raw: false,
      file_size_bucket: '1-10mb',
      ...IOS_IN_APP,
      fileName: 'MyTrip.json',
      title: 'Home to Work',
      coords: '37.5665,126.9780',
      dates: '2026-01-01..2026-12-31',
      message: 'raw error details',
    } as unknown as Parameters<typeof sanitizeEventParams<'timeline_import_success'>>[1];

    expect(sanitizeEventParams('timeline_import_success', unsafe)).toEqual({
      has_semantic: true,
      has_raw: false,
      file_size_bucket: '1-10mb',
      ...IOS_IN_APP,
    });

    const gtag = vi.fn();
    expect(trackEvent('timeline_import_success', unsafe, { hostname: 'ahn-lab.org', gtag })).toBe(true);
    expect(gtag).toHaveBeenCalledWith('event', 'timeline_import_success', {
      has_semantic: true,
      has_raw: false,
      file_size_bucket: '1-10mb',
      ...IOS_IN_APP,
    });

    gtag.mockClear();
    const importErrorPayload = {
      error_code: 'no-usable-locations',
      step: 0,
      file_size_bucket: '10-50mb',
      filename: 'secret.json',
      ...IOS_IN_APP,
    } as unknown as Parameters<typeof trackEvent<'timeline_import_error'>>[1];
    expect(trackEvent('timeline_import_error', importErrorPayload, { hostname: 'ahn-lab.org', gtag })).toBe(true);
    expect(gtag).toHaveBeenCalledWith('event', 'timeline_import_error', {
      error_code: 'no-usable-locations',
      step: 0,
      file_size_bucket: '10-50mb',
      ...IOS_IN_APP,
    });
  });

  it('buckets file and output sizes coarsely', () => {
    expect(fileSizeBucket(500 * 1024)).toBe('<1mb');
    expect(fileSizeBucket(MIB)).toBe('1-10mb');
    expect(fileSizeBucket(10 * MIB)).toBe('10-50mb');
    expect(fileSizeBucket(50 * MIB)).toBe('50-200mb');
    expect(fileSizeBucket(200 * MIB)).toBe('200mb+');

    expect(outputSizeBucket(4 * MIB)).toBe('<5mb');
    expect(outputSizeBucket(5 * MIB)).toBe('5-16mb');
    expect(outputSizeBucket(16 * MIB)).toBe('16-32mb');
    expect(outputSizeBucket(32 * MIB)).toBe('32-64mb');
    expect(outputSizeBucket(64 * MIB)).toBe('64mb+');
  });

  it('classifies errors strictly against allowlists', () => {
    expect(classifyImportError(new ImportError('rangeTooLarge'))).toBe('rangeTooLarge');
    expect(classifyImportError(new ImportError('file-unreadable'))).toBe('file-unreadable');
    expect(classifyImportError(new ImportError('empty-file'))).toBe('empty-file');
    expect(classifyImportError(new ImportError('truncated-json'))).toBe('truncated-json');
    expect(classifyImportError(new ImportError('importFailed'))).toBe('importFailed');
    expect(classifyImportError(new AppError('errorTooFewPoints', 'detail'))).toBe('errorTooFewPoints');
    expect(classifyImportError(new Error('sensitive file path /Users/me/Timeline.json'))).toBe('unknown');

    expect(classifyExportError(new Error('outputTooLarge'))).toBe('outputTooLarge');
    expect(classifyExportError(new VectorMapError())).toBe('vectorFailed');
    expect(classifyExportError(new AppError('errorNoEncoder', 'no encoder'))).toBe('errorNoEncoder');
    expect(classifyExportError(new AppError('errorEncoderOutput', 'invalid mp4'))).toBe('errorEncoderOutput');
    expect(classifyExportError(new EncoderError('encoding failed'))).toBe('errorEncoderFailed');
    expect(classifyExportError(new TileLoadError('errorTileFetch'))).toBe('errorTileFetch');
    expect(classifyExportError(new TileLoadError('errorTileDecode'))).toBe('errorTileDecode');
    expect(classifyExportError(new TileLoadError('errorTileBudget'))).toBe('errorTileBudget');
    expect(classifyExportError(new AppError('errorStorageFull', 'quota exceeded'))).toBe('errorStorageFull');
    expect(classifyExportError(new AppError('errorCanvasUnavailable', 'no context'))).toBe('errorCanvasUnavailable');
    expect(classifyExportError(new AppError('errorAspectRatio', 'aspect mismatch'))).toBe('errorAspectRatio');
    expect(classifyExportError(new AppError('errorPreviewFailed', 'map failed'))).toBe('errorPreviewFailed');
    expect(classifyExportError(new AppError('errorTooFewPoints', 'too few'))).toBe('errorTooFewPoints');
    expect(classifyExportError(new Error('errorVideoFailed'))).toBe('unknown');
    expect(classifyExportError(new Error('unexpected encoder stack trace'))).toBe('unknown');

    expect(classifyPreviewError(new VectorMapError('rateLimited'))).toBe('vectorFailed');
    expect(classifyVectorFailReason(new VectorMapError('rateLimited'))).toBe('rateLimited');
    expect(classifyVectorFailReason(new VectorMapError('timeout'))).toBe('timeout');
    expect(classifyVectorFailReason(new VectorMapError('network'))).toBe('network');
    expect(classifyVectorFailReason(new VectorMapError('webgl'))).toBe('webgl');
    expect(classifyVectorFailReason(new VectorMapError())).toBe('unknown');
    expect(classifyVectorFailReason(new VectorMapError('raw-url' as never))).toBe('unknown');
    expect(classifyVectorFailReason(new TileLoadError('errorTileFetch'))).toBeUndefined();
    expect(classifyPreviewError(new TileLoadError('errorTileFetch'))).toBe('errorTileFetch');
    expect(classifyPreviewError(new TileLoadError('errorTileDecode'))).toBe('errorTileDecode');
    expect(classifyPreviewError(new TileLoadError('errorTileBudget'))).toBe('errorTileBudget');
    expect(classifyPreviewError(new AppError('errorCanvasUnavailable', 'no context'))).toBe('errorCanvasUnavailable');
    expect(classifyPreviewError(new AppError('errorAspectRatio', 'aspect mismatch'))).toBe('errorAspectRatio');
    expect(classifyPreviewError(new AppError('errorPreviewFailed', 'boom'))).toBe('errorPreviewFailed');
    expect(classifyPreviewError(new AppError('errorTooFewPoints', 'too few'))).toBe('errorTooFewPoints');
    expect(classifyPreviewError(new Error('raw error text'))).toBe('unknown');

    expect(fallbackErrorTextKey(new TileLoadError('errorTileFetch'), 'errorPreviewFailed')).toBe('errorMapTilesFailed');
    expect(fallbackErrorTextKey(new TileLoadError('errorTileDecode'), 'errorExportFailed')).toBe('errorMapTilesFailed');
    expect(fallbackErrorTextKey(new TileLoadError('errorTileBudget'), 'errorExportFailed')).toBe('errorMapTilesFailed');
    expect(fallbackErrorTextKey(new EncoderError('boom'), 'errorPreviewFailed')).toBe('errorExportFailed');
    expect(fallbackErrorTextKey(new Error('boom'), 'errorExportFailed')).toBe('errorExportFailed');
    expect(fallbackErrorTextKey(new Error('boom'), 'errorPreviewFailed')).toBe('errorPreviewFailed');
  });

  it('preserves step and device context on timeline_import_error and strips forbidden fields', () => {
    const unsafe = {
      error_code: 'rangeTooLarge',
      step: 1,
      ...IOS_IN_APP,
      fileName: 'Trip.json',
      coords: '37.5,127.0',
    } as unknown as Parameters<typeof sanitizeEventParams<'timeline_import_error'>>[1];

    expect(sanitizeEventParams('timeline_import_error', unsafe)).toEqual({
      error_code: 'rangeTooLarge',
      step: 1,
      ...IOS_IN_APP,
    });
  });

  it('preserves platform_layout and is_in_app_browser while stripping forbidden fields across workflow events', () => {
    const forbidden = {
      fileName: 'Secret.json',
      title: 'Private Trip',
      coords: '37.5,127.0',
      dates: '2026-01-01',
      message: 'boom',
    };
    const cases: Array<[AnalyticsEventName, Record<string, unknown>, Record<string, unknown>]> = [
      ['landing_cta', { cta: 'open_web', ...IOS_IN_APP }, { cta: 'open_web', ...IOS_IN_APP }],
      ['landing_cta', { cta: 'copy_in_app_link', ...IOS_IN_APP }, { cta: 'copy_in_app_link', ...IOS_IN_APP }],
      ['export_help_open', { help_platform: 'ios', ...IOS_IN_APP }, { help_platform: 'ios', ...IOS_IN_APP }],
      ['map_consent_accept', { map_style: 'vector', ...IOS_IN_APP }, { map_style: 'vector', ...IOS_IN_APP }],
      ['preview_start', { map_style: 'vector', aspect_ratio: 'portrait', ...IOS_IN_APP }, { map_style: 'vector', aspect_ratio: 'portrait', ...IOS_IN_APP }],
      ['preview_complete', { map_style: 'raster', aspect_ratio: 'square', ...IOS_IN_APP }, { map_style: 'raster', aspect_ratio: 'square', ...IOS_IN_APP }],
      ['preview_error', { map_style: 'vector', error_code: 'vectorFailed', ...IOS_IN_APP }, { map_style: 'vector', error_code: 'vectorFailed', ...IOS_IN_APP }],
      ['export_blocked', { block_reason: 'outputTooLarge', ...BASE_META, ...IOS_IN_APP }, { block_reason: 'outputTooLarge', ...BASE_META, ...IOS_IN_APP }],
      ['export_start', { ...LOWER_META, map_style: 'vector', ...IOS_IN_APP }, { ...LOWER_META, map_style: 'vector', ...IOS_IN_APP }],
      ['export_complete', { ...LOWER_META, map_style: 'vector', output_size_bucket: '5-16mb', ...IOS_IN_APP }, { ...LOWER_META, map_style: 'vector', output_size_bucket: '5-16mb', ...IOS_IN_APP }],
      ['export_error', { ...LOWER_META, map_style: 'vector', error_code: 'vectorFailed', ...IOS_IN_APP }, { ...LOWER_META, map_style: 'vector', error_code: 'vectorFailed', ...IOS_IN_APP }],
      ['export_cancel', { cancel_reason: 'cancel_button', ...LOWER_META, ...IOS_IN_APP }, { cancel_reason: 'cancel_button', ...LOWER_META, ...IOS_IN_APP }],
      ['export_share', { outcome: 'success', ...IOS_IN_APP }, { outcome: 'success', ...IOS_IN_APP }],
      ['export_download', { ...IOS_IN_APP }, { ...IOS_IN_APP }],
      ['export_android_cta', { cta: 'play_store', platform_layout: 'android', is_in_app_browser: false }, { cta: 'play_store', platform_layout: 'android', is_in_app_browser: false }],
    ];

    for (const [event, payload, expected] of cases) {
      const sanitized = sanitizeEventParams(
        event,
        { ...payload, ...forbidden } as unknown as Parameters<typeof sanitizeEventParams<typeof event>>[1],
      );
      expect(sanitized, event).toEqual(expected);
    }
  });

  it('records oversized block followed by lower-resolution retry without counting an export error', () => {
    const events: Array<{ event: AnalyticsEventName; params: Record<string, unknown> }> = [];
    const emit: AnalyticsEmit = (event, params) => {
      events.push({ event, params: { ...params } });
      return true;
    };
    const tracker = createExportAnalyticsTracker(emit, IOS_IN_APP);

    tracker.blocked('outputTooLarge', BASE_META);
    tracker.start({ ...LOWER_META, map_style: 'vector' });
    tracker.complete(8 * MIB);

    expect(events.filter((e) => e.event === 'export_blocked')).toHaveLength(1);
    expect(events.filter((e) => e.event === 'export_start')).toHaveLength(1);
    expect(events.filter((e) => e.event === 'export_complete')).toHaveLength(1);
    expect(events.filter((e) => e.event === 'export_error')).toHaveLength(0);
    expect(events[0].params.block_reason).toBe('outputTooLarge');
    expect(events[2].params.output_size_bucket).toBe('5-16mb');
    for (const entry of events) {
      expect(entry.params.platform_layout).toBe('ios');
      expect(entry.params.is_in_app_browser).toBe(true);
    }
  });

  it('attaches device context to export_error and export_cancel tracker events', () => {
    const events: Array<{ event: AnalyticsEventName; params: Record<string, unknown> }> = [];
    const tracker = createExportAnalyticsTracker((event, params) => {
      events.push({ event, params: { ...params } });
      return true;
    }, { platform_layout: 'android', is_in_app_browser: false });

    tracker.start({ ...LOWER_META, map_style: 'vector', map_provider: 'protomaps', map_assignment: 'protomaps' });
    tracker.fail(new VectorMapError('rateLimited'));
    tracker.start({ ...LOWER_META, map_style: 'raster', map_provider: 'carto', map_assignment: 'protomaps' });
    tracker.stop('cancel_button');

    expect(events.map((e) => e.event)).toEqual(['export_start', 'export_error', 'export_start', 'export_cancel']);
    expect(events[1].params.error_code).toBe('vectorFailed');
    expect(events[1].params.vector_fail_reason).toBe('rateLimited');
    expect(events[3].params.map_style).toBe('raster');
    expect(events[3].params.map_provider).toBe('carto');
    expect(events[3].params.map_assignment).toBe('protomaps');
    for (const entry of events) {
      expect(entry.params.platform_layout).toBe('android');
      expect(entry.params.is_in_app_browser).toBe(false);
    }
  });

  it('separates blocked encoder states from export_start and export_error', () => {
    const events: Array<{ event: AnalyticsEventName; params: Record<string, unknown> }> = [];
    const tracker = createExportAnalyticsTracker((event, params) => {
      events.push({ event, params: { ...params } });
      return true;
    });

    tracker.blocked('errorNoEncoder', LOWER_META);
    tracker.blocked('errorFormatUnsupported', BASE_META);

    expect(events.map((e) => e.event)).toEqual(['export_blocked', 'export_blocked']);
    expect(events.map((e) => e.params.block_reason)).toEqual(['errorNoEncoder', 'errorFormatUnsupported']);
  });

  it('distinguishes cancel reasons and omits export_cancel on pagehide', () => {
    const events: Array<{ event: AnalyticsEventName; params: Record<string, unknown> }> = [];
    const tracker = createExportAnalyticsTracker((event, params) => {
      events.push({ event, params: { ...params } });
      return true;
    });

    for (const reason of ['cancel_button', 'back', 'step_nav', 'map_style_change', 'new_file'] as const) {
      tracker.start({ ...LOWER_META, map_style: 'vector' });
      tracker.stop(reason);
    }

    const cancels = events.filter((e) => e.event === 'export_cancel');
    expect(cancels.map((e) => e.params.cancel_reason)).toEqual([
      'cancel_button',
      'back',
      'step_nav',
      'map_style_change',
      'new_file',
    ]);

    events.length = 0;
    tracker.start({ ...LOWER_META, map_style: 'raster' });
    tracker.stop('pagehide');
    expect(events.map((e) => e.event)).toEqual(['export_start']);
  });

  it('settles each export attempt at most once', () => {
    const events: AnalyticsEventName[] = [];
    const tracker = createExportAnalyticsTracker((event) => {
      events.push(event);
      return true;
    });

    tracker.start({ ...LOWER_META, map_style: 'vector' });
    tracker.complete(10 * MIB);
    tracker.stop('back');
    tracker.stop('pagehide');
    tracker.fail(new Error('late error'));

    expect(events).toEqual(['export_start', 'export_complete']);
  });

  it('documents workflow events accurately in docs/privacy-web.md', () => {
    const privacy = readFileSync(new URL('../../docs/privacy-web.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
    expect(privacy).toContain('**Effective date:** December 31, 2026');
    expect(privacy).toContain('tiles.ahn-lab.org');
    expect(privacy).toContain('map-assets.ahn-lab.org');
    expect(privacy).toContain('by default');
    expect(privacy).not.toContain('requests vector map tiles from CARTO by default');
    expect(privacy).toContain('invocation logs and traces are disabled');
    expect(privacy).toContain('timeline-visualizer.vector-provider-bucket');
    expect(privacy).toContain('switches to CARTO image map tiles once automatically and displays a notice');
    expect(privacy).toContain('Origin Private File System');
    expect(privacy).toContain('attempts to delete idle files when the page closes');
    expect(privacy).toContain('leftover files are removed on the next visit');
    expect(privacy).toContain('workflow events that contain no Timeline data');
    expect(privacy).toContain('random browser identifier stored in the `tlv` cookie');
    expect(privacy).not.toMatch(/anonymous\s+(workflow|analytics|events)/i);
  });

  it('ignores automatic help-panel opens and counts only user-initiated opens', async () => {
    const onUserOpen = vi.fn();
    const tracker = createHelpOpenTracker(onUserOpen);
    const details = { open: false };

    // Simulate iOS initial auto-expand where the browser delivers toggle asynchronously.
    tracker.setOpen(details, true);
    await Promise.resolve();
    tracker.handleToggle(details.open);
    expect(onUserOpen).not.toHaveBeenCalled();

    // User closes and reopens the guide.
    details.open = false;
    tracker.handleToggle(details.open);
    details.open = true;
    tracker.handleToggle(details.open);
    expect(onUserOpen).toHaveBeenCalledTimes(1);

    // File load collapses automatically, and persisted pageshow re-expands on iOS.
    tracker.setOpen(details, false);
    tracker.handleToggle(details.open);
    tracker.setOpen(details, true);
    await Promise.resolve();
    tracker.handleToggle(details.open);
    expect(onUserOpen).toHaveBeenCalledTimes(1);
  });

  it('counts the first user open when help starts collapsed', () => {
    const onUserOpen = vi.fn();
    const tracker = createHelpOpenTracker(onUserOpen);
    const details = { open: false };

    tracker.setOpen(details, false);
    details.open = true;
    tracker.handleToggle(details.open);
    expect(onUserOpen).toHaveBeenCalledTimes(1);
  });
});
