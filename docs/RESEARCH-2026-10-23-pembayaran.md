# Pembayaran manual Batik Astina: QRIS, transfer bank, e-wallet, dan verifikasi WhatsApp

**Riset 23 Oktober 2026** untuk Batik Astina (Astro 7, situs statis, Cloudflare Pages).

**Pertanyaan riset:** bagaimana menerima pembayaran tanpa payment gateway, dengan verifikasi manual lewat WhatsApp, tanpa menaruh kredensial di kode, dan tanpa mengubah situs menjadi aplikasi berbayar.

> **Putusan:** pakai QRIS statis merchant plus kode unik 3 digit, transfer bank, dan e-wallet sebagai metode cadangan. Jangan menyuntikkan nominal ke payload QRIS statis. Bangun checkout tipis: halaman statis, Pages Functions, dan D1 sebagai buku pesanan. Verifikasi tetap manual di WhatsApp Business, tetapi status pesanan dicatat di D1 supaya tidak hilang di chat. Admin di balik Cloudflare Access di domain sendiri, dan setiap endpoint admin memvalidasi JWT Access, bukan hanya mengandalkan kebijakan Access. Biaya langsung bisa Rp0 pada tier gratis Cloudflare, tetapi biaya waktu admin yang menentukan. Ukur dua bulan; pindah ke gateway kalau volume melewati sekitar 100 pesanan per bulan atau waktu admin melewati 8 jam per bulan.

## 1. Rekomendasi

| Keputusan | Pilihan | Alasan singkat |
|---|---|---|
| Metode utama | QRIS statis merchant + kode unik 3 digit | Paling murah untuk usaha mikro, dana masuk ke rekening merchant, dan pelanggan tidak dikenakan biaya QRIS (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026) |
| Metode cadangan | Transfer bank dan e-wallet | Menampung pelanggan yang tidak memakai QRIS atau mengalami kendala aplikasi (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026) |
| Checkout | Halaman statis `/checkout` + Pages Function + D1 | Situs tetap statis, tidak perlu Astro adapter, dan data pesanan tidak hilang di chat (Sumber: https://developers.cloudflare.com/pages/functions/routing/, 23 Okt 2026) |
| Verifikasi | WhatsApp Business app, manual | Cukup untuk volume awal, tanpa biaya per pesan, dan tidak memerlukan akun Cloud API (Sumber: https://faq.whatsapp.com/1060909311260819 dan https://business.whatsapp.com/products/business-app-features, 23 Okt 2026) |
| Admin | Cloudflare Access + validasi JWT di Function | Access saja tidak cukup kalau request bisa mencapai `*.pages.dev`; Function harus menolak request tanpa JWT yang valid (Sumber: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/, 23 Okt 2026) |
| Konfigurasi | `PUBLIC_*` saat build, secret saat runtime | `PUBLIC_*` ikut ter-inline ke HTML/JS; secret tidak boleh ada di sana (Sumber: https://docs.astro.build/en/guides/environment-variables/, 23 Okt 2026) |
| Bukti bayar | Metadata di D1, gambar di WhatsApp | D1 bukan tempat menyimpan gambar; WhatsApp sudah menjadi kanal bukti yang dipakai admin (Sumber: https://developers.cloudflare.com/d1/platform/pricing/, 23 Okt 2026) |
| Kedaluwarsa | Lazy expiry saat dibaca + sweep manual | Cron Trigger adalah fitur Worker, bukan konfigurasi Pages Functions; jangan mengandalkan jadwal di Pages (Sumber: https://developers.cloudflare.com/workers/configuration/cron-triggers/, 23 Okt 2026) |
| Gateway | Belum sekarang, ukur dua bulan | MDR QRIS usaha mikro 0% sampai Rp500.000, tetapi waktu admin bisa lebih mahal daripada MDR (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026) |
| Privasi | Persetujuan, minimisasi, retensi, hapus | UU PDP berlaku dan memuat kewajiban keamanan serta pemberitahuan kebocoran 3x24 jam (Sumber: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022, 23 Okt 2026) |

Rekomendasi inti:

1. **QRIS statis, bukan QRIS buatan sendiri.** Tampilkan gambar QRIS dari PJP, minta pelanggan mengetik nominal persis, dan jangan pernah menambahkan nominal ke isi QR. QRIS statis menurut BI memang tidak memuat nominal; yang memuat nominal adalah QRIS dinamis yang diterbitkan lewat perangkat atau saluran PJP (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).
2. **Kode unik 3 digit untuk rekonsiliasi.** Total menjadi `subtotal + ongkir + kode unik`, misalnya Rp150.123. Kode unik adalah bagian dari total, bukan biaya tambahan, dan tidak boleh disebut sebagai biaya QRIS. MDR ditanggung merchant dan tidak boleh dibebankan ke konsumen (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).
3. **Checkout statis dengan buku pesanan D1.** Pelanggan mengisi alamat dan zona, server menghitung ulang harga dari data produk, lalu membuat kode pesanan dan token. Halaman status membaca D1 lewat Function. Tanpa D1, riwayat pesanan hanya ada di chat dan sulit direkonsiliasi.
4. **Token di fragmen URL.** Token 256 bit diletakkan setelah `#`, bukan di query string, supaya tidak ikut terkirim ke server, log akses, atau header `Referer`. API memakai `Authorization: Bearer`, bukan cookie untuk pelanggan.
5. **Admin di subdomain terpisah.** Pakai `admin.domainanda.com` (placeholder, ganti dengan domain yang Anda kelola) dengan Cloudflare Access, sementara situs publik tetap di `www.domainanda.com` atau `*.pages.dev`. Function admin tetap memvalidasi `Cf-Access-Jwt-Assertion` terhadap JWKS dan `AUD`, karena kebijakan Access di satu hostname tidak menutup hostname lain.
6. **WhatsApp Business app dulu.** Jangan bangun Cloud API sebelum ada kebutuhan notifikasi otomatis. Cloud API menambah akun Meta Business (dengan verifikasi bisnis untuk limit lebih tinggi), template, opt-in, dan biaya per pesan; app sudah cukup untuk verifikasi manual (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/overview dan https://developers.facebook.com/docs/whatsapp/pricing, 23 Okt 2026).
7. **Jangan simpan gambar bukti di D1.** Simpan metode, nama pengirim, nominal, waktu, dan catatan di D1; gambar tetap di WhatsApp. Kalau nanti perlu unggah di situs, pakai R2 privat dengan lifecycle 30 hari, bukan D1.
8. **Ukur, jangan menebak.** Catat jumlah pesanan, waktu verifikasi, dan exception setiap hari. Ambang sederhana: kalau lebih dari 100 pesanan per bulan atau lebih dari 8 jam admin per bulan, hitung ulang biaya gateway dengan data nyata.

### 1.1 Yang tidak boleh dilakukan

- **Jangan menyuntikkan nominal ke QRIS statis.** Itu mengubah sifat QR dari statis menjadi dinamis tanpa penerbitan PJP. QRIS dinamis harus dikeluarkan lewat perangkat EDC, smartphone, atau saluran PJP (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).
- **Jangan memakai QRIS pribadi untuk usaha.** Daftar merchant ke PJP berizin. QRIS pribadi tidak dirancang untuk pembukuan usaha dan bisa melanggar ketentuan PJP. Status pasti untuk kasus Batik Astina: belum terverifikasi.
- **Jangan menaruh secret di `PUBLIC_*`.** Semua `PUBLIC_*` ter-inline ke bundle klien dan bisa dibaca siapa saja (Sumber: https://docs.astro.build/en/guides/environment-variables/, 23 Okt 2026).
- **Jangan menandai lunas dari screenshot.** Verifikasi di aplikasi bank, aplikasi e-wallet, atau laporan PJP. Screenshot bisa diedit.
- **Jangan menambahkan biaya QRIS ke pelanggan.** MDR ditanggung merchant dan tidak boleh dibebankan ke konsumen (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).
- **Jangan mengandalkan Access saja.** Validasi JWT di Function, terutama untuk endpoint yang mengubah status pesanan (Sumber: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/, 23 Okt 2026).
- **Jangan mengandalkan cron di Pages Functions.** Cron Trigger adalah fitur Worker, bukan konfigurasi Pages Functions. Pakai lazy expiry, sweep manual, atau GitHub Actions terjadwal (Sumber: https://developers.cloudflare.com/workers/configuration/cron-triggers/, 23 Okt 2026).

## 2. Konteks repo ini

Situs saat ini adalah katalog statis dengan keranjang di `localStorage`. Keranjang bukan checkout: halaman `/keranjang/` menyusun daftar, menghitung perkiraan ongkir, lalu mengarahkan pembeli ke WhatsApp atau marketplace (Sumber: `src/pages/keranjang.astro`, 23 Okt 2026).

| Sudah ada | Belum ada |
|---|---|
| Astro 7.4, Tailwind 4, output statis, dan folder `functions/` untuk ongkir dan area (Sumber: `package.json`, `functions/api/ongkir.js`, 23 Okt 2026) | Endpoint pesanan, pembayaran, notifikasi, dan admin (Sumber: `src/pages/keranjang.astro` dan `functions/api/ongkir.js`, 23 Okt 2026) |
| Katalog 26 model dari `katalog.json` dan folder foto (Sumber: `src/data/products.ts`, 23 Okt 2026) | Modul harga, berat, dan warna bersama yang dipakai halaman dan Function (Sumber: `src/data/products.ts`, 23 Okt 2026) |
| Keranjang `localStorage` dengan kunci `batik-astina-keranjang-v1` (Sumber: `src/scripts/keranjang.ts`, 23 Okt 2026) | Checkout, kode pesanan, status pembayaran (Sumber: `src/pages/keranjang.astro`, 23 Okt 2026) |
| Nomor WhatsApp `6285183331500` dan helper `linkWa()` (Sumber: `src/data/toko.ts`, 23 Okt 2026) | Verifikasi pembayaran dan admin (Sumber: `src/pages/keranjang.astro`, 23 Okt 2026) |
| Ongkir cadangan Jawa Rp15.000 dan luar Jawa Rp25.000 per 1 kg pertama (Sumber: `src/data/ongkir.ts`, 23 Okt 2026) | Tarif kurir final saat checkout (Sumber: `src/data/ongkir.ts`, 23 Okt 2026) |
| `.env`, `.dev.vars`, `.wrangler/` sudah diabaikan git (Sumber: `.gitignore`, 23 Okt 2026) | D1, Access, Turnstile, dan kebijakan privasi (Sumber: `package.json` dan `functions/api/ongkir.js`, 23 Okt 2026) |

Konsekuensi teknis:

1. **Tidak perlu Astro adapter untuk Pages Functions.** Folder `functions/` sudah ada dan dipakai untuk `/api/area` serta `/api/ongkir`. Cloudflare Pages membacanya di root proyek dan menyajikan `dist/` sebagai aset statis. Function pembayaran bisa ditambahkan di `functions/api/` tanpa mengubah Astro menjadi SSR. Adapter baru diperlukan kalau route API ditulis sebagai `src/pages/api/*` dengan SSR (Sumber: https://developers.cloudflare.com/pages/functions/routing/ dan `functions/api/ongkir.js`, 23 Okt 2026).
2. **Harga punya dua jalur impor.** `src/data/products.ts` memakai `import.meta.glob` dan `ImageMetadata`, yang khusus Astro dan tidak bisa diimpor begitu saja oleh Pages Function. Namun `src/data/katalog.json` bisa diimpor langsung oleh Function, seperti yang sudah dilakukan `functions/api/ongkir.js` untuk berat dan harga. Untuk aturan harga, berat, aktif, dan warna yang sama dengan halaman, ekstrak `src/data/harga.ts` berisi `{ slug, nama, harga, beratGram, aktif, warna }`, lalu pakai modul itu di halaman Astro dan di Function. `src/data/ongkir.ts` juga sudah berupa modul biasa dan bisa diimpor server (Sumber: `src/data/products.ts`, `src/data/katalog.json`, dan `functions/api/ongkir.js`, 23 Okt 2026).
3. **Ongkir masih perkiraan.** `ZONA_ONGKIR` adalah tarif cadangan 1 kg pertama, bukan tarif kurir. Jangan meminta pelanggan membayar sebelum admin mengonfirmasi stok, berat, dan ongkir final. Ini menambah satu langkah manual, tetapi mencegah salah bayar (Sumber: `src/data/ongkir.ts`, 23 Okt 2026).
4. **Keranjang menyimpan `{slug, warna, qty}`, bukan harga.** Ini bagus: server bisa menghitung ulang harga dan menolak manipulasi harga dari browser. Batas yang sudah ada: 10 per baris, 20 baris, dan 50 unit untuk cek ongkir (Sumber: `src/scripts/keranjang.ts` dan `src/scripts/halaman-keranjang.ts`, 23 Okt 2026).
5. **Situs belum punya halaman privasi.** Checkout akan mengumpulkan nama, nomor WhatsApp, dan alamat. Kebijakan privasi dan kotak persetujuan harus ada sebelum checkout dipakai (Sumber: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022, 23 Okt 2026).
6. **`SITE` masih placeholder.** `astro.config.mjs` memakai `https://webastina.pages.dev`. Untuk Access, siapkan domain sendiri; `*.pages.dev` bukan zona yang Anda kelola (Sumber: `astro.config.mjs` dan https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/, 23 Okt 2026).

## 3. QRIS: statis, dinamis, TTM, dan MDR

Istilah yang dipakai di laporan ini: PJP (Penyedia Jasa Pembayaran) adalah pihak berizin yang menerbitkan QRIS; MPM (Merchant Presented Mode) berarti QR ditampilkan oleh merchant dan dipindai pelanggan; NMID (National Merchant ID) adalah identitas merchant yang diberikan PJP (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026). MDR (Merchant Discount Rate) adalah potongan yang ditanggung merchant (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).

### 3.1 Tiga istilah yang sering tertukar

| Istilah | Siapa yang menerbitkan | Apakah memuat nominal | Cara pakai | Cocok untuk |
|---|---|---|---|---|
| QRIS MPM statis | PJP, diberikan ke merchant | Tidak | Merchant memajang stiker atau gambar; pelanggan scan dan mengetik nominal (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026) | Usaha mikro dan kecil, transaksi tatap muka |
| QRIS MPM dinamis | PJP lewat EDC, smartphone, atau saluran PJP | Ya | Nominal dimasukkan merchant atau sistem lebih dulu; pelanggan scan (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026) | Usaha menengah dan besar, volume tinggi, atau checkout otomatis |
| QRIS Tanpa Tatap Muka (TTM) | PJP, memakai QRIS merchant | Tidak, pelanggan mengetik nominal | Merchant membagikan QRIS lewat gambar, katalog, atau invoice; pelanggan scan, masukkan nominal, bayar (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026) | Belanja online, donasi, penjualan jarak jauh |

TTM bukan format QR baru. TTM adalah cara memakai QRIS statis untuk transaksi jarak jauh. QR yang dibagikan tetap QRIS merchant yang sama; yang berubah hanya kanal pengirimannya (gambar, katalog, atau invoice) dan pelanggan tetap mengetik nominal (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).

### 3.2 Batas dan biaya

- Nominal transaksi QRIS dibatasi maksimal Rp10.000.000 per transaksi. Penerbit dapat menetapkan batas kumulatif harian atau bulanan sesuai manajemen risiko (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).
- Konsumen tidak dikenakan biaya tambahan saat memakai QRIS (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).
- MDR ditanggung merchant dan tidak boleh dibebankan kepada konsumen (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).
- Merchant harus punya akun merchant di PJP QRIS berizin BI. PJP yang menerbitkan QRIS, bukan merchant sendiri (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).

### 3.3 Tabel MDR yang berlaku 1 Oktober 2026

| Jenis merchant | Kategori | Nominal transaksi | MDR |
|---|---|---|---|
| Reguler | Usaha Mikro (UMi) | ≤ Rp500.000 | 0% |
| Reguler | Usaha Mikro (UMi) | > Rp500.000 | 0,3% |
| Reguler | Usaha Kecil (UKE), Usaha Menengah (UME), Usaha Besar (UBE) | ≤ Rp100.000 | 0% |
| Reguler | Usaha Kecil (UKE), Usaha Menengah (UME), Usaha Besar (UBE) | > Rp100.000 | 0,7% |
| Khusus | Pendidikan | ≤ Rp100.000 | 0% |
| Khusus | Pendidikan | > Rp100.000 | 0,6% |
| Khusus | SPBU | ≤ Rp100.000 | 0% |
| Khusus | SPBU | > Rp100.000 | 0,4% |
| Khusus | BLU, PSO, G2P, P2G | Semua nominal | 0% |

Sumber tabel: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx (diakses 23 Oktober 2026), yang merujuk Siaran Pers Bank Indonesia No. 28/159/DKom tanggal 17 Agustus 2026, https://www.bi.go.id/id/publikasi/ruang-media/news-release/Pages/sp_2815926.aspx (diakses 23 Oktober 2026). Kebijakan berlaku efektif 1 Oktober 2026 (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026). Baris BLU, PSO, G2P, dan P2G adalah kategori khusus pemerintah; tidak relevan untuk Batik Astina.

**Catatan discrepansi:** halaman QRIS Bank Indonesia masih menampilkan tabel lama untuk UKE, UME, dan UBE dengan MDR 0,7% tanpa baris 0% untuk nominal ≤ Rp100.000. Artikel MDR yang terbit 13 Oktober 2026 dan diperbarui 19 Oktober 2026 sudah memuat baris 0% tersebut. Untuk perhitungan, pakai artikel MDR dan siaran pers karena keduanya lebih baru dan eksplisit menyebut berlaku 1 Oktober 2026. Tetap konfirmasi ke PJP karena halaman QRIS belum diperbarui (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx dan https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).

### 3.4 Arti tabel itu untuk Batik Astina

Dengan asumsi rata-rata transaksi Rp150.000:

| Kategori merchant | MDR | Biaya per pesanan | Biaya per 100 pesanan |
|---|---|---|---|
| UMi (≤ Rp500.000) | 0% | Rp0 | Rp0 |
| UKE, UME, UBE (> Rp100.000) | 0,7% | Rp1.050 | Rp105.000 |
| UMi (> Rp500.000) | 0,3% | Rp450 | Rp45.000 |

Kategori merchant Batik Astina belum terverifikasi. Kalau usaha terdaftar sebagai UMi, transaksi Rp150.000 kena 0%. Kalau terdaftar sebagai UKE atau UME, transaksi Rp150.000 kena 0,7%. Perbedaan ini penting: untuk transaksi Rp150.000, klaim "QRIS gratis" hanya benar kalau merchant terdaftar sebagai UMi. UKE dan UME juga 0% untuk nominal ≤ Rp100.000, tetapi Rp150.000 sudah di atas ambang itu. Jangan memakai klaim "gratis" sebelum kategori merchant dipastikan lewat PJP (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).

### 3.5 Jangan menyuntikkan nominal ke QRIS statis

QRIS MPM statis didefinisikan sebagai QR Code yang tidak memuat nominal; konsumen harus memasukkan jumlah pembayaran secara manual. QRIS MPM dinamis adalah QR Code yang sudah memuat nominal (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).

Kalau Anda mengambil gambar QRIS statis lalu mengubah isinya agar nominal Rp150.123 tertanam, Anda membuat QR baru yang bukan diterbitkan PJP. Itu bukan QRIS dinamis yang diterbitkan PJP, dan tidak dijamin diterima atau diproses sebagai QRIS. QRIS dinamis harus keluar dari perangkat atau saluran PJP, dengan kredensial merchant dan pemrosesan yang diawasi (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).

Cara yang benar untuk checkout manual:

1. Tampilkan gambar QRIS statis dari PJP.
2. Tampilkan nama merchant dan NMID agar pelanggan bisa mencocokkan nama di aplikasi pembayaran.
3. Minta pelanggan mengetik nominal persis, termasuk 3 digit kode unik.
4. Setelah bayar, pelanggan mengirim bukti lewat WhatsApp.
5. Admin mencocokkan nominal dan waktu dengan laporan PJP atau mutasi rekening.

Ini pada dasarnya QRIS TTM: merchant membagikan QRIS lewat gambar atau invoice, pelanggan mengetik nominal (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026). Konfirmasi ke PJP apakah TTM diaktifkan untuk merchant Batik Astina. Status saat ini: belum terverifikasi.

### 3.6 Cara menampilkan QRIS dengan aman

- **Tampilkan nama merchant dan NMID** di dekat QR. BI menganjurkan pengguna memverifikasi nama merchant sebelum membayar; menampilkan nama dan NMID membantu pelanggan melakukan pemeriksaan itu (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).
- **Gunakan gambar resolusi tinggi** dan uji scan dengan beberapa aplikasi: mobile banking, GoPay, OVO, DANA, ShopeePay. Jangan memakai screenshot yang dikompresi.
- **Jangan menaruh QRIS di balik login.** QRIS merchant memang publik. Yang perlu dilindungi adalah data pesanan, bukan gambar QRIS.
- **Simpan gambar di repo** (`public/pembayaran/qris-batik-astina.webp`), bukan di unggahan pengguna. Ganti gambar hanya lewat deploy yang ditinjau.
- **Tampilkan peringatan:** "Batik Astina tidak pernah meminta transfer ke rekening selain yang tertera di halaman ini." Ini membantu melawan penipuan perubahan rekening.

### 3.7 Rekonsiliasi QRIS

1. Buka laporan transaksi di aplikasi merchant PJP setiap hari.
2. Cocokkan nominal, tanggal, dan waktu dengan pesanan berstatus `menunggu_verifikasi` atau `dibayar`.
3. Cocokkan nama merchant dan NMID; pastikan transaksi masuk ke merchant yang benar.
4. Hitung selisih: total pesanan yang ditandai lunas dikurangi total settlement PJP. Selisihnya terutama berasal dari MDR dan refund; kalau ada biaya lain, catat terpisah.
5. Kalau MDR 0%, settlement kotor sama dengan nominal transaksi. Kalau MDR 0,7%, settlement bersih = nominal dikurangi 0,7% sebelum biaya lain (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026).
6. Simpan laporan settlement bulanan untuk pembukuan dan pajak. Jangan hanya mengandalkan screenshot pelanggan.

## 4. Transfer bank dan e-wallet

### 4.1 Transfer bank

Transfer bank adalah metode cadangan yang paling mudah dipahami pelanggan, tetapi paling rawan bukti palsu dan salah nominal.

Yang perlu ditampilkan:

- Nama bank.
- Nomor rekening.
- Nama pemilik rekening, harus sama dengan nama usaha atau nama yang diumumkan.
- Total persis, termasuk kode unik.
- Instruksi: "Kirim bukti dengan nama pengirim, nominal, dan waktu transfer."

Rekomendasi:

1. **Pakai rekening usaha, bukan rekening pribadi.** Memisahkan uang usaha dan pribadi memudahkan pembukuan; BI juga mencantumkan pemisahan uang usaha dan personal sebagai manfaat QRIS merchant (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).
2. **Verifikasi di aplikasi bank, bukan di screenshot.** Pastikan dana sudah masuk dan tersedia, bukan status "pending".
3. **Cocokkan nama pengirim.** Kalau nama pengirim berbeda dari nama pemesan, tanyakan dulu. Transfer dari pihak ketiga bisa menjadi tanda penipuan atau kesalahan.
4. **Jangan kirim barang sebelum dana tersedia.** Untuk pesanan besar, konfirmasi lewat panggilan WhatsApp.
5. **Waspadai perubahan rekening.** Kalau ada pesan yang mengaku dari Batik Astina dan meminta transfer ke rekening lain, abaikan. Perubahan rekening hanya lewat halaman resmi dan diumumkan lewat kanal resmi.

Biaya transfer antarbank dan biaya admin bank berbeda-beda. Jangan menambahkan biaya transfer ke pelanggan. Status biaya untuk rekening Batik Astina: belum terverifikasi.

### 4.2 E-wallet

E-wallet yang umum di Indonesia: GoPay, OVO, DANA, dan ShopeePay. QRIS merchant sudah menerima pembayaran dari aplikasi e-wallet yang terhubung, jadi nomor e-wallet terpisah sebenarnya opsional (Sumber: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx, 23 Okt 2026).

Kalau tetap menampilkan nomor e-wallet:

- Gunakan akun bisnis, bukan akun pribadi.
- Tampilkan nama pemilik akun yang sama dengan nama usaha.
- Minta bukti dengan ID transaksi, nominal, waktu, dan nama pengirim.
- Verifikasi di aplikasi e-wallet, bukan di screenshot.
- Jangan menjanjikan biaya 0% tanpa memeriksa tarif akun. Tarif dan limit e-wallet berbeda-beda; status untuk akun Batik Astina: belum terverifikasi.

Rekomendasi: **prioritaskan QRIS untuk pembayaran e-wallet.** Satu QRIS sudah mencakup GoPay, OVO, DANA, ShopeePay, dan mobile banking. Menampilkan nomor e-wallet terpisah menambah jalur rekonsiliasi tanpa manfaat besar.

### 4.3 Perbandingan metode

| Metode | Biaya merchant | Kemudahan rekonsiliasi | Bukti yang diminta | Risiko utama | Posisi |
|---|---|---|---|---|---|
| QRIS statis | 0% untuk UMi ≤ Rp500.000; 0,7% untuk UKE/UME > Rp100.000 (Sumber: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx, 23 Okt 2026) | Mudah, ada laporan PJP | Screenshot + nama merchant + nominal + waktu | QRIS palsu, nominal tidak persis | Utama |
| Transfer bank | Rp0 dari sisi merchant; biaya bank bisa berlaku | Sedang, perlu cocokkan mutasi | Screenshot + nama pengirim + nominal + waktu | Bukti palsu, transfer pihak ketiga, salah nominal | Cadangan utama |
| E-wallet | Bervariasi; belum terverifikasi | Sedang sampai sulit | Screenshot + ID transaksi + nama pengirim | Bukti palsu, akun pribadi, limit | Cadangan |
| Tunai | Rp0 | Sulit, tidak ada jejak digital | Catatan manual | Hilang, salah hitung, tidak ada audit | Hanya offline |

### 4.4 Bukti pembayaran yang cukup

Minta bukti yang memuat:

- Nominal persis.
- Tanggal dan waktu.
- Nama pengirim atau nama pemilik akun.
- Tujuan pembayaran: nama merchant atau nomor rekening.
- Status transaksi: "berhasil", bukan "menunggu" atau "diproses".
- ID transaksi atau nomor referensi.

Jangan menerima screenshot yang dipotong sehingga status dan waktu hilang. Jangan menerima foto layar yang sudah dikirim ulang berkali-kali sampai buram. Minta gambar asli lewat WhatsApp, bukan tautan yang bisa kedaluwarsa. Kalau WhatsApp mengompres gambar, minta dikirim sebagai dokumen.

### 4.5 Prosedur rekonsiliasi harian

1. Buka D1 atau ekspor CSV pesanan hari ini.
2. Kelompokkan berdasarkan status: `menunggu_konfirmasi`, `menunggu_bayar`, `menunggu_verifikasi`, `dibayar`.
3. Buka mutasi bank, aplikasi e-wallet, dan laporan PJP.
4. Cocokkan total pesanan dengan total penerimaan. Gunakan kode unik untuk membedakan pesanan bernominal sama.
5. Tandai exception: kurang bayar, lebih bayar, pengirim tidak dikenal, bukti ganda, bukti palsu.
6. Untuk kurang bayar: hubungi pelanggan, minta kekurangan, atau batalkan dan refund.
7. Untuk lebih bayar: refund selisih atau catat sebagai saldo untuk pesanan berikutnya, dengan persetujuan pelanggan.
8. Untuk pengirim tidak dikenal: tahan pesanan, minta bukti tambahan, jangan tandai lunas.
9. Cocokkan total pesanan `dibayar` dengan settlement PJP pada periode yang sama. Perhitungkan jadwal settlement (H+0, H+1, atau H+2) dan biaya pencairan; jangan menganggap semua dana masuk di hari yang sama.
10. Simpan ekspor bulanan untuk pembukuan.

## 5. Verifikasi lewat WhatsApp

### 5.1 WhatsApp Business app vs Cloud API

| Aspek | WhatsApp Business app | WhatsApp Cloud API |
|---|---|---|
| Biaya | Gratis, tanpa biaya per pesan (Sumber: https://faq.whatsapp.com/1060909311260819, 23 Okt 2026) | Berbayar per pesan sejak 1 Juli 2025; ada 1.000 pesan layanan gratis per bulan per nomor bisnis mulai 1 Oktober 2026 (Sumber: https://developers.facebook.com/docs/whatsapp/pricing, 23 Okt 2026) |
| Setup | Unduh app, isi profil bisnis, verifikasi nomor (Sumber: https://business.whatsapp.com/products/business-app-features, 23 Okt 2026) | Akun Meta Business (verifikasi bisnis untuk limit lebih tinggi), nomor bisnis, system user, webhook, template (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/overview, 23 Okt 2026) |
| Otomatisasi | Tidak ada webhook; balasan manual (Sumber: https://business.whatsapp.com/products/business-app-features, 23 Okt 2026) | Webhook, kirim pesan otomatis, template (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/overview, 23 Okt 2026) |
| Jendela layanan | Balasan manual, tidak memakai template | 24 jam customer service window; di luar itu perlu template (Sumber: https://developers.facebook.com/docs/whatsapp/pricing, 23 Okt 2026) |
| Katalog dan label | Ada katalog, label, quick reply, pesan sambutan (Sumber: https://business.whatsapp.com/products/business-app-features, 23 Okt 2026) | Perlu dibangun sendiri lewat API |
| Cocok untuk | Volume awal, verifikasi manual, satu admin | Volume besar, notifikasi otomatis, banyak agen |

Rekomendasi: **pakai WhatsApp Business app untuk MVP.** Cloud API belum memberi nilai sepadan untuk volume di bawah 100 pesanan per bulan. Cloud API baru masuk akal kalau admin perlu notifikasi otomatis, pesan keluar rutin, atau integrasi CRM (Sumber: https://developers.facebook.com/docs/whatsapp/pricing, 23 Okt 2026).

### 5.2 Click-to-chat

Format tautan:

```
https://wa.me/6285183331500?text=Halo%20Batik%20Astina...
```

Nomor memakai format internasional tanpa `+`, tanpa spasi, dan tanpa angka nol di depan. Pesan di-`encodeURIComponent`. Di ponsel, tautan membuka aplikasi WhatsApp; di desktop, membuka WhatsApp Web atau Desktop (Sumber: https://faq.whatsapp.com/5913398998672934, 23 Okt 2026).

Batas panjang teks yang bisa di-prefill belum terverifikasi. Jangan mengandalkan pesan panjang. Prefill hanya kode pesanan, total, dan ajakan singkat. Jangan prefill alamat lengkap atau nomor telepon pelanggan, karena tautan bisa tersimpan di riwayat browser atau dibagikan.

Contoh pesan prefill:

```
Halo Batik Astina, saya sudah bayar pesanan BA-261023-7K3M sebesar Rp150.123. Mohon dicek.
```

### 5.3 Alur verifikasi

1. Pelanggan membuka halaman pesanan, melihat status `menunggu_bayar`, dan membayar.
2. Pelanggan menekan "Saya sudah bayar", mengisi metode, nama pengirim, nominal, dan waktu.
3. Function mengubah status menjadi `menunggu_verifikasi` dan mengembalikan tautan WhatsApp.
4. Pelanggan mengirim gambar bukti lewat WhatsApp dengan kode pesanan di teks.
5. Admin membuka `https://admin.domainanda.com/admin/`, melihat antrean `menunggu_verifikasi`, dan mencocokkan:
   - nominal di D1,
   - mutasi bank, e-wallet, atau laporan PJP,
   - gambar bukti di WhatsApp,
   - nama pengirim dan waktu.
6. Admin menekan "Terima" atau "Tolak". Function menulis status dan kejadian.
7. Pelanggan melihat status baru di halaman pesanan. Admin mengirim pesan konfirmasi lewat WhatsApp.
8. Kalau ditolak, admin menulis alasan yang jelas. Pelanggan bisa mengirim ulang bukti.

### 5.4 Template pesan

**Pesanan dibuat:**

```
Halo {nama}, pesanan {kode} sudah kami terima.
Total sementara: Rp{total}
Kami cek stok dan ongkir dulu, lalu kirim instruksi pembayaran.
```

**Instruksi pembayaran:**

```
Pesanan {kode}
Total: Rp{total}
QRIS: {tautan}
Transfer: {bank} {rekening} a.n. {nama}
E-wallet: {nomor}
Nominal harus persis sampai 3 angka terakhir.
Setelah bayar, kirim bukti ke WhatsApp ini dengan kode {kode}.
```

**Bukti diterima:**

```
Bukti untuk {kode} sudah kami terima. Kami verifikasi maksimal 1x24 jam pada jam kerja.
```

**Lunas:**

```
Pembayaran {kode} sudah kami terima. Pesanan diproses.
```

**Ditolak:**

```
Bukti {kode} belum bisa kami cocokkan. Alasan: {alasan}.
Mohon kirim ulang bukti yang menunjukkan nominal, tanggal, dan nama pengirim.
```

**Kedaluwarsa:**

```
Pesanan {kode} sudah kedaluwarsa. Silakan buat pesanan baru.
```

### 5.5 Label dan quick reply

Gunakan label WhatsApp Business untuk status:

- `Baru`
- `Menunggu konfirmasi`
- `Menunggu bayar`
- `Menunggu verifikasi`
- `Lunas`
- `Dikirim`
- `Selesai`
- `Batal`

Gunakan quick reply untuk kalimat yang berulang:

- `/rekening`
- `/qris`
- `/alamat`
- `/status`
- `/terima`
- `/tolak`

Label dan quick reply mengurangi waktu admin, tetapi jangan dijadikan satu-satunya sumber status. Status resmi tetap di D1 (Sumber: https://business.whatsapp.com/products/business-app-features, 23 Okt 2026).

### 5.6 SLA dan eskalasi

- Konfirmasi stok dan ongkir: 1x24 jam pada hari kerja.
- Verifikasi pembayaran: 1x24 jam setelah bukti diterima.
- Pengiriman: setelah pembayaran terverifikasi.
- Kalau admin tidak merespons dalam 1x24 jam, pelanggan boleh menghubungi nomor cadangan atau membatalkan pesanan.

Tampilkan SLA ini di halaman checkout dan halaman pesanan. Jangan menjanjikan "langsung diproses" kalau verifikasi dilakukan manual.

### 5.7 Batasan WhatsApp

- Nomor WhatsApp bisa diblokir kalau dipakai untuk spam atau pesan massal. Jangan kirim broadcast ke pelanggan tanpa opt-in (Sumber: https://business.whatsapp.com/policy, 23 Okt 2026).
- Jangan mengandalkan WhatsApp sebagai satu-satunya arsip. Chat bisa terhapus, ponsel bisa hilang, dan akun bisa dipulihkan ke perangkat lain.
- Jangan menaruh data sensitif di pesan prefill.
- Jangan memakai WhatsApp pribadi untuk usaha. Gunakan WhatsApp Business dengan profil usaha yang jelas (Sumber: https://business.whatsapp.com/products/business-app-features, 23 Okt 2026).
- Kalau nomor toko berubah, update `PUBLIC_WA_NOMOR` dan redeploy. Jangan hardcode nomor di banyak tempat (Sumber: `src/data/toko.ts`, 23 Okt 2026).

## 6. Opsi arsitektur A sampai D

### 6.1 Opsi A: statis murni, WhatsApp sebagai buku pesanan

Alur: keranjang → WhatsApp → admin membalas total dan rekening → pelanggan bayar → kirim bukti → admin verifikasi manual.

| Aspek | Nilai |
|---|---|
| Biaya langsung | Rp0 |
| Kode baru | Tidak ada |
| Kelebihan | Paling cepat, tanpa D1, tanpa Function, tanpa admin baru |
| Kekurangan | Tidak ada riwayat terstruktur, rawan pesanan hilang, sulit rekonsiliasi, tidak ada halaman status |
| Cocok untuk | Di bawah 10 pesanan per bulan, satu admin, semua pesanan 1 kg Jawa |

Opsi A adalah kondisi saat ini. Jangan memaksakan sistem kalau volume masih sangat kecil. Tetapi begitu ada 20 pesanan per bulan, chat akan menjadi buku pesanan yang buruk.

### 6.2 Opsi B: statis plus spreadsheet

Alur: checkout statis → Google Forms atau Apps Script → Google Sheets → admin update status → WhatsApp.

| Aspek | Nilai |
|---|---|
| Biaya langsung | Rp0 |
| Kode baru | Sedikit (form atau Apps Script) |
| Kelebihan | Mudah dipahami, bisa diekspor, tanpa D1 |
| Kekurangan | Data pribadi di Google Sheets, tidak ada autentikasi yang kuat, rawan edit manual, tidak ada audit, sulit dipakai dua admin |
| Cocok untuk | Sementara, sambil menyiapkan D1 |

Opsi B lebih baik daripada chat, tetapi bukan arsitektur jangka panjang. Spreadsheet tidak punya transaksi, validasi harga, atau kontrol akses yang setara D1. Jangan menyimpan bukti transfer di spreadsheet publik.

### 6.3 Opsi C: statis plus Pages Functions plus D1 (rekomendasi)

Alur:

```
Browser (Astro statis)
  │  POST /api/pesanan
  ▼
Pages Function (functions/api/pesanan.ts)
  │  binding DB
  ▼
D1 (pesanan, item, kejadian)
  ▲
  │  GET /api/admin/pesanan (JWT Access)
Admin (halaman statis /admin, Access)
```

| Aspek | Nilai |
|---|---|
| Biaya langsung | Rp0 pada tier gratis Cloudflare untuk volume ini (Sumber: https://developers.cloudflare.com/pages/functions/pricing/ dan https://developers.cloudflare.com/d1/platform/pricing/, 23 Okt 2026) |
| Kode baru | Function pembayaran di `functions/api/` (folder sudah ada), halaman checkout, halaman pesanan, halaman admin, skema D1 |
| Kelebihan | Riwayat terstruktur, status jelas, audit, bisa diekspor, tetap statis |
| Kekurangan | Perlu deploy Function, D1, Access, dan pemeliharaan skema |
| Cocok untuk | 20 sampai 100 pesanan per bulan |

Batas tier gratis yang relevan:

- Workers Free: 100.000 request per hari, CPU 10 ms per invocation, memori 128 MB, 50 subrequest, 64 environment variable, 5 KB per variable (Sumber: https://developers.cloudflare.com/workers/platform/limits/, 23 Okt 2026).
- D1 Free: 5 juta baris dibaca per hari, 100.000 baris ditulis per hari, 5 GB penyimpanan, tanpa biaya egress (Sumber: https://developers.cloudflare.com/d1/platform/pricing/, 23 Okt 2026).

Dengan 100 pesanan per bulan, beban D1 sangat kecil. Setiap pesanan kira-kira 5 sampai 10 baris tulis (pesanan, item, kejadian), jadi 1.000 baris tulis per bulan masih jauh di bawah 100.000 per hari.

**Tanpa Astro adapter.** Folder `functions/` sudah ada untuk `/api/ongkir` dan `/api/area`. Cloudflare Pages membacanya di root dan menyajikan `dist/` sebagai aset statis. Ini bukan SSR Astro. Function pembayaran ditulis sebagai file TypeScript atau JavaScript di `functions/api/`, bukan di `src/pages/api/` (Sumber: https://developers.cloudflare.com/pages/functions/routing/ dan `functions/api/ongkir.js`, 23 Okt 2026).

**`_routes.json`.** Karena folder `functions/` sudah ada, Cloudflare Pages memanggil Function untuk semua request secara default. Batasi dengan `_routes.json` agar hanya `/api/*` yang memicu Function; aset statis tetap gratis dan tidak terkena hit Function (Sumber: https://developers.cloudflare.com/pages/functions/routing/, 23 Okt 2026).

```json
{
  "version": 1,
  "include": ["/api/*"],
  "exclude": []
}
```

Batas 100 aturan include/exclude. Aturan exclude menang atas include (Sumber: https://developers.cloudflare.com/pages/functions/routing/, 23 Okt 2026).

### 6.4 Opsi D: payment gateway atau Scalev

Opsi D memindahkan verifikasi ke pihak ketiga. Pelanggan memilih metode di halaman gateway, gateway mengirim webhook, dan status pesanan berubah otomatis.

| Penyedia | QRIS | Biaya tetap | Catatan |
|---|---|---|---|
| Midtrans | 0,7% termasuk PPN | Tidak ada setup atau biaya bulanan | VA Rp4.000; GoPay/ShopeePay 2%; DANA/OVO 1,5% (Sumber: https://www.midtrans.com/id/biaya, 23 Okt 2026) |
| Xendit | 0,70% termasuk PPN untuk transaksi di atas Rp100.000 | Biaya proses Rp4.000 | Total 0,7% + Rp4.000 per transaksi (Sumber: https://www.xendit.co/en-id/pricing/, 23 Okt 2026) |
| Duitku | 0,7% termasuk PPN | Tidak ada biaya bulanan | VA Rp1.500 sampai Rp5.000; e-wallet 1,67% sampai 4%; tidak ada fasilitas refund (Sumber: https://www.duitku.com/harga/, 23 Okt 2026) |
| iPaymu | ≤ Rp100.000: 0,5% (H+0, ditambah 1,8%) atau 0,5% (H+2); > Rp100.000: 0,7% (H+0, ditambah 1,8%) atau 0,7% (H+2) | Tidak ada aktivasi atau bulanan | Withdrawal BI-FAST Rp3.000; transfer online Rp7.500; e-wallet 3,5% (Sumber: https://ipaymu.com/id/pricing/, 23 Okt 2026) |
| Scalev Lite | 5% dari transaksi | Rp57.000 per bulan | Manual bank transfer 0%; biaya provider ditambah PPN 11% pada langganan (Sumber: https://scalev.id/plan dan `docs/PILOT-SCALEV.md`, 23 Okt 2026) |
| Scalev Basic | 1% dari transaksi | Rp147.000 per bulan | Storefront API hanya di Basic ke atas; manual bank transfer 0% (Sumber: https://scalev.id/plan dan `docs/PILOT-SCALEV.md`, 23 Okt 2026) |

Catatan iPaymu: angka "ditambah 1,8%" adalah komponen tambahan yang tercantum di halaman harga; halaman itu tidak merinci dasar perhitungannya. Untuk transaksi di atas Rp100.000 dengan pencairan H+2, biayanya 0,7%. Konfirmasi ulang ke iPaymu karena struktur harga mudah berubah (Sumber: https://ipaymu.com/id/pricing/, 23 Okt 2026).

### 6.5 Simulasi biaya

Asumsi: 100 pesanan per bulan, rata-rata Rp150.000, GMV Rp15.000.000. Ini asumsi, bukan data Batik Astina.

| Opsi | Biaya langsung per bulan | Biaya per pesanan | Waktu admin per bulan | Catatan |
|---|---|---|---|---|
| A: WhatsApp saja | Rp0 | Rp0 | 8 sampai 18 jam | Tidak ada ledger |
| B: Spreadsheet | Rp0 | Rp0 | 8 sampai 18 jam | Plus risiko data |
| C: Functions + D1 | Rp0 | Rp0 | 4 sampai 8 jam | Tier gratis |
| D: Midtrans QRIS | Rp105.000 | Rp1.050 | 1 sampai 2 jam | 0,7% |
| D: Xendit QRIS | Rp505.000 | Rp5.050 | 1 sampai 2 jam | 0,7% + Rp4.000, sekitar 3,37% |
| D: Duitku QRIS | Rp105.000 | Rp1.050 | 1 sampai 2 jam | 0,7% |
| D: iPaymu QRIS > Rp100.000 H+2 | Rp105.000 | Rp1.050 | 1 sampai 2 jam | Plus biaya pencairan |
| D: iPaymu QRIS > Rp100.000 H+0 | Rp375.000 | Rp3.750 | 1 sampai 2 jam | 0,7% + 1,8% |
| D: Scalev Lite | Rp813.270 | Rp8.133 | 0 sampai 1 jam | Rp57.000 + PPN + 5% |
| D: Scalev Basic | Rp313.170 | Rp3.132 | 0 sampai 1 jam | Rp147.000 + PPN + 1% |
| QRIS manual UMi | Rp0 | Rp0 | 4 sampai 8 jam | MDR 0% |
| QRIS manual UKE/UME | Rp105.000 | Rp1.050 | 4 sampai 8 jam | MDR 0,7% |

Angka Scalev: Lite Rp57.000 + PPN 11% = Rp63.270, ditambah 5% dari Rp15.000.000 = Rp750.000, total Rp813.270. Basic Rp147.000 + PPN 11% = Rp163.170, ditambah 1% dari Rp15.000.000 = Rp150.000, total Rp313.170. Sumber: https://scalev.id/plan dan `docs/PILOT-SCALEV.md` (diakses 23 Oktober 2026).

**Cara membaca tabel:**

- Kalau Batik Astina terdaftar sebagai UMi, QRIS manual punya biaya langsung Rp0. Gateway tetap menawarkan otomatisasi, tetapi Anda membayar Rp105.000 per bulan untuk menghilangkan beberapa jam kerja admin.
- Kalau Batik Astina terdaftar sebagai UKE atau UME, MDR manual 0,7% sama dengan Midtrans atau Duitku. Dalam skenario ini, gateway memberi otomatisasi tanpa biaya MDR tambahan, jadi gateway lebih menarik begitu waktu admin menjadi masalah.
- Xendit paling mahal untuk tiket kecil karena biaya tetap Rp4.000. Pada Rp150.000, biaya efektifnya sekitar 3,37%, bukan 0,7%.
- Scalev bukan gateway murah untuk volume ini. Scalev masuk akal kalau Anda ingin storefront siap pakai dan tidak ingin memelihara kode.

**Ambang keputusan sederhana:**

```
Biaya gateway per bulan = tarif x GMV + biaya tetap
Penghematan admin = jam yang dihemat x nilai jam admin
Pindah ke gateway jika penghematan admin > biaya gateway + biaya integrasi
```

Contoh: kalau gateway menghemat 4 jam per bulan dan waktu admin dihargai Rp30.000 per jam, penghematannya Rp120.000 per bulan. Bandingkan dengan Midtrans Rp105.000 per bulan. Pada titik itu, gateway hampir seri, tetapi belum termasuk biaya integrasi dan pemeliharaan. Ukur dua bulan sebelum memutuskan. Jangan memakai angka ini sebagai keputusan final.

### 6.6 Rekomendasi arsitektur

**Pilih C sekarang, siapkan D sebagai rencana.**

- C cukup untuk 20 sampai 100 pesanan per bulan, tetap memakai situs statis, dan memberi data yang dibutuhkan untuk menghitung apakah D layak.
- A hanya untuk volume di bawah 10 pesanan per bulan atau masa transisi.
- B hanya untuk masa transisi singkat, maksimal satu bulan.
- D ditunda sampai ada data volume, waktu admin, dan exception rate.

## 7. Kontrak environment

### 7.1 Prinsip

1. **Build-time untuk data tampilan publik.** `PUBLIC_*` di Astro diganti saat build dan ikut ke HTML/JS. Cocok untuk nomor WhatsApp, gambar QRIS, nama merchant, NMID, nama bank, nomor rekening, dan site key Turnstile (Sumber: https://docs.astro.build/en/guides/environment-variables/, 23 Okt 2026).
2. **Runtime untuk secret dan binding.** Function membaca `context.env`. Secret tidak boleh masuk ke `PUBLIC_*` (Sumber: https://developers.cloudflare.com/pages/functions/bindings/, 23 Okt 2026).
3. **Jangan hardcode.** Semua nilai yang bisa berubah per environment masuk env. Kode hanya berisi nama variabel dan nilai default yang aman.
4. **Gagal cepat.** Kalau variabel wajib tidak ada, Function mengembalikan 500 dengan pesan generik dan log nama variabel yang hilang, bukan nilainya.
5. **Preview terpisah.** `ORDER_TOKEN_SECRET`, `CF_ACCESS_AUD`, dan `ORDER_BASE_URL` untuk preview harus berbeda dari production. Token preview tidak boleh berlaku di production.

### 7.2 Variabel build-time

| Variabel | Contoh | Publik | Dipakai di | Catatan |
|---|---|---|---|---|
| `PUBLIC_WA_NOMOR` | `6285183331500` | Ya | Halaman dan tautan WhatsApp | Ganti di satu tempat; redeploy setelah berubah (Sumber: `src/data/toko.ts`, 23 Okt 2026) |
| `PUBLIC_QRIS_GAMBAR` | `/pembayaran/qris-batik-astina.webp` | Ya | Checkout dan halaman pesanan | File statis di `public/` |
| `PUBLIC_QRIS_MERCHANT` | `Batik Astina` | Ya | Checkout | Harus sama dengan nama di aplikasi pembayaran |
| `PUBLIC_QRIS_NMID` | `ID...` | Ya | Checkout | NMID dari PJP |
| `PUBLIC_BANK_NAMA` | `BCA` | Ya | Checkout | Nama bank |
| `PUBLIC_BANK_REKENING` | `1234567890` | Ya | Checkout | Rekening usaha |
| `PUBLIC_BANK_ATAS_NAMA` | `Batik Astina` | Ya | Checkout | Harus sama dengan nama rekening |
| `PUBLIC_EWALLET_GOPAY` | `0812...` | Ya | Checkout | Kosongkan kalau tidak dipakai |
| `PUBLIC_EWALLET_DANA` | `0812...` | Ya | Checkout | Kosongkan kalau tidak dipakai |
| `PUBLIC_TURNSTILE_SITE_KEY` | `0x4AAA...` | Ya | Form checkout | Site key Turnstile |
| `PUBLIC_SITE_URL` | `https://webastina.pages.dev` | Ya | Canonical dan tautan | Ganti dengan domain produksi |

`PUBLIC_*` tidak boleh berisi token, secret, atau kredensial. Semua yang ada di `PUBLIC_*` harus dianggap publik (Sumber: https://docs.astro.build/en/guides/environment-variables/, 23 Okt 2026).

### 7.3 Variabel runtime

| Variabel | Secret | Contoh | Catatan |
|---|---|---|---|
| `DB` | Binding, bukan string | Binding D1 | Jangan disimpan sebagai teks di env |
| `ORDER_TOKEN_SECRET` | Ya | 32 byte acak, base64 | Untuk HMAC token; beda per environment |
| `ORDER_BASE_URL` | Tidak | `https://webastina.pages.dev` | Untuk tautan di pesan dan redirect |
| `ORDER_TTL_JAM` | Tidak | `48` | Batas konfirmasi dan bayar |
| `ADMIN_WA` | Tidak | `6285183331500` | Nomor admin untuk tautan bukti |
| `TURNSTILE_SECRET_KEY` | Ya | `0x4AAA...` | Verifikasi server-side |
| `CF_ACCESS_TEAM_DOMAIN` | Tidak | `batikastina.cloudflareaccess.com` | Domain tim Access |
| `CF_ACCESS_AUD` | Tidak, tapi server-only | `...` | Audience tag aplikasi Access |
| `ADMIN_EMAILS` | Tidak | `owner@example.com,admin@example.com` | Daftar email yang boleh masuk |
| `SWEEP_SECRET` | Ya | 32 byte acak | Untuk sweep terjadwal |
| `R2` | Binding, opsional | Binding R2 | Hanya kalau unggah bukti |
| `ENVIRONMENT` | Tidak | `production` | Untuk log dan perilaku |

`CF_ACCESS_AUD` bukan rahasia, tetapi jangan dimasukkan ke `PUBLIC_*` karena hanya dipakai server. `ORDER_TOKEN_SECRET` dan `TURNSTILE_SECRET_KEY` wajib disimpan sebagai secret terenkripsi di dashboard Cloudflare (Sumber: https://developers.cloudflare.com/pages/functions/bindings/, 23 Okt 2026).

Function ongkir dan area yang sudah ada memakai `MENGANTAR_API_KEY`, `MENGANTAR_ORIGIN_ID`, `MENGANTAR_HANDLING_RP`, `RAJAONGKIR_API_KEY`, `RAJAONGKIR_ORIGIN_ID`, `RAJAONGKIR_COURIERS`, dan `*_BASE_URL`. Jangan menghapus atau menimpa variabel itu saat menambahkan variabel pembayaran (Sumber: `functions/api/ongkir.js` dan `functions/api/area.js`, 23 Okt 2026).

### 7.4 Contoh `.env` lokal

```dotenv
PUBLIC_WA_NOMOR=6285183331500
PUBLIC_QRIS_GAMBAR=/pembayaran/qris-batik-astina.webp
PUBLIC_QRIS_MERCHANT=Batik Astina
PUBLIC_QRIS_NMID=IDXXXXXXXXXXXX
PUBLIC_BANK_NAMA=BCA
PUBLIC_BANK_REKENING=1234567890
PUBLIC_BANK_ATAS_NAMA=Batik Astina
PUBLIC_EWALLET_GOPAY=
PUBLIC_EWALLET_DANA=
PUBLIC_TURNSTILE_SITE_KEY=0x4AAAAAAA
PUBLIC_SITE_URL=http://localhost:4321
```

### 7.5 Contoh `.dev.vars` lokal

```dotenv
ORDER_TOKEN_SECRET=ganti-dengan-32-byte-acak-base64
ORDER_BASE_URL=http://localhost:8788
ORDER_TTL_JAM=48
ADMIN_WA=6285183331500
TURNSTILE_SECRET_KEY=0x4AAAAAAA
CF_ACCESS_TEAM_DOMAIN=batikastina.cloudflareaccess.com
CF_ACCESS_AUD=ganti-dengan-audience-tag
ADMIN_EMAILS=owner@example.com
SWEEP_SECRET=ganti-dengan-32-byte-acak-base64
ENVIRONMENT=development
```

`.env` dan `.dev.vars` sudah diabaikan git (Sumber: `.gitignore`, 23 Okt 2026). Jangan mengirim file ini ke chat, tiket, atau screenshot.

### 7.6 Konfigurasi Cloudflare Pages

1. Buat project Pages, hubungkan repo, build command `npm run build`, output `dist`.
2. Set environment variable production dan preview di dashboard. Pages memakai variabel yang sama untuk build dan runtime Function (Sumber: https://developers.cloudflare.com/pages/configuration/build-configuration/, 23 Okt 2026).
3. Tambahkan binding D1 `DB` di Settings, Functions, D1 bindings. Pilih database production untuk production dan database terpisah untuk preview (Sumber: https://developers.cloudflare.com/pages/functions/bindings/, 23 Okt 2026).
4. Tambahkan secret `ORDER_TOKEN_SECRET`, `TURNSTILE_SECRET_KEY`, dan `SWEEP_SECRET` lewat tombol encrypt. Jangan menyimpan secret di `wrangler.toml` yang di-commit.
5. Tambahkan `_routes.json` di `public/` agar hanya `/api/*` yang memicu Function.
6. Tambahkan custom domain `www.domainanda.com` dan `admin.domainanda.com` (keduanya placeholder). Pasang Access untuk seluruh hostname `admin.domainanda.com`, bukan hanya path tertentu, supaya halaman admin dan API admin berada di belakang kebijakan yang sama.
7. Aktifkan Turnstile untuk form checkout. Site key di `PUBLIC_TURNSTILE_SITE_KEY`, secret di `TURNSTILE_SECRET_KEY` (Sumber: https://developers.cloudflare.com/turnstile/, 23 Okt 2026).

**Peringatan:** `*.pages.dev` tetap bisa diakses langsung. Access di `admin.domainanda.com` tidak menutup `project.pages.dev`. Karena itu, Function admin wajib memvalidasi JWT Access; request tanpa JWT dari `pages.dev` harus ditolak. Halaman admin statis di `pages.dev` boleh terbuka, tetapi tanpa data karena API menolak (Sumber: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/, 23 Okt 2026). Karena satu proyek Pages, shell `/admin/` juga bisa diakses dari domain publik; itu hanya HTML/JS tanpa data. Jangan menaruh data sensitif di HTML statis. Kalau belum punya domain yang aktif di Cloudflare, jangan membuka admin web di `pages.dev`; pakai ekspor D1 dan verifikasi lewat WhatsApp sampai domain siap.

### 7.7 Local development

- `npm run dev` menjalankan Astro dan halaman statis. Function `/api/area`, `/api/ongkir`, dan Function pembayaran tidak ikut berjalan.
- Untuk menguji Function, jalankan `npm run build`, lalu `npx wrangler pages dev dist --d1=DB=<id-database>`. Ini memakai D1 lokal dan `.dev.vars` (Sumber: https://developers.cloudflare.com/pages/functions/local-development/, 23 Okt 2026).
- Tambahkan `wrangler` sebagai devDependency. Versi yang cocok dengan Astro 7 belum diuji di repo ini; status: belum terverifikasi.
- Uji alur dengan `curl` atau halaman checkout di `http://localhost:8788`.

### 7.8 Rotasi dan perubahan

- Ganti `ORDER_TOKEN_SECRET` secara berkala, misalnya setiap 6 bulan. Rotasi akan membatalkan token lama; lakukan saat tidak ada pesanan aktif, atau simpan versi kunci (`token_key_id`) agar tautan lama tetap bisa diverifikasi sampai pesanan selesai.
- Ganti `TURNSTILE_SECRET_KEY` hanya bersamaan dengan site key baru.
- Ganti nomor rekening lewat deploy, bukan lewat pesan WhatsApp. Setelah deploy, cek halaman checkout dan halaman pesanan.
- Simpan riwayat perubahan konfigurasi di commit atau changelog. Jangan mengubah env production tanpa catatan.

## 8. Alur konkret Batik Astina

### 8.1 Halaman dan route

| Route | Jenis | Fungsi |
|---|---|---|
| `/keranjang/` | Statis, sudah ada | Daftar item, cek ongkir, tombol lanjut checkout |
| `/checkout/` | Statis, baru | Form pembeli, ringkasan, Turnstile, tombol buat pesanan |
| `/pesanan/` | Statis, baru | Status pesanan, instruksi bayar, tombol bukti |
| `/admin/` | Statis, baru, Access | Antrean dan detail pesanan |
| `/privasi/` | Statis, baru | Kebijakan privasi dan kontak |
| `/api/area` | Function, sudah ada | Pencarian area ongkir |
| `/api/ongkir` | Function, sudah ada | Perhitungan ongkir |
| `/api/pesanan` | Function | Membuat pesanan |
| `/api/pesanan/[kode]` | Function | Membaca status dengan token |
| `/api/pesanan/[kode]/bukti` | Function | Mengirim metadata bukti |
| `/api/admin/pesanan` | Function, Access | Daftar pesanan |
| `/api/admin/pesanan/[kode]/konfirmasi` | Function, Access | Konfirmasi stok dan ongkir |
| `/api/admin/pesanan/[kode]/verifikasi` | Function, Access | Terima atau tolak pembayaran |
| `/api/admin/pesanan/[kode]/token` | Function, Access | Reset token kalau respons hilang |
| `/api/admin/sweep` | Function, Access atau secret | Tandai pesanan kedaluwarsa |

### 8.2 Alur pelanggan

1. Pelanggan membuka `/keranjang/`, memilih model dan warna, lalu menekan "Lanjut ke checkout".
2. `/checkout/` membaca `localStorage` dengan kunci `batik-astina-keranjang-v1`. Item berisi `{slug, warna, qty}` (Sumber: `src/scripts/keranjang.ts`, 23 Okt 2026).
3. Halaman menampilkan ringkasan, pilihan zona, perkiraan ongkir, dan form nama, WhatsApp, alamat, catatan.
4. Pelanggan menyetujui pemrosesan data dan menyelesaikan Turnstile.
5. Pelanggan menekan "Buat pesanan". Browser mengirim `POST /api/pesanan` dengan `Idempotency-Key`.
6. Function memvalidasi input, menghitung ulang harga dari `harga.ts`, menghitung ongkir dari `ongkir.ts`, menambahkan kode unik, dan menyimpan pesanan berstatus `menunggu_konfirmasi`.
7. Function mengembalikan `kode`, `token`, dan total. Browser menyimpan token di `sessionStorage` dan mengarahkan ke `/pesanan/?kode=BA-...` dengan token di fragmen (`#t=...`), bukan di query string.
8. Halaman pesanan menampilkan "Menunggu konfirmasi stok dan ongkir" dan tombol WhatsApp. Pelanggan diminta menunggu, belum membayar.
9. Admin mengonfirmasi stok, warna, berat, dan ongkir. Function mengubah status menjadi `menunggu_bayar` dan mengirim total final.
10. Pelanggan membayar lewat QRIS, transfer bank, atau e-wallet dengan nominal persis.
11. Pelanggan menekan "Saya sudah bayar", mengisi metode, nama pengirim, nominal, waktu, dan catatan. Function mengubah status menjadi `menunggu_verifikasi`.
12. Halaman menampilkan tautan WhatsApp. Pelanggan mengirim gambar bukti dengan kode pesanan.
13. Admin memverifikasi dan menekan "Terima". Status menjadi `dibayar`.
14. Pelanggan melihat status "Pembayaran diterima". Admin memproses pengiriman.
15. Setelah resi tersedia, admin menandai `dikirim`; setelah barang diterima, `selesai`.

### 8.3 Alur admin

1. Buka `https://admin.domainanda.com/admin/`. Cloudflare Access meminta login email.
2. Function memvalidasi JWT Access. Kalau email tidak ada di `ADMIN_EMAILS`, tolak 403.
3. Antrean `menunggu_konfirmasi`: cek stok, warna, berat, dan ongkir. Sesuaikan ongkir kalau perlu, lalu konfirmasi.
4. Antrean `menunggu_verifikasi`: buka detail, lihat metadata bukti, buka WhatsApp, cocokkan dengan mutasi bank, e-wallet, atau laporan PJP.
5. Tekan "Terima" atau "Tolak". Tulis alasan penolakan yang spesifik.
6. Antrean `dibayar`: siapkan barang, masukkan kurir dan resi, tandai `dikirim`.
7. Setiap hari, ekspor CSV dan cocokkan total dengan penerimaan.
8. Setiap bulan, ekspor laporan lengkap dan simpan untuk pembukuan.

### 8.4 Kontrak API

**Membuat pesanan:**

```http
POST /api/pesanan
Content-Type: application/json
Idempotency-Key: 5f0c2b1e-...
```

```json
{
  "items": [
    { "slug": "kaftan-astina", "warna": "biru-muda", "qty": 1 }
  ],
  "pembeli": {
    "nama": "Siti",
    "wa": "6281234567890",
    "alamat": "Jl. Contoh No. 1, Pekalongan",
    "zona": "jawa",
    "catatan": "Tolong packing rapi"
  },
  "turnstileToken": "..."
}
```

Respons 201:

```json
{
  "kode": "BA-261023-7K3M",
  "token": "43-karakter-base64url",
  "status": "menunggu_konfirmasi",
  "subtotal": 135000,
  "ongkir": 15000,
  "kodeUnik": 123,
  "total": 150123,
  "expiresAt": "2026-10-25T10:00:00.000Z"
}
```

Error:

- 400: input tidak valid, item tidak dikenal, qty di luar batas.
- 403: Turnstile gagal.
- 409: `Idempotency-Key` sudah dipakai. Kembalikan kode pesanan yang ada, tanpa token. Pelanggan diarahkan ke WhatsApp untuk meminta tautan baru.
- 429: terlalu banyak percobaan.
- 500: kesalahan server.

**Membaca pesanan:**

```http
GET /api/pesanan/BA-261023-7K3M
Authorization: Bearer <token>
```

Respons:

```json
{
  "kode": "BA-261023-7K3M",
  "status": "menunggu_bayar",
  "subtotal": 135000,
  "ongkir": 15000,
  "kodeUnik": 123,
  "total": 150123,
  "items": [
    { "nama": "Kaftan Astina", "warna": "Biru Muda", "qty": 1, "harga": 135000 }
  ],
  "pembeli": {
    "nama": "Siti",
    "wa": "6281234567890",
    "alamat": "Jl. Contoh No. 1, Pekalongan"
  },
  "instruksi": {
    "qris": { "gambar": "/pembayaran/qris-batik-astina.webp", "merchant": "Batik Astina", "nmid": "ID..." },
    "bank": { "nama": "BCA", "rekening": "1234567890", "atasNama": "Batik Astina" },
    "ewallet": []
  },
  "timeline": [
    { "status": "menunggu_konfirmasi", "pada": "2026-10-23T10:00:00.000Z" },
    { "status": "menunggu_bayar", "pada": "2026-10-23T11:00:00.000Z" }
  ],
  "expiresAt": "2026-10-25T10:00:00.000Z"
}
```

Jangan mengembalikan `token_hash`, catatan admin, atau data pesanan lain. Untuk kode yang tidak ada atau token yang salah, kembalikan 404 yang sama. Jangan membedakan "kode tidak ditemukan" dan "token salah" agar kode pesanan tidak bisa dienumerasi.

**Mengirim bukti:**

```http
POST /api/pesanan/BA-261023-7K3M/bukti
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "metode": "qris",
  "namaPengirim": "Siti",
  "nominal": 150123,
  "waktu": "2026-10-23T12:15:00+07:00",
  "catatan": "Dari aplikasi BCA mobile"
}
```

Respons:

```json
{
  "status": "menunggu_verifikasi",
  "waUrl": "https://wa.me/6285183331500?text=..."
}
```

Tidak ada unggahan gambar di endpoint ini. Gambar dikirim lewat WhatsApp. Kalau nanti perlu unggah, tambahkan endpoint terpisah dengan R2 privat dan batas ukuran.

**Admin:**

Header `Cf-Access-Jwt-Assertion` pada contoh di bawah ditambahkan oleh Cloudflare Access. JavaScript admin cukup mengirim cookie Access; jangan mencoba mengisi header itu dari browser.

```http
GET /api/admin/pesanan?status=menunggu_verifikasi&limit=50
Cf-Access-Jwt-Assertion: <jwt>
```

```http
POST /api/admin/pesanan/BA-261023-7K3M/konfirmasi
Content-Type: application/json
Cf-Access-Jwt-Assertion: <jwt>

{ "ongkirFinal": 15000, "catatan": "Stok tersedia" }
```

```http
POST /api/admin/pesanan/BA-261023-7K3M/verifikasi
Content-Type: application/json
Cf-Access-Jwt-Assertion: <jwt>

{ "aksi": "terima", "catatan": "Dana masuk, nama pengirim cocok" }
```

```http
POST /api/admin/pesanan/BA-261023-7K3M/token
Cf-Access-Jwt-Assertion: <jwt>
```

Respons reset token mengembalikan token baru. Admin mengirim tautan baru lewat WhatsApp. Tindakan ini dicatat di `pesanan_kejadian`.

JavaScript admin tidak perlu mengirim header `Cf-Access-Jwt-Assertion`. Header itu ditambahkan Cloudflare Access setelah cookie Access divalidasi (Sumber: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/, 23 Okt 2026). Function tetap memverifikasi signature, `iss`, `aud`, `exp`, `nbf`, dan email, jadi header palsu dari `pages.dev` atau dari klien lain tetap ditolak.

### 8.5 Skema D1

```sql
CREATE TABLE pesanan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu_konfirmasi'
    CHECK (status IN ('menunggu_konfirmasi','menunggu_bayar','menunggu_verifikasi','dibayar','dikirim','selesai','ditolak','kedaluwarsa','dibatalkan')),
  nama TEXT NOT NULL,
  wa TEXT NOT NULL,
  alamat TEXT NOT NULL,
  zona TEXT NOT NULL,
  catatan TEXT,
  subtotal INTEGER NOT NULL,
  ongkir INTEGER NOT NULL,
  kode_unik INTEGER NOT NULL CHECK (kode_unik BETWEEN 1 AND 999),
  total INTEGER NOT NULL,
  total_aktif INTEGER UNIQUE,
  metode TEXT,
  bukti_json TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  verified_at TEXT,
  verified_by TEXT,
  idempotency_key TEXT UNIQUE
);

CREATE TABLE pesanan_item (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id INTEGER NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  warna TEXT NOT NULL,
  qty INTEGER NOT NULL,
  harga_satuan INTEGER NOT NULL,
  nama_snapshot TEXT NOT NULL
);

CREATE TABLE pesanan_kejadian (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id INTEGER NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  dari_status TEXT,
  ke_status TEXT NOT NULL,
  aktor TEXT NOT NULL,
  catatan TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_pesanan_status ON pesanan(status, created_at);
CREATE INDEX idx_pesanan_expires ON pesanan(expires_at);
CREATE INDEX idx_pesanan_wa ON pesanan(wa, created_at);
```

`total_aktif` dipakai untuk mencegah dua pesanan dengan total yang sama masuk antrean verifikasi. Isi dengan `total` saat pesanan dibuat; set `NULL` saat status menjadi `dibayar`, `kedaluwarsa`, atau `dibatalkan`. Untuk `ditolak`, pertahankan nilai sampai admin memutuskan apakah pesanan dibuka kembali; kalau dibuka kembali ke `menunggu_bayar`, pastikan `total_aktif` masih unik. SQLite mengizinkan banyak `NULL` di kolom unik, jadi trik ini portabel tanpa indeks parsial. Status yang memegang `total_aktif` adalah `menunggu_konfirmasi`, `menunggu_bayar`, `menunggu_verifikasi`, dan `ditolak`.

`bukti_json` menyimpan metadata bukti, bukan gambar. Contoh:

```json
{
  "metode": "qris",
  "namaPengirim": "Siti",
  "nominal": 150123,
  "waktu": "2026-10-23T12:15:00+07:00",
  "catatan": "Dari aplikasi BCA mobile"
}
```

### 8.6 Status dan transisi

| Dari | Ke | Pemicu | Aktor |
|---|---|---|---|
| `menunggu_konfirmasi` | `menunggu_bayar` | Stok dan ongkir dikonfirmasi | Admin |
| `menunggu_konfirmasi` | `kedaluwarsa` | Melewati `expires_at` | Sistem |
| `menunggu_bayar` | `menunggu_verifikasi` | Pelanggan mengirim metadata bukti | Pelanggan |
| `menunggu_bayar` | `kedaluwarsa` | Melewati `expires_at` | Sistem |
| `menunggu_verifikasi` | `dibayar` | Dana cocok | Admin |
| `menunggu_verifikasi` | `ditolak` | Bukti tidak cocok | Admin |
| `ditolak` | `menunggu_bayar` | Pelanggan mengirim bukti baru, admin membuka kembali | Admin |
| `dibayar` | `dikirim` | Resi tersedia | Admin |
| `dikirim` | `selesai` | Barang diterima | Admin |
| `menunggu_konfirmasi`, `menunggu_bayar`, `ditolak` | `dibatalkan` | Permintaan pelanggan atau admin | Admin |

`menunggu_verifikasi` tidak boleh otomatis kedaluwarsa dan tidak boleh langsung dibatalkan. Pelanggan sudah membayar; admin harus menerima, menolak dengan alasan, atau menyelesaikan refund lebih dulu. Sweep hanya menandai pesanan `menunggu_verifikasi` yang terlalu lama di antrean, tanpa mengubah status.

### 8.7 Kode pesanan dan token

**Kode pesanan:** `BA-YYMMDD-XXXX`.

- `YYMMDD` adalah tanggal dibuat dalam WIB.
- `XXXX` adalah 4 karakter dari alfabet Crockford base32: `0123456789ABCDEFGHJKMNPQRSTVWXYZ`. Tidak ada `I`, `L`, `O`, atau `U` sesuai alfabet tersebut.
- Setiap karakter dipilih dari byte acak modulo 32. Karena 256 habis dibagi 32, tidak ada bias modulo.
- Cek keunikan di D1; ulangi maksimal 5 kali kalau bentrok.
- Jangan memakai ID berurutan di kode publik. Kode acak menyulitkan enumerasi, walaupun token tetap lapisan utama.

**Kode unik:** 3 digit dari `001` sampai `999`. Pilih acak, jangan `000`, lalu pastikan `total_aktif` belum dipakai. Kalau semua nilai habis untuk pesanan aktif (praktis tidak mungkin pada volume ini), minta admin menutup pesanan lama sebelum membuat yang baru.

**Token:**

- 32 byte acak dari `crypto.getRandomValues`, di-encode base64url menjadi sekitar 43 karakter.
- Simpan `HMAC-SHA-256(ORDER_TOKEN_SECRET, token)` sebagai hex, bukan token asli. Kalau database bocor, token tidak bisa dipakai langsung.
- Pakai Web Crypto (`crypto.subtle.sign`) untuk HMAC. Jangan memakai bcrypt atau argon2 untuk token pesanan; keduanya dirancang untuk password dan bisa melewati batas CPU 10 ms di Workers Free (Sumber: https://developers.cloudflare.com/workers/platform/limits/, 23 Okt 2026).
- Kirim token ke browser hanya sekali, di body respons JSON. Browser menaruhnya di fragmen URL `#t=...` dan `sessionStorage`.
- API membandingkan hash dengan constant-time compare. Jangan memakai `===` biasa untuk perbandingan rahasia.
- Token berlaku selama pesanan belum direset admin. Jangan mencabut akses ke pesanan yang sudah dibayar hanya karena `expires_at` lewat; `expires_at` hanya menghentikan pesanan yang belum dibayar.
- Kalau token hilang karena respons terputus, admin memakai endpoint reset token dan mengirim tautan baru lewat WhatsApp. Jangan menyimpan token asli di D1 hanya untuk kenyamanan.

**Mengapa fragmen:** fragmen tidak dikirim ke server, tidak masuk access log, dan tidak dikirim sebagai `Referer` ke pihak ketiga. Query string `?token=` akan muncul di log Cloudflare, log browser, dan header `Referer`. Ini alasan utama memakai `#t=` (Sumber: https://developer.mozilla.org/en-US/docs/Web/API/URL/hash, 23 Okt 2026).

**Peringatan:** skrip pihak ketiga di halaman pesanan bisa membaca `location.hash`. Jangan memuat analytics, iklan, atau widget eksternal di halaman pesanan. Kalau perlu analytics, kirim hanya nama halaman tanpa fragmen. Tautan dengan fragmen juga ikut tersalin kalau pengguna menyalin URL; token adalah kunci pesanan, jadi jangan menempelkan tautan pesanan di grup publik.

### 8.8 Kedaluwarsa

- `ORDER_TTL_JAM` default 48 jam. Cukup untuk konfirmasi admin dan pembayaran.
- Saat pesanan dibuat, `expires_at = now + ORDER_TTL_JAM`.
- Setiap `GET /api/pesanan/[kode]` menjalankan lazy expiry: kalau status `menunggu_konfirmasi` atau `menunggu_bayar` dan `expires_at` sudah lewat, ubah ke `kedaluwarsa`, set `total_aktif = NULL`, tulis kejadian.
- `POST /api/pesanan/[kode]/bukti` juga memeriksa expiry sebelum menerima bukti.
- Sweep manual atau terjadwal memanggil `POST /api/admin/sweep` untuk menandai pesanan yang tidak pernah dibuka sebagai kedaluwarsa. Sweep bukan sumber kebenaran; lazy expiry tetap yang utama.
- Jangan mengandalkan cron di Pages Functions. Cron Trigger didokumentasikan sebagai fitur Worker, bukan konfigurasi Pages Functions (Sumber: https://developers.cloudflare.com/workers/configuration/cron-triggers/, 23 Okt 2026). Kalau perlu jadwal, pakai GitHub Actions dengan `SWEEP_SECRET`, atau Worker terpisah dengan Cron Trigger.

### 8.9 Penanganan error

- **Harga berubah antara checkout dan submit:** server selalu memakai harga terbaru dari `harga.ts`. Kalau total berubah, tampilkan pesan "Harga diperbarui, mohon cek ulang" dan minta konfirmasi. Jangan memakai harga dari browser.
- **Stok habis:** admin menolak saat konfirmasi, status `dibatalkan`, pelanggan diberi tahu lewat WhatsApp.
- **Ongkir berubah:** admin mengubah `ongkir` sebelum status `menunggu_bayar`. Perbarui `total` dan `total_aktif` dalam satu transaksi D1; kalau `total_aktif` bentrok, pilih kode unik lain. Kalau pesanan sudah dibayar, jangan ubah total; serap selisih atau refund.
- **Turnstile gagal:** tampilkan pesan umum, jangan bocorkan alasan teknis. Beri tombol coba lagi.
- **D1 error:** kembalikan 503 dengan pesan "Coba lagi beberapa saat" dan tautan WhatsApp. Jangan membuat pesanan setengah jadi.
- **Token salah:** 404. Jangan mengembalikan data apa pun.
- **Double submit:** `Idempotency-Key` mencegah baris ganda. Kalau respons hilang, arahkan ke admin.

## 9. Keamanan dan privasi

### 9.1 Kewajiban UU PDP

UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi berlaku sejak 17 Oktober 2022 (Sumber: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022, 23 Okt 2026). Yang relevan untuk checkout:

- **Dasar pemrosesan yang sah.** Persetujuan pelanggan untuk memproses nama, nomor WhatsApp, dan alamat untuk tujuan pesanan. Persetujuan harus jelas dan spesifik, bukan diselipkan di syarat umum.
- **Transparansi.** Jelaskan data apa yang dikumpulkan, untuk apa, berapa lama disimpan, dan dengan siapa dibagikan.
- **Keamanan.** Lindungi kerahasiaan, integritas, dan ketersediaan data. Akses admin dibatasi, koneksi HTTPS, dan secret tidak bocor.
- **Pemberitahuan kebocoran.** Kalau terjadi kebocoran data pribadi, beri tahu subjek data dan otoritas dalam 3x24 jam (Pasal 46 ayat (1), Sumber: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022, 23 Okt 2026).
- **Sanksi.** Pelanggaran dapat dikenai sanksi administratif hingga 2% pendapatan tahunan (Pasal 57 ayat (3), Sumber: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022, 23 Okt 2026).

Ini bukan nasihat hukum. Minta tinjauan ahli hukum sebelum mempublikasikan kebijakan privasi dan kotak persetujuan.

### 9.2 Minimisasi data

Kumpulkan hanya:

- Nama.
- Nomor WhatsApp.
- Alamat pengiriman.
- Item, warna, qty.
- Metode dan metadata bukti bayar.
- Catatan yang diberikan pelanggan.

Jangan mengumpulkan:

- NIK atau foto KTP.
- Nomor rekening pribadi pelanggan.
- Tanggal lahir.
- Data lokasi real-time.
- Gambar bukti bayar di D1.

Kalau penjual butuh NIK untuk alasan tertentu, simpan terpisah dengan kontrol akses lebih ketat dan jelaskan alasannya. Untuk pesanan batik biasa, NIK tidak diperlukan.

### 9.3 Kontrol akses admin

- Cloudflare Access di `admin.domainanda.com` dengan kebijakan email allowlist. Default deny (Sumber: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/, 23 Okt 2026).
- Validasi JWT di Function: signature, `iss`, `aud`, `exp`, `nbf`, dan email di `ADMIN_EMAILS`. Jangan hanya memeriksa keberadaan header (Sumber: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/, 23 Okt 2026).
- Cache JWKS di memori isolate selama 1 jam. Jangan fetch JWKS di setiap request.
- Audit setiap aksi admin di `pesanan_kejadian`: email admin, aksi, catatan, waktu.
- Jangan memakai akun bersama. Setiap admin punya email sendiri.
- Aktifkan 2FA di akun Cloudflare dan email admin.

### 9.4 Keamanan API

- **SQL injection:** pakai prepared statement D1, jangan menyusun SQL dari string input.
- **XSS:** render nama, alamat, dan catatan sebagai teks, bukan HTML. Kalau memakai template, escape.
- **CSRF:** endpoint pelanggan memakai Bearer token, bukan cookie, jadi tidak rentan CSRF. Endpoint admin memakai cookie Access; wajib memeriksa `Origin` sama dengan origin request (`new URL(request.url).origin`) dan menolak `Content-Type` selain `application/json`. Jangan membandingkan dengan `ORDER_BASE_URL` yang menunjuk situs publik, karena admin berjalan di subdomain berbeda. Tambahkan header `X-Admin-Action: 1` untuk aksi state-changing; browser cross-origin tidak bisa mengirim header itu tanpa preflight CORS yang ditolak.
- **CORS:** jangan memakai `Access-Control-Allow-Origin: *`. Hanya origin sendiri.
- **Rate limit:** maksimal 3 pesanan per nomor WhatsApp per 24 jam; maksimal 10 percobaan token gagal per kode per 10 menit. Kalau tidak ingin tabel tambahan, batasi pembuatan pesanan lewat query `pesanan` dan Turnstile; untuk percobaan token, pakai rate limiting di edge atau terima risiko enumerasi karena token 256 bit praktis tidak bisa ditebak.
- **Turnstile:** verifikasi server-side dengan `TURNSTILE_SECRET_KEY` dan remote IP. Jangan hanya mengandalkan widget di browser (Sumber: https://developers.cloudflare.com/turnstile/, 23 Okt 2026).
- **Log:** jangan mencatat token, alamat lengkap, atau nomor WhatsApp di log. Kalau perlu debugging, catat hash kode dan status.
- **Backup:** ekspor D1 harian atau mingguan. Jangan mengandalkan satu database tanpa salinan.

### 9.5 Keamanan QRIS dan rekening

- Tampilkan nama merchant dan NMID. Minta pelanggan memeriksa nama di aplikasi pembayaran.
- Jangan memakai gambar QRIS dari sumber yang tidak jelas. Simpan di repo dan tinjau perubahan lewat pull request.
- Jangan mengubah nomor rekening lewat env tanpa deploy yang tercatat. Perubahan mendadak adalah pola penipuan yang umum.
- Tampilkan peringatan di checkout dan halaman pesanan: "Batik Astina tidak pernah meminta transfer ke rekening selain yang tertera di halaman ini."
- Kalau nomor rekening berubah, umumkan lewat WhatsApp Business, Instagram, dan halaman resmi. Jangan hanya lewat pesan pribadi.

### 9.6 Retensi dan penghapusan

| Data | Retensi yang disarankan | Alasan |
|---|---|---|
| Pesanan dan item | 24 bulan | Pembukuan, sengketa, analisis penjualan |
| Metadata bukti bayar | 90 hari setelah pesanan selesai | Verifikasi dan sengketa jangka pendek |
| Gambar bukti di WhatsApp | Mengikuti kebijakan WhatsApp | Bukan kendali penuh Batik Astina |
| Gambar bukti di R2 (opsional) | 30 hari, lifecycle | Minimisasi |
| Log Function | 30 hari | Debugging dan keamanan |

Retensi pajak dan akuntansi bisa lebih lama dari 24 bulan. Status persisnya belum terverifikasi. Konsultasikan dengan akuntan sebelum menetapkan kebijakan final.

### 9.7 Kebijakan privasi

Halaman `/privasi/` minimal memuat:

- Identitas pengendali data: Batik Astina dan kontak WhatsApp.
- Data yang dikumpulkan.
- Tujuan dan dasar pemrosesan.
- Retensi.
- Pihak ketiga: kurir, bank atau PJP, WhatsApp, Cloudflare.
- Hak subjek data: akses, koreksi, hapus, tarik persetujuan.
- Prosedur kebocoran data.
- Tanggal pembaruan.

Tambahkan kotak centang di checkout: "Saya setuju data saya diproses untuk pesanan ini sesuai Kebijakan Privasi." Jangan mencentang otomatis.

## 10. Biaya dan ambang gateway

### 10.1 Biaya langsung

| Komponen | Biaya | Sumber |
|---|---|---|
| Cloudflare Pages static assets | Gratis, tidak terbatas | https://developers.cloudflare.com/pages/functions/pricing/ (23 Okt 2026) |
| Cloudflare Pages Functions | 100.000 request per hari pada Free | https://developers.cloudflare.com/workers/platform/limits/ (23 Okt 2026) |
| D1 | 5 juta baris baca per hari, 100.000 baris tulis per hari, 5 GB | https://developers.cloudflare.com/d1/platform/pricing/ (23 Okt 2026) |
| Cloudflare Access | Sampai 50 pengguna gratis | https://www.cloudflare.com/zero-trust/products/access/ (23 Okt 2026) |
| Turnstile | Gratis | https://developers.cloudflare.com/turnstile/ (23 Okt 2026) |
| WhatsApp Business app | Gratis | https://business.whatsapp.com/products/business-app-features (23 Okt 2026) |
| QRIS UMi ≤ Rp500.000 | 0% | https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx (23 Okt 2026) |
| QRIS UKE/UME > Rp100.000 | 0,7% | https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx (23 Okt 2026) |
| Transfer bank | Rp0 dari sisi merchant; biaya bank bisa berlaku | Belum terverifikasi untuk rekening Batik Astina |

Function `/api/area` dan `/api/ongkir` yang sudah ada juga memakai kuota request dan CPU. Dengan `_routes.json` yang hanya mengizinkan `/api/*`, halaman statis tidak menambah hit Function. Pantau total request, bukan hanya jumlah pesanan.

### 10.2 Biaya waktu admin

Biaya terbesar bukan server, tetapi waktu. Perkiraan kasar:

| Tugas | Waktu per pesanan |
|---|---|
| Cek stok, warna, berat, ongkir | 1 sampai 3 menit |
| Kirim instruksi pembayaran | 1 menit |
| Cocokkan bukti dengan mutasi | 2 sampai 5 menit |
| Update status dan balas WhatsApp | 1 sampai 2 menit |
| Total | 5 sampai 11 menit |

Pada 100 pesanan per bulan, itu 8 sampai 18 jam per bulan. Angka ini asumsi, bukan hasil pengukuran. Ukur dengan stopwatch atau catatan sederhana selama dua bulan.

### 10.3 Ambang keputusan

Gunakan rumus:

```
Biaya manual = MDR QRIS + (jam admin x nilai jam)
Biaya gateway = tarif gateway x GMV + biaya tetap + biaya integrasi
```

Pindah ke gateway kalau biaya gateway lebih rendah dari biaya manual, atau kalau waktu admin menjadi bottleneck yang menghambat pengiriman.

Ambang praktis:

- **Di bawah 20 pesanan per bulan:** manual masih masuk akal. Fokus ke pencatatan, bukan otomatisasi.
- **20 sampai 100 pesanan per bulan:** C (Functions + D1) adalah titik seimbang. Gateway belum perlu kalau admin masih sanggup.
- **Di atas 100 pesanan per bulan atau lebih dari 8 jam admin per bulan:** hitung ulang gateway dengan data nyata. Midtrans atau Duitku masuk akal kalau kategori merchant UKE/UME, karena MDR-nya sama dengan manual tetapi verifikasi otomatis.
- **Kalau tidak ingin memelihara kode:** Scalev Basic atau gateway siap pakai, tetapi biaya bulanannya harus dibandingkan dengan waktu yang dihemat.

## 11. Rencana implementasi

### 11.1 Fase 0: keputusan pemilik (1 sampai 2 hari)

- Daftar merchant QRIS ke PJP. Tanyakan kategori merchant, MDR, apakah TTM aktif, dan waktu settlement.
- Siapkan rekening usaha dan akun e-wallet bisnis.
- Tentukan domain dan subdomain admin.
- Tentukan email admin untuk Access.
- Tentukan SLA verifikasi dan kebijakan retensi.
- Draft kebijakan privasi.

### 11.2 Fase 1: fondasi (3 sampai 5 hari)

- Ekstrak `src/data/harga.ts` dari `katalog.json` dan `products.ts`.
- Tambahkan halaman `/checkout/`, `/pesanan/`, `/admin/`, dan `/privasi/`.
- Tambahkan Function pembayaran di `functions/api/` (folder sudah ada) dan `_routes.json` di `public/`.
- Buat skema D1 dan migrasi.
- Implementasikan `POST /api/pesanan` dan `GET /api/pesanan/[kode]`.
- Tambahkan validasi harga, qty, zona, dan Turnstile.
- Uji dengan D1 lokal.

### 11.3 Fase 2: verifikasi dan admin (2 sampai 3 hari)

- Implementasikan `POST /api/pesanan/[kode]/bukti`.
- Implementasikan endpoint admin: daftar, konfirmasi, verifikasi, reset token, sweep.
- Pasang Access di subdomain admin.
- Implementasikan validasi JWT dan allowlist email.
- Tambahkan audit log dan ekspor CSV.
- Uji peran: admin, non-admin, tanpa JWT, JWT kedaluwarsa.

### 11.4 Fase 3: uji dan peluncuran (1 sampai 2 hari)

- Uji 10 pesanan contoh: QRIS, transfer, e-wallet, kurang bayar, lebih bayar, bukti palsu, kedaluwarsa.
- Uji di ponsel: WhatsApp deep link, scan QRIS, kirim bukti lewat WhatsApp.
- Uji harga: ubah harga di browser, pastikan server menolak.
- Uji token: hapus token, ubah token, pastikan 404.
- Uji admin: buka dari `pages.dev` tanpa Access, pastikan API menolak.
- Deploy ke preview, lalu production.
- Pantau error dan waktu verifikasi selama dua minggu.

### 11.5 Kriteria penerimaan

- Pesanan dibuat dengan total yang benar dan kode unik.
- Harga dari browser tidak dipercaya.
- Token wajib untuk membaca dan mengirim bukti.
- Admin hanya bisa masuk lewat Access dan JWT valid.
- Status berpindah sesuai tabel transisi.
- Pesanan kedaluwarsa tanpa cron.
- Tidak ada secret di bundle klien.
- `_routes.json` hanya memicu Function untuk `/api/*`.
- Kebijakan privasi dan persetujuan tampil di checkout.
- Ekspor CSV bisa direkonsiliasi dengan mutasi bank.

## 12. Risiko dan mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Bukti transfer palsu | Barang dikirim tanpa dana | Verifikasi di aplikasi bank/PJP, bukan screenshot; cocokkan nama, nominal, waktu |
| Nominal tidak persis | Pesanan tidak cocok | Tampilkan total besar dan jelas; ingatkan 3 digit terakhir; cek otomatis di halaman |
| Pesanan ganda | Stok dan rekonsiliasi kacau | `Idempotency-Key`, `total_aktif` unik, admin membatalkan duplikat |
| Token bocor | Data pesanan terbaca | Token 256 bit, fragmen URL, tanpa skrip pihak ketiga, TTL pendek |
| Enumerasi kode | Tebakan kode pesanan | Token wajib, 404 seragam, rate limit |
| Admin account takeover | Perubahan rekening atau penipuan | Access, 2FA, allowlist email, audit, peringatan rekening |
| WhatsApp diblokir | Komunikasi terputus | Patuhi kebijakan, jangan spam, siapkan nomor cadangan |
| D1 down atau limit | Checkout gagal | Tampilkan tautan WhatsApp, monitor kuota, siap upgrade |
| Kuota gratis habis | Biaya tak terduga | Monitor request dan rows; optimalkan query; budget upgrade |
| Data pribadi bocor | Sanksi UU PDP | Minimisasi, enkripsi, akses terbatas, retensi, prosedur 3x24 jam |
| QRIS palsu | Dana masuk ke penipu | Tampilkan nama merchant dan NMID; minta pelanggan memeriksa |
| Kategori merchant salah | MDR tak terduga | Konfirmasi ke PJP; pantau settlement |
| Ongkir berubah | Salah bayar | Gate konfirmasi admin sebelum `menunggu_bayar` |
| Chargeback atau pembekuan rekening | Dana tertahan | Verifikasi nama pengirim; simpan bukti; hubungi bank |
| Pajak tidak tercatat | Masalah pembukuan | Ekspor bulanan; konsultasi akuntan |

## 13. Belum terverifikasi

- Kategori merchant QRIS Batik Astina: UMi, UKE, atau UME. Ini menentukan MDR 0% atau 0,7%.
- Apakah PJP Batik Astina mengaktifkan QRIS TTM dan apakah ada batas khusus untuk TTM.
- Waktu settlement dan biaya pencairan dari PJP.
- Apakah QRIS pribadi boleh dipakai untuk usaha menurut ketentuan PJP. Rekomendasi tetap: jangan.
- Batas panjang teks prefill WhatsApp click-to-chat.
- Batas perangkat tertaut, eligibility broadcast, dan ketersediaan katalog/keranjang WhatsApp Business untuk akun Batik Astina.
- Perilaku Access pada `*.pages.dev` tanpa domain sendiri. Rekomendasi: jangan andalkan.
- Dukungan indeks unik parsial di D1. Skema di laporan ini menghindarinya dengan `total_aktif`.
- Ketersediaan D1 Time Travel atau backup otomatis pada paket Free.
- Perintah lokal `wrangler pages dev` yang paling cocok dengan Astro 7 di repo ini. Belum diuji.
- Biaya transfer antarbank dan biaya admin untuk rekening Batik Astina.
- Tarif dan limit e-wallet bisnis Batik Astina.
- Kewajiban retensi pajak dan akuntansi yang berlaku untuk Batik Astina.
- Apakah MDR 0,7% di gateway sudah termasuk PPN untuk semua komponen.
- Apakah biaya proses Rp4.000 Xendit berlaku untuk semua transaksi QRIS atau hanya kondisi tertentu.
- Tarif QRIS Xendit untuk transaksi ≤ Rp100.000; tabel harga yang dikutip menyebut tarif 0,70% untuk transaksi di atas Rp100.000.
- Apakah PPN 11% Scalev berlaku juga pada komisi persentase, bukan hanya langganan.
- Status badan usaha dan NPWP Batik Astina untuk pendaftaran merchant.
- Volume pesanan dan AOV aktual. Simulasi biaya memakai asumsi Rp150.000 dan 100 pesanan per bulan.
- Kesesuaian desain dan teks kebijakan privasi dengan UU PDP. Perlu tinjauan ahli hukum.

## 14. Sumber

Semua URL diakses 23 Oktober 2026.

### Bank Indonesia

- QRIS: https://www.bi.go.id/id/fungsi-utama/sistem-pembayaran/ritel/kanal-layanan/qris/default.aspx
- MDR QRIS bagi merchant: https://www.bi.go.id/id/publikasi/ruang-media/cerita-bi/Pages/mdr-qris.aspx
- Siaran Pers No. 28/159/DKom, 17 Agustus 2026: https://www.bi.go.id/id/publikasi/ruang-media/news-release/Pages/sp_2815926.aspx
- PADG No. 21/18/2019: https://www.bi.go.id/id/publikasi/peraturan/Pages/padg_211819.aspx
- PADG No. 3 Tahun 2025: https://www.bi.go.id/id/publikasi/peraturan/Pages/PADG_032025.aspx
- Daftar PJP berizin: https://www.bi.go.id/id/layanan/informasi-perizinan/sistem-pembayaran/default.aspx

### Cloudflare

- Pages build configuration: https://developers.cloudflare.com/pages/configuration/build-configuration/
- Pages Functions routing: https://developers.cloudflare.com/pages/functions/routing/
- Pages Functions bindings: https://developers.cloudflare.com/pages/functions/bindings/
- Pages Functions pricing: https://developers.cloudflare.com/pages/functions/pricing/
- Pages Functions local development: https://developers.cloudflare.com/pages/functions/local-development/
- Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Workers Cron Triggers: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/
- D1 documentation: https://developers.cloudflare.com/d1/
- Access self-hosted public app: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/
- Access JWT validation: https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- Turnstile: https://developers.cloudflare.com/turnstile/
- Cloudflare Access pricing: https://www.cloudflare.com/zero-trust/products/access/

### Astro

- Environment variables: https://docs.astro.build/en/guides/environment-variables/
- `astro:env` reference: https://docs.astro.build/en/reference/modules/astro-env/

### WhatsApp dan Meta

- Click to chat: https://faq.whatsapp.com/5913398998672934
- WhatsApp Business gratis: https://faq.whatsapp.com/1060909311260819
- WhatsApp Business app features: https://business.whatsapp.com/products/business-app-features
- WhatsApp Cloud API overview: https://developers.facebook.com/docs/whatsapp/cloud-api/overview
- WhatsApp pricing: https://developers.facebook.com/docs/whatsapp/pricing
- WhatsApp Business policy: https://business.whatsapp.com/policy

### Payment gateway dan Scalev

- Midtrans biaya: https://www.midtrans.com/id/biaya
- Xendit pricing: https://www.xendit.co/en-id/pricing/
- Duitku harga: https://www.duitku.com/harga/
- iPaymu pricing: https://ipaymu.com/id/pricing/
- Scalev: https://scalev.id/
- Scalev plan: https://scalev.id/plan

### Hukum

- UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi: https://peraturan.bpk.go.id/Details/229798/uu-no-27-tahun-2022
- PDF UU PDP: https://peraturan.bpk.go.id/Read/224884/UU%20Nomor%2027%20Tahun%202022.pdf

### Web

- MDN URL hash: https://developer.mozilla.org/en-US/docs/Web/API/URL/hash

### Repo

- `package.json`
- `astro.config.mjs`
- `functions/api/area.js`
- `functions/api/ongkir.js`
- `functions/_lib/rajaongkir.js`
- `src/data/toko.ts`
- `src/data/ongkir.ts`
- `src/data/katalog.json`
- `src/data/products.ts`
- `src/scripts/keranjang.ts`
- `src/scripts/halaman-keranjang.ts`
- `src/pages/keranjang.astro`
- `docs/RESEARCH-2026-10-20-ongkir.md`
- `docs/RESEARCH-2026-10-21-butik.md`
- `docs/PILOT-SCALEV.md`
- `.gitignore`
