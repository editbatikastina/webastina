# Riset singkat dan arahan handoff — Batik Astina

Snapshot riset: 15 Oktober 2026. Dokumen ini merangkum informasi publik yang tampak pada halaman marketplace saat diperiksa dan keputusan desain untuk mockup. Angka marketplace dapat berubah sewaktu-waktu.

## Temuan yang terverifikasi

- Halaman katalog Tokopedia memakai nama toko **Batik Astina**. Halaman informasi toko menyebut toko buka sejak **Juni 2023** dan berlokasi di **Kota Pekalongan**.[1]
- Listing produk Batik Astina yang ditemukan adalah kaftan/gamis batik wanita. Listing “Gamis Kaftan Terbaru … Motif Almina” menampilkan harga **Rp85.000** (harga sebelum diskon Rp100.000), pilihan warna antara lain biru muda, pink dusty, ungu, sage, cokelat, abu-abu, bata, dan kuning. Deskripsi listing menyebut bahan rayon santung, lingkar dada 170 cm, panjang 135 cm, lengan karet, serta resleting depan yang busui-friendly.[2]
- Listing lainnya, “Gamis Kaftan Batik … Motif Lukis”, menampilkan harga **Rp100.000** dan pilihan warna coklat susu, putih, biru muda, sage, dan pink. Deskripsi menyebut rayon santung premium, lingkar dada 170 cm, panjang badan 130–135 cm, serta resleting depan.[3]
- Profil Shopee yang diberikan pengguna berlabel **El-Rumy Collection**. Informasi yang tampil saat diambil menyebut **71 produk**, sekitar **7,5RB pengikut**, rating **4,8** dari sekitar **36,9RB penilaian**, dan bergabung sekitar enam tahun lalu.[4] Cuplikan indeks halaman menyebut penjual sebagai produsen batik asli Pekalongan yang menawarkan pakaian batik dan busana muslim/muslimah. Halaman dinamis Shopee meminta pemilihan bahasa pada sesi browser, sehingga informasi toko lebih terbatas daripada halaman Tokopedia.[4]
- Pengguna menyatakan Batik Astina dan El-Rumy Collection adalah satu perusahaan dan ingin memakai satu nama **Batik Astina**. Hubungan tersebut diperlakukan sebagai arahan/konfirmasi pengguna; halaman publik yang diperiksa tidak secara eksplisit menyatakan bahwa kedua nama toko itu entitas yang sama. Jika klaim hubungan ini perlu dipublikasikan sebagai fakta legal, verifikasi ke pemilik usaha terlebih dahulu.

## Arah brand untuk mockup

Pakai **Batik Astina** sebagai satu-satunya identitas utama. Letakkan kanal belanja Tokopedia dan Shopee sebagai jalur marketplace pendamping, dengan label Shopee “El-Rumy Collection” hanya pada tautan tujuan untuk menghindari kesan bahwa nama akun marketplace sudah berubah. Arah visual mockup memakai editorial butik: ivory, hijau hutan, aksen tanah liat, tipografi serif elegan dan sans-serif yang jelas. Copy menonjolkan asal Pekalongan, kenyamanan, dan busana batik/muslimah tanpa menjanjikan atribut yang tidak terbukti.

## Catatan implementasi

- `index.html` adalah mockup **satu file**: React 18 dan Tailwind CSS CDN, JSX melalui Babel Standalone. Foto produk Tokopedia disematkan sebagai data URI; file HTML dapat dibuka langsung saat terhubung internet untuk memuat CDN dan Google Fonts.
- Foto katalog diambil dari halaman produk Astina yang dirujuk di bawah. Empat kartu produk yang terlihat dalam mockup sebenarnya merepresentasikan dua listing yang sama, termasuk variasi warna dari listing Almina. Jangan menganggapnya empat SKU terpisah.
- Teks spesifikasi dan harga pada kartu adalah data marketplace yang teramati saat riset, bukan feed langsung. Sinkronkan harga, stok, variasi dan izin penggunaan foto sebelum produksi.
- Bagian detail kain memakai gambar referensi motif sebagai ilustrasi desain, bukan foto produk Batik Astina. Ganti dengan foto milik brand/berlisensi sebelum peluncuran.
- Interaksi cari/filter, tautan marketplace, dan penghitung keranjang adalah demo antarmuka; tidak terhubung ke inventori, pembayaran, akun, atau backend.
- Untuk produksi Astro, pecah komponen header, hero, katalog, cerita brand, dan footer. Jadikan data katalog terkelola dari CMS/feed/konfigurasi, ganti tautan dengan URL terverifikasi, dan ukur ulang layout saat memuat foto produk final.

## Referensi

[1]: https://www.tokopedia.com/batik-astina/product "Katalog dan informasi toko Batik Astina di Tokopedia"
[2]: https://www.tokopedia.com/batik-astina/gamis-kaftan-terbaru-bahan-rayon-premium-motif-almina-baju-muslim-wanita-dress-jumbo-kekinian-busui-friendly-lebaran-1729583016016840627 "Listing kaftan motif Almina Batik Astina"
[3]: https://www.tokopedia.com/batik-astina/gamis-kaftan-batik-terbaru-bahan-rayon-premium-jumbo-busui-motif-lukis-dress-panjang-wanita-muslim-nyaman-1731530199253419955 "Listing kaftan motif lukis Batik Astina"
[4]: https://shopee.co.id/elrumycollection "Profil toko El-Rumy Collection di Shopee"
