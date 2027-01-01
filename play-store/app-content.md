# Play Console app content

Use these answers as the submission baseline and verify them against the final
Play bundle before submitting.

## Basic declarations

- App category: **Video Players & Editors**
- Contains ads: **No**
- App access: **All functionality is available without an account or login**
- Target audience: **18 and over**
- News app: **No**
- Government app: **No**
- Financial features: **No**
- Health features: **No**
- Account creation: **No**; an account-deletion flow is not applicable

## Data safety

The Timeline file, Journey, user-entered name and title, Videos index,
thumbnails, and MP4 videos are processed only on the device. Do not declare those
items as collected solely because the app accesses them locally.

For a conservative declaration, include the following map-tile traffic:

- **Default vector maps:** served by the developer's Protomaps map server hosted
  on Cloudflare (`tiles.ahn-lab.org` and `map-assets.ahn-lab.org`). Request URLs
  containing tile coordinates are not stored in Cloudflare Workers observability
  logs, and error diagnostics omit tile `x` and `y` coordinates. Standard
  Cloudflare edge routing and security protections still apply under
  Cloudflare's Privacy Policy.
- **Optional image maps (when Vector map is turned off):** raster tiles are
  requested from CARTO and include the app package name and signing certificate
  fingerprint to authenticate the Android key. Under CARTO's current Basemap
  Terms, CARTO truncates IP addresses when requests arrive and stores request
  logs in the United States for 30 days.

| Data type | Handling | Purpose | Required? | Notes |
| --- | --- | --- | --- | --- |
| Precise location | Collected and shared | App functionality | Required | Tile coordinates can identify areas smaller than 3 km². Default vector tiles go to the developer's Cloudflare-hosted map server; optional image-map tiles go to CARTO. The app asks before loading maps, and cancelling stops the Timeline from loading. "Shared" is declared conservatively because optional image maps send requests to CARTO. |
| Device or other identifiers | Collected and shared | App functionality, fraud prevention/security | Required | Standard HTTPS requests expose an IP address and user agent to the developer's Cloudflare-hosted map server (default vector maps) or CARTO (optional image maps). |

- Data is encrypted in transit: **Yes**
- Users can request deletion from the developer: **No** (no user accounts or server-side user profiles are created). The developer does not store Timeline files or route lists, and tile coordinates are excluded from Workers observability logs. Limited request metadata may be processed by Cloudflare for routing, analytics, and security. Local app data (Travel Journal, presets, cache) can be deleted in Android app settings or by uninstalling the app. For optional image maps, CARTO's 30-day truncated-IP request logs are governed by CARTO's privacy notice and Basemap Terms.
- Data is processed ephemerally: **No** for both data types, while optional image maps remain enabled and CARTO retains truncated-IP request logs for 30 days (and standard Cloudflare routing, analytics, and security processing applies to default vector map requests).

The final answers must remain consistent with `docs/privacy.md`, the v2
first-load/upgrade disclosure, the 12 store listings, and current Cloudflare
and CARTO privacy practices.

## Content rating

Complete the IARC questionnaire accurately. The app contains no violence, sexual
content, gambling, controlled substances, user interaction, or unrestricted web
browsing. It opens only the privacy policy, project page, update destination, and
the phone's Location settings through explicit buttons.

## Foreground service and notifications

- Foreground service type: **Media processing** on Android 15 and newer;
  **Data sync** is the compatibility type on older Android versions for the same
  user-requested local file-processing task
- Purpose: encode the user-requested Timeline animation into an MP4 after the app
  is no longer visible or the screen is off
- User initiation: the service starts only after the user selects **Create video**.
  Android 10 and later create a pending MediaStore item automatically. Android 8
  and 9 use the system Save As picker.
- User awareness and control: the ongoing notification shows progress and a
  **Cancel** action; the completed notification offers **Watch** and **Share**
- `POST_NOTIFICATIONS`: requested on Android 13 and newer only to show progress
  and completion alerts in the notification drawer; video creation still works
  if the user declines

## Reviewer instructions

Timeline Visualizer does not require login. To test it, open **New video**, select **Choose file**,
**accept** the map privacy disclosure (cancelling stops the Timeline from loading), and choose a compatible Timeline JSON.
To test the optional CARTO image-map fallback, open **Settings** and turn off **Vector map**.
The repository includes a synthetic sample file with no real user's location history:
`https://raw.githubusercontent.com/mahlernim/google-timeline-visualizer/main/test-fixtures/seoul-bohol-sample.json`
