# webastina — Situs Batik Astina

Situs statis **Batik Astina** (kaftan & gamis batik dari Pekalongan) — **Astro 7 + Tailwind CSS 4**.

## Menjalankan

- `npm install`
- `npm run dev` → http://localhost:4321
- `npm run build` / `npm run preview`

## Struktur

- `src/assets/products/NN-nama/` — foto produk. **Folder = produk, nama file = varian warna.** Data katalog diturunkan otomatis dari sini (`src/data/products.ts`) — menambah produk cukup dengan menambah folder foto.
- `src/pages/` — `/` (beranda), `/katalog/` (semua + filter warna & pencarian), `/produk/[slug]/` (detail + galeri warna).
- `src/data/products.ts` — penghubung foto → data produk + harga (konstanta Rp100.000 sampai panel admin siap).
- `mockup/index.html` — mockup awal satu file (arsip referensi).
- `docs/` — riset pasar & konvensi kerja.

## Belum ada (lihat issue di GitHub)

- Panel admin produk/harga/pengiriman + bot WhatsApp/Telegram (jembatan AI)
- Domain & hosting, sitemap, og:image
- Verifikasi izin/watermark foto & resolusi foto produksi
