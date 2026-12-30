import { Map as LibreMap, setWorkerUrl, type StyleSpecification } from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { layers, WHITE, type Flavor } from '@protomaps/basemaps';
import type { RenderSize, Viewport } from '../types';
import { VectorMapError, type VectorMapFailureReason } from '../errors';
import {
  PROTOMAPS_GLYPHS_URL,
  PROTOMAPS_SPRITE_URL,
  PROTOMAPS_TILEJSON_URL,
  type VectorMapProvider,
} from '../vector-provider';
import { OVERSCAN, expandedViewport, reusableBackground, cropRectangle } from './background-cache';

setWorkerUrl(workerUrl);

const POSITRON_LIKE_FLAVOR: Flavor = {
  ...WHITE,
  background: '#fafaf8',
  earth: '#fafaf8',
  water: '#d4dadc',
  park_a: '#e7ede4',
  park_b: '#e1e9dc',
  wood_a: '#e7ede4',
  wood_b: '#e1e9dc',
  highway: '#ffffff',
  major: '#ffffff',
  minor_a: '#efefed',
  minor_b: '#efefed',
  other: '#efefed',
  highway_casing_early: '#dcdcdc',
  highway_casing_late: '#dcdcdc',
  major_casing_early: '#e2e2e0',
  major_casing_late: '#e2e2e0',
  minor_casing: '#e8e8e6',
  ocean_label: '#889aa4',
  country_label: '#767b80',
  state_label: '#969b9f',
  city_label: '#4d5257',
};

const OMITTED_PROTOMAPS_LAYERS = new Set([
  'roads_shields',
  'roads_oneway',
  'water_label_ocean',
]);

const SINGLE_LINE_LABEL_LAYERS = new Set([
  'water_waterway_label',
  'roads_labels_minor',
  'earth_label_islands',
  'water_label_lakes',
  'roads_labels_major',
  'places_subplace',
  'places_locality',
  'places_country',
]);

const SINGLE_LINE_NAME_FIELD = ['coalesce', ['get', 'name:en'], ['get', 'name']];
const SINGLE_LINE_REGION_FIELD = [
  'step',
  ['zoom'],
  ['coalesce', ['get', 'ref:en'], ['get', 'ref']],
  6,
  SINGLE_LINE_NAME_FIELD,
];

export function buildProtomapsStyle(): StyleSpecification {
  const baseLayers = layers('protomaps', POSITRON_LIKE_FLAVOR, { lang: 'en' });
  const polishedLayers = baseLayers
    .filter((layer) => !OMITTED_PROTOMAPS_LAYERS.has(layer.id))
    .map((layer) => {
      if (layer.type !== 'symbol' || !layer.layout) return layer;
      if (layer.id === 'places_region') {
        return {
          ...layer,
          layout: {
            ...layer.layout,
            'text-field': SINGLE_LINE_REGION_FIELD,
          },
        };
      }
      if (SINGLE_LINE_LABEL_LAYERS.has(layer.id)) {
        return {
          ...layer,
          layout: {
            ...layer.layout,
            'text-field': SINGLE_LINE_NAME_FIELD,
          },
        };
      }
      return layer;
    });

  return {
    version: 8,
    glyphs: PROTOMAPS_GLYPHS_URL,
    sprite: PROTOMAPS_SPRITE_URL,
    sources: {
      protomaps: {
        type: 'vector',
        url: PROTOMAPS_TILEJSON_URL,
        attribution: '© OpenStreetMap contributors © Protomaps',
      },
    },
    layers: polishedLayers as StyleSpecification['layers'],
  };
}

export function vectorCamera(view: Viewport, size: RenderSize) {
  const x = (view.minX + view.maxX) / 2;
  const y = (view.minY + view.maxY) / 2;
  return {
    center: [x * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180 / Math.PI] as [number, number],
    zoom: Math.log2(size.width / (512 * (view.maxX - view.minX))),
  };
}

/** Only send the project credential to CARTO's basemap service. */
export function authenticatedCartoUrl(raw: string, key: string): string {
  const url = new URL(raw);
  if (key && url.protocol === 'https:' && (url.hostname === 'basemaps.cartocdn.com' || url.hostname.endsWith('.basemaps.cartocdn.com'))) {
    url.searchParams.set('key', key);
  }
  return url.toString();
}

/**
 * Maps a raw MapLibre/DOM error into a coarse, privacy-safe category.
 * Never returns or retains URLs, credentials, or raw error messages.
 */
export function classifyVectorMapEventError(event: unknown): VectorMapFailureReason {
  const candidate =
    event && typeof event === 'object' && 'error' in event
      ? (event as { error?: unknown }).error ?? event
      : event;
  if (candidate instanceof VectorMapError) return candidate.reason;
  if (candidate && typeof candidate === 'object') {
    const status = (candidate as { status?: unknown }).status;
    if (status === 429) return 'rateLimited';
    if (typeof status === 'number' && (status === 0 || status >= 400)) return 'network';
  }
  if (candidate instanceof TypeError) return 'network';

  const name = candidate && typeof candidate === 'object' && typeof (candidate as { name?: unknown }).name === 'string'
    ? (candidate as { name: string }).name
    : '';
  const message = candidate && typeof candidate === 'object' && typeof (candidate as { message?: unknown }).message === 'string'
    ? (candidate as { message: string }).message
    : typeof candidate === 'string'
      ? candidate
      : '';
  const text = `${name} ${message}`;
  if (/webgl|context/i.test(text)) return 'webgl';
  if (/\b429\b|too many requests|rate limit/i.test(text)) return 'rateLimited';
  if (/timeout|timed out/i.test(text)) return 'timeout';
  if (/failed to fetch|networkerror|load failed|err_connection|err_internet|err_name_not_resolved|\bnetwork\b/i.test(text)) {
    return 'network';
  }
  return 'unknown';
}

/** One renderer per journey. Initialize at the first requested view after consent. */
export class VectorMap {
  private map?: LibreMap;
  private container?: HTMLDivElement;
  private failureReason: VectorMapFailureReason | null = null;
  private disposed = false;
  private cancelPending?: (reason: VectorMapFailureReason) => void;

  constructor(
    private readonly size: RenderSize,
    private readonly key: string,
    private readonly provider: VectorMapProvider = 'carto',
  ) {}

  private initialize(view: Viewport): LibreMap {
    const container = document.createElement('div');
    this.container = container;
    container.setAttribute('aria-hidden', 'true');
    Object.assign(container.style, { position: 'fixed', left: '-10000px', top: '0', width: `${this.size.width}px`, height: `${this.size.height}px` });
    document.body.append(container);
    try {
      const style = this.provider === 'protomaps'
        ? buildProtomapsStyle()
        : authenticatedCartoUrl('https://basemaps.cartocdn.com/gl/positron-gl-style/style.json', this.key);
      const map = new LibreMap({
        container, interactive: false, attributionControl: false,
        style,
        ...vectorCamera(view, this.size), minZoom: -2, pixelRatio: 1,
        maxCanvasSize: [this.size.width, this.size.height],
        // Keep the app's exact Mercator viewport, including wide overviews.
        transformConstrain: (center, zoom) => ({ center, zoom }),
        fadeDuration: 0, renderWorldCopies: true,
        canvasContextAttributes: { preserveDrawingBuffer: true },
        ...(this.provider === 'carto'
          ? { transformRequest: (url: string) => ({ url: authenticatedCartoUrl(url, this.key) }) }
          : {}),
      });
      this.map = map;
      // Never retain provider errors. Their text can include credential-bearing URLs.
      const fail = (reason: VectorMapFailureReason) => {
        this.failureReason ??= reason;
        this.cancelPending?.(this.failureReason);
      };
      map.on('error', (event) => fail(classifyVectorMapEventError(event)));
      map.on('webglcontextlost', () => fail('webgl'));
      return map;
    } catch (error) {
      const reason = classifyVectorMapEventError(error);
      this.dispose();
      throw new VectorMapError(reason);
    }
  }

  async draw(canvas: HTMLCanvasElement, view: Viewport, signal?: AbortSignal): Promise<void> {
    signal?.throwIfAborted();
    if (this.disposed || this.failureReason) throw new VectorMapError(this.failureReason ?? 'unknown');
    const map = this.map ?? this.initialize(view);
    await new Promise<void>((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timeout);
        map.off('idle', done);
        signal?.removeEventListener('abort', abort);
        this.cancelPending = undefined;
      };
      const fail = (error: Error) => { cleanup(); reject(error); };
      const done = () => { cleanup(); resolve(); };
      const abort = () => fail(new DOMException('Cancelled', 'AbortError'));
      const timeout = setTimeout(() => {
        this.failureReason ??= 'timeout';
        fail(new VectorMapError('timeout'));
      }, 30_000);
      this.cancelPending = (reason) => fail(new VectorMapError(reason));
      map.once('idle', done);
      signal?.addEventListener('abort', abort, { once: true });
      try {
        map.jumpTo(vectorCamera(view, this.size));
        map.triggerRepaint();
      } catch (error) {
        const reason = classifyVectorMapEventError(error);
        this.failureReason ??= reason;
        fail(new VectorMapError(reason));
      }
    });
    signal?.throwIfAborted();
    if (this.disposed || this.failureReason) throw new VectorMapError(this.failureReason ?? 'unknown');
    const context = canvas.getContext('2d');
    if (!context) throw new VectorMapError('unknown');
    context.drawImage(map.getCanvas(), 0, 0, canvas.width, canvas.height);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cancelPending?.(this.failureReason ?? 'unknown');
    try { this.map?.remove(); }
    finally { this.container?.remove(); this.map = undefined; this.container = undefined; }
  }
}

/** Bound the background bitmap to 64 MiB, excluding GPU and encoder memory. */
export function backgroundSize(size: RenderSize): RenderSize {
  const scale = Math.min(OVERSCAN, 4096 / Math.max(size.width, size.height));
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

/** One oversized bitmap. Refresh after a 2% scale change or a coverage miss. */
export class ReusedVectorMap {
  private readonly background = document.createElement('canvas');
  private readonly renderer: VectorMap;
  private cached?: Viewport;
  private disposed = false;

  constructor(size: RenderSize, key: string, provider: VectorMapProvider = 'carto') {
    const pixels = backgroundSize(size);
    this.background.width = pixels.width;
    this.background.height = pixels.height;
    this.renderer = new VectorMap(pixels, key, provider);
  }

  async draw(canvas: HTMLCanvasElement, view: Viewport, signal?: AbortSignal) {
    signal?.throwIfAborted();
    if (this.disposed) throw new VectorMapError();
    if (!this.cached || !reusableBackground(this.cached, view)) {
      const expanded = expandedViewport(view);
      await this.renderer.draw(this.background, expanded, signal);
      this.cached = expanded;
    }
    signal?.throwIfAborted();
    if (this.disposed) throw new VectorMapError();
    const crop = cropRectangle(this.cached, view, this.background);
    const context = canvas.getContext('2d');
    if (!context) throw new VectorMapError();
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(this.background, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.cached = undefined;
    try { this.renderer.dispose(); }
    finally { this.background.width = this.background.height = 0; }
  }
}
