# webastina: Situs Batik Astina

Situs statis **Batik Astina** (kaftan dan gamis batik dari Pekalongan), dibangun dengan **Astro 7 + Tailwind CSS 4**. Halaman katalog dan produk statis; fungsi Cloudflare Pages dipakai hanya untuk pencarian area dan perkiraan ongkir saat diminta.

## Menjalankan

- `npm install`
- `npm run dev` lalu buka http://localhost:4321
- `npm run build` untuk menghasilkan `dist/`
- `npm run preview` untuk memeriksa hasil build

Untuk menguji Cloudflare Pages Functions secara lokal, pakai `wrangler pages dev dist`. Lihat bagian [Menguji ongkir](#menguji-ongkir).

## Struktur

- `src/assets/products/NN-nama/`: foto produk. Folder menjadi produk, nama file menjadi varian warna. Data katalog diturunkan dari folder ini lewat `src/data/products.ts`.
- `src/data/katalog.json`: data produk, harga, dan berat. `beratGram` masih memakai nilai default 350 g sampai pemilik menimbang produk.
- `src/data/ongkir.ts`: perkiraan zona cadangan dan catatan ongkir.
- `src/data/toko.ts`: nomor WhatsApp toko, tautan WhatsApp, dan catatan toko.
- `src/pages/`: beranda, `/katalog/`, `/produk/[slug]/`, `/kaftan-100rb/`, dan `/keranjang/`.
- `src/scripts/keranjang.ts`: baca, simpan, ubah, dan hapus keranjang di localStorage; berat; format rupiah; pesan WhatsApp.
- `src/scripts/halaman-keranjang.ts`: render keranjang, combobox area, tarif kurir, dan ringkasan.
- `functions/api/area.js`: pencarian area mengantar dengan cadangan RajaOngkir.
- `functions/api/ongkir.js`: hitung berat di server, panggil mengantar lalu RajaOngkir, bersihkan respons, dan kembalikan perkiraan zona bila perlu.
- `functions/_lib/rajaongkir.js`: pencarian tujuan, permintaan tarif, normalisasi, dan pencocokan tujuan RajaOngkir.
- `docs/`: riset pasar, riset ongkir, dan konvensi kerja.
- `mockup/index.html`: mockup awal satu file, disimpan sebagai arsip.

## Keranjang

- Keranjang memakai localStorage dengan kunci `batik-astina-keranjang-v1`.
- Item disimpan sebagai `{ slug, warna, qty }`. Batas 1 sampai 10 buah per baris dan maksimal 20 baris.
- Header menampilkan jumlah item. Jumlah ikut berubah saat item ditambah, diubah, atau dihapus.
- Halaman `/keranjang/` memakai `noindex` dan tidak masuk sitemap.
- Ini bukan checkout. Stok, ongkir final, dan pembayaran dikonfirmasi lewat WhatsApp atau marketplace.
- Cek ongkir dibatasi 50 buah. Pesanan lebih besar diarahkan ke WhatsApp atau marketplace.

## Ongkir

- Berat dihitung di server dari berat produk ditambah packing 100 g, lalu dibulatkan ke atas ke kilogram utuh, minimal 1 kg.
- Area tujuan dicari lewat `/api/area?q=...`. mengantar adalah sumber utama; RajaOngkir dipakai kalau mengantar tidak siap atau tidak menemukan hasil. Hasil dibatasi 5 saran.
- Setiap saran area membawa `provider`, yaitu `mengantar` atau `raja`. ID mengantar 24 karakter hex, sedangkan ID RajaOngkir berupa angka. Keduanya tidak boleh ditukar.
- Cache saran mengantar 1 jam. Cache saran cadangan RajaOngkir 5 menit supaya layanan utama bisa dicoba lagi lebih cepat. Respons area memakai `max-age=0` agar browser tidak menyajikan saran lama.
- Tarif diambil lewat `POST /api/ongkir` dengan `{ dest, provider, destLabel, destKota, destProvinsi, destKodePos, items }` atau `{ zona, items }`.
- API key mengantar, API key RajaOngkir, dan `estimatedSpecialPrice` hanya ada di server. Browser tidak pernah menerima ketiganya.
- Harga jual adalah harga dasar ditambah `MENGANTAR_HANDLING_RP`, lalu dibulatkan ke atas 500 rupiah. Default biaya penanganan 0.
- Urutan sumber tarif: mengantar live, RajaOngkir live, cache RajaOngkir atau cache mengantar yang masih layak (maksimal 24 jam, ditandai stale), lalu perkiraan zona. Tarif RajaOngkir dikirim ke server dalam gram (`kg * 1000`); mengantar memakai kilogram.
- Cache tarif live 15 menit dan boleh dipakai sampai 24 jam sebagai data stale. Cache menyimpan harga dasar, jadi perubahan biaya penanganan langsung berlaku. Pemetaan tujuan RajaOngkir disimpan 7 hari.
- Tiga tarif termurah tampil lebih dulu. Tombol `Lihat semua` membuka sisanya. Tarif termurah dipilih otomatis.
- ETA hanya ditampilkan kalau dikirim upstream. Kalau tidak ada, tulis `Estimasi belum tersedia`.
- Kalau tarif berasal dari RajaOngkir, halaman menampilkan catatan sumber yang sesuai: tarif utama atau tarif cadangan. Kalau tidak ada tujuan yang cocok dengan yakin, server tidak menebak. Kalau kedua layanan gagal dan tidak ada cache, halaman menawarkan perkiraan zona.
- Kalau upstream menyatakan tidak ada layanan, halaman menampilkan hasil kosong, bukan tarif karangan. Perkiraan zona tidak menutupi jawaban kosong yang valid.
- Tanpa kredensial yang siap, situs tetap bisa dipakai dengan perkiraan zona: Jawa Rp15.000 dan Luar Jawa Rp25.000 untuk 1 kg pertama. Labelnya `Perkiraan zona`, bukan tarif kurir.
- Cek ongkir dibatasi 50 buah. Pesanan lebih besar diarahkan ke WhatsApp atau marketplace.

## Variabel lingkungan

Set di Cloudflare Pages, bukan di repo:

- `MENGANTAR_API_KEY`: API key mengantar. Simpan sebagai secret.
- `MENGANTAR_ORIGIN_ID`: `_id` area asal, 24 karakter hex, dari hasil `/address/search`. Bukan pickup id.
- `MENGANTAR_HANDLING_RP`: opsional, bilangan bulat rupiah. Default 0.
- `MENGANTAR_BASE_URL`: hanya untuk pengujian lokal dengan server tiruan. Kosongkan di produksi supaya permintaan menuju `https://api-public.mengantar.com`.
- `RAJAONGKIR_API_KEY`: API key RajaOngkir V2 (Komerce). Simpan sebagai secret. Kunci dikirim lewat header `key`, bukan URL.
- `RAJAONGKIR_ORIGIN_ID`: ID tujuan asal RajaOngkir, berupa angka. Bisa dicari dengan `node scripts/cari-tujuan-raja.mjs "Pekalongan"`.
- `RAJAONGKIR_COURIERS`: opsional, daftar kode kurir dipisah titik dua. Default `jne:sicepat:ide:sap:jnt:ninja:tiki:lion:pos:wahana:spx`. AnterAja tidak ada di daftar kurir RajaOngkir saat ini.
- `RAJAONGKIR_BASE_URL`: hanya untuk pengujian lokal. Isi sampai `/api/v1`, misalnya `http://127.0.0.1:8790/api/v1`. Kosongkan di produksi.

Tanpa `MENGANTAR_API_KEY` dan `MENGANTAR_ORIGIN_ID`, permintaan tarif mencoba RajaOngkir lebih dulu bila kredensialnya lengkap. Kalau keduanya tidak siap, permintaan ongkir memakai perkiraan zona, kecuali `dest` dikirim tanpa `zona`; dalam kasus itu server menjawab 503. Pencarian area menjawab 503 saat tidak ada kredensial yang siap.

RajaOngkir memakai kuota gratis 100 hit per hari, tanpa sandbox. Cache area, tarif, dan pemetaan tujuan dibuat supaya kuota tidak cepat habis. `.dev.vars` dan `.dev.vars.*` sudah masuk `.gitignore`; jangan pernah menaruh kunci asli di file yang dilacak Git.

## Menguji ongkir

Build dulu, lalu jalankan Pages Functions:

```sh
npm run build
wrangler pages dev dist --port 8788 --ip 127.0.0.1
```

Perkiraan zona bisa diuji tanpa variabel lingkungan. Untuk menguji tarif live tanpa kuota asli, jalankan server tiruan yang menjawab endpoint mengantar dan RajaOngkir, lalu jalankan:

```sh
wrangler pages dev dist --port 8789 --ip 127.0.0.1 \
  --binding MENGANTAR_API_KEY=test \
  --binding MENGANTAR_ORIGIN_ID=aaaaaaaaaaaaaaaaaaaaaaaa \
  --binding MENGANTAR_BASE_URL=http://127.0.0.1:8790 \
  --binding MENGANTAR_HANDLING_RP=2000 \
  --binding RAJAONGKIR_API_KEY=test \
  --binding RAJAONGKIR_ORIGIN_ID=65421 \
  --binding RAJAONGKIR_BASE_URL=http://127.0.0.1:8790/api/v1
```

Server tiruan perlu menjawab `GET /api/public/{key}/address/search`, `GET /api/public/{key}/order/estimate`, `GET /api/v1/destination/domestic-destination`, dan `POST /api/v1/calculate/domestic-cost`. Jangan memakai `MENGANTAR_BASE_URL` atau `RAJAONGKIR_BASE_URL` di produksi.

Untuk mencari ID tujuan RajaOngkir dengan key asli:

```sh
RAJAONGKIR_API_KEY=... node scripts/cari-tujuan-raja.mjs "Pekalongan"
```

Perintah itu mencetak ID kecamatan yang cocok. Salin ID area asal ke `RAJAONGKIR_ORIGIN_ID`. Untuk area tujuan, pakai ID pada permintaan tarif.

## Deploy

1. Hubungkan repo ke Cloudflare Pages. Build command `npm run build`, output `dist`.
2. Isi variabel lingkungan di project Pages. Tandai `MENGANTAR_API_KEY` dan `RAJAONGKIR_API_KEY` sebagai secret.
3. Pasang rate limit Cloudflare untuk `/api/area` dan `/api/ongkir` supaya kuota upstream tidak habis dipakai permintaan berulang.
4. Ganti `site` di `astro.config.mjs` dan URL sitemap di `public/robots.txt` dengan domain final.
5. Pastikan `MENGANTAR_ORIGIN_ID` berasal dari area asal yang benar dan `RAJAONGKIR_ORIGIN_ID` berupa ID angka yang cocok. Uji satu destinasi Jawa dan satu luar Jawa dengan kedua provider sebelum mengumumkan tarif live.
6. Konfirmasi izin pemakaian endpoint mengantar untuk toko pihak ketiga. Dokumentasi publik mengizinkan integrasi, tetapi izin tertulis lebih aman.
7. Pastikan `RAJAONGKIR_BASE_URL` dan `MENGANTAR_BASE_URL` kosong di produksi.

## Batasan yang masih terbuka

- Berat produk masih default 350 g ditambah 100 g packing. Belum ada hasil timbangan pemilik.
- Tarif zona cadangan adalah angka riset, bukan tarif yang disetujui pemilik.
- Tarif dan pencarian area RajaOngkir sudah diuji dengan API key asli pada 22 Oktober 2026. Alur mengantar live belum diuji dengan key asli.
- RajaOngkir memakai kuota gratis 100 hit per hari dan tidak punya sandbox. Uji dengan key asli harus hemat.
- Origin RajaOngkir harus cocok dengan lokasi asal toko. Jenggot, Pekalongan Selatan memiliki ID 65421. Bandengan, Pekalongan Utara memiliki ID 65432.
- Pencocokan tujuan RajaOngkir bersifat konservatif. Kalau bukti tidak cukup kuat, server menolak menebak dan memakai perkiraan zona.
- Biaya penanganan default 0. Pemilik perlu memutuskan apakah ada biaya tambahan.
- COD hanya ditampilkan sebagai fakta dari respons kurir. RajaOngkir selalu ditandai tanpa COD karena respons tarif tidak membuktikan dukungan COD. Kebijakan COD toko belum ditetapkan.
- Keranjang tidak menyimpan cadangan stok, tidak memproses pembayaran, dan tidak membuat nomor pesanan.
- Panel admin produk, harga, dan pengiriman belum ada.
- Domain final, `og:image`, dan verifikasi izin foto masih menjadi tugas deploy.

## Belum ada

- Panel admin produk, harga, pengiriman, dan bot WhatsApp/Telegram.
- Domain final dan `og:image`.
- Verifikasi izin dan watermark foto produksi.
