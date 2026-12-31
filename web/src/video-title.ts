import type { LocaleTag } from './i18n';

export interface VideoTitleYearRange {
  readonly startDate: string;
  readonly endDate: string;
}

function parseYear(value: string): number | null {
  const match = /^(\d{4})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  return Number.isInteger(year) && year >= 1970 && year <= 2100 ? year : null;
}

export interface DefaultVideoTitleOptions {
  readonly hideDates?: boolean;
}

/**
 * Formats a localized default video title incorporating the selected year or year range.
 * Falls back to `baseTitle` when no valid date range is available or when dates are hidden.
 */
export function defaultVideoTitleForRange(
  locale: LocaleTag,
  baseTitle: string,
  range?: VideoTitleYearRange | null,
  options?: DefaultVideoTitleOptions,
): string {
  if (!range || options?.hideDates) return baseTitle;
  const startYear = parseYear(range.startDate);
  const endYear = parseYear(range.endDate);
  if (startYear === null || endYear === null) return baseTitle;
  const first = Math.min(startYear, endYear);
  const last = Math.max(startYear, endYear);
  const yearSpan = first === last ? String(first) : `${first}\u2013${last}`;
  switch (locale) {
    case 'en':
      return `My ${yearSpan} Journey`;
    case 'ko':
      return `${yearSpan}년 ${baseTitle}`;
    case 'ja':
      return `${yearSpan}年の${baseTitle}`;
    case 'zh-CN':
    case 'zh-TW':
      return `${yearSpan}年${baseTitle}`;
    default:
      return `${baseTitle} ${yearSpan}`;
  }
}

export function resolveVideoTitle(rawInput: string, fallbackTitle: string): string {
  return rawInput.trim() || fallbackTitle;
}
