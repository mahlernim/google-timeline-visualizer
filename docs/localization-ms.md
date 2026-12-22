# Malay localization

The web Malay catalog uses the `ms` BCP 47 tag. CLDR defines one cardinal plural category for Malay, `other`.

In System mode, `formattingLocale()` preserves the reader's region: `ms`, `ms-MY`, and `ms-SG` format numbers with a period decimal separator and comma grouping (`1,234.5`), while `ms-BN` resolves to the same `ms` catalog and retains `ms-BN` formatting (`1.234,5`).

Do not map `ms` to Indonesian (`id`). Core platform and UI vocabulary differs substantially between Bahasa Melayu and Bahasa Indonesia.

## Terminology decisions

| English | Malay used | Reason |
| --- | --- | --- |
| Timeline | Garis Masa | Google Maps Malay Help calls the feature `Garis Masa`. |
| Settings | Tetapan | Standard Android and iOS Malay label. |
| Location services | Perkhidmatan lokasi | Matches the Android export path in the Malay Google Maps guide. |
| Export Timeline data | Eksport data Garis Masa | Official Google Maps menu wording. |
| Continue | Teruskan | Official Google Maps export step wording. |
| Location & Privacy / Personal content | Lokasi & Privasi / Kandungan peribadi | Matches the Google Maps iOS export instructions. |
| Files | Fail | Apple Malaysia documentation calls the app `Fail`. |
| Save to Files | Simpan ke Fail | Follows Apple Malaysia iOS share sheet wording (`ipha9ed5131c/ios`), matching the Vietnamese catalog's Apple-first convention. Note that Google Maps Malay Help says `Simpan pada Fail`. |
| Add to Home Screen | Tambah ke Skrin Utama | Apple Malaysia Safari wording. |
| Preview | Pratonton | Standard Bahasa Melayu UI term (distinct from Indonesian `Pratinjau`). |
| Download | Muat turun | Standard Bahasa Melayu UI term (distinct from Indonesian `Unduh`). |
| Share | Kongsi | Standard Bahasa Melayu UI term (distinct from Indonesian `Bagikan`). |
| GPS outlier filtering | Penapisan lonjakan GPS | Plain everyday wording instead of statistical jargon. |
| Tile coordinates | Koordinat petak peta | Clearer than literal tile translation. |
| Image map (compatibility) | Peta standard (keserasian) | Clear fallback option label in the web app. |
| Advertisement | Iklan | Standard Malay label for ads. |

The catalog retains `Timeline.json`, `location-history.json`, JSON, MP4, H.264, CARTO, OpenStreetMap, Google Maps, Safari, iPhone, Android, `semanticSegments`, `MB`, `km`, and `mi` unchanged because they are filenames, formats, product names, units, or schema fields.

## Sources

* [Apple Support Malaysia: share and save files on iPhone](https://support.apple.com/ms-my/guide/iphone/ipha9ed5131c/ios)
* [Google Maps Help, Malaysia: export Timeline data (iOS)](https://support.google.com/maps/answer/6258979?co=GENIE.Platform%3DiOS&hl=ms)
* [Google Maps Help, Malaysia: export Timeline data (Android)](https://support.google.com/maps/answer/6258979?co=GENIE.Platform%3DAndroid&hl=ms)
