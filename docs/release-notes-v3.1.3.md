## Install or use Timeline Visualizer

- **Android:** [Install from Google Play](https://play.google.com/store/apps/details?id=dev.mahlernim.timelinevisualizer)
- **iPhone, iPad, or computer:** [Open the web app](https://ahn-lab.org/google-timeline-visualizer/). No installation is required.

# Timeline Visualizer 3.1.3

- Android keeps GPS points where simplified routes have no summary and refreshes routes when new locations just across a date boundary affect them.
- Importing older records takes fewer comparisons. The app also tells you if records were saved but the screen could not refresh.
- The web app skips blank coordinates and accuracy values and reads out-of-order GPS exports at most twice during extraction.
- The Python CLI filters overlapping paths correctly when some timestamps lack a time zone.
