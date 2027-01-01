# Privasi

[English](privacy.md) · [한국어](privacy.ko.md) · [日本語](privacy.ja.md) · [Bahasa Indonesia](privacy.id.md)

**Tarikh kuat kuasa:** 1 Januari 2027

**Pembangun:** MahlerLab

**Hubungi:** [mahlerlabdiy@gmail.com](mailto:mahlerlabdiy@gmail.com)

Timeline Visualizer direka bentuk untuk memproses sejarah lokasi yang sensitif secara setempat.

## Data yang boleh diakses oleh aplikasi

Fail Garis Masa anda tidak pernah dimuat naik. Aplikasi hanya membaca fail Garis Masa dan dokumen MP4 yang diimport yang dipilih secara eksplisit oleh pengguna melalui pemilih dokumen sistem Android. Ia tidak meminta akses lokasi peranti, akaun Google, kenalan, foto, pengecam pengiklanan atau kebenaran storan luas.

## Penyimpanan data

Fail JSON yang dipilih tidak disalin ke storan aplikasi. Selepas import berjaya, aplikasi menyimpan sejarah perjalanan yang berguna daripada fail tersebut dalam pangkalan data Jurnal Perjalanan peribadi aplikasi. Jurnal boleh mengumpul lokasi terperinci dan sejarah Garis Masa semantik merentas import kemudian supaya butiran laluan lama kekal tersedia pada peranti. Aplikasi merekodkan fail yang telah diimport bagi mengesan pendua. Jika lokasi terperinci tidak mencukupi untuk padanan automatik, anda boleh menggabungkan rekod anda atau mengesahkan penggantian Jurnal yang disimpan dengan fail baharu. Pangkalan data ini lebih sensitif daripada satu eksport Garis Masa kerana ia boleh menyatukan sejarah pergerakan dari semasa ke semasa. Ia dikecualikan daripada sandaran awan Android dan pemindahan peranti.

Semasa video sedang dicipta, titik laluan yang dipilih dan tetapan eksport disimpan sementara dalam storan peribadi aplikasi supaya penciptaan boleh diteruskan apabila aplikasi tidak lagi di skrin dan boleh dimulakan semula jika Android mencipta semula proses aplikasi. Data eksport sementara ini dipadamkan selepas selesai, dibatalkan atau gagal dan dikecualikan daripada sandaran Android serta pemindahan peranti. Video yang dijana ditulis melalui antara muka storan media Android. Pada Android 10 dan yang lebih baharu, fail MP4 yang selesai disimpan melalui MediaStore di bawah `Movies/Timeline Visualizer`. Android 8 dan 9 menggunakan pemilih Simpan sebagai sistem. Sumber peta asas vektor dan imej yang dicache kekal dalam cache sementara aplikasi tidak lebih daripada 30 hari. Aplikasi memadamkan petak peta yang lebih lama secara automatik. Ia juga boleh dibuang dengan mengosongkan cache aplikasi atau menyahpasang aplikasi.

Selepas import Garis Masa berjaya, aplikasi juga menyimpan URI dokumen yang dipilih supaya ia boleh meminta akses ke dokumen yang sama pada pelancaran seterusnya. Menggantikan pilihan akan menggantikan URI ini.

Pada Android 13 dan yang lebih baharu, aplikasi boleh meminta kebenaran pemberitahuan supaya dapat memaparkan kemajuan video dan makluman apabila selesai. Menolak kebenaran ini tidak menghentikan penciptaan video dan tidak memberi akses kepada sebarang data peribadi.

Peringatan Jurnal Perjalanan adalah pilihan. Jika dihidupkan, semakan setempat di latar belakang pada masa anggaran hanya membaca metadata keterkinian Jurnal dan mungkin memaparkan satu atau dua pemberitahuan senyap apabila eksport Garis Masa yang lebih baharu boleh mengekalkan butiran laluan terkini. Semakan ini tidak membuka semula dokumen sumber, tidak menggunakan lokasi peranti dan tidak menghubungi pelayan pembangun. Keutamaan peringatan disimpan secara setempat dan dikecualikan daripada sandaran Android dan pemindahan peranti.

Untuk koleksi Video, aplikasi menyimpan indeks setempat yang mengandungi URI video yang dipilih, tajuk, nama fail, tempoh, tarikh penciptaan dan tempoh Garis Masa apabila tersedia. Imej kecil disimpan dalam storan peribadi aplikasi. Aplikasi meminta akses berterusan hanya kepada fail MP4 yang dicipta atau ditambah secara eksplisit oleh pengguna. Video yang baru dijana menggunakan imej kecil gambaran keseluruhan akhir dalam storan peribadi. PNG gambaran keseluruhan 1080 × 1080 mungkin kekal sementara dalam cache aplikasi untuk tindakan simpan dan kongsi pada skrin selesai. Tiada PNG yang kelihatan dicipta melainkan pengguna memilih tempat untuk menyimpannya.

Peraturan sandaran Android dan pemindahan peranti mengecualikan indeks Video dan imej kecil supaya rujukan video dan imej pratonton tidak disalin ke peranti lain.

## Penggunaan rangkaian

Secara lalai, aplikasi meminta petak peta vektor, fon dan sprite daripada pelayan peta Protomaps milik pembangun yang dihoskan pada Cloudflare (`tiles.ahn-lab.org` dan `map-assets.ahn-lab.org`). Versi aplikasi sehingga 3.2.1 meminta peta vektor daripada CARTO. Jika anda mematikan Peta vektor untuk menggunakan peta imej pilihan, aplikasi meminta petak raster daripada CARTO dan merangkumi nama pakej aplikasi serta cap jari sijil tandatangan untuk mengesahkan kunci Android. Permintaan petak peta mengandungi pengecam petak zoom/x/y standard dan metadata rangkaian biasa seperti alamat IP dan ejen pengguna. Pengecam petak peta sepadan dengan kawasan geografi dalam Garis Masa yang dipilih dan mungkin mendedahkan kawasan tersebut kepada penyedia peta. Sebelum Garis Masa pertama dimuatkan (dan sekali bagi pengguna sedia ada yang menaik taraf daripada versi terdahulu), aplikasi menerangkan pemindahan ini dan membenarkan pengguna membatalkan. Aplikasi tidak menghantar JSON Garis Masa, senarai koordinat laluan, bingkai video, tajuk atau video yang dijana kepada pelayan peta milik pembangun yang dihoskan pada Cloudflare, CARTO atau pembangun.

Bagi pelayan peta Protomaps milik pembangun, URL permintaan yang mengandungi koordinat petak tidak disimpan dalam log kebolehcerapan Cloudflare Workers, dan diagnostik ralat tidak menyertakan koordinat `x` dan `y` petak. Metadata permintaan terhad mungkin diproses oleh Cloudflare untuk penghalaan, analitik dan keselamatan di bawah Dasar Privasi Cloudflare.

Aplikasi ini tidak mempunyai analitik, iklan, pelaporan ranap atau log masuk.

Pratetap video, medan tajuk automatik dan projek perjalanan yang disimpan hanya disimpan dalam storan peribadi aplikasi. Ia tidak pernah dikongsi keluar daripada peranti dan dikecualikan daripada sandaran Android dan pemindahan peranti.

Semua permintaan rangkaian yang dibuat oleh aplikasi menggunakan sambungan HTTPS yang disulitkan. Apabila peta imej pilihan digunakan, CARTO memproses maklumat permintaan bagi pihak pembangun di bawah Terma Peta Asas CARTO semasa, memotong alamat IP apabila permintaan tiba dan menyimpan log permintaan yang terhasil di Amerika Syarikat selama 30 hari. CARTO juga boleh memproses maklumat ini di bawah notis privasi dan perjanjian pemprosesan datanya.

## Memadamkan data

Gunakan **Tetapan → Aplikasi → Timeline Visualizer → Storan & cache → Kosongkan cache** Android untuk membuang petak peta yang dicache dan fail sementara lain. Mengosongkan cache tidak memadamkan Jurnal Perjalanan. Gunakan **Kosongkan storan** atau nyahpasang aplikasi untuk membuang Jurnal Perjalanan, metadata peringatan, indeks Video, imej kecil dan semua data aplikasi peribadi lain. Jurnal Perjalanan tidak boleh dipulihkan melainkan sejarah Garis Masa sumber masih tersedia untuk diimport. Mengalih keluar entri daripada Video tidak memadamkan MP4. Gunakan tindakan **Padam video** yang disahkan secara berasingan, atau padamkan fail daripada lokasi simpanannya, untuk membuang video sebenar.

## Sumber peta pihak ketiga

Petak peta disajikan oleh pelayan Protomaps milik pembangun yang dihoskan pada Cloudflare (peta vektor lalai) atau CARTO (peta imej pilihan) dan menggunakan data OpenStreetMap. Terma dan amalan privasi mereka terpakai kepada permintaan petak peta:

- [Dasar privasi Cloudflare](https://www.cloudflare.com/privacypolicy/)
- [Notis privasi CARTO](https://carto.com/privacy/)
- [Terma Peta Asas CARTO](https://carto.com/legal/basemap-terms/)
- [Dasar privasi OpenStreetMap](https://osmfoundation.org/wiki/Privacy_Policy)
