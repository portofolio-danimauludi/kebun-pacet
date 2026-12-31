# SasanaHinggil

Situs pengenalan koleksi tumbuhan SasanaHinggil di Pacet, Mojokerto, dibuat dengan Node.js, Express, SQLite, dan JavaScript vanilla.

## Menjalankan

Persyaratan: Node.js 20 atau lebih baru dan npm.

```sh
npm install
cp .env.example .env
```

Isi `ADMIN_PASSWORD` dengan kata sandi pengelola dan ganti `SESSION_SECRET` dengan nilai acak yang panjang. Sesuaikan `PORT`, `HOST`, `DB_PATH`, atau `PUBLIC_URL` bila perlu. Nilai `HOST=0.0.0.0` mengizinkan akses dari perangkat lain di jaringan lokal; jangan mengekspos server pengembangan langsung ke internet. Lalu jalankan:

Username admin awal adalah `pengelola` (bisa diganti lewat `ADMIN_USERNAME`). Untuk membuat `SESSION_SECRET`, jalankan `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`, lalu masukkan hasilnya ke `.env`. Gunakan kata sandi admin unik minimal 16 karakter; nilai `GANTI` pada contoh sengaja tidak dapat dipakai untuk masuk. Jika lupa kata sandi lokal, jalankan `npm run admin:reset`; input diminta dua kali tanpa ditampilkan, lalu server perlu dimulai ulang.

```sh
npm run db:init
npm start
```

Buka `http://localhost:3000`. Untuk pengembangan gunakan `npm run dev`.

### Membuka dari Android atau iPhone di jaringan yang sama

1. Jalankan `npm start` di komputer yang menyimpan aplikasi.
2. Sambungkan ponsel dan komputer ke Wi-Fi yang sama. Alamat jaringan lokal ditampilkan di terminal saat server mulai, misalnya `http://192.168.1.20:3000`.
3. Buka alamat tersebut di Chrome (Android) atau Safari (iPhone). Jika tidak tersambung, izinkan koneksi Node.js pada firewall komputer dan pastikan jaringan Wi-Fi tidak mengisolasi perangkat.

Akses jaringan lokal ini untuk uji coba dan tidak mengaktifkan instalasi PWA pada ponsel karena alamat HTTP lokal bukan konteks aman. Agar situs dapat dibagikan melalui internet dan dipasang dari Android/iOS, deploy aplikasi ke hosting yang menyediakan HTTPS, lalu bagikan URL `https://` tersebut. Atur variabel produksi dan rahasia sesuai bagian keamanan di bawah; jangan mengekspos server pengembangan langsung ke internet.

## Database dan data

Letakkan dump sumber `kebun_pacet.sql` di root sebelum inisialisasi. Skrip `npm run db:init` memuat dump itu ke database SQLite baru, lalu menjalankan migrasi di `db/migrations/`: menambahkan `foto_tumbuhan`, tabel sesi web, dan mengganti label kebun lama menjadi SasanaHinggil. Struktur tabel tumbuhan sumber dipertahankan.

Migrasi `migrasi_002_taksonomi.sql` menambahkan tingkat taksonomi pada data tumbuhan. Kolom genus dan spesies diisi dari dua kata pertama nama Latin bila belum ada; kerajaan, divisi, kelas, ordo, dan famili dapat dilengkapi melalui panel pengelola.

Dump tersebut tidak disertakan di workspace awal. Jika belum ada, skrip memakai `db/sample.sql`, yang menyediakan struktur kompatibel dan 22 tumbuhan contoh. Saat mengganti fixture dengan dump sumber, gunakan database/path baru atau hapus database fixture terlebih dahulu, lalu jalankan lagi `npm run db:init`.

Data tumbuhan juga bisa ditambah, diubah, atau dihapus lewat `/admin`. Foto yang tersimpan dapat diganti satu per satu dari galeri perangkat (Android/iOS) memakai tombol **Ganti foto**. Gambar sampul beranda dapat diganti dari panel admin dan gambar akan dioptimalkan otomatis. Endpoint katalog tersedia di `/api/tumbuhan`, `/api/tumbuhan/:kode`, `/api/kategori`, `/api/zona`, dan `/api/beranda`.

## Android dan iPhone

Situs adalah Progressive Web App (PWA). Hosting harus memakai HTTPS (atau localhost untuk pengujian). Di Android buka situs di Chrome lalu pilih **Instal aplikasi** atau **Tambahkan ke layar utama**. Di iPhone/iPad buka di Safari, pilih **Bagikan**, lalu **Tambahkan ke Layar Utama**. PWA menyimpan aset halaman dan foto yang pernah dibuka; data katalog, API, dan panel admin memerlukan koneksi internet. Notifikasi push tidak diaktifkan.

## Publikasi melalui Railway

Railway menyediakan domain `*.railway.app` dengan HTTPS otomatis. Aplikasi ini memerlukan volume persisten untuk SQLite, sesi admin, foto unggahan, dan gambar sampul; tanpa volume, data tersebut hilang saat deployment diganti.

1. Buat project/service Railway dari salinan project ini melalui akun Anda.
2. Tambahkan volume ke service dengan mount path `/data`.
3. Tambahkan variabel service:
   - `NODE_ENV=production`
   - `DB_PATH=/data/kebun_pacet.sqlite`
   - `DATA_DIR=/data`
   - `ADMIN_USERNAME=pengelola` (atau nama pilihan)
   - `ADMIN_PASSWORD` dengan kata sandi unik minimal 16 karakter
   - `SESSION_SECRET` dengan nilai acak minimal 32 karakter
   - `TRUST_PROXY=1`
   - `BASE_URL=https://domain-publik-railway` (opsional; isi dengan origin publik jika digunakan)
4. Atur start command menjadi `npm run start:railway`. Perintah ini membuat database awal dari `db/sample.sql` hanya bila file database belum ada, lalu menjalankan server.
5. Pada **Settings → Networking**, buat domain Railway. Buka URL HTTPS yang disediakan untuk memeriksa situs, lalu gunakan menu Chrome Android atau Safari iPhone untuk memasangnya ke layar utama.

`DB_PATH` menjadi prioritas untuk lokasi database; jika tidak diisi, aplikasi memakai `DATA_DIR/kebun_pacet.sqlite`, lalu `./db/kebun_pacet.sqlite` sebagai bawaan. Path relatif dihitung dari root project, bukan folder kerja. Log startup menampilkan path absolut beserta sumber konfigurasi. Railway membaca `PORT` sendiri; jangan menggantinya. Volume hanya boleh digunakan oleh satu replika aplikasi karena SQLite tidak mendukung beberapa replika yang menulis file database yang sama. Buat backup database dan foto secara berkala. Deployment baru tidak mengunggah file `.env` atau database lokal yang diabaikan Git; jika ingin memakai data berbeda dari fixture contoh, siapkan migrasi/seed data sebelum publikasi. Biaya dan kuota volume bergantung pada paket Railway yang dipakai.

Pemeriksaan Origin admin menerima `BASE_URL` bila diisi dan origin host saat ini; di Railway, host dan protokol saat ini dibaca dari header proxy tepercaya.

## Keamanan sebelum dipublikasikan

- Jalankan di belakang hosting/proxy HTTPS. Atur `TRUST_PROXY=1` hanya bila berada di belakang reverse proxy yang Anda kendalikan.
- Buat `ADMIN_PASSWORD` kuat dan unik (minimal 16 karakter) dan `SESSION_SECRET` acak minimal 32 karakter. Jangan unggah `.env` ke Git atau membagikan kata sandinya.
- Gunakan `NODE_ENV=production`; aplikasi menolak start produksi bila rahasia itu belum dikonfigurasi. Admin dilindungi cookie HttpOnly/SameSite, rotasi session ID, rate limit login, pemeriksaan Origin, dan header CSP/Helmet.
- Batasi akses server/backup database pada akun OS tepercaya. Berkas SQLite diberi permission terbatas saat aplikasi berjalan. Simpan backup terenkripsi di lokasi terpisah dan uji pemulihannya.
- Perbarui Node dan dependensi berkala, pantau log, dan jangan mengekspos port database atau SSH ke publik.

Tidak ada situs yang dapat dijamin mustahil diretas. Perlindungan juga bergantung pada konfigurasi hosting, pembaruan sistem, kata sandi, backup, dan keamanan perangkat pengelola.

## QR code

```sh
npm run qr
```

Satu file PNG per tumbuhan dibuat di `public/qr/`. Atur `PUBLIC_URL` ke alamat publik situs sebelum membuat QR untuk label kebun, misalnya `https://kebun.example.id`.

## Foto

Letakkan foto JPG, PNG, atau WebP di `public/foto/`, memakai kode tumbuhan sebagai nama file: `TMB-001.jpg`, `TMB-001-2.jpg`, dan seterusnya. Jalankan:

```sh
npm run foto:sinkron
```

Skrip mencocokkan kode dengan database, mencatat metadata foto, dan membuat versi JPEG di `public/foto/thumbnail/` serta `public/foto/besar/`. Kartu memakai thumbnail, halaman detail memakai versi besar, dan foto asli tetap menjadi sumber. Unggah dari `/admin` menerima JPG, PNG, dan WebP sampai 5 MB; gambar dinormalisasi menjadi JPEG serta dibuatkan kedua ukuran turunannya.

Saat koleksi belum memiliki foto, situs menampilkan ilustrasi pegunungan dan tumbuhan sebagai pengganti.

## Struktur

- `server/`: Express, API, autentikasi sesi, serta kueri SQLite.
- `public/`: situs, panel admin, stylesheet, dan aset publik.
- `db/`: fixture SQL dan migrasi tambahan.
- `scripts/`: inisialisasi database, generator QR, dan sinkron foto.