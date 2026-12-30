import {
  Compression,
  EtagMismatch,
  PMTiles,
  type RangeResponse,
  ResolvedValueCache,
  type Source,
  TileType,
  tileTypeExt,
} from "pmtiles";
import {
  canonicalCacheUrl,
  checkOriginAndReferer,
  isArchiveAllowed,
  isValidTileCoordinate,
  parseTilePath,
  pmtilesPath,
} from "./path";

class KeyNotFoundError extends Error {}

async function nativeDecompress(
  buf: ArrayBuffer,
  compression: Compression,
): Promise<ArrayBuffer> {
  if (compression === Compression.None || compression === Compression.Unknown) {
    return buf;
  }
  if (compression === Compression.Gzip) {
    const stream = new Response(buf).body;
    const result = stream?.pipeThrough(new DecompressionStream("gzip"));
    return new Response(result).arrayBuffer();
  }
  throw new Error("Unsupported PMTiles compression method");
}

const ARCHIVE_CACHE = new ResolvedValueCache(25, undefined, nativeDecompress);

class R2Source implements Source {
  constructor(
    private readonly bucket: R2Bucket,
    private readonly archiveName: string,
    private readonly pathTemplate?: string,
  ) {}

  getKey(): string {
    return this.archiveName;
  }

  async getBytes(
    offset: number,
    length: number,
    _signal?: AbortSignal,
    etag?: string,
  ): Promise<RangeResponse> {
    const resp = await this.bucket.get(
      pmtilesPath(this.archiveName, this.pathTemplate),
      {
        range: { offset, length },
        onlyIf: etag ? { etagMatches: etag } : undefined,
      },
    );
    if (!resp) {
      throw new KeyNotFoundError("Archive not found");
    }

    const obj = resp as R2ObjectBody;
    if (!obj.body) {
      throw new EtagMismatch();
    }

    const data = await obj.arrayBuffer();
    return {
      data,
      etag: obj.etag,
      cacheControl: obj.httpMetadata?.cacheControl,
      expires: obj.httpMetadata?.cacheExpiry?.toISOString(),
    };
  }
}

const EXT_TO_TILE_TYPE: Record<string, TileType> = {
  mvt: TileType.Mvt,
  pbf: TileType.Mvt,
  png: TileType.Png,
  jpg: TileType.Jpeg,
  webp: TileType.Webp,
  avif: TileType.Avif,
};

function contentTypeForTile(tileType: TileType): string | null {
  switch (tileType) {
    case TileType.Mvt:
      return "application/x-protobuf";
    case TileType.Png:
      return "image/png";
    case TileType.Jpeg:
      return "image/jpeg";
    case TileType.Webp:
      return "image/webp";
    case TileType.Avif:
      return "image/avif";
    default:
      return null;
  }
}

function withCorsHeaders(headers: Headers, corsOrigin: string): Headers {
  const out = new Headers(headers);
  if (corsOrigin) {
    out.set("Access-Control-Allow-Origin", corsOrigin);
  }
  out.set("Vary", "Origin");
  return out;
}

export default {
  async fetch(
    request: Request,
    env: Env,
    ctx: ExecutionContext,
  ): Promise<Response> {
    const method = request.method.toUpperCase();
    const enforceOrigin = String(env.ENFORCE_ORIGIN) !== "false";
    const originCheck = checkOriginAndReferer(
      request.headers.get("Origin"),
      request.headers.get("Referer"),
      env.ALLOWED_ORIGINS,
      enforceOrigin,
    );

    if (method === "OPTIONS") {
      if (!originCheck.allowed) {
        return new Response("Forbidden", { status: 403 });
      }
      const preflightHeaders = withCorsHeaders(
        new Headers({
          "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
          "Access-Control-Allow-Headers": "Accept, Content-Type",
          "Access-Control-Max-Age": "86400",
        }),
        originCheck.corsOrigin,
      );
      return new Response(null, { status: 204, headers: preflightHeaders });
    }

    if (method !== "GET" && method !== "HEAD") {
      return new Response(null, {
        status: 405,
        headers: { Allow: "GET, HEAD, OPTIONS" },
      });
    }

    if (!originCheck.allowed) {
      return new Response("Forbidden", { status: 403 });
    }

    const url = new URL(request.url);
    const parsed = parseTilePath(url.pathname);
    if (!parsed.ok || !isArchiveAllowed(parsed.name, env.ALLOWED_ARCHIVES)) {
      return new Response("Not Found", { status: 404 });
    }

    if (parsed.tile && !isValidTileCoordinate(...parsed.tile)) {
      const notFoundHeaders = withCorsHeaders(
        new Headers({ "Cache-Control": "public, max-age=60" }),
        originCheck.corsOrigin,
      );
      return new Response(null, { status: 404, headers: notFoundHeaders });
    }

    const cache = caches.default;
    const cacheKey = new Request(canonicalCacheUrl(url), { method: "GET" });
    const cached = await cache.match(cacheKey);
    if (cached) {
      const respHeaders = withCorsHeaders(cached.headers, originCheck.corsOrigin);
      return new Response(method === "HEAD" ? null : cached.body, {
        headers: respHeaders,
        status: cached.status,
      });
    }

    const cacheControl = env.CACHE_CONTROL || "public, max-age=86400";
    const cacheableResponse = (
      body: ArrayBuffer | string | undefined,
      baseHeaders: Headers,
      status: number,
    ): Response => {
      baseHeaders.set("Cache-Control", cacheControl);
      const toCache = new Response(body, { headers: baseHeaders, status });
      ctx.waitUntil(cache.put(cacheKey, toCache));

      const respHeaders = withCorsHeaders(baseHeaders, originCheck.corsOrigin);
      return new Response(method === "HEAD" ? null : body, {
        headers: respHeaders,
        status,
      });
    };

    const cacheableHeaders = new Headers();
    const source = new R2Source(env.BUCKET, parsed.name);
    const archive = new PMTiles(source, ARCHIVE_CACHE, nativeDecompress);

    try {
      const header = await archive.getHeader();

      if (!parsed.tile) {
        cacheableHeaders.set("Content-Type", "application/json");
        const tileJson = await archive.getTileJson(
          `https://${env.PUBLIC_HOSTNAME || url.hostname}/${parsed.name}`,
        );
        return cacheableResponse(JSON.stringify(tileJson), cacheableHeaders, 200);
      }

      const [z, x, y] = parsed.tile;
      if (z < header.minZoom || z > header.maxZoom) {
        const notFoundHeaders = withCorsHeaders(
          new Headers({ "Cache-Control": "public, max-age=60" }),
          originCheck.corsOrigin,
        );
        return new Response(null, { status: 404, headers: notFoundHeaders });
      }

      const expectedType = EXT_TO_TILE_TYPE[parsed.ext];
      if (
        header.tileType !== expectedType &&
        tileTypeExt(header.tileType) !== ""
      ) {
        const badReqHeaders = withCorsHeaders(
          new Headers({ "Cache-Control": "public, max-age=60" }),
          originCheck.corsOrigin,
        );
        return new Response(
          method === "HEAD"
            ? null
            : `Bad request: requested .${parsed.ext} but archive has type ${tileTypeExt(header.tileType)}`,
          { status: 400, headers: badReqHeaders },
        );
      }

      const tileData = await archive.getZxy(z, x, y);
      const contentType = contentTypeForTile(header.tileType);
      if (contentType) {
        cacheableHeaders.set("Content-Type", contentType);
      }

      if (tileData) {
        return cacheableResponse(tileData.data, cacheableHeaders, 200);
      }
      return cacheableResponse(undefined, cacheableHeaders, 204);
    } catch (error) {
      if (error instanceof KeyNotFoundError) {
        const notFoundHeaders = withCorsHeaders(
          new Headers({ "Cache-Control": "no-store" }),
          originCheck.corsOrigin,
        );
        return new Response(
          method === "HEAD" ? null : "Archive not found",
          { status: 404, headers: notFoundHeaders },
        );
      }
      console.error(
        JSON.stringify({
          event: "tile_serve_error",
          archive: parsed.name,
          zoom: parsed.tile ? parsed.tile[0] : null,
          message: error instanceof Error ? error.message : String(error),
        }),
      );
      return new Response("Internal Server Error", { status: 500 });
    }
  },
} satisfies ExportedHandler<Env>;
