import { describe, expect, it, vi } from 'vitest';
import {
  parseMapStyleOverride,
  resolveEffectiveMapStyle,
  showVectorFallbackNotice,
  shouldAutoFallbackToImageMap,
  shouldResetImageMapFallbackOnStepBack,
  inAppBannerHintKey,
  defaultSimpleQuality,
  readDefaultQualityEnvironment,
  simpleQualityFallbackOrder,
  selectSupportedSimpleQuality,
  formatSimpleModeSummary,
  importErrorRecoveryMode,
  isAndroidRescueErrorCode,
  revealExportHelpForRecovery,
  resolveSimpleQuality,
  showAndroidErrorRescue,
  showAndroidExportHandoff,
  syncAdvancedFieldsFromSimple,
  syncSimpleQualityFromAdvanced,
  validateWebSettings,
} from './web-settings';
import { buildVideoFormat, estimatedOutputBytes, fitFormatToOutputLimit, MAX_OUTPUT_BYTES } from './video-format';

describe('web preset validation', () => {
  it('supports standard 1080p alongside existing sizes and rejects values outside the menus', () => {
    for (const size of [480, 720, 1024, 1080, 1920]) for (const fps of [15, 30, 60]) {
      for (const seconds of [15, 20, 30, 45, 60]) expect(validateWebSettings(size, fps, seconds)).toBe(true);
      for (const aspect of ['square', 'landscape', 'portrait'] as const) {
        const format = buildVideoFormat(aspect, size, fps);
        expect(Math.min(format.width, format.height)).toBe(size);
        expect(format.width % 2).toBe(0);
        expect(format.height % 2).toBe(0);
      }
    }
    expect(validateWebSettings(900, 30, 15)).toBe(false);
    expect(validateWebSettings(480, 120, 15)).toBe(false);
    expect(validateWebSettings(480, 15, 300)).toBe(false);
    expect(validateWebSettings(NaN, 15, 15)).toBe(false);
  });

  it('selects default simple quality from device layout, capabilities, and save-data hints', () => {
    // Desktop / other: default 720p (1080p stays selectable) to avoid 1080p tile bursts on shared IPs.
    expect(defaultSimpleQuality({ layout: 'other', deviceMemoryGb: 8, hardwareConcurrency: 8 })).toBe('720');
    expect(defaultSimpleQuality({ layout: 'other', hardwareConcurrency: 8 })).toBe('720');
    expect(defaultSimpleQuality({ layout: 'other', deviceMemoryGb: 4, hardwareConcurrency: 8 })).toBe('480');
    expect(defaultSimpleQuality({ layout: 'other', deviceMemoryGb: 8, hardwareConcurrency: 2 })).toBe('480');
    expect(defaultSimpleQuality({ layout: 'other', deviceMemoryGb: 8, hardwareConcurrency: 8, saveData: true })).toBe('480');

    // iOS
    expect(defaultSimpleQuality({ layout: 'ios' })).toBe('720');
    expect(defaultSimpleQuality({ layout: 'ios', inAppBrowser: true })).toBe('480');
    expect(defaultSimpleQuality({ layout: 'ios', saveData: true })).toBe('480');

    // Android
    expect(defaultSimpleQuality({ layout: 'android', deviceMemoryGb: 8, hardwareConcurrency: 8 })).toBe('720');
    expect(defaultSimpleQuality({ layout: 'android', deviceMemoryGb: 8, hardwareConcurrency: 6 })).toBe('720');
    expect(defaultSimpleQuality({ layout: 'android', deviceMemoryGb: 4, hardwareConcurrency: 8 })).toBe('480');
    expect(defaultSimpleQuality({ layout: 'android', hardwareConcurrency: 8 })).toBe('480');
    expect(defaultSimpleQuality({ layout: 'android', deviceMemoryGb: 8, hardwareConcurrency: 8, inAppBrowser: true })).toBe('480');
    expect(defaultSimpleQuality({ layout: 'android', deviceMemoryGb: 8, hardwareConcurrency: 8, saveData: true })).toBe('480');

    // Non-finite or zero values fall back safely
    expect(defaultSimpleQuality({ layout: 'other', deviceMemoryGb: Number.NaN, hardwareConcurrency: 0 })).toBe('720');
    expect(defaultSimpleQuality({ layout: 'android', deviceMemoryGb: Number.NaN, hardwareConcurrency: 0 })).toBe('480');

    expect(resolveSimpleQuality('480')).toEqual({ preset: '480', resolution: 480, frameRate: 15 });
    expect(resolveSimpleQuality('720')).toEqual({ preset: '720', resolution: 720, frameRate: 30 });
    expect(resolveSimpleQuality('1080')).toEqual({ preset: '1080', resolution: 1080, frameRate: 30 });
    expect(resolveSimpleQuality('invalid')).toEqual({ preset: '480', resolution: 480, frameRate: 15 });

    expect(formatSimpleModeSummary('Quick settings', resolveSimpleQuality('720'))).toBe('Quick settings · 720p · 30 fps');
  });

  it('reads device capability hints safely when navigator properties are missing', () => {
    expect(readDefaultQualityEnvironment('other', false, {
      deviceMemory: 8,
      hardwareConcurrency: 8,
      connection: { saveData: false },
    })).toEqual({
      layout: 'other',
      inAppBrowser: false,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      saveData: false,
    });

    // Safari / Firefox omit deviceMemory and connection.
    expect(readDefaultQualityEnvironment('other', false, {
      hardwareConcurrency: 8,
    })).toEqual({
      layout: 'other',
      inAppBrowser: false,
      deviceMemoryGb: undefined,
      hardwareConcurrency: 8,
      saveData: false,
    });

    expect(readDefaultQualityEnvironment('android', false, {
      deviceMemory: 8,
      hardwareConcurrency: 8,
      connection: { saveData: true },
    })).toEqual({
      layout: 'android',
      inAppBrowser: false,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
      saveData: true,
    });

    vi.stubGlobal('navigator', undefined);
    try {
      expect(readDefaultQualityEnvironment('ios', true)).toEqual({
        layout: 'ios',
        inAppBrowser: true,
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('steps down unsupported automatic defaults without downgrading explicit user selections', async () => {
    expect(simpleQualityFallbackOrder('1080')).toEqual(['1080', '720', '480']);
    expect(simpleQualityFallbackOrder('720')).toEqual(['720', '480']);
    expect(simpleQualityFallbackOrder('480')).toEqual(['480']);

    const steppedFrom720 = await selectSupportedSimpleQuality({
      initialPreset: '720',
      userSelected: false,
      buildFormat: (preset) => ({ preset }),
      fitsLimit: () => true,
      probe: async (fmt) => (fmt.preset === '480' ? 'avc1.42001e' : null),
    });
    expect(steppedFrom720).toEqual({
      preset: '480',
      format: { preset: '480' },
      codec: 'avc1.42001e',
      steppedDown: true,
      blockedByLimit: false,
    });

    const steppedFrom1080 = await selectSupportedSimpleQuality({
      initialPreset: '1080',
      userSelected: false,
      buildFormat: (preset) => ({ preset }),
      fitsLimit: (fmt) => fmt.preset !== '1080',
      probe: async (fmt) => (fmt.preset === '720' ? 'avc1.42001f' : null),
    });
    expect(steppedFrom1080).toEqual({
      preset: '720',
      format: { preset: '720' },
      codec: 'avc1.42001f',
      steppedDown: true,
      blockedByLimit: false,
    });

    const explicitUserChoice = await selectSupportedSimpleQuality({
      initialPreset: '1080',
      userSelected: true,
      buildFormat: (preset) => ({ preset }),
      fitsLimit: () => true,
      probe: async () => null,
    });
    expect(explicitUserChoice).toEqual({
      preset: '1080',
      format: { preset: '1080' },
      codec: null,
      steppedDown: false,
      blockedByLimit: false,
    });

    const allUnsupported = await selectSupportedSimpleQuality({
      initialPreset: '720',
      userSelected: false,
      buildFormat: (preset) => ({ preset }),
      fitsLimit: () => true,
      probe: async () => null,
    });
    expect(allUnsupported).toEqual({
      preset: '720',
      format: { preset: '720' },
      codec: null,
      steppedDown: false,
      blockedByLimit: false,
    });
  });

  it('carries manual Advanced resolution choices back to Simple mode without turning automatic defaults into explicit selections', async () => {
    const manualAdvanced = syncSimpleQualityFromAdvanced({
      currentSimpleQuality: '720',
      simpleQualityUserSelected: false,
      advancedResolution: '1080',
      advancedResolutionUserSelected: true,
    });
    expect(manualAdvanced).toEqual({
      simpleQuality: '1080',
      simpleQualityUserSelected: true,
    });
    const manualResult = await selectSupportedSimpleQuality({
      initialPreset: manualAdvanced.simpleQuality as '480' | '720' | '1080',
      userSelected: manualAdvanced.simpleQualityUserSelected,
      buildFormat: (preset) => ({ preset }),
      fitsLimit: () => true,
      probe: async (fmt) => (fmt.preset === '720' ? 'avc1.42001f' : null),
    });
    expect(manualResult).toEqual({
      preset: '1080',
      format: { preset: '1080' },
      codec: null,
      steppedDown: false,
      blockedByLimit: false,
    });

    const untouchedRoundTrip = syncSimpleQualityFromAdvanced({
      currentSimpleQuality: '720',
      simpleQualityUserSelected: false,
      advancedResolution: '720',
      advancedResolutionUserSelected: false,
    });
    expect(untouchedRoundTrip).toEqual({
      simpleQuality: '720',
      simpleQualityUserSelected: false,
    });
    const fallbackResult = await selectSupportedSimpleQuality({
      initialPreset: untouchedRoundTrip.simpleQuality as '480' | '720' | '1080',
      userSelected: untouchedRoundTrip.simpleQualityUserSelected,
      buildFormat: (preset) => ({ preset }),
      fitsLimit: () => true,
      probe: async (fmt) => (fmt.preset === '480' ? 'avc1.42001e' : null),
    });
    expect(fallbackResult).toEqual({
      preset: '480',
      format: { preset: '480' },
      codec: 'avc1.42001e',
      steppedDown: true,
      blockedByLimit: false,
    });

    expect(syncSimpleQualityFromAdvanced({
      currentSimpleQuality: '720',
      simpleQualityUserSelected: false,
      advancedResolution: '1920',
      advancedResolutionUserSelected: true,
    })).toEqual({
      simpleQuality: '720',
      simpleQualityUserSelected: false,
    });

    expect(syncSimpleQualityFromAdvanced({
      currentSimpleQuality: '1080',
      simpleQualityUserSelected: true,
      advancedResolution: '1080',
      advancedResolutionUserSelected: false,
    })).toEqual({
      simpleQuality: '1080',
      simpleQualityUserSelected: true,
    });
  });

  it('keeps common HD and Full HD presets within the output limit while guarding expensive ones', () => {
    expect(estimatedOutputBytes(buildVideoFormat('square', 720, 30), 15)).toBeLessThan(MAX_OUTPUT_BYTES);
    expect(estimatedOutputBytes(buildVideoFormat('portrait', 720, 30), 30)).toBeLessThan(MAX_OUTPUT_BYTES);
    expect(estimatedOutputBytes(buildVideoFormat('portrait', 1080, 30), 15)).toBeLessThan(MAX_OUTPUT_BYTES);
    expect(estimatedOutputBytes(buildVideoFormat('portrait', 1080, 30), 30)).toBeLessThan(MAX_OUTPUT_BYTES);
    expect(estimatedOutputBytes(fitFormatToOutputLimit(buildVideoFormat('portrait', 1080, 30), 60), 60)).toBeLessThanOrEqual(MAX_OUTPUT_BYTES);
    expect(estimatedOutputBytes(fitFormatToOutputLimit(buildVideoFormat('portrait', 1920, 60), 60), 60)).toBeGreaterThan(MAX_OUTPUT_BYTES);
    expect(estimatedOutputBytes(buildVideoFormat('square', 480, 15), 15)).toBeLessThan(MAX_OUTPUT_BYTES);
  });

  it('syncs simple quality defaults into Advanced fields for raw-only imports without overwriting existing Advanced choices', () => {
    // Fresh iOS session: raw-only import copies 720p / 30 fps over HTML defaults (480 / 15).
    expect(syncAdvancedFieldsFromSimple({
      wasAdvanced: false,
      simpleQuality: '720',
      simpleDuration: '20',
      resolution: '480',
      frameRate: '15',
      duration: '15',
    })).toEqual({
      resolution: '720',
      frameRate: '30',
      duration: '20',
    });

    // Fresh non-iOS session: keeps 480p / 15 fps.
    expect(syncAdvancedFieldsFromSimple({
      wasAdvanced: false,
      simpleQuality: '480',
      simpleDuration: '15',
      resolution: '480',
      frameRate: '15',
      duration: '15',
    })).toEqual({
      resolution: '480',
      frameRate: '15',
      duration: '15',
    });

    // Already in Advanced mode: preserves the user's explicit selections.
    expect(syncAdvancedFieldsFromSimple({
      wasAdvanced: true,
      simpleQuality: '720',
      simpleDuration: '15',
      resolution: '1080',
      frameRate: '60',
      duration: '30',
    })).toEqual({
      resolution: '1080',
      frameRate: '60',
      duration: '30',
    });
  });

  it('defaults to vector mode and uses raster only on automatic fallback or explicit URL override', () => {
    expect(parseMapStyleOverride('')).toBeNull();
    expect(parseMapStyleOverride('?map=vector')).toBeNull();
    expect(parseMapStyleOverride('?map=raster')).toBe('raster');
    expect(parseMapStyleOverride('?foo=1&map=RASTER')).toBe('raster');

    expect(resolveEffectiveMapStyle(false)).toBe('vector');
    expect(resolveEffectiveMapStyle(false, null)).toBe('vector');
    expect(resolveEffectiveMapStyle(true, null)).toBe('raster');
    expect(resolveEffectiveMapStyle(false, 'raster')).toBe('raster');
    expect(resolveEffectiveMapStyle(true, 'raster')).toBe('raster');
  });

  it('shows the persistent fallback notice only after automatic fallback in image-map mode on preview or export', () => {
    expect(showVectorFallbackNotice(true, 'raster', 2)).toBe(true);
    expect(showVectorFallbackNotice(true, 'raster', 3)).toBe(true);
    expect(showVectorFallbackNotice(true, 'vector', 2)).toBe(false);
    expect(showVectorFallbackNotice(true, 'vector', 3)).toBe(false);
    expect(showVectorFallbackNotice(false, 'raster', 2)).toBe(false);
    expect(showVectorFallbackNotice(false, 'raster', 3)).toBe(false);
    expect(showVectorFallbackNotice(true, 'raster', 0)).toBe(false);
    expect(showVectorFallbackNotice(true, 'raster', 1)).toBe(false);
  });

  it('auto-falls back to image maps once for unretried, non-aborted vector failures in vector mode', () => {
    expect(shouldAutoFallbackToImageMap(true, 'vector', false, false)).toBe(true);
    expect(shouldAutoFallbackToImageMap(true, 'vector', true, false)).toBe(false);
    expect(shouldAutoFallbackToImageMap(true, 'vector', false, true)).toBe(false);
    expect(shouldAutoFallbackToImageMap(true, 'raster', false, false)).toBe(false);
    expect(shouldAutoFallbackToImageMap(false, 'vector', false, false)).toBe(false);
  });

  it('resets automatic image-map fallback on step-back only for transient vector failures', () => {
    expect(shouldResetImageMapFallbackOnStepBack('network')).toBe(true);
    expect(shouldResetImageMapFallbackOnStepBack('timeout')).toBe(true);
    expect(shouldResetImageMapFallbackOnStepBack('rateLimited')).toBe(true);
    expect(shouldResetImageMapFallbackOnStepBack('webgl')).toBe(false);
    expect(shouldResetImageMapFallbackOnStepBack('unknown')).toBe(false);
    expect(shouldResetImageMapFallbackOnStepBack(null)).toBe(false);
  });

  it('selects iOS Safari or default browser copy for the in-app browser banner', () => {
    expect(inAppBannerHintKey('ios')).toBe('inAppBrowserHintIos');
    expect(inAppBannerHintKey('android')).toBe('inAppBrowserHintOther');
    expect(inAppBannerHintKey('other')).toBe('inAppBrowserHintOther');
  });

  it('shows the Android export handoff card only on Android after a video is ready and not dismissed', () => {
    expect(showAndroidExportHandoff('android', true)).toBe(true);
    expect(showAndroidExportHandoff('android', true, true)).toBe(false);
    expect(showAndroidExportHandoff('android', false)).toBe(false);
    expect(showAndroidExportHandoff('ios', true)).toBe(false);
    expect(showAndroidExportHandoff('other', true)).toBe(false);
  });

  it('shows the one-line Android error rescue only on Android for size/range errors when not dismissed', () => {
    expect(isAndroidRescueErrorCode('malformed-json')).toBe(false);
    expect(isAndroidRescueErrorCode('rangeTooLarge')).toBe(true);
    expect(isAndroidRescueErrorCode('outputTooLarge')).toBe(true);
    expect(isAndroidRescueErrorCode('empty-file')).toBe(false);
    expect(isAndroidRescueErrorCode('errorTooFewPoints')).toBe(false);

    expect(showAndroidErrorRescue('android', 'malformed-json', false)).toBe(false);
    expect(showAndroidErrorRescue('android', 'rangeTooLarge', false)).toBe(true);
    expect(showAndroidErrorRescue('android', 'outputTooLarge', false)).toBe(true);
    expect(showAndroidErrorRescue('android', 'rangeTooLarge', true)).toBe(false);
    expect(showAndroidErrorRescue('android', 'outputTooLarge', true)).toBe(false);
    expect(showAndroidErrorRescue('android', 'empty-file', false)).toBe(false);
    expect(showAndroidErrorRescue('android', null, false)).toBe(false);
    expect(showAndroidErrorRescue('ios', 'rangeTooLarge', false)).toBe(false);
    expect(showAndroidErrorRescue('other', 'outputTooLarge', false)).toBe(false);
  });

  it('shows empty-import recovery actions only on Step 0 for empty-file and no-usable-locations', () => {
    expect(importErrorRecoveryMode(0, 'no-usable-locations')).toBe('restore-and-export');
    expect(importErrorRecoveryMode(0, 'empty-file')).toBe('export-only');
    expect(importErrorRecoveryMode(1, 'no-usable-locations')).toBeNull();
    expect(importErrorRecoveryMode(1, 'empty-file')).toBeNull();
    for (const code of ['malformed-json', 'truncated-json', 'unsupported-format', 'rangeTooLarge', 'errorTooFewPoints', null]) {
      expect(importErrorRecoveryMode(0, code), String(code)).toBeNull();
    }
  });

  it('preserves the chosen guide tab on desktop when revealing export steps after an import error', () => {
    const calls: string[] = [];
    let selectedIosTab = true;
    revealExportHelpForRecovery({
      layout: 'other',
      ios: false,
      setHelpPlatform: (useIos) => {
        selectedIosTab = useIos;
        calls.push(`tab:${useIos ? 'ios' : 'android'}`);
      },
      openHelp: () => calls.push('open'),
      scrollToHelp: () => calls.push('scroll'),
      focusSummary: () => calls.push('focus'),
    });
    expect(selectedIosTab).toBe(true);
    expect(calls).toEqual(['open', 'scroll', 'focus']);

    const mobileCalls: string[] = [];
    let mobileIosTab = false;
    revealExportHelpForRecovery({
      layout: 'ios',
      ios: true,
      setHelpPlatform: (useIos) => {
        mobileIosTab = useIos;
        mobileCalls.push(`tab:${useIos ? 'ios' : 'android'}`);
      },
      openHelp: () => mobileCalls.push('open'),
      scrollToHelp: () => mobileCalls.push('scroll'),
      focusSummary: () => mobileCalls.push('focus'),
    });
    expect(mobileIosTab).toBe(true);
    expect(mobileCalls).toEqual(['tab:ios', 'open', 'scroll', 'focus']);

    const androidCalls: string[] = [];
    let androidIosTab = true;
    revealExportHelpForRecovery({
      layout: 'android',
      ios: false,
      setHelpPlatform: (useIos) => {
        androidIosTab = useIos;
        androidCalls.push(`tab:${useIos ? 'ios' : 'android'}`);
      },
      openHelp: () => androidCalls.push('open'),
      scrollToHelp: () => androidCalls.push('scroll'),
      focusSummary: () => androidCalls.push('focus'),
    });
    expect(androidIosTab).toBe(false);
    expect(androidCalls).toEqual(['tab:android', 'open', 'scroll', 'focus']);
  });
});
