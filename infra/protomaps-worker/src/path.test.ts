import { describe, expect, it } from "vitest";
import {
  checkOriginAndReferer,
  isArchiveAllowed,
  parseTilePath,
  pmtilesPath,
} from "./path";

describe("parseTilePath", () => {
  it("parses valid TileJSON and MVT paths", () => {
    expect(parseTilePath("/planet-z13.json")).toEqual({
      ok: true,
      name: "planet-z13",
      ext: "json",
    });
    expect(parseTilePath("/planet-z13/6/41/27.mvt")).toEqual({
      ok: true,
      name: "planet-z13",
      tile: [6, 41, 27],
      ext: "mvt",
    });
  });

  it("rejects traversal and malformed paths", () => {
    expect(parseTilePath("/../secret.json").ok).toBe(false);
    expect(parseTilePath("/planet-z13/6/41.mvt").ok).toBe(false);
    expect(parseTilePath("/").ok).toBe(false);
  });
});

describe("pmtilesPath and archive allowlist", () => {
  it("maps archive names to .pmtiles keys", () => {
    expect(pmtilesPath("planet-z13")).toBe("planet-z13.pmtiles");
    expect(pmtilesPath("planet-z13", "v1/{name}.pmtiles")).toBe(
      "v1/planet-z13.pmtiles",
    );
  });

  it("enforces ALLOWED_ARCHIVES", () => {
    expect(isArchiveAllowed("planet-z13", "planet-z13,planet-z14")).toBe(true);
    expect(isArchiveAllowed("other", "planet-z13")).toBe(false);
  });
});

describe("checkOriginAndReferer", () => {
  const allowed = "https://ahn-lab.org,http://localhost:5173";

  it("allows configured origins and echoes the matching CORS origin", () => {
    expect(
      checkOriginAndReferer("https://ahn-lab.org", null, allowed, true),
    ).toEqual({
      allowed: true,
      corsOrigin: "https://ahn-lab.org",
    });
  });

  it("blocks disallowed browser origins when enforced", () => {
    expect(
      checkOriginAndReferer("https://evil.example", null, allowed, true),
    ).toEqual({
      allowed: false,
      corsOrigin: "",
    });
  });

  it("blocks disallowed third-party referers when Origin is absent", () => {
    expect(
      checkOriginAndReferer(null, "https://evil.example/page", allowed, true),
    ).toEqual({
      allowed: false,
      corsOrigin: "",
    });
    expect(
      checkOriginAndReferer(
        null,
        "https://ahn-lab.org/google-timeline-visualizer/app/",
        allowed,
        true,
      ),
    ).toEqual({
      allowed: true,
      corsOrigin: "",
    });
  });

  it("allows direct non-browser healthchecks without Origin or Referer", () => {
    expect(checkOriginAndReferer(null, null, allowed, true)).toEqual({
      allowed: true,
      corsOrigin: "",
    });
  });
});
