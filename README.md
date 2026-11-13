# webastina: Situs Batik Astina

Situs statis **Batik Astina** (kaftan dan gamis batik dari Pekalongan), dibangun dengan **Astro 7 + Tailwind CSS 4**. Halaman katalog dan produk statis; Cloudflare Pages Functions dipakai untuk pencarian area, perkiraan ongkir, dan buku pesanan di D1. Pembayaran tetap manual: QRIS statis, transfer bank, atau e-wallet, diverifikasi admin lewat WhatsApp.

## Menjalankan

- `npm install`
- `npm run dev` lalu buka http://localhost:4321
- `npm run build` untuk menghasilkan `dist/`
- `npm run preview` untuk memeriksa hasil build

Untuk menguji Cloudflare Pages Functions secara lokal, pakai `wrangler pages dev dist`. Lihat bagian [Menguji ongkir](#menguji-ongkir).

## Struktur

- `src/assets/products/NN-nama/`: foto produk. Folder menjadi produk, nama file menjadi varian warna. Data katalog diturunkan dari folder ini lewat `src/data/products.ts`.
- `src/data/katalog.json`: data produk, harga, dan berat. `beratGram` masih memakai nilai default 350 g sampai pemilik menimbang produk.
- `src/data/ongkir.ts`: catatan ongkir yang tampil di keranjang.
- `src/data/ongkir-core.ts`: helper bersama (zona perkiraan, dataset wilayah, pemetaan respons mengantar) yang dipakai server.
- `src/data/toko.ts`: nomor WhatsApp toko, tautan WhatsApp, dan catatan toko.
- `src/pages/`: beranda, `/katalog/`, `/produk/[slug]/`, `/kaftan-100rb/`, `/keranjang/`, `/checkout/`, `/pesanan/`, `/privasi/`, dan `/admin/` (antrean pesanan, noindex).
- `src/scripts/keranjang.ts`: baca, simpan, ubah, dan hapus keranjang di localStorage; berat; format rupiah; pesan WhatsApp.
- `src/scripts/halaman-keranjang.ts`: render keranjang, combobox area, tarif kurir, dan ringkasan.
- `src/scripts/checkout.ts`: baca keranjang, ringkasan ongkir, dan `POST /api/pesanan`.
- `src/scripts/pesanan.ts`: baca status dengan token dari fragmen URL, tampilkan instruksi bayar, dan kirim metadata bukti.
- `src/scripts/admin.ts`: antrean pesanan, filter status, detail, dan aksi konfirmasi/verifikasi/kirim/selesai/batal/reset token. Token admin disimpan di sessionStorage tab.
- `src/server/ongkir-server.ts`: satu-satunya implementasi area dan tarif: mengantar live, perkiraan zona, dan validasi keranjang. Dipakai `functions/api/*.ts` di produksi dan middleware dev di `astro.config.mjs`.
- `functions/api/area.ts`: entry Pages Function `/api/area`, memanggil `tanganiArea`.
- `functions/api/ongkir.ts`: entry Pages Function `/api/ongkir`, memanggil `tanganiOngkir`.
- `functions/api/pesanan.js`: buat pesanan; harga dan berat dihitung ulang dari katalog.
- `functions/api/pesanan/[kode].js`: status pesanan dengan token; kedaluwarsa dicek saat dibaca.
- `functions/api/pesanan/[kode]/bukti.js`: catat metadata bukti bayar dan kembalikan tautan WhatsApp.
- `functions/api/admin/`: antrean, detail, konfirmasi, verifikasi, reset token, transisi kirim/selesai/batal, dan sweep.
- `functions/_lib/pesanan.js`: validasi, kode pesanan, token HMAC, ongkir, instruksi bayar, dan notifikasi Telegram.
- `functions/_lib/admin.js`: validasi Cloudflare Access JWT atau `ADMIN_TOKEN`.
- `migrations/0001_pesanan.sql`: skema D1 (`pesanan`, `pesanan_item`, `pesanan_kejadian`).
- `docs/`: riset pasar, riset ongkir, dan konvensi kerja.
- `mockup/index.html`: mockup awal satu file, disimpan sebagai arsip.

## Keranjang

- Keranjang memakai localStorage dengan kunci `batik-astina-keranjang-v1`.
- Item disimpan sebagai `{ slug, warna, qty }`. Batas 1 sampai 10 buah per baris dan maksimal 20 baris.
- Header menampilkan jumlah item. Jumlah ikut berubah saat item ditambah, diubah, atau dihapus.
- Halaman `/keranjang/` memakai `noindex` dan tidak masuk sitemap.
- Keranjang hanya menyusun pilihan. Pesanan dicatat di `/checkout/`; stok dan ongkir final tetap dikonfirmasi admin lewat WhatsApp sebelum pembayaran.
- Cek ongkir dibatasi 50 buah. Pesanan lebih besar diarahkan ke WhatsApp atau marketplace.

## Checkout dan pesanan

Alur lengkap ada di `docs/RESEARCH-2026-10-23-pembayaran.md` bagian 8. Ringkasnya:

1. `/checkout/` membaca keranjang, menampilkan perkiraan ongkir, dan mengirim slug, warna, qty, data pembeli, serta token Turnstile ke `POST /api/pesanan`.
2. Server menghitung ulang harga dan berat dari `src/data/katalog.json`, menambahkan kode unik 3 digit, lalu menyimpan pesanan berstatus `menunggu_konfirmasi`.
3. Admin mengonfirmasi stok dan ongkir final lewat WhatsApp, lalu memanggil `/api/admin/pesanan/[kode]/konfirmasi`. Status menjadi `menunggu_bayar`.
4. Pelanggan membuka tautan status, membayar dengan nominal persis (termasuk kode unik), lalu menandai sudah bayar. Gambar bukti tetap dikirim lewat WhatsApp.
5. Admin mencocokkan dana di mutasi bank atau laporan QRIS, lalu menerima (`dibayar`) atau menolak dengan alasan. Setelah itu admin mencatat kurir dan resi (`dikirim`), lalu menutup pesanan (`selesai`).

Status: `menunggu_konfirmasi`, `menunggu_bayar`, `menunggu_verifikasi`, `dibayar`, `dikirim`, `selesai`, `ditolak`, `kedaluwarsa`, `dibatalkan`.

Keamanan dan data:

- Token status 32 byte dikirim sekali di body respons, disimpan sebagai HMAC-SHA-256 di D1, dan dibawa di fragmen URL (`/pesanan/?kode=...#t=...`). Fragmen tidak masuk log akses atau header Referer.
- Kode pesanan yang tidak ada dan token yang salah sama-sama dijawab 404 supaya kode tidak bisa ditebak.
- Pesanan berumur 48 jam (bisa diubah lewat `ORDER_TTL_JAM`) ditandai kedaluwarsa saat dibaca. `/api/admin/sweep` menangkap pesanan yang tidak pernah dibuka lagi; jangan bergantung pada cron.
- `total_aktif` unik mencegah dua pesanan aktif punya total sama. Kode unik dipilih ulang kalau bentrok.
- Endpoint admin menolak request tanpa kredensial. Cloudflare Access saja tidak cukup karena `*.pages.dev` bisa diakses tanpa Access; Function tetap memvalidasi JWT, audiens, penerbit, masa berlaku, dan allowlist email.
- Harga, berat, dan ongkir tidak pernah dipercaya dari browser. `PUBLIC_*` hanya untuk site key Turnstile.
- Tidak ada gambar bukti yang diunggah ke D1. Yang disimpan hanya metode, nama pengirim, nominal, waktu, dan catatan.

Menyiapkan D1:

```sh
npx wrangler d1 create batik-astina
npx wrangler d1 execute batik-astina --remote --file migrations/0001_pesanan.sql
```

Salin ID database ke `wrangler.toml` atau dashboard Pages sebagai binding `DB`. Untuk pengujian lokal, jalankan `wrangler pages dev dist --d1 DB=batik-astina` setelah migrasi lokal.

Endpoint admin butuh salah satu dari:

- Produksi: `CF_ACCESS_AUD`, `CF_ACCESS_TEAM_DOMAIN`, dan `ADMIN_EMAILS`. Pasang Cloudflare Access di `/admin/*` dan `/api/admin/*`.
- Lokal/transisi: `ADMIN_TOKEN` minimal 24 karakter, dikirim sebagai `Authorization: Bearer ...`. Kalau tidak ada keduanya, endpoint menjawab 503, bukan terbuka.

Buka `/admin/` setelah login Access. Saat pengujian lokal, halaman menampilkan form token; tempel `ADMIN_TOKEN` di situ (disimpan di sessionStorage tab, bukan URL). Panel ini memuat antrean, filter status, detail pesanan, bukti bayar, riwayat, dan aksi konfirmasi/verifikasi/kirim/selesai/batal/reset token.

## Ongkir

- Satu provider: **mengantar** (`https://api-public.mengantar.com`). Tidak ada provider cadangan.
- Berat dihitung di server dari berat produk dikali jumlah, ditambah packing 100 g sekali, lalu dibulatkan ke atas ke kilogram utuh, minimal 1 kg. Browser tidak pernah mengirim berat.
- `GET /api/area?keyword=<kata>` mengembalikan `{ mode, hasil[], alasan, upstream? }`. `mode` bernilai `live` (hasil mengantar) atau `perkiraan` (dataset `public/data/wilayah.json`). Hasil dibatasi 8, keranjang menampilkan 5 teratas.
- Pencarian area hanya butuh `MENGANTAR_API_KEY`; tarif live butuh key dan `MENGANTAR_ORIGIN_ID`. Jadi kalau area sudah `live` tetapi tarif tetap `perkiraan`, yang kurang adalah origin id.
- `alasan` menjelaskan kenapa mode perkiraan dipakai: `NO_KEY` (API key belum terbaca), `UPSTREAM_TIMEOUT`, `UPSTREAM_ERROR`, `EMPTY`, atau `null`.
- Kalau upstream menolak, `/api/area` menyertakan `upstream: { status, pesan }` (mis. `{"status":403,"pesan":"Not allowed"}`) dan `/api/ongkir` menyertakan `upstream` yang sama di balasan galat. Tidak ada rahasia di dalamnya, jadi operator bisa diagnosa cukup dari `curl`.
- `GET /api/ongkir?dest=...&nama=...&slug=...&qty=...` untuk satu produk, `...&items=almina:2,hana:1` untuk banyak baris, atau `POST /api/ongkir` dengan body `{ dest, nama, items: [{ slug, qty }] }`.
- Balasan sukses: `{ mode, beratKg, zona, hasil[], perkiraan, alasan, diambilPada }`. Setiap baris `hasil` berisi `{ kurir, layanan, harga, eta, cod }`.
- `dest` 24 karakter hex berarti area mengantar dan memakai tarif live. `dest` berawalan `w:` berarti area dataset lokal dan selalu memakai perkiraan zona.
- Batas keranjang: maksimal 20 baris, 1 sampai 10 buah per baris, dan 50 buah total. Di luar itu server menjawab `TOO_MANY_ITEMS` atau `TOO_MANY_UNITS`.
- `MENGANTAR_HANDLING_RP` ditambahkan ke tarif live saja, lalu dibulatkan ke atas 500 rupiah. Default 0.
- Kalau mengantar gagal dan zona tujuan diketahui dari `nama`, respons galat menyertakan `fallback[]` berisi tarif perkiraan. Halaman keranjang menandainya sebagai `Perkiraan zona`, bukan tarif kurir.
- Tanpa kredensial, situs tetap jalan dengan perkiraan zona: Jawa Rp15.000 dan luar Jawa Rp25.000 untuk 1 kg pertama. Labelnya selalu `Perkiraan zona`.
- API key dan `estimatedSpecialPrice` hanya ada di server; browser tidak pernah menerimanya. Log Function hanya mencatat mode, id area, berat, jumlah kurir, dan durasi.
- Tiga tarif termurah tampil lebih dulu. Tombol `Lihat semua` membuka sisanya. Tarif termurah dipilih otomatis.
- ETA hanya ditampilkan kalau dikirim upstream. Kalau tidak ada, tulis `Estimasi belum tersedia`.
- Kalau upstream menyatakan tidak ada layanan, halaman menampilkan hasil kosong, bukan tarif karangan. Perkiraan zona tidak menutupi jawaban kosong yang valid.
- Cek ongkir dibatasi 20 baris atau 50 buah. Pesanan lebih besar diarahkan ke WhatsApp atau marketplace.

## Variabel lingkungan

Set di Cloudflare Pages, bukan di repo:

- `MENGANTAR_API_KEY`: API key mengantar. Simpan sebagai secret. Kunci dari aplikasi **sandbox** hanya berlaku di `https://sandbox.mengantar.com`, bukan di produksi.
- `MENGANTAR_ORIGIN_ID`: `_id` area asal, 24 karakter hex, dari hasil `/address/search`. Bukan pickup id.
- `MENGANTAR_HANDLING_RP`: opsional, bilangan bulat rupiah. Default 0. Ditambahkan ke tarif live lalu dibulatkan ke atas 500.
- `MENGANTAR_BASE_URL`: hanya untuk pengujian lokal dengan server tiruan. Kosongkan di produksi supaya permintaan menuju `https://api-public.mengantar.com`. Untuk mencoba kunci sandbox, isi `https://sandbox.mengantar.com` — hanya untuk uji coba, jangan di produksi.

Checkout, admin, dan notifikasi:

- `ORDER_TOKEN_SECRET`: wajib, string acak minimal 32 karakter. Tanpa ini endpoint pesanan menjawab 503.
- `ORDER_TTL_JAM`: opsional, default 48, maksimal 168.
- `TURNSTILE_SECRET_KEY`: opsional. Kalau diset, `POST /api/pesanan` mewajibkan token Turnstile yang sah. Site key untuk browser diisi saat build sebagai `PUBLIC_TURNSTILE_SITE_KEY`.
- `ADMIN_TOKEN`: alternatif Access untuk pengujian lokal. Jangan dipakai sebagai satu-satunya proteksi di produksi.
- `CF_ACCESS_AUD`, `CF_ACCESS_TEAM_DOMAIN`, `ADMIN_EMAILS`: validasi Cloudflare Access di endpoint admin.
- `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`: opsional. Kalau keduanya diisi, pesanan baru diringkas ke Telegram lewat `waitUntil`.
- `QRIS_MERCHANT`, `QRIS_NMID`, `QRIS_GAMBAR`: instruksi QRIS. Metode tanpa nilai tidak ditampilkan.
- `BANK_NAMA`, `BANK_REKENING`, `BANK_ATAS_NAMA`: instruksi transfer bank.
- `EWALLET_NAMA`, `EWALLET_NOMOR`, `EWALLET_ATAS_NAMA`: instruksi e-wallet.
- `WHATSAPP_NUMBER`: nomor tujuan tautan bukti bayar; default nomor toko di `src/data/toko.ts`.

Contoh lengkap ada di `.dev.vars.example`. Salin menjadi `.dev.vars` untuk pengujian lokal.

Tanpa `MENGANTAR_API_KEY` dan `MENGANTAR_ORIGIN_ID`, `/api/area` dan `/api/ongkir` tetap menjawab `200` dengan `mode: "perkiraan"` dari dataset wilayah lokal. Server tidak pernah menebak tarif kurir: perkiraan selalu berlabel jelas.

`.dev.vars` dan `.dev.vars.*` sudah masuk `.gitignore`; `.dev.vars.example` sengaja dikecualikan supaya daftar variabel tetap terdokumentasi. Jangan pernah menaruh kunci asli di file yang dilacak Git.

## Menguji ongkir

Sebelum menyalakan dev server, pastikan kredensial mengantar benar-benar diterima upstream:

```sh
cp .dev.vars.example .dev.vars   # isi MENGANTAR_API_KEY dan MENGANTAR_ORIGIN_ID
npm run cek:ongkir               # atau: node scripts/cek-mengantar.mjs pekalongan
```

Skrip itu memanggil tiga endpoint yang dipakai situs (pencarian area, tarif kurir, dan pembanding `allEstimatePublic`), mencetak status HTTP beserta pesan upstream, dan menyebut penyebab paling mungkin kalau gagal (kunci sandbox, batas IP, origin id salah). Kunci tidak pernah dicetak penuh.

`npm run dev` sudah melayani `/api/area` dan `/api/ongkir` lewat plugin Vite di `astro.config.mjs`. Nilai dibaca dari `.dev.vars` (format wrangler) atau environment shell, jadi wrangler tidak perlu untuk pengembangan sehari-hari:

```sh
cp .dev.vars.example .dev.vars   # isi MENGANTAR_API_KEY dan MENGANTAR_ORIGIN_ID bila mau tarif live
npm run dev

curl 'http://localhost:4321/api/area?keyword=pekalongan'
curl 'http://localhost:4321/api/ongkir?dest=w:33.3375&nama=Kota%20Pekalongan&items=almina:1'
curl -X POST 'http://localhost:4321/api/ongkir' -H 'content-type: application/json' \
  -d '{"dest":"w:33.3375","nama":"Kota Pekalongan","items":[{"slug":"almina","qty":1}]}'
```

Untuk memeriksa perilaku Pages Functions yang sebenarnya, build lalu jalankan wrangler:

```sh
npm run build
wrangler pages dev dist --port 8788 --ip 127.0.0.1
```

Untuk menguji tarif live tanpa kuota asli, jalankan server tiruan yang menjawab `GET /api/public/{key}/address/search` dan `GET /api/public/{key}/order/estimate`, lalu:

```sh
wrangler pages dev dist --port 8789 --ip 127.0.0.1 \
  --binding MENGANTAR_API_KEY=test \
  --binding MENGANTAR_ORIGIN_ID=aaaaaaaaaaaaaaaaaaaaaaaa \
  --binding MENGANTAR_BASE_URL=http://127.0.0.1:8790 \
  --binding MENGANTAR_HANDLING_RP=2000
```

Jangan memakai `MENGANTAR_BASE_URL` di produksi. Cloudflare Pages mengompilasi `functions/**/*.ts` langsung saat deploy; tidak ada langkah bundling tambahan.

### Kalau produksi masih `mode: "perkiraan"`

Urutkan pemeriksaan seperti ini, dari yang paling sering:

```sh
curl -s 'https://<domain>/api/area?keyword=pekalongan'
```

1. `alasan: "NO_KEY"` berarti Function tidak melihat `MENGANTAR_API_KEY` sama sekali. Periksa: variabel diisi di project Pages yang benar (`webastina`, bukan project admin), di environment **Production** (bukan hanya Preview), dan **deployment baru dibuat setelah** variabel disimpan. Env tidak ikut ke deployment lama.
2. `alasan: null` tetapi `mode: "perkiraan"` dengan `upstream.status: 403` berarti kunci terbaca tetapi ditolak. Biasanya kunci dari aplikasi sandbox (pakai `https://sandbox.mengantar.com` untuk mengujinya) atau ada batasan IP pada kunci di Pengaturan Akun mengantar. Cloudflare Workers keluar dari IP publik yang berubah-ubah, jadi batas IP harus dikosongkan.
3. `mode: "live"` di `/api/area` tetapi `/api/ongkir` tetap `perkiraan` berarti `MENGANTAR_ORIGIN_ID` kosong atau bukan 24 hex. Ambil `_id` sebuah area dari hasil pencarian, bukan `_id` alamat pickup.
4. `upstream.status: 404` pada `/api/ongkir` berarti id tujuan bukan id area mengantar, atau origin id berasal dari endpoint lain.
5. `upstream.status: 0` atau `alasan: "UPSTREAM_TIMEOUT"` berarti jaringan ke mengantar lambat; ulangi sekali lagi sebelum menyimpulkan kunci salah.

Semua pemeriksaan di atas bisa diulang dari mesin lokal dengan `npm run cek:ongkir`.

## Deploy

1. Hubungkan repo ke Cloudflare Pages. Build command `npm run build`, output `dist`.
2. Buat database D1 dan jalankan `migrations/0001_pesanan.sql`, lalu pasang binding `DB` di project Pages.
3. Isi variabel lingkungan di project Pages. Tandai `MENGANTAR_API_KEY` dan `ORDER_TOKEN_SECRET` sebagai secret. Perubahan env baru berlaku setelah deployment baru.
4. Pasang rate limit Cloudflare untuk `/api/area`, `/api/ongkir`, dan `/api/pesanan` supaya kuota upstream dan buku pesanan tidak dibanjiri permintaan berulang.
5. Pasang Cloudflare Access untuk `/admin/*` dan `/api/admin/*`, isi `CF_ACCESS_AUD`, `CF_ACCESS_TEAM_DOMAIN`, dan `ADMIN_EMAILS`. Uji request tanpa JWT, JWT kedaluwarsa, dan email non-admin: semuanya harus ditolak Function, bukan hanya oleh kebijakan Access.
6. Ganti `site` di `astro.config.mjs` dan URL sitemap di `public/robots.txt` dengan domain final.
7. Pastikan `MENGANTAR_ORIGIN_ID` berasal dari `_id` area asal (24 hex), bukan pickup id. Uji satu destinasi Jawa dan satu luar Jawa, lalu cek log `{"ev":"area"}` / `{"ev":"ongkir"}` untuk memastikan `mode:"live"`.
8. Konfirmasi izin pemakaian endpoint mengantar untuk toko pihak ketiga. Dokumentasi publik mengizinkan integrasi, tetapi izin tertulis lebih aman.
9. Pastikan `MENGANTAR_BASE_URL` kosong di produksi.

Jangan menjadwalkan cron untuk pesanan. Halaman status sudah menandai pesanan kedaluwarsa saat dibaca, dan `/api/admin/sweep` bisa dipanggil manual atau dari GitHub Actions terjadwal.

## Batasan yang masih terbuka

- Berat produk masih default 350 g ditambah 100 g packing. Belum ada hasil timbangan pemilik.
- Tarif zona cadangan adalah angka riset, bukan tarif yang disetujui pemilik.
- Alur mengantar live belum diuji dengan key asli dari mesin pengembang. Kalau upstream mengubah bentuk respons, `src/data/ongkir-core.ts` perlu disesuaikan.
- Biaya penanganan default 0. Pemilik perlu memutuskan apakah ada biaya tambahan.
- COD hanya ditampilkan sebagai fakta dari respons kurir. Kebijakan COD toko belum ditetapkan.
- Keranjang tidak menyimpan cadangan stok. Pesanan menahan `total_aktif` di D1, tetapi stok fisik tetap dicek admin sebelum pelanggan membayar.
- Halaman `/admin/` mengelola antrean pesanan, tetapi belum ada ekspor CSV atau laporan harian; sementara pakai query D1 atau alat HTTP.
- Gambar QRIS statis, NMID, rekening bank, dan nomor e-wallet belum diisi. Metode tanpa nilai tidak ditampilkan di halaman pesanan.
- Domain final, email admin Access, SLA verifikasi, dan kebijakan retensi belum ditetapkan pemilik.
- Belum ada ekspor CSV dan audit log terpisah; riwayat status sudah tercatat di `pesanan_kejadian`.
- Panel admin produk, harga, dan pengiriman belum ada.
- Domain final, `og:image`, dan verifikasi izin foto masih menjadi tugas deploy.

## Belum ada

- Ekspor CSV dan laporan rekonsiliasi dari panel admin.
- Domain final dan `og:image`.
- Verifikasi izin dan watermark foto produksi.
