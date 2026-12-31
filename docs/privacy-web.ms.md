# Privasi aplikasi web Timeline Visualizer

[English](privacy-web.md) · [Bahasa Indonesia](privacy-web.id.md)

**Tarikh kuat kuasa:** 31 Disember 2026

**Pembangun:** MahlerLab

**Hubungi:** [mahlerlabdiy@gmail.com](mailto:mahlerlabdiy@gmail.com)

Timeline Visualizer memproses sejarah lokasi yang sensitif secara setempat dalam pelayar.

## Data Garis Masa

Aplikasi web hanya membaca fail `Timeline.json` yang anda pilih secara eksplisit. Fail, koordinat laluan, tarikh yang dipilih, tajuk, bingkai video dan MP4 yang dijana tidak dimuat naik kepada pembangun atau pelayan aplikasi. Pemprosesan video dan penciptaan MP4 berlaku dalam tab pelayar.

Aplikasi web tidak meminta akaun Google, lokasi peranti, kenalan, foto, pengecam pengiklanan atau kebenaran fail luas.

## Pengehosan dan analitik trafik agregat

Laman awam dihoskan dengan GitHub Pages dan disiarkan melalui Cloudflare. Permintaan web biasa mendedahkan maklumat rangkaian standard seperti alamat IP, ejen pengguna, halaman yang diminta dan masa permintaan kepada penyedia pengehosan tersebut.

Laman yang dihoskan menggunakan Cloudflare Web Analytics dan Google Analytics 4 untuk mengukur trafik laman agregat dan peristiwa aliran kerja. Google Analytics 4 dikonfigurasikan dengan Google Signals dan isyarat pemperibadian iklan dimatikan, awalan kuki khusus (`tlv`), serta rentetan kueri dilucutkan daripada URL halaman dan perujuk yang dilaporkan. Aplikasi web juga menghantar peristiwa aliran kerja yang tidak mengandungi data Garis Masa atau butiran peribadi, yang dipautkan kepada pengecam pelayar rawak yang disimpan dalam kuki `tlv` (seperti peralihan langkah aliran kerja, klik butang, julat saiz fail kasar, dimensi eksport yang dipilih serta kod keserasian atau ralat yang disenaraikan). Nama fail Garis Masa, kandungan fail, koordinat laluan, tarikh yang dipilih, tajuk, bingkai video, mesej ralat mentah dan media yang dijana tidak pernah dihantar ke analitik. Anda boleh memilih keluar dengan mengehadkan kuki dalam tetapan pelayar anda atau menggunakan [Alat Tambah Pelayar Pilih Keluar Google Analytics](https://tools.google.com/dlpage/gaoptout).

## Permintaan peta

Selepas anda menerima notis privasi peta, aplikasi web secara lalai meminta petak peta vektor OpenStreetMap/Protomaps yang dihoskan sendiri dan aset peta statik (fon dan sprite) daripada titik akhir Cloudflare Workers dan R2 milik pembangun (`tiles.ahn-lab.org` dan `map-assets.ahn-lab.org`). Permintaan tersebut mengandungi pengecam petak zoom, x dan y (atau laluan aset statik) ditambah maklumat rangkaian biasa seperti alamat IP dan ejen pengguna. Pengecam petak peta sepadan dengan kawasan geografi dalam perjalanan yang dipilih dan mungkin mendedahkan kawasan tersebut kepada titik akhir berkenaan. Log pemanggilan (invocation logs) dan surih (traces) Worker dimatikan pada `tiles.ahn-lab.org` supaya URL permintaan yang mengandungi koordinat petak tidak disimpan dalam log kebolehcerapan Cloudflare Workers, dan diagnostik ralat tidak menyertakan koordinat petak `x` atau `y`. Penghalaan pinggir dan perlindungan keselamatan standard Cloudflare masih terpakai di bawah Dasar Privasi Cloudflare.

CARTO digunakan apabila anda memilih peta imej sebagai pilihan keserasian, jika peta vektor gagal dimuatkan semasa pratonton atau eksport (aplikasi web beralih sekali secara automatik kepada petak peta imej CARTO dan memaparkan notis), atau apabila anda secara eksplisit meminta CARTO dengan `?basemap=carto`. Permintaan tersebut merangkumi pengecam petak (serta sumber gaya, fon dan simbol bagi mod vektor CARTO) ditambah maklumat rangkaian biasa seperti alamat IP dan ejen pengguna, dan mungkin mendedahkan kawasan geografi dalam perjalanan yang dipilih kepada CARTO. Di bawah Terma Peta Asas CARTO semasa, CARTO memproses maklumat permintaan bagi pihak pembangun, memotong alamat IP apabila permintaan tiba dan menyimpan log permintaan yang terhasil di Amerika Syarikat selama 30 hari. CARTO juga boleh memproses maklumat ini di bawah notis privasi dan perjanjian pemprosesan datanya.

Aplikasi web tidak pernah menghantar JSON Garis Masa, senarai laluan lengkap, tajuk, bingkai video atau video yang dijana kepada Protomaps/Cloudflare atau CARTO. Anda boleh memuatkan dan memeriksa fail Garis Masa tanpa menerima notis atau meminta petak peta.

## Status iklan dan persetujuan

Halaman pendaratan web dan aplikasi web memaparkan iklan manual Google AdSense dalam slot iklan yang dilabelkan dengan jelas. Iklan automatik tidak didayakan.

Laman ini menggunakan platform pengurusan persetujuan (CMP) yang diperakui Google apabila diperlukan, termasuk untuk pelawat di EEA, United Kingdom dan Switzerland. Mesej persetujuan menerangkan kuki atau storan setempat pengiklanan, pilihan pengiklanan yang diperibadikan dan tidak diperibadikan, serta cara menarik balik atau menukar pilihan. Menolak persetujuan iklan tidak menghalang penggunaan aliran kerja penciptaan video.

Apabila iklan disiarkan, Google dan rakan kongsi iklannya mungkin menerima maklumat permintaan web biasa seperti alamat IP, ejen pengguna, URL halaman dan isyarat persetujuan. Mereka mungkin menggunakan kuki atau storan setempat untuk pengiklanan, had kekerapan, pencegahan penipuan dan pengukuran mengikut persetujuan pengguna dan undang-undang yang berkenaan. Aplikasi tidak pernah menambah kandungan fail Garis Masa, koordinat laluan, tarikh yang dipilih, tajuk, bingkai video atau media yang dijana kepada permintaan iklan.

Pengguna boleh menyemak atau menukar pilihan pengiklanan yang diperibadikan melalui [Pusat Iklan Saya Google](https://myadcenter.google.com/) dan melalui kawalan persetujuan yang dipaparkan di laman.

## Storan pelayar

Data Garis Masa yang dipilih kekal dalam halaman pelayar semasa. Dalam pelayar yang menyokong Origin Private File System (OPFS), aplikasi web boleh menulis MP4 yang dijana ke fail OPFS setempat sementara supaya pratonton, muat turun dan perkongsian tidak perlu menyimpan keseluruhan video dalam memori halaman. Fail sementara itu hanya kekal pada peranti anda sementara hasil tersedia untuk pratonton, muat turun atau perkongsian. Ia dipadamkan apabila diganti, dan aplikasi web cuba memadamkan fail yang melahu apabila halaman ditutup. Oleh sebab penutupan halaman pelayar boleh mengganggu pembersihan dan muat turun atau perkongsian yang aktif dibiarkan utuh, sebarang fail yang tertinggal akan dibuang pada lawatan seterusnya. Dalam pelayar lain, MP4 yang dijana kekal dalam memori halaman sehingga diganti atau ditutup.

Pekerja perkhidmatan (service worker) boleh mencache fail aplikasi statik supaya antara muka dapat dimuatkan dengan stabil. Ia tidak mencache JSON Garis Masa yang dipilih atau MP4 yang dijana. Menutup atau memuat semula halaman akan mengosongkan data Garis Masa yang aktif. Aplikasi web juga menggunakan `localStorage` pelayar untuk menyimpan keutamaan antara muka ringan (seperti bahasa dan unit jarak yang dipilih) serta nombor rawak 0-99 (`timeline-visualizer.vector-provider-bucket`) yang digunakan semasa pelancaran peta separa atau berperingkat bagi mengekalkan penetapan penyedia secara konsisten antara lawatan. Nilai tersebut tidak mengandungi data Garis Masa atau butiran peribadi. Tetapan laman pelayar boleh digunakan untuk membuang fail aplikasi yang dicache dan storan setempat.

Pemapar menyimpan sumber peta dan imej latar belakang yang boleh digunakan semula dalam memori halaman semasa menyediakan atau memaparkan perjalanan, kemudian melepaskannya apabila kerja selesai atau dibatalkan. Pekerja perkhidmatan aplikasi tidak menyimpan sumber peta CARTO atau Protomaps. Pelayar boleh mencache respons rangkaian mengikut pengepala HTTP penyedia.

## Pihak ketiga

- [Kenyataan Privasi GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
- [Dasar Privasi Cloudflare](https://www.cloudflare.com/privacypolicy/)
- [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/)
- [Notis Privasi CARTO](https://carto.com/privacy/)
- [Terma Peta Asas CARTO](https://carto.com/legal/basemap-terms/)
- [Dasar Privasi OpenStreetMap](https://osmfoundation.org/wiki/Privacy_Policy)
- [Dasar dan Syarat Pengiklanan Google](https://policies.google.com/technologies/ads)
- [Dasar Privasi Google](https://policies.google.com/privacy)
