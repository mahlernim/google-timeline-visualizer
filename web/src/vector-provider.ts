export type VectorMapProvider = 'carto' | 'protomaps';
export type MapAssignment = VectorMapProvider | 'override';

export interface VectorAssignmentResult {
  readonly provider: VectorMapProvider;
  readonly assignment: MapAssignment;
}

/**
 * Percentage of vector-map sessions assigned to the self-hosted Protomaps R2/Worker backend.
 * Raise gradually (0 -> 10 -> 50 -> 100) or revert to 0 for an instant rollback.
 */
export const PROTOMAPS_ROLLOUT_PERCENT = 100;

export const VECTOR_PROVIDER_BUCKET_KEY = 'timeline-visualizer.vector-provider-bucket';

export const PROTOMAPS_TILEJSON_URL = 'https://tiles.ahn-lab.org/planet-z13.json';
export const PROTOMAPS_GLYPHS_URL = 'https://map-assets.ahn-lab.org/fonts/{fontstack}/{range}.pbf';
export const PROTOMAPS_SPRITE_URL = 'https://map-assets.ahn-lab.org/sprites/v4/light';

export interface VectorProviderStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ResolveVectorProviderOptions {
  search?: string;
  rolloutPercent?: number;
  storage?: VectorProviderStorage | null;
  random?: () => number;
}

let memoryBucket: number | null = null;

export function parseBasemapOverride(search: string): VectorMapProvider | null {
  if (!search) return null;
  try {
    const value = new URLSearchParams(search).get('basemap')?.trim().toLowerCase();
    if (value === 'protomaps' || value === 'carto') return value;
  } catch {
    return null;
  }
  return null;
}

function defaultStorage(): VectorProviderStorage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function parseBucket(raw: string | null): number | null {
  if (raw === null) return null;
  if (!/^\d{1,2}$/.test(raw)) return null;
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed >= 0 && parsed < 100 ? parsed : null;
}

function stickyBucket(storage: VectorProviderStorage | null, random: () => number): number {
  if (storage) {
    try {
      const existing = parseBucket(storage.getItem(VECTOR_PROVIDER_BUCKET_KEY));
      if (existing !== null) return existing;
    } catch {
      // Blocked storage falls back to in-memory sticky bucketing.
    }
  } else if (memoryBucket !== null) {
    return memoryBucket;
  }

  const normalized = Math.min(99, Math.max(0, Math.floor(random() * 100)));
  if (storage) {
    try {
      storage.setItem(VECTOR_PROVIDER_BUCKET_KEY, String(normalized));
      return normalized;
    } catch {
      // Private browsing can reject writes; keep the chosen bucket for this session.
    }
  }
  memoryBucket = normalized;
  return normalized;
}

export function resetMemoryVectorProviderBucket(): void {
  memoryBucket = null;
}

export function resolveVectorAssignment(options: ResolveVectorProviderOptions = {}): VectorAssignmentResult {
  const search = options.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const override = parseBasemapOverride(search);
  if (override !== null) return { provider: override, assignment: 'override' };

  const rolloutPercent = options.rolloutPercent ?? PROTOMAPS_ROLLOUT_PERCENT;
  if (rolloutPercent <= 0) return { provider: 'carto', assignment: 'carto' };
  if (rolloutPercent >= 100) return { provider: 'protomaps', assignment: 'protomaps' };

  const storage = options.storage !== undefined ? options.storage : defaultStorage();
  const random = options.random ?? Math.random;
  const provider: VectorMapProvider = stickyBucket(storage, random) < rolloutPercent ? 'protomaps' : 'carto';
  return { provider, assignment: provider };
}

export function resolveVectorProvider(options: ResolveVectorProviderOptions = {}): VectorMapProvider {
  return resolveVectorAssignment(options).provider;
}

export function activeMapProvider(
  mapStyle: 'vector' | 'raster',
  vectorProvider: VectorMapProvider,
): VectorMapProvider {
  return mapStyle === 'raster' ? 'carto' : vectorProvider;
}

export function activeMapAssignment(
  assignment: MapAssignment,
  styleOverride: 'raster' | null = null,
): MapAssignment {
  return styleOverride === 'raster' ? 'override' : assignment;
}
