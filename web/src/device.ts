export type PlatformLayout = 'android' | 'ios' | 'other';

export function isIosDevice(userAgent: string, maxTouchPoints = 0): boolean {
  return /iPad|iPhone|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
}

/** iPads with desktop identification and unknown devices stay on the web-first path. */
export function preferAndroid(userAgent: string, maxTouchPoints = 0): boolean {
  if (isIosDevice(userAgent, maxTouchPoints)) return false;
  return /Android/i.test(userAgent);
}

export function platformLayout(userAgent: string, maxTouchPoints = 0): PlatformLayout {
  if (isIosDevice(userAgent, maxTouchPoints)) return 'ios';
  if (preferAndroid(userAgent, maxTouchPoints)) return 'android';
  return 'other';
}

export function isStandaloneDisplay(): boolean {
  if (typeof window === 'undefined') return false;
  const mediaStandalone = typeof window.matchMedia === 'function'
    && window.matchMedia('(display-mode: standalone)').matches;
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return mediaStandalone || iosStandalone;
}

const IN_APP_TOKEN_PATTERN = /FBAN|FBAV|Instagram|Line\/|Musical_ly|TikTok|BytedanceWebview|Twitter|KAKAOTALK|NAVER|GSA\/|MicroMessenger|Snapchat|Pinterest|; wv\)/i;
const IOS_BROWSER_PATTERN = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i;

export function isInAppBrowser(userAgent: string, standalone = false): boolean {
  if (standalone || !userAgent) return false;
  if (IN_APP_TOKEN_PATTERN.test(userAgent)) return true;
  if (/iPhone|iPad|iPod/i.test(userAgent) && /AppleWebKit/i.test(userAgent)) {
    return !/Safari\//i.test(userAgent) && !IOS_BROWSER_PATTERN.test(userAgent);
  }
  return false;
}

export interface LandingPresentation {
  datasetPlatform: 'android' | 'ios' | 'web';
  androidFirst: boolean;
  androidDisclosureOpen: boolean;
  showIosHighlight: boolean;
  webHintKey: 'webHint' | 'iosWebHint';
}

export function landingPresentation(layout: PlatformLayout): LandingPresentation {
  if (layout === 'android') {
    return {
      datasetPlatform: 'android',
      androidFirst: true,
      androidDisclosureOpen: true,
      showIosHighlight: false,
      webHintKey: 'webHint',
    };
  }
  if (layout === 'ios') {
    return {
      datasetPlatform: 'ios',
      androidFirst: false,
      androidDisclosureOpen: false,
      showIosHighlight: true,
      webHintKey: 'iosWebHint',
    };
  }
  return {
    datasetPlatform: 'web',
    androidFirst: false,
    androidDisclosureOpen: true,
    showIosHighlight: false,
    webHintKey: 'webHint',
  };
}

export function mayAutoplay(reducedMotion: boolean, saveData: boolean): boolean {
  return !reducedMotion && !saveData;
}
