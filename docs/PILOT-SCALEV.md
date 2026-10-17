# Pilot Scalev — Panduan test drive (gratis)

Tujuan: membuktikan (atau menolak) bahwa **Scalev** bisa menggantikan rencana "web admin + bot" yang akan kita bangun sendiri, **sebelum** memutuskan langganan. Latar belakang keputusan: GitHub issue #1 (riset + keputusan pemilik 2026-10-17: pilot dulu, build sendiri HOLD).

---

## Langkah untuk kamu & pengelola toko (±30 menit)

### 1. Daftar akun gratis
- Buka https://scalev.id → **Register**. Tanpa kartu kredit, setup < 5 menit.
- Pantau email — Scalev mengirim materi fitur otomatis (bisa di-unsubscribe).

### 2. Buat toko
- Sidebar: **Toko & Pelanggan** → tambahkan toko "Batik Astina".
- Gunakan alamat asli Pekalongan — nanti dipakai untuk ongkir & penjemputan kurir.

### 3. Masukkan 3 produk uji (sidebar: **Produk & Bundel**)
Model warna = varian. Harga seragam **Rp100.000**.

| Produk | Warnanya (varian) |
|---|---|
| Almina | abu-abu, bata, biru-muda, cokelat, kuning, pink-dusty, sage, ungu |
| Lukis | biru-muda, coklat-susu, pink, putih, sage |
| Madina | biru-muda, coklat-susu, hitam, jotol, maroon, navy |

Foto sudah ada di repo, folder per model: `src/assets/products/19-almina/sage.jpg`, `15-lukis/putih.jpg`, `01-madina/hitam.jpg`, dst.
Tes yang penting: **upload foto dari HP** — kalau pengelola akan sering kerja dari HP, harus nyaman.

### 4. Bikin jalur checkout
Paling cepat: checkout link produk / form pesanan lewat **Page Builder**. Catat limit apa saja yang free plan berlakukan di langkah ini (temuan pilot).

### 5. Uji checkout end-to-end
- Isi seperti customer: nama, alamat, WA → sampai layar pembayaran (QRIS/VA/transfer).
- Tidak harus benar-benar membayar; kalau mau, 1 order kecil nyata tidak masalah.
- Perhatikan: kejelasan total (produk + ongkir), tata letak di HP, kesimpulan varian.

### 6. Tes notifikasi order
- Cari pengaturan integrasi/notifikasi → nyalakan **Telegram** & email.
- Buat 1 order uji → cek notifikasi masuk (ya/tidak, telat berapa lama).
- Notifikasi WA umumnya butuh WABA/gateway — mungkin tidak bisa di free plan; ya sudah, catat saja.

### 7. (Opsional) Coba HTML Mode sekali
Saat ini kita bisa memintaku generate satu LP HTML sederhana lalu upload lewat **HTML Mode** — cara Scalev menjalankan "LP = landing Meta ads" mereka. Bandingkan rasa pakainya dengan situs kita sendiri.

---

## Isi formulir pengamatan (isi saat pilot)

1. Kemudahan tambah/ubah produk & harga (skala 1–5)
2. Ramah untuk pengelola toko non-teknis (1–5)
3. Notifikasi order masuk Telegram? (ya/tidak, telat berapa menit)
4. Checkout yang nyaman dilihat di HP (1–5)
5. Info total (produk + ongkir) jelas & benar?
6. Apa yang Keren? Apa yang mengerikan?

## Kriteria keputusan sesudah pilot

- **Basic (Rp147rb/bln)** — kalau pengalaman di atas oke **dan** kita ingin katalog situs terhubung penuh + checkout di domain sendiri (fee e-payment 1%). Basic juga memunculkan Storefront API (headless).
- **Lite (Rp57rb/bln)** — kalau cukup tombol "Pesan" di situs kita membuka halaman checkout Scalev (fee 5%).
- **Batal** — kalau tergiur atau kerjanya mehribet → kembali ke rencana build sendiri di Cloudflare (lihat issue #1: D1 + R2 + Workers + bot Telegram).

## Catatan biaya agar tidak heran

- Scalev fee di e-payment: **5%** (paket free / Lite), turun ke **1%** (Basic ke atas + custom domain checkout). Transfer bank manual **0%**.
- Di atasnya ada fee payment provider (Xendit dst) dan **PPN 11%** pad subscription.
- **Storefront API (headless) hanya aktif di Basic ke atas** — di free/Lite endpoint poker terakhir sengaja menyimulasikan "Store not found". Iklan pengujian UX-nya merasa mudah, bukan API-nya.

## Kaitan

- Keputusan arsitektur & riset Scalev: issue #1
- Domain/hosting + meta foundation: issue #3, #6
