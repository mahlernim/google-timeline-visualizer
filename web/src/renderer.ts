import { TileCache } from './tile-cache';
import { easeInOutCubic, easeOutCubic, OUTRO_SECONDS } from './animation';
import {
  aspectOf,
  blendViewport,
  buildCameraTrack,
  cameraViewportAt,
  overviewViewport,
  worldPositionAtProgress,
} from './camera';
import { cumulativeDistances, overviewRouteSegments, unwrapJourneyPoints } from './geo';
import type {
  CameraMovement,
  GeoPoint,
  PreparedJourney,
  RenderSize,
  TimelineFrame,
  Viewport,
  WorldPoint,
} from './types';
import { AppError, TileLoadError, VectorMapError } from './errors';
import { overlayCard, overlayScale } from './overlay';
import type { VectorMapProvider } from './vector-provider';

const TILE_TEMPLATE = 'https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png';
const CARTO_BASEMAP_API_KEY = import.meta.env.VITE_CARTO_BASEMAP_API_KEY?.trim() ?? '';

/**
 * The overlay text of one frame, already resolved by the caller.
 *
 * This module never sees a locale. main.ts formats the period label and falls back to the
 * translated default title, so the renderer holds no user copy and imports nothing from the
 * i18n layer. An export freezes one OverlayText for the whole video, so the text of a finished
 * MP4 can never be half in one language and half in another.
 */
export interface OverlayText {
  /** Already resolved and guaranteed non-empty by the caller. */
  readonly title: string;
  readonly periodLabel: string;
  readonly hideDates?: boolean;
  readonly separator: string;
  readonly formatDistance: (kilometers: number) => string;
}

/**
 * The map attribution is a licensing artifact burned into the MP4, which outlives the app
 * locale, so it is developer-owned and deliberately not translatable. Android now follows the
 * same rule after one locale dropped '© CARTO' altogether. A viewer of an exported video has no
 * way to correct it afterwards, so renderer.test.ts pins both names against that class of loss.
 */
export const MAP_ATTRIBUTION = '© OpenStreetMap contributors © CARTO';
export const PROTOMAPS_MAP_ATTRIBUTION = '© OpenStreetMap contributors © Protomaps';

export function mapAttributionFor(
  basemap: 'raster' | 'vector',
  vectorProvider: VectorMapProvider = 'carto',
): string {
  return basemap === 'vector' && vectorProvider === 'protomaps'
    ? PROTOMAPS_MAP_ATTRIBUTION
    : MAP_ATTRIBUTION;
}

const UNICODE_LETTER = /\p{Letter}/u;
const RTL_SCRIPT_LETTER = /[\p{Script=Arabic}\p{Script=Hebrew}\p{Script=Syriac}\p{Script=Thaana}\p{Script=Nko}]/u;

/** Returns 'rtl' when the first strong Unicode letter belongs to an RTL script, else 'ltr'. */
export function detectTextDirection(text: string): 'rtl' | 'ltr' {
  for (const char of text) {
    // Check explicit directional marks and Arabic tatweel (U+0640: Lm, Script=Common, Bidi AL)
    // before the script check so the result matches HTML dir="auto" input behavior.
    if (char === '\u200F' || char === '\u061C' || char === '\u0640') return 'rtl';
    if (char === '\u200E') return 'ltr';
    if (!UNICODE_LETTER.test(char)) continue;
    return RTL_SCRIPT_LETTER.test(char) ? 'rtl' : 'ltr';
  }
  return 'ltr';
}

// Route and marker sizes are authored on the same 720 design grid as the overlay,
// so a single scale keeps every stroke proportional at any output size.
const TRAIL_WIDTH = 7.5;           // 5 px at 480
const RECENT_TRAIL_WIDTH = 12;     // 8 px at 480
const OVERVIEW_TRAIL_WIDTH = 5.25; // 3.5 px at 480
const HEAD_RADIUS = 15;            // 10 px at 480
const HEAD_RING_RADIUS = 24;       // 16 px at 480
const HEAD_RING_WIDTH = 7.5;       // 5 px at 480
const HEAD_SHADOW_BLUR = 15;       // 10 px at 480

function worldToCanvas(point: WorldPoint, viewport: Viewport, size: RenderSize): [number, number] {
  return [
    ((point.x - viewport.minX) / (viewport.maxX - viewport.minX)) * size.width,
    ((point.y - viewport.minY) / (viewport.maxY - viewport.minY)) * size.height,
  ];
}

interface TileCoordinate {
  zoom: number;
  x: number;
  y: number;
}

export function cartoTileUrl(
  tile: TileCoordinate,
  apiKey: string = CARTO_BASEMAP_API_KEY,
): string {
  const path = TILE_TEMPLATE.replace('{z}', String(tile.zoom))
    .replace('{x}', String(tile.x))
    .replace('{y}', String(tile.y));
  if (!apiKey) return path;
  const url = new URL(path);
  url.searchParams.set('key', apiKey);
  return url.toString();
}

function tileKey(tile: TileCoordinate): string {
  return `${tile.zoom}/${tile.x}/${tile.y}`;
}

export function requiredTiles(viewport: Viewport): TileCoordinate[] {
  const tileCount = 2 ** viewport.zoom;
  const minTileX = Math.floor(viewport.minX * tileCount);
  const maxTileX = Math.floor(viewport.maxX * tileCount);
  const minTileY = Math.max(0, Math.floor(viewport.minY * tileCount));
  const maxTileY = Math.min(tileCount - 1, Math.floor(viewport.maxY * tileCount));
  const tiles: TileCoordinate[] = [];
  for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
    for (let tileY = minTileY; tileY <= maxTileY; tileY += 1) {
      tiles.push({
        zoom: viewport.zoom,
        x: ((tileX % tileCount) + tileCount) % tileCount,
        y: tileY,
      });
    }
  }
  return tiles;
}

function drawMapBackground(
  canvas: HTMLCanvasElement,
  viewport: Viewport,
  tiles: Map<string, HTMLImageElement>,
): void {
  const context = canvas.getContext('2d');
  if (!context) throw new AppError('errorCanvasUnavailable', 'Canvas rendering is unavailable.');
  const size: RenderSize = { width: canvas.width, height: canvas.height };
  context.fillStyle = '#f2edf0';
  context.fillRect(0, 0, size.width, size.height);

  const tileCount = 2 ** viewport.zoom;
  const minTileX = Math.floor(viewport.minX * tileCount);
  const maxTileX = Math.floor(viewport.maxX * tileCount);
  const minTileY = Math.max(0, Math.floor(viewport.minY * tileCount));
  const maxTileY = Math.min(tileCount - 1, Math.floor(viewport.maxY * tileCount));

  for (let tileX = minTileX; tileX <= maxTileX; tileX += 1) {
    for (let tileY = minTileY; tileY <= maxTileY; tileY += 1) {
      const wrappedX = ((tileX % tileCount) + tileCount) % tileCount;
      const image = tiles.get(tileKey({ zoom: viewport.zoom, x: wrappedX, y: tileY }));
      if (!image) continue;
      const worldX = tileX / tileCount;
      const worldY = tileY / tileCount;
      const [left, top] = worldToCanvas({ x: worldX, y: worldY }, viewport, size);
      const width = (1 / tileCount / (viewport.maxX - viewport.minX)) * size.width;
      const height = (1 / tileCount / (viewport.maxY - viewport.minY)) * size.height;
      context.drawImage(image, left, top, width, height);
    }
  }
}

export const TILE_MAX_RETRIES = 2;
export const TILE_BACKOFF_MS = [300, 900] as const;
export const TILE_MAX_RETRY_AFTER_MS = 5_000;

export function parseRetryAfterMs(header: string | null, now = Date.now()): number | null {
  if (!header) return null;
  const trimmed = header.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1000 : null;
  }
  const parsed = Date.parse(trimmed);
  return Number.isFinite(parsed) ? Math.max(0, parsed - now) : null;
}

function isRetryableTileStatus(status: number): boolean {
  return status === 429 || (status >= 500 && status <= 599);
}

function waitWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = (): void => {
      globalThis.clearTimeout(timer);
      reject(signal.reason instanceof Error ? signal.reason : new DOMException('Aborted', 'AbortError'));
    };
    const timer = globalThis.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export async function prepareJourney(
  points: GeoPoint[],
  size: RenderSize = { width: 480, height: 480 },
  cameraMovement: CameraMovement = 'steady',
  durationSeconds = 15,
  signal?: AbortSignal,
  _onProgress?: (completed: number, total: number) => void,
  basemap: 'raster' | 'vector' = 'raster',
  vectorProvider: VectorMapProvider = 'carto',
): Promise<PreparedJourney> {
  if (points.length < 2) {
    throw new AppError('errorTooFewPoints', 'Select a period containing at least two location points.');
  }
  const worldPoints = unwrapJourneyPoints(points);
  const distances = cumulativeDistances(points);
  const journey = {
    points,
    worldPoints,
    cumulativeDistanceKm: distances,
    totalDistanceKm: distances.at(-1) ?? 0,
  };
  const cameraTrack = buildCameraTrack(journey, size, cameraMovement);
  const overviewSegments = overviewRouteSegments(worldPoints);
  const endingOverview = overviewViewport(
    { ...journey, worldPoints: overviewSegments.flat() },
    size,
  );
  signal?.throwIfAborted();
  let vectorBackground: PreparedJourney['vectorBackground'];
  let cartoLogo: HTMLImageElement | undefined;
  if (basemap === 'vector') {
    try {
      const { ReusedVectorMap } = await import('./vector/vector-map');
      signal?.throwIfAborted();
      vectorBackground = new ReusedVectorMap(size, CARTO_BASEMAP_API_KEY, vectorProvider);
      if (vectorProvider === 'carto') {
        cartoLogo = new Image();
        cartoLogo.src = import.meta.env.BASE_URL + 'carto-logo.svg';
        await cartoLogo.decode();
        signal?.throwIfAborted();
      }
    } catch (error) {
      vectorBackground?.dispose();
      signal?.throwIfAborted();
      if (error instanceof VectorMapError) throw error;
      throw new VectorMapError(error instanceof TypeError ? 'network' : 'unknown');
    }
  }
  let nextAllowedAt = 0;
  const tileCache = basemap === 'vector' ? undefined : new TileCache<ImageBitmap>(async (key, tileSignal) => {
    const [zoom, x, y] = key.split('/').map(Number);
    let blob!: Blob;
    for (let attempt = 0; ; attempt += 1) {
      while (true) {
        tileSignal.throwIfAborted();
        const waitMs = nextAllowedAt - Date.now();
        if (waitMs <= 0) break;
        await waitWithAbort(waitMs, tileSignal);
      }
      try {
        const response = await fetch(cartoTileUrl({ zoom, x, y }), { signal: tileSignal });
        if (!response.ok) {
          if (response.status === 429 || response.status === 503) {
            const retryAfterMs = parseRetryAfterMs(response.headers?.get('Retry-After') ?? null);
            if (retryAfterMs !== null) {
              if (retryAfterMs > TILE_MAX_RETRY_AFTER_MS || attempt >= TILE_MAX_RETRIES) {
                throw new TileLoadError('errorTileFetch', 'Map images could not be loaded.');
              }
              const backoffMs = TILE_BACKOFF_MS[attempt] ?? TILE_BACKOFF_MS[TILE_BACKOFF_MS.length - 1];
              nextAllowedAt = Math.max(nextAllowedAt, Date.now() + Math.max(retryAfterMs, backoffMs));
              continue;
            }
          }
          if (isRetryableTileStatus(response.status) && attempt < TILE_MAX_RETRIES) {
            const delayMs = TILE_BACKOFF_MS[attempt] ?? TILE_BACKOFF_MS[TILE_BACKOFF_MS.length - 1];
            await waitWithAbort(delayMs, tileSignal);
            continue;
          }
          throw new TileLoadError('errorTileFetch', 'Map images could not be loaded.');
        }
        blob = await response.blob();
        break;
      } catch (error) {
        tileSignal.throwIfAborted();
        if (error instanceof TileLoadError
          || (error instanceof DOMException && error.name === 'AbortError')) {
          throw error;
        }
        if (attempt < TILE_MAX_RETRIES) {
          const delayMs = TILE_BACKOFF_MS[attempt] ?? TILE_BACKOFF_MS[TILE_BACKOFF_MS.length - 1];
          await waitWithAbort(delayMs, tileSignal);
          continue;
        }
        throw new TileLoadError('errorTileFetch', 'Map images could not be loaded.');
      }
    }
    let image: ImageBitmap;
    try {
      image = await createImageBitmap(blob);
    } catch (error) {
      tileSignal.throwIfAborted();
      if (error instanceof DOMException && error.name === 'AbortError') throw error;
      throw new TileLoadError('errorTileDecode', 'Map tile image could not be decoded.');
    }
    if (tileSignal.aborted) { image.close(); tileSignal.throwIfAborted(); }
    return image;
  });
  const dispose = () => {
    signal?.removeEventListener('abort', dispose);
    tileCache?.dispose();
    vectorBackground?.dispose();
  };
  signal?.addEventListener('abort', dispose, { once: true });
  return {
    ...journey,
    vectorBackground, cartoLogo, dispose,
    mapAttribution: mapAttributionFor(basemap, vectorProvider),
    durationSeconds,
    overviewRouteSegments: overviewSegments,
    size,
    cameraTrack,
    overviewViewport: endingOverview,
    tiles: new Map(),
    tileCache,
  };
}

function pointAtProgress(journey: PreparedJourney, progress: number): { point: WorldPoint; completedIndex: number } {
  const position = worldPositionAtProgress(journey, progress);
  return { point: position.point, completedIndex: position.fromIndex };
}

function strokeRoute(
  context: CanvasRenderingContext2D,
  points: WorldPoint[],
  head: WorldPoint,
  viewport: Viewport,
  size: RenderSize,
  start = 0,
  end = points.length,
): void {
  if (start >= end) return;
  context.beginPath();
  for (let index = start; index < end; index += 1) {
    const point = points[index];
    const [x, y] = worldToCanvas(point, viewport, size);
    if (index === start) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  const [headX, headY] = worldToCanvas(head, viewport, size);
  context.lineTo(headX, headY);
  context.stroke();
}

/** Match Android's 2.5-second fading trail, bounded to 80..2000 km. */
export function trailWindowDistance(totalKm: number, durationSeconds: number): number {
  const journeySeconds = Math.max(1, durationSeconds - OUTRO_SECONDS);
  return Math.min(totalKm, Math.max(80, Math.min(2000, totalKm * 2.5 / journeySeconds)));
}

function strokeDistanceRange(
  context: CanvasRenderingContext2D, journey: PreparedJourney, viewport: Viewport,
  size: RenderSize, startKm: number, endKm: number,
): void {
  if (endKm <= startKm || journey.totalDistanceKm <= 0) return;
  const start = worldPositionAtProgress(journey, startKm / journey.totalDistanceKm);
  const end = worldPositionAtProgress(journey, endKm / journey.totalDistanceKm);
  context.beginPath();
  context.moveTo(...worldToCanvas(start.point, viewport, size));
  for (let index = start.fromIndex + 1; index <= end.fromIndex; index += 1) {
    context.lineTo(...worldToCanvas(journey.worldPoints[index], viewport, size));
  }
  context.lineTo(...worldToCanvas(end.point, viewport, size));
  context.stroke();
}

/**
 * The preview canvas is the display's pixel size capped at the format size, so it is
 * proportionally smaller than the prepared size instead of equal to it. An integer backing
 * store cannot hit the format ratio exactly; the widest drift over every reachable device
 * width is 0.20 percent and the analytic bound is 0.33 percent, while the closest pair of
 * format ratios, 1 and 0.5625, is 44 percent apart.
 */
export const ASPECT_EPSILON = 0.01;

/**
 * The preview never draws a short edge below this many device pixels: below it the integer
 * backing store drifts too far from the format ratio to stay inside ASPECT_EPSILON.
 */
export const MIN_PREVIEW_SHORT_EDGE = 240;

/**
 * The backing store for the animated preview: the display's real pixel size, capped at the
 * format size so the preview is never sharper than the video it previews, and floored so the
 * short edge keeps at least MIN_PREVIEW_SHORT_EDGE device pixels. A width that cannot be
 * measured and a device pixel ratio that is not a positive finite number both degrade to the
 * exact format size, which is always correct and only ever costs pixels.
 */
export function previewCanvasSize(
  format: RenderSize,
  cssWidth: number,
  devicePixelRatio: number,
): RenderSize {
  const ratio = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const deviceWidth = Number.isFinite(cssWidth) && cssWidth > 0 ? cssWidth * ratio : format.width;
  const minimumScale = Math.min(1, MIN_PREVIEW_SHORT_EDGE / Math.min(format.width, format.height));
  const scale = Math.min(1, 640 / Math.max(format.width, format.height), Math.max(minimumScale, deviceWidth / format.width));
  return {
    width: Math.round(format.width * scale),
    height: Math.round(format.height * scale),
  };
}

export function drawFrame(
  canvas: HTMLCanvasElement,
  journey: PreparedJourney,
  frame: TimelineFrame,
  text: OverlayText,
  background = true,
): void {
  const context = canvas.getContext('2d');
  if (!context) throw new AppError('errorCanvasUnavailable', 'Canvas rendering is unavailable.');
  const size: RenderSize = { width: canvas.width, height: canvas.height };
  // The preview draws the prepared journey on a proportionally smaller canvas, which is the
  // same picture under a uniform scale, so only the ratio has to match. Absolute size is no
  // longer checked here: the export path is held to the format size by createJourneyMp4.
  const preparedAspect = aspectOf(journey.size);
  if (Math.abs(aspectOf(size) - preparedAspect) > preparedAspect * ASPECT_EPSILON) {
    throw new AppError('errorAspectRatio', 'The prepared journey does not match the canvas aspect ratio.');
  }
  const scale = overlayScale(size);
  if (background) context.clearRect(0, 0, size.width, size.height);
  const journeyViewport = cameraViewportAt(journey.cameraTrack, frame.journeyProgress);
  // Use the same prepared size as the background pass so outro tiles and route overlays
  // share one viewport even when a caller draws at a proportionally smaller canvas size.
  const viewport = frame.outroProgress <= 0
    ? journeyViewport
    : blendViewport(
      journeyViewport,
      journey.overviewViewport,
      easeOutCubic(frame.outroProgress),
      journey.size,
    );
  if (background) drawMapBackground(canvas, viewport, journey.tiles);

  const current = pointAtProgress(journey, frame.journeyProgress);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  const activeAlpha = 1 - easeOutCubic(frame.outroProgress);
  context.save();
  context.globalAlpha = activeAlpha;
  const currentDistance = journey.totalDistanceKm * Math.max(0, Math.min(1, frame.journeyProgress));
  const trailStart = Math.max(0, currentDistance - trailWindowDistance(journey.totalDistanceKm, journey.durationSeconds ?? 15));
  const visibleTrail = currentDistance - trailStart;
  const oldEnd = trailStart + visibleTrail * 0.45;
  const middleEnd = trailStart + visibleTrail * 0.75;
  context.strokeStyle = 'rgba(233, 0, 100, 0.22)';
  context.lineWidth = TRAIL_WIDTH * scale;
  strokeDistanceRange(context, journey, viewport, size, trailStart, oldEnd);
  context.strokeStyle = 'rgba(233, 0, 100, 0.55)';
  strokeDistanceRange(context, journey, viewport, size, oldEnd, middleEnd);
  context.strokeStyle = '#e90064';
  context.lineWidth = RECENT_TRAIL_WIDTH * scale;
  strokeDistanceRange(context, journey, viewport, size, middleEnd, currentDistance);
  const [headX, headY] = worldToCanvas(current.point, viewport, size);

  context.shadowColor = 'rgba(36, 25, 29, 0.35)';
  context.shadowBlur = HEAD_SHADOW_BLUR * scale;
  context.fillStyle = '#24191d';
  context.beginPath();
  context.arc(headX, headY, HEAD_RADIUS * scale, 0, Math.PI * 2);
  context.fill();
  context.shadowBlur = 0;
  context.strokeStyle = '#e90064';
  context.lineWidth = HEAD_RING_WIDTH * scale;
  context.beginPath();
  context.arc(headX, headY, HEAD_RING_RADIUS * scale, 0, Math.PI * 2);
  context.stroke();
  context.restore();

  if (frame.outroProgress > 0) {
    context.save();
    context.globalAlpha = (190 / 255) * easeInOutCubic(frame.outroProgress);
    context.strokeStyle = '#e90064';
    context.lineWidth = OVERVIEW_TRAIL_WIDTH * scale;
    for (const segment of journey.overviewRouteSegments) {
      strokeRoute(
        context,
        segment,
        segment.at(-1) ?? current.point,
        viewport,
        size,
        0,
        segment.length - 1,
      );
    }
    context.restore();
  }

  const card = overlayCard(size);
  context.fillStyle = 'rgba(255, 248, 250, 0.86)';
  context.beginPath();
  context.roundRect(card.left, card.top, card.width, card.bottom - card.top, 24 * scale);
  context.fill();
  context.textAlign = 'center';
  context.fillStyle = '#24191d';
  context.font = `700 ${34 * scale}px -apple-system, BlinkMacSystemFont, sans-serif`;
  context.direction = detectTextDirection(text.title);
  context.fillText(text.title, card.centerX, 72 * scale, card.width - 36 * scale);
  context.direction = 'ltr';
  context.fillStyle = '#5c4b52';
  context.font = `${20 * scale}px -apple-system, BlinkMacSystemFont, sans-serif`;
  const distanceLabel = text.formatDistance(currentDistance);
  context.fillText(
    text.hideDates ? distanceLabel : `${text.periodLabel}${text.separator}${distanceLabel}`,
    card.centerX,
    108 * scale,
    card.width - 36 * scale,
  );

  context.textAlign = 'right';
  context.fillStyle = 'rgba(36, 25, 29, 0.78)';
  context.font = `${13 * scale}px -apple-system, BlinkMacSystemFont, sans-serif`;
  context.fillText(
    journey.mapAttribution ?? MAP_ATTRIBUTION,
    size.width - 12 * scale,
    size.height - 12 * scale,
  );
}

/** Loads and draws each tile before eviction. Encoding awaits the complete frame. */
export async function drawJourneyFrame(
  canvas: HTMLCanvasElement, journey: PreparedJourney, frame: TimelineFrame,
  text: OverlayText, signal?: AbortSignal,
): Promise<void> {
  if (journey.vectorBackground) {
    const current = cameraViewportAt(journey.cameraTrack, frame.journeyProgress);
    const view = frame.outroProgress <= 0 ? current : blendViewport(current, journey.overviewViewport, easeOutCubic(frame.outroProgress), journey.size);
    await journey.vectorBackground.draw(canvas, view, signal);
    drawFrame(canvas, journey, frame, text, false);
    const context = canvas.getContext('2d')!;
    if (journey.cartoLogo) {
      const width = Math.max(66, Math.min(canvas.width, canvas.height) * .15);
      const height = width * 64 / 164;
      context.fillStyle = 'rgba(255,255,255,.9)';
      context.fillRect(4,canvas.height-height-8,width+8,height+4);
      context.drawImage(journey.cartoLogo,8,canvas.height-height-6,width,height);
    }
    return;
  }
  if (!journey.tileCache) { drawFrame(canvas, journey, frame, text); return; }
  signal?.throwIfAborted();
  const context = canvas.getContext('2d');
  if (!context) throw new AppError('errorCanvasUnavailable', 'Canvas rendering is unavailable.');
  const view = cameraViewportAt(journey.cameraTrack, frame.journeyProgress);
  const viewport = frame.outroProgress <= 0 ? view
    : blendViewport(view, journey.overviewViewport, easeOutCubic(frame.outroProgress), journey.size);
  context.fillStyle = '#f2edf0';
  context.fillRect(0, 0, canvas.width, canvas.height);
  const count = 2 ** viewport.zoom;
  const coordinates: Array<{ x: number; y: number }> = [];
  for (let x = Math.floor(viewport.minX * count); x <= Math.floor(viewport.maxX * count); x += 1) {
    for (let y = Math.max(0, Math.floor(viewport.minY * count)); y <= Math.min(count - 1, Math.floor(viewport.maxY * count)); y += 1) {
      coordinates.push({ x, y });
    }
  }
  let failed = false;
  let index = 0;
  const draw = async (): Promise<void> => {
    while (!failed && index < coordinates.length) {
      signal?.throwIfAborted();
      const { x, y } = coordinates[index++];
      const key = tileKey({ zoom: viewport.zoom, x: ((x % count) + count) % count, y });
      const image = await journey.tileCache!.get(key);
      if (failed) return;
      signal?.throwIfAborted();
      const [left, top] = worldToCanvas({ x: x / count, y: y / count }, viewport, canvas);
      const width = canvas.width / count / (viewport.maxX - viewport.minX);
      const height = canvas.height / count / (viewport.maxY - viewport.minY);
      context.drawImage(image, left, top, width, height);
    }
  };
  try {
    await Promise.all([draw(), draw()]);
  } catch (error) {
    failed = true;
    journey.tileCache.dispose();
    throw error;
  }
  signal?.throwIfAborted();
  drawFrame(canvas, journey, frame, text, false);
}

export function releaseJourney(journey: PreparedJourney | null): void {
  if (journey?.dispose) journey.dispose();
  else {
    journey?.vectorBackground?.dispose();
    journey?.tileCache?.dispose();
  }
  journey?.tiles.clear();
}
