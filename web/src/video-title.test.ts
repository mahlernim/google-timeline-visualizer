import { describe, expect, it } from 'vitest';
import { CATALOGS, LOCALES } from './i18n';
import { defaultVideoTitleForRange, resolveVideoTitle } from './video-title';

describe('smart default video title', () => {
  it('formats single-year and multi-year defaults naturally across all supported locales', () => {
    for (const locale of LOCALES) {
      const base = CATALOGS[locale].defaultVideoTitle;
      expect(defaultVideoTitleForRange(locale, base, null)).toBe(base);
      expect(defaultVideoTitleForRange(locale, base, { startDate: '2026-01-01', endDate: '2026-12-31' }), locale).toContain('2026');
      expect(defaultVideoTitleForRange(locale, base, { startDate: '2024-03-01', endDate: '2026-12-31' }), locale).toContain('2024\u20132026');
    }

    expect(defaultVideoTitleForRange('en', 'My Journey', { startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('My 2026 Journey');
    expect(defaultVideoTitleForRange('en', 'My Journey', { startDate: '2024-01-01', endDate: '2026-12-31' })).toBe('My 2024\u20132026 Journey');
    expect(defaultVideoTitleForRange('ko', '나의 여행', { startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('2026년 나의 여행');
    expect(defaultVideoTitleForRange('ko', '나의 여행', { startDate: '2024-01-01', endDate: '2026-12-31' })).toBe('2024\u20132026년 나의 여행');
    expect(defaultVideoTitleForRange('ja', '私の旅', { startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('2026年の私の旅');
    expect(defaultVideoTitleForRange('zh-CN', '我的旅程', { startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('2026年我的旅程');
    expect(defaultVideoTitleForRange('zh-TW', '我的行程', { startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('2026年我的行程');
    expect(defaultVideoTitleForRange('id', 'Perjalanan Saya', { startDate: '2026-01-01', endDate: '2026-12-31' })).toBe('Perjalanan Saya 2026');
  });

  it('orders reversed ranges ascending and falls back on malformed years', () => {
    expect(defaultVideoTitleForRange('ko', '나의 여행', { startDate: '2026-05-01', endDate: '2024-01-01' })).toBe('2024\u20132026년 나의 여행');
    expect(defaultVideoTitleForRange('en', 'My Journey', { startDate: '', endDate: '2026-12-31' })).toBe('My Journey');
    expect(defaultVideoTitleForRange('en', 'My Journey', { startDate: 'invalid', endDate: '2026-12-31' })).toBe('My Journey');
    expect(defaultVideoTitleForRange('en', 'My Journey', { startDate: '1900-01-01', endDate: '2026-12-31' })).toBe('My Journey');
  });

  it('omits the year when hideDates is enabled while preserving user-typed titles', () => {
    const singleYear = { startDate: '2026-01-01', endDate: '2026-12-31' };
    const multiYear = { startDate: '2024-03-01', endDate: '2026-12-31' };
    for (const locale of LOCALES) {
      const base = CATALOGS[locale].defaultVideoTitle;
      expect(defaultVideoTitleForRange(locale, base, singleYear, { hideDates: true }), locale).toBe(base);
      expect(defaultVideoTitleForRange(locale, base, multiYear, { hideDates: true }), locale).toBe(base);
    }

    const fallback = defaultVideoTitleForRange('en', 'My Journey', singleYear, { hideDates: true });
    expect(fallback).toBe('My Journey');
    expect(resolveVideoTitle('My 2026 Trip', fallback)).toBe('My 2026 Trip');
  });

  it('preserves trimmed custom titles and falls back when input is empty', () => {
    expect(resolveVideoTitle('  Sangzin 2026  ', 'My 2026 Journey')).toBe('Sangzin 2026');
    expect(resolveVideoTitle('', 'My 2026 Journey')).toBe('My 2026 Journey');
    expect(resolveVideoTitle('   ', '2026년 나의 여행')).toBe('2026년 나의 여행');
  });
});
