import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CHROMIUM_MAX_SHARE_BYTES,
  preferAndroid,
  mayAutoplay,
  isIosDevice,
  isChromiumEngine,
  isShareBlockedByChromiumLimit,
  platformLayout,
  isInAppBrowser,
  landingPresentation,
} from './device';
import { FLOW_STRINGS } from './flow-i18n';
import { LOCALES } from './language';

describe('landing priorities', () => {
  it.each([
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6)', 5, true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', 5, false],
    ['Mozilla/5.0 (iPad; CPU OS 18_0)', 5, false],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 5, false],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, false],
    ['', 0, false],
  ])('orders options for %s', (agent, touch, android) => expect(preferAndroid(agent, touch)).toBe(android));
  it('requires manual playback for data saving or reduced motion', () => {
    expect(mayAutoplay(false, false)).toBe(true);
    expect(mayAutoplay(true, false)).toBe(false);
    expect(mayAutoplay(false, true)).toBe(false);
  });
  it('provides every new label in all supported languages', () => {
    const keys = Object.keys(FLOW_STRINGS.en).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(FLOW_STRINGS[locale]).sort()).toEqual(keys);
      for (const text of Object.values(FLOW_STRINGS[locale])) expect(text.length).toBeGreaterThan(0);
    }
  });
  it('annotates advertisement labels and aria-labels for localization', () => {
    for (const path of ['../index.html', '../app/index.html']) {
      const html = readFileSync(new URL(path, import.meta.url), 'utf8');
      expect(html, path).toContain('data-flow-aria="advertisement"');
      expect(html, path).toContain('data-flow="advertisement"');
    }
  });
  it.each([
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6)', 5, false, 'android'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', 5, true, 'ios'],
    ['Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1', 5, true, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Safari/605.1.15', 5, true, 'ios'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Safari/605.1.15', 0, false, 'other'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, false, 'other'],
  ] as const)('classifies platform layout for %s', (agent, touch, ios, layout) => {
    expect(isIosDevice(agent, touch)).toBe(ios);
    expect(platformLayout(agent, touch)).toBe(layout);
  });
  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1', false, false],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1', false, false],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0', false, true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS]', false, true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.28.9948', false, true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', false, true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', true, false],
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', false, true],
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6; wv) AppleWebKit/537.36 Version/4.0 Chrome/131.0 Mobile Safari/537.36 [LinkedInApp]/2.291.99', false, true],
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36 [LinkedInApp]/2.291.99', false, true],
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', false, false],
  ])('detects in-app browser for %s (standalone=%s)', (agent, standalone, expected) => {
    expect(isInAppBrowser(agent, standalone)).toBe(expected);
  });
  it('configures tailored landing presentation per platform', () => {
    expect(landingPresentation('ios')).toEqual({
      datasetPlatform: 'ios',
      androidFirst: false,
      androidDisclosureOpen: false,
      showIosHighlight: true,
      webHintKey: 'iosWebHint',
    });
    expect(landingPresentation('android')).toEqual({
      datasetPlatform: 'android',
      androidFirst: true,
      androidDisclosureOpen: true,
      showIosHighlight: false,
      webHintKey: 'webHint',
    });
    expect(landingPresentation('other')).toEqual({
      datasetPlatform: 'web',
      androidFirst: false,
      androidDisclosureOpen: true,
      showIosHighlight: false,
      webHintKey: 'webHint',
    });
  });
  it('includes iOS landing disclosure, quality selector, and 1080p option in HTML', () => {
    const landingHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
    expect(landingHtml).toContain('id="android-disclosure"');
    expect(landingHtml).toContain('id="ios-highlight"');
    expect(landingHtml).toContain('id="web-hint"');
    expect(landingHtml).toContain('id="in-app-banner"');
    expect(landingHtml).toContain('id="in-app-copy"');
    expect(landingHtml).toContain('id="in-app-url"');

    const appHtml = readFileSync(new URL('../app/index.html', import.meta.url), 'utf8');
    expect(appHtml).toContain('id="in-app-banner"');
    expect(appHtml).toContain('id="in-app-copy"');
    expect(appHtml).toContain('id="in-app-url"');
    expect(appHtml).toContain('id="quality-simple"');
    expect(appHtml).toMatch(/id="video-title"[^>]*\bdir="auto"/);
    expect(appHtml).toContain('name="mobile-web-app-capable" content="yes"');
    expect(appHtml).toContain('id="homescreen-hint"');
    expect(appHtml).toContain('id="preview-fallback-slot"');
    expect(appHtml).toContain('id="export-fallback-slot"');
    expect(appHtml).toContain('id="vector-fallback-notice"');
    expect(appHtml).toContain('data-flow="vectorFallbackNotice"');
    expect(appHtml).not.toContain('id="retry-raster-button"');
    expect(appHtml).toContain('id="android-handoff"');
    expect(appHtml).toContain('id="android-handoff-play"');
    expect(appHtml).toContain('id="android-handoff-apk"');
    expect(appHtml).toContain('id="android-handoff-dismiss"');
    expect(appHtml).toContain('id="error-feedback"');
    expect(appHtml).toContain('id="android-error-rescue"');
    expect(appHtml).toContain('id="android-error-rescue-play"');
    expect(appHtml).toContain('id="android-error-rescue-dismiss"');
    const feedbackStart = appHtml.indexOf('id="error-feedback"');
    const errorIndex = appHtml.indexOf('id="error-message"', feedbackStart);
    const rescueIndex = appHtml.indexOf('id="android-error-rescue"', feedbackStart);
    expect(feedbackStart).toBeGreaterThan(-1);
    expect(errorIndex).toBeGreaterThan(feedbackStart);
    expect(rescueIndex).toBeGreaterThan(errorIndex);
    expect(appHtml).toContain('href="__APK_URL__"');
    expect(appHtml).toContain('id="share-limit-hint"');
    expect(appHtml).not.toContain('data-flow="sizeLimitHint"');
    expect(appHtml).toContain('<option value="1080">1080p</option>');
    const advancedIndex = appHtml.indexOf('id="advanced-fields"');
    const previewCardIndex = appHtml.indexOf('id="preview-card"');
    const privacyNoticeIndex = appHtml.indexOf('class="privacy-notice"');
    const mapStyleIndex = appHtml.indexOf('id="map-style"');
    expect(advancedIndex).toBeGreaterThan(-1);
    expect(mapStyleIndex).toBeGreaterThan(advancedIndex);
    expect(mapStyleIndex).toBeLessThan(previewCardIndex);
    expect(privacyNoticeIndex).toBeGreaterThan(previewCardIndex);
    expect(appHtml.slice(privacyNoticeIndex)).not.toContain('id="map-style"');
  });
  it('detects Chromium engine while excluding Safari and all iOS WebKit browsers', () => {
    expect(isChromiumEngine('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', 5)).toBe(true);
    expect(isChromiumEngine('Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 SamsungBrowser/27.0 Chrome/125.0 Mobile Safari/537.36', 5)).toBe(true);
    expect(isChromiumEngine('Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 EdgA/131.0 Mobile Safari/537.36', 5)).toBe(true);
    expect(isChromiumEngine('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 0)).toBe(true);
    expect(isChromiumEngine('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0', 0)).toBe(true);
    expect(isChromiumEngine('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36', 0, [{ brand: 'Google Chrome' }])).toBe(true);

    // iOS Chrome and Edge still run WebKit and are NOT subject to Chromium's 50 MiB share limit.
    expect(isChromiumEngine('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/131.0 Mobile/15E148 Safari/604.1', 5)).toBe(false);
    expect(isChromiumEngine('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 EdgiOS/131.0 Mobile/15E148 Safari/604.1', 5)).toBe(false);
    expect(isChromiumEngine('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', 5)).toBe(false);
    expect(isChromiumEngine('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Safari/605.1.15', 5)).toBe(false);
    expect(isChromiumEngine('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Safari/605.1.15', 0)).toBe(false);
    expect(isChromiumEngine('Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0', 5)).toBe(false);
    expect(isChromiumEngine('Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0', 0)).toBe(false);

    expect(isShareBlockedByChromiumLimit(CHROMIUM_MAX_SHARE_BYTES, true)).toBe(false);
    expect(isShareBlockedByChromiumLimit(CHROMIUM_MAX_SHARE_BYTES + 1, true)).toBe(true);
    expect(isShareBlockedByChromiumLimit(CHROMIUM_MAX_SHARE_BYTES + 1, false)).toBe(false);
  });
  it('keeps Korean words intact across line breaks on landing and app pages', () => {
    const landingCss = readFileSync(new URL('./landing.css', import.meta.url), 'utf8');
    expect(landingCss).toContain(':lang(ko){word-break:keep-all;overflow-wrap:break-word}');
    const appCss = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
    expect(appCss).toContain(':lang(ko)');
    expect(appCss).toContain('word-break: keep-all');
    expect(appCss).toContain('overflow-wrap: break-word');
  });
  it('does not hardcode 480p or 15 fps in simpleHint across locales', () => {
    for (const locale of LOCALES) {
      expect(FLOW_STRINGS[locale].simpleHint, locale).not.toMatch(/480p|15\s*fps/i);
    }
  });
  it('describes compatibility image maps accurately without steering users away from vector maps', () => {
    expect(FLOW_STRINGS.en.mapStyleHelp).not.toMatch(/take longer/i);
    expect(FLOW_STRINGS.en.mapStyleHelp).toContain('automatically');
    for (const locale of ['id', 'ms'] as const) {
      expect(FLOW_STRINGS[locale].mapRaster, locale).not.toMatch(/standar/i);
      expect(FLOW_STRINGS[locale].mapStyleHelp, locale).not.toMatch(/standar/i);
      expect(FLOW_STRINGS[locale].vectorFailed, locale).not.toMatch(/standar/i);
      expect(FLOW_STRINGS[locale].vectorAutoFallback, locale).not.toMatch(/standar/i);
      expect(FLOW_STRINGS[locale].vectorFallbackNotice, locale).not.toMatch(/standar/i);
    }
  });
});
