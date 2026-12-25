import './landing.css';
import {
  isLanguagePreference,
  isLocaleTag,
  readLanguagePreference,
  webPrivacyPolicyUrl,
  writeLanguagePreference,
} from './language';
import {
  ENGLISH_HASH,
  landingNavigationTarget,
  localizedShareUrl,
  preferenceForAppHandoff,
  resolveLandingLocale,
} from './landing-locale';
import { populateLanguageSelect } from './language-select';
import { applyFlowStrings, flowText } from './flow-i18n';
import { mayAutoplay, platformLayout, landingPresentation, isInAppBrowser, isStandaloneDisplay } from './device';
import { trackEvent } from './analytics';
import type { LandingCta } from './analytics';
import { localeLandingPath } from './language';
import { shareApp, copyUrl, SHARE_URL } from './share-app';
import { SHARE_STRINGS } from './share-i18n';
import { inAppBannerHintKey } from './web-settings';

const language = document.getElementById('landing-language') as HTMLSelectElement;
const video = document.getElementById('demo-video') as HTMLVideoElement;
const toggle = document.getElementById('demo-toggle') as HTMLButtonElement;
const android = document.getElementById('android-options')!;
const web = document.getElementById('web-option')!;
const choices = document.getElementById('choices')!;
const shareButton = document.getElementById('share-app') as HTMLButtonElement;
const shareStatus = document.getElementById('share-status')!;
const shareUrl = document.getElementById('share-url') as HTMLInputElement;
const inAppBanner = document.getElementById('in-app-banner')!;
const inAppBannerText = document.getElementById('in-app-banner-text')!;
const inAppCopyButton = document.getElementById('in-app-copy') as HTMLButtonElement;
const inAppCopyStatus = document.getElementById('in-app-copy-status')!;
const inAppUrl = document.getElementById('in-app-url') as HTMLInputElement;
const androidDisclosure = document.getElementById('android-disclosure') as HTMLDetailsElement;
const iosHighlight = document.getElementById('ios-highlight')!;
const webHint = document.getElementById('web-hint')!;
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const connection = (navigator as Navigator & { connection?: EventTarget & { saveData?: boolean } }).connection;
const staticLocaleAttr = document.documentElement.dataset.staticLocale ?? '';
const staticLocale = isLocaleTag(staticLocaleAttr) ? staticLocaleAttr : null;
const seoGuide = document.getElementById('seo-guide');
let preference = readLanguagePreference();
function browserLanguages(): readonly string[] {
  return navigator.languages ?? [navigator.language];
}
let locale = resolveLandingLocale(staticLocale, preference, browserLanguages(), window.location.hash);
let visible = false;
let manuallyPaused = false;
let autoplayBlocked = false;
let manuallyStarted = false;
let requestedSeoLocale: string | null = null;
function syncSeoGuide(targetLocale: typeof locale): void {
  if (!seoGuide || seoGuide.dataset.locale === targetLocale || requestedSeoLocale === targetLocale) return;
  if (!/^https?:$/i.test(window.location.protocol)) return;
  requestedSeoLocale = targetLocale;
  const targetUrl = import.meta.env.BASE_URL + localeLandingPath(targetLocale);
  void fetch(targetUrl).then(async (response) => {
    if (!response.ok) return;
    const html = await response.text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const nextGuide = doc.getElementById('seo-guide');
    if (nextGuide && locale === targetLocale && seoGuide.isConnected) {
      seoGuide.dataset.locale = nextGuide.dataset.locale ?? targetLocale;
      seoGuide.innerHTML = nextGuide.innerHTML;
    }
  }).catch(() => {
    if (requestedSeoLocale === targetLocale) requestedSeoLocale = null;
  });
}
function text(): void {
  const preferred = browserLanguages();
  locale = resolveLandingLocale(staticLocale, preference, preferred, window.location.hash);
  document.documentElement.lang = locale;
  applyFlowStrings(document, locale);
  language.setAttribute('aria-label', flowText(locale, 'language'));
  document.querySelector<HTMLAnchorElement>('a[data-flow="privacy"]')?.setAttribute('href', webPrivacyPolicyUrl(locale));
  const selectPreference = staticLocale ?? (locale === 'en' && window.location.hash === ENGLISH_HASH ? 'en' : preference);
  populateLanguageSelect(language, selectPreference, preferred);
  toggle.textContent = flowText(locale, video.paused ? 'playDemo' : 'pauseDemo');
  shareButton.textContent = SHARE_STRINGS[locale].button;
  shareUrl.setAttribute('aria-label', SHARE_STRINGS[locale].manualInputLabel);
  inAppUrl.setAttribute('aria-label', SHARE_STRINGS[locale].manualInputLabel);
  if (!staticLocale) syncSeoGuide(locale);
}
function clearShareFeedback(): void {
  shareStatus.textContent = '';
  shareUrl.value = '';
  shareUrl.hidden = true;
  inAppCopyStatus.textContent = '';
  inAppUrl.value = '';
  inAppUrl.hidden = true;
}
function currentCopyUrl(): string {
  return /^https?:$/i.test(window.location.protocol)
    ? window.location.origin + window.location.pathname
    : SHARE_URL;
}
inAppCopyButton.addEventListener('click', async () => {
  const labels = SHARE_STRINGS[locale];
  const url = currentCopyUrl();
  inAppCopyStatus.textContent = '';
  inAppUrl.value = '';
  inAppUrl.hidden = true;
  inAppCopyButton.disabled = true;
  trackEvent('landing_cta', { cta: 'copy_in_app_link', platform_layout: layout, is_in_app_browser: inApp });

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
shareButton.addEventListener('click', async () => {
  const labels = SHARE_STRINGS[locale];
  const targetShareUrl = localizedShareUrl(locale);
  clearShareFeedback();
  shareButton.disabled = true;

  try {
    const result = await shareApp(labels.text, targetShareUrl);
    if (result === 'copied') shareStatus.textContent = labels.copied;
    if (result === 'manual') {
      shareStatus.textContent = labels.manual;
      shareUrl.value = targetShareUrl;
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
inAppBanner.hidden = !inApp;
inAppBannerText.dataset.flow = inAppBannerHintKey(layout);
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
document.querySelector('.open-web')?.addEventListener('click', (event) => {
  const handoff = preferenceForAppHandoff(staticLocale, preference, browserLanguages(), window.location.hash);
  if (handoff !== null) {
    writeLanguagePreference(handoff);
    if (readLanguagePreference() !== handoff) {
      (event.currentTarget as HTMLAnchorElement).href = `${import.meta.env.BASE_URL}app/#lang=${handoff}`;
    }
  }
});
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
  if (/^https?:$/i.test(window.location.protocol)) {
    const targetUrl = preference === 'system'
      ? import.meta.env.BASE_URL
      : landingNavigationTarget(import.meta.env.BASE_URL, preference, readLanguagePreference());
    if (window.location.pathname + window.location.hash !== targetUrl) {
      window.location.assign(targetUrl);
      return;
    }
  }
  clearShareFeedback();
  text();
});
window.addEventListener('hashchange', () => { clearShareFeedback(); text(); });
window.addEventListener('languagechange', () => { clearShareFeedback(); text(); });
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(import.meta.env.BASE_URL + 'service-worker.js?v=' + import.meta.env.VITE_SW_VERSION,
      { updateViaCache: 'none' }).catch(() => undefined);
  });
}
