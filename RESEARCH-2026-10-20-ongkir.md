# Cek ongkir di situs statis: kajian mengantar.id

**Riset 20 Oktober 2026** untuk Batik Astina (Astro 7, situs statis).

> **Putusan:** mengantar.id layak jadi provider utama. Satu panggilan mengembalikan tarif banyak kurir, pendaftaran gratis, dan tarifnya sudah didiskon. Syaratnya: panggil dari server, jangan pernah kirim `estimatedSpecialPrice` mentah ke browser, pakai satuan kg dengan benar, dan siapkan tarif cadangan saat API gagal. Risiko terbesar bukan teknis, melainkan status pemakaian endpoint publik untuk storefront pihak ketiga. Konfirmasi ke mengantar sebelum produksi.

## 1. Ringkasan

- **Model bisnis mengantar** bukan langganan SaaS. Pendaftaran gratis, ongkir didiskon, asuransi gratis untuk nilai barang di bawah Rp500.000, dan biaya COD sekitar 3,33% (observasi, bukan angka resmi).
- **API-nya satu panggilan untuk semua kurir.** `GET /order/estimate?courier=all` mengembalikan map per kurir, bukan array. Respons publik menambahkan `estimatedDate`; endpoint ber-key tidak selalu punya ETA.
- **Key ada di path URL**, bukan header. Ini alasan tambahan untuk tidak pernah memanggil API dari browser: key akan muncul di access log, trace, dan proxy.
- **Satuan berat adalah kilogram.** RajaOngkir, Biteship, dan KiriminAja memakai gram. Salah satuan berarti ongkir 1.000 kali lipat. Ini kesalahan integrasi paling umum di kategori ini.
- **Jangan tampilkan harga setelah diskon.** `estimatedSpecialPrice` adalah harga yang Anda bayar ke mengantar, bukan harga jual. Tambahkan biaya penanganan, bulatkan, baru tampilkan.
- **Cache 15 menit dan sediakan fallback.** Tarif kurir tidak berubah per menit. Timeout 6 detik, tarif cadangan per zona, dan pesan yang jelas saat upstream mati.
- **Untuk repo ini, satu route serverless sudah cukup.** Situs tetap statis, hanya `/api/ongkir` yang on-demand. Ini butuh adapter Cloudflare (atau Vercel) yang saat ini belum dipasang.
- **Alternatif kalau mengantar tidak memberi izin:** Biteship. Sandbox nyata, dokumentasi rapi, dan ada tier masuk Rp0. RajaOngkir kurang cocok karena tidak punya sandbox dan kuota gratisnya kecil.

---

## 2. Konteks repo ini

Fitur cek ongkir di situs ini bukan checkout. Pembelian masih lewat Tokopedia dan Shopee, dan nomor WhatsApp toko belum diisi. Artinya fitur ini bersifat informasional: membantu calon pembeli memperkirakan total sebelum pindah ke marketplace.

| Sudah ada | Belum ada |
|---|---|
| Astro 7 + Tailwind 4, output statis | Adapter serverless (Cloudflare/Vercel) |
| Katalog dari folder foto + overlay `katalog.json` | Field berat dan dimensi per produk |
| Harga per model di `katalog.json` | Keranjang, checkout, dan pembayaran |
| Tautan marketplace di halaman produk | Nomor WhatsApp toko |

Konsekuensi teknis:

1. **Butuh satu route on-demand.** `export const prerender = false` hanya jalan kalau ada adapter. Tanpa itu, build tetap statis dan route API tidak dieksekusi.
2. **Berat harus jadi data produk.** Tanpa berat, tarif tidak bisa dihitung. Satu kaftan rayon santung kira-kira 300 sampai 400 gram, ditambah kemasan sekitar 100 gram.
3. **Hasilnya bukan harga final.** Marketplace punya ongkir, diskon, dan promo sendiri. Widget ini harus menyebut dirinya estimasi.
4. **Jangan bangun tracking dulu.** Fokus ke quote. Tracking berguna setelah ada order yang dibuat lewat sistem sendiri, dan itu belum ada.

---

## 3. Apa itu mengantar.id

mengantar.id adalah platform pengiriman untuk seller: dashboard order, pickup, COD, asuransi, invoice, dropship, dan API. Perusahaan yang mengoperasikannya adalah **PT Mengantar Karya Bangsa**, berbasis di Malang. Sumber: [mengantar.id](https://mengantar.id).

Model bisnisnya berbasis volume pengiriman, bukan biaya bulanan:

- Pendaftaran gratis.
- Tarif kurir didiskon dari harga publik. Homepage menyebut diskon mulai 20 persen, dengan tier 22,5 persen dan 25 persen untuk volume bulanan yang lebih tinggi.
- Asuransi gratis untuk nilai barang di bawah Rp500.000; di atas itu biayanya Rp1.000.
- COD dikenakan biaya sekitar 3 persen menurut situs, dan sekitar 3,33 persen menurut pengujian langsung. Selisihnya konsisten dengan 3 persen ditambah PPN 11 persen, tetapi ini inferensi, bukan pernyataan resmi.
- Retur gratis dan pencairan COD di hari yang sama, menurut klaim homepage.

Halaman publik [cek ongkos kirim](https://www.mengantar.com/cek-ongkos-kirim/) menampilkan sembilan kurir: JNE, SiCepat, J&T, iDexpress, SAP, Lion, Anteraja, POS, dan SPX. Respons API bisa berisi 14 sampai 15 key karena varian cargo dan lite dipisah, misalnya `JNE` dan `JNECargo`, `SiCepat` dan `SiCepatCargo`.

Angka pemasaran di atas perlu diperlakukan sebagai klaim, bukan kontrak. Yang mengikat adalah tarif yang muncul di akun Anda setelah mendaftar.

---

## 4. API mengantar.id

Dokumentasi resmi: [api-public.mengantar.com/docs](https://api-public.mengantar.com/docs).

### 4.1 Autentikasi dan base URL

```
Production : https://api-public.mengantar.com
Keyed      : /api/public/{API_KEY}/...
Public     : /api/order/allEstimatePublic   (tanpa key)
```

API key ditempatkan sebagai segmen path, bukan header `Authorization`. Sandbox key tidak tersedia otomatis; harus diminta ke tim Marketing & Operations mengantar. Host sandbox yang disebut dokumentasi partner adalah `https://sandbox.mengantar.com`, tetapi ini belum muncul di dokumentasi resmi, jadi jangan dijadikan asumsi.

Catatan dari dokumentasi resmi: pada `/address/search`, nilai `{API_KEY}` **tidak divalidasi** karena alasan kompatibilitas sistem lama. Jangan bergantung pada celah ini di produksi. Gunakan key asli dan perlakukan endpoint sebagai resource berbayar.

### 4.2 Endpoint yang relevan

| Endpoint | Fungsi | Parameter penting |
|---|---|---|
| `GET /address/search?keyword=` | Cari area tujuan atau asal | `keyword` (provinsi, kota, kecamatan, kelurahan, kode pos) |
| `GET /order/estimate` | Tarif ber-key | `origin_id`, `destination_id`, `weight` (kg), `courier`, `COD_AMOUNT` |
| `GET /order/allEstimatePublic` | Tarif publik tanpa key | `origin_id`, `destination_id`, `weight` (kg), `COD_AMOUNT` |
| `GET /order/allEstimate3PL` | Tarif mentah dari 3PL | Sama, tanpa diskon |
| `POST /order` | Buat pengiriman | `pickup.address_id`, `courier`, `orders[]` |
| `GET /order?tracking_id=` | Status dan riwayat | `tracking_id` atau `order_id` |
| Webhook | Notifikasi status | HMAC-SHA256 |

Dua ID asal yang sering tertukar:

- `origin_id` dan `destination_id` pada estimate adalah **_id area** dari `/address/search`.
- `pickup.address_id` pada create order adalah **_id alamat pickup** yang tersimpan di akun.

Menukar keduanya menghasilkan `success: false`. Simpan sebagai dua environment variable terpisah.

### 4.3 Bentuk respons dan jebakan

Respons publik terdokumentasi seperti ini (disederhanakan):

```json
{
  "success": true,
  "data": {
    "JT": {
      "unsupported": false,
      "unsupported_cod": false,
      "price": 21000,
      "estimatedDate": "2-4 hari",
      "discountPercent": 20,
      "discount": 4200,
      "codFee": 4,
      "estimatedPrice": 21004,
      "estimatedSpecialPrice": 16804
    }
  }
}
```

Yang perlu diperhatikan:

1. **`data` adalah map per kurir, bukan array.** Iterasi dengan `Object.entries()`. Kalau Anda mengira ini array, kode akan gagal diam-diam.
2. **Casing nama kurir tidak seragam.** `SAP`, `SapCargo`, `SiCepat`, `JT`, `spx`, dan seterusnya. Untuk parameter `courier` tunggal, casing case-sensitive: `Sap` diterima, `SAP` ditolak. SPX hanya muncul lewat `courier=all`.
3. **ETA ada di respons publik (`estimatedDate`), tidak selalu ada di respons ber-key.** Dokumentasi partner mencatat `/order/estimate` hanya mengembalikan harga. Jangan menjanjikan ETA kalau field-nya tidak ada; tampilkan "estimasi belum tersedia".
4. **Berat dalam kilogram.** `weight=1` berarti 1 kg. Desimal diterima, tetapi pembulatan internal tidak transparan. Pengujian langsung menunjukkan 1,2 kg dan 1,9 kg ditagih seperti 1 kg dan 2 kg, yang mengindikasikan pembulatan ke kg terdekat, bukan selalu ke atas. Kirim angka bulat hasil pembulatan Anda sendiri.
5. **Input berat tidak valid tidak selalu error.** `weight=abc` masih dijawab HTTP 200 dengan harga 0 pada pengujian. Validasi di server sebelum memanggil upstream.
6. **`codFee` adalah rupiah, bukan persen.** Contoh resmi menunjukkan `codFee: 4` untuk `COD_AMOUNT=123`. Jangan mengalikan field ini dengan persentase.
7. **Diskon tidak seragam.** Endpoint publik memakai diskon flat 20 persen. Endpoint ber-key menghitung diskon dari volume pengiriman akun, dan pengujian menunjukkan `discountPercent` bisa 0, 10, atau 20 persen tergantung kurir. Jangan hardcode 20 persen.
8. **`estimatedPrice` sudah termasuk `codFee` bila `COD_AMOUNT` dikirim.** Untuk tampilan non-COD, jangan kirim `COD_AMOUNT`.
9. **`unsupported` dan `unsupported_cod` berbeda arti.** `unsupported: true` berarti kurir tidak melayani tujuan. `unsupported_cod: true` berarti tujuan bisa dikirim, tetapi tidak bisa COD. Filter keduanya sesuai mode.
10. **Key SPX khusus.** Limit 50 kg dan COD maksimum Rp5.000.000. Untuk POS, COD hanya aktif kalau delivered rate akun minimal 82 persen dalam jendela 21 sampai 60 hari.

Contoh angka tarif per kurir sengaja tidak dimasukkan ke laporan ini. Tarif bergantung pada akun, tier diskon, dan tanggal. Angka snapshot cepat basi dan bisa menyesatkan.

### 4.4 Batas dan status yang terdokumentasi

- Ninja dihentikan 1 September 2026. `courier=Ninja` mengembalikan HTTP 400 dengan `code: COURIER_DISABLED`.
- Cetak label dibatasi 8 aksi per 60 detik. Ini tidak berlaku untuk cek ongkir.
- Rate limit endpoint estimate **tidak didokumentasikan**. Anggap ada dan siapkan throttle.
- Parameter dimensi dan berat volumetrik **tidak tersedia**. Hitung sendiri sebelum mengirim `weight`.
- Masa berlaku harga dan SLA latency tidak didokumentasikan.
- Permintaan dari origin WooCommerce perlu header `x-client-source: woocommerce`. Tidak relevan untuk Astro.

---

## 5. Perbandingan provider

Harga dan kuota adalah snapshot Oktober 2026. Verifikasi ulang sebelum memilih.

| Provider | Model harga | Tier masuk | Berat | Sandbox | Catatan |
|---|---|---|---|---|---|
| **mengantar.id** | Diskon tarif kurir | Gratis | **kg** | Key atas permintaan | Paling ringkas; dokumentasi tipis; status endpoint publik perlu dikonfirmasi |
| **RajaOngkir (Komerce)** | Tarif publik + biaya API | Gratis 100 hit/hari | gram | Tidak ada | V1 mati 20 Juli 2025; tracking di Enterprise |
| **Biteship** | Tarif publik + biaya API | Starter Rp0 (100 shipment) | gram | Ya, key terpisah | Dokumentasi terbaik; harga baru 2 November 2026 |
| **KiriminAja** | Tarif publik + saldo kredit | Basic gratis, wajib saldo Rp500.000 | gram | Ya | 60 request/menit di Basic; PRO Rp2,16 juta/tahun |
| **Shipper** | Kontrak, sales-led | Tidak publik | kg | Ya | Cocok untuk volume besar dan fulfillment; COD by request |
| **Easyship** | SaaS + markup | Publik | gram | Ya | Fokus kiriman lintas negara; tarif domestik Indonesia tidak dipublikasikan |
| **EasyPost** | Per shipment | Publik | gram | Ya | Global dan US-centric, bukan pemain lokal |

Catatan per provider:

- **RajaOngkir** adalah nama paling dikenal, tetapi free tier 100 hit per hari terlalu kecil untuk produksi, dan tidak ada sandbox. Setiap test memotong kuota.
- **Biteship** menerima item lengkap dengan dimensi, jadi perhitungan volumetrik bisa diserahkan ke mereka. Ini nilai plus yang tidak dimiliki mengantar.
- **KiriminAja** memakai ID kecamatan dan punya sandbox. Jebakan teknisnya: `results[].cost` bisa berupa string, sementara create order menuntut integer.
- **Shipper** memakai kg dan menyediakan `final_price` yang sudah memperhitungkan asuransi. COD harus diminta ke tim internal dan bisa dikenai biaya.
- **Easyship dan EasyPost** tidak bersaing untuk JNE, SiCepat, dan J&T domestik. Easyship memposisikan diri untuk kiriman lintas negara, dan EasyPost adalah API global yang berpusat di Amerika Serikat. Keduanya gugur di tahap kelayakan, bukan karena kualitas teknis.

---

## 6. Praktik terbaik

### 6.1 Rahasia dan keamanan

- **Secret tidak boleh menyentuh browser.** Stripe merumuskan prinsipnya dengan jelas: hanya publishable key yang aman diekspos. mengantar lebih buruk karena key ada di URL, sehingga otomatis tercatat di log.
- Semua panggilan lewat route server. Di Astro, environment variable tanpa prefix `PUBLIC_` tidak ikut ke bundle client, tetapi tetap jangan pernah mengirimnya ke template.
- **Batasi input.** OWASP API4:2023 menyebut *Unrestricted Resource Consumption* sebagai risiko utama. Validasi `destination_id` (24 karakter hex), berat (0,1 sampai 50 kg), dan jumlah request per IP.
- **Jangan log alamat lengkap.** Cukup `destination_id`, berat, kurir, durasi, dan status upstream. Alamat dan nomor telepon adalah PII.
- **Turnstile kalau perlu.** Kalau endpoint mulai disalahgunakan, pasang Cloudflare Turnstile dan validasi token di server lewat Siteverify. Token sekali pakai dan berlaku 300 detik. Mulai dari rate limit edge dulu; Turnstile menambah friksi.

### 6.2 Cache dan biaya

- **Cache 15 menit.** Shopify memakai preseden yang baik untuk rate API: cache 15 menit, timeout 10 detik, dan kembalikan daftar kosong agar toko memakai tarif cadangan. Untuk ongkir, 15 menit sudah cukup.
- **Kunci cache harus lengkap:** origin, destination, berat, dan mode COD. Kalau salah satu tidak masuk kunci, pembeli bisa melihat tarif tujuan lain.
- **Simpan hasil sebelum filter COD.** Satu entri cache bisa melayani mode COD dan non-COD.
- **`stale-while-revalidate` 1 jam, `stale-if-error` 24 jam.** Saat upstream mati, pembeli masih melihat tarif terakhir dengan label "diperbarui 20 menit lalu".
- **Timeout 6 detik.** Jangan biarkan halaman menggantung. Setelah timeout, tampilkan tarif cadangan.

### 6.3 Validasi

- **Validasi berat dari data produk, bukan dari query client.** Client cukup mengirim slug dan jumlah; server menghitung berat.
- **Selalu bulatkan ke atas ke kg penuh.** Pembulatan upstream tidak transparan. Lebih baik menagih sedikit lebih tinggi daripada menanggung selisih.
- **Hitung berat volumetrik sendiri.** Rumusnya `p x l x t / divisor`, lalu ambil yang lebih besar antara berat aktual dan volumetrik. Shipper menegaskan setiap layanan punya divisor sendiri, 4000, 5000, atau 6000, dan mendaftarkannya per layanan di respons pricing. Untuk layanan reguler, 6000 adalah titik awal yang aman. JNE memakai 5000, tetapi sumber yang ditemukan adalah halaman internasional, jadi belum terverifikasi untuk domestik.
- **Jangan jadikan kode pos satu-satunya kunci.** Satu kode pos bisa mencakup beberapa kelurahan. Simpan `area_id` dan label lengkap (kelurahan, kecamatan, kota, provinsi).

### 6.4 UX

- **Tiga pilihan dulu, sisanya di balik "lihat semua".** API bisa mengembalikan 15 key; pembeli tidak butuh 15 baris.
- **Urutkan dari termurah, tampilkan ETA.** Harga tanpa estimasi waktu kurang membantu keputusan.
- **Tombol "Cek ongkir" eksplisit.** Jangan memanggil API setiap ketikan. Debounce 300 milidetik untuk pencarian area, lalu satu request saat tombol ditekan.
- **State lengkap:** idle (belum ada tujuan), loading, hasil, kosong (tidak ada layanan), error (retry dan tarif cadangan). Jangan tampilkan spinner tanpa teks.
- **Sebutkan asal paket dan berat yang dipakai.** "Dari Pekalongan, 1 kg" menjawab kecurigaan tanpa perlu menghubungi admin.
- **Beri cap waktu.** "Estimasi per 20 Okt 2026, 19.40" mencegah pembeli mengira harga itu final.
- **Sertakan disclaimer.** Ongkir final ditentukan saat checkout di marketplace.

### 6.5 Kendala khas Indonesia

- **Perang satuan.** mengantar dan Shipper memakai kg; RajaOngkir, Biteship, dan KiriminAja memakai gram. Buat tipe `WeightKg` dan konversi eksplisit di boundary, bukan angka telanjang.
- **Pembulatan tidak seragam.** J&T membulatkan 0 sampai 1,304 kg menjadi 1 kg, 1,305 sampai 2,305 kg menjadi 2 kg, dan seterusnya. Aturannya tidak sama dengan `Math.ceil`.
- **COD bukan angka bulat.** mengantar memakai sekitar 3,33 persen; Shipper memakai `cod_fee: 3` persen dengan minimum dan maksimum tertentu. Hitung dari nominal, bukan persentase bulat.
- **Taksonomi wilayah berbeda.** mengantar memakai `_id` area, RajaOngkir memakai destination ID, Biteship memakai kode pos atau area ID, KiriminAja memakai kecamatan. Pilih satu format internal dan konversi di adapter.
- **Tarif bergerak.** Bahan bakar, surcharge, dan tier diskon berubah. Jangan hardcode daftar kurir atau harga.

### 6.6 Observability

Catat per request: `destination_id`, berat kg, jumlah kurir yang dikembalikan, durasi, status upstream, dan apakah fallback dipakai. Tanpa PII.

Metrik yang layak dipantau:

- Persentase respons kosong per tujuan.
- Persentase timeout dan error 5xx.
- Latensi p50 dan p95.
- Rasio fallback terhadap total request.

Kalau 20 persen request kosong, kemungkinan besar ada perubahan format atau ID area yang salah, bukan karena semua kurir berhenti melayani.

---

## 7. Rekomendasi untuk webastina

### 7.1 Keputusan arsitektur

**Pakai mengantar sebagai provider utama, dengan satu route serverless dan fallback statis.**

```
Browser
  └─ /api/ongkir?dest=<area_id>&slug=<produk>&qty=1
       ├─ validasi dest, slug, qty
       ├─ hitung berat dari katalog + kemasan
       ├─ cek cache (15 menit)
       ├─ fetch mengantar (timeout 6 detik)
       ├─ filter unsupported, markup, bulatkan
       └─ JSON { beratKg, rates[], fetchedAt, stale }
```

Situs tetap statis. Hanya route ini yang on-demand, dan hanya route ini yang butuh adapter. Untuk deploy, Cloudflare Pages paling masuk akal karena repo sudah menyebutnya, tetapi Vercel juga bisa.

Alternatif tanpa server: precompute matriks tarif saat build. Ini ditolak untuk sekarang karena tarif Indonesia bervariasi sampai level kecamatan. Precompute per kota akan menghasilkan angka yang salah untuk banyak alamat, dan daftar area yang lengkap tidak tersedia lewat satu endpoint.

### 7.2 Perubahan data model

Tambahkan berat dan dimensi ke metadata produk. Jangan mengubah struktur folder foto.

```ts
// src/data/products.ts
export interface Produk {
  slug: string;
  nama: string;
  harga: number;
  nomor: number;
  foto: VariantFoto[];
  fotoUtama: VariantFoto;
  /** Berat bersih per unit, dalam gram. */
  beratGram: number;
  /** Dimensi kemasan dalam cm, opsional. */
  dimensiCm?: { panjang: number; lebar: number; tinggi: number };
}

interface MetaKatalog {
  // ...field yang sudah ada
  beratGram?: number;
}

interface DokKatalog {
  // ...field yang sudah ada
  beratDefaultGram?: number;
  packingGram?: number;
}

// Di dalam getProduk():
const beratGram = meta.beratGram ?? DOK.beratDefaultGram ?? 350;
```

```json
{
  "hargaDefault": 100000,
  "beratDefaultGram": 350,
  "packingGram": 100,
  "produk": [
    {
      "slug": "kirania",
      "nama": "Kirania",
      "urut": 27,
      "harga": 100000,
      "aktif": true,
      "fotoUtama": "bata",
      "beratGram": 350
    }
  ]
}
```

Aturan berat di server:

```ts
// src/data/products.ts
export const PACKING_GRAM = DOK.packingGram ?? 100;

// src/pages/api/ongkir.ts
const beratKg = Math.max(
  1,
  Math.ceil((produk.beratGram * qty + PACKING_GRAM) / 1000),
);
```

Satu kaftan 350 gram ditambah kemasan 100 gram menjadi 450 gram, dan dibulatkan menjadi 1 kg. Ini sesuai praktik kurir yang memakai minimum 1 kg.

### 7.3 Kontrak API internal

`GET /api/ongkir?dest=<24-hex>&slug=<slug>&qty=<1-10>`

| Hasil | Status | Isi |
|---|---|---|
| Sukses | 200 | `{ beratKg, rates[], fetchedAt, stale }` |
| Dest tidak valid | 400 | `{ error: { code: "INVALID_DEST" } }` |
| Produk tidak dikenal | 400 | `{ error: { code: "UNKNOWN_PRODUCT" } }` |
| Tidak ada layanan | 200 | `{ rates: [], reason: "NO_SERVICE" }` |
| Upstream timeout | 504 | `{ error: { code: "UPSTREAM_TIMEOUT" }, fallback: [...] }` |
| Terlalu banyak request | 429 | `{ error: { code: "RATE_LIMITED" } }` |

Bentuk satu rate:

```json
{
  "courier": "JNE",
  "service": "REG",
  "price": 14500,
  "etd": "2-3 hari",
  "cod": false
}
```

Yang **tidak boleh** ada di respons: `estimatedSpecialPrice`, `price` mentah, `discount`, `discountPercent`, dan API key.

### 7.4 Sketsa kode

Kode ini memakai endpoint ber-key. Kalau memakai endpoint publik, ganti URL dan hapus `{API_KEY}` dari path.

```ts
// src/pages/api/ongkir.ts
import type { APIRoute } from 'astro';
import { PACKING_GRAM, getProduk } from '../../data/products';

export const prerender = false;

const BASE = 'https://api-public.mengantar.com';
const KEY = import.meta.env.MENGANTAR_API_KEY;
const ORIGIN = import.meta.env.MENGANTAR_ORIGIN_ID;
const ALLOWED = new Set(['JNE', 'SiCepat', 'JT']);
const HANDLING = 2000; // rupiah, biaya penanganan tetap
const PRODUK = new Map(getProduk().map((p) => [p.slug, p] as const));

type Rate = {
  courier: string;
  service: string;
  price: number;
  etd: string | null;
  cod: boolean;
};

type Cached = {
  beratKg: number;
  rates: Rate[];
  fetchedAt: string;
};

const json = (
  body: unknown,
  status = 200,
  cache = 'no-store',
) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
    },
  });

export const GET: APIRoute = async ({ url }) => {
  if (!KEY || !ORIGIN) {
    return json({ error: { code: 'NOT_CONFIGURED' } }, 500);
  }

  const dest = url.searchParams.get('dest') ?? '';
  if (!/^[a-f0-9]{24}$/i.test(dest)) {
    return json({ error: { code: 'INVALID_DEST' } }, 400);
  }

  const slug = url.searchParams.get('slug') ?? '';
  const produk = PRODUK.get(slug);
  if (!produk) return json({ error: { code: 'UNKNOWN_PRODUCT' } }, 400);

  const qtyParam = Number(url.searchParams.get('qty') ?? 1) || 1;
  const qty = Math.min(10, Math.max(1, qtyParam));
  const beratKg = Math.max(
    1,
    Math.ceil((produk.beratGram * qty + PACKING_GRAM) / 1000),
  );

  const cache =
    'caches' in globalThis
      ? await caches.open('ongkir').catch(() => null)
      : null;
  const cacheKey = new Request(
    `https://ongkir.internal/v1/${ORIGIN}/${dest}/${beratKg}`,
  );

  let data: Cached | undefined;
  try {
    const hit = await cache?.match(cacheKey);
    if (hit) data = (await hit.json()) as Cached;
  } catch {
    // Cache korup atau tidak tersedia; lanjut tanpa cache.
  }

  if (!data) {
    const upstream = new URL(`${BASE}/api/public/${KEY}/order/estimate`);
    upstream.searchParams.set('origin_id', ORIGIN);
    upstream.searchParams.set('destination_id', dest);
    upstream.searchParams.set('weight', String(beratKg));
    upstream.searchParams.set('courier', 'all');

    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), 6000);

    try {
      const res = await fetch(upstream, { signal: ac.signal });
      if (!res.ok) return json({ error: { code: 'UPSTREAM_ERROR' } }, 502);
      const body = (await res.json()) as {
        success: boolean;
        data?: Record<string, any>;
      };
      if (!body.success || !body.data) {
        return json({ error: { code: 'UPSTREAM_ERROR' } }, 502);
      }

      const rates: Rate[] = Object.entries(body.data)
        .filter(([courier, row]) => ALLOWED.has(courier) && !row.unsupported)
        .map(([courier, row]) => {
          const base = Number(row.estimatedSpecialPrice) || 0;
          const price = Math.ceil((base + HANDLING) / 500) * 500;
          return {
            courier,
            service: 'REG',
            price,
            etd: row.estimatedDate ?? null,
            cod: !row.unsupported_cod,
          };
        })
        .filter((rate) => rate.price > 0)
        .sort((a, b) => a.price - b.price);

      data = { beratKg, rates, fetchedAt: new Date().toISOString() };

      try {
        await cache?.put(
          cacheKey,
          new Response(JSON.stringify(data), {
            headers: { 'cache-control': 'max-age=900' },
          }),
        );
      } catch {
        // Gagal menulis cache bukan alasan menggagalkan request.
      }
    } catch {
      return json({ error: { code: 'UPSTREAM_TIMEOUT' } }, 504);
    } finally {
      clearTimeout(timer);
    }
  }

  if (!data) {
    return json({ error: { code: 'UPSTREAM_ERROR' } }, 502);
  }

  return json(
    data,
    200,
    'public, s-maxage=900, stale-while-revalidate=3600, stale-if-error=86400',
  );
};
```

Catatan:

- `caches` adalah API runtime Workers. Di Node atau Vercel, ganti dengan Redis, Upstash, atau cache CDN. Kalau ragu, mulai tanpa cache aplikasi dan andalkan `Cache-Control` plus Cache Rule di edge. Untuk TypeScript, tambahkan `@cloudflare/workers-types` atau deklarasikan `caches` secara lokal.
- `service` diisi `REG` karena endpoint estimate hanya mengembalikan satu harga per key kurir, bukan kode layanan.
- `ALLOWED` sengaja hanya tiga kurir. Naikkan hanya setelah Anda yakin kurir itu benar-benar dipakai dan tarifnya kompetitif.
- `HANDLING` adalah keputusan bisnis. Alternatifnya persentase 5 sampai 15 persen, tetapi biaya tetap lebih mudah dijelaskan ke pembeli.
- Jangan mengirim `COD_AMOUNT` kalau belum menampilkan opsi COD.
- Kalau memakai endpoint publik, `estimatedSpecialPrice` sudah merupakan harga setelah diskon flat 20 persen. Markup tetap perlu.

### 7.5 Environment

```
MENGANTAR_API_KEY=...        # tanpa prefix PUBLIC_
MENGANTAR_ORIGIN_ID=...      # _id area gudang Pekalongan, bukan _id alamat pickup
```

Nilai `MENGANTAR_ORIGIN_ID` didapat sekali dari `/address/search?keyword=Pekalongan`, lalu disimpan. Jangan mencari ulang setiap request.

### 7.6 Anti-abuse dan biaya

- Rate limit di edge: 20 request per menit per IP, 200 per hari per IP. Cloudflare WAF bisa melakukan ini tanpa kode.
- Tolak `qty` di luar 1 sampai 10 dan `dest` yang bukan 24 karakter hex.
- Batasi `slug` ke produk yang benar-benar ada. Jangan terima berat dari client.
- Pasang budget alert di Cloudflare dan catat jumlah panggilan upstream per hari.
- Turnstile hanya kalau ada tanda penyalahgunaan. Jangan memasangnya di awal karena menambah friksi dan kompleksitas.

### 7.7 UX di halaman produk

Letakkan blok "Cek ongkir" setelah harga dan sebelum tombol marketplace.

| State | Tampilan |
|---|---|
| Idle | Input area tujuan, teks "Masukkan kota atau kecamatan" |
| Mencari area | Daftar saran dengan batas 5 hasil |
| Loading tarif | "Menghitung ongkir dari Pekalongan..." |
| Hasil | 3 kurir termurah, harga, ETA, label "estimasi" |
| Hasil lebih banyak | Tombol "Lihat semua kurir" |
| Kosong | "Kurir belum melayani tujuan ini. Hubungi kami." |
| Error | "Tarif sedang tidak tersedia", tombol coba lagi, tarif cadangan |
| Fallback | Harga per zona dengan label "perkiraan" |

Detail yang mudah terlewat:

- Input area harus combobox dengan ARIA, bukan `<select>` berisi seluruh Indonesia.
- Hasil diumumkan lewat `aria-live="polite"`.
- Tombol dan input minimal 44 px di mobile.
- Jangan simpan alamat lengkap di `localStorage`. Kalau perlu mengingat pilihan, simpan `area_id` dan label di `sessionStorage`.
- Setelah hasil muncul, sertakan tautan ke marketplace dengan pesan yang relevan.

### 7.8 Fallback

Siapkan tiga lapis:

1. **Cache atau `stale-if-error`.** Tarif terakhir yang masih valid.
2. **Tarif zona.** Contoh: Jawa Rp15.000, luar Jawa Rp25.000. Simpan di `src/data/ongkir-fallback.ts`, bukan di komponen.
3. **Tanpa angka.** "Ongkir dihitung saat checkout" atau "Hubungi admin". Lebih baik daripada angka palsu.

Fallback harus diberi label yang jujur. Jangan menyamarkan tarif zona sebagai tarif kurir real-time.

---

## 8. Rencana implementasi

| Fase | Isi | Estimasi | Syarat |
|---|---|---|---|
| 0 | Konfirmasi izin endpoint, dapatkan API key dan `origin_id`, ukur berat 2 sampai 3 model | 1 sampai 3 hari | Balasan mengantar |
| 1 | Tambah `beratGram`, pasang adapter, buat `/api/ongkir`, UI dasar dengan fallback | 2 sampai 4 hari | Key dan origin ID |
| 2 | Cache, rate limit, observability, state lengkap, uji aksesibilitas | 2 sampai 3 hari | Fase 1 jalan |
| 3 | COD, multi-item, tracking, dan create order | Belum dijadwalkan | Ada order sendiri, bukan marketplace |

Jangan mengerjakan fase 3 sebelum ada keputusan pindah dari marketplace. Tanpa order yang dibuat lewat sistem sendiri, tracking tidak punya data untuk ditampilkan.

---

## 9. Testing dan monitoring

**Unit test**

- Konversi gram ke kg dan pembulatan.
- Pemetaan respons: map, casing kurir, `unsupported`, `unsupported_cod`, ETA null.
- Perhitungan markup dan pembulatan Rp500.
- Validasi `dest`, `slug`, `qty`.

**Contract test**

- Fixture dari contoh dokumentasi resmi, bukan dari produksi.
- Satu smoke test read-only per hari dengan key asli, hasilnya tidak dipakai untuk build.
- Gagal kalau field wajib hilang atau tipe berubah.

**End-to-end**

- Playwright: state idle, loading, hasil, kosong, error, fallback.
- Cek keyboard: fokus masuk ke input, panah bawah memilih saran, Enter memilih, hasil terbaca screen reader.

**Monitoring**

- Log terstruktur tanpa PII.
- Alert kalau error rate di atas 5 persen atau p95 di atas 3 detik selama 15 menit.
- Dashboard mingguan: request, cache hit, fallback, kurir terpopuler.

---

## 10. Risiko dan pertanyaan terbuka

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Endpoint publik tidak dilisensikan untuk storefront pihak ketiga | Tinggi, bisa diblokir | Minta izin tertulis; siapkan migrasi ke endpoint ber-key |
| Rate limit estimate tidak terdokumentasi | Sedang, 429 mendadak | Cache 15 menit, throttle, budget harian |
| `estimatedSpecialPrice` bocor | Tinggi, margin terlihat | Markup di server, jangan kirim field mentah |
| Salah satuan kg vs gram | Tinggi, ongkir 1.000 kali | Tipe `WeightKg`, konversi eksplisit, unit test |
| Volumetrik tidak dihitung | Sedang, rugi ongkir | Hitung `p x l x t / 6000` |
| `origin_id` tertukar dengan `pickup.address_id` | Sedang, error saat create | Dua env var terpisah, validasi startup |
| ETA tidak ada di endpoint ber-key | Rendah, UX | Tampilkan "estimasi belum tersedia" |
| Perubahan kurir dan diskon | Sedang | Jangan hardcode daftar kurir atau persentase |
| Upstream mati saat pembeli mengecek | Sedang | `stale-if-error`, tarif zona, pesan jelas |
| Alamat pelanggan masuk log | Tinggi, privasi | Log hanya `area_id`, hash IP bila perlu |

Pertanyaan yang harus dijawab sebelum produksi:

1. Apakah mengantar mengizinkan `allEstimatePublic` dipakai di storefront pihak ketiga?
2. Berapa rate limit estimate per key atau per IP?
3. Apakah sandbox key tersedia tanpa kontrak, dan berapa lama prosesnya?
4. Apakah harga estimate sudah termasuk asuransi dan handling?
5. Apakah `discountPercent` stabil per akun, atau berubah setiap bulan?
6. Apakah ada ketentuan retensi data untuk alamat pelanggan?
7. Siapa yang menanggung selisih kalau tarif naik setelah pembeli melihat estimasi?

Keputusan pemilik yang perlu diambil:

- Markup ongkir: biaya tetap Rp2.000, persentase, atau tanpa markup?
- COD ditampilkan atau tidak?
- Input tujuan: kota saja, kecamatan, atau kode pos?
- Kalau API mati: tampilkan tarif zona atau minta pembeli menghubungi admin?

---

## 11. Yang belum terverifikasi

Ditandai agar tidak dipakai sebagai fakta:

- Rate limit endpoint estimate mengantar. Tidak ada di dokumentasi.
- Katalog error lengkap selain `X000` sampai `X003`. Sebagian berasal dari repo partner, bukan dokumentasi resmi.
- Host sandbox `sandbox.mengantar.com`. Hanya disebut dokumentasi partner.
- Divisor volumetrik domestik JNE. Sumber yang ditemukan adalah halaman internasional.
- Divisor volumetrik SiCepat. Tidak ditemukan sumber resmi.
- Apakah COD 3,33 persen sama dengan 3 persen ditambah PPN 11 persen. Ini inferensi aritmetika.
- Masa berlaku harga estimate dan SLA latency.
- Klaim "2.000 seller", besaran diskon 20 sampai 25 persen, dan "pencairan hari yang sama". Ini klaim homepage.
- Harga RajaOngkir, Biteship setelah 2 November 2026, KiriminAja, dan Shipper. Bisa berubah.
- EasyPost tidak diuji langsung. Penilaian berdasarkan posisi produk.
- Angka tarif per kurir pada uji live. Snapshot, bukan patokan.

---

## 12. Sumber

**mengantar.id**

- [mengantar.id](https://mengantar.id) untuk profil, klaim diskon, asuransi, dan COD.
- [Cek ongkos kirim mengantar](https://www.mengantar.com/cek-ongkos-kirim/) untuk daftar kurir di halaman publik.
- [api-public.mengantar.com/docs](https://api-public.mengantar.com/docs) untuk autentikasi, endpoint estimate, batas SPX dan POS, serta webhook.
- [Dokumentasi partner ongkipro](https://github.com/ongkipro/mengantar-documentation) untuk catatan integrasi, dua jenis origin ID, dan status SPX.

**Pesaing**

- [Penghentian RajaOngkir V1](https://bantuan.komerce.id/id/article/update-raja-ongkir-per-1-juli-2025-o4ul7p)
- [rajaongkir.com](https://rajaongkir.com/) untuk paket harga.
- [Biteship Rates API](https://biteship.com/id/docs/api/rates) dan [pricing](https://biteship.com/id/pricing).
- [KiriminAja OpenAPI](https://developer.kiriminaja.com/docs/openapi/json) dan [harga integrasi](https://kiriminaja.com/integration).
- [Shipper API documentation](https://logistics-docs.shipper.id/), bagian Domestic Pricing dan catatan COD.
- [Easyship: shipping to Indonesia](https://www.easyship.com/countries/shipping-to-indonesia) dan [EasyPost pricing](https://www.easypost.com/pricing).

**Praktik terbaik**

- [Stripe: API keys](https://docs.stripe.com/keys) untuk prinsip secret versus publishable key.
- [OWASP API4:2023](https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/) untuk pembatasan konsumsi resource.
- [Cloudflare Cache-Control](https://developers.cloudflare.com/cache/concepts/cache-control/) untuk `s-maxage`, `stale-while-revalidate`, dan `stale-if-error`.
- [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) untuk validasi token di server.
- [Shopify CarrierService](https://shopify.dev/docs/api/admin-rest/2025-01/resources/carrierservice) untuk preseden cache 15 menit dan timeout.
- [Astro Endpoints](https://docs.astro.build/en/guides/endpoints/) untuk `APIRoute` dan `prerender = false`.

**Volumetrik**

- [J&T: perhitungan berat aktual dan volumetrik](https://help.jet.co.id/web-show/NXRTVktVTE4xOHRoWHJMdDRFRldsdz09) untuk aturan pembulatan berat.
- [KiriminAja: toleransi berat ekspedisi](https://help.kiriminaja.com/article/berapa-batas-toleransi-berat-setiap-ekspedisi) untuk perbandingan batas berat antar kurir.
- [Shipper API documentation](https://logistics-docs.shipper.id/), tabel `volumetric_factor` per layanan, untuk divisor 4000, 5000, dan 6000.

---

*Laporan ini disusun dari dokumentasi resmi, dokumentasi partner, dan snapshot uji read-only pada 20 Oktober 2026. Angka tarif dan kuota dapat berubah. Jangan memakai laporan ini sebagai pengganti syarat layanan mengantar.*
