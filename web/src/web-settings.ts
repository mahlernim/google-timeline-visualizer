import type { PlatformLayout } from './device';
import type { VectorMapFailureReason } from './errors';

export const WEB_RESOLUTIONS = [480, 720, 1024, 1080, 1920] as const;
export const WEB_FRAME_RATES = [15, 30, 60] as const;
export const WEB_DURATIONS = [15, 20, 30, 45, 60] as const;
export const DEFAULT_RAW_ACCURACY = 100;

export type SimpleQualityPreset = '480' | '720' | '1080';

export interface SimpleQualityConfig {
  readonly preset: SimpleQualityPreset;
  readonly resolution: 480 | 720 | 1080;
  readonly frameRate: 15 | 30;
}

export const SIMPLE_QUALITY_PRESETS: Readonly<Record<SimpleQualityPreset, SimpleQualityConfig>> = {
  '480': { preset: '480', resolution: 480, frameRate: 15 },
  '720': { preset: '720', resolution: 720, frameRate: 30 },
  '1080': { preset: '1080', resolution: 1080, frameRate: 30 },
};

export function isSimpleQualityPreset(value: string): value is SimpleQualityPreset {
  return value === '480' || value === '720' || value === '1080';
}

export interface DefaultQualityEnvironment {
  readonly layout: PlatformLayout;
  readonly inAppBrowser?: boolean;
  readonly deviceMemoryGb?: number;
  readonly hardwareConcurrency?: number;
  readonly saveData?: boolean;
}

export interface QualityNavigatorLike {
  readonly deviceMemory?: unknown;
  readonly hardwareConcurrency?: unknown;
  readonly connection?: { readonly saveData?: unknown };
}

function positiveFinite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : undefined;
}

export function readDefaultQualityEnvironment(
  layout: PlatformLayout,
  inAppBrowser: boolean,
  nav: QualityNavigatorLike | undefined = typeof navigator !== 'undefined'
    ? (navigator as Navigator & QualityNavigatorLike)
    : undefined,
): DefaultQualityEnvironment {
  if (!nav) {
    return { layout, inAppBrowser };
  }
  return {
    layout,
    inAppBrowser,
    deviceMemoryGb: positiveFinite(nav.deviceMemory),
    hardwareConcurrency: positiveFinite(nav.hardwareConcurrency),
    saveData: nav.connection?.saveData === true,
  };
}

export function defaultSimpleQuality(env: DefaultQualityEnvironment): SimpleQualityPreset {
  const memoryGb = positiveFinite(env.deviceMemoryGb);
  const cores = positiveFinite(env.hardwareConcurrency);
  if (env.layout === 'other') {
    if (env.saveData === true || (memoryGb !== undefined && memoryGb <= 4) || (cores !== undefined && cores <= 2)) {
      return '480';
    }
    return '720';
  }
  if (env.inAppBrowser === true || env.saveData === true) {
    return '480';
  }
  if (env.layout === 'ios') {
    return '720';
  }
  if (memoryGb !== undefined && memoryGb >= 8 && cores !== undefined && cores >= 6) {
    return '720';
  }
  return '480';
}

export function simpleQualityFallbackOrder(preset: SimpleQualityPreset): readonly SimpleQualityPreset[] {
  if (preset === '1080') return ['1080', '720', '480'];
  if (preset === '720') return ['720', '480'];
  return ['480'];
}

export interface SelectSupportedSimpleQualityOptions<TFormat> {
  readonly initialPreset: SimpleQualityPreset;
  readonly userSelected: boolean;
  readonly buildFormat: (preset: SimpleQualityPreset) => TFormat;
  readonly fitsLimit: (format: TFormat) => boolean;
  readonly probe: (format: TFormat) => Promise<string | null>;
}

export interface SelectedSimpleQualityResult<TFormat> {
  readonly preset: SimpleQualityPreset;
  readonly format: TFormat;
  readonly codec: string | null;
  readonly steppedDown: boolean;
  readonly blockedByLimit: boolean;
}

export async function selectSupportedSimpleQuality<TFormat>(
  options: SelectSupportedSimpleQualityOptions<TFormat>,
): Promise<SelectedSimpleQualityResult<TFormat>> {
  const candidates = options.userSelected
    ? [options.initialPreset]
    : simpleQualityFallbackOrder(options.initialPreset);
  const initialFormat = options.buildFormat(options.initialPreset);
  if (options.userSelected) {
    if (!options.fitsLimit(initialFormat)) {
      return {
        preset: options.initialPreset,
        format: initialFormat,
        codec: null,
        steppedDown: false,
        blockedByLimit: true,
      };
    }
    const codec = await options.probe(initialFormat);
    return {
      preset: options.initialPreset,
      format: initialFormat,
      codec,
      steppedDown: false,
      blockedByLimit: false,
    };
  }
  let anyWithinLimit = false;
  for (const preset of candidates) {
    const format = preset === options.initialPreset ? initialFormat : options.buildFormat(preset);
    if (!options.fitsLimit(format)) continue;
    anyWithinLimit = true;
    const codec = await options.probe(format);
    if (codec !== null) {
      return {
        preset,
        format,
        codec,
        steppedDown: preset !== options.initialPreset,
        blockedByLimit: false,
      };
    }
  }
  return {
    preset: options.initialPreset,
    format: initialFormat,
    codec: null,
    steppedDown: false,
    blockedByLimit: !anyWithinLimit,
  };
}

export function resolveSimpleQuality(value: string): SimpleQualityConfig {
  return isSimpleQualityPreset(value) ? SIMPLE_QUALITY_PRESETS[value] : SIMPLE_QUALITY_PRESETS['480'];
}

export function formatSimpleModeSummary(label: string, config: SimpleQualityConfig): string {
  return `${label} · ${config.resolution}p · ${config.frameRate} fps`;
}

export function selectNoEncoderKey(ios: boolean): 'errorNoEncoderIos' | 'errorNoEncoder' {
  return ios ? 'errorNoEncoderIos' : 'errorNoEncoder';
}

export function parseMapStyleOverride(search: string): 'raster' | null {
  if (!search) return null;
  try {
    const value = new URLSearchParams(search).get('map')?.trim().toLowerCase();
    return value === 'raster' ? 'raster' : null;
  } catch {
    return null;
  }
}

export function resolveEffectiveMapStyle(
  usedAutoFallback: boolean,
  styleOverride: 'raster' | null = null,
): 'vector' | 'raster' {
  return usedAutoFallback || styleOverride === 'raster' ? 'raster' : 'vector';
}

export function showVectorFallbackNotice(
  usedFallback: boolean,
  mapStyle: 'vector' | 'raster',
  step: number,
): boolean {
  return usedFallback && mapStyle === 'raster' && (step === 2 || step === 3);
}

export function shouldAutoFallbackToImageMap(
  isVectorError: boolean,
  mapStyle: 'vector' | 'raster',
  alreadyRetried: boolean,
  aborted: boolean,
): boolean {
  return isVectorError && mapStyle === 'vector' && !alreadyRetried && !aborted;
}

export function shouldResetImageMapFallbackOnStepBack(
  reason: VectorMapFailureReason | null,
): boolean {
  return reason === 'network' || reason === 'timeout' || reason === 'rateLimited';
}

export function inAppBannerHintKey(
  layout: PlatformLayout,
): 'inAppBrowserHintIos' | 'inAppBrowserHintOther' {
  return layout === 'ios' ? 'inAppBrowserHintIos' : 'inAppBrowserHintOther';
}

export const ANDROID_HANDOFF_DISMISSED_KEY = 'timeline-visualizer.android-handoff-dismissed';

function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readAndroidHandoffDismissed(): boolean {
  try {
    return storage()?.getItem(ANDROID_HANDOFF_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeAndroidHandoffDismissed(): void {
  try {
    storage()?.setItem(ANDROID_HANDOFF_DISMISSED_KEY, '1');
  } catch {
    // Storage-restricted contexts simply hide the card for the current session.
  }
}

export function showAndroidExportHandoff(
  layout: PlatformLayout,
  hasResult: boolean,
  dismissed = false,
): boolean {
  return layout === 'android' && hasResult && !dismissed;
}

export type ImportErrorRecoveryMode = 'restore-and-export' | 'export-only' | null;

export function importErrorRecoveryMode(step: number, errorCode: string | null): ImportErrorRecoveryMode {
  if (step !== 0 || errorCode === null) return null;
  if (errorCode === 'no-usable-locations') return 'restore-and-export';
  if (errorCode === 'empty-file') return 'export-only';
  return null;
}

export interface ExportHelpRecoveryTarget {
  readonly layout: PlatformLayout;
  readonly ios: boolean;
  readonly setHelpPlatform: (useIos: boolean) => void;
  readonly openHelp: () => void;
  readonly scrollToHelp: () => void;
  readonly focusSummary: () => void;
}

export function revealExportHelpForRecovery(target: ExportHelpRecoveryTarget): void {
  if (target.layout !== 'other') target.setHelpPlatform(target.ios);
  target.openHelp();
  target.scrollToHelp();
  target.focusSummary();
}

export function isAndroidRescueErrorCode(code: string): boolean {
  return code === 'rangeTooLarge' || code === 'outputTooLarge';
}

export function showAndroidErrorRescue(
  layout: PlatformLayout,
  errorCode: string | null,
  dismissed = false,
): boolean {
  return layout === 'android' && errorCode !== null && isAndroidRescueErrorCode(errorCode) && !dismissed;
}

export interface AdvancedSettingsSyncInput {
  readonly wasAdvanced: boolean;
  readonly simpleQuality: string;
  readonly simpleDuration: string;
  readonly resolution: string;
  readonly frameRate: string;
  readonly duration: string;
}

export interface AdvancedSettingsSyncResult {
  readonly resolution: string;
  readonly frameRate: string;
  readonly duration: string;
}

export function syncAdvancedFieldsFromSimple(state: AdvancedSettingsSyncInput): AdvancedSettingsSyncResult {
  if (state.wasAdvanced) {
    return {
      resolution: state.resolution,
      frameRate: state.frameRate,
      duration: state.duration,
    };
  }
  const simple = resolveSimpleQuality(state.simpleQuality);
  return {
    resolution: String(simple.resolution),
    frameRate: String(simple.frameRate),
    duration: state.simpleDuration,
  };
}

export interface SimpleQualityReturnSyncInput {
  readonly currentSimpleQuality: string;
  readonly simpleQualityUserSelected: boolean;
  readonly advancedResolution: string;
  readonly advancedResolutionUserSelected: boolean;
}

export interface SimpleQualityReturnSyncResult {
  readonly simpleQuality: string;
  readonly simpleQualityUserSelected: boolean;
}

export function syncSimpleQualityFromAdvanced(
  state: SimpleQualityReturnSyncInput,
): SimpleQualityReturnSyncResult {
  if (!isSimpleQualityPreset(state.advancedResolution)) {
    return {
      simpleQuality: state.currentSimpleQuality,
      simpleQualityUserSelected: state.simpleQualityUserSelected,
    };
  }
  return {
    simpleQuality: state.advancedResolution,
    simpleQualityUserSelected:
      state.simpleQualityUserSelected || state.advancedResolutionUserSelected,
  };
}

export function validateWebSettings(resolution: number, fps: number, duration: number): boolean {
  return (WEB_RESOLUTIONS as readonly number[]).includes(resolution)
    && (WEB_FRAME_RATES as readonly number[]).includes(fps)
    && (WEB_DURATIONS as readonly number[]).includes(duration);
}
