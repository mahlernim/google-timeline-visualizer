# Indonesian localization

The Indonesian catalog uses the `values-in` Android legacy qualifier and `id-ID` for the Google Play listing. Indonesian has one Android plural quantity here, `other`.

## Terminology decisions

| English | Indonesian used | Reason |
| --- | --- | --- |
| Timeline | Linimasa | Google Maps Indonesian Help calls the feature `Linimasa`. |
| Location services | Layanan lokasi | Matches the Android export path in the Indonesian Google Maps guide. |
| Export Timeline data | Ekspor data Linimasa | Official Google Maps menu wording. |
| Files | File | Apple Indonesian documentation calls the app `File`. |
| Save to Files | Simpan ke File | Used for the iPhone export instruction. |
| GPS outlier filtering | Filter lonjakan GPS | Plain everyday wording instead of statistical `pencilan`. |
| Noise / noisy (location) | Gangguan lokasi / kurang akurat | Avoids signal-engineering jargon (`derau` / `berderau`) for general users. |
| Tile coordinates | Koordinat petak peta | Clearer than literal `koordinat ubin`. |
| Image map (compatibility) | Peta standar (kompatibilitas) | Clearer fallback option label in the web app. |
| Advertisement | Iklan | Standard Indonesian label for ads. |

The catalog retains `Timeline.json`, `location-history.json`, JSON, MP4, CARTO, and `semanticSegments` unchanged because they are filenames, formats, service names, or schema fields.

## Sources

* [Google Maps Help, Indonesia: export Timeline data](https://support.google.com/maps/answer/14169818?hl=id)
* [Google Maps Help, Indonesia: Timeline privacy](https://support.google.com/maps/answer/10077010?hl=id)
* [Apple Support Indonesia: manage files and folders on iPhone](https://support.apple.com/id-id/guide/iphone/iphc61044c11/ios)
