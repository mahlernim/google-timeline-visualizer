import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHARE_URL, copyUrl, shareApp } from './share-app';

const originalShare = Object.getOwnPropertyDescriptor(navigator, 'share');
const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

function setNavigatorProperty(name: 'share' | 'clipboard', value: unknown): void {
  Object.defineProperty(navigator, name, { configurable: true, value });
}

afterEach(() => {
  if (originalShare) Object.defineProperty(navigator, 'share', originalShare);
  else Reflect.deleteProperty(navigator, 'share');
  if (originalClipboard) Object.defineProperty(navigator, 'clipboard', originalClipboard);
  else Reflect.deleteProperty(navigator, 'clipboard');
});

describe('shareApp', () => {
  it('uses native sharing with canonical data', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigatorProperty('share', share);

    await expect(shareApp('Hello')).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Timeline Visualizer', text: 'Hello', url: SHARE_URL });
  });

  it('keeps a cancelled native share quiet', async () => {
    setNavigatorProperty('share', vi.fn().mockRejectedValue(new DOMException('', 'AbortError')));

    await expect(shareApp('Hello')).resolves.toBe('cancelled');
  });

  it('copies the actual canonical URL without native sharing', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigatorProperty('share', undefined);
    setNavigatorProperty('clipboard', { writeText });

    await expect(shareApp('Hello')).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledExactlyOnceWith(SHARE_URL);
  });

  it('uses a localized URL when provided for native sharing and clipboard fallback', async () => {
    const koUrl = `${SHARE_URL}ko/`;
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigatorProperty('share', share);
    await expect(shareApp('안녕하세요', koUrl)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ title: 'Timeline Visualizer', text: '안녕하세요', url: koUrl });

    const writeText = vi.fn().mockResolvedValue(undefined);
    setNavigatorProperty('share', undefined);
    setNavigatorProperty('clipboard', { writeText });
    await expect(shareApp('안녕하세요', koUrl)).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledExactlyOnceWith(koUrl);
  });

  it('uses the manual-copy path when clipboard access fails', async () => {
    setNavigatorProperty('share', undefined);
    setNavigatorProperty('clipboard', { writeText: vi.fn().mockRejectedValue(new Error()) });

    await expect(shareApp('Hello')).resolves.toBe('manual');
  });
});

describe('copyUrl', () => {
  it('copies the requested URL via clipboard when available', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    await expect(copyUrl('https://ahn-lab.org/google-timeline-visualizer/app/', { writeText })).resolves.toBe('copied');
    expect(writeText).toHaveBeenCalledExactlyOnceWith('https://ahn-lab.org/google-timeline-visualizer/app/');
  });

  it('falls back to manual copy when clipboard is missing or rejects', async () => {
    await expect(copyUrl('https://ahn-lab.org/google-timeline-visualizer/', undefined)).resolves.toBe('manual');
    await expect(copyUrl('https://ahn-lab.org/google-timeline-visualizer/', { writeText: vi.fn().mockRejectedValue(new Error('denied')) })).resolves.toBe('manual');
  });
});
