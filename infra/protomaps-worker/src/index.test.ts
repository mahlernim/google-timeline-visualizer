import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import worker from "./index";

function createMockCache() {
  const store = new Map<string, Response>();
  return {
    store,
    match: vi.fn(async (req: Request | string) => {
      const key = typeof req === "string" ? req : req.url;
      const hit = store.get(key);
      return hit ? hit.clone() : undefined;
    }),
    put: vi.fn(async (req: Request | string, resp: Response) => {
      const key = typeof req === "string" ? req : req.url;
      store.set(key, resp.clone());
    }),
  };
}

function createEnv(bucket: Partial<R2Bucket>): Env {
  return {
    BUCKET: bucket as R2Bucket,
    ALLOWED_ORIGINS: "https://ahn-lab.org,http://localhost:5173,http://127.0.0.1:5173",
    ALLOWED_ARCHIVES: "planet-z13",
    CACHE_CONTROL: "public, max-age=2592000, immutable",
    PUBLIC_HOSTNAME: "tiles.ahn-lab.org",
    ENFORCE_ORIGIN: "true",
  };
}

function createCtx() {
  const pending: Promise<unknown>[] = [];
  return {
    pending,
    ctx: {
      waitUntil: (promise: Promise<unknown>) => {
        pending.push(promise);
      },
      passThroughOnException: () => {},
    } as unknown as ExecutionContext,
  };
}

describe("tile worker handler", () => {
  let mockCache: ReturnType<typeof createMockCache>;

  beforeEach(() => {
    mockCache = createMockCache();
    vi.stubGlobal("caches", { default: mockCache });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("normalizes query strings out of the edge cache key", async () => {
    const cachedBody = new Uint8Array([1, 2, 3]).buffer;
    mockCache.store.set(
      "https://tiles.ahn-lab.org/planet-z13/6/41/27.mvt",
      new Response(cachedBody, {
        status: 200,
        headers: {
          "Content-Type": "application/x-protobuf",
          "Cache-Control": "public, max-age=2592000, immutable",
        },
      }),
    );
    const get = vi.fn();
    const env = createEnv({ get });
    const { ctx } = createCtx();

    const r1 = await worker.fetch(
      new Request("https://tiles.ahn-lab.org/planet-z13/6/41/27.mvt?x=1", {
        headers: { Origin: "https://ahn-lab.org" },
      }),
      env,
      ctx,
    );
    const r2 = await worker.fetch(
      new Request("https://tiles.ahn-lab.org/planet-z13/6/41/27.mvt?x=2", {
        headers: { Origin: "https://ahn-lab.org" },
      }),
      env,
      ctx,
    );

    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.headers.get("Access-Control-Allow-Origin")).toBe("https://ahn-lab.org");
    expect(get).not.toHaveBeenCalled();
    expect(mockCache.match).toHaveBeenCalledTimes(2);
    expect((mockCache.match.mock.calls[0][0] as Request).url).toBe(
      "https://tiles.ahn-lab.org/planet-z13/6/41/27.mvt",
    );
    expect((mockCache.match.mock.calls[1][0] as Request).url).toBe(
      "https://tiles.ahn-lab.org/planet-z13/6/41/27.mvt",
    );
  });

  it("returns 404 (never 500) for out-of-range x/y tile coordinates", async () => {
    const get = vi.fn();
    const env = createEnv({ get });
    const { ctx } = createCtx();

    const resp = await worker.fetch(
      new Request("https://tiles.ahn-lab.org/planet-z13/3/9/0.mvt", {
        headers: { Origin: "https://ahn-lab.org" },
      }),
      env,
      ctx,
    );

    expect(resp.status).toBe(404);
    expect(resp.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(get).not.toHaveBeenCalled();
  });

  it("returns 404 with no-store and skips edge cache when archive is missing", async () => {
    const get = vi.fn(async () => null);
    const env = createEnv({ get });
    const { ctx } = createCtx();

    const resp = await worker.fetch(
      new Request("https://tiles.ahn-lab.org/planet-z13.json", {
        headers: { Origin: "https://ahn-lab.org" },
      }),
      env,
      ctx,
    );

    expect(resp.status).toBe(404);
    expect(resp.headers.get("Cache-Control")).toBe("no-store");
    expect(mockCache.put).not.toHaveBeenCalled();
  });

  it("logs only zoom level (never x/y coordinates) on unexpected R2 errors", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const get = vi.fn(async () => {
      throw new Error("boom");
    });
    const env = createEnv({ get });
    const { ctx } = createCtx();

    const resp = await worker.fetch(
      new Request("https://tiles.ahn-lab.org/planet-z13/6/41/27.mvt", {
        headers: { Origin: "https://ahn-lab.org" },
      }),
      env,
      ctx,
    );

    expect(resp.status).toBe(500);
    expect(errorSpy).toHaveBeenCalledOnce();
    const logged = JSON.parse(String(errorSpy.mock.calls[0][0]));
    expect(logged).toEqual({
      event: "tile_serve_error",
      archive: "planet-z13",
      zoom: 6,
      message: "boom",
    });
    expect(JSON.stringify(logged)).not.toContain("41");
    expect(JSON.stringify(logged)).not.toContain("27");
  });
});
