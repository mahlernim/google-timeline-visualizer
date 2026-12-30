import { afterEach, describe, expect, it } from 'vitest';
import {
  activeMapProvider,
  parseBasemapOverride,
  PROTOMAPS_ROLLOUT_PERCENT,
  resetMemoryVectorProviderBucket,
  resolveVectorAssignment,
  resolveVectorProvider,
  VECTOR_PROVIDER_BUCKET_KEY,
  type VectorProviderStorage,
} from './vector-provider';

function createMemoryStorage(initial: Record<string, string> = {}): VectorProviderStorage & { data: Record<string, string> } {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = value;
    },
  };
}

afterEach(() => {
  resetMemoryVectorProviderBucket();
});

describe('vector provider canary rollout', () => {
  it('defaults to 50% canary rollout for ordinary visitors', () => {
    expect(PROTOMAPS_ROLLOUT_PERCENT).toBe(50);
    const protomapsStorage = createMemoryStorage();
    expect(resolveVectorAssignment({ search: '', storage: protomapsStorage, random: () => 0.49 })).toEqual({
      provider: 'protomaps',
      assignment: 'protomaps',
    });
    expect(protomapsStorage.data[VECTOR_PROVIDER_BUCKET_KEY]).toBe('49');

    const cartoStorage = createMemoryStorage();
    expect(resolveVectorAssignment({ search: '', storage: cartoStorage, random: () => 0.5 })).toEqual({
      provider: 'carto',
      assignment: 'carto',
    });
    expect(cartoStorage.data[VECTOR_PROVIDER_BUCKET_KEY]).toBe('50');

    const darkLaunchStorage = createMemoryStorage();
    expect(resolveVectorProvider({ search: '', rolloutPercent: 0, storage: darkLaunchStorage, random: () => 0 })).toBe('carto');
    expect(darkLaunchStorage.data).toEqual({});
  });

  it('honors explicit basemap query overrides regardless of rollout percent', () => {
    expect(parseBasemapOverride('?basemap=protomaps')).toBe('protomaps');
    expect(parseBasemapOverride('?foo=1&basemap=CARTO')).toBe('carto');
    expect(parseBasemapOverride('?basemap=other')).toBeNull();
    expect(resolveVectorProvider({ search: '?basemap=protomaps', rolloutPercent: 0 })).toBe('protomaps');
    expect(resolveVectorProvider({ search: '?basemap=carto', rolloutPercent: 100 })).toBe('carto');
    expect(resolveVectorAssignment({ search: '?basemap=protomaps', rolloutPercent: 0 })).toEqual({
      provider: 'protomaps',
      assignment: 'override',
    });
    expect(resolveVectorAssignment({ search: '', rolloutPercent: 0 })).toEqual({
      provider: 'carto',
      assignment: 'carto',
    });
  });

  it('persists a sticky 0-99 bucket in storage during partial rollouts', () => {
    const storage = createMemoryStorage();
    expect(resolveVectorProvider({ search: '', rolloutPercent: 10, storage, random: () => 0.05 })).toBe('protomaps');
    expect(storage.data[VECTOR_PROVIDER_BUCKET_KEY]).toBe('5');
    // Subsequent calls reuse the stored bucket regardless of random().
    expect(resolveVectorProvider({ search: '', rolloutPercent: 10, storage, random: () => 0.99 })).toBe('protomaps');
    expect(resolveVectorProvider({ search: '', rolloutPercent: 5, storage, random: () => 0.01 })).toBe('carto');
  });

  it('ignores malformed stored buckets and handles blocked storage gracefully', () => {
    const storage = createMemoryStorage({ [VECTOR_PROVIDER_BUCKET_KEY]: 'invalid' });
    expect(resolveVectorProvider({ search: '', rolloutPercent: 10, storage, random: () => 0.42 })).toBe('carto');
    expect(storage.data[VECTOR_PROVIDER_BUCKET_KEY]).toBe('42');

    const throwingStorage: VectorProviderStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    };
    expect(resolveVectorProvider({ search: '', rolloutPercent: 10, storage: throwingStorage, random: () => 0.03 })).toBe('protomaps');
    expect(resolveVectorProvider({ search: '', rolloutPercent: 10, storage: null, random: () => 0.99 })).toBe('protomaps');
  });

  it('always reports carto for raster fallback mode', () => {
    expect(activeMapProvider('vector', 'protomaps')).toBe('protomaps');
    expect(activeMapProvider('vector', 'carto')).toBe('carto');
    expect(activeMapProvider('raster', 'protomaps')).toBe('carto');
  });
});
