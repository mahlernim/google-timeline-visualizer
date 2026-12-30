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
- Update `ALLOWED_ARCHIVES` in `wrangler.jsonc` when introducing a new `.pmtiles` archive file (for example, `planet-z14`).
- Run `pnpm types` after changing any binding or variable in `wrangler.jsonc`.
