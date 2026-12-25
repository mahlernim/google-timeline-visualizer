import { describe, expect, it } from 'vitest';
import {
  ENGLISH_HASH,
  landingNavigationTarget,
  localizedShareUrl,
  preferenceForAppHandoff,
  resolveLandingLocale,
} from './landing-locale';
import { appHashAfterLanguageChange, appHashAfterStartup, applyAppHashLocale, parseLocaleHash } from './language';
import { SHARE_URL } from './share-app';

describe('landing locale resolution and navigation', () => {
  it('always keeps a localized static URL in its own locale even when en is saved', () => {
    expect(resolveLandingLocale('ko', 'en', ['en-US'], '')).toBe('ko');
    expect(resolveLandingLocale('id', 'en', ['en-US'], '')).toBe('id');
    expect(preferenceForAppHandoff('ko', 'en', ['en-US'], '')).toBe('ko');
  });

  it('persists static locale on handoff when browser resolves to a different language', () => {
    expect(resolveLandingLocale('ko', 'system', ['en-US'], '')).toBe('ko');
    expect(preferenceForAppHandoff('ko', 'system', ['en-US'], '')).toBe('ko');
  });

  it('preserves system formatting when browser already resolves to the static locale', () => {
    expect(resolveLandingLocale('ms', 'system', ['ms-BN'], '')).toBe('ms');
    expect(preferenceForAppHandoff('ms', 'system', ['ms-BN'], '')).toBeNull();
    expect(preferenceForAppHandoff('ko', 'ko', ['en-US'], '')).toBeNull();
  });

  it('supports switching back to English when storage cannot persist the preference', () => {
    expect(landingNavigationTarget('/google-timeline-visualizer/', 'en', 'system'))
      .toBe(`/google-timeline-visualizer/${ENGLISH_HASH}`);
    expect(resolveLandingLocale(null, 'system', ['ko-KR'], ENGLISH_HASH)).toBe('en');
    expect(preferenceForAppHandoff(null, 'system', ['ko-KR'], ENGLISH_HASH)).toBe('en');
    expect(landingNavigationTarget('/google-timeline-visualizer/', 'en', 'en'))
      .toBe('/google-timeline-visualizer/');
  });

  it('keeps non-English navigation targets clean regardless of storage state', () => {
    expect(landingNavigationTarget('/google-timeline-visualizer/', 'ko', 'system'))
      .toBe('/google-timeline-visualizer/ko/');
    expect(landingNavigationTarget('/google-timeline-visualizer/', 'zh-TW', 'zh-TW'))
      .toBe('/google-timeline-visualizer/zh-tw/');
  });

  it('builds localized share URLs for social previews', () => {
    expect(localizedShareUrl('en')).toBe(SHARE_URL);
    expect(localizedShareUrl('ko')).toBe(`${SHARE_URL}ko/`);
    expect(localizedShareUrl('id')).toBe(`${SHARE_URL}id/`);
    expect(localizedShareUrl('ms')).toBe(`${SHARE_URL}ms/`);
  });

  it('parses and applies #lang= handoff hashes when opening /app/', () => {
    expect(parseLocaleHash('#lang=id')).toBe('id');
    expect(parseLocaleHash('#lang=zh-TW')).toBe('zh-TW');
    expect(parseLocaleHash('#lang=xx')).toBeNull();
    expect(parseLocaleHash('#other')).toBeNull();
    expect(parseLocaleHash('')).toBeNull();

    // /id/guides/export-timeline/ -> /app/#lang=id in a ko-KR browser
    expect(applyAppHashLocale('system', ['ko-KR'], '#lang=id'))
      .toEqual({ preference: 'id', shouldPersist: true });
    // /app/#lang=id with saved 'en'
    expect(applyAppHashLocale('en', ['en-US'], '#lang=id'))
      .toEqual({ preference: 'id', shouldPersist: true });
    // Preserve regional system formatting (e.g. ms-BN) when system already resolves to ms
    expect(applyAppHashLocale('system', ['ms-BN'], '#lang=ms'))
      .toEqual({ preference: 'system', shouldPersist: false });
    // /app/#lang=en in a ko-KR browser
    expect(applyAppHashLocale('system', ['ko-KR'], '#lang=en'))
      .toEqual({ preference: 'en', shouldPersist: true });
    // No-op when saved preference already matches
    expect(applyAppHashLocale('id', ['ko-KR'], '#lang=id'))
      .toEqual({ preference: 'id', shouldPersist: false });
    // Invalid / missing hashes keep saved preference
    expect(applyAppHashLocale('ko', ['en-US'], ''))
      .toEqual({ preference: 'ko', shouldPersist: false });
    expect(applyAppHashLocale('system', ['en-US'], '#lang=xx'))
      .toEqual({ preference: 'system', shouldPersist: false });
  });

  it('clears #lang= after one-time handoff so choosing en and reloading does not revert', () => {
    // 1. Open with #lang=id in a ko-KR browser (normal storage persists id) -> hash is cleared.
    const startup = applyAppHashLocale('system', ['ko-KR'], '#lang=id');
    expect(startup).toEqual({ preference: 'id', shouldPersist: true });
    expect(appHashAfterStartup('#lang=id', startup.shouldPersist, 'id', startup.preference)).toBe('');

    // 2. User switches to en and reloads with no hash -> stays en.
    expect(applyAppHashLocale('en', ['ko-KR'], '')).toEqual({ preference: 'en', shouldPersist: false });

    // Nothing needed saving (system + ms-BN + #lang=ms) -> hash still cleared, keeping system.
    expect(appHashAfterStartup('#lang=ms', false, 'system', 'system')).toBe('');

    // Storage blocked: keep #lang=id at startup, then update/clear on menu change.
    expect(appHashAfterStartup('#lang=id', true, 'system', 'id')).toBeNull();
    expect(appHashAfterLanguageChange('#lang=id', 'en', 'system', ['ko-KR'])).toBe('#lang=en');
    expect(applyAppHashLocale('system', ['ko-KR'], '#lang=en')).toEqual({ preference: 'en', shouldPersist: true });
    expect(appHashAfterLanguageChange('#lang=id', 'ko', 'system', ['ko-KR'])).toBe('');
    expect(appHashAfterLanguageChange('#lang=id', 'system', 'system', ['ko-KR'])).toBe('');

    // Unrelated hashes are never modified.
    expect(appHashAfterStartup('#other', false, 'system', 'system')).toBeNull();
    expect(appHashAfterLanguageChange('#other', 'en', 'en', ['ko-KR'])).toBeNull();
  });
});
