import { describe, expect, it } from 'vitest';
import { LOCALES } from './language';
import { RESTORE_GUIDE_LOCALES, SITE_URL, guideUrlForLocale } from './guide-urls';

describe('guide URL helpers', () => {
  it('returns localized restore guide URLs and falls back to English for other locales', () => {
    for (const locale of LOCALES) {
      const expected = (RESTORE_GUIDE_LOCALES as readonly string[]).includes(locale) && locale !== 'en'
        ? `${SITE_URL}${locale}/guides/restore-timeline/`
        : `${SITE_URL}guides/restore-timeline/`;
      expect(guideUrlForLocale('restore-timeline', locale), locale).toBe(expected);
    }
  });
});
