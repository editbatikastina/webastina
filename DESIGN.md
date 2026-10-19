# Batik Astina: arah desain

**Design Read:** Reading this as: katalog busana batik Pekalongan untuk perempuan 25-45 yang membeli lewat HP dan marketplace, dengan bahasa editorial pesisir, dial ENERGY 2 / RHYTHM 3 / MOTION 1.

**Dial:** ENERGY 2 / RHYTHM 3 / MOTION 1.

## 1. Identitas

Batik Astina adalah lembar katalog, bukan toko serba ada. Setiap model punya nomor plate, nama, warna, dan harga. Nomor itu diulang di kartu, halaman produk, dan lembar pesanan, sehingga katalog terasa seperti satu benda yang bisa dibaca dari depan ke belakang.

Motif identitas yang dipakai berulang:

- Nomor plate dua digit: `01`, `02`, sampai `26`.
- Garis tipis sebagai pemisah baris katalog, bukan kartu dan bayangan.
- Foto produk 4:5 dengan latar kertas mori.
- Kata "Astina" dalam Newsreader italic sebagai wordmark. Tidak ada simbol logo yang dikarang.

Alasan: katalog busana butuh urutan dan perbandingan. Nomor dan garis membuat urutan itu terlihat, tanpa menambah dekorasi yang tidak membawa informasi.

## 2. Audiens dan konteks

- Perempuan 25-45 di Indonesia.
- Sebagian besar membuka dari HP, sering dari tautan marketplace atau iklan.
- Yang dicari: model, warna, harga, bahan, dan jalur pembelian yang jelas.
- Yang tidak dicari: cerita brand yang bisa dipakai merek apa pun.

## 3. Palet

| Token | Hex | Peran | Alasan |
|---|---|---|---|
| `mori` | `#f4ecdc` | Latar utama | Warna kertas mori, netral hangat yang tidak membiru seperti krem fesyen generik. |
| `paper` | `#fbf7ee` | Latar plate dan kontrol | Satu tingkat lebih terang dari mori, memberi bidang baca tanpa bayangan. |
| `ink` | `#1b1b18` | Teks utama | Hitam hangat, kontras 14,7:1 di mori. |
| `indigo` | `#1e3547` | Warna inti pertama | Biru pesisir Pekalongan, dipakai untuk teks tegas, tombol utama, dan satu pita gelap. |
| `soga` | `#7a4a2b` | Warna inti kedua | Cokelat pewarna soga, dipakai untuk label, garis aksen, dan tautan sekunder. |
| `terakota` | `#b4553c` | Accent tunggal | Hanya untuk state aktif, focus ring, dan satu momen aksen. Bukan warna teks kecil di mori. |
| `muted` | `#5f5a50` | Teks sekunder | 5,83:1 di mori, 6,41:1 di paper. Masih nyaman untuk teks 13-14px. |
| `line` | `#8f8574` | Border kontrol | 3,1:1 di mori, cukup untuk batas input dan tombol. |

Aturan kontras:

- Teks normal minimal 4,5:1. `muted`, `soga`, `indigo`, dan `ink` aman di mori dan paper.
- `terakota` di mori hanya 4,15:1. Jangan pakai untuk teks di bawah 18px. Pakai sebagai latar dengan teks putih (4,88:1), focus ring, atau teks besar.
- `white` di `indigo` 12,69:1; `white` di `soga` 7,39:1; `mori` di `indigo` 10,8:1.
- Garis dekoratif boleh memakai `ink/15`. Border kontrol memakai `line` agar tetap terlihat.

Palet aktif: dua warna inti (`indigo`, `soga`), satu accent (`terakota`), dan netral (`mori`, `paper`, `ink`, `muted`). Tidak ada hex ad-hoc di halaman.

## 4. Tipografi

- **Display:** Newsreader. Alasan: kontras goresan tinggi pada serif ini terasa seperti garis canting, dan hurufnya tetap terbaca di ukuran besar.
- **Body dan UI:** Instrument Sans. Alasan: grotesk ringkas dengan angka yang rapi, cocok untuk metadata katalog dan tombol.
- Wordmark: "Batik" reguler, "Astina" italic. Ini wordmark teks, bukan logo resmi.
- H1: `clamp(2.75rem, 7vw, 5.5rem)`, line-height 0.94.
- H2: `clamp(2rem, 4.5vw, 3.5rem)`, line-height 1.0.
- Body: 15px di mobile, 16px di desktop, line-height 1.7.
- Label dan metadata: minimal 12px. Uppercase hanya untuk header tabel dan label state, tracking maksimal 0.08em.
- Tidak ada teks 8-10px. Tidak ada uppercase dengan tracking 0.18em sampai 0.30em.

## 5. Komposisi

- Satu focal point per layar. Di home, headline dan plate utama berbagi satu komposisi; tidak ada kartu lain yang menyaingi ukurannya.
- RHYTHM 3: setiap halaman punya bentuk yang berbeda.
  - Home: masthead, plate utama, index bernomor, artikel dengan crop foto asli, catatan pesan dua langkah, pita marketplace.
  - Katalog: rail filter lengket di kiri, grid plate di kanan.
  - Produk: galeri lengket di kiri, informasi di kanan, daftar fakta, index model berikutnya.
  - Lembar pesanan: tabel harga penuh, bukan hero duplikat.
- Spacing memakai skala 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Section tidak memakai padding yang sama terus-menerus.
- Lebar konten maksimal 1320px. Teks panjang maksimal 62ch.
- Tidak ada shadow, glass, glow, atau gradient. Elevasi tidak dipakai karena katalog ini datar seperti kertas.
- Radius: 0 untuk kartu, tombol, input, dan plate. Bulat hanya untuk swatch warna dan avatar inisial jika benar-benar diperlukan.

## 6. Komponen

### Header

- Strip fakta: `26 model · Rp100.000 · Katalog Pekalongan`, dengan tautan `Lembar pesanan`.
- Wordmark teks di kiri, navigasi di kanan.
- Navigasi: `Katalog`, `Cerita`, `Cara pesan`. Tiga tujuan yang berbeda dan semuanya ada.
- Mobile: tombol menu 44x44, panel vertikal, `aria-controls`, `aria-expanded`, Escape menutup, tautan menutup panel.
- Header solid mori dengan border bawah. Tanpa backdrop blur.

### Plate produk

- Rasio 4:5, `object-cover`, latar paper.
- Nomor plate di atas nama.
- Nama model dalam Newsreader, harga dalam Instrument Sans.
- Jumlah warna ditulis sebagai fakta, bukan badge.
- Hover hanya mengubah warna garis dan teks. Tidak ada scale, lift, atau shadow.
- Di bawah 380px, nama dan harga disusun vertikal agar tidak keluar container.

### Filter katalog

- Radio tunggal, bukan chip multi-aktif.
- Setiap baris minimal 44px, berisi swatch, nama warna, dan jumlah model.
- Opsi `Semua warna` selalu ada dan menjadi reset.
- Hasil pencarian diumumkan lewat `aria-live="polite"`.
- Empty state berisi sebab dan tombol `Reset filter`.
- `cari` memakai border `line`, tinggi 44px, font 16px, dan focus ring terakota.
- Slug `coklat` dinormalkan menjadi `cokelat` di lapisan data.

### Halaman produk

- Breadcrumb, nomor plate, nama, harga, jumlah warna.
- Galeri utama dan deretan tombol warna yang semuanya terlihat. `aria-pressed` diperbarui saat warna berubah.
- Fakta bahan, potongan, dan motif dalam definition list, bukan tiga kartu.
- WhatsApp ditampilkan sebagai status, bukan tombol mati: `WhatsApp belum tersedia` dengan catatan bahwa pembelian lewat marketplace.
- Model berikutnya berupa index bernomor, bukan grid kartu.

### Lembar pesanan

- Satu pekerjaan: semua model Rp100.000 dalam satu tabel yang bisa dipindai.
- Tautan internal dari strip header, katalog, dan footer.
- Bukan duplikat home. Tidak ada hero kedua, tidak ada cerita kedua.

## 7. Motion

MOTION 1: hover dan focus saja.

- Transisi warna 150-200ms.
- Tidak ada reveal saat load, parallax, loop, atau animasi beruntun.
- `scroll-behavior: smooth` hanya aktif jika pengguna tidak meminta reduced motion.
- Tidak ada endless pulse atau status dot dekoratif.

## 8. Copy

- Tanpa em dash. Gunakan koma, titik, titik dua, atau kurung.
- Tanpa "minggu ini", "tanpa perantara", "dijahit", "dijawab pengelola", atau "Karya Pekalongan" sampai pemilik mengonfirmasi.
- Angka warna dihitung dari data: 26 model, 26 warna unik, 139 foto kombinasi model dan warna.
- CTA spesifik: `Lihat 26 model`, `Buka katalog`, `Beli di Tokopedia`, `Beli di Shopee`, `Reset filter`.
- Tidak ada "Jelajahi", "Temukan", atau "Explore".
- Klaim harga selalu disertai catatan bahwa harga dan stok akhir ada di marketplace.
- Tidak ada testimoni, angka penjualan, atau logo klien.

## 9. Aset

- Logo: wordmark teks. Tidak ada monogram atau simbol yang dikarang. Favicon memakai huruf `BA` sebagai penanda teks, bukan logo resmi.
- Foto: `fotoUtama` di `src/data/katalog.json` memilih varian bersih untuk foto card dan foto awal halaman produk.
- 16 model punya varian foto bersih. 10 model hanya punya foto kolase atau berwatermark di repo: Daunda, Riyana, Lato, Kunci, Almina, Claudya, Polkadot, Sultan Hitam, Kirania, dan sebagian Madina/Sonya. Jangan menghapus watermark atau mengarang foto. Minta foto asli ke pemilik. Sampai itu ada, foto yang tersedia tetap dipakai dan dicatat di laporan.
- WhatsApp: nomor asli belum ada. Jangan memakai `6280000000000`. Tampilkan status belum tersedia dan arahkan ke marketplace.

## 10. Aksesibilitas dan state

- Skip link ke `#main`.
- Focus ring 2px terakota dengan offset 2px di semua kontrol.
- Tap target minimal 44x44.
- Kontras teks minimal 4,5:1, teks besar minimal 3:1.
- Menu mobile: keyboard, Escape, klik tautan, `aria-expanded`.
- Filter: radio, `aria-live`, reset, empty state.
- Gambar: fallback teks berisi nama model saat gagal muat.
- Tanpa JavaScript: semua model tetap tampil, dengan catatan bahwa filter membutuhkan JavaScript.
- Tema terang saja. Alasan: foto produk dan katalog ini dibangun di atas kertas mori, seperti lembar katalog cetak. Tidak ada toggle, jadi tidak ada mode kedua yang bisa rusak.

## 11. Yang tidak dipakai

- Shadow kartu, hover lift, scale gambar.
- Wallpaper batik generik, grain, garis oval berulang.
- Uppercase mikro dengan tracking lebar.
- Panah dekoratif di setiap CTA. `↗` hanya untuk tautan keluar.
- Kartu unggulan seragam tanpa focal point.
- Tiga langkah "Cara pesan" sebagai template.
- Klaim yang belum terbukti.
