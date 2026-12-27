import { localeLandingPath } from './language.ts';
import type { LocaleTag } from './language.ts';

export const SITE_ORIGIN = 'https://ahn-lab.org';
export const SITE_BASE_PATH = '/google-timeline-visualizer/';
export const SITE_URL = `${SITE_ORIGIN}${SITE_BASE_PATH}`;

export type GuideSlug = 'restore-timeline' | 'export-timeline';

export const RESTORE_GUIDE_LOCALES = ['en', 'id', 'ms', 'ko', 'ja'] as const;
export type RestoreGuideLocale = (typeof RESTORE_GUIDE_LOCALES)[number];

export const EXPORT_GUIDE_LOCALES = ['en', 'id', 'ms', 'ko'] as const;
export type ExportGuideLocale = (typeof EXPORT_GUIDE_LOCALES)[number];

export function guideLocalesForSlug(slug: GuideSlug): readonly LocaleTag[] {
  return slug === 'restore-timeline' ? RESTORE_GUIDE_LOCALES : EXPORT_GUIDE_LOCALES;
}

export function guideRelPath(slug: GuideSlug, locale: LocaleTag): string {
  const prefix = localeLandingPath(locale);
  return `${prefix}guides/${slug}/`;
}

export function guideResolvedLocale(slug: GuideSlug, locale: LocaleTag): LocaleTag {
  const supported = guideLocalesForSlug(slug);
  return supported.includes(locale) ? locale : 'en';
}

export function guidePathForLocale(slug: GuideSlug, locale: LocaleTag): string {
  return `${SITE_BASE_PATH}${guideRelPath(slug, guideResolvedLocale(slug, locale))}`;
}

export function guideUrlForLocale(slug: GuideSlug, locale: LocaleTag): string {
  return `${SITE_URL}${guideRelPath(slug, guideResolvedLocale(slug, locale))}`;
}
