# Privasi

[English](privacy.md) · [한국어](privacy.ko.md) · [日本語](privacy.ja.md) · [Bahasa Melayu](privacy.ms.md)

**Tanggal berlaku:** 1 Januari 2027

**Pengembang:** MahlerLab

**Kontak:** [mahlerlabdiy@gmail.com](mailto:mahlerlabdiy@gmail.com)

Timeline Visualizer dirancang untuk memproses riwayat lokasi yang sensitif secara lokal.

## Data yang dapat diakses aplikasi

File Linimasa Anda tidak pernah diunggah. Aplikasi hanya membaca file Linimasa dan dokumen MP4 impor yang dipilih secara eksplisit oleh pengguna melalui pemilih dokumen sistem Android. Aplikasi tidak meminta akses lokasi perangkat, akun Google, kontak, foto, pengidentifikasi iklan, atau izin penyimpanan luas.

## Penyimpanan data

File JSON yang dipilih tidak disalin ke penyimpanan aplikasi. Setelah impor berhasil, aplikasi menyimpan riwayat perjalanan yang berguna dari file tersebut dalam basis data Jurnal Perjalanan pribadi aplikasi. Jurnal dapat mengakumulasi lokasi terperinci dan riwayat Linimasa semantik dari impor berikutnya sehingga detail rute lama tetap tersedia di perangkat. Aplikasi mencatat file mana yang sudah pernah diimpor untuk mendeteksi duplikat. Jika lokasi terperinci tidak cukup untuk mencocokkan secara otomatis, Anda dapat menggabungkan catatan atau mengonfirmasi penggantian Jurnal tersimpan dengan file baru. Basis data ini lebih sensitif daripada satu ekspor Linimasa karena dapat menyatukan riwayat pergerakan dari waktu ke waktu. Basis data ini dikecualikan dari pencadangan cloud Android dan transfer perangkat.

Selama video dibuat, titik rute yang dipilih dan setelan ekspor disimpan sementara di penyimpanan pribadi aplikasi agar pembuatan dapat berlanjut saat aplikasi tidak lagi di layar dan dapat dimulai ulang jika Android membuat ulang proses aplikasi. Data ekspor sementara ini dihapus setelah selesai, dibatalkan, atau gagal, dan dikecualikan dari pencadangan Android serta transfer perangkat. Video yang dihasilkan ditulis melalui antarmuka penyimpanan media Android. Pada Android 10 dan yang lebih baru, file MP4 yang selesai disimpan melalui MediaStore di `Movies/Timeline Visualizer`. Android 8 dan 9 menggunakan pemilih Simpan sebagai sistem. Sumber daya peta dasar vektor dan gambar yang di-cache tetap berada di cache sementara aplikasi paling lama 30 hari. Aplikasi menghapus petak peta yang lebih lama secara otomatis. Cache juga dapat dihapus dengan membersihkan cache aplikasi atau menghapus instalasi aplikasi.

Setelah impor Linimasa berhasil, aplikasi juga menyimpan URI dokumen yang dipilih agar dapat meminta akses ke dokumen yang sama pada peluncuran berikutnya. Mengganti pilihan akan mengganti URI ini.

Pada Android 13 dan yang lebih baru, aplikasi dapat meminta izin notifikasi untuk menampilkan kemajuan video dan peringatan saat selesai. Menolak izin ini tidak menghentikan pembuatan video dan tidak memberikan akses ke data pribadi apa pun.

Pengingat Jurnal Perjalanan bersifat opsional. Jika diaktifkan, pemeriksaan latar belakang lokal yang tidak presisi hanya membaca metadata keterbaruan Jurnal dan dapat menampilkan satu atau dua notifikasi ringan saat ekspor Linimasa yang lebih baru dapat menyimpan detail rute terkini. Pemeriksaan ini tidak membuka kembali dokumen sumber, tidak menggunakan lokasi perangkat, dan tidak menghubungi server pengembang. Preferensi pengingat disimpan secara lokal dan dikecualikan dari pencadangan Android dan transfer perangkat.

Untuk koleksi Video, aplikasi menyimpan indeks lokal yang berisi URI video yang dipilih, judul, nama file, durasi, tanggal pembuatan, dan periode Linimasa bila tersedia. Gambar mini kecil disimpan di penyimpanan pribadi aplikasi. Aplikasi meminta akses persisten hanya ke file MP4 yang dibuat atau ditambahkan secara eksplisit oleh pengguna. Video yang baru dibuat menggunakan gambar mini ikhtisar akhir kecil di penyimpanan pribadi. PNG ikhtisar 1080 × 1080 dapat tetap tersimpan sementara di cache aplikasi untuk tindakan simpan dan bagikan di layar selesai. Tidak ada file PNG yang terlihat yang dibuat kecuali pengguna memilih tempat menyimpannya.

Aturan pencadangan Android dan transfer perangkat mengecualikan indeks Video dan gambar mini agar referensi video dan gambar pratinjau tidak disalin ke perangkat lain.

## Penggunaan jaringan

Secara bawaan, aplikasi meminta petak peta vektor, font, dan sprite dari server peta Protomaps milik pengembang yang di-host di Cloudflare (`tiles.ahn-lab.org` dan `map-assets.ahn-lab.org`). Versi aplikasi hingga 3.2.1 meminta peta vektor dari CARTO. Jika Anda mematikan Peta vektor untuk memakai peta gambar opsional, aplikasi meminta petak raster dari CARTO dan menyertakan nama paket aplikasi serta sidik jari sertifikat penandatanganan untuk mengautentikasi kunci Android. Permintaan petak peta berisi pengidentifikasi petak zoom/x/y standar dan metadata jaringan biasa seperti alamat IP dan agen pengguna. Pengidentifikasi petak peta sesuai dengan area geografis dalam Linimasa yang dipilih dan dapat mengungkapkan area tersebut kepada penyedia peta. Sebelum Linimasa pertama dimuat (dan sekali bagi pengguna lama yang memperbarui dari versi sebelumnya), aplikasi menjelaskan transfer ini dan memungkinkan pengguna membatalkan. Aplikasi tidak mengirim JSON Linimasa, daftar koordinat rute, frame video, judul, atau video yang dihasilkan ke server peta milik pengembang yang di-host di Cloudflare, CARTO, atau pengembang.

Untuk server peta Protomaps milik pengembang, URL permintaan yang berisi koordinat petak tidak disimpan di log observabilitas Cloudflare Workers, dan diagnostik kesalahan tidak menyertakan koordinat `x` dan `y` petak. Metadata permintaan terbatas dapat diproses oleh Cloudflare untuk perutean, analitik, dan keamanan berdasarkan Kebijakan Privasi Cloudflare.

Aplikasi ini tidak memiliki analitik, iklan, pelaporan kerusakan, atau login.

Prasetel video, kolom judul otomatis, dan proyek perjalanan tersimpan hanya disimpan di penyimpanan pribadi aplikasi. Data tersebut tidak pernah dibagikan ke luar perangkat dan dikecualikan dari pencadangan Android dan transfer perangkat.

Semua permintaan jaringan yang dilakukan aplikasi menggunakan koneksi HTTPS terenkripsi. Saat peta gambar opsional digunakan, CARTO memproses informasi permintaan atas nama pengembang berdasarkan Ketentuan Peta Dasar CARTO saat ini, memotong alamat IP saat permintaan masuk, dan menyimpan log permintaan yang dihasilkan di Amerika Serikat selama 30 hari. CARTO juga dapat memproses informasi ini berdasarkan pemberitahuan privasi dan perjanjian pemrosesan datanya.

## Menghapus data

Gunakan **Setelan → Aplikasi → Timeline Visualizer → Penyimpanan & cache → Hapus cache** di Android untuk menghapus petak peta yang di-cache dan file sementara lainnya. Menghapus cache tidak menghapus Jurnal Perjalanan. Gunakan **Hapus penyimpanan** atau hapus instalasi aplikasi untuk menghapus Jurnal Perjalanan, metadata pengingat, indeks Video, gambar mini, dan semua data aplikasi pribadi lainnya. Jurnal Perjalanan tidak dapat dipulihkan kecuali riwayat Linimasa sumber masih tersedia untuk diimpor. Menghapus entri dari Video tidak menghapus file MP4. Gunakan tindakan **Hapus video** yang dikonfirmasi secara terpisah, atau hapus file dari lokasi penyimpanannya, untuk menghapus video sebenarnya.

## Sumber peta pihak ketiga

Petak peta disajikan oleh server Protomaps milik pengembang yang di-host di Cloudflare (peta vektor bawaan) atau CARTO (peta gambar opsional) dan menggunakan data OpenStreetMap. Ketentuan dan praktik privasi mereka berlaku untuk permintaan petak peta:

- [Kebijakan privasi Cloudflare](https://www.cloudflare.com/privacypolicy/)
- [Pemberitahuan privasi CARTO](https://carto.com/privacy/)
- [Ketentuan Peta Dasar CARTO](https://carto.com/legal/basemap-terms/)
- [Kebijakan privasi OpenStreetMap](https://osmfoundation.org/wiki/Privacy_Policy)
