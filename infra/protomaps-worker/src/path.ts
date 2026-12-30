export interface ParsedTilePath {
  ok: boolean;
  name: string;
  tile?: [number, number, number];
  ext: string;
}

const TILE_PATTERN =
  /^\/(?<NAME>[0-9a-zA-Z\-_]+)\/(?<Z>\d+)\/(?<X>\d+)\/(?<Y>\d+)\.(?<EXT>[a-z]+)$/;

const TILESET_PATTERN = /^\/(?<NAME>[0-9a-zA-Z\-_]+)\.json$/;

export function pmtilesPath(name: string, template?: string): string {
  if (template) {
    return template.replaceAll("{name}", name);
  }
  return `${name}.pmtiles`;
}

export function isValidTileCoordinate(z: number, x: number, y: number): boolean {
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) {
    return false;
  }
  if (z < 0 || z > 30 || x < 0 || y < 0) {
    return false;
  }
  const limit = 2 ** z;
  return x < limit && y < limit;
}

export function canonicalCacheUrl(url: URL): string {
  return `${url.origin}${url.pathname}`;
}

export function parseTilePath(pathname: string): ParsedTilePath {
  const tileMatch = pathname.match(TILE_PATTERN);
  if (tileMatch?.groups) {
    return {
      ok: true,
      name: tileMatch.groups.NAME,
      tile: [
        Number(tileMatch.groups.Z),
        Number(tileMatch.groups.X),
        Number(tileMatch.groups.Y),
      ],
      ext: tileMatch.groups.EXT,
    };
  }

  const tilesetMatch = pathname.match(TILESET_PATTERN);
  if (tilesetMatch?.groups) {
    return {
      ok: true,
      name: tilesetMatch.groups.NAME,
      ext: "json",
    };
  }

  return { ok: false, name: "", ext: "" };
}

export function parseCsvList(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

export function isArchiveAllowed(name: string, allowedCsv?: string): boolean {
  const allowed = parseCsvList(allowedCsv);
  if (allowed.length === 0) return true;
  return allowed.includes(name);
}

export interface OriginCheckResult {
  allowed: boolean;
  corsOrigin: string;
}

export function checkOriginAndReferer(
  originHeader: string | null,
  refererHeader: string | null,
  allowedOriginsCsv?: string,
  enforceOrigin = true,
): OriginCheckResult {
  const allowedOrigins = parseCsvList(allowedOriginsCsv);
  const allowAny = allowedOrigins.includes("*");

  if (originHeader) {
    if (allowAny) {
      return { allowed: true, corsOrigin: "*" };
    }
    if (allowedOrigins.includes(originHeader)) {
      return { allowed: true, corsOrigin: originHeader };
    }
    return { allowed: !enforceOrigin, corsOrigin: "" };
  }

  if (refererHeader && enforceOrigin && !allowAny && allowedOrigins.length > 0) {
    try {
      const refererOrigin = new URL(refererHeader).origin;
      if (!allowedOrigins.includes(refererOrigin)) {
        return { allowed: false, corsOrigin: "" };
      }
    } catch {
      return { allowed: false, corsOrigin: "" };
    }
  }

  return { allowed: true, corsOrigin: allowAny ? "*" : "" };
}
