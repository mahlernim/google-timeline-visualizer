export const SHARE_URL = 'https://ahn-lab.org/google-timeline-visualizer/';

export type ShareResult = 'shared' | 'copied' | 'manual' | 'cancelled';

export async function copyUrl(
  url: string,
  clipboard: { writeText(text: string): Promise<void> } | undefined = typeof navigator !== 'undefined' ? navigator.clipboard : undefined,
): Promise<'copied' | 'manual'> {
  if (!clipboard || typeof clipboard.writeText !== 'function') return 'manual';
  try {
    await clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'manual';
  }
}

export async function shareApp(text: string): Promise<ShareResult> {
  const data = { title: 'Timeline Visualizer', text, url: SHARE_URL };

  if (navigator.share) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
      return 'manual';
    }
  }

  return copyUrl(SHARE_URL);
}
