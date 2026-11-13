# Batik Astina: arah desain

**Design Read:** Reading this as: katalog busana batik Pekalongan untuk perempuan 25-45 yang membeli lewat HP dan marketplace, dengan bahasa editorial pesisir, dial ENERGY 2 / RHYTHM 3 / MOTION 1.

**Dial:** ENERGY 2 / RHYTHM 3 / MOTION 1.

## 1. Identitas

Batik Astina adalah lembar katalog, bukan toko serba ada. Setiap model punya nomor plate, nama, warna, dan harga. Nomor itu diulang di kartu, halaman produk, dan lembar pesanan, sehingga katalog terasa seperti satu benda yang bisa dibaca dari depan ke belakang.

Motif identitas yang dipakai berulang:

- Nomor plate dua digit: `01`, `02`, sampai `26`.
- Garis tipis sebagai pemisah baris katalog, bukan kartu dan bayangan.
- Foto produk 4:5 dengan latar putih.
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
| `mori` | `#ffffff` | Latar utama | Putih bersih. Dipilih pemilik supaya foto dan tipografi lebih menonjol dan halaman terasa seperti lembar katalog, bukan wallpaper. |
| `paper` | `#ffffff` | Latar plate, section, dan kontrol | Putih sama dengan latar utama. Pemisahan antarbagian dipindah ke garis tipis dan pita warna, bukan ke warna bidang. |
| `ink` | `#1b1b18` | Teks utama | Hitam hangat, kontras 17,26:1 di mori. |
| `indigo` | `#1e3547` | Warna inti pertama | Biru pesisir Pekalongan, dipakai untuk teks tegas, tombol utama, dan satu pita gelap. |
| `soga` | `#7a4a2b` | Warna inti kedua | Cokelat pewarna soga, dipakai untuk label, garis aksen, dan tautan sekunder. |
| `terakota` | `#b4553c` | Accent tunggal | Untuk state aktif, focus ring, dan satu momen aksen di home. |
| `muted` | `#5f5a50` | Teks sekunder | 6,85:1 di putih. Nyaman untuk teks 13-14px. |
| `line` | `#8f8574` | Border kontrol | 3,64:1 di putih, cukup untuk batas input dan tombol. |

Aturan kontras:

- Teks normal minimal 4,5:1. `muted`, `soga`, `indigo`, dan `ink` aman di atas putih.
- `terakota` di putih 4,88:1, jadi boleh untuk teks 15px ke atas. Untuk teks kecil pakai `soga`.
- `white` di `indigo` 12,69:1; `white` di `soga` 7,39:1; `white` di `terakota` 4,88:1.
- Garis dekoratif boleh memakai `ink/15`. Border kontrol memakai `line` agar tetap terlihat.
- Di atas putih, state aktif filter tidak boleh putih. Baris aktif memakai `indigo` 6% di atas putih, swatch aktif memakai cincin `terakota`.

Palet aktif: dua warna inti (`indigo`, `soga`), satu accent (`terakota`), dan netral (`mori`, `paper`, `ink`, `muted`). Tidak ada hex ad-hoc di halaman.

## 4. Tipografi

- **Display:** Newsreader. Alasan: kontras goresan tinggi pada serif ini terasa seperti garis canting, dan hurufnya tetap terbaca di ukuran besar.
- Wordmark "Batik Astina" memakai serif yang sama, "Astina" italic.
- **Body dan UI:** Instrument Sans. Alasan: grotesk ringkas dengan angka yang rapi, cocok untuk metadata katalog dan tombol.
- Bobot yang dimuat: Newsreader 400, 500, italic 400, italic 500; Instrument Sans 400 dan 500. Enam berat, turun dari sepuluh. Bobot 600 dihapus karena tidak dipakai di halaman mana pun.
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

- Wordmark teks di kiri, navigasi di kanan. Tidak ada strip fakta atau banner di atas header: pemilik merasa pita itu membingungkan dan terlihat seperti iklan, jadi dihapus.
- Navigasi: `Katalog`, `Cerita`, `Cara pesan`. Tiga tujuan yang berbeda dan semuanya ada.
- Tautan `Lembar pesanan` tetap ada di home, katalog, dan footer, bukan di header.
- Mobile: tombol menu 44x44, panel vertikal, `aria-controls`, `aria-expanded`, Escape menutup, tautan menutup panel.
- Header solid putih dengan border bawah. Tanpa backdrop blur.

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
- Memilih warna tidak hanya menyembunyikan model. Foto setiap kartu yang tampil ikut berganti ke varian warna itu, dan label warna di kartu ikut berubah. Memilih `Semua warna` mengembalikan foto utama.
- Peta URL varian dibuat saat build di `katalog.astro`, jadi tidak ada permintaan gambar untuk warna yang tidak sedang dipilih.
- Hasil pencarian diumumkan lewat `aria-live="polite"`.
- Empty state berisi sebab dan tombol `Reset filter`.
- `cari` memakai border `line`, tinggi 44px, font 16px, dan focus ring terakota.
- Slug `coklat` dinormalkan menjadi `cokelat` di lapisan data.

### Halaman produk

- Breadcrumb, nomor plate, nama, harga, jumlah warna.
- Galeri utama dan deretan tombol warna yang semuanya terlihat. `aria-pressed` diperbarui saat warna berubah.
- Fakta bahan, potongan, dan motif dalam definition list, bukan tiga kartu.
- WhatsApp memakai nomor toko yang sudah dikonfirmasi. Kalau nomor dikosongkan, tampilkan `WhatsApp belum tersedia` dan arahkan ke marketplace, jangan membuat tautan mati.
- Tombol `Tambah ke keranjang` menyimpan warna dan jumlah ke localStorage. Pembeli bisa membuka `/keranjang/` atau langsung mengirim pesan WhatsApp dari halaman produk.
- Model berikutnya berupa index bernomor, bukan grid kartu.

### Lembar pesanan

- Satu pekerjaan: semua model Rp100.000 dalam satu tabel yang bisa dipindai.
- Tautan internal dari home, katalog, dan footer.
- Bukan duplikat home. Tidak ada hero kedua, tidak ada cerita kedua.

### Keranjang dan ongkir

- Keranjang menyimpan pilihan di localStorage dengan kunci `batik-astina-keranjang-v1`. Item disimpan sebagai slug, warna, dan qty.
- Batas antarmuka: 1 sampai 10 buah per baris, maksimal 20 baris. Cek ongkir dibatasi 20 baris atau 50 buah. Pesanan lebih besar diarahkan ke WhatsApp atau marketplace.
- `/keranjang/` memakai `noindex`, tidak masuk sitemap, dan bukan checkout. Stok, ongkir final, dan pembayaran tetap dikonfirmasi lewat WhatsApp atau marketplace.
- Header menampilkan jumlah item. Jumlah diperbarui dari localStorage dan acara `storage` antar tab.
- Berat dihitung di server dari berat produk dikali jumlah ditambah `packingGram`, lalu dibulatkan ke atas ke kilogram utuh, minimal 1 kg. Angka berat masih menunggu timbangan pemilik.
- Area tujuan dicari lewat `/api/area?keyword=`. Satu provider: mengantar. Pencarian area hanya butuh `MENGANTAR_API_KEY`; tarif live butuh key dan `MENGANTAR_ORIGIN_ID`. Kalau kredensial belum terbaca atau upstream gagal, server turun ke dataset wilayah lokal (`mode:"perkiraan"`) dan mengirim `alasan` serta `upstream: {status, pesan}` untuk diagnosa. Combobox memakai debounce 300 ms, minimal 2 huruf, maksimal 5 saran, dan navigasi panah, Enter, Escape. Setiap saran menampilkan nama area dan provinsi.
- Tarif otomatis lewat `GET`/`POST /api/ongkir`. API key mengantar dan `estimatedSpecialPrice` tidak pernah masuk ke browser. Keranjang mengirim `{ dest, nama, items }`; server menghitung berat sendiri. Harga jual tarif live adalah harga dasar ditambah `MENGANTAR_HANDLING_RP`, lalu dibulatkan ke atas 500 rupiah.
- Perkiraan zona hanya untuk jalur `dest` lokal (`w:...`) atau saat mengantar gagal dan zona diketahui. Selalu berlabel `Perkiraan zona`; jangan menyamarkannya sebagai tarif kurir.
- Tanpa kredensial, area dan ongkir tetap menjawab 200 dengan `mode:"perkiraan"`: Jawa Rp15.000, Luar Jawa Rp25.000 untuk 1 kg pertama.
- Cache area `s-maxage=1800`. Cache tarif `s-maxage=900` dengan `stale-while-revalidate` dan `stale-if-error`. Respons dev memakai `no-store` dari modul yang sama.
- Tarif live tetap estimasi. ETA hanya ditampilkan kalau dikirim upstream. Jangan mengarang ETA, tarif, atau status pengiriman.
- Tiga tarif termurah tampil lebih dulu, sisanya di `Lihat semua`. Tarif termurah dipilih otomatis. Ongkir perkiraan juga disimpan ke localStorage supaya checkout menampilkan total yang sama, dengan label `Perkiraan zona`.
- Saat jumlah atau area berubah, tarif lama dibuang dan status meminta cek ulang.
- WhatsApp adalah CTA akhir. Pesan berisi item, subtotal, berat, tujuan, ongkir kalau ada, dan total. Pembayaran tidak diproses di situs.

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
- CTA spesifik: `Lihat 26 model`, `Buka katalog`, `Beli di Tokopedia`, `Beli di Shopee`, `Reset filter`, `Tambah ke keranjang`, `Cek ongkir`, `Kirim daftar lewat WhatsApp`.
- Tidak ada "Jelajahi", "Temukan", atau "Explore".
- Klaim harga selalu disertai catatan bahwa harga dan stok akhir ada di marketplace.
- Tidak ada testimoni, angka penjualan, atau logo klien.

## 9. Aset

- Logo: wordmark teks. Tidak ada monogram atau simbol yang dikarang. Favicon memakai huruf `BA` sebagai penanda teks, bukan logo resmi.
- Foto: `fotoUtama` di `src/data/katalog.json` memilih varian bersih untuk foto card, foto awal halaman produk, dan keadaan awal filter warna.
- 16 model punya varian foto bersih. 10 model hanya punya foto kolase atau berwatermark di repo: Daunda, Riyana, Lato, Kunci, Almina, Claudya, Polkadot, Sultan Hitam, Kirania, dan sebagian Madina/Sonya. Jangan menghapus watermark atau mengarang foto. Minta foto asli ke pemilik. Sampai itu ada, foto yang tersedia tetap dipakai dan dicatat di laporan.
- WhatsApp: nomor toko ada di `src/data/toko.ts` dan tidak boleh diganti dengan nomor contoh. Kalau nomor dikosongkan, tampilkan status belum tersedia dan arahkan ke marketplace.

## 10. Aksesibilitas dan state

- Skip link ke `#main`.
- Focus ring 2px terakota dengan offset 2px di semua kontrol.
- Tap target minimal 44x44.
- Kontras teks minimal 4,5:1, teks besar minimal 3:1.
- Menu mobile: keyboard, Escape, klik tautan, `aria-expanded`.
- Filter: radio, `aria-live`, reset, empty state.
- Keranjang: tombol jumlah minimal 44px, `aria-live` untuk perubahan jumlah, dan status kosong yang menjelaskan langkah berikutnya.
- Combobox area: `role="combobox"`, `aria-expanded`, `aria-controls`, `aria-activedescendant`. Daftar saran memakai `role="listbox"` dan `role="option"`. Panah, Enter, dan Escape bekerja tanpa mouse.
- Status pemuatan, hasil, dan galat ongkir memakai `aria-live="polite"` dan `aria-atomic="true"`.
- Gambar: fallback teks berisi nama model saat gagal muat.
- Tanpa JavaScript: semua model tetap tampil, dengan catatan bahwa filter membutuhkan JavaScript.
- Tema terang saja, putih. Alasan: pemilik meminta latar putih supaya foto dan tipografi menonjol. Tanpa toggle, jadi tidak ada mode kedua yang bisa rusak.

## 11. Yang tidak dipakai

- Shadow kartu, hover lift, scale gambar.
- Wallpaper batik generik, grain, garis oval berulang.
- Uppercase mikro dengan tracking lebar.
- Panah dekoratif di setiap CTA. `↗` hanya untuk tautan keluar.
- Kartu unggulan seragam tanpa focal point.
- Tiga langkah "Cara pesan" sebagai template.
- Klaim yang belum terbukti.
- Tarif ongkir karangan, ETA karangan, atau status pengiriman tanpa data kurir.
- Latar krem atau motif sebagai hiasan.

## 12. Keputusan setelah audit

- Latar utama diganti putih atas permintaan pemilik. Palet inti tetap: indigo, soga, terakota, ink, muted, line.
- Filter warna katalog sekarang mengganti foto kartu ke varian yang dipilih, atas permintaan pemilik. Peta URL dibuat saat build, jadi halaman tetap ringan.
- Foto cerita memakai Pita warna maroon, bukan Pamela sage, karena Pamela sage bermotif padat dan tidak cocok dengan kalimat "motif yang tidak terlalu ramai".
- Hero plate memakai Lukis warna putih, foto bersih satu model, dan motif floral besar yang terbaca dari jarak jauh.
- WhatsApp memakai nomor toko yang sudah dikonfirmasi. Status `belum tersedia` hanya muncul kalau nomor dikosongkan.
- Keranjang dan cek ongkir ditambahkan sebagai alur tanpa checkout. Pembayaran tetap lewat WhatsApp atau marketplace.
- Ongkir otomatis memakai mengantar dari server, dengan perkiraan zona sebagai jaring pengaman. Harga dan berat adalah estimasi, bukan tarif final.
