import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { preferAndroid, mayAutoplay, isIosDevice, platformLayout, isInAppBrowser } from './device';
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
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', false, true],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148', true, false],
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', false, true],
    ['Mozilla/5.0 (Linux; Android 13; Pixel 6) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36', false, false],
  ])('detects in-app browser for %s (standalone=%s)', (agent, standalone, expected) => {
    expect(isInAppBrowser(agent, standalone)).toBe(expected);
  });
});
