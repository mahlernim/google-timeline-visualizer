# Privasi aplikasi web Timeline Visualizer

[English](privacy-web.md) · [Bahasa Melayu](privacy-web.ms.md)

**Tanggal berlaku:** 31 Desember 2026

**Pengembang:** MahlerLab

**Kontak:** [mahlerlabdiy@gmail.com](mailto:mahlerlabdiy@gmail.com)

Timeline Visualizer memproses riwayat lokasi yang sensitif secara lokal di browser.

## Data Linimasa

Aplikasi web hanya membaca file `Timeline.json` yang Anda pilih secara eksplisit. File, koordinat rute, tanggal yang dipilih, judul, frame video, dan MP4 yang dihasilkan tidak diunggah ke pengembang atau ke server aplikasi. Pemrosesan video dan pembuatan MP4 berlangsung di tab browser.

Aplikasi web tidak meminta akun Google, lokasi perangkat, kontak, foto, pengidentifikasi iklan, atau izin file luas.

## Hosting dan analitik trafik agregat

Situs publik di-host dengan GitHub Pages dan disajikan melalui Cloudflare. Permintaan web normal memperlihatkan informasi jaringan standar seperti alamat IP, agen pengguna, halaman yang diminta, dan waktu permintaan kepada penyedia hosting tersebut.

Situs yang di-host menggunakan Cloudflare Web Analytics dan Google Analytics 4 untuk mengukur trafik situs agregat dan peristiwa alur kerja. Google Analytics 4 dikonfigurasi dengan Google Signals dan sinyal personalisasi iklan dinonaktifkan, awalan cookie khusus (`tlv`), serta string kueri dihapus dari URL halaman dan perujuk yang dilaporkan. Aplikasi web juga mengirim peristiwa alur kerja yang tidak berisi data Linimasa atau detail pribadi, yang ditautkan ke pengidentifikasi browser acak yang disimpan dalam cookie `tlv` (seperti transisi langkah alur kerja, klik tombol, rentang ukuran file kasar, dimensi ekspor yang dipilih, serta kode kompatibilitas atau kesalahan yang telah ditetapkan). Nama file Linimasa, isi file, koordinat rute, tanggal yang dipilih, judul, frame video, pesan kesalahan mentah, dan media yang dihasilkan tidak pernah dikirim ke analitik. Anda dapat memilih keluar dengan membatasi cookie di setelan browser Anda atau menggunakan [Add-on Browser untuk Memilih Keluar dari Google Analytics](https://tools.google.com/dlpage/gaoptout).

## Permintaan peta

Setelah Anda menyetujui pemberitahuan privasi peta, aplikasi web secara default meminta petak peta vektor OpenStreetMap/Protomaps yang di-host sendiri serta aset peta statis (font dan sprite) dari endpoint Cloudflare Workers dan R2 milik pengembang (`tiles.ahn-lab.org` dan `map-assets.ahn-lab.org`). Permintaan tersebut berisi pengidentifikasi petak zoom, x, dan y (atau jalur aset statis) ditambah informasi jaringan normal seperti alamat IP dan agen pengguna. Pengidentifikasi petak peta sesuai dengan area geografis dalam perjalanan yang dipilih dan dapat mengungkapkan area tersebut kepada endpoint tersebut. Log pemanggilan (invocation logs) dan trace Worker dinonaktifkan pada `tiles.ahn-lab.org` sehingga URL permintaan yang memuat koordinat petak tidak disimpan di log observabilitas Cloudflare Workers, dan diagnostik kesalahan tidak mencatat koordinat petak `x` maupun `y`. Perutean edge dan perlindungan keamanan standar Cloudflare tetap berlaku sesuai Kebijakan Privasi Cloudflare.

CARTO digunakan saat Anda memilih peta gambar sebagai opsi kompatibilitas, jika peta vektor gagal dimuat saat pratinjau atau ekspor (aplikasi web beralih sekali secara otomatis ke petak peta gambar CARTO dan menampilkan pemberitahuan), atau saat Anda secara eksplisit meminta CARTO dengan `?basemap=carto`. Permintaan tersebut mencakup pengidentifikasi petak (serta sumber daya gaya, font, dan simbol untuk mode vektor CARTO) ditambah informasi jaringan normal seperti alamat IP dan agen pengguna, dan dapat mengungkapkan area geografis dalam perjalanan yang dipilih kepada CARTO. Berdasarkan Ketentuan Peta Dasar CARTO saat ini, CARTO memproses informasi permintaan atas nama pengembang, memotong alamat IP saat permintaan masuk, dan menyimpan log permintaan yang dihasilkan di Amerika Serikat selama 30 hari. CARTO juga dapat memproses informasi ini berdasarkan pemberitahuan privasi dan perjanjian pemrosesan datanya.

Aplikasi web tidak pernah mengirim JSON Linimasa, daftar rute lengkap, judul, frame video, atau video yang dihasilkan ke Protomaps/Cloudflare maupun CARTO. Anda dapat memuat dan memeriksa file Linimasa tanpa menyetujui pemberitahuan atau meminta petak peta.

## Status iklan dan persetujuan

Halaman arahan web dan aplikasi web menampilkan iklan manual Google AdSense pada slot iklan yang diberi label jelas. Iklan otomatis tidak diaktifkan.

Situs menggunakan platform manajemen persetujuan (CMP) bersertifikasi Google jika diperlukan, termasuk untuk pengunjung di EEA, Inggris Raya, dan Swiss. Pesan persetujuan menjelaskan cookie atau penyimpanan lokal iklan, pilihan iklan yang dipersonalisasi dan non-personalisasi, serta cara menarik atau mengubah pilihan. Menolak persetujuan iklan tidak menghalangi penggunaan alur kerja pembuatan video.

Saat iklan ditayangkan, Google dan mitra iklannya dapat menerima informasi permintaan web normal seperti alamat IP, agen pengguna, URL halaman, dan sinyal persetujuan. Mereka dapat menggunakan cookie atau penyimpanan lokal untuk periklanan, pembatasan frekuensi, pencegahan penipuan, dan pengukuran sesuai persetujuan pengguna dan hukum yang berlaku. Aplikasi tidak pernah menambahkan isi file Linimasa, koordinat rute, tanggal yang dipilih, judul, frame video, atau media yang dihasilkan ke permintaan iklan.

Pengguna dapat meninjau atau mengubah pilihan iklan yang dipersonalisasi melalui [Pusat Iklan Saya Google](https://myadcenter.google.com/) dan melalui kontrol persetujuan yang ditampilkan di situs.

## Penyimpanan browser

Data Linimasa yang dipilih tetap berada di halaman browser saat ini. Di browser yang mendukung Origin Private File System (OPFS), aplikasi web dapat menulis MP4 yang dihasilkan ke file OPFS lokal sementara agar pratinjau, unduhan, dan berbagi tidak perlu menyimpan seluruh video di memori halaman. File sementara tersebut hanya tetap berada di perangkat Anda selama hasil tersedia untuk pratinjau, unduhan, atau berbagi. File dihapus saat diganti, dan aplikasi web berupaya menghapus file yang tidak aktif saat halaman ditutup. Karena penghentian halaman oleh browser dapat mengganggu pembersihan dan unduhan atau berbagi yang sedang berlangsung dibiarkan utuh, setiap file yang tersisa akan dihapus pada kunjungan berikutnya. Di browser lain, MP4 yang dihasilkan tetap berada di memori halaman hingga diganti atau ditutup.

Service worker dapat meng-cache file aplikasi statis agar antarmuka dapat dimuat dengan andal. Service worker tidak meng-cache JSON Linimasa yang dipilih atau MP4 yang dihasilkan. Menutup atau memuat ulang halaman akan menghapus data Linimasa yang aktif. Aplikasi web juga menggunakan `localStorage` browser untuk menyimpan preferensi antarmuka ringan (seperti bahasa dan satuan jarak yang dipilih) serta angka acak 0-99 (`timeline-visualizer.vector-provider-bucket`) yang digunakan selama peluncuran peta sebagian atau bertahap agar penentuan penyedia tetap konsisten antar kunjungan. Nilai tersebut tidak berisi data Linimasa atau detail pribadi. Setelan situs browser dapat digunakan untuk menghapus file aplikasi yang di-cache dan penyimpanan lokal.

Perender menyimpan sumber daya peta dan gambar latar belakang yang dapat digunakan kembali di memori halaman saat menyiapkan atau merender perjalanan, lalu melepaskannya saat pekerjaan selesai atau dibatalkan. Service worker aplikasi tidak menyimpan sumber daya peta CARTO atau Protomaps. Browser dapat meng-cache respons jaringan sesuai header HTTP penyedia.

## Pihak ketiga

- [Pernyataan Privasi GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)
- [Kebijakan Privasi Cloudflare](https://www.cloudflare.com/privacypolicy/)
- [Cloudflare Web Analytics](https://www.cloudflare.com/web-analytics/)
- [Pemberitahuan Privasi CARTO](https://carto.com/privacy/)
- [Ketentuan Peta Dasar CARTO](https://carto.com/legal/basemap-terms/)
- [Kebijakan Privasi OpenStreetMap](https://osmfoundation.org/wiki/Privacy_Policy)
- [Kebijakan dan Persyaratan Periklanan Google](https://policies.google.com/technologies/ads)
- [Kebijakan Privasi Google](https://policies.google.com/privacy)
