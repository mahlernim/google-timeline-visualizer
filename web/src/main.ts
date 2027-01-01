import './style.css';
import './workflow.css';
import { createI18n, activeLocale, appHashAfterLanguageChange, appHashAfterStartup, applyAppHashLocale, formattingLocale, googleExportGuideUrl, webPrivacyPolicyUrl, readLanguagePreference, writeLanguagePreference, isLanguagePreference } from './i18n';
import type { I18n, TextKey } from './i18n';
import { applyStrings, syncDocumentLang } from './i18n-dom';
import { applyFlowStrings, flowText } from './flow-i18n';
import type { FlowKey } from './flow-i18n';
import { readDistanceUnitPreference, writeDistanceUnitPreference, resolveDistanceUnit, isDistanceUnitPreference } from './distance-unit';
import { buildVideoFormat, compatibilityStatusKey, createFormatProbe, estimatedOutputBytes, fitFormatToOutputLimit } from './video-format';
import type { VideoAspectRatio, ResolvedVideoFormat } from './video-format';
import { ImportError } from './import-types';
import type { TimelineScan, RangeRequest } from './import-types';
import { AppError, fallbackErrorTextKey, VectorMapError } from './errors';
import type { VectorMapFailureReason } from './errors';
import { cumulativeDistances } from './geo';
import { populateLanguageSelect } from './language-select';
import {
  DEFAULT_RAW_ACCURACY,
  validateWebSettings,
  defaultSimpleQuality,
  readDefaultQualityEnvironment,
  selectSupportedSimpleQuality,
  resolveSimpleQuality,
  formatSimpleModeSummary,
  selectNoEncoderKey,
  parseMapStyleOverride,
  resolveEffectiveMapStyle,
  showVectorFallbackNotice,
  shouldAutoFallbackToImageMap,
  shouldResetTransientImageMapFallback,
  inAppBannerHintKey,
  importErrorRecoveryMode,
  revealExportHelpForRecovery,
  readAndroidHandoffDismissed,
  writeAndroidHandoffDismissed,
  showAndroidErrorRescue,
  showAndroidExportHandoff,
  syncAdvancedFieldsFromSimple,
  syncSimpleQualityFromAdvanced,
} from './web-settings';
import { guideUrlForLocale } from './guide-urls';
import { copyUrl, SHARE_URL } from './share-app';
import { SHARE_STRINGS } from './share-i18n';
import { createBrowserExportWakeLock } from './wake-lock';
import { sweepOrphanOpfsExports } from './opfs-storage';
import { createResultLifecycle } from './result-lifecycle';
import { createOpfsLimitTracker } from './mp4-sink';
import type { Mp4ExportResult } from './mp4-sink';
import { frameAtElapsedSeconds } from './animation';
import { isIosDevice, isChromiumEngine, isShareBlockedByChromiumLimit, platformLayout, isInAppBrowser, isStandaloneDisplay } from './device';
import { activeMapAssignment, activeMapProvider, resolveVectorAssignment } from './vector-provider';
import { defaultVideoTitleForRange, resolveVideoTitle } from './video-title';
import {
  trackEvent, fileSizeBucket, classifyImportError, classifyPreviewError, classifyVectorFailReason,
  createExportAnalyticsTracker, createHelpOpenTracker,
} from './analytics';
import type { StopReason, ExportFormatMeta, MapStyleValue } from './analytics';
import type { CameraMovement, GeoPoint, PreparedJourney } from './types';
import type { OverlayText } from './renderer';

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error('Missing element #' + id);
  return node as T;
}
const form = el<HTMLFormElement>('settings-form');
const language = el<HTMLSelectElement>('app-language');
const unitSelect = el<HTMLSelectElement>('distance-unit');
const sourceInput = el<HTMLInputElement>('timeline-file');
const startMonth = el<HTMLSelectElement>('start-month');
const endMonth = el<HTMLSelectElement>('end-month');
const startDate = el<HTMLInputElement>('start-date');
const endDate = el<HTMLInputElement>('end-date');
const exact = el<HTMLInputElement>('exact-date-toggle');
const advanced = el<HTMLInputElement>('advanced-toggle');
const hideDates = el<HTMLInputElement>('hide-dates');
const raw = el<HTMLInputElement>('raw-signals-toggle');
const filter = el<HTMLSelectElement>('location-filter');
const camera = el<HTMLSelectElement>('camera-movement');
const aspect = el<HTMLSelectElement>('aspect-ratio');
const resolution = el<HTMLSelectElement>('resolution');
const frameRate = el<HTMLSelectElement>('frame-rate');
const duration = el<HTMLSelectElement>('duration');
const simpleQuality = el<HTMLSelectElement>('quality-simple');
const simpleDuration = el<HTMLSelectElement>('duration-simple');
const title = el<HTMLInputElement>('video-title');
const consent = el<HTMLInputElement>('map-consent');
const canvas = el<HTMLCanvasElement>('journey-canvas');
const previewButton = el<HTMLButtonElement>('preview-button');
const createButton = el<HTMLButtonElement>('create-button');
const back = el<HTMLButtonElement>('back-button');
const next = el<HTMLButtonElement>('next-button');
const cancel = el<HTMLButtonElement>('cancel-button');
const progress = el<HTMLProgressElement>('export-progress');
const resultVideo = el<HTMLVideoElement>('result-video');
const resultActions = el('result-actions');
const download = el<HTMLAnchorElement>('download-link');
const share = el<HTMLButtonElement>('share-button');
const rawDialog = el<HTMLDialogElement>('raw-only-dialog');
function replaceAppHash(nextHash: string | null): void {
  if (nextHash === null || window.location.hash === nextHash) return;
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search + nextHash);
  } catch {
    // Restricted history contexts simply keep the current URL.
  }
}
const languages = (): readonly string[] => navigator.languages ?? [navigator.language];
const initialLanguage = applyAppHashLocale(readLanguagePreference(), languages(), window.location.hash);
let languagePreference = initialLanguage.preference;
if (initialLanguage.shouldPersist) writeLanguagePreference(languagePreference);
replaceAppHash(appHashAfterStartup(
  window.location.hash,
  initialLanguage.shouldPersist,
  readLanguagePreference(),
  languagePreference,
));
let unitPreference = readDistanceUnitPreference();
function makeI18n(): I18n {
  const locale = activeLocale(languagePreference, languages());
  return createI18n(locale, formattingLocale(languagePreference, languages(), locale));
}
let i18n = makeI18n();
const f = (key: FlowKey): string => flowText(i18n.locale, key);
const distanceUnit = () => resolveDistanceUnit(unitPreference, languages());
let step = 0;
let scan: TimelineScan | null = null;
let file: Blob | null = null;
let fileName = '';
let points: GeoPoint[] = [];
let rejected = 0;
let distance = 0;
let busy = false;
let generation = 0;
let controller: AbortController | null = null;
let renderer: typeof import('./renderer') | null = null;
let encoder: typeof import('./video') | null = null;
let prepared: PreparedJourney | null = null;
const opfsLimitTracker = createOpfsLimitTracker();
let supportedExport: { readonly format: ResolvedVideoFormat; readonly maxOutputBytes: number } | null = null;
const activeMaxMiB = (): number => Math.round(opfsLimitTracker.currentLimit() / (1024 * 1024));
let compatibilityText: () => string = () => '';
const resultLifecycle = createResultLifecycle({
  revokeObjectUrl: (url) => URL.revokeObjectURL(url),
});
let statusText: () => string = () => '';
let errorText: (() => string) | null = null;
let lastErrorCode: string | null = null;
let androidHandoffDismissed = readAndroidHandoffDismissed();
const probe = createFormatProbe();
const QUICK_PREVIEW_SECONDS = 8;
const workflowStatus = el('workflow-status');
const errorFeedback = el('error-feedback');
const vectorFallbackNotice = el('vector-fallback-notice');
let usedImageMapFallback = false;
let imageMapFallbackReason: VectorMapFailureReason | null = null;
let simpleQualityUserSelected = false;
let advancedResolutionUserSelected = false;
const layout = platformLayout(navigator.userAgent, navigator.maxTouchPoints);
const ios = isIosDevice(navigator.userAgent, navigator.maxTouchPoints);
const chromiumEngine = isChromiumEngine(
  navigator.userAgent,
  navigator.maxTouchPoints,
  (navigator as Navigator & { userAgentData?: { brands?: Array<{ brand: string }> } }).userAgentData?.brands,
);
const standalone = isStandaloneDisplay();
const inApp = isInAppBrowser(navigator.userAgent, standalone);
const deviceContext = { platform_layout: layout, is_in_app_browser: inApp } as const;
const helpPanel = el<HTMLDetailsElement>('export-help');
const exportTracker = createExportAnalyticsTracker(trackEvent, deviceContext);
const { provider: vectorProvider, assignment: mapAssignment } = resolveVectorAssignment();
const mapStyleOverride = parseMapStyleOverride(window.location.search);
let helpPlatform: 'android' | 'ios' = 'android';
function currentMapStyle(): MapStyleValue {
  return resolveEffectiveMapStyle(usedImageMapFallback, mapStyleOverride);
}
function currentMapTelemetry(style: MapStyleValue = currentMapStyle()) {
  return {
    map_style: style,
    map_provider: activeMapProvider(style, vectorProvider),
    map_assignment: activeMapAssignment(mapAssignment, mapStyleOverride),
  };
}
function formatMeta(format: { aspectRatio: VideoAspectRatio; shortEdge: number; frameRate: number }, durationSeconds: number): ExportFormatMeta {
  return {
    aspect_ratio: format.aspectRatio,
    resolution: format.shortEdge,
    frame_rate: format.frameRate,
    duration_seconds: durationSeconds,
  };
}
function emitStepView(target: number): void {
  if (target === 0 || target === 1 || target === 2 || target === 3) {
    trackEvent('step_view', { step: target, ...deviceContext });
  }
}

function setHelpPlatform(ios: boolean): void {
  helpPlatform = ios ? 'ios' : 'android';
  el('guide-android').hidden = ios;
  el('guide-ios').hidden = !ios;
  el('help-android').setAttribute('aria-pressed', String(!ios));
  el('help-ios').setAttribute('aria-pressed', String(ios));
}
el('help-android').addEventListener('click', () => setHelpPlatform(false));
el('help-ios').addEventListener('click', () => setHelpPlatform(true));
setHelpPlatform(ios);
el('in-app-banner').hidden = !inApp;
const inAppCopyButton = el<HTMLButtonElement>('in-app-copy');
const inAppCopyStatus = el('in-app-copy-status');
const inAppUrl = el<HTMLInputElement>('in-app-url');
function clearInAppCopyFeedback(): void {
  inAppCopyStatus.textContent = '';
  inAppUrl.value = '';
  inAppUrl.hidden = true;
}
inAppCopyButton.addEventListener('click', async () => {
  const labels = SHARE_STRINGS[i18n.locale];
  const url = /^https?:$/i.test(window.location.protocol)
    ? window.location.origin + window.location.pathname
    : SHARE_URL;
  clearInAppCopyFeedback();
  inAppCopyButton.disabled = true;
  trackEvent('landing_cta', { cta: 'copy_in_app_link', ...deviceContext });
  try {
    const result = await copyUrl(url);
    if (result === 'copied') inAppCopyStatus.textContent = labels.copied;
    else {
      inAppCopyStatus.textContent = labels.manual;
      inAppUrl.value = url;
      inAppUrl.hidden = false;
      inAppUrl.focus();
      inAppUrl.select();
    }
  } finally {
    inAppCopyButton.disabled = false;
  }
});
if (ios) {
  const fileHint = el('export-file-hint');
  fileHint.removeAttribute('data-flow');
  fileHint.setAttribute('data-i18n', 'exportFileHintIos');
}
const helpOpenTracker = createHelpOpenTracker(() => {
  trackEvent('export_help_open', { help_platform: helpPlatform, ...deviceContext });
});
helpPanel.addEventListener('toggle', () => {
  helpOpenTracker.handleToggle(helpPanel.open);
});
helpOpenTracker.setOpen(helpPanel, ios);

function moveTo(node: HTMLElement, parent: HTMLElement): void {
  if (node.parentElement !== parent) parent.append(node);
}
function focusStep(): void {
  const target = step;
  requestAnimationFrame(() => {
    if (step !== target) return;
    const heading = document.querySelector<HTMLElement>(`[data-panel="${target}"] h2`);
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: 'start' });
  });
}
function updateProgress(fraction: number): void {
  progress.value = fraction;
  renderStatus();
}
function resetSource(): void {
  file = null;
  scan = null;
  fileName = '';
  sourceInput.value = '';
}

function currentDuration(): number { return Number(advanced.checked ? duration.value : simpleDuration.value); }
function currentSimpleQuality() { return resolveSimpleQuality(simpleQuality.value); }
function currentFormat() {
  const simple = currentSimpleQuality();
  const base = buildVideoFormat(
    aspect.value as VideoAspectRatio,
    advanced.checked ? Number(resolution.value) : simple.resolution,
    advanced.checked ? Number(frameRate.value) : simple.frameRate,
  );
  return fitFormatToOutputLimit(base, currentDuration(), opfsLimitTracker.currentLimit());
}
function currentCamera(): CameraMovement { return advanced.checked ? camera.value as CameraMovement : 'steady'; }
function range(): RangeRequest {
  const lastDay = new Date(Number(endMonth.value.slice(0, 4)), Number(endMonth.value.slice(5, 7)), 0).getDate();
  return {
    start: exact.checked ? startDate.value : startMonth.value + '-01',
    end: exact.checked ? endDate.value : endMonth.value + '-' + String(lastDay).padStart(2, '0'),
    raw: raw.checked,
    accuracy: DEFAULT_RAW_ACCURACY,
    filter: advanced.checked && filter.value === 'off' ? 'off' : 'conservative',
  };
}
function monthLabel(value: string): string {
  return i18n.formatMonth(new Date(Number(value.slice(0, 4)), Number(value.slice(5, 7)) - 1, 1));
}
function period(): string {
  const selected = range();
  const label = (value: string) => i18n.formatMediumDate(new Date(value + 'T12:00:00'));
  return exact.checked
    ? selected.start === selected.end ? label(selected.start) : i18n.t('periodRange', { start: label(selected.start), end: label(selected.end) })
    : startMonth.value === endMonth.value ? monthLabel(startMonth.value)
      : i18n.t('periodRange', { start: monthLabel(startMonth.value), end: monthLabel(endMonth.value) });
}
function currentDefaultVideoTitle(): string {
  const baseTitle = i18n.t('defaultVideoTitle');
  if (!scan) return baseTitle;
  const selected = range();
  return defaultVideoTitleForRange(
    i18n.locale,
    baseTitle,
    {
      startDate: selected.start,
      endDate: selected.end,
    },
    { hideDates: hideDates.checked },
  );
}
function resolvedVideoTitle(): string {
  return resolveVideoTitle(title.value, currentDefaultVideoTitle());
}
function overlay(): OverlayText {
  const locale = i18n;
  const unit = distanceUnit();
  return {
    title: resolvedVideoTitle(),
    periodLabel: period(),
    hideDates: hideDates.checked,
    separator: i18n.strings.listSeparator,
    formatDistance: (km) => locale.formatDistance(km, unit),
  };
}
function releasePreview(): void {
  renderer?.releaseJourney(prepared);
  prepared = null;
  canvas.width = 1;
  canvas.height = 1;
  canvas.hidden = true;
}
function clearResultUi(): void {
  resultVideo.pause();
  resultVideo.removeAttribute('src');
  resultVideo.load();
  resultVideo.hidden = true;
  resultActions.hidden = true;
  el('homescreen-hint').hidden = true;
  el('android-handoff').hidden = true;
  el('share-limit-hint').hidden = true;
  resultActions.classList.remove('single-action');
  download.classList.add('secondary');
  download.removeAttribute('href');
}
function releaseResult(): void {
  clearResultUi();
  resultLifecycle.release();
}
function renderStatus(): void {
  el('progress-label').textContent = statusText() + (busy && step <= 1 ? ' · ' + i18n.formatPercent(progress.value) : '');
  el('error-message').hidden = errorText === null;
  el('error-message').textContent = errorText?.() ?? '';
  const recoveryMode = errorText === null ? null : importErrorRecoveryMode(step, lastErrorCode);
  el('import-error-recovery').hidden = recoveryMode === null;
  const restoreLink = el<HTMLAnchorElement>('import-recovery-restore');
  restoreLink.hidden = recoveryMode !== 'restore-and-export';
  if (!restoreLink.hidden) restoreLink.href = guideUrlForLocale('restore-timeline', i18n.locale);
  el('android-error-rescue').hidden = errorText === null || !showAndroidErrorRescue(layout, lastErrorCode, androidHandoffDismissed);
  vectorFallbackNotice.hidden = !showVectorFallbackNotice(usedImageMapFallback, currentMapStyle(), step);
}
function fail(error: unknown, fallbackKey: 'errorPreviewFailed' | 'errorExportFailed' = 'errorPreviewFailed'): void {
  const code = error instanceof ImportError ? error.code : error instanceof Error ? error.message : '';
  lastErrorCode = code || null;
  const parseKeys: Record<string, TextKey> = {
    'malformed-json': 'errorMalformedJson', 'empty-file': 'errorEmptyFile',
    'truncated-json': 'errorTruncatedJson', 'legacy-format': 'errorLegacyFormat',
    'unsupported-format': 'errorUnsupportedFormat', 'no-usable-locations': 'errorNoUsableLocations',
  };
  if (code === 'rangeTooLarge' && ios) {
    errorText = () => i18n.t('rangeTooLargeIos');
  } else if (code === 'outputTooLarge') {
    errorText = () => i18n.t('errorOutputTooLarge', { limit: activeMaxMiB() });
  } else if (code === 'file-unreadable') {
    errorText = () => f('importFailed');
  } else if (['rangeTooLarge', 'invalidDates', 'invalidSettings', 'importFailed'].includes(code)) {
    errorText = () => f(code as FlowKey);
  } else if (parseKeys[code]) errorText = () => i18n.t(parseKeys[code]);
  else if (error instanceof VectorMapError) errorText = () => f('vectorFailed');
  else if (error instanceof AppError && error.code === 'errorFormatUnsupported') {
    const format = currentFormat();
    errorText = () => i18n.t('errorFormatUnsupported', { width: format.width, height: format.height, fps: format.frameRate });
  } else errorText = () => i18n.t(fallbackErrorTextKey(error, fallbackKey));
  renderStatus();
}
function refresh(): void {
  document.querySelectorAll<HTMLElement>('[data-panel]').forEach((panel) => { panel.hidden = Number(panel.dataset.panel) !== step; });
  document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => {
    const target = Number(button.dataset.step);
    button.disabled = busy || target > step;
    if (target === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
  });
  form.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>('input, button, select').forEach((control) => {
    control.disabled = busy && control !== cancel && control !== back;
  });
  language.disabled = busy;
  unitSelect.disabled = busy;
  back.hidden = step === 0;
  next.hidden = (step === 0 && !scan) || step === 3;
  next.textContent = f(step === 0 ? 'datesStep' : step === 1 ? 'toPreview' : 'exportSettings');
  const importing = step === 0 && busy;
  el('file-picker').hidden = importing;
  el('import-work').hidden = !importing;
  el('file-status').hidden = importing;
  el('import-filename').textContent = fileName;
  el('choose-file-label').textContent = scan ? f('changeFile') : i18n.t('chooseFileButton');
  el('file-status').textContent = scan ? [fileName, scan.firstDate, scan.lastDate].join(' · ') : i18n.t('fileStatusEmpty');
  el('selected-file').textContent = fileName;
  moveTo(workflowStatus, el(step === 0 ? 'import-status-slot' : 'workflow-status-slot'));
  moveTo(cancel, el(step === 0 ? 'import-cancel-slot' : 'workflow-actions'));
  moveTo(errorFeedback, el(step === 0 ? 'import-error-slot' : 'workflow-error-slot'));
  moveTo(vectorFallbackNotice, el(step === 3 ? 'export-fallback-slot' : 'preview-fallback-slot'));
  const estimate = estimatedOutputBytes(currentFormat(), currentDuration());
  el('size-estimate').textContent = f('estimatedSize') + ' · ' + i18n.formatNumber(estimate / 1024 ** 2, { maximumFractionDigits: 1 }) + ' MiB';
  el('format-warning').textContent = i18n.t('sizeLimitHint', { limit: activeMaxMiB() });
  el('format-warning').hidden = estimate <= opfsLimitTracker.currentLimit();
  el('preview-export-duration').textContent = f('exportDuration') + ' · ' + i18n.t('durationSeconds', { count: currentDuration() });
  cancel.hidden = !busy;
  progress.hidden = !busy;
  createButton.disabled = busy || supportedExport === null;
  previewButton.disabled = busy || points.length < 2;
  const activeResult = resultLifecycle.current();
  const shareBlockedByChromium = activeResult !== null
    && isShareBlockedByChromiumLimit(activeResult.result.size, chromiumEngine);
  share.hidden = !activeResult || shareBlockedByChromium || typeof navigator.share !== 'function'
    || (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [activeResult.result.file] }));
  resultActions.classList.toggle('single-action', share.hidden);
  download.classList.toggle('secondary', !share.hidden);
  el('share-limit-hint').hidden = !shareBlockedByChromium;
  el('advanced-fields').hidden = !advanced.checked;
  el('mode-summary').textContent = advanced.checked
    ? f('advanced')
    : formatSimpleModeSummary(f('simpleHint'), currentSimpleQuality());
  el('simple-quality-field').hidden = advanced.checked;
  el('simple-duration-field').hidden = advanced.checked;
  el('homescreen-hint').hidden = !(ios && !standalone && activeResult !== null);
  el('android-handoff').hidden = !showAndroidExportHandoff(layout, activeResult !== null, androidHandoffDismissed);
  el('month-range-fields').classList.toggle('hidden', exact.checked);
  el('exact-date-fields').classList.toggle('hidden', !exact.checked);
  el('raw-signals-row').classList.toggle('hidden', !scan?.hasRaw);
  el('raw-signals-description').classList.toggle('hidden', !raw.checked);
  el('location-filter-field').classList.toggle('hidden', raw.checked);
  title.placeholder = currentDefaultVideoTitle();
  renderStatus();
}
function populateDates(reset = false): void {
  if (!scan) return;
  const oldStart = startMonth.value;
  const oldEnd = endMonth.value;
  const months = raw.checked ? scan.rawMonths : scan.months;
  for (const select of [startMonth, endMonth]) select.replaceChildren(...months.map((key) => new Option(monthLabel(key), key)));
  startMonth.value = !reset && months.includes(oldStart) ? oldStart : months.at(-1) ?? '';
  endMonth.value = !reset && months.includes(oldEnd) ? oldEnd : months.at(-1) ?? '';
  if (reset) {
    startDate.value = [startMonth.value + '-01', raw.checked ? scan.rawFirstDate : scan.firstDate].sort().at(-1)!;
    const last = raw.checked ? scan.rawLastDate : scan.lastDate;
    endDate.value = last;
  }
  for (const input of [startDate, endDate]) {
    input.min = raw.checked ? scan.rawFirstDate : scan.firstDate;
    input.max = raw.checked ? scan.rawLastDate : scan.lastDate;
    if (input.value < input.min) input.value = input.min;
    if (input.value > input.max) input.value = input.max;
  }
}
function localize(): void {
  i18n = makeI18n();
  syncDocumentLang(i18n);
  applyStrings(document, i18n);
  title.placeholder = currentDefaultVideoTitle();
  applyFlowStrings(document, i18n.locale);
  el('in-app-banner-text').textContent = f(inAppBannerHintKey(layout));
  inAppUrl.setAttribute('aria-label', SHARE_STRINGS[i18n.locale].manualInputLabel);
  clearInAppCopyFeedback();
  el<HTMLAnchorElement>('google-guide-android').href = googleExportGuideUrl('Android', i18n.locale);
  el<HTMLAnchorElement>('google-guide-ios').href = googleExportGuideUrl('iOS', i18n.locale);
  el<HTMLAnchorElement>('import-recovery-restore').href = guideUrlForLocale('restore-timeline', i18n.locale);
  el<HTMLAnchorElement>('privacy-policy-link').href = webPrivacyPolicyUrl(i18n.locale);
  populateLanguageSelect(language, languagePreference, languages());
  populateDates();
  const resolved = distanceUnit();
  unitSelect.value = resolved;
  if (step === 3) {
    const format = currentFormat();
    el('export-settings').textContent = format.width + ' × ' + format.height + ' · ' + format.frameRate + ' fps · '
      + i18n.t('durationSeconds', { count: currentDuration() });
    el('compatibility-status').textContent = compatibilityText();
  }
  if (scan) el('file-status').textContent = [fileName, scan.firstDate, scan.lastDate].join(' · ');
  if (points.length) el('selection-summary').textContent = i18n.join(
    i18n.t(raw.checked ? 'summaryDistanceEstimated' : 'summaryDistanceAbout', {
      count: points.length, distance: i18n.formatDistance(distance, distanceUnit()),
    }),
    rejected > 0 ? i18n.t('summaryOutliersIgnored', { count: rejected }) : '',
    scan?.timezoneMissing ? i18n.t('fileStatusTimezoneMissing') : '',
  );
  refresh();
}
function stop(reason: StopReason = 'cancel_button'): void {
  exportTracker.stop(reason);
  generation += 1;
  controller?.abort();
  if (!busy) controller = null;
  if (step === 0 && !scan) resetSource();
  releasePreview();
  statusText = () => f('paused');
  refresh();
}
async function job(
  label: FlowKey,
  work: (signal: AbortSignal, current: () => boolean) => Promise<void>,
  onError?: (error: unknown) => void,
  fallbackKey: 'errorPreviewFailed' | 'errorExportFailed' = 'errorPreviewFailed',
): Promise<void> {
  controller?.abort();
  const id = ++generation;
  const ownController = new AbortController();
  controller = ownController;
  busy = true;
  errorText = null;
  lastErrorCode = null;
  progress.value = 0;
  statusText = () => f(label);
  refresh();
  const current = () => id === generation && !ownController.signal.aborted;
  try { await work(ownController.signal, current); }
  catch (error) {
    if (current()) {
      ownController.abort();
      releasePreview();
      if (step === 0 && !scan) resetSource();
      statusText = () => '';
      onError?.(error);
      fail(error, fallbackKey);
    }
  }
  finally {
    if (controller === ownController) { busy = false; controller = null; refresh(); }
  }
}
function clearTransientImageMapFallback(): void {
  if (usedImageMapFallback && shouldResetTransientImageMapFallback(imageMapFallbackReason)) {
    usedImageMapFallback = false;
    imageMapFallbackReason = null;
  }
}
function showStep(target: number, stopReason: StopReason = 'step_nav'): void {
  if (target < step) {
    stop(stopReason);
    releaseResult();
    supportedExport = null;
    clearTransientImageMapFallback();
    if (target <= 1) { points = []; distance = 0; }
  }
  step = target;
  statusText = () => '';
  errorText = null;
  lastErrorCode = null;
  refresh();
  focusStep();
  emitStepView(step);
}
function syncAdvancedFromSimple(wasAdvanced: boolean): void {
  const nextValues = syncAdvancedFieldsFromSimple({
    wasAdvanced,
    simpleQuality: simpleQuality.value,
    simpleDuration: simpleDuration.value,
    resolution: resolution.value,
    frameRate: frameRate.value,
    duration: duration.value,
  });
  resolution.value = nextValues.resolution;
  frameRate.value = nextValues.frameRate;
  duration.value = nextValues.duration;
  if (!wasAdvanced) advancedResolutionUserSelected = false;
}
async function load(fileToRead: Blob, name: string): Promise<void> {
  stop('new_file');
  releaseResult();
  usedImageMapFallback = false;
  imageMapFallbackReason = null;
  scan = null;
  points = [];
  file = fileToRead;
  fileName = name;
  step = 0;
  await job('importScanning', async (signal, current) => {
    const { runImport } = await import('./import-client');
    signal.throwIfAborted();
    const message = await runImport({ file: fileToRead }, signal, updateProgress);
    if (!current() || message.kind !== 'scan') return;
    scan = message.scan;
    trackEvent('timeline_import_success', {
      has_semantic: scan.hasSemantic,
      has_raw: scan.hasRaw,
      file_size_bucket: fileSizeBucket(fileToRead.size),
      ...deviceContext,
    });
    raw.checked = !scan.hasSemantic && scan.hasRaw;
    if (raw.checked) {
      syncAdvancedFromSimple(advanced.checked);
      advanced.checked = true;
    }
    exact.checked = false;
    populateDates(true);
    helpOpenTracker.setOpen(helpPanel, false);
    el('file-status').textContent = [name, scan.firstDate, scan.lastDate].join(' · ');
    if (raw.checked) {
      rawDialog.showModal();
    } else { showStep(1); }
    statusText = () => '';
  }, (error) => {
    trackEvent('timeline_import_error', {
      error_code: classifyImportError(error),
      step: 0,
      file_size_bucket: fileSizeBucket(fileToRead.size),
      ...deviceContext,
    });
  });
}
function validSettings(): boolean {
  const fields: Array<HTMLInputElement | HTMLSelectElement> = [title, aspect];
  if (exact.checked) fields.push(startDate, endDate);
  if (advanced.checked) fields.push(duration, resolution, frameRate);
  for (const field of fields) if (!field.reportValidity()) return false;
  const simple = currentSimpleQuality();
  if (!validateWebSettings(advanced.checked ? Number(resolution.value) : simple.resolution, advanced.checked ? Number(frameRate.value) : simple.frameRate, currentDuration())) { fail(new ImportError('invalidSettings')); return false; }
  const selected = range();
  if (!selected.start || !selected.end || selected.start > selected.end) { fail(new ImportError('invalidDates')); return false; }
  return true;
}
function requireConsent(): boolean {
  if (consent.checked) return true;
  errorText = () => i18n.t('errorMapConsent');
  lastErrorCode = null;
  renderStatus();
  consent.focus();
  return false;
}
next.addEventListener('click', async () => {
  if (step === 0 && scan && file) {
    showStep(1);
  } else if (step === 1 && file && validSettings()) {
    await job('extractReading', async (signal, current) => {
      const { runImport } = await import('./import-client');
      signal.throwIfAborted();
      const message = await runImport({ file: file!, range: range(), index: scan?.index }, signal, updateProgress);
      if (!current() || message.kind !== 'range') return;
      points = message.result.points;
      rejected = message.result.rejected;
      distance = cumulativeDistances(points).at(-1) ?? 0;
      if (points.length < 2 || distance <= 0) throw new AppError('errorTooFewPoints', 'Select a wider period.');
      showStep(2);
      localize();
    }, (error) => {
      trackEvent('timeline_import_error', {
        error_code: classifyImportError(error),
        step: 1,
        ...(file ? { file_size_bucket: fileSizeBucket(file.size) } : {}),
        ...deviceContext,
      });
    });
  } else if (step === 2 && requireConsent()) {
    releasePreview();
    showStep(3);
    supportedExport = null;
    await job('working', async (signal, current) => {
      el('compatibility-status').textContent = '';
      compatibilityText = () => '';
      const probedLimit = await opfsLimitTracker.probeForExport(signal);
      if (!current()) return;
      const durationSeconds = currentDuration();
      let format = currentFormat();
      let meta = formatMeta(format, durationSeconds);
      encoder = await import('./video');
      signal.throwIfAborted();
      let codec: string | null;
      if (advanced.checked) {
        el('export-settings').textContent = format.width + ' × ' + format.height + ' · ' + format.frameRate + ' fps · '
          + i18n.t('durationSeconds', { count: durationSeconds });
        if (estimatedOutputBytes(format, durationSeconds) > probedLimit) {
          exportTracker.blocked('outputTooLarge', meta);
          throw new Error('outputTooLarge');
        }
        codec = await probe(format);
      } else {
        const selection = await selectSupportedSimpleQuality({
          initialPreset: currentSimpleQuality().preset,
          userSelected: simpleQualityUserSelected,
          buildFormat: (preset) => {
            const cfg = resolveSimpleQuality(preset);
            return fitFormatToOutputLimit(
              buildVideoFormat(aspect.value as VideoAspectRatio, cfg.resolution, cfg.frameRate),
              durationSeconds,
              probedLimit,
            );
          },
          fitsLimit: (candidate) => estimatedOutputBytes(candidate, durationSeconds) <= probedLimit,
          probe,
        });
        if (!current()) return;
        format = selection.format;
        meta = formatMeta(format, durationSeconds);
        if (selection.steppedDown) {
          simpleQuality.value = selection.preset;
          el('mode-summary').textContent = formatSimpleModeSummary(f('simpleHint'), currentSimpleQuality());
        }
        el('export-settings').textContent = format.width + ' × ' + format.height + ' · ' + format.frameRate + ' fps · '
          + i18n.t('durationSeconds', { count: durationSeconds });
        if (selection.blockedByLimit) {
          exportTracker.blocked('outputTooLarge', meta);
          throw new Error('outputTooLarge');
        }
        codec = selection.codec;
      }
      if (!current()) return;
      supportedExport = codec ? { format: { ...format, codec }, maxOutputBytes: probedLimit } : null;
      const statusKey = compatibilityStatusKey(codec);
      if (statusKey !== 'compatibilityFull') {
        exportTracker.blocked(statusKey, meta);
      }
      compatibilityText = () => statusKey === 'errorFormatUnsupported'
        ? i18n.t('errorFormatUnsupported', { width: format.width, height: format.height, fps: format.frameRate })
        : statusKey === 'errorNoEncoder'
          ? i18n.t(selectNoEncoderKey(ios))
          : i18n.t(statusKey);
      el('compatibility-status').textContent = compatibilityText();
      statusText = () => '';
    });
  }
});
async function runPreview(): Promise<void> {
  if (!requireConsent()) return;
  releasePreview();
  let activeStyle = currentMapStyle();
  let retriedWithRaster = false;
  const previewAspect = aspect.value as VideoAspectRatio;
  trackEvent('preview_start', { ...currentMapTelemetry(activeStyle), aspect_ratio: previewAspect, ...deviceContext });
  await job('working', async (signal, current) => {
    renderer = await import('./renderer');
    signal.throwIfAborted();
    const format = currentFormat();
    // Size and preparation both use preview pixels. Export settings never allocate here.
    const size = renderer.previewCanvasSize(format, 480, 1);
    canvas.width = size.width;
    canvas.height = size.height;
    canvas.style.setProperty('--preview-aspect', String(format.width / format.height));
    canvas.hidden = false;
    while (true) {
      try {
        prepared = await renderer.prepareJourney(points, size, currentCamera(), currentDuration(), signal, undefined, activeStyle, vectorProvider);
        const text = overlay();
        const frames = QUICK_PREVIEW_SECONDS * 15;
        for (let frame = 0; frame <= frames; frame += 1) {
          signal.throwIfAborted();
          const started = performance.now();
          await renderer.drawJourneyFrame(canvas, prepared, frameAtElapsedSeconds(frame / 15, QUICK_PREVIEW_SECONDS), text, signal);
          if (!current()) return;
          progress.value = frame / frames;
          // Waiting only for the remaining frame time keeps map loading from creating a burst.
          await new Promise<void>((resolve) => window.setTimeout(resolve, Math.max(0, 1000 / 15 - (performance.now() - started))));
        }
        renderer.releaseJourney(prepared);
        prepared = null;
        trackEvent('preview_complete', { ...currentMapTelemetry(activeStyle), aspect_ratio: previewAspect, ...deviceContext });
        statusText = () => i18n.t('progressPreviewComplete');
        return;
      } catch (error) {
        renderer.releaseJourney(prepared);
        prepared = null;
        if (current() && shouldAutoFallbackToImageMap(error instanceof VectorMapError, activeStyle, retriedWithRaster, signal.aborted)) {
          const vectorFailReason = classifyVectorFailReason(error);
          trackEvent('preview_error', {
            ...currentMapTelemetry(activeStyle),
            error_code: classifyPreviewError(error),
            ...(vectorFailReason ? { vector_fail_reason: vectorFailReason } : {}),
            ...deviceContext,
          });
          retriedWithRaster = true;
          activeStyle = 'raster';
          usedImageMapFallback = true;
          imageMapFallbackReason = vectorFailReason ?? 'unknown';
          progress.value = 0;
          statusText = () => f('vectorAutoFallback');
          renderStatus();
          trackEvent('preview_start', { ...currentMapTelemetry(activeStyle), aspect_ratio: previewAspect, ...deviceContext });
          continue;
        }
        throw error;
      }
    }
  }, (error) => {
    const vectorFailReason = classifyVectorFailReason(error);
    trackEvent('preview_error', {
      ...currentMapTelemetry(activeStyle),
      error_code: classifyPreviewError(error),
      ...(vectorFailReason ? { vector_fail_reason: vectorFailReason } : {}),
      ...deviceContext,
    });
    clearTransientImageMapFallback();
  });
}
async function runExport(): Promise<void> {
  if (!supportedExport || !encoder || !requireConsent()) return;
  const videoEncoder = encoder;
  const durationSeconds = currentDuration();
  let activeStyle = currentMapStyle();
  let retriedWithRaster = false;
  releaseResult();
  releasePreview();
  exportTracker.start({ ...formatMeta(supportedExport.format, durationSeconds), ...currentMapTelemetry(activeStyle) });
  await job('working', async (signal, current) => {
    renderer = await import('./renderer');
    signal.throwIfAborted();
    while (true) {
      const activeExport = supportedExport;
      if (!activeExport) return;
      const { format, maxOutputBytes } = activeExport;
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = format.width;
      exportCanvas.height = format.height;
      let journey: PreparedJourney | null = null;
      let exportResult: Mp4ExportResult | null = null;
      let handedOff = false;
      let retryWithRaster = false;
      let fallbackReason: VectorMapFailureReason | null = null;
      const wakeLock = createBrowserExportWakeLock();
      try {
        await wakeLock.acquire();
        signal.throwIfAborted();
        journey = await renderer.prepareJourney(points, format, currentCamera(), durationSeconds, signal, undefined, activeStyle, vectorProvider);
        exportResult = await videoEncoder.createJourneyMp4(exportCanvas, journey, {
          format,
          durationSeconds,
          overlay: overlay(),
          signal,
          maxOutputBytes,
          probeFormat: probe,
          onMemoryFallback: (fallbackMaxBytes, refitted) => {
            opfsLimitTracker.setLimit(fallbackMaxBytes);
            supportedExport = refitted ? { format: refitted, maxOutputBytes: fallbackMaxBytes } : null;
            if (refitted) {
              el('export-settings').textContent = refitted.width + ' × ' + refitted.height + ' · ' + refitted.frameRate + ' fps · '
                + i18n.t('durationSeconds', { count: durationSeconds });
            }
            refresh();
          },
          onProgress: (fraction) => {
            if (!current()) return;
            progress.value = fraction;
            statusText = () => i18n.t('progressCreatingPercent', { percent: i18n.formatPercent(fraction) });
            renderStatus();
          },
        });
        if (!current()) return;
        const finishedSize = exportResult.size;
        const url = URL.createObjectURL(exportResult.file);
        resultLifecycle.adopt(exportResult, url);
        handedOff = true;
        download.href = url;
        resultVideo.src = url;
        resultVideo.style.setProperty('--preview-aspect', String(format.width / format.height));
        resultVideo.hidden = false;
        resultActions.hidden = false;
        exportTracker.complete(finishedSize);
        statusText = () => i18n.t('progressVideoReady', { size: i18n.formatNumber(finishedSize / 1_000_000, { maximumFractionDigits: 1 }) });
        return;
      } catch (error) {
        if (current() && shouldAutoFallbackToImageMap(error instanceof VectorMapError, activeStyle, retriedWithRaster, signal.aborted)) {
          retryWithRaster = true;
          fallbackReason = classifyVectorFailReason(error) ?? 'unknown';
          exportTracker.fail(error);
        } else {
          throw error;
        }
      } finally {
        if (!handedOff && exportResult) {
          await exportResult.release().catch(() => undefined);
        }
        renderer.releaseJourney(journey);
        exportCanvas.width = 1;
        exportCanvas.height = 1;
        await wakeLock.release();
      }
      if (retryWithRaster && current()) {
        retriedWithRaster = true;
        activeStyle = 'raster';
        usedImageMapFallback = true;
        imageMapFallbackReason = fallbackReason;
        progress.value = 0;
        statusText = () => f('vectorAutoFallback');
        renderStatus();
        const nextExport = supportedExport ?? activeExport;
        exportTracker.start({ ...formatMeta(nextExport.format, durationSeconds), ...currentMapTelemetry(activeStyle) });
        continue;
      }
      return;
    }
  }, (error) => {
    exportTracker.fail(error);
    clearTransientImageMapFallback();
  }, 'errorExportFailed');
}
previewButton.addEventListener('click', () => { void runPreview(); });
createButton.addEventListener('click', () => { void runExport(); });
sourceInput.addEventListener('change', () => { const selected = sourceInput.files?.[0]; if (selected) { sourceInput.value = ''; void load(selected, selected.name); } });
el('continue-raw-data').addEventListener('click', () => { rawDialog.close(); showStep(1); });
el('open-google-maps').addEventListener('click', () => { window.open('https://maps.google.com/', '_blank', 'noopener,noreferrer'); });
rawDialog.addEventListener('cancel', () => { stop('raw_dialog_cancel'); resetSource(); refresh(); });
consent.addEventListener('change', () => {
  if (consent.checked) trackEvent('map_consent_accept', { ...currentMapTelemetry(), ...deviceContext });
});
cancel.addEventListener('click', () => stop('cancel_button'));
back.addEventListener('click', () => showStep(Math.max(0, step - 1), 'back'));
document.querySelectorAll<HTMLButtonElement>('[data-step]').forEach((button) => {
  button.addEventListener('click', () => { const target = Number(button.dataset.step); if (target < step) showStep(target, 'step_nav'); });
});
form.addEventListener('submit', (event) => event.preventDefault());
form.addEventListener('input', () => {
  if (step !== 1) return;
  points = [];
  supportedExport = null;
  releasePreview();
  releaseResult();
  errorText = null;
  lastErrorCode = null;
  refresh();
});
advanced.addEventListener('change', () => {
  if (advanced.checked) {
    syncAdvancedFromSimple(false);
  } else {
    simpleDuration.value = duration.value;
    const returned = syncSimpleQualityFromAdvanced({
      currentSimpleQuality: simpleQuality.value,
      simpleQualityUserSelected,
      advancedResolution: resolution.value,
      advancedResolutionUserSelected,
    });
    simpleQuality.value = returned.simpleQuality;
    simpleQualityUserSelected = returned.simpleQualityUserSelected;
    raw.checked = !scan?.hasSemantic && !!scan?.hasRaw;
  }
  populateDates();
  refresh();
});
simpleQuality.addEventListener('change', () => { simpleQualityUserSelected = true; });
resolution.addEventListener('change', () => { advancedResolutionUserSelected = true; });
raw.addEventListener('change', () => { populateDates(); refresh(); });
exact.addEventListener('change', refresh);
language.addEventListener('change', () => {
  if (!isLanguagePreference(language.value)) return;
  languagePreference = language.value;
  writeLanguagePreference(languagePreference);
  replaceAppHash(appHashAfterLanguageChange(
    window.location.hash,
    languagePreference,
    readLanguagePreference(),
    languages(),
  ));
  localize();
});
unitSelect.addEventListener('change', () => {
  if (!isDistanceUnitPreference(unitSelect.value)) return;
  unitPreference = unitSelect.value;
  writeDistanceUnitPreference(unitPreference);
  localize();
});
share.addEventListener('click', async () => {
  const active = resultLifecycle.current();
  if (!active || typeof navigator.share !== 'function') return;
  const endShare = resultLifecycle.beginShare();
  try {
    await navigator.share({ files: [active.result.file], title: resolvedVideoTitle() });
    trackEvent('export_share', { outcome: 'success', ...deviceContext });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      trackEvent('export_share', { outcome: 'cancelled', ...deviceContext });
    } else {
      trackEvent('export_share', { outcome: 'unavailable', ...deviceContext });
      errorText = () => i18n.t('errorShareUnavailable');
      lastErrorCode = null;
      renderStatus();
    }
  } finally {
    endShare();
  }
});
download.addEventListener('click', () => {
  if (resultLifecycle.current()) {
    resultLifecycle.markDownloaded();
    trackEvent('export_download', { ...deviceContext });
  }
});
el('android-handoff-play').addEventListener('click', () => {
  trackEvent('export_android_cta', { cta: 'play_store', ...deviceContext });
});
el('android-handoff-apk').addEventListener('click', () => {
  trackEvent('export_android_cta', { cta: 'apk_download', ...deviceContext });
});
function dismissAndroidHandoff(): void {
  androidHandoffDismissed = true;
  writeAndroidHandoffDismissed();
  trackEvent('export_android_cta', { cta: 'dismiss', ...deviceContext });
  el('android-handoff').hidden = true;
  el('android-error-rescue').hidden = true;
}
el('android-handoff-dismiss').addEventListener('click', dismissAndroidHandoff);
el('android-error-rescue-dismiss').addEventListener('click', dismissAndroidHandoff);
el('android-error-rescue-play').addEventListener('click', () => {
  trackEvent('export_android_cta', { cta: 'error_rescue_play', ...deviceContext });
});
el('import-recovery-export').addEventListener('click', () => {
  revealExportHelpForRecovery({
    layout,
    ios,
    setHelpPlatform,
    openHelp: () => helpOpenTracker.setOpen(helpPanel, true),
    scrollToHelp: () => helpPanel.scrollIntoView({ block: 'start' }),
    focusSummary: () => helpPanel.querySelector('summary')?.focus({ preventScroll: true }),
  });
});
document.addEventListener('visibilitychange', () => { if (document.hidden && step === 2 && busy) stop('visibility_hidden'); });
window.addEventListener('languagechange', localize);
window.addEventListener('pagehide', () => { stop('pagehide'); clearResultUi(); resultLifecycle.handlePageHide(); resetSource(); points = []; });
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    step = 0;
    form.reset();
    simpleQuality.value = defaultSimpleQuality(readDefaultQualityEnvironment(layout, inApp));
    simpleQualityUserSelected = false;
    advancedResolutionUserSelected = false;
    unitSelect.value = unitPreference;
    advanced.checked = false;
    usedImageMapFallback = false;
    imageMapFallbackReason = null;
    errorText = null;
    lastErrorCode = null;
    androidHandoffDismissed = readAndroidHandoffDismissed();
    helpOpenTracker.setOpen(helpPanel, ios);
    localize();
  }
});
// Browsers may restore form values, including 4K settings. A fresh session starts with its platform default.
form.reset();
simpleQuality.value = defaultSimpleQuality(readDefaultQualityEnvironment(layout, inApp));
simpleQualityUserSelected = false;
advancedResolutionUserSelected = false;
advanced.checked = false;
language.value = languagePreference;
unitSelect.value = unitPreference;
localize();
emitStepView(step);
void sweepOrphanOpfsExports();
void opfsLimitTracker.startStartupProbe(() => {
  if (step <= 2) refresh();
});
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'service-worker.js?v=' + import.meta.env.VITE_SW_VERSION,
      { updateViaCache: 'none' }).catch(() => undefined);
  });
}
