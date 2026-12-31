# Timeline Visualizer web app privacy

[Bahasa Indonesia](privacy-web.id.md) · [Bahasa Melayu](privacy-web.ms.md)

**Effective date:** December 31, 2026

**Developer:** MahlerLab

**Contact:** [mahlerlabdiy@gmail.com](mailto:mahlerlabdiy@gmail.com)

Timeline Visualizer processes sensitive location history locally in the browser.

## Timeline data

The web app reads only the `Timeline.json` file that you explicitly select. The
file, route coordinates, selected dates, title, video frames, and generated MP4
are not uploaded to the developer or to an application server. Video processing
and MP4 creation happen in the browser tab.

The web app does not request a Google account, device location, contacts, photos,
advertising identifier, or broad file permission.

## Hosting and aggregate traffic analytics

The public site is hosted with GitHub Pages and served through Cloudflare. Normal
web requests expose standard network information such as the IP address, user
agent, requested page, and request timing to those hosting providers.

The hosted site uses Cloudflare Web Analytics and Google Analytics 4 to measure
aggregate site traffic and workflow events. Google Analytics 4 is configured
with Google Signals and ad personalization signals disabled, a dedicated cookie
prefix (`tlv`), and query strings stripped from reported page URLs and
referrers. The web app also sends workflow events that contain no Timeline data
or personal details, linked to a random browser identifier stored in the `tlv`
cookie (such as workflow step transitions, button clicks, coarse file-size
buckets, selected export dimensions, and enumerated compatibility or error
codes). Timeline file names, file contents, route coordinates, selected dates,
titles, video frames, raw error messages, and generated media are never sent to
analytics. You can opt out by restricting cookies in your browser settings or
using the
[Google Analytics Opt-out Browser Add-on](https://tools.google.com/dlpage/gaoptout).

## Map requests

After you accept the map privacy notice, the web app requests self-hosted
OpenStreetMap/Protomaps vector map tiles and static map assets (fonts and
sprites) from the developer's Cloudflare Workers and R2 endpoints
(`tiles.ahn-lab.org` and `map-assets.ahn-lab.org`) by default. Those requests
contain zoom, x, and y tile identifiers (or static asset paths) plus normal
network information such as the IP address and user agent. Tile identifiers
correspond to geographic areas in the selected journey and may reveal those
areas to those endpoints. Worker invocation logs and traces are disabled on
`tiles.ahn-lab.org` so request URLs containing tile coordinates are not stored
in Cloudflare Workers observability logs, and error diagnostics omit tile `x`
and `y` coordinates. Standard Cloudflare edge routing and security protections
still apply under Cloudflare's Privacy Policy.

CARTO is used when you select image maps as a compatibility option, if the
vector map fails to load during preview or export (the web app switches to CARTO
image map tiles once automatically and displays a notice), or when you
explicitly request CARTO with `?basemap=carto`. Those requests include tile
identifiers (and, for CARTO vector mode, style, font, and symbol resources) plus
normal network information such as the IP address and user agent, and may reveal
geographic areas in the selected journey to CARTO. Under CARTO's current
Basemap Terms, CARTO processes request information on the developer's behalf,
truncates IP addresses when requests arrive, and stores the resulting request
logs in the United States for 30 days. CARTO may also process this information
under its privacy notice and data-processing agreement.

The web app never sends the Timeline JSON, a complete route list, titles, video
frames, or generated videos to Protomaps/Cloudflare or CARTO. You can load and
inspect a Timeline file without accepting the notice or requesting map tiles.

## Advertising status and consent

The web landing page and web app display manual Google AdSense advertisements in
clearly labeled advertisement slots. Auto ads are not enabled.

The site uses a Google-certified consent management platform (CMP) where
required, including for visitors in the EEA, UK, and Switzerland. The consent
message explains advertising cookies or local storage, personalized and
non-personalized advertising choices, and how to withdraw or change a choice.
Declining advertising consent does not prevent use of the video creation
workflow.

When advertising is served, Google and its advertising partners may receive
normal web request information such as an IP address, user agent, page URL, and
consent signals. They may use cookies or local storage for advertising,
frequency limits, fraud prevention, and measurement according to the user's
consent and applicable law. The application never adds Timeline file contents,
route coordinates, selected dates, titles, video frames, or generated media to
advertising requests.

Users can review or change personalized advertising choices through
[Google's My Ad Center](https://myadcenter.google.com/) and through the consent
controls displayed on the site.

## Browser storage

Selected Timeline data remains in the current browser page. In browsers that
support the Origin Private File System (OPFS), the web app may write the
generated MP4 to a temporary local OPFS file so preview, download, and sharing
do not need to keep the entire video in page memory. That temporary file stays
only on your device while the result is available for preview, download, or
sharing. It is deleted when replaced, and the web app attempts to delete idle
files when the page closes. Because browser teardown can interrupt cleanup and
active downloads or shares are left intact, any leftover files are removed on
the next visit. In other browsers, the generated MP4 stays in page memory
until replaced or closed.

The service worker may cache static application files so the interface can load
reliably. It does not cache the selected Timeline JSON or generated MP4. Closing
or reloading the page clears the active Timeline data. The web app also uses
browser `localStorage` to remember lightweight interface preferences (such as
selected language and distance unit) and a random 0-99 number
(`timeline-visualizer.vector-provider-bucket`) used during partial or phased
map rollouts to keep provider assignments consistent across visits. Those stored values contain no Timeline
data or personal details. Browser site settings can be used to remove cached
application files and local storage.

The renderer keeps map resources and a reusable background image in page memory
while preparing or rendering a journey, then releases them when the work finishes
or is cancelled. The application service worker does not store CARTO or Protomaps map resources.
The browser may cache network responses according to the provider's HTTP headers.

## Third parties

- [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
- [Cloudflare Privacy Policy](https://www.cloudflare.com/privacypolicy/)
- [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/)
- [CARTO Privacy Notice](https://carto.com/privacy/)
- [CARTO Basemap Terms](https://carto.com/legal/basemap-terms/)
- [OpenStreetMap Privacy Policy](https://osmfoundation.org/wiki/Privacy_Policy)
- [Google Advertising Policies and Terms](https://policies.google.com/technologies/ads)
- [Google Privacy Policy](https://policies.google.com/privacy)
