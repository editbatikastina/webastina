# Batik Astina: panduan desain (draft 2, 21 Desember 2026, sudah diaudit antislop)

File ini menggantikan `DESIGN.md` lama (arah "lembar katalog" putih, Oktober sampai November 2026). Taruh di root repo `webastina` sebagai `DESIGN.md`. Agen coding membaca file ini sebelum mengubah tampilan.

Tanda di setiap aturan:

- **[TETAP]** sudah ada di web sekarang atau di DESIGN.md lama, dan tetap dipakai.
- **[BARU]** arah baru yang dipilih pemilik pada 21 Desember 2026: dasar "Sogan Lebaran", ditambah tombol warna dan sudut membulat dari "Pastel Adem".
- **[CEK]** perlu dikonfirmasi pemilik sebelum dipakai. Sampai dikonfirmasi, jangan ditampilkan sebagai fakta.

Contoh visual: papan E (beranda) dan F (halaman produk) di kanvas "4 arah desain web Batik Astina" di Claude.

---

## 1. Inti brand

- **[BARU]** Batik Astina adalah butik kaftan batik Pekalongan yang terasa anggun untuk hari raya, tapi harganya terjangkau dan kainnya adem untuk dipakai seharian.
- **[BARU]** Kesan yang dikejar: butik, bukan lapak. Gelap hangat (cokelat sogan), aksen emas, huruf serif yang anggun, foto besar.
- **[BARU]** Keramahan datang dari bentuk yang membulat, tombol warna yang langsung bisa dipilih, dan bahasa yang sopan dan dekat.
- **[TETAP]** Jujur soal harga, ongkir, stok, dan warna. Tidak ada klaim yang tidak bisa dibuktikan.

Kalimat pegangan: **"Anggun di hari raya, tetap adem."**

**Design Read [BARU]:** Reading this as: toko butik kaftan untuk perempuan berhijab yang belanja dari HP, dalam gaya butik hangat (sogan dan emas, serif anggun, bentuk membulat), dial ENERGY 2 / RHYTHM 2 / MOTION 1.

- **ENERGY 2:** cukup hangat dan berani untuk iklan, tapi tetap tenang seperti butik.
- **RHYTHM 2:** bagian halaman konsisten, dengan dua pemecah ritme: pita gelap (hero dan "Tentang kain") dan baris chip warna.
- **MOTION 1:** hanya hover dan focus. Pembeli datang untuk melihat kain, bukan animasi.

**Motif identitas [BARU]:** potongan dekat motif batik asli dari foto produk, dipakai di blok gelap "Tentang kain" dan di galeri produk. Tidak ada pola batik buatan.

## 2. Audiens dan konteks

- **[TETAP]** Perempuan sekitar 25 sampai 50 tahun di Indonesia, sebagian besar berhijab, membuka web dari HP.
- **[BARU]** Sumber pengunjung yang dirancang: iklan Meta (orang baru yang belum kenal Astina) dan penonton live TikTok @batikastina. Hampir semua penjualan saat ini datang dari live (data Kalodata 21 November sampai 20 Desember 2026, perkiraan).
- **[BARU]** Momen utama: Lebaran 2027. Puncak belanja diperkirakan 1 sampai 7 Maret 2027, jadi web baru sebaiknya jalan paling lambat awal Februari 2027.
- Yang mereka cari dalam lima detik: model, warna, harga, ukuran, dan cara membeli yang jelas.

## 3. Palet warna

Semua warna lewat token. Tidak ada hex ad hoc di halaman. **[BARU]** kecuali disebut lain.

| Token | Hex | Peran |
|---|---|---|
| `sogan` | `#2B1D14` | Warna utama. Header, hero, pita gelap, tombol utama di latar terang, teks utama |
| `sogan-2` | `#4A3626` | Permukaan kedua di latar gelap (tombol ikon di header, garis di atas header) |
| `gading` | `#F6EFE3` | Latar halaman |
| `kertas` | `#FFFDF8` | Latar kartu produk, chip warna, panel info |
| `emas` | `#D4B06A` | Aksen. Tombol utama di latar gelap, label kecil di latar gelap, garis hias. **Jangan** jadi warna teks di latar terang |
| `emas-teks` | `#7A5C22` | Label kecil, tautan, dan aksen teks di latar terang |
| `pasir` | `#C9B9A3` | Teks kedua di latar gelap |
| `muted` | `#6E5A48` | Teks kedua di latar terang |
| `garis` | `#D9CBB4` | Garis pemisah hias (bukan batas kontrol) |
| `garis-kontrol` | `#8F7A60` | Batas chip, input, dan tombol garis yang belum aktif |
| `galat` | `#A3302A` | Pesan galat |
| `ok` | `#2F6B45` | Pesan berhasil |

Kontras yang sudah dihitung (WCAG):

| Pasangan | Rasio | Boleh untuk |
|---|---|---|
| `sogan` di `gading` | 14,3 : 1 | Semua teks |
| `gading` di `sogan` | 14,3 : 1 | Semua teks |
| `muted` di `gading` | 5,7 : 1 | Teks kecil |
| `emas-teks` di `gading` | 5,4 : 1 | Teks kecil, tautan |
| `emas` di `sogan` | 7,9 : 1 | Teks kecil di latar gelap |
| `sogan` di `emas` | 7,9 : 1 | Teks tombol emas |
| `pasir` di `sogan` | 8,5 : 1 | Teks kedua di latar gelap |
| `garis-kontrol` di `gading` | 3,6 : 1 | Batas kontrol (minimal 3 : 1) |
| `emas` di `gading` | 1,8 : 1 | **Gagal.** Jangan untuk teks atau batas penting |

Warna kain (swatch di chip warna) bukan token brand. Ambil dari data warna produk, dan selalu tulis nama warnanya di samping swatch, jangan andalkan warna saja.

**Gradient [BARU]:** hanya satu, yaitu lapisan gelap di bagian bawah foto hero supaya teks terbaca: dari `sogan` penuh di 0 sampai 70% tinggi blok teks, lalu memudar ke transparan di bagian paling atas. Semua teks hero harus duduk di area yang `sogan` penuh, supaya kontrasnya pasti. Tidak ada gradient lain di mana pun.

## 4. Tipografi

- **Judul [BARU]:** Cormorant Garamond, bobot 500 dan 600, italic 500 untuk penekanan. Dipakai untuk wordmark, H1, H2, dan nama model di kartu.
- **Isi dan antarmuka [BARU]:** Manrope, bobot 400, 500, 600, 700. Dipakai untuk paragraf, harga, tombol, label, form.
- Muat dari Google Fonts dengan `display=swap`, hanya bobot di atas.
- Alasan Cormorant Garamond: serif berkontras tinggi yang terasa seperti label butik dan busana hari raya, cocok dengan pilihan pemilik pada arah "Sogan Lebaran".
- Alasan Manrope: sans yang lebar dan jelas di layar HP, angka harganya rapi, dan tetap enak dibaca untuk kalimat bahasa Indonesia yang panjang.

| Peran | Huruf | Ukuran di HP | Catatan |
|---|---|---|---|
| Wordmark | Cormorant 600 | 24 sampai 26px | "ASTINA" huruf besar, jarak huruf 0.12em, di bawahnya "BATIK PEKALONGAN" Manrope 10px emas, jarak 0.14em. Ini satu-satunya tempat huruf besar berjarak lebar, karena ia bagian dari wordmark |
| H1 hero | Cormorant 500 | 36 sampai 40px, line-height 1.02 | Boleh satu frasa italic |
| H1 halaman produk | Cormorant 600 | 36 sampai 38px | Nama model saja, kata "Kaftan" di depan |
| H2 bagian | Cormorant 500 atau 600 | 24 sampai 30px | |
| Nama model di kartu | Cormorant 600 | 20px | Rata tengah |
| Label kecil | Manrope 600 | 12 sampai 13px | Huruf biasa (bukan huruf besar), tanpa jarak huruf tambahan, warna `emas-teks` di terang atau `emas` di gelap. Hanya dipakai kalau menambah informasi yang tidak ada di judul |
| Isi | Manrope 400 | 14 sampai 15px, line-height 1.55 | Maksimal 62 karakter per baris |
| Harga | Manrope 700 | 22px di halaman produk, 13 sampai 16px di kartu | Angka tabular |
| Tombol | Manrope 700 | 14 sampai 15px | Huruf biasa, contoh "Lihat 26 model", bukan huruf besar semua |

- **[BARU]** Cormorant tipis di ukuran kecil. Jangan pakai di bawah 20px.
- **[TETAP]** Tidak ada teks di bawah 11px. Input minimal 16px supaya iOS tidak memperbesar halaman.

## 5. Bentuk, jarak, dan kedalaman

- **Radius [BARU]** (menggantikan radius 0 yang lama):
  - Hero: tanpa radius, foto penuh selebar layar (permintaan pemilik, 21 Desember 2026)
  - Blok besar (Tentang kain, ajakan WhatsApp): 24px
  - Kartu produk: 20px, foto di dalamnya 16px
  - Panel info dan accordion: 16px
  - Tombol: penuh (`999px`, bentuk pil)
  - Chip warna dan tombol ikon: penuh
  - Swatch: lingkaran
  - Input (cari, form checkout): 12px, bukan pil, supaya kolom isian terbedakan dari tombol
  - Alasan: makin kecil dan makin sering ditekan sebuah elemen, makin bulat bentuknya. Blok besar tetap bersudut lembut, bukan pil, supaya halaman tidak terasa seperti deretan kapsul.
- **Jarak [TETAP]:** skala 4, 8, 12, 16, 20, 24, 28, 32, 48. Tepi halaman di HP 16px. Hero tidak punya tepi. Jarak antarbagian sengaja tidak sama: 28px sebelum judul bagian besar, 18 sampai 20px di antara blok yang berhubungan.
- **Bayangan [TETAP]:** tidak ada. Pemisahan lewat warna permukaan (`kertas` di atas `gading`) dan garis tipis.
- **Gerak [TETAP]:** hanya hover dan focus, transisi warna 150 sampai 200ms. Tidak ada animasi muncul saat load, parallax, atau carousel otomatis. Hormati `prefers-reduced-motion`.

## 6. Foto dan motif

- **[BARU]** Foto produk rasio 4:5, sudut membulat sesuai bagian 5. Foto pertama: badan penuh, model berhijab, cahaya terang.
- **[BARU]** Setiap model idealnya punya tiga foto: badan penuh, dekat bagian motif, dan cara jatuh kainnya saat bergerak.
- **[BARU]** Potongan dekat motif dipakai sebagai elemen dekoratif satu-satunya (misalnya di blok "Tentang kain"). Tidak ada wallpaper batik generik.
- **[TETAP]** Jangan menghapus watermark atau mengarang foto.
- **[CEK]** Banyak foto sekarang adalah foto pemasok, sebagian membawa watermark merek lain dan tulisan larangan menjiplak, termasuk foto Lato dan Almina. Foto seperti itu jangan dipakai di hero atau iklan Meta. Prioritas foto sendiri: Lato, Almina, Claudya, Alexa, Daunda (model terlaris menurut Kalodata). Frame dari rekaman live bisa jadi sumber cepat.

## 7. Komponen

### Wordmark [CEK]
- "ASTINA" dengan baris "BATIK PEKALONGAN" adalah wordmark teks sementara, bukan logo resmi. Kalau Batik Astina punya logo, pakai logo itu dan hapus aturan ini. Jangan membuat simbol atau monogram.

### Pita atas [BARU]
- Latar `sogan`, teks `emas` 12px, satu baris, rata tengah.
- Isi: satu fakta yang berlaku sekarang, misalnya "Koleksi Lebaran 1448 H, dikirim dari Pekalongan". Ganti setelah Lebaran.

### Header [BARU]
- Latar `sogan`, tinggi 64px. Kiri tombol menu, tengah wordmark, kanan tombol keranjang (lingkaran `sogan-2`) dengan jumlah item.
- **[TETAP]** Tombol 44x44, menu bisa dibuka keyboard, Escape menutup, `aria-expanded`.
- **[TETAP]** Pencarian tetap ada, di dalam menu atau ikon cari.

### Hero [BARU]
- Foto penuh selebar layar, tanpa kartu, bingkai, atau sudut membulat (permintaan pemilik). Tinggi di HP sekitar 580px.
- Lapisan gradient (bagian 3) di bawah, berisi: H1, satu kalimat dengan harga, dan satu tombol emas pil "Lihat 26 model".
- Tidak ada label kecil di atas H1. Pita atas sudah menyebut Lebaran, dan H1 sudah menyebut hari raya.
- Harga wajib terlihat di layar pertama.
- **[TETAP]** Foto hero berupa `<img>`, tidak `loading="lazy"`, dengan `fetchpriority="high"` serta `width` dan `height`.

### Chip warna "Belanja per warna" [BARU, dari Pastel Adem]
- Ditaruh tepat di bawah hero, sebelum daftar model.
- Tiap chip: tinggi 44px, pil, latar `kertas`, batas `garis-kontrol`, swatch lingkaran 26px, nama warna Manrope 600 14px.
- Aktif: batas `sogan` 1.5px. Gunakan `aria-pressed` atau radio.
- Chip pertama "Semua warna" sekaligus tombol reset, lalu 5 warna yang paling banyak modelnya. Daftar warna lengkap ada di katalog. Jangan tulis jumlah warna yang tidak dihitung dari data.
- Memilih warna membuka katalog dengan filter warna itu, dan foto kartu berganti ke varian warna tersebut **[TETAP]** (logika filter lama dipakai lagi).
- Chip yang sama dipakai di halaman produk untuk memilih warna.

### Kartu produk [BARU]
- Latar `kertas`, radius 20px, padding 6px, foto 4:5 radius 16px.
- Di bawah foto, rata tengah: nama dengan kata benda dulu, "Kaftan Asmat" (Cormorant 600 20px), lalu "Rp100.000 · 6 warna" (Manrope 13px `muted`).
- Grid 2 kolom di HP, jarak 14px.
- Seluruh kartu adalah tautan ke halaman produk. Hover hanya mengubah warna teks.
- Label seperti "Terlaris" hanya boleh muncul kalau datanya ada.

### Halaman produk [BARU]
- Galeri: foto utama 4:5 radius 24px, deretan foto kecil 64x80 di bawahnya.
- Label kecil "Kaftan rayon santung", H1 "Kaftan Alexa", harga 22px tebal, catatan "Harga sama untuk semua warna".
- "Warna: Navy" lalu chip warna (lihat di atas).
- Tiga kotak fakta: Bahan, Potongan, Ukuran.
- Accordion (`details`/`summary`, tinggi minimal 52px): Ukuran dan cara ukur, Cara mencuci, Pengiriman dari Pekalongan, Tukar dan retur. Isi yang belum ada ditulis sebagai `[ISI DARI PEMILIK]`, jangan dikarang.
- Foto mengikuti warna yang dipilih. Kalau warna itu belum punya foto, tulis "Foto warna hitam belum ada. Foto di atas warna navy." Jangan pakai foto warna lain diam-diam.
- Tombol garis "Tanya stok lewat WhatsApp".
- Pita beli menempel di bawah layar (HP dan tablet saja): latar `sogan`, harga dan warna terpilih di kiri, tombol emas "Tambah ke keranjang" di kanan. **[TETAP]** Pakai safe area iPhone, jangan menutup focus ring.
- **[TETAP]** Marketplace (TikTok Shop, Tokopedia, Shopee) di balik satu disclosure, bukan tiga tombol yang bersaing.

### Keranjang dan checkout [TETAP, gaya BARU]
- Alur dan logika lama tetap: localStorage, cek ongkir lewat server, perkiraan zona berlabel, konfirmasi admin lewat WhatsApp, kode pesanan.
- Yang berubah hanya tampilan: latar `gading`, panel `kertas` radius 16px, tombol pil, judul Cormorant.
- Penanda langkah: 1 Keranjang, 2 Data pengiriman, 3 Konfirmasi. Langkah aktif `sogan`, `aria-current="step"`.

### Ajakan WhatsApp [BARU]
- Satu blok di akhir beranda: latar `kertas` radius 24px, judul "Butuh saran ukuran?", satu kalimat, tombol pil `sogan` "Chat WhatsApp". Pesan otomatis menyebut model dan warna yang sedang dilihat.
- **[TETAP]** Tidak ada tombol WhatsApp mengambang yang menutupi konten. Nomor dari `src/data/toko.ts`.

### Info live TikTok [CEK]
- Usulan: baris kecil di pita atas atau di atas footer, "Live tiap malam di TikTok @batikastina", dengan tautan ke profil.
- Jam live belum dikonfirmasi pemilik. Jangan tulis jam sampai pemilik menyebutkannya.

### Footer [BARU]
- Latar `gading`, garis atas `garis`, teks `muted` 12px. Isi: tautan katalog, bantuan, privasi, dan kanal TikTok Shop, Tokopedia, Shopee.

## 8. Aturan HP dulu

- **[TETAP]** Uji di lebar 360, 390, dan 414px. Tidak boleh ada gulir ke samping.
- **[BARU]** Layar pertama beranda memuat foto hero, H1, harga, dan satu tombol.
- **[BARU]** Chip warna terlihat setelah satu gulir pendek dari hero.
- **[TETAP]** Semua tombol dan chip minimal 44x44px.
- **[TETAP]** Grid katalog 2 kolom. Nama model maksimal dua baris.

### Desktop dan tablet [BARU]

Contoh: papan G (beranda desktop) dan H (halaman produk desktop) di kanvas.

| Lebar layar | Nama | Tata letak |
|---|---|---|
| di bawah 768px | HP | Satu kolom, aturan di atas |
| 768 sampai 1023px | Tablet | Grid produk 3 kolom, hero masih bertumpuk (foto di atas, teks di bawah) |
| 1024px ke atas | Desktop | Grid produk 4 kolom, hero dua sisi, halaman produk dua kolom |

- **Lebar konten:** maksimal 1200px, di tengah, tepi 24px. Teks panjang maksimal 62 karakter per baris. Hero dan pita gelap tetap selebar layar.
- **Header desktop:** satu baris setinggi 76px. Menu teks di kiri (Katalog, Pertanyaan, Chat WhatsApp), wordmark di tengah (32px), cari dan keranjang di kanan. Tidak ada tombol menu.
- **Hero desktop:** selebar layar, tinggi sekitar 640px, tanpa kartu atau bingkai. Kiri: teks di atas `sogan` padat (H1 sampai 72px, kalimat harga 17px, tombol "Lihat 26 model" dan "Tanya lewat WhatsApp"). Kanan: foto mengisi penuh, dengan gradient dari `sogan` di tepi kiri foto yang memudar ke transparan sekitar 45% lebar foto, sehingga foto menyatu dengan sisi teks. Teks tidak pernah duduk di atas foto.
- **Grid produk:** `repeat(auto-fill, minmax(220px, 1fr))` dengan jarak 24px, jadi 4 kolom di 1200px dan turun sendiri di layar lebih kecil. Kartu sama seperti di HP, nama 22px.
- **Chip warna:** judul "Belanja per warna" dan chip berada di satu baris kalau muat.
- **Tentang kain dan ajakan WhatsApp:** berdampingan dalam satu baris (2 : 1), turun bertumpuk di bawah sekitar 860px.
- **Halaman produk desktop:** dua kolom. Kiri: deretan foto kecil vertikal 84x105px dan foto utama 4:5. Kanan (maksimal 520px): label, H1 52px, harga 26px, chip warna, tombol "Tambah ke keranjang" dan "Tanya stok lewat WhatsApp" berdampingan, kotak fakta, accordion. Pita beli menempel di bawah **tidak** dipakai di desktop, karena tombolnya sudah terlihat.
- **Breadcrumb** tampil di halaman produk desktop: Beranda / Katalog / Kaftan Alexa.
- Semua baris memakai `flex-wrap` atau grid otomatis, sehingga tidak ada gulir ke samping di lebar berapa pun.

## 9. Aksesibilitas

- **[TETAP]** Skip link ke `#main`, kontras teks minimal 4,5 : 1, kontrol minimal 3 : 1.
- **[BARU]** Focus ring 2px dengan offset 2px: warna `sogan` di latar terang, `emas` di latar gelap. (Terakota lama tidak dipakai lagi.)
- **[TETAP]** Chip warna dan pilihan warna memakai `aria-pressed` atau radio, dan nama warna selalu tertulis.
- **[TETAP]** `aria-live` untuk jumlah keranjang, hasil filter, dan hasil ongkir.
- **[TETAP]** Setiap foto punya alt yang menyebut model dan warna, dan fallback teks nama model kalau gagal dimuat.
- **[TETAP]** Tanpa JavaScript, semua model tetap tampil.
- **[BARU]** Semua yang bisa ditekan memakai `cursor: pointer` di CSS dasar; yang nonaktif `cursor: not-allowed`. Hover, active, dan disabled punya tampilan berbeda, tidak hanya beda warna (misalnya garis bawah atau perubahan latar).
- **[BARU]** Tindakan memakai `<button>`, pindah halaman memakai `<a href>`. Tombol ikon punya `aria-label`, ikonnya `aria-hidden="true"`.
- **[TETAP]** Setiap halaman punya `lang="id"`, `<title>` sendiri, landmark `header`, `nav`, `main`, `footer`, satu `h1`, dan tidak melompati level judul. Jangan blokir zoom.
- **[TETAP]** Menu HP bisa ditutup dengan Escape.

## 9b. State yang wajib ada [BARU]

| Tempat | Kosong | Memuat | Galat |
|---|---|---|---|
| Filter warna dan cari di katalog | "Belum ada model warna ini" + tombol "Lihat semua warna" | Kartu lama tetap tampil sampai hasil baru siap | Pesan "Katalog gagal dimuat" + tombol "Coba lagi" |
| Foto produk per warna | "Foto warna X belum ada. Foto di atas warna Y." | Kotak `kertas` seukuran foto (rasio 4:5) | Nama model sebagai teks di dalam kotak foto |
| Keranjang | "Keranjang masih kosong" + tautan ke katalog | (dibaca dari perangkat, langsung tampil) | (tidak ada) |
| Cek ongkir | Minta isi area tujuan dulu | "Menghitung ongkir…" dengan `aria-live` | "Ongkir belum bisa dihitung" + label "Perkiraan zona" sebagai cadangan [TETAP] |
| Checkout | (tidak berlaku) | Tombol kirim nonaktif dengan teks "Mengirim pesanan…" | Pesan di atas form, isian yang sudah diketik tetap ada |
| Tambah ke keranjang | (tidak berlaku) | (langsung) | Kalau gagal simpan, tulis "Belum tersimpan, coba lagi" |

## 9c. Kinerja [BARU]

- Setiap `<img>` punya `width` dan `height` atau `aspect-ratio`. Foto kartu `loading="lazy"`, foto hero tidak.
- Font dimuat dengan `display=swap` dan `preconnect`. Tidak ada script pihak ketiga yang memblokir di `<head>`; Meta Pixel dimuat `async`.
- Jangan menulis skor Lighthouse atau angka Web Vitals yang tidak diukur.

## 10. Nada bahasa

- **[BARU]** Sopan, hangat, dan tenang, seperti pemilik butik yang membantu pelanggan memilih. Bukan teriak promo.
- **[BARU]** Toko menyebut diri "kami". Pembeli disapa "Kakak" atau "Kak" di ajakan dan template WhatsApp. Jangan pakai "Anda". **[CEK]** apakah sapaan ini cocok dengan cara bicara di live.
- **[TETAP]** Kalimat pendek, sebut angka, kata benda dulu lalu nama model ("Kaftan Alexa", bukan "Alexa").
- **[TETAP]** Jujur soal batas: ongkir perkiraan, warna di layar bisa berbeda, stok dikonfirmasi.

Contoh:

| Tempat | Pakai | Jangan |
|---|---|---|
| H1 hero | Anggun di hari raya, *tetap adem.* | Koleksi terbaik nomor satu! |
| Kalimat hero | Kaftan batik Pekalongan dari rayon santung. Rp100.000 per potong. | Buruan sebelum kehabisan! |
| Judul bagian | Belanja per warna / Model pilihan | Jelajahi koleksi kami |
| Tentang kain | Motif batik khas Pekalongan. Rayon santung yang jatuh lembut. | Motif pesisir |
| Ajakan WA | Butuh saran ukuran? Kami bantu pilih model dan warna lewat WhatsApp. | Hubungi admin untuk informasi lebih lanjut |
| Catatan warna | Warna di layar bisa sedikit berbeda dari kain aslinya. | (tidak ditulis sama sekali) |
| Template WA | Halo Kak, saya mau tanya Kaftan Alexa warna Navy, stoknya ada? | Halo admin |

Kata yang tidak dipakai:

- **"pesisir"** dalam bentuk apa pun ("batik pesisir", "motif pesisir", "biru pesisir"). Permintaan pemilik, 21 Desember 2026. Gantinya: "batik Pekalongan", "motif khas Pekalongan".
- **[TETAP]** "Jelajahi", "Temukan", "Explore", "minggu ini", "Karya Pekalongan".
- **[TETAP]** Istilah internal: "plate", "index", "lembar pesanan".
- **[TETAP]** Em dash. Pakai koma, titik, atau titik dua.
- **[BARU]** "tulis", "cap", atau "handmade" untuk kain, kecuali pemilik mengonfirmasi cara pembuatannya.

## 11. Boleh dan jangan

Boleh:
- Latar gelap `sogan` untuk header, hero, dan satu atau dua pita per halaman.
- Emas sebagai aksen kecil: tombol di latar gelap, label, garis.
- Sudut membulat dan tombol pil di semua kontrol.
- Satu gradient gelap di bawah foto hero.

Jangan:
- Emas sebagai teks di latar terang (gagal kontras).
- Gradient di tombol, kartu, atau latar halaman.
- Bayangan, efek kaca, glow, atau kartu yang membesar saat hover.
- Rating bintang, jumlah terjual, testimoni, atau hitung mundur palsu.
- Harga coret dan diskon persen yang tidak benar-benar berlaku.
- Foto dengan watermark merek lain di hero, kartu unggulan, atau iklan.
- Lebih dari satu tombol utama di satu layar.

## 11b. Alasan keputusan [BARU]

- **Warna sogan dan emas:** pemilik memilih arah "Sogan Lebaran" karena terasa seperti butik dan menjual untuk hari raya.
- **Latar gading, bukan gelap penuh:** foto kain dan teks panjang lebih jelas di latar terang; gelap dipakai sebagai pita untuk bagian penting saja. Satu tema saja, tanpa mode gelap, karena identitas brand sudah membawa warna gelap.
- **Gradient hero:** pemilik menyukainya, dan fungsinya membuat teks terbaca di atas foto.
- **Tata letak:** hero, chip warna, model pilihan, tentang kain, ajakan WhatsApp. Urutannya mengikuti pertanyaan pembeli: ini apa, warnanya apa saja, modelnya mana, kainnya bagaimana, kalau ragu tanya ke siapa.
- **Kartu produk:** produk memang perlu dibandingkan berdampingan; kartu `kertas` di atas `gading` memisahkan tanpa bayangan.
- **Chip warna di atas:** pemilik menyukainya dari arah "Pastel Adem"; pembeli live sering mulai dari warna, bukan dari nama model.
- **Sudut membulat:** pemilik menyukainya; memberi rasa ramah pada arah butik yang gelap.
- **Ikon:** hanya menu, cari, keranjang, dan kembali, garis tipis yang sama. Tidak ada ikon hiasan.

## 12. Catatan untuk agen coding

Ganti token di `src/styles/global.css` (`@theme`):

| Token lama | Nilai lama | Token baru | Nilai baru |
|---|---|---|---|
| `mori` | `#ffffff` | `gading` | `#F6EFE3` |
| `paper` | `#ffffff` | `kertas` | `#FFFDF8` |
| `ink` | `#1b1b18` | `sogan` | `#2B1D14` |
| `indigo` | `#1e3547` | `sogan` (tombol) / `sogan-2` | `#2B1D14` / `#4A3626` |
| `soga` | `#7a4a2b` | `emas-teks` | `#7A5C22` |
| `terakota` | `#b4553c` | `emas` (aksen di gelap) | `#D4B06A` |
| `muted` | `#5f5a50` | `muted` | `#6E5A48` |
| `line` | `#8f8574` | `garis-kontrol` | `#8F7A60` |
| (baru) | | `garis`, `pasir`, `galat`, `ok` | lihat bagian 3 |
| `wa` | `#1fa855` | hapus | Tombol WA memakai warna brand |

- `--font-serif`: "Cormorant Garamond". `--font-sans`: "Manrope".
- Hapus aturan lama "radius 0" dan "latar putih".
- Pertahankan semua logika: katalog dari folder foto, `katalog.json`, keranjang, ongkir, checkout, admin, Meta Pixel.
- Kerjakan per halaman: beranda, halaman produk, katalog, keranjang, checkout, lalu sisanya. Cek tiap halaman di 360 dan 390px sebelum lanjut.
- Sebelum menyerahkan, jalankan `npm run build`, buka setiap halaman, dan klik setiap tombol, tautan, chip, accordion, dan menu satu per satu. Catat hasilnya per elemen. Tidak boleh ada tombol yang tidak melakukan apa pun.

## 13. Yang perlu dikonfirmasi pemilik [CEK]

1. Harga di web Rp100.000 per potong. Rata-rata di TikTok Shop sekitar Rp86 ribu (perkiraan Kalodata). Harga mana yang ditampilkan di web?
2. Jam live TikTok yang biasa.
3. Sapaan "Kak" atau tetap netral.
4. Ukuran per model (lingkar dada dan panjang) untuk kotak "Ukuran".
5. Kebijakan tukar dan retur.
6. Tautan Shopee di web sekarang mengarah ke toko bernama "elrumycollection". Apakah itu toko yang benar?
7. Jadwal foto sendiri untuk lima model terlaris.
8. Apakah Batik Astina punya logo resmi, atau wordmark teks "ASTINA" dipakai dulu.
