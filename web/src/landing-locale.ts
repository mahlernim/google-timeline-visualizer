import { localeLandingPath, resolveLocale } from './language';
import type { LanguagePreference, LocaleTag } from './language';
import { SHARE_URL } from './share-app';

export const ENGLISH_HASH = '#lang=en';

/**
 * A localized landing URL (for example /ko/) is an explicit language choice, so it always
 * renders in that URL's locale regardless of any saved preference. On root /, saved
 * preference wins over the #lang=en fallback, which wins over navigator languages.
 */
export function resolveLandingLocale(
  staticLocale: LocaleTag | null,
  savedPreference: LanguagePreference,
  navigatorLanguages: readonly string[],
  locationHash: string,
): LocaleTag {
  if (staticLocale !== null) return staticLocale;
  if (savedPreference !== 'system') return savedPreference;
  if (locationHash === ENGLISH_HASH) return 'en';
  return resolveLocale(navigatorLanguages);
}

/**
 * Returns the locale to persist right before opening /app/, or null when existing state
 * already opens /app/ in the intended language (preserving regional system formatting
 * such as ms-BN when browsing /ms/ with system preference).
 */
export function preferenceForAppHandoff(
  staticLocale: LocaleTag | null,
  savedPreference: LanguagePreference,
  navigatorLanguages: readonly string[],
  locationHash: string,
): LocaleTag | null {
  if (staticLocale !== null) {
    if (savedPreference === staticLocale) return null;
    if (savedPreference === 'system' && resolveLocale(navigatorLanguages) === staticLocale) {
      return null;
    }
    return staticLocale;
  }
  if (savedPreference === 'system' && locationHash === ENGLISH_HASH) return 'en';
  return null;
}

/**
 * Returns the canonical URL to navigate to when switching language. If storage is blocked
 * so 'en' could not be persisted, append #lang=en so root / stays in English.
 */
export function landingNavigationTarget(
  basePath: string,
  selected: LocaleTag,
  persistedPreference: LanguagePreference,
): string {
  if (selected === 'en' && persistedPreference !== 'en') {
    return `${basePath}${ENGLISH_HASH}`;
  }
  return `${basePath}${localeLandingPath(selected)}`;
}

/** Canonical share URL for the active landing locale so social previews match the page language. */
export function localizedShareUrl(locale: LocaleTag): string {
  return `${SHARE_URL}${localeLandingPath(locale)}`;
}
