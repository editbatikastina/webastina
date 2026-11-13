# Implementasi Keranjang dan Ongkir

> **Dokumen historis (diarsipkan).** Kontrak di bawah menggambarkan implementasi
> `functions/api/*.js` + fallback RajaOngkir yang sudah dihapus. Implementasi
> yang berlaku sekarang ada di `src/server/ongkir-server.ts` dengan satu provider
> (mengantar) dan perkiraan zona sebagai jaring pengaman. Lihat bagian Ongkir di
> `README.md` untuk kontrak terkini.

Catatan teknis untuk alur keranjang, pencarian area, dan perkiraan ongkir. Dokumen riset dan kontrak API ada di `docs/RESEARCH-2026-10-20-ongkir.md`.

## Status

- Keranjang, halaman `/keranjang/`, pencarian area, tarif live, cadangan RajaOngkir, dan perkiraan zona sudah terpasang.
- Alur kedua provider sudah diuji dengan server tiruan.
- RajaOngkir sudah diuji dengan API key asli pada 22 Oktober 2026: pencarian area, tarif lokal, tarif luar Jawa, dan UI keranjang.
- Alur mengantar live belum diuji dengan API key asli.
- Tanpa kredensial yang siap, situs tetap bisa dipakai dengan perkiraan zona.
- Berat produk masih default dan menunggu timbangan pemilik.

## Endpoint

### `GET /api/area?q=...`

Mencari area tujuan dari server. API key tidak pernah dikirim ke browser.

- `q` minimal 2 karakter, maksimal 60 karakter.
- Maksimal 5 saran.
- mengantar adalah sumber utama. RajaOngkir dicoba kalau kredensial mengantar belum siap, permintaan mengantar gagal, atau hasilnya kosong.
- Setiap saran membawa `provider`, yaitu `mengantar` atau `raja`.
- ID mengantar 24 karakter hex. ID RajaOngkir berupa angka. Jangan menukar keduanya.
- Cache saran mengantar 1 jam. Cache saran cadangan RajaOngkir 5 menit supaya layanan utama bisa dicoba lagi lebih cepat.
- Respons memakai `max-age=0` supaya browser tidak menyajikan saran lama. Cache tepi memakai `s-maxage=3600` untuk hasil utama dan `s-maxage=300` untuk hasil cadangan.
- Timeout tiap upstream 5 detik.
- Tanpa kredensial: HTTP 503 dengan kode `AREA_NOT_CONFIGURED`.
- Kalau kedua upstream gagal: HTTP 502.
- Hasil dinormalisasi menjadi `{ id, provider, label, kota, provinsi, kodePos }`.
- Baris mengantar dengan `_id` bukan 24 karakter hex dibuang. Baris RajaOngkir dengan `id` bukan bilangan bulat positif dibuang.
- `estimatedSpecialPrice`, `cost`, dan field mentah lain tidak diteruskan.

Contoh respons:

```json
{
  "suggestions": [
    {
      "id": "5fc63038f8f44b34aa4c1cc4",
      "provider": "mengantar",
      "label": "BANDENGAN, PEKALONGAN UTARA, KOTA PEKALONGAN, JAWA TENGAH",
      "kota": "KOTA PEKALONGAN",
      "provinsi": "JAWA TENGAH",
      "kodePos": "51141"
    }
  ],
  "provider": "mengantar",
  "fetchedAt": "2026-10-22T03:52:56.400Z"
}
```

Kalau hasil berasal dari cache, respons mendapat `"cached": true`. Kalau hasil berasal dari RajaOngkir, `provider` bernilai `"raja"`.

### `POST /api/ongkir`

Menghitung berat di server, meminta tarif ke mengantar, lalu ke RajaOngkir bila perlu.

Permintaan dengan area mengantar:

```json
{
  "dest": "5fc63038f8f44b34aa4c1cc4",
  "provider": "mengantar",
  "destLabel": "Bandengan, Pekalongan Utara, Kota Pekalongan, Jawa Tengah",
  "destKota": "Kota Pekalongan",
  "destProvinsi": "Jawa Tengah",
  "destKodePos": "51141",
  "items": [{ "slug": "kirania", "qty": 2 }]
}
```

Permintaan dengan area RajaOngkir:

```json
{
  "dest": "65432",
  "provider": "raja",
  "items": [{ "slug": "kirania", "qty": 2 }]
}
```

Permintaan dengan perkiraan zona:

```json
{
  "zona": "jawa",
  "items": [{ "slug": "kirania", "qty": 2 }]
}
```

Aturan:

- `dest` untuk mengantar harus 24 karakter hex. `dest` untuk RajaOngkir harus 1 sampai 12 digit angka.
- Kalau `provider` tidak dikirim, server menebak dari bentuk `dest`.
- Metadata `destLabel`, `destKota`, `destProvinsi`, dan `destKodePos` dipakai untuk mencocokkan tujuan RajaOngkir saat fallback. Tanpa metadata yang cukup, fallback tidak menebak.
- `items` maksimal 20 baris, qty 1 sampai 10 per baris, total maksimal 50 buah.
- Slug harus ada di katalog. Warna tidak dikirim karena berat tidak bergantung warna.
- Berat = berat produk dikali qty, ditambah packing 100 g, dibulatkan ke atas ke kg utuh, minimal 1 kg.
- Harga jual = harga dasar ditambah `MENGANTAR_HANDLING_RP`, lalu dibulatkan ke atas 500 rupiah.
- Tarif tanpa ETA tetap ditampilkan dengan `Estimasi belum tersedia`.
- Respons live tidak memuat `estimatedSpecialPrice`, `estimatedPrice`, `discount`, `cost`, atau field mentah upstream.
- COD hanya `true` kalau upstream secara eksplisit menyatakan didukung. Kalau field tidak ada, nilainya `false`.
- Cache tarif 15 menit, stale 24 jam. Cache menyimpan harga dasar, bukan harga jual.
- Pemetaan tujuan RajaOngkir disimpan 7 hari.
- Timeout mengantar 6 detik. Timeout pencarian tujuan RajaOngkir 6 detik. Timeout tarif RajaOngkir 4 detik. Total anggaran server 14 detik. Browser membatalkan permintaan pada 15 detik.
- Tanpa kredensial atau origin yang siap: perkiraan zona, kecuali `dest` dikirim tanpa `zona`. Dalam kasus itu server menjawab 503 dan UI meminta pengguna memilih zona.

Urutan sumber tarif:

1. Tarif mengantar live.
2. Tarif RajaOngkir live, termasuk pencocokan tujuan dari metadata area.
3. Cache RajaOngkir atau cache mengantar yang masih layak, maksimal 24 jam, ditandai stale.
4. Hasil kosong yang valid dari upstream, tanpa tarif dan tanpa perkiraan zona.
5. Perkiraan zona kalau tidak ada hasil yang layak.
6. Error 504 kalau tidak ada zona dan tidak ada data yang layak.

Kalau mengantar mengembalikan hasil kosong atau tarif kosong, server mencoba RajaOngkir. Kalau RajaOngkir tidak menemukan tujuan yang cocok dengan yakin, server tidak memakai ID tebakan. Perkiraan zona tidak dipakai untuk menutupi jawaban kosong yang valid.

Pencocokan tujuan RajaOngkir:

- Kode pos dicoba lebih dulu, lalu nama kecamatan, lalu nama kota. Maksimal dua kata kunci unik.
- Sinyal yang dipakai: kode pos, kecamatan, kota, dan provinsi.
- Kandidat diterima kalau skor minimal 8 dengan minimal 2 sinyal, atau kode pos dan kecamatan sama persis.
- Kandidat teratas harus unggul minimal 2 poin dari runner-up. Kalau seri atau selisihnya tipis, server menolak memilih.
- Kalau tidak ada kandidat yang lolos, server tidak memanggil endpoint tarif RajaOngkir. Kalau tidak ada zona atau cache, respons memakai kode `RAJA_DEST_NOT_FOUND`.

Contoh respons live mengantar:

```json
{
  "source": "live",
  "provider": "mengantar",
  "beratKg": 1,
  "beratGram": 800,
  "rates": [
    { "courier": "JNE", "service": null, "price": 19000, "etd": "2-4 hari", "cod": true }
  ],
  "fetchedAt": "2026-10-22T03:52:56.400Z",
  "stale": false,
  "handling": 2000
}
```

Contoh respons live RajaOngkir sebagai cadangan:

```json
{
  "source": "live",
  "provider": "raja",
  "fallbackFrom": "mengantar",
  "beratKg": 1,
  "beratGram": 450,
  "rates": [
    { "courier": "JNE", "service": "OKE", "price": 19000, "etd": "3-4 hari", "cod": false }
  ],
  "fetchedAt": "2026-10-22T10:40:13.919Z",
  "stale": false,
  "handling": 2000,
  "note": "Tarif cadangan dari RajaOngkir karena layanan utama sedang terganggu."
}
```

Contoh respons fallback zona:

```json
{
  "source": "fallback",
  "beratKg": 1,
  "beratGram": 800,
  "rates": [],
  "fallback": {
    "zona": "jawa",
    "label": "Jawa",
    "price": 15000,
    "satuan": "1 kg pertama",
    "catatan": "Perkiraan zona, bukan tarif kurir."
  },
  "fetchedAt": "2026-10-22T03:52:56.400Z",
  "stale": false,
  "note": "Layanan tarif sedang tidak bisa dihubungi. Perkiraan zona ditampilkan."
}
```

Kode galat penting:

- `EMPTY_CART`, `TOO_MANY_ITEMS`, `TOO_MANY_UNITS`, `INVALID_QTY`, `UNKNOWN_PRODUCT`: validasi keranjang.
- `INVALID_DEST`, `INVALID_PROVIDER`: bentuk tujuan atau provider salah.
- `NOT_CONFIGURED`: tidak ada kredensial dan tidak ada zona.
- `UPSTREAM_TIMEOUT`, `UPSTREAM_HTTP`, `UPSTREAM_INVALID`: masalah mengantar.
- `RAJA_TIMEOUT`, `RAJA_AUTH`, `RAJA_LIMIT`, `RAJA_INVALID_COURIER`, `RAJA_NO_SERVICE`, `RAJA_DEST_NOT_FOUND`, `RAJA_DEST_MISSING`: masalah RajaOngkir.

## Variabel lingkungan

- `MENGANTAR_API_KEY`: secret, wajib untuk tarif mengantar live.
- `MENGANTAR_ORIGIN_ID`: 24 karakter hex, wajib untuk tarif mengantar live.
- `MENGANTAR_HANDLING_RP`: opsional, default 0.
- `MENGANTAR_BASE_URL`: hanya untuk pengujian lokal. Kosongkan di produksi.
- `RAJAONGKIR_API_KEY`: secret, wajib untuk cadangan RajaOngkir. Dikirim lewat header `key`, bukan URL.
- `RAJAONGKIR_ORIGIN_ID`: ID asal RajaOngkir, berupa angka.
- `RAJAONGKIR_COURIERS`: opsional, daftar kode kurir dipisah titik dua. Default `jne:sicepat:ide:sap:jnt:ninja:tiki:lion:pos:wahana:spx`.
- `RAJAONGKIR_BASE_URL`: hanya untuk pengujian lokal. Isi sampai `/api/v1`, misalnya `http://127.0.0.1:8790/api/v1`. Kosongkan di produksi.

RajaOngkir V2 (Komerce) memakai kuota gratis 100 hit per hari dan tidak punya sandbox. Jangan menaruh kunci asli di file yang dilacak Git. `.dev.vars` dan `.dev.vars.*` sudah masuk `.gitignore`.

## Perilaku UI

- Combobox area: debounce 300 ms, minimal 2 huruf, maksimal 5 saran.
- Keyboard: panah bawah dan atas memilih, Enter mengambil saran, Escape menutup daftar.
- Memilih area mengosongkan pilihan zona. Memilih zona mengosongkan area.
- Tarif lama dibuang saat jumlah, area, atau zona berubah. Status meminta cek ulang.
- Tiga tarif termurah tampil lebih dulu. Tombol `Lihat semua` membuka semua tarif.
- Default adalah tarif termurah.
- Status memakai `aria-live="polite"` dan `aria-atomic="true"`.
- Kalau tarif berasal dari RajaOngkir, status menampilkan `Tarif dari RajaOngkir.` atau `Tarif cadangan dari RajaOngkir karena layanan utama sedang terganggu.`
- Tanpa kredensial, area search menampilkan `Pencarian area belum aktif. Pakai perkiraan zona di bawah.`
- Perkiraan zona memakai label `Perkiraan zona` dan total memakai label `Perkiraan total`.
- Pesan WhatsApp memuat item, subtotal, berat, tujuan, ongkir kalau ada, dan total. Pembayaran tidak diproses di situs.
- Permintaan tarif dibatalkan setelah 15 detik. Permintaan lama juga dibatalkan saat jumlah, area, atau zona berubah.
- Cek ongkir dibatasi 50 buah. Pesanan lebih besar diarahkan ke WhatsApp atau marketplace.

## Pengujian yang sudah dilakukan

Dengan server tiruan dan `wrangler pages dev`:

- Area mengantar: dua saran valid, duplikat dibuang, `_id` tidak valid dibuang, cache hit, query pendek 400, tanpa kredensial 503.
- Area RajaOngkir: fallback saat mengantar gagal atau kosong, tiga saran dengan `provider: "raja"`, cache hit, header `max-age=0`, `s-maxage=300`.
- Tarif mengantar: JNE 16804 + 2000 menjadi 19000, SiCepat 20000 + 2000 menjadi 22000, SAP 25250 + 2000 menjadi 27500, JT yang unsupported dibuang.
- Tarif RajaOngkir langsung: JNE OKE 17000 + 2000 menjadi 19000, JNE REG 19000 + 2000 menjadi 21000, JNE OKE dan JNE REG tampil sebagai layanan terpisah, IDExpress dengan biaya 0 dibuang.
- Fallback mengantar ke RajaOngkir: estimasi mengantar gagal, kode pos 51141 dicocokkan ke tujuan tiruan, tarif RajaOngkir muncul dengan `fallbackFrom: "mengantar"`.
- Berat fallback: qty 3 menjadi 1150 g dan 2 kg, dikirim ke RajaOngkir sebagai 2000 gram.
- Pencocokan tujuan: hasil ambigu dengan dua kandidat berskor sama ditolak, tidak ada panggilan tarif RajaOngkir.
- Kalau mengantar gagal dan pencocokan tujuan RajaOngkir tidak yakin, tanpa zona respons 504 memakai `RAJA_DEST_NOT_FOUND`, bukan `UPSTREAM_HTTP`.
- Kalau mengantar gagal dan RajaOngkir menyatakan tidak ada layanan, respons 200 kosong memakai `provider: "raja"` dan `fallbackFrom: "mengantar"`.
- Kalau ada zona, perkiraan zona tetap dipilih saat pencocokan tujuan RajaOngkir gagal.
- Cache: permintaan kedua memakai cache tarif dan pemetaan tujuan. Permintaan kedua tetap mencoba mengantar lebih dulu.
- Dest tidak valid: 400. Provider tidak dikenal: 400. Body bukan JSON: 400.
- Batas: 51 buah ditolak, 21 baris ditolak, qty 0 ditolak, produk tidak dikenal ditolak, keranjang kosong ditolak.
- Fallback zona: Jawa qty 2 menjadi 800 g, 1 kg, Rp15.000. Luar Jawa qty 1 menjadi 450 g, Rp25.000.
- Tanpa kredensial: area 503, tarif dengan `dest` 503, tarif dengan zona 200 berisi perkiraan zona.
- Sanitasi: `estimatedSpecialPrice`, `cost`, API key, dan field mentah tidak muncul di respons atau DOM.
- UI: pilih area lewat keyboard, tarif live muncul, `Lihat semua` menampilkan semua kurir, ganti kurir memperbarui total dan pesan WhatsApp.
- UI: catatan `Tarif dari RajaOngkir` dan `Tarif cadangan dari RajaOngkir` muncul saat tarif berasal dari RajaOngkir.
- UI: ganti area atau zona membuang tarif lama, perkiraan zona menampilkan label yang jujur, keranjang kosong dan hapus item bekerja.
- UI: memilih area membersihkan status ongkir lama dan mengosongkan pilihan zona, jadi tidak ada pesan lama yang tertinggal.
- UI: 51 buah dengan zona terpilih ditolak sebelum request dan menampilkan pesan batas 50, tanpa tarif atau total ongkir palsu.
- Layout: 390 px dan 320 px tidak memiliki overflow horizontal. Header, input area, daftar saran, baris tarif, dan ringkasan tetap muat.

Dengan API key RajaOngkir asli pada 22 Oktober 2026:

- Area `Jenggot` mengembalikan ID 65421 untuk Jenggot, Pekalongan Selatan, Pekalongan.
- Area `Pekalongan` mengembalikan empat saran valid, termasuk ID 65412 sampai 65416, dengan `provider: "raja"`.
- Area `Bandengan` mengembalikan ID 65432 untuk Bandengan, Pekalongan Utara, Pekalongan.
- Area `Kebayoran Baru` mengembalikan ID 17536, dan `Makassar` mengembalikan ID 79234.
- Tarif asal 65421 ke 65432 untuk qty 1 menghasilkan 12 tarif, termurah TIKI ECO Rp4.000, berat 450 g dan 1 kg.
- Tarif asal 65421 ke 17536 menghasilkan 12 tarif, termurah Wahana Express Rp7.000.
- Tarif asal 65421 ke 79234 menghasilkan 12 tarif, termurah Wahana Ekonomis Rp21.000.
- Qty 3 menghasilkan 1150 g dan 2 kg. Tarif dikirim ke RajaOngkir sebagai 2000 gram.
- ETA `2 day` dinormalisasi menjadi `2 hari`. SPX dengan `etd` `-` menjadi `null`.
- UI nyata: area Bandengan dipilih, tarif RajaOngkir tampil, TIKI ECO Rp4.000 dipilih otomatis, WhatsApp memakai tarif Rp4.000, dan tidak ada field mentah di DOM.

Belum diuji:

- API key mengantar asli dan origin ID asli.
- Berat hasil timbangan.
- Perilaku tarif saat kuota upstream habis.
- Rate limit produksi.
- Kecocokan otomatis untuk semua nama kecamatan yang berulang.

## Tugas sebelum live

1. Dapatkan `MENGANTAR_API_KEY` dan `MENGANTAR_ORIGIN_ID` dari pemilik.
2. Pasang `RAJAONGKIR_API_KEY` dan `RAJAONGKIR_ORIGIN_ID` di Cloudflare Pages. Origin yang dipakai saat ini adalah 65421 untuk Jenggot, Pekalongan Selatan. Jika toko berada di Bandengan, Pekalongan Utara, ID yang benar adalah 65432.
3. Uji satu destinasi Jawa dan satu luar Jawa dengan mengantar asli. RajaOngkir sudah diuji dengan key asli.
4. Timbang minimal satu kaftan dan satu gamis, lalu ganti `beratGram` di `src/data/katalog.json`.
5. Tetapkan biaya penanganan dan tarif zona cadangan.
6. Pasang rate limit Cloudflare untuk `/api/area` dan `/api/ongkir`.
7. Konfirmasi izin pemakaian endpoint mengantar untuk toko pihak ketiga.
8. Ganti `site` dan URL sitemap ke domain final.
