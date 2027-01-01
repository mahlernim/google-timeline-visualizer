## Install or use Timeline Visualizer

- **Android:** [Install from Google Play](https://play.google.com/store/apps/details?id=dev.mahlernim.timelinevisualizer)
- **iPhone, iPad, or computer:** [Open the web app](https://ahn-lab.org/google-timeline-visualizer/). No installation is required.

# Timeline Visualizer 3.2.2

- Switches default Android vector maps to the developer's Protomaps map server hosted on Cloudflare (`tiles.ahn-lab.org` and `map-assets.ahn-lab.org`).
- Shows a one-time updated map notice to existing users before loading maps, retrying a failed export, or resuming an interrupted export with the new server.
- Keeps CARTO raster tiles as an optional image-map fallback when Vector map is turned off in Settings.
- Automatically sets map attribution (`© OpenStreetMap contributors © Protomaps` or `© OpenStreetMap contributors © CARTO`) from the selected map mode and updates the local vector tile cache on upgrade.
- Updates the localized privacy policies, READMEs, and Google Play store materials to match the new default map provider.
