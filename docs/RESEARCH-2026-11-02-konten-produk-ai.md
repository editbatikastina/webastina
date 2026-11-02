# Konten produk AI Batik Astina: audit 27 listing Tokopedia dan pipeline Gemini

**Riset 2 November 2026** untuk Batik Astina, Pekalongan.

**Pertanyaan riset:** konten produk seperti apa yang benar-benar dibutuhkan 26 model Batik Astina, dan bagaimana pipeline Gemini yang mengambil PDF/ZIP, menganalisis produk secara multimodal, lalu menghasilkan hook, storyboard, VO, prompt video, dan materi PDP yang layak terbit?

**Putusan:** bangun pipeline konten, tetapi jangan mulai dari video. Mulai dari kebersihan data dan foto. Katalog lokal punya 26 model, 139 foto warna, dan satu harga Rp100.000, sementara 21 dari 27 listing Tokopedia dijual Rp85.000. Konten AI tidak akan menyelamatkan harga yang tidak konsisten, foto berwatermark, atau dua listing Almina yang saling makan. Setelah fondasi itu dibenahi, Gemini 3.8 Flash cukup untuk analisis dan penulisan, Gemini Omni Flash untuk video pendek, dan Gemini 3.8 Flash TTS untuk VO Indonesia. Biaya API untuk analisis 26 produk di bawah 1 dolar AS; biaya review manusia yang jauh lebih besar.

## 1. Ringkasan eksekutif

- **Katalog lokal:** 26 model aktif, 139 kombinasi warna/foto unik, semua Rp100.000, berat default 350 g ditambah 100 g kemasan. Satu warna hanya punya satu foto. Tidak ada deskripsi per motif, tidak ada tabel ukuran, tidak ada foto detail, tidak ada video.
- **Tokopedia:** 27 listing untuk 26 model. Total penjualan listing saat ini 10.126, tetapi 93 persennya berasal dari dua listing: Almina 5.701 dan Lato 3.712. Sepuluh listing terbawah hanya menjual 22 potong. Lima belas listing belum punya ulasan.
- **Harga:** 21 listing Rp85.000, tiga listing Rp100.000 (Asmat, Madina, Lukis), satu Rp87.000 (Lato), satu Rp91.300 (Renda Semprot), satu Rp80.000 (Kirania). Rata-rata Rp86.789, median Rp85.000. Situs menjual semua model Rp100.000. Selisih Rp15.000 per potong adalah masalah positioning, bukan sekadar angka.
- **Almina ganda:** listing utama 5.701 terjual dan 222 ulasan; listing kedua 114 terjual dan 13 ulasan. Keduanya Rp85.000, sama-sama 8 warna, tetapi label varian berbeda (`Birmud` vs `Biru Muda`, `Coksu` vs `Cokelat`, `Pink` vs `Pink Dusty`). Ini kanibalisasi dan membingungkan pembeli.
- **Slug salah:** Asmat memakai slug `motif-madina`; Madina memakai `motif-hana`; Hana memakai `motif-jogja`. H1 dan isi PDP tetap benar karena routing memakai ID produk. Masalahnya ada di URL, SEO, dan tautan yang dibagikan, bukan di konten produk.
- **Deskripsi homogen:** 17 dari 27 listing memakai deskripsi identik 2.286 karakter. Tujuh listing punya variasi teks, tiga kosong (Ainun, Lukis, Kirania). Tidak ada deskripsi yang benar-benar menjelaskan motif, warna, atau cara pakai per model.
- **Foto belum siap produksi:** dari 139 foto, 137 berukuran 700 x 700, satu 640 x 640, satu 540 x 540. Semua persegi, ditampilkan di kartu 4:5. Sejumlah foto memuat watermark pemasok seperti `SHOFIYA`, label model seperti `Githa` dan `Claudya`, serta watermark pihak ketiga lain seperti `AW`, `igresia.tomby`, dan `Gaya Lora`. Foto utama Almina menampilkan label `Githa`; foto Lato menampilkan label `Claudya`. Status hak pakai belum jelas.
- **Konten yang dibutuhkan bukan "copy lebih banyak":** yang dibutuhkan adalah bukti, warna yang akurat, ukuran yang jelas, dan alasan untuk memilih model tertentu. Pipeline harus menghasilkan 5 sampai 10 hook, 3 storyboard, 1 VO, 3 prompt video, dan satu paket copy PDP per produk, lalu menahan semuanya di antrean review.
- **Rekomendasi model:** `gemini-3.8-flash` untuk analisis dan penulisan, `gemini-omni-1.1-flash` untuk video 9:16 720p, `gemini-3.8-flash-tts` untuk VO Indonesia. Jangan pakai Veo 3.1 Preview; layanan itu sudah dimatikan 22 Oktober 2026.

## 2. Metode dan batas data

### 2.1 Sumber lokal

- `src/data/katalog.json` untuk nama model, harga, status aktif, dan foto utama.
- `src/data/products.ts` untuk agregasi katalog, normalisasi warna, berat default, dan ringkasan.
- `src/pages/produk/[slug].astro` untuk copy PDP yang sekarang tampil.
- `src/assets/products/` untuk 139 foto produk.
- `docs/data/audit-katalog-tokopedia-2026-11-02.csv` dan `.json` untuk data audit per listing.

### 2.2 Sumber marketplace

- Halaman toko: https://www.tokopedia.com/batik-astina/product
- 27 halaman PDP dibuka satu per satu pada 2 November 2026. Semua 27 berhasil dibaca.
- Data yang diambil: harga listing, jumlah terjual, rating, jumlah ulasan, warna varian, berat, jumlah media, judul, URL, ID produk, dan deskripsi.
- Deteksi slug mismatch dilakukan dengan membandingkan slug URL dengan H1 dan nama produk aktual di halaman PDP.

### 2.3 Sumber model AI

Dokumentasi resmi Google Gemini diakses 2 November 2026:

- Model: https://ai.google.dev/gemini-api/docs/models
- Harga: https://ai.google.dev/gemini-api/docs/pricing
- Dokumen PDF: https://ai.google.dev/gemini-api/docs/document-processing
- Pemahaman gambar: https://ai.google.dev/gemini-api/docs/image-understanding
- Structured output: https://ai.google.dev/gemini-api/docs/structured-output
- Files API: https://ai.google.dev/gemini-api/docs/files
- Gemini Omni Flash: https://ai.google.dev/gemini-api/docs/omni
- Text-to-speech: https://ai.google.dev/gemini-api/docs/speech-generation

### 2.4 Batas

- Angka Tokopedia adalah snapshot. Harga, stok, rating, dan jumlah terjual bisa berubah setelah 2 November 2026.
- Tidak ada akses ke data penjualan internal, traffic situs, konversi, atau isi ulasan lengkap. Karena itu laporan ini tidak mengklaim sebab-akibat antara konten dan penjualan.
- Status hak pakai foto tidak diverifikasi ke pemilik usaha. Temuan watermark dan label adalah hasil inspeksi visual, bukan kesimpulan hukum.
- Nama motif tidak diverifikasi. Istilah seperti "geometris", "polkadot", dan "swirl" adalah deskripsi visual, bukan nama motif resmi.
- Pipeline AI di laporan ini adalah rancangan, belum implementasi produksi.

## 3. Audit katalog lokal

### 3.1 Angka dasar

| Item | Nilai |
|---|---:|
| Model aktif | 26 |
| Listing Tokopedia | 27 |
| Kombinasi warna/foto unik | 139 |
| Foto jika duplikat Almina dihitung | 147 |
| Harga lokal | Rp100.000 untuk semua model |
| Berat default | 350 g |
| Kemasan | 100 g |
| Total berat default per paket | 450 g, dibulatkan ke 1 kg di checkout |
| Foto per model | 4 sampai 9 |
| Foto per warna | 1 |

Situs memakai satu harga untuk semua warna. Ini sederhana dan mudah dipromosikan, tetapi membuat harga tidak bisa menyesuaikan biaya kain, tingkat kesulitan motif, atau panjang model. Di marketplace, harga justru bervariasi Rp80.000 sampai Rp100.000.

### 3.2 Copy PDP yang sekarang

PDP lokal memakai pola yang sama untuk semua model:

- H1 `Kaftan {nama}`.
- Label `Kaftan rayon santung · Pekalongan`.
- Harga Rp100.000 dan kalimat `Harga sama untuk semua warna`.
- Pemilih warna.
- Ukuran diarahkan ke WhatsApp: `Tanya lingkar dada dan panjang`.
- Bahan: `Rayon santung, tenunan ringan yang jatuh lembut dan tidak kaku. Motif mengikuti katalog, warna mengikuti stok yang tersedia.`
- Potongan: `Longgar, lengan karet`.
- Motif: `Batik pesisir`.
- FAQ bahan, ukuran, cara cuci, pengiriman, retur.

Tidak ada:

- deskripsi motif per model,
- cerita warna,
- rekomendasi styling,
- tabel ukuran,
- tinggi model dan ukuran yang dipakai,
- foto detail kain, jahitan, lengan, atau bagian dalam,
- video gerak,
- ulasan pelanggan,
- alasan memilih model ini dibanding model lain.

PDP lokal juga tidak memuat klaim `busui friendly`, `resleting depan`, `lingkar dada 170 cm`, atau `panjang 130-135 cm` yang ada di deskripsi Tokopedia. Artinya, informasi produk yang paling berguna justru tertinggal di marketplace.

### 3.3 Audit foto

Hasil pemeriksaan 139 file:

- 137 foto berukuran 700 x 700 px.
- 1 foto 640 x 640 px (Kirania maroon).
- 1 foto 540 x 540 px (Polkadot lavender).
- Semua rasio 1:1, sementara kartu produk dan PDP memakai bingkai 4:5. Pemotongan otomatis bisa memotong kepala, hem, atau detail motif.
- Satu foto per warna. Tidak ada foto belakang, samping, detail kain, atau cara pakai.
- Beberapa foto adalah kolase atau panel ganda, misalnya Daunda, Sonya, dan Polkadot. Polkadot memakai tiga panel berulang dengan resolusi rendah.
- Beberapa foto memuat watermark dan label pihak lain:
  - `SHOFIYA` pada Almina, Lato, dan Claudya.
  - `Githa` pada foto Almina.
  - `Claudya` pada foto Lato.
  - `Riyana Kaftan` pada foto Riyana.
  - `AW` pada Hana dan `igresia.tomby` pada Alexa.
  - `Gaya Lora` pada Kirania.
- Foto Almina dan Lato memperlihatkan label model yang berbeda dari nama file dan nama model lokal. Ini bisa berarti nama lokal adalah nama internal, atau foto berasal dari katalog pemasok lain. Belum ada jawaban dari pemilik.
- Kirania adalah dress bertingkat (tiered dress), bukan kaftan. Alexa tampil sebagai set/outer dengan layer, bukan kaftan satu potong. Dua contoh ini menunjukkan kategori produk perlu diverifikasi, bukan hanya copy.

Konsekuensi:

1. **Hak pakai:** foto berwatermark tidak boleh dipakai untuk kampanye tanpa izin tertulis. Menghapus watermark dengan inpainting bukan solusi legal dan juga merusak bukti asal.
2. **Kualitas brand:** campuran foto studio, outdoor, selfie, dan kolase membuat katalog terasa seperti reseller, bukan produsen Pekalongan.
3. **Kualitas AI:** model multimodal akan membaca watermark dan label yang salah. Jika prompt tidak dikunci, model bisa menyebut `Githa` atau `Claudya` sebagai nama produk.
4. **Kualitas video:** video produk membutuhkan gerak kain, detail jahitan, dan beberapa sudut. Satu foto per warna tidak cukup untuk menghasilkan video yang meyakinkan.

### 3.4 Masalah data yang terlihat

- Nama model lokal tidak selalu sama dengan nama di foto atau deskripsi marketplace.
- Tiga listing memakai slug yang salah.
- Dua listing Almina memakai label varian yang berbeda.
- Berat Tokopedia 380 g untuk hampir semua listing, sedangkan lokal memakai 350 g ditambah 100 g kemasan. Apakah 380 g itu berat bersih atau berat kirim, belum jelas.
- Kirania 300 g di Tokopedia, lebih ringan dari model lain. Ini perlu dicek karena modelnya justru dress bertingkat.
- `katalog.json` memakai harga default 100.000 dan berat default 350 g. Tidak ada catatan kapan terakhir ditimbang atau diuji.
- Tidak ada `product_id` internal yang menjadi kunci stabil. Pipeline sebaiknya memakai ID Tokopedia atau ID internal, bukan slug, karena slug bisa berubah dan sudah terbukti salah.

## 4. Audit Tokopedia per produk

### 4.1 Konteks toko

Halaman toko Batik Astina menampilkan:

- 12 rb terjual.
- Rating 4,7 dari 119 ulasan.
- Buka sejak Juni 2023.
- Lokasi Kota Pekalongan.
- 27 listing aktif saat audit.

Jumlah penjualan 27 listing saat ini 10.126. Selisih dengan 12 rb kemungkinan berasal dari listing lama, listing yang dihapus, atau pembelian yang tidak lagi tercatat di listing aktif. Karena itu, angka toko dan angka listing tidak boleh dijumlahkan atau dianggap sama.

Jumlah ulasan listing 359, sedangkan header toko menampilkan 119 ulasan. Perbedaan ini menunjukkan cakupan metrik yang berbeda. Jangan memakai salah satunya untuk menyimpulkan kualitas tanpa membaca definisi metriknya.

### 4.2 Harga dan penjualan

| Harga Tokopedia | Jumlah listing | Total terjual |
|---|---:|---:|
| Rp80.000 | 1 | 8 |
| Rp85.000 | 21 | 6.372 |
| Rp87.000 | 1 | 3.712 |
| Rp91.300 | 1 | 26 |
| Rp100.000 | 3 | 8 |

- Rata-rata harga Rp86.789; median Rp85.000.
- Tiga listing Rp100.000 (Asmat, Madina, Lukis) total hanya 8 terjual. Dua di antaranya juga memakai slug yang salah.
- Lato Rp87.000 terjual 3.712, jadi harga bukan satu-satunya faktor. Kombinasi model, riwayat listing, ulasan, dan eksposur jauh lebih penting.
- Kirania Rp80.000 hanya 8 terjual. Harga termurah tidak menjamin permintaan.
- Penjualan sangat terkonsentrasi: dua listing teratas menyumbang 93 persen, lima teratas 96,6 persen. Sepuluh listing terbawah hanya 22 potong.

### 4.3 Tabel 27 listing

Keterangan kolom:

- **Harga lokal** selalu Rp100.000.
- **Warna** adalah jumlah warna lokal / jumlah warna Tokopedia.
- **Rating** dalam skala 0 sampai 5; angka 0 berarti belum ada rating.
- **Ulasan** adalah jumlah ulasan listing.
- **Catatan** menandai masalah data, bukan penilaian kualitas produk.

| No | Model | Harga lokal | Harga Tokopedia | Terjual | Rating (ulasan) | Media | Warna | Catatan |
|---:|---|---:|---:|---:|---:|---:|---:|---|
| 1 | [Asmat](https://www.tokopedia.com/batik-astina/gamis-kaftan-jumbo-terbaru-rayon-premium-busui-motif-madina-dress-panjang-nyaman-muslim-wanita-1737512941776832435-1737512945669081011) | Rp100.000 | Rp100.000 | 3 | 0 (0) | 13 | 6/6 | slug, harga, 0 ulasan |
| 2 | [Madina](https://www.tokopedia.com/batik-astina/gamis-kaftan-terbaru-bahan-rayon-premium-jumbo-busui-motif-hana-dress-panjang-muslim-wanita-1737512552390297523-1737512477152151475) | Rp100.000 | Rp100.000 | 5 | 0 (0) | 10 | 5/5 | slug, harga, 0 ulasan |
| 3 | [Hana](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-jogja-dress-panjang-muslim-wanita-1735153439407638451-1735153441007044531) | Rp100.000 | Rp85.000 | 17 | 5 (1) | 11 | 5/5 | slug |
| 4 | [India](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-india-dress-panjang-muslim-wanita-nyaman-pekalongan-1731578312980924339) | Rp100.000 | Rp85.000 | 1 | 0 (0) | 11 | 5/5 | 0 ulasan |
| 5 | [Pita](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-pita-dress-panjang-muslim-wanita-1731578278116886451) | Rp100.000 | Rp85.000 | 1 | 0 (0) | 10 | 5/5 | 0 ulasan |
| 6 | [Ainun](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-ainun-dress-panjang-muslim-wanita-1731578176238618547) | Rp100.000 | Rp85.000 | 1 | 0 (0) | 11 | 5/5 | 0 ulasan |
| 7 | [Daunda](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-daunda-dress-panjang-muslim-wanita-1731578044882913203) | Rp100.000 | Rp85.000 | 29 | 0 (0) | 9 | 4/4 | 0 ulasan |
| 8 | [Semprot](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-semprot-dress-panjang-muslim-wanita-1731577890612414387) | Rp100.000 | Rp85.000 | 0 | 0 (0) | 8 | 4/4 | 0 ulasan |
| 9 | [Polos](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-polos-dress-panjang-muslim-wanita-1731577853111011251) | Rp100.000 | Rp85.000 | 25 | 5 (3) | 11 | 5/5 |  |
| 10 | [Ranti](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-ranti-dress-panjang-muslim-wanita-1731577812092225459) | Rp100.000 | Rp85.000 | 3 | 0 (0) | 11 | 5/5 | 0 ulasan |
| 11 | [Karina](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-karina-dress-panjang-muslim-wanita-1731576536446699443) | Rp100.000 | Rp85.000 | 2 | 0 (0) | 10 | 5/5 | 0 ulasan |
| 12 | [Jogja](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-jogja-dress-panjang-muslim-wanita-1731576509945907123) | Rp100.000 | Rp85.000 | 20 | 5 (1) | 11 | 5/5 |  |
| 13 | [Lidi](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-lidi-dress-panjang-muslim-wanita-1731576356919609267) | Rp100.000 | Rp85.000 | 6 | 0 (0) | 10 | 5/5 | 0 ulasan |
| 14 | [Riyana](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-riyana-dress-panjang-muslim-wanita-nyaman-pekalongan-1731550365262841779) | Rp100.000 | Rp85.000 | 48 | 4 (4) | 11 | 5/5 |  |
| 15 | [Lukis](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-lukis-dress-panjang-wanita-muslim-nyaman-1731530199253419955) | Rp100.000 | Rp100.000 | 0 | 0 (0) | 11 | 5/5 | harga, 0 ulasan |
| 16 | [Lato](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-lato-long-dress-muslim-wanita-1731521151918114739) | Rp100.000 | Rp87.000 | 3.712 | 3,9 (88) | 11 | 5/5 |  |
| 17 | [Kunci](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-kunci-dress-panjang-wanita-muslim-nyaman-1731521070835533747) | Rp100.000 | Rp85.000 | 26 | 4,5 (4) | 10 | 5/5 |  |
| 18 | [Sonya](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-sonya-dress-panjang-muslim-wanita-nyaman-1731491826599298995) | Rp100.000 | Rp85.000 | 52 | 5 (7) | 19 | 9/9 |  |
| 19 | [Almina](https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-almina-dress-panjang-muslim-wanita-nyaman-1731489027886188467) | Rp100.000 | Rp85.000 | 5.701 | 4,5 (222) | 17 | 8/8 |  |
| 20 | [Renda Semprot](https://www.tokopedia.com/batik-astina/gamis-kaftan-renda-motif-semprot-bahan-rayon-premium-jumbo-busui-resleting-depan-dress-panjang-muslim-wanita-1729609620891469747) | Rp100.000 | Rp91.300 | 26 | 0 (0) | 10 | 5/5 | 0 ulasan |
| 21 | [Claudya](https://www.tokopedia.com/batik-astina/gamis-kaftan-kekinian-rayon-premium-busui-motif-claudya-baju-muslim-wanita-long-dress-jumbo-terbaru-panjang-lebaran-1729583228480489395) | Rp100.000 | Rp85.000 | 189 | 4,5 (12) | 11 | 5/5 |  |
| 22 | [Alexa](https://www.tokopedia.com/batik-astina/gamis-kaftan-terbaru-bahan-rayon-premium-kekinian-busui-motif-alexa-baju-muslim-wanita-long-dress-jumbo-panjang-lebaran-1729583142025136051) | Rp100.000 | Rp85.000 | 66 | 0 (0) | 12 | 6/6 | 0 ulasan |
| 23 | [Almina](https://www.tokopedia.com/batik-astina/gamis-kaftan-terbaru-bahan-rayon-premium-motif-almina-baju-muslim-wanita-dress-jumbo-kekinian-busui-friendly-lebaran-1729583016016840627) | Rp100.000 | Rp85.000 | 114 | 4,5 (13) | 17 | 8/8 | duplikat |
| 24 | [Polkadot](https://www.tokopedia.com/batik-astina/gamis-wanita-kekinian-polkadot-premium-long-dress-rayon-busui-kancing-depan-baju-muslim-wanita-terbaru-renda-karet-panjang-1729588759140468659) | Rp100.000 | Rp85.000 | 30 | 4 (3) | 13 | 6/6 |  |
| 25 | [Sultan Hitam](https://www.tokopedia.com/batik-astina/gamis-sultan-hitam-mewah-kekinian-bahan-rayon-premium-long-dress-renda-busui-resleting-depan-baju-muslim-wanita-kaftan-jumbo-terbaru-panjang-lebaran-1729582953005156275) | Rp100.000 | Rp85.000 | 25 | 0 (0) | 11 | 5/5 | 0 ulasan |
| 26 | [Pamela](https://www.tokopedia.com/batik-astina/gamis-kaftan-kekinian-premium-bahan-rayon-tebal-busui-motif-pamela-baju-muslim-wanita-jumbo-terbaru-dress-lebaran-mewah-dewasa-1729583141855397811) | Rp100.000 | Rp85.000 | 16 | 5 (1) | 12 | 6/6 |  |
| 27 | [Kirania](https://www.tokopedia.com/batik-astina/gamis-rayon-premium-kekinian-kirania-long-dress-viral-busui-kancing-depan-baju-muslim-wanita-midi-dress-terbaru-rempel-panjang-1729588605811656627) | Rp100.000 | Rp80.000 | 8 | 0 (0) | 11 | 5/5 | 0 ulasan, 300 g |

### 4.4 Pola deskripsi

Dari 27 deskripsi yang berhasil diambil:

- 17 listing memakai teks identik 2.286 karakter.
- 7 listing punya teks yang berbeda, tetapi masih berpola template.
- 3 listing tidak punya deskripsi yang terbaca (Ainun, Lukis, Kirania).

Deskripsi 17 listing yang identik memuat:

- sapaan `Hai Kak`,
- klaim `produsen fashion Batik dari Pekalongan`,
- klaim `kualitas produk Grade A`,
- klaim pengrajin `diakui oleh UNESCO`,
- bahan `Rayon Santung premium Grade A`,
- `Busui friendly resleting depan`,
- `Lengan Karet`,
- `Leher Bulat`,
- `Bisa untuk yang gemuk maupun langsing`,
- `BB 110 Kg`,
- `Lingkar Dada 170 cm`,
- `Panjang Badan 130-135 cm`,
- toleransi 0-2 cm,
- tips mencuci.

Masalahnya bukan panjangnya. Masalahnya, teks itu tidak membedakan Almina dari Asmat, Lato, atau Kirania. Pembeli yang membuka dua PDP akan melihat teks yang sama dan menyimpulkan bahwa produknya juga sama. Padahal motif, warna, dan potongan visualnya berbeda.

Klaim yang perlu diaudit sebelum dipakai ulang:

- `Grade A`: subjektif, tidak ada definisi.
- `diakui UNESCO`: UNESCO mengakui Batik Indonesia sebagai warisan budaya, bukan produk ini. Kalimatnya harus diubah menjadi konteks warisan budaya, bukan klaim produk.
- `Busui friendly`: hanya benar jika ada resleting atau bukaan yang benar-benar berfungsi. Harus dicek per model.
- `BB 110 Kg`: klaim fit yang perlu uji coba pada tubuh nyata.
- `Tidak luntur` atau `tidak berubah warna`: tidak boleh diklaim tanpa uji colorfastness.
- `Bisa untuk yang gemuk maupun langsing`: bisa terdengar body-shaming. Ganti dengan bahasa fit yang netral.

### 4.5 Temuan per produk

#### 4.5.1 Almina: dua listing, satu model

| Listing | Terjual | Rating | Ulasan | Media | Warna |
|---|---:|---:|---:|---:|---|
| Listing 19 | 5.701 | 4,5 | 222 | 17 | Abu-abu, Pink, Sage, Birmud, Coksu, Ungu, Bata, Kuning |
| Listing 23 | 114 | 4,5 | 13 | 17 | Biru Muda, Pink Dusty, Ungu, Sage, Cokelat, Abu-abu, Bata, Kuning |

Total permintaan Almina jika digabung: 5.815 terjual. Ini model terkuat di toko. Tetapi dua listing dengan harga sama dan warna yang tumpang tindih membuat:

- pembeli bingung harus membuka yang mana,
- ulasan terpecah,
- stok varian bisa bentrok,
- iklan bisa bersaing sendiri,
- label warna tidak konsisten.

Rekomendasi:

1. Jadikan listing 19 sebagai kanonis karena riwayat penjualan dan ulasannya jauh lebih besar.
2. Pindahkan atau petakan varian listing 23 ke listing 19. Jangan hapus listing 23 sebelum stok dan tautannya aman.
3. Standarkan nama warna di situs, Tokopedia, Shopee, dan materi iklan. Pilih satu nama untuk setiap shade.
4. Jika `Birmud` dan `Biru Muda` adalah warna yang sama, pakai `Biru Muda`. Jika `Coksu` dan `Cokelat` berbeda, pertahankan keduanya dengan swatch yang jelas.
5. Setelah 30 hari, tutup atau redirect listing 23. Jika Tokopedia tidak mengizinkan merge, pertahankan sebagai listing arsip dengan tautan ke listing utama, tanpa iklan.

#### 4.5.2 Asmat, Madina, Hana: slug salah

| Model | Slug di URL | H1/isi produk | ID |
|---|---|---|---|
| Asmat | `...motif-madina...` | Motif Asmat | 103927862270 |
| Madina | `...motif-hana...` | Motif Madina | 103927701121 |
| Hana | `...motif-jogja...` | Motif Hana | 103267577498 |

H1 dan isi PDP benar. Routing Tokopedia memakai ID produk, bukan slug. Jadi ini bukan kasus produk tertukar. Ini masalah SEO dan tautan:

- URL yang dibagikan menyebut motif yang salah.
- Mesin pencari bisa mengira halaman ini tentang Madina, Hana, atau Jogja.
- Jika ada yang menyalin URL dan mengganti ID, produk bisa tertukar.
- Analitik berbasis slug bisa salah mengelompokkan.

Rekomendasi:

1. Perbaiki slug di dashboard Tokopedia jika fitur itu tersedia.
2. Jika tidak bisa, gunakan URL kanonis di semua materi dan jangan menambah tautan baru dengan slug lama.
3. Simpan `product_id` sebagai kunci utama di data internal. Jangan memakai slug sebagai kunci.
4. Tambahkan pemeriksaan otomatis setiap kali katalog diperbarui: slug harus mengandung nama model yang benar.

#### 4.5.3 Tiga listing Rp100.000

Asmat (3 terjual), Madina (5), dan Lukis (0) adalah tiga dari empat listing termahal. Totalnya 8 terjual. Harga Rp100.000 bukan satu-satunya penyebab, tetapi kombinasinya dengan nol ulasan dan slug yang salah membuat peluangnya kecil.

Uji yang disarankan:

- Turunkan harga ke Rp85.000 selama 30 hari untuk Asmat dan Madina, lalu bandingkan views, add-to-cart, dan sold.
- Untuk Lukis, perbaiki dulu foto dan deskripsi. Jika tetap nol setelah 60 hari, pertimbangkan arsip atau bundling.
- Jangan menurunkan semua harga sekaligus. Uji dua model, ukur, baru putuskan.

#### 4.5.4 Lato: volume tinggi, rating rendah

Lato terjual 3.712 dengan rating 3,9 dari 88 ulasan. Ini anomali yang penting:

- Volume tinggi menunjukkan permintaan dan eksposur kuat.
- Rating 3,9 menunjukkan ada ketidakpuasan yang tidak terlihat di model lain.
- Tanpa membaca isi ulasan, tidak aman menebak penyebabnya. Bisa warna, ukuran, jahitan, atau ekspektasi yang tidak sesuai.

Langkah yang benar:

1. Baca 88 ulasan dan kelompokkan keluhan.
2. Perbaiki produk jika keluhan berulang.
3. Di konten, jelaskan warna dan fit dengan jujur. Jangan menutupi rating.
4. Minta ulasan baru setelah perbaikan, bukan mengaburkan ulasan lama.

#### 4.5.5 Kirania dan Alexa: kategori perlu dicek

- Kirania tampil sebagai dress bertingkat dengan kancing depan, bukan kaftan longgar. Judul Tokopedia menyebut `long dress`, `midi dress`, dan `rempel panjang`. Situs menyebut semua produk `Kaftan`.
- Alexa tampil sebagai set/outer dengan layer dan renda, bukan kaftan satu potong. Judul Tokopedia menyebut `kaftan`, tetapi foto menunjukkan dua lapis.

Ini bukan masalah copy semata. Kalau kategori produk salah, pembeli bisa kecewa karena bentuknya tidak sesuai. Verifikasi dulu, lalu ubah kategori di situs dan judul marketplace.

## 5. Diagnosis konten

### 5.1 Tiga masalah utama

1. **Fondasi data belum rapi.** Harga berbeda, berat berbeda, slug salah, kategori campur, dan foto berwatermark. AI tidak boleh menutupi masalah ini dengan copy yang percaya diri.
2. **Tidak ada pembeda antar model.** Deskripsi 17 listing identik. PDP lokal memakai template yang sama. Pembeli tidak mendapat alasan untuk memilih Almina daripada Lato, atau Asmat daripada Madina.
3. **Tidak ada bukti visual dan sosial yang cukup.** Satu foto per warna, tanpa detail, tanpa video, dan 15 listing tanpa ulasan. Konten AI tidak bisa menciptakan bukti yang tidak ada. Ia hanya bisa merangkum bukti yang sudah dikumpulkan.

### 5.2 Peluang

- **Almina:** model terkuat, 8 warna, 222 ulasan. Konten bisa fokus pada variasi warna, cara memilih shade, dan bukti sosial.
- **Lato:** volume besar tetapi rating rendah. Konten bisa menjadi alat manajemen ekspektasi dan pemulihan reputasi.
- **Claudya:** 189 terjual, motif swirl yang visually kuat. Cocok untuk konten "statement piece" tanpa banyak aksesori.
- **Sonya:** 9 warna, media 19. Cocok untuk carousel "9 warna, satu potongan".
- **Hana:** 17 terjual, rating 5, tetapi slug salah. Cocok untuk konten navy elegan setelah slug diperbaiki.
- **Asmat dan Madina:** secara visual berbeda (geometris dan garis vertikal), tetapi terkunci oleh harga dan slug. Perbaiki fundamental, lalu uji konten.
- **Kirania:** dress bertingkat, bukan kaftan. Jika kategori diperbaiki, ia bisa menjadi produk masuk untuk segmen dress, bukan kaftan.

### 5.3 Prioritas konten per produk

Prioritas:

- **P1:** permintaan sudah terbukti, konten untuk mempertahankan dan meningkatkan konversi.
- **P2:** ada sinyal, tetapi perlu uji angle atau perbaikan PDP.
- **P3:** fundamental belum siap, perbaiki dulu sebelum produksi konten.
- **Merge:** Almina duplikat, selesaikan dulu.

| Model | Prioritas | Angle visual | Format utama | Aksi berikut |
|---|---|---|---|---|
| Almina | P1 | 8 warna, polkadot harian, bukti 5.700+ terjual | Reels 20s, carousel warna | Standarkan warna, ganti foto berwatermark |
| Lato | P1 | Biru kalem, ekspektasi warna dan fit | Reels 20s, PDP | Baca 88 ulasan, perbaiki keluhan |
| Claudya | P1 | Swirl hijau, statement tanpa aksesori | Reels 15s | Highlight detail motif dan jatuh kain |
| Sonya | P1 | 9 warna, sage geometris | Carousel 6 slide | Buat chart warna dan swatch |
| Alexa | P1 | Layer/renda, rapi tanpa banyak aksesori | Reels 15s | Verifikasi apakah set atau kaftan |
| Riyana | P1 | Hijau mewah, detail emas, acara keluarga | Reels 20s | Foto ulang tanpa label `Riyana Kaftan` |
| Hana | P2 | Navy elegan, 5 warna, rating 5 | Reels 15s | Perbaiki slug |
| Daunda | P2 | Motif daun, 29 terjual tetapi 0 ulasan | Carousel | Minta ulasan pasca-beli |
| Polos | P2 | Polos serba bisa, 5,0 dari 3 ulasan | Carousel | Tonjolkan styling sehari-hari |
| Kunci | P2 | Sage tenang, detail kunci | Carousel | Foto detail motif |
| Renda Semprot | P2 | Renda, harga Rp91.300, 0 ulasan | Reels 15s | Jelaskan alasan harga lebih tinggi |
| Jogja | P2 | Hijau klasik, 20 terjual | Carousel | Uji angle "harian vs kondangan" |
| Polkadot | P2 | Polkadot, 6 warna, 3 ulasan | Reels 15s | Ganti foto kolase resolusi rendah |
| Sultan Hitam | P2 | Hitam mewah, 25 terjual, 0 ulasan | Reels 15s | Minta ulasan, foto detail renda |
| Pamela | P2 | Netral cokelat/krem, 16 terjual | Carousel | Uji angle "warna netral" |
| Asmat | P3 | Geometris, 100k, slug salah, 3 terjual | Uji harga + konten | Perbaiki slug, uji Rp85.000 |
| Madina | P3 | Garis vertikal, 100k, slug salah, 5 terjual | Uji harga + konten | Perbaiki slug, uji Rp85.000 |
| India | P3 | Border detail, 1 terjual | Uji angle | Perbaiki judul dan foto utama |
| Pita | P3 | Maroon, 1 terjual | Uji angle | Perbaiki judul dan foto utama |
| Ainun | P3 | Hijau botol, 1 terjual | Uji angle | Isi deskripsi yang kosong |
| Semprot | P3 | Tekstur, 0 terjual | Perbaiki/arsip | Cek minat sebelum produksi |
| Karina | P3 | Hijau border, 2 terjual | Uji angle | Perbaiki judul dan foto utama |
| Ranti | P3 | Biru navy, 3 terjual | Uji angle | Perbaiki judul dan foto utama |
| Lidi | P3 | Garis vertikal, 6 terjual | Uji angle | Perbaiki judul dan foto utama |
| Lukis | P3 | Floral kontras, 100k, 0 terjual | Perbaiki/arsip | Perbaiki harga dan foto |
| Kirania | P3 | Dress rempel, 80k, 8 terjual | Perbaiki kategori | Ubah dari kaftan ke dress |
| Almina duplikat | Merge | Sama dengan Almina | Tidak ada konten baru | Gabung ke listing 19 |

Catatan: angle visual di atas adalah deskripsi dari foto, bukan nama motif resmi. Verifikasi nama motif dengan pemilik sebelum menulis "motif" di judul atau deskripsi.

## 6. Strategi konten

### 6.1 Positioning

Batik Astina bukan merek mewah dengan harga premium. Kekuatannya:

- produksi dari Pekalongan,
- rayon santung yang jatuh lembut,
- potongan longgar untuk banyak bentuk tubuh,
- banyak pilihan warna,
- harga yang masih terjangkau.

Positioning yang jujur:

> Kaftan dan gamis bermotif batik dari Pekalongan, dengan rayon santung yang nyaman untuk harian, banyak pilihan warna, dan ukuran yang bisa ditanyakan langsung sebelum membeli.

Jangan memakai:

- `batik tulis` jika produknya printing atau cap,
- `sutra` jika bahan rayon,
- `diakui UNESCO` untuk produk,
- `grade A` tanpa definisi,
- `tidak luntur` tanpa uji,
- `wajib punya` atau `pastiin kamu beli`.

### 6.2 Pilar konten

1. **Jatuh kain:** gerak kain, berat, kilau, dan kenyamanan.
2. **Warna:** perbandingan shade di cahaya siang, swatch, dan padu padan hijab.
3. **Potongan:** lengan karet, resleting, panjang, dan fit pada tubuh nyata.
4. **Pekalongan:** asal, proses, dan alasan memilih batik pesisir.
5. **Styling:** satu kaftan untuk kerja, arisan, dan kondangan.
6. **Perawatan:** cara cuci, jemur, dan setrika rayon santung.
7. **Bukti:** ulasan, repeat buyer, dan foto pelanggan dengan izin.

### 6.3 Format dan funnel

| Funnel | Format | Durasi | Tujuan |
|---|---|---|---|
| Awareness | Reels/TikTok 9:16 | 15-25s | Hook 3 detik, stop scroll |
| Consideration | Carousel 4:5 | 6-8 slide | Warna, detail, fit, harga |
| Conversion | PDP dan marketplace | - | Menjawab objection, CTA |
| Retention | WhatsApp broadcast | 1 gambar + 3 baris | Styling, perawatan, restock |

Untuk setiap produk, minimal:

- 5 hook,
- 1 carousel 6 slide,
- 1 storyboard 20 detik,
- 1 VO 20 detik,
- 2 prompt video 8 detik,
- 1 paket copy PDP,
- 1 paket judul dan deskripsi marketplace,
- 1 set alt text.

### 6.4 Hook formulas

Sepuluh pola yang bisa dipakai ulang:

1. **Pilihan:** "Delapan warna, satu potongan. Yang mana buat kamu?"
2. **Kontrarian:** "Kaftan bukan cuma untuk kondangan. Ini cara pakai buat kerja."
3. **Objeksi:** "Takut warnanya beda? Ini yang perlu kamu cek sebelum beli."
4. **Detail:** "Rayon santung ini jatuhnya lembut, bukan kaku."
5. **Masalah:** "Kalau kamu malas mix and match, ini kaftan yang tinggal pakai."
6. **Bukti sosial:** "Terjual 5.700+ kali. Tapi ada satu hal yang perlu dicek."
7. **Asal-usul:** "Dari Pekalongan, bukan dari pusat grosir."
8. **Styling:** "Satu kaftan, tiga gaya: kerja, arisan, kondangan."
9. **Momen:** "Untuk Lebaran, pilih warna yang tidak bikin foto terlihat pucat."
10. **Harga:** "Rp100.000, tapi ada alasan kenapa harganya berbeda di marketplace."

Hook harus spesifik. Hindari "kaftan elegan banget" atau "wajib punya" karena tidak memberi alasan untuk berhenti.

### 6.5 Guardrails klaim

Setiap kalimat yang keluar dari pipeline harus melewati tabel klaim:

| Klaim | Boleh? | Syarat |
|---|---|---|
| Rayon santung | Ya | Ada di spesifikasi bahan |
| 8 warna | Ya | Cocok dengan katalog dan varian |
| 5.700+ terjual | Ya | Sebut tanggal snapshot |
| Busui friendly | Hati-hati | Hanya jika resleting/bukaan berfungsi |
| Resleting depan | Hati-hati | Cek per model |
| Lingkar dada 170 cm | Hati-hati | Cek per model, jangan generalisasi |
| Panjang 130-135 cm | Hati-hati | Cek per model |
| Grade A | Tidak | Tidak ada definisi |
| Diakui UNESCO | Tidak untuk produk | Bisa dipakai untuk konteks Batik Indonesia |
| Tidak luntur | Tidak | Butuh uji colorfastness |
| BB 110 kg | Hati-hati | Butuh uji fit, bahasa netral |
| Halal | Tidak | Butuh sertifikasi |

Aturan: jika tidak ada bukti, tulis `perlu_verifikasi` atau hapus. Jangan mengarang.

## 7. Pipeline Gemini

### 7.1 Alur 0 sampai 8

0. **Intake:** admin mengunggah PDF brief dan ZIP foto. PDF berisi nama model, harga, bahan, ukuran, warna, dan catatan. ZIP berisi foto per warna.
1. **Validasi:** cek MIME, ukuran, jumlah file, dimensi, dan hak pakai. ZIP diekstrak di server; Gemini tidak membaca ZIP sebagai arsip.
2. **Normalisasi:** konversi ke JPEG/WebP, strip EXIF, resize sisi panjang 1024 px, buat thumbnail, hitung SHA-256, dan deteksi duplikat.
3. **Analisis multimodal:** Gemini 3.8 Flash membaca PDF dan foto, lalu mengembalikan JSON sesuai skema. Model mengekstrak fakta visual, teks yang terlihat, watermark, kualitas foto, dan konflik.
4. **Rekonsiliasi:** server menggabungkan hasil model dengan `katalog.json` dan data Tokopedia. Harga, berat, dan stok tidak boleh ditimpa model. Konflik masuk antrean review.
5. **Generasi kreatif:** model menghasilkan hook, judul, deskripsi, storyboard, VO, prompt video, alt text, dan tabel klaim.
6. **Review manusia:** editor menyetujui, mengedit, atau menolak per field. Tabel klaim harus disetujui sebelum produksi.
7. **Produksi media:** TTS menghasilkan VO WAV. Omni menghasilkan video 9:16 720p. FFmpeg menggabungkan VO, musik, caption, dan video. Semua aset disimpan di R2.
8. **Publikasi dan ukur:** JSON disimpan ke Git atau D1, situs di-rebuild, tautan UTM dipasang, dan performa konten dicatat.

### 7.2 Input PDF dan ZIP

- PDF: hingga 50 MB atau 1.000 halaman. Gunakan Files API untuk PDF besar. Dokumen disimpan 48 jam; kuota 20 GB per project, 2 GB per file.
- PDF diproses sekitar 258 token per halaman. PDF 2 halaman berarti sekitar 516 token, bukan 2.000 token.
- Gambar: hingga 3.600 gambar per request. Gambar kecil sekitar 258 token; gambar besar dipecah menjadi tile 768 x 768, masing-masing 258 token.
- ZIP: tidak didukung langsung. Server harus mengekstrak, memvalidasi, dan mengirim gambar satu per satu atau dalam batch.
- Untuk request inline, batas praktis sekitar 20 MB. Di atas itu, gunakan Files API.

### 7.3 Analisis multimodal

Yang harus diekstrak:

- jenis garmen: kaftan, gamis, dress, set, atau lainnya;
- deskripsi motif secara visual, tanpa mengklaim nama resmi;
- bahan yang terlihat (rayon, jatuh, kilau);
- siluet dan panjang;
- warna yang terlihat dan perkiraan akurasi;
- teks yang terlihat di foto (watermark, label, ukuran);
- kualitas foto: tajam, blur, crop, resolusi, panel ganda;
- konflik: label foto vs nama lokal, kategori vs bentuk, warna vs nama;
- confidence dan `needs_review`.

Aturan:

- Jangan menyimpulkan bahan dari tekstur foto saja. Bahan harus datang dari faktur atau spesifikasi.
- Jangan menyebut motif dengan nama budaya tanpa verifikasi.
- Jangan menghapus watermark. Tandai dan minta foto pengganti.
- Jika ragu, isi `null` atau `perlu_verifikasi`, bukan tebakan.

### 7.4 Generasi kreatif

Output per produk:

- 5 sampai 10 hook, masing-masing dengan angle dan risiko klaim.
- 3 judul: marketplace, PDP, SEO.
- 7 blok deskripsi: intro, bahan, fit, styling, perawatan, pengiriman, CTA.
- 3 storyboard, masing-masing 4 scene.
- 1 VO 20 detik.
- 3 prompt video, masing-masing 8 detik.
- 1 set alt text.
- 1 tabel klaim dengan status.
- 1 catatan review.

Yang tidak boleh dilakukan model:

- mengubah harga, berat, atau jumlah warna;
- mengarang ukuran;
- mengarang sertifikasi;
- mengarang ulasan;
- mengklaim "batik tulis" tanpa bukti;
- memakai foto berwatermark sebagai bukti produk.

### 7.5 Produksi media

- **VO:** Gemini 3.8 Flash TTS, bahasa Indonesia, WAV. 20 detik sekitar 45 sampai 55 kata. Gunakan tag gaya seperlunya, lalu dengarkan ulang.
- **Video:** Gemini Omni Flash, 9:16, 720p, 8 detik. Gunakan foto produk sebagai referensi. Prompt harus menyebut warna, motif, siluet, kamera, cahaya, dan larangan.
- **Audio:** Omni bisa menghasilkan audio, tetapi bahasa non-Inggris belum dievaluasi penuh. Untuk VO Indonesia yang terkontrol, produksi audio terpisah dengan TTS.
- **Editing:** FFmpeg untuk mux VO, musik, caption, dan transisi. Jangan menambahkan klaim di caption yang tidak ada di tabel klaim.
- **QC:** tonton frame per frame. Periksa warna, motif, tangan, wajah, dan watermark. Jika warna bergeser, buang clip.

### 7.6 Ekspor dan publikasi

- JSON ke `src/data/konten/{slug}.json` lewat GitHub API, mengikuti pola `admin/functions/api/publish.js` yang sudah ada.
- Media besar ke R2, bukan Git. JSON menyimpan URL CDN dan hash.
- Situs Astro di-rebuild otomatis setelah commit.
- Marketplace tetap manual. Jangan mengotomatiskan upload ke Tokopedia tanpa API resmi dan persetujuan tertulis.
- Setiap publish mencatat: siapa, kapan, model, prompt version, input hash, dan biaya.

## 8. Arsitektur

### 8.1 Diagram

```mermaid
flowchart LR
  A[Studio Admin] -->|presigned upload| B[R2]
  A -->|POST job| C[API Worker]
  C --> D[(D1)]
  C --> E[Queue]
  E --> F[Analysis Worker]
  F --> G[Gemini 3.8 Flash]
  F --> D
  E --> H[Creative Worker]
  H --> G
  H --> I[Gemini Omni + TTS]
  I --> B
  H --> D
  D --> J[Review UI]
  J -->|approve| K[GitHub commit]
  K --> L[Astro build / Cloudflare Pages]
  B --> M[CDN]
```

### 8.2 Komponen

- **Studio Admin:** perluasan `admin/` yang sudah ada. Tab baru: Konten. Fitur: upload, antrean, review, export, publish.
- **API Worker:** menggunakan Cloudflare Pages Functions atau Worker terpisah. Auth Cloudflare Access. Endpoint untuk job, upload, review, export.
- **R2:** source PDF/ZIP, foto asli, foto normalisasi, VO, video, caption. Bucket privat. Signed URL untuk unduh.
- **D1:** job, aset, hasil analisis, konten, review, publish, usage. D1 bukan tempat menyimpan video.
- **Queue:** `konten-analysis` dan `konten-video`. Retry 3 kali, dead-letter queue, idempotency key.
- **Gemini API:** key hanya di server. Timeout dan retry. Budget cap per hari.
- **GitHub API:** publish JSON dan trigger rebuild. Media tetap di R2.
- **Observability:** log per job, token usage, biaya, durasi, error rate, dan review pass rate.

### 8.3 Data model

```sql
CREATE TABLE konten_job (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  status TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'P2',
  model TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  cost_usd REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE konten_asset (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  width INTEGER,
  height INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE konten_review (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  reviewer TEXT NOT NULL,
  decision TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE konten_usage (
  id TEXT PRIMARY KEY,
  job_id TEXT NOT NULL,
  stage TEXT NOT NULL,
  model TEXT NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  cost_usd REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

### 8.4 API

| Method | Path | Fungsi |
|---|---|---|
| POST | `/api/konten/jobs` | Buat job dari slug dan metadata |
| POST | `/api/konten/uploads/presign` | URL upload R2 |
| GET | `/api/konten/jobs` | Daftar job, filter status |
| GET | `/api/konten/jobs/:id` | Detail job, aset, hasil |
| POST | `/api/konten/jobs/:id/analyze` | Enqueue analisis |
| POST | `/api/konten/jobs/:id/generate` | Enqueue generasi |
| POST | `/api/konten/jobs/:id/review` | Simpan keputusan review |
| POST | `/api/konten/jobs/:id/publish` | Commit JSON ke Git |
| GET | `/api/konten/jobs/:id/export` | JSON, Markdown, CSV |
| GET | `/api/konten/usage` | Biaya dan token |

### 8.5 Keamanan

- Cloudflare Access untuk `/studio/*` dan `/api/konten/*`, tetapi Function tetap memvalidasi JWT (aud, iss, exp, email), seperti pola `functions/_lib/admin.js`.
- API key Gemini hanya di server. Jangan pernah mengirim ke browser.
- Upload langsung ke R2 dengan presigned URL, lalu validasi di server. Jangan percaya MIME dari browser.
- Batas: PDF 50 MB, ZIP 100 MB, maksimal 30 gambar per job, maksimal 3 video per job.
- Strip EXIF, virus scan, dan rate limit.
- Audit log untuk setiap approve, reject, publish, dan perubahan prompt.
- Jangan menyimpan foto pelanggan atau model tanpa izin tertulis.

### 8.6 State machine

```text
uploaded -> validated -> analyzing -> analyzed
analyzed -> generating -> generated -> in_review
in_review -> approved -> producing -> published
in_review -> rejected
analyzing/generating/producing -> failed -> retry
```

Idempotency: hash input dan prompt version. Jika hash sama, pakai hasil lama. Ini mencegah biaya ganda saat retry.

## 9. JSON schema

Skema lengkap ada di `docs/data/skema-konten-produk-v1.json`. Contoh terisi ada di `docs/data/contoh-konten-almina.json`. Keduanya sudah divalidasi dengan Ajv draft 2020-12.

### 9.1 Prinsip skema

- Fakta produk (`price_idr`, `colors`, `weight_g`) berasal dari katalog, bukan dari model.
- Analisis visual dipisahkan dari copy, supaya bisa diaudit.
- Setiap hook punya `angle` dan `risk`.
- Setiap klaim punya `evidence` dan `status`.
- `provenance` mencatat model, prompt version, input hash, waktu, dan biaya.
- `review` tidak wajib saat generate, tetapi wajib sebelum publish.

### 9.2 Ringkasan field

| Field | Isi |
|---|---|
| `product` | slug, nama, kategori, harga, warna, berat, URL |
| `analysis` | jenis garmen, motif visual, bahan terlihat, siluet, teks terlihat, watermark, kualitas foto, confidence |
| `positioning` | audiens, occasion, pembeda, bukti, objection |
| `content.hooks` | 5-12 hook dengan angle, durasi, visual, risiko |
| `content.titles` | judul marketplace, PDP, SEO |
| `content.description_blocks` | intro, bahan, fit, styling, perawatan, pengiriman, CTA |
| `content.storyboards` | 1-3 storyboard, 3-8 scene per storyboard |
| `content.vo` | script, durasi, tone, wpm, pronunciation |
| `content.video_prompts` | 1-6 prompt, model, rasio, resolusi, durasi, referensi, audio |
| `claims` | teks klaim, tipe, bukti, status |
| `review` | status, reviewer, catatan, waktu |
| `provenance` | model, prompt version, hash, waktu, biaya |

### 9.3 Contoh potongan JSON

```json
{
  "schema_version": "1.0",
  "product": {
    "slug": "almina",
    "name": "Almina",
    "category": "kaftan",
    "price_idr": 100000,
    "colors": ["Abu-abu", "Bata", "Biru Muda", "Cokelat", "Kuning", "Pink Dusty", "Sage", "Ungu"],
    "weight_g": 350
  },
  "analysis": {
    "garment_type": "kaftan",
    "motif_description": "Polkadot kecil dengan panel samping geometris.",
    "watermark_detected": true,
    "photo_quality": "perlu_perbaikan",
    "confidence": 0.86,
    "needs_review": true
  },
  "content": {
    "hooks": [
      {
        "id": "almina-h1",
        "text": "Delapan warna, satu potongan. Yang mana buat kamu?",
        "angle": "pilihan",
        "duration_sec": 3,
        "visual": "Flat lay delapan warna.",
        "risk": "rendah"
      }
    ]
  },
  "claims": [
    {
      "text": "Bahan rayon santung",
      "type": "bahan",
      "evidence": "PDP lokal dan deskripsi Tokopedia.",
      "status": "terverifikasi"
    }
  ]
}
```

## 10. Prompt templates

### 10.1 System prompt

```text
Anda adalah editor konten Batik Astina, merek kaftan dan gamis bermotif batik dari Pekalongan.

Tugas Anda: mengubah fakta produk dan analisis foto menjadi konten yang jujur, spesifik, dan layak terbit.

Aturan:
1. Jangan mengarang harga, berat, ukuran, bahan, sertifikasi, jumlah terjual, atau ulasan.
2. Jangan menyebut "batik tulis", "sutra", "halal", "grade A", "diakui UNESCO", atau "tidak luntur" tanpa bukti tertulis.
3. Jangan menyalin deskripsi marketplace yang sama untuk semua produk.
4. Gunakan bahasa Indonesia percakapan untuk sosial media dan bahasa Indonesia yang lebih rapi untuk PDP.
5. Setiap klaim harus ada di tabel claims dengan status terverifikasi, perlu_verifikasi, atau dilarang.
6. Jika informasi tidak ada, tulis "perlu_verifikasi" dan jangan menebak.
7. Jangan menghasilkan foto produk baru yang mengubah motif, warna, atau bentuk.
8. Kembalikan JSON sesuai skema. Tanpa markdown, tanpa komentar.
```

### 10.2 Analysis prompt

```text
Audit produk {{nama}} untuk Batik Astina.

Input:
- PDF brief: {{pdf_uri}}
- Foto: {{image_uris}}
- Data katalog: {{katalog_json}}
- Data Tokopedia: {{tokopedia_json}}

Yang harus dilakukan:
1. Tentukan jenis garmen dari bentuk visual: kaftan, gamis, dress, set, atau lainnya.
2. Deskripsikan motif secara visual. Jangan mengklaim nama motif resmi.
3. Catat semua teks yang terlihat di foto: watermark, label, ukuran, merek lain.
4. Tandai watermark, kolase, crop, blur, dan konflik antara foto dan nama model.
5. Bandingkan warna di foto dengan nama warna di katalog. Jika berbeda, tulis flag.
6. Bandingkan kategori di katalog dengan bentuk visual. Jika berbeda, tulis flag.
7. Isi confidence 0-1. Jika ragu, needs_review=true.

Kembalikan JSON sesuai skema. Jangan mengisi harga atau berat dari foto.
```

### 10.3 Hook prompt

```text
Buat 10 hook untuk video vertikal 15-25 detik untuk produk {{nama}}.

Konteks:
- Audiens: {{audiens}}
- Produk: {{kategori}}, {{warna}}, {{bahan}}
- Bukti: {{bukti}}
- Objection: {{objection}}
- Angle yang sudah dipakai: {{angle_lama}}

Aturan:
- 2-8 kata per detik. Hook maksimal 4 detik.
- Setiap hook harus spesifik untuk produk ini, bukan kalimat umum.
- Gunakan minimal 5 angle berbeda.
- Jangan memakai "wajib punya", "pastiin", "elegan banget", atau klaim yang tidak ada di bukti.
- Untuk setiap hook, isi visual pembuka dan risiko klaim.

Kembalikan array JSON sesuai skema content.hooks.
```

### 10.4 Storyboard prompt

```text
Buat 3 storyboard video 20 detik untuk {{nama}}.

Setiap storyboard:
- 4 scene.
- Scene 1: hook 3 detik.
- Scene 2: produk dipakai, gerak kain.
- Scene 3: detail bahan, jahitan, atau fitur.
- Scene 4: CTA.
- Sertakan shot, action, camera, on_screen_text, VO, dan sound.
- Jangan menambahkan klaim yang tidak ada di tabel claims.
- Jangan memakai teks di video untuk hal yang belum diverifikasi.

Kembalikan array JSON sesuai skema content.storyboards.
```

### 10.5 VO prompt

```text
Tulis VO bahasa Indonesia untuk video 20 detik produk {{nama}}.

Aturan:
- 45-55 kata.
- Bahasa percakapan, hangat, tidak berlebihan.
- Sebut nama model, bahan, dan satu alasan memilih.
- Akhiri dengan satu CTA.
- Jangan menyebut harga jika harga berbeda antara situs dan marketplace.
- Jangan menyebut "busui", "halal", "tidak luntur", atau "UNESCO" kecuali ada di claims berstatus terverifikasi.
- Beri catatan pengucapan untuk kata: Pekalongan, santung, busui, dan nama model.

Kembalikan JSON sesuai skema content.vo.
```

### 10.6 Video prompt

```text
Buat prompt video 8 detik untuk Gemini Omni Flash.

Spesifikasi:
- 9:16, 720p, 8 detik.
- Satu model, satu scene, satu gerakan kamera.
- Gunakan foto referensi: {{image_uri}}.
- Pertahankan motif, warna, dan siluet dari referensi.
- Tunjukkan gerak kain yang natural.
- Cahaya alami, bukan color grading yang mengubah warna.
- Tanpa teks, logo, watermark, atau orang tambahan.
- Audio: musik instrumental lembut, tanpa dialog.
- Sertakan negative prompt.

Kembalikan JSON sesuai skema content.video_prompts.
```

### 10.7 QA prompt

```text
Periksa paket konten {{nama}} terhadap fakta berikut:
{{fakta}}

Tugas:
1. Temukan klaim yang tidak didukung fakta.
2. Temukan angka, warna, ukuran, atau harga yang salah.
3. Temukan kalimat yang menyalin deskripsi generik.
4. Temukan potensi body-shaming, misleading, atau klaim budaya yang berlebihan.
5. Tandai setiap temuan dengan field, tingkat keparahan, dan saran perbaikan.

Kembalikan JSON:
{
  "lulus": true/false,
  "temuan": [
    {"field": "...", "masalah": "...", "keparahan": "rendah|sedang|tinggi", "saran": "..."}
  ]
}
```

## 11. Tiga contoh paket

### 11.1 Almina: bukti sosial dan pilihan warna

**Data:** 5.701 terjual, 4,5 dari 222 ulasan, 8 warna, 17 media, Rp85.000 di Tokopedia, Rp100.000 di situs.

**Diagnosis:** Almina adalah produk terkuat. Konten tidak perlu menjelaskan "ini kaftan bagus". Konten perlu membantu pembeli memilih warna dan mengurangi keraguan tentang warna di layar. Rating 4,5 menunjukkan sebagian pembeli puas, tetapi ada juga yang tidak. Baca 222 ulasan untuk menemukan keberatan berulang sebelum menulis naskah.

**5 hook:**

1. "Delapan warna, satu potongan. Yang mana buat kamu?"
2. "Kaftan polkadot ini jatuhnya lembut, bukan kaku."
3. "Kalau kamu malas mix and match, ini kaftan yang tinggal pakai."
4. "Terjual 5.700+ kali. Tapi ada satu hal yang perlu kamu cek sebelum beli."
5. "Rayon santung, lengan karet, longgar. Nyaman buat seharian."

**Storyboard 20 detik:**

| Detik | Visual | Kamera | Teks layar | VO |
|---|---|---|---|---|
| 0-3 | Close-up kain sage, tangan menjatuhkan ujung kain | Static, 50mm, cahaya jendela | Delapan warna, satu potongan | Delapan warna, satu potongan yang jatuh lembut. |
| 3-9 | Model berjalan, ganti warna biru dan dusty pink | Slow tracking, full body | Sage, Biru, Dusty Pink | Kaftan Almina dari rayon santung, longgar, dengan lengan karet yang nyaman. |
| 9-15 | Detail lengan karet, jahitan, hem | Macro, slow pan | Rayon santung, lengan karet | Cocok untuk harian, arisan, sampai acara keluarga. |
| 15-20 | Flat lay empat warna, hijab di samping | Top-down, static | Cek warna lengkap di Tokopedia | Pilih warna favoritmu, lalu cek stoknya di Tokopedia Batik Astina. |

**VO 20 detik:**

> Delapan warna, satu potongan yang jatuh lembut. Kaftan Almina dari rayon santung, longgar, dengan lengan karet yang nyaman. Cocok untuk harian, arisan, sampai acara keluarga. Pilih warna favoritmu, lalu cek stoknya di Tokopedia Batik Astina.

**Prompt video 8 detik:**

```text
Vertical 9:16, 8 seconds, 720p. A female model wearing a loose sage-green rayon kaftan with small white polka dots and geometric side panels, standing in a bright minimalist Pekalongan studio with warm morning window light. Slow push-in from full body to fabric detail; she lifts one sleeve slightly and the fabric falls naturally. Preserve the exact motif, color, and silhouette from the reference image. Natural skin texture, no beauty retouching. No text, no logo, no watermark, no extra people. Soft ambient instrumental, no dialogue.
```

**Catatan produksi:** foto utama Almina berwatermark `SHOFIYA` dan berlabel `Githa`. Jangan pakai sebelum hak pakai jelas. Ganti dengan foto sendiri atau foto berlisensi.

### 11.2 Lato: volume tinggi, rating rendah

**Data:** 3.712 terjual, 3,9 dari 88 ulasan, 5 warna, 11 media, Rp87.000 di Tokopedia, Rp100.000 di situs.

**Diagnosis:** Lato punya permintaan besar, tetapi rating 3,9 adalah risiko. Konten tidak boleh menyembunyikan rating. Konten harus membantu pembeli mengecek warna dan fit, serta memberi alasan untuk tetap memilih Lato. Jika keluhan ulasan adalah cacat produk, perbaiki produk dulu.

**5 hook:**

1. "Rating 3,9 bukan alasan buat skip. Ini yang perlu kamu tahu sebelum beli Lato."
2. "Biru yang nggak norak: ini cara pakai kaftan Lato buat kerja sampai kondangan."
3. "Kalau kamu pernah kecewa sama warna kaftan online, baca ini dulu."
4. "Kaftan biru ini jatuhnya lembut, tapi ada dua hal yang perlu dicek."
5. "Satu kaftan, tiga gaya. Cocok untuk kerja, arisan, dan acara keluarga."

**Storyboard 20 detik:**

| Detik | Visual | Kamera | Teks layar | VO |
|---|---|---|---|---|
| 0-3 | Close-up kain biru di bawah cahaya jendela | Static, 50mm | Biru kalem, bukan biru neon | Ini biru kalem, bukan biru neon. |
| 3-9 | Model memakai Lato, berjalan pelan | Slow tracking | 5 warna | Kaftan Lato dari rayon santung, longgar, dengan lengan karet. |
| 9-15 | Perbandingan kain di cahaya siang dan lampu | Split screen, static | Cek warna asli sebelum beli | Warna di layar bisa beda tipis, jadi cek warna aslinya. |
| 15-20 | Model duduk, detail lengan, CTA | Medium close-up | Cek ukuran dan warna di Tokopedia | Sebelum beli, cek ukuran dan warna di Tokopedia Batik Astina. |

**VO 20 detik:**

> Kaftan Lato ini warnanya biru kalem, tapi sebelum kamu beli, ada dua hal yang perlu dicek: warna di layar bisa beda tipis, dan potongannya longgar. Rayon santungnya jatuh, lengan karetnya nyaman. Kalau kamu cari kaftan biru yang nggak norak, cek ukuran dan warna aslinya di Tokopedia Batik Astina.

**Prompt video 8 detik:**

```text
Vertical 9:16, 8 seconds, 720p. A female model wearing a loose dusty-blue rayon kaftan with abstract white and pink brush motifs, standing near a large window in a quiet Pekalongan studio. Natural daylight, no color grading that shifts the blue. Slow side pan from sleeve to full body; the fabric moves gently as she turns. Preserve the exact blue shade, motif, and silhouette from the reference image. No text, no logo, no watermark, no extra people. Soft ambient instrumental, no dialogue.
```

**Catatan produksi:** jangan memakai filter yang mengubah biru. Jika video membuat biru terlihat navy atau hijau, buang. Lebih baik video pendek dengan warna benar daripada video panjang dengan warna salah.

### 11.3 Asmat: perbaiki fundamental sebelum konten

**Data:** 3 terjual, 0 ulasan, 6 warna, 13 media, Rp100.000 di Tokopedia dan situs. Slug URL menyebut `motif-madina`.

**Diagnosis:** Ini bukan masalah hook. Masalahnya adalah harga Rp100.000, nol ulasan, slug salah, dan eksposur rendah. Video tidak akan memperbaiki semua itu. Perbaiki dulu, lalu uji konten.

**Urutan perbaikan:**

1. Perbaiki slug.
2. Uji harga Rp85.000 selama 30 hari.
3. Tambahkan foto detail dan deskripsi yang menjelaskan motif geometris.
4. Minta ulasan dari pembeli pertama dengan cara yang jujur.
5. Baru produksi video.

**5 hook:**

1. "Motif geometris ini bukan batik klasik. Ini kaftan untuk kamu yang bosan bunga."
2. "Kalau kaftanmu selalu terlihat 'ibu-ibu', coba potongan ini."
3. "Enam warna, satu potongan. Cek harga barunya."
4. "Batik tidak harus bunga. Ini buktinya."
5. "Kaftan geometris yang tetap kalem untuk kerja."

**Storyboard 20 detik:**

| Detik | Visual | Kamera | Teks layar | VO |
|---|---|---|---|---|
| 0-3 | Close-up motif geometris navy dan putih | Macro, static | Bukan bunga | Motif geometris, bukan bunga. |
| 3-9 | Model berjalan di teras, kaftan bergerak | Tracking, full body | Enam warna | Kaftan Asmat untuk kamu yang suka batik tapi bosan motif bunga. |
| 9-15 | Detail lengan karet dan hem | Macro, slow pan | Rayon santung | Rayon santung, lengan karet, nyaman dipakai seharian. |
| 15-20 | Model duduk, CTA | Medium, static | Cek stok di Tokopedia | Enam warna, satu harga. Cek stoknya di Tokopedia Batik Astina. |

**VO 20 detik:**

> Motif geometris, warna tegas, potongan longgar. Kaftan Asmat ini untuk kamu yang suka batik tapi nggak suka motif bunga. Rayon santung, lengan karet, nyaman dipakai seharian. Enam warna, satu harga. Cek stoknya di Tokopedia Batik Astina.

**Prompt video 8 detik:**

```text
Vertical 9:16, 8 seconds, 720p. A female model wearing a loose navy-and-white geometric-pattern rayon kaftan, walking through a minimalist Pekalongan courtyard with warm afternoon light. Camera tracks from waist to full body; the fabric sways naturally. Strong geometric lines, no floral motifs. Preserve the exact pattern and colors from the reference image. No text, no logo, no watermark, no extra people. Soft ambient instrumental, no dialogue.
```

**Catatan produksi:** setelah harga dan slug diperbaiki, ukur 30 hari. Jika masih nol, jangan habiskan biaya video. Arsipkan atau bundling.

## 12. Model, biaya, dan latency

### 12.1 Pilihan model

| Kebutuhan | Model | Harga | Catatan |
|---|---|---|---|
| Analisis PDF/foto + copy | `gemini-3.8-flash` | $0,75 input / $3,75 output per 1 juta token sampai 31 Desember 2026 | Cukup untuk multimodal dan structured output. Mulai 1 Januari 2027 menjadi $1,50 / $7,50. |
| Klasifikasi massal | `gemini-3.5-flash-lite` | $0,30 input / $2,50 output per 1 juta token | Untuk tagging, dedupe, dan QC awal. Uji akurasi sebelum produksi. |
| Video | `gemini-omni-1.1-flash` | $1,50 input / $17,50 output video per 1 juta token | Sekitar $0,10 per detik 720p. 8 detik sekitar $0,80. |
| VO Indonesia | `gemini-3.8-flash-tts` | $0,50 input teks / $9,00 output audio per 1 juta token | Sekitar $0,00225 per 10 detik. 20 detik sekitar $0,0045. |
| Tidak dipakai | Veo 3.1 Preview | - | Dimatikan 22 Oktober 2026. |

Model flagship `gemini-4-argon` tidak diperlukan untuk tugas ini. Harganya lebih tinggi dan tidak memberi manfaat proporsional untuk copy produk.

### 12.2 Biaya

Asumsi analisis satu produk:

- PDF 2 halaman: sekitar 516 token.
- 6 foto 700 x 700: sekitar 1.548 token.
- Prompt dan skema: sekitar 1.500 token.
- Output JSON: sekitar 2.500 token.
- Total input sekitar 3.564 token.

Biaya satu produk:

- Input: 3.564 / 1.000.000 x $0,75 = $0,0027.
- Output: 2.500 / 1.000.000 x $3,75 = $0,0094.
- Total sekitar $0,012, dengan retry dan QA sekitar $0,015 sampai $0,02.

Biaya 26 produk: sekitar $0,40 sampai $0,52, dengan retry dan QA di bawah $1.

Biaya video:

- 1 klip 8 detik: sekitar $0,80.
- 3 klip per produk: $2,40.
- 6 produk pilot, 3 klip: $14,40.
- 26 produk, 3 klip: $62,40.

Biaya VO:

- 20 detik: sekitar $0,0045.
- 26 produk: sekitar $0,12.

Biaya terbesar bukan API, tetapi review manusia:

- 10 sampai 15 menit per produk.
- 26 produk: 4,3 sampai 6,5 jam.
- Video QC: 5 menit per klip.
- Jika tarif review Rp100.000 per jam, biaya review 26 produk sekitar Rp430.000 sampai Rp650.000, belum termasuk revisi.

Kesimpulan biaya: API bukan penghalang. Kualitas foto, kejelasan fakta, dan waktu review yang menentukan.

### 12.3 Latency

- Analisis satu produk: 20 sampai 60 detik, tergantung jumlah gambar dan reasoning.
- TTS 20 detik: 5 sampai 20 detik.
- Video 8 detik: 1 sampai 3 menit per klip.
- Antrean video harus async. Jangan menahan request HTTP sampai video selesai.
- Batch API bisa memotong biaya analisis 50 persen, tetapi tidak cocok untuk review interaktif.

## 13. Rencana prototipe

### 13.1 Scope 6 produk

Pilih enam produk yang mewakili kasus berbeda:

1. **Almina:** best seller, 8 warna, bukti sosial.
2. **Lato:** volume tinggi, rating rendah.
3. **Claudya:** penjualan menengah, motif kuat.
4. **Hana:** rating 5, slug salah.
5. **Asmat:** harga 100k, 0 ulasan, slug salah.
6. **Kirania:** harga 80k, kategori dress, bukan kaftan.

Output:

- 6 paket JSON.
- 6 copy PDP.
- 30 hook.
- 6 storyboard.
- 6 VO.
- 18 prompt video.
- 3 video jadi: Almina, Lato, Asmat.
- 1 laporan QA per produk.

### 13.2 Empat minggu

**Minggu 1: fondasi**

- Kumpulkan hak pakai foto. Ganti foto berwatermark.
- Standarkan nama warna Almina.
- Perbaiki slug Asmat, Madina, Hana.
- Putuskan harga: parity, bundling, atau free shipping.
- Timbang 5 sampel per model. Catat berat bersih dan berat kirim.
- Tentukan kategori Kirania dan Alexa.

**Minggu 2: CLI dan analisis**

- Bangun CLI: input ZIP/PDF, output JSON.
- Implementasi skema dan validasi.
- Uji 6 produk.
- Ukur akurasi fakta, waktu, dan biaya.
- Buat rubric review.

**Minggu 3: kreatif dan video**

- Generate hook, storyboard, VO, dan prompt video.
- Review manual.
- Produksi 3 video dengan Omni.
- TTS VO Indonesia.
- QC warna, motif, tangan, wajah, dan watermark.

**Minggu 4: dashboard dan ukur**

- Tambah tab Konten di `admin/`.
- Antrean, detail job, review, export.
- Publish JSON ke Git.
- Pasang UTM dan ukur performa 7 hari.
- Putuskan lanjut, perbaiki, atau hentikan.

### 13.3 Kriteria penerimaan

- 100 persen JSON valid terhadap skema.
- 0 klaim terlarang lolos review.
- Semua harga, warna, dan berat cocok dengan sumber.
- Minimal 90 persen copy disetujui dengan edit ringan.
- Video: warna dan motif sesuai referensi, tidak ada watermark, tidak ada tangan cacat, VO jelas.
- Biaya analisis di bawah $0,05 per produk.
- Biaya video di bawah $1 per klip 8 detik.
- Waktu review di bawah 15 menit per produk.
- Tidak ada foto berwatermark yang terbit.

### 13.4 Metrik

Konten:

- 3 detik retention.
- 50 persen retention.
- Save rate.
- Share rate.
- CTR ke Tokopedia atau WhatsApp.
- Add-to-cart.
- Konversi.

Operasional:

- Jumlah job selesai per hari.
- Waktu dari upload ke review.
- Persentase job yang gagal.
- Biaya per job.
- Persentase konten yang disetujui tanpa edit.
- Jumlah klaim yang diblokir.

Gunakan UTM:

```text
https://www.tokopedia.com/batik-astina/...?utm_source=tiktok&utm_medium=organic&utm_campaign=almina
```

Untuk situs:

```text
https://batikastina.com/produk/almina/?utm_source=instagram&utm_medium=social&utm_campaign=almina
```

Jangan menyimpulkan kemenangan dari 100 views. Tetapkan ukuran sampel minimum dan durasi 7 sampai 14 hari.

## 14. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Foto berwatermark dan hak pakai tidak jelas | Tinggi | Ganti foto, minta izin tertulis, jangan inpainting watermark |
| Model mengarang bahan, ukuran, atau sertifikasi | Tinggi | Facts-only prompt, tabel klaim, review manusia |
| Warna berubah di video | Tinggi | Referensi gambar, clip pendek, QC warna, buang jika bergeser |
| Tangan/wajah cacat di video | Sedang | Hindari close-up tangan, gunakan footage nyata, QC frame |
| TTS salah pengucapan | Sedang | Catatan fonetik, dengarkan ulang, uji nama model |
| Klaim budaya berlebihan | Tinggi | Verifikasi "batik tulis/cap/print", hindari "UNESCO" untuk produk |
| Body-shaming | Sedang | Bahasa fit netral, uji pada tubuh nyata |
| Kebijakan marketplace | Sedang | Upload manual, disclosure, cek terms |
| Biaya video membengkak | Sedang | Batas 3 clip per produk, budget cap, batch analysis |
| Data pribadi/model | Tinggi | Model release, consent, akses terbatas |
| AI slop | Sedang | Hook spesifik, larangan frasa generik, review editor |
| Vendor lock-in | Rendah | Abstraksi model, simpan prompt dan output |

## 15. Pertanyaan yang harus dijawab sebelum produksi

1. Siapa pemilik hak foto produk? Mengapa ada watermark `SHOFIYA`, `Githa`, `Claudya`, dan `Gaya Lora`?
2. Apakah nama lokal (Almina, Lato, Claudya) adalah nama model resmi atau nama internal?
3. Apakah semua produk benar-benar rayon santung? Ada pengecualian?
4. Apakah semua produk punya resleting depan dan bisa disebut `busui friendly`?
5. Apakah produk ini batik tulis, batik cap, atau printing motif batik? Boleh disebut apa di marketing?
6. Berapa berat bersih dan berat kirim sebenarnya per model?
7. Mengapa Asmat, Madina, dan Lukis dijual Rp100.000? Apakah karena biaya kain, atau harga lama?
8. Apakah dua listing Almina sengaja dipisah? Apakah stoknya berbeda?
9. Siapa yang akan mereview bahasa Indonesia dan klaim produk?
10. Berapa budget dan waktu review per bulan?
11. Apakah ada model release untuk foto yang menampilkan wajah?
12. Apakah video AI boleh dipakai di iklan berbayar, atau hanya organik?

## 16. Sumber

**Tokopedia (diakses 2 November 2026):**

- Katalog toko: https://www.tokopedia.com/batik-astina/product
- 27 PDP: tautan ada di tabel bagian 4.3.
- Data audit: `docs/data/audit-katalog-tokopedia-2026-11-02.csv` dan `.json`.

**Data lokal:**

- `src/data/katalog.json`
- `src/data/products.ts`
- `src/pages/produk/[slug].astro`
- `src/assets/products/`
- `docs/data/skema-konten-produk-v1.json`
- `docs/data/contoh-konten-almina.json`

**Google Gemini (diakses 2 November 2026):**

- Model: https://ai.google.dev/gemini-api/docs/models
- Harga: https://ai.google.dev/gemini-api/docs/pricing
- Dokumen PDF: https://ai.google.dev/gemini-api/docs/document-processing
- Pemahaman gambar: https://ai.google.dev/gemini-api/docs/image-understanding
- Structured output: https://ai.google.dev/gemini-api/docs/structured-output
- Files API: https://ai.google.dev/gemini-api/docs/files
- Gemini Omni Flash: https://ai.google.dev/gemini-api/docs/omni
- Text-to-speech: https://ai.google.dev/gemini-api/docs/speech-generation
- Deprecation Veo 3.1: https://ai.google.dev/gemini-api/docs/deprecations

**Catatan:** semua angka marketplace adalah snapshot. Perbarui data sebelum mengambil keputusan harga atau stok.



