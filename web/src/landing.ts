import './landing.css';
import { activeLocale, readLanguagePreference, writeLanguagePreference, isLanguagePreference, webPrivacyPolicyUrl } from './language';
import { populateLanguageSelect } from './language-select';
import { applyFlowStrings, flowText } from './flow-i18n';
import { mayAutoplay, platformLayout, landingPresentation, isInAppBrowser, isStandaloneDisplay } from './device';
import { trackEvent } from './analytics';
import type { LandingCta } from './analytics';
import { shareApp, SHARE_URL } from './share-app';
import { SHARE_STRINGS } from './share-i18n';

const language = document.getElementById('landing-language') as HTMLSelectElement;
const video = document.getElementById('demo-video') as HTMLVideoElement;
const toggle = document.getElementById('demo-toggle') as HTMLButtonElement;
const android = document.getElementById('android-options')!;
const web = document.getElementById('web-option')!;
const choices = document.getElementById('choices')!;
const shareButton = document.getElementById('share-app') as HTMLButtonElement;
const shareStatus = document.getElementById('share-status')!;
const shareUrl = document.getElementById('share-url') as HTMLInputElement;
const androidDisclosure = document.getElementById('android-disclosure') as HTMLDetailsElement;
const iosHighlight = document.getElementById('ios-highlight')!;
const webHint = document.getElementById('web-hint')!;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
let preference = readLanguagePreference();
let locale = activeLocale(preference, navigator.languages ?? [navigator.language]);
let visible = false;
let manuallyPaused = false;
let autoplayBlocked = false;
let manuallyStarted = false;
function text(): void {
  locale = activeLocale(preference, navigator.languages ?? [navigator.language]);
  document.documentElement.lang = locale;
  document.querySelector('meta[name="description"]')?.setAttribute('content', flowText(locale, 'heroBody'));
  applyFlowStrings(document, locale);
  language.setAttribute('aria-label', flowText(locale, 'language'));
  document.querySelector<HTMLAnchorElement>('a[data-flow="privacy"]')?.setAttribute('href', webPrivacyPolicyUrl(locale));
  populateLanguageSelect(language, preference, navigator.languages ?? [navigator.language]);
  toggle.textContent = flowText(locale, video.paused ? 'playDemo' : 'pauseDemo');
  shareButton.textContent = SHARE_STRINGS[locale].button;
  shareUrl.setAttribute('aria-label', SHARE_STRINGS[locale].manualInputLabel);
}
function clearShareFeedback(): void {
  shareStatus.textContent = '';
  shareUrl.value = '';
  shareUrl.hidden = true;
}
shareButton.addEventListener('click', async () => {
  const labels = SHARE_STRINGS[locale];
  clearShareFeedback();
  shareButton.disabled = true;

  try {
    const result = await shareApp(labels.text);
    if (result === 'copied') shareStatus.textContent = labels.copied;
    if (result === 'manual') {
      shareStatus.textContent = labels.manual;
      shareUrl.value = SHARE_URL;
      shareUrl.hidden = false;
      shareUrl.focus();
      shareUrl.select();
    }
  } finally {
    shareButton.disabled = false;
  }
});
const layout = platformLayout(navigator.userAgent, navigator.maxTouchPoints);
const presentation = landingPresentation(layout);
const inApp = isInAppBrowser(navigator.userAgent, isStandaloneDisplay());
document.documentElement.dataset.platform = presentation.datasetPlatform;
if (presentation.androidFirst) choices.replaceChildren(android, web); else choices.replaceChildren(web, android);
androidDisclosure.open = presentation.androidDisclosureOpen;
iosHighlight.hidden = !presentation.showIosHighlight;
webHint.dataset.flow = presentation.webHintKey;
text();
trackEvent('landing_view', { platform_layout: layout, is_in_app_browser: inApp });
function bindCta(selector: string, cta: LandingCta): void {
  document.querySelector(selector)?.addEventListener('click', () => {
    trackEvent('landing_cta', { cta, platform_layout: layout, is_in_app_browser: inApp });
  });
}
bindCta('.open-web', 'open_web');
bindCta('a[href*="play.google.com/store/apps/details"]', 'play_store');
bindCta('#apk-link', 'apk_download');
bindCta('a[href*="play.google.com/apps/testing"]', 'open_testing');
bindCta('#share-app', 'share_app');
function attachVideo(): void {
  if (!video.getAttribute('src')) video.src = import.meta.env.BASE_URL + 'demo-mahlerlab.mp4';
}
function syncPlayback(): void {
  const allowed = mayAutoplay(reduced.matches, connection?.saveData === true);
  if (document.hidden || !visible || (!allowed && !manuallyStarted) || manuallyPaused || autoplayBlocked) {
    video.pause();
    return;
  }
  attachVideo();
  void video.play().catch(() => { autoplayBlocked = true; text(); });
}
const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; syncPlayback(); }, { threshold: 0.2 });
requestAnimationFrame(() => observer.observe(video));
toggle.addEventListener('click', () => {
  if (!video.paused) { manuallyPaused = true; video.pause(); return; }
  trackEvent('landing_cta', { cta: 'demo_play', platform_layout: layout, is_in_app_browser: inApp });
  manuallyPaused = false;
  autoplayBlocked = false;
  manuallyStarted = true;
  attachVideo();
  void video.play().catch(() => { autoplayBlocked = true; text(); });
});
video.addEventListener('play', text);
video.addEventListener('pause', text);
video.addEventListener('error', () => { autoplayBlocked = true; text(); });
document.addEventListener('visibilitychange', syncPlayback);
reduced.addEventListener('change', () => { manuallyStarted = false; syncPlayback(); });
connection?.addEventListener('change', () => { manuallyStarted = false; syncPlayback(); });
language.addEventListener('change', () => {
  if (!isLanguagePreference(language.value)) return;
  preference = language.value;
  writeLanguagePreference(preference);
  clearShareFeedback();
  text();
});
window.addEventListener('languagechange', () => { clearShareFeedback(); text(); });
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'service-worker.js?v=' + import.meta.env.VITE_SW_VERSION,
      { updateViaCache: 'none' }).catch(() => undefined);
  });
}
