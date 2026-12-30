# Protomaps R2 Tile Worker (`tiles.ahn-lab.org`)

Cloudflare Worker serving vector tiles and TileJSON from a private Cloudflare R2 bucket (`timeline-visualizer-tiles`) using `pmtiles`.

## Commands

```powershell
pnpm install
pnpm types
pnpm typecheck
pnpm test
pnpm deploy:dry-run
pnpm deploy
```

## Notes

- `workers_dev` is disabled so all requests pass through the `tiles.ahn-lab.org` Custom Domain edge cache.
- Never overwrite an existing `.pmtiles` object in place because responses are cached `immutable` for 30 days; upload a new dated filename (for example, `planet-z13-202701.pmtiles`) and add it to `ALLOWED_ARCHIVES` in `wrangler.jsonc`.
- Production `ALLOWED_ORIGINS` allows only `https://ahn-lab.org`. For local browser testing against a dev Worker, override `ALLOWED_ORIGINS` locally in `.dev.vars`.
- Run `pnpm types` after changing any binding or variable in `wrangler.jsonc`.
