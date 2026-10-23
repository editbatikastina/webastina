# Notifikasi pesanan Batik Astina: Telegram, WhatsApp, email, dan Cloudflare

**Tanggal:** 23 Oktober 2026
**Tujuan:** memilih kanal notifikasi yang layak untuk alur pesanan Batik Astina, memetakan cara integrasinya di Cloudflare Pages, dan memisahkan fakta dari rekomendasi.
**Aturan:** Bahasa Indonesia, tanpa em dash. Setiap klaim faktual memakai sitasi URL primer. Semua URL diakses 23 Oktober 2026 kecuali disebut lain.

> **Putusan:** Pakai Telegram bot untuk notifikasi admin sekarang. Pertahankan `wa.me` untuk pembeli. Jangan jadikan WhatsApp pribadi lewat GoClaw sebagai kanal tunggal, dan jangan memblokir checkout karena notifikasi. Untuk struk email, Resend gratis adalah pilihan paling cepat. Cloudflare Email Service masuk akal bila situs sudah di Workers Paid. WhatsApp Cloud API resmi ditunda sampai volume dan opt-in membenarkan biaya serta verifikasi bisnis.

Cara membaca laporan ini: bagian 1 dan 2 berisi ringkasan serta metode, bagian 3 sampai 8 berisi bukti per kanal, bagian 9 sampai 12 berisi perbandingan, rekomendasi bertahap, kontrak environment, dan keputusan terbuka, bagian 13 berisi daftar sumber.

## 1. Ringkasan

- Checkout repo ini masih manual. Keranjang disimpan di `localStorage`, pesan disusun di `src/scripts/keranjang.ts`, lalu pembeli diarahkan ke `wa.me`. Tidak ada record pesanan di server, jadi yang bisa dinotifikasi sekarang adalah **minat pesanan**, bukan pesanan terkonfirmasi (Sumber: `src/scripts/keranjang.ts` dan `src/data/toko.ts`).
- Telegram Bot API paling murah dan paling sederhana: gratis, satu token, satu `chat_id`, dan satu endpoint `sendMessage`. Batas teks 1 sampai 4.096 karakter setelah parsing entity (Sumber: https://core.telegram.org/bots/api#sendmessage).
- WhatsApp Cloud API bukan pengganti `wa.me` untuk kasus ini. Ada verifikasi bisnis, template, opt-in, dan biaya per pesan. Di luar window 24 jam, pesan bebas tidak bisa dikirim (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages).
- `wa.me` tetap kanal pembeli yang benar karena diprakarsai pembeli, tanpa API, tanpa biaya per pesan, dan tanpa template. Kekurangannya: tidak ada delivery guarantee dan tidak ada webhook (Sumber: https://faq.whatsapp.com/5913398998672934).
- GoClaw bukan satu produk. Ada tiga entitas berbeda: goclaw.org, nextlevelbuilder/goclaw, dan goclawai.com. Hanya nextlevelbuilder/goclaw yang mendokumentasikan `POST /v1/webhooks/message` (Sumber: https://docs.goclaw.sh/advanced/webhooks.md). Pemilik mengonfirmasi varian yang dipakai adalah **nextlevelbuilder/goclaw**.
- WhatsApp pribadi via GoClaw memakai linked device, bukan Business API. Risikonya session expiry, satu nomor per instance, dan pada goclaw.org tanpa grup, plus potensi pelanggaran ketentuan WhatsApp (Sumber: https://goclaw.org/docs/whatsapp/).
- Cloudflare Email Service sudah ada, tetapi masih beta dan untuk pengiriman ke alamat arbitrer butuh Workers Paid. Kuota 3.000 email per bulan, lalu 0,35 dolar per 1.000 (Sumber: https://developers.cloudflare.com/email-service/).
- Cloudflare Queues cocok untuk membuat pengiriman notifikasi tahan gagal: retry eksplisit, DLQ, dan delay sampai 24 jam (Sumber: https://developers.cloudflare.com/queues/).
- Plain `functions/` di Cloudflare Pages tidak butuh `@astrojs/cloudflare`. Adapter hanya perlu untuk route SSR Astro. `functions/api/ongkir.js` yang sudah ada membuktikan pola `context.env` berjalan tanpa adapter (Sumber: https://developers.cloudflare.com/pages/functions/).

## 2. Metode dan batasan

- Riset ini read-only. Tidak ada akun, bot, template WhatsApp, atau domain email yang dibuat, dan tidak ada pesan uji yang dikirim.
- Sumber utama adalah dokumentasi resmi vendor dan kode repo. Harga serta kuota dicek pada 23 Oktober 2026 dan bisa berubah.
- Tarif per pesan WhatsApp Indonesia tidak berhasil diekstrak dari rate card Meta karena halaman menyajikan tabel unduhan. Angka IDR ditandai **belum terverifikasi**.
- Harga SendGrid tidak diverifikasi karena halaman harga diarahkan ke Twilio. SendGrid tidak dimasukkan ke tabel biaya.
- Status sandbox dan akses produksi Amazon SES belum diverifikasi.
- Tidak ada kurs USD ke IDR yang diasumsikan. Semua harga vendor ditulis dalam dolar.
- Klaim tentang GoClaw dibatasi pada dokumentasi publik yang bisa dibaca. Perilaku runtime di akun pemilik belum diuji.
- Laporan ini tidak membahas QRIS, payment gateway, atau rekonsiliasi pembayaran. Fokusnya hanya notifikasi dan integrasinya.

## 3. Konteks repo ini

Fitur notifikasi di situs ini bukan checkout. Pembelian masih lewat Tokopedia, Shopee, dan WhatsApp. Karena itu, notifikasi harus dirancang sebagai alat bantu admin, bukan sebagai sistem pesanan penuh.

| Sudah ada | Belum ada |
|---|---|
| Astro 7 statis, Tailwind 4 | Adapter `@astrojs/cloudflare` |
| `functions/api/area.js` dan `functions/api/ongkir.js` | Endpoint pesanan atau notifikasi |
| Keranjang di `localStorage` | Record pesanan di server |
| Teks pesanan WhatsApp di `src/scripts/keranjang.ts` | Status pembayaran dan status kirim |
| Nomor WA hardcoded di `src/data/toko.ts` | Nomor WA dari environment variable |
| Katalog dari `katalog.json` | Field stok per model |

### 3.1 Yang dimaksud "minat pesanan"

- Pembeli mengisi keranjang, klik tombol pesan, lalu aplikasi membuka `wa.me` dengan teks yang sudah jadi. Tidak ada langkah server yang mencatat pesanan (Sumber: `src/scripts/keranjang.ts`).
- Event yang bisa dikirim ke admin adalah "pembeli membuka WhatsApp dengan isi keranjang". Itu sinyal minat, bukan bukti bayar dan bukan pesanan terkonfirmasi.
- Kalau nanti ada tombol "Kirim ke admin" yang memanggil `/api/pesan`, event yang tercatat tetap "minat pesanan" sampai admin menandai "dikonfirmasi" atau marketplace mengirim nomor pesanan.
- Jangan memberi label "pesanan baru" pada event ini. Label yang salah akan membuat admin mengira ada transaksi yang belum tentu terjadi.

### 3.2 Koreksi soal adapter Cloudflare

- Dokumen ongkir sebelumnya menyebut adapter Cloudflare dibutuhkan untuk route API. Itu benar untuk `src/pages/api/*.ts` dengan `prerender = false` (Sumber: https://docs.astro.build/en/guides/endpoints/).
- Repo ini memakai folder `functions/` di root, yang merupakan Pages Functions murni. File `functions/api/ongkir.js` dan `functions/api/area.js` sudah jalan tanpa adapter.
- Jadi `/api/pesan` bisa dibuat sebagai `functions/api/pesan.js` tanpa mengubah `astro.config.mjs` dan tanpa menambah dependensi.
- Konsekuensinya: route notifikasi tidak ikut build Astro. File itu di-deploy terpisah oleh Cloudflare Pages dan menerima environment runtime lewat `context.env` (Sumber: https://developers.cloudflare.com/pages/functions/).

### 3.3 Environment di Astro dan Pages Functions

- Astro memakai Vite dan mengganti `import.meta.env.*` saat build. Hanya variabel berprefix `PUBLIC_` yang sampai ke browser (Sumber: https://docs.astro.build/en/guides/environment-variables/).
- Secret seperti token Telegram harus dibaca di Functions lewat `context.env`, bukan `import.meta.env`.
- `NOMOR_WA` saat ini hardcoded di `src/data/toko.ts`. Kalau nomor mau dipindah ke environment, pakai `PUBLIC_WHATSAPP_NUMBER` karena nilainya dipakai di client.
- Jangan pernah menaruh token bot atau API key di file `src/`, karena semuanya bisa berakhir di bundle publik.

## 4. Apa yang layak dinotifikasi

Tidak semua kejadian perlu pesan. Notifikasi yang terlalu banyak akan diabaikan. Prioritaskan event yang butuh tindakan admin dalam hitungan menit.

| Event | Pemicu | Penerima | Kanal | Isi minimum | Prioritas |
|---|---|---|---|---|---|
| `pesan.minat` | Pembeli mengirim keranjang ke admin | Admin | Telegram | ID event, item, qty, total, waktu, halaman asal | P1 |
| `pesanan.baru` | Admin menandai pesanan atau marketplace mengirim order | Admin | Telegram dan email | Nomor pesanan, kanal, item, total, alamat ringkas | P0 |
| `pembayaran.diterima` | Admin memverifikasi transfer atau QRIS | Admin | Telegram | Nominal, referensi, waktu, nomor pesanan | P0 |
| `pengiriman.diperbarui` | Admin memasukkan kurir dan nomor resi | Admin | Telegram atau email | Kurir, resi, status, nomor pesanan | P2 |
| `retur.diajukan` | Pembeli mengirim form retur | Admin | Telegram dan email | Nomor pesanan, alasan, foto, waktu | P1 |
| `stok.habis` | Model diubah menjadi tidak aktif | Admin | Telegram | Slug, nama model, waktu | P3 |
| `sistem.galat` | Error 5xx atau webhook gagal | Admin teknis | Telegram | Endpoint, kode error, event ID, waktu | P0 |
| `ringkasan.harian` | Jadwal 20.00 WIB | Admin | Email atau Telegram | Jumlah minat, pesanan, gagal kirim, error | P3 |

Aturan isi pesan:

- Kirim ringkasan, bukan data pribadi lengkap. Jangan taruh alamat lengkap, nomor HP, atau isi chat di grup Telegram.
- Sertakan tautan admin, bukan JSON mentah. Admin harus bisa membuka detail dalam satu klik.
- Satu event satu pesan. Jangan kirim notifikasi per klik halaman atau per perubahan keranjang.
- Hormati jam tenang. Notifikasi P0 boleh kapan saja, P2 dan P3 cukup 08.00 sampai 21.00 WIB.
- Simpan event mentah di D1 atau log. Notifikasi hanya turunan, bukan sumber kebenaran.
- Jangan sertakan token, URL internal, atau alamat email pembeli di teks notifikasi.

Contoh pesan Telegram:

```text
Minat pesanan baru
Waktu: 23 Okt 2026 14:05 WIB
Sumber: halaman /katalog
Item: Kirania x1, Sekar x2
Total: Rp300.000
ID: MIN-20261023-8f2c
Tindak lanjut: buka dashboard admin
```

Nomor pembeli hanya boleh muncul kalau pembeli memang mengirimkannya. Jangan mengarang data kontak.

## 5. Telegram Bot API

### 5.1 Kenapa Telegram

- Bot API gratis dan tidak ada biaya per pesan (Sumber: https://core.telegram.org/bots/api).
- Pembuatan bot hanya butuh chat dengan BotFather dan satu token. Tidak ada verifikasi bisnis, tidak ada review template, dan tidak ada biaya bulanan.
- API stabil, dokumentasinya lengkap, dan bisa dipanggil dengan `fetch` biasa dari Cloudflare Workers atau Pages Functions.
- Aplikasi Telegram tersedia di ponsel dan desktop, sehingga admin bisa menerima alert di mana saja.
- Kekurangan: admin harus punya akun Telegram, bot bukan kanal pelanggan, dan pesan bisa tenggelam kalau grup ramai.

### 5.2 Setup minimum

1. Buka `@BotFather`, kirim `/newbot`, tentukan nama dan username, lalu simpan token.
2. Kirim satu pesan ke bot, buka `https://api.telegram.org/bot<TOKEN>/getUpdates`, dan ambil nilai `chat.id`.
3. Simpan `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_CHAT_ID` sebagai secret di Cloudflare Pages.
4. Untuk notifikasi satu arah, cukup panggil `sendMessage` dari server. Webhook hanya perlu kalau admin mau membalas lewat bot.
5. `getUpdates` dan webhook saling eksklusif. Update disimpan 24 jam, jadi jangan mengandalkan polling untuk event yang lebih lama (Sumber: https://core.telegram.org/bots/api#getupdates).

### 5.3 Batasan teknis

- `text` harus 1 sampai 4.096 karakter setelah entity diparse. Potong atau pecah menjadi beberapa pesan (Sumber: https://core.telegram.org/bots/api#sendmessage).
- `parse_mode` mendukung HTML dan MarkdownV2. Escape karakter khusus atau kirim tanpa parse mode.
- `message_thread_id` dipakai untuk mengirim ke topik forum tertentu.
- `disable_notification` berguna untuk pesan non-darurat.
- `disable_web_page_preview` mencegah preview tautan yang tidak perlu.
- Rate limit sekitar 1 pesan per detik per chat, 20 pesan per menit per grup, dan sekitar 30 pesan per detik secara keseluruhan (Sumber: https://core.telegram.org/bots/faq#broadcasting-to-users).
- Untuk 10 sampai 100 minat per hari, batas ini tidak relevan.

### 5.4 Webhook dan keamanan

- `setWebhook` menerima `secret_token`. Telegram mengirim header `X-Telegram-Bot-Api-Secret-Token` di setiap request (Sumber: https://core.telegram.org/bots/api#setwebhook).
- Webhook harus HTTPS valid di port 443, 80, 88, atau 8443.
- Verifikasi header sebelum memproses. Tolak request tanpa header yang cocok.
- Jangan taruh token di URL yang bisa dilihat publik. Token di path `bot<TOKEN>` adalah rahasia.
- Batasi percakapan: bot hanya melayani `chat_id` admin. Abaikan chat lain.
- Kalau webhook dipakai, balas `200` secepat mungkin dan proses pekerjaan berat di `waitUntil` atau Queue.

### 5.5 Contoh payload

```json
{
  "chat_id": "123456789",
  "text": "<b>Minat pesanan</b>\nKirania x1, Sekar x2\nTotal Rp300.000\nID MIN-20261023-8f2c",
  "parse_mode": "HTML",
  "disable_web_page_preview": true
}
```

Request dikirim ke `POST https://api.telegram.org/bot<TOKEN>/sendMessage` dengan `content-type: application/json`.

### 5.6 Biaya

- Tidak ada biaya per pesan untuk Bot API (Sumber: https://core.telegram.org/bots/api).
- Biaya utama adalah waktu admin dan biaya Cloudflare Functions yang sudah dipakai situs.
- Tidak ada biaya tersembunyi untuk kuota pesan. Yang dibatasi adalah laju pengiriman, bukan jumlah pesan.

### 5.7 Kesesuaian untuk Batik Astina

- Cocok untuk admin alert sekarang, terutama minat pesanan dan error sistem.
- Tidak cocok untuk pembeli karena pembeli tidak boleh dipaksa punya Telegram.
- Jangan jadikan Telegram satu-satunya tempat menyimpan event. Kalau pesan terhapus, event harus tetap ada di database.

## 6. WhatsApp

### 6.1 wa.me

- Format `https://wa.me/<nomor>` memakai kode negara tanpa tanda plus dan tanpa nol di depan. Teks dikirim lewat `?text=` yang di-URL-encode (Sumber: https://faq.whatsapp.com/5913398998672934).
- Nomor repo saat ini `6285183331500` (Sumber: `src/data/toko.ts`).
- Kelebihan: gratis, tidak butuh API, pembeli memulai percakapan, dan tidak ada template.
- Kekurangan: tidak ada status terkirim di server, tidak ada webhook, tidak ada retry, dan pesan bisa gagal kalau nomor tidak aktif.
- Cocok untuk: pembeli menghubungi toko, konfirmasi manual, dan kirim foto bukti transfer.
- Tidak cocok untuk: notifikasi otomatis ke admin atau pembeli.

Di antara `wa.me` dan Cloud API ada WhatsApp Business App. Aplikasi ini resmi, gratis, dan mendukung profil bisnis, katalog produk, pesan sambutan, serta balasan saat tidak tersedia. Tetapi semuanya tetap manual, tanpa API dan tanpa webhook (Sumber: https://business.whatsapp.com/products/business-app). Untuk Batik Astina, ini peningkatan operasional yang murah sebelum Cloud API.

### 6.2 WhatsApp Cloud API resmi

Setup:

- Akun Meta Business, aplikasi Meta, nomor WhatsApp Business, dan verifikasi bisnis.
- System user token dan `phone_number_id`.
- Webhook dengan verify token dan app secret.
- Template untuk pesan di luar window 24 jam.

Langkah lengkapnya ada di dokumentasi Cloud API (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/get-started).

Aturan:

- Window layanan pelanggan 24 jam: pesan bebas hanya dalam 24 jam sejak pesan terakhir pengguna. Di luar itu wajib template yang disetujui (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages).
- Template punya kategori marketing, utility, authentication, proses review, dan quality rating (Sumber: https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates).
- Opt-in wajib. Jangan kirim marketing tanpa persetujuan (Sumber: https://developers.facebook.com/docs/whatsapp/pricing).
- Biaya per pesan berlaku sejak 1 Juli 2025. Sejak 1 Oktober 2026, pesan service dikenakan biaya setelah 1.000 pesan service gratis per bulan per nomor, dan pesan utility di dalam window juga dikenakan biaya (Sumber: https://developers.facebook.com/docs/whatsapp/pricing).
- Tarif IDR Indonesia ada di rate card, tetapi angka pastinya **belum terverifikasi** dalam riset ini (Sumber: https://developers.facebook.com/docs/whatsapp/pricing/rate-cards).
- Webhook dapat mengirim ulang sampai 7 hari dan bisa duplikat. Payload maksimal 3 MB (Sumber: https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks).
- Perilaku nomor yang sama di aplikasi WhatsApp biasa dan Cloud API perlu dicek saat migrasi. Jangan mengasumsikan keduanya bisa dipakai bersamaan.

Kelebihan:

- Resmi, stabil, dan ada status pengiriman.
- Bisa mengirim template utility seperti konfirmasi pesanan dan resi.
- Tidak melanggar ketentuan WhatsApp.

Kekurangan:

- Verifikasi dan review template memakan waktu.
- Biaya per pesan dan perubahan harga.
- Butuh opt-in dan pengelolaan kualitas.
- Untuk 26 model dan volume kecil, biayanya belum sepadan.

### 6.3 Perbandingan wa.me dan Cloud API

| Aspek | wa.me | Cloud API |
|---|---|---|
| Biaya | Gratis | Per pesan, tarif IDR belum terverifikasi |
| Setup | Tidak ada | Meta Business, verifikasi, token, webhook |
| Arah pesan | Pembeli memulai | Bisnis bisa memulai dengan template |
| Window 24 jam | Tidak relevan | Berlaku |
| Template | Tidak perlu | Wajib di luar window |
| Status terkirim | Tidak ada | Ada |
| Webhook | Tidak ada | Ada, bisa duplikat |
| Risiko | Nomor tidak aktif | Review template dan biaya |
| Cocok untuk | Chat pembeli | Konfirmasi dan resi otomatis |

### 6.4 GoClaw: tiga produk yang berbeda

Nama GoClaw dipakai oleh tiga produk yang tidak saling menggantikan. Jangan menyebut "GoClaw" tanpa menyebut produk mana yang dimaksud. Pemilik sudah mengonfirmasi bahwa yang dipakai adalah **nextlevelbuilder/goclaw** (self-hosted, platform Go multi-tenant).

| Nama | Apa itu | Kanal | Webhook | Hosting | Cocok untuk |
|---|---|---|---|---|---|
| goclaw.org | Runtime AI self-hosted, satu binary | Telegram dan WhatsApp pribadi via linked device | Tidak ada endpoint webhook pesan di dokumentasi publik | Self-hosted | Eksperimen pribadi |
| nextlevelbuilder/goclaw | Platform multi-tenant, Go, PostgreSQL | Tujuh kanal termasuk WhatsApp | `POST /v1/webhooks/llm` dan `POST /v1/webhooks/message` | Self-hosted | Integrasi multi-kanal |
| goclawai.com | Runtime hosted untuk AI agent dan sandbox | Tidak ada kanal notifikasi | Tidak relevan | Hosted | Sandbox AI, bukan notifikasi |

Detail goclaw.org:

- Runtime AI self-hosted berbentuk satu binary.
- Telegram didukung, dan WhatsApp pribadi didukung lewat linked device atau whatsmeow (Sumber: https://goclaw.org/docs/whatsapp/).
- WhatsApp yang dipakai adalah WhatsApp pribadi, bukan Business API.
- Satu instance hanya untuk satu akun WhatsApp.
- Session bisa kedaluwarsa dan harus di-link ulang.
- Tidak ada dukungan grup, pesan grup diabaikan secara default (Sumber: https://goclaw.org/docs/whatsapp/).
- UI HTTP berjalan di port `:1337`, dan dokumentasi menyarankan tidak mengeksposnya ke publik (Sumber: https://goclaw.org/docs/).
- Tidak ada endpoint webhook `/v1/webhooks/message` di dokumentasi publik yang dibaca. Integrasi keluar memakai tool Message atau CLI, bukan HTTP webhook (Sumber: https://goclaw.org/docs/telegram/).

Detail nextlevelbuilder/goclaw:

- Platform multi-tenant berbasis Go dengan PostgreSQL dan tujuh kanal: Telegram, Discord, Slack, Zalo OA, Zalo Personal, Feishu/Lark, dan WhatsApp (Sumber: https://github.com/nextlevelbuilder/goclaw).
- Lisensi CC BY-NC 4.0. Pemakaian komersial seperti Batik Astina perlu izin atau lisensi terpisah, jadi jangan langsung dipakai di produksi.
- Webhook API mendukung `POST /v1/webhooks/llm` dan `POST /v1/webhooks/message` (Sumber: https://docs.goclaw.sh/advanced/webhooks.md).
- Subsistem webhook hanya aktif kalau `GOCLAW_ENCRYPTION_KEY` diisi. Tanpa itu, semua route `/v1/webhooks/*` mengembalikan `404`.
- Autentikasi memakai bearer token atau HMAC dengan header `X-Webhook-Id` dan `X-GoClaw-Signature: t=...,v1=...`.
- Toleransi clock skew 300 detik. Replay cache berlaku 320 detik dan bersifat per proses, jadi deployment multi-node secara teori bisa menerima replay di node lain.
- `Idempotency-Key` berlaku 24 jam. Body yang berbeda dengan key yang sama menghasilkan `409 Conflict`.
- Payload pesan berisi `channel_name`, `chat_id`, `content`, `media_url` opsional, `media_caption` opsional, dan `fallback_to_text` opsional. `content` maksimal 16 KB.
- Webhook pesan hanya tersedia di edisi Standard. Edisi Lite memaksa `localhost_only=true` dan menolak webhook jenis pesan.
- Rate limit dihitung per webhook dan per tenant. Kalau kena, respons `429` dengan `Retry-After: 60`.
- Callback keluar bersifat at-least-once dengan retry 30 detik, 2 menit, 10 menit, 1 jam, dan 6 jam, lalu masuk dead letter.
- Kanal WhatsApp memakai protokol multi-device dan QR linked device, bukan Business API resmi. Kanal ini mendukung DM dan grup dengan policy `pairing`, `allowlist`, `open`, atau `disabled` (Sumber: https://docs.goclaw.sh/channels/whatsapp.md).

Risiko WhatsApp pribadi:

- Session bisa logout saat ponsel offline terlalu lama atau saat WhatsApp memperbarui protokol.
- Satu nomor hanya untuk satu instance.
- goclaw.org tidak mendukung grup, sedangkan nextlevelbuilder mendukung grup dengan policy sendiri.
- Automation masif berpotensi melanggar ketentuan WhatsApp dan berujung pemblokiran nomor.
- Tidak ada SLA dan tidak ada jaminan pengiriman.
- Jangan menaruh alur pembayaran atau konfirmasi pesanan yang kritikal di kanal ini.

### 6.5 Rekomendasi WhatsApp

- Sekarang: `wa.me` untuk pembeli dan Telegram untuk admin.
- Nanti: Cloud API hanya kalau ada minimal 50 sampai 100 pesanan per bulan dan admin sudah kewalahan, atau kalau butuh konfirmasi otomatis ke pembeli.
- GoClaw: karena owner memakai **nextlevelbuilder/goclaw**, `POST /v1/webhooks/message` bisa dipakai untuk mengirim ke channel WhatsApp yang sudah terhubung. Tetap pakai fallback Telegram, dan selesaikan dulu lisensi komersialnya. Jangan menjadikannya satu-satunya kanal untuk pembayaran kritikal.
- Jangan pernah menjadikan WhatsApp pribadi sebagai satu-satunya kanal notifikasi pembayaran.

## 7. Email

### 7.1 Kapan email masuk akal

- Struk atau ringkasan pesanan untuk pembeli yang memberi email.
- Notifikasi admin yang perlu arsip.
- Ringkasan harian.
- Bukan untuk urgent alert, karena email bisa delay beberapa detik sampai beberapa menit.

### 7.2 Perbandingan provider

| Provider | Gratis | Harga awal | Kelebihan | Kekurangan | Cocok untuk |
|---|---|---|---|---|---|
| Resend | 3.000 per bulan, 100 per hari | Pro 20 dolar per 50.000, overage 0,90 dolar per 1.000 | API sederhana, idempotency 24 jam | Volume gratis harian terbatas | Mulai cepat |
| Postmark | 100 per bulan | Basic 15 dolar per 10.000, Pro 16,50 dolar per 10.000 | Deliverability bagus | Mahal untuk volume besar | Transaksional serius |
| Mailgun | 100 per hari | Basic 15 dolar per 10.000, Foundation 35 dolar per 50.000, Scale 90 dolar per 100.000 | Fleksibel, banyak fitur | Konfigurasi lebih rumit | Volume menengah |
| Amazon SES | Tidak ada tier gratis tetap | 0,10 dolar per 1.000 outbound, paket Essentials 0,16 dolar per 1.000 | Paling murah di volume besar | Setup AWS rumit, sandbox belum terverifikasi | Tim dengan pengalaman AWS |
| Cloudflare Email Service | 3.000 per bulan dengan Workers Paid | 0,35 dolar per 1.000 setelah kuota | Satu tagihan dengan Cloudflare | Masih beta, wajib Cloudflare DNS | Situs yang sudah di Cloudflare |
| SendGrid | Belum terverifikasi | Belum terverifikasi | Belum terverifikasi | Halaman harga diarahkan ke Twilio | Tidak direkomendasikan tanpa verifikasi |

Sumber harga: https://resend.com/pricing, https://postmarkapp.com/pricing, https://www.mailgun.com/pricing/, https://aws.amazon.com/ses/pricing/, dan https://developers.cloudflare.com/email-service/.

Untuk idempotency Resend, lihat https://resend.com/docs/dashboard/emails/idempotency-keys.

### 7.3 Cloudflare Email Service

- Layanan Email Sending masih beta. Untuk mengirim ke alamat arbitrer, diperlukan paket Workers Paid (Sumber: https://developers.cloudflare.com/email-service/).
- Kuota 3.000 email per bulan termasuk, lalu 0,35 dolar per 1.000 (Sumber: https://developers.cloudflare.com/email-service/platform/pricing/).
- Pengiriman ke alamat tujuan terverifikasi di akun gratis di semua paket, termasuk Free, dan tidak memotong kuota.
- Email Routing untuk menerima email gratis dan tanpa biaya per email.
- Wajib memakai DNS Cloudflare. Onboarding menambahkan SPF, DKIM, DMARC, dan MX `cf-bounce` secara otomatis (Sumber: https://developers.cloudflare.com/email-service/concepts/deliverability/).
- Tersedia binding Workers, REST API, dan SMTP.
- Endpoint REST: `POST https://api.cloudflare.com/client/v4/accounts/{account_id}/email/sending/send`.
- Kelebihan: tidak perlu vendor email terpisah, tagihan menyatu, dan domain sudah di Cloudflare.
- Kekurangan: masih beta, terikat Cloudflare, dan belum tentu sematang Resend atau Postmark untuk deliverability.

### 7.4 Email Routing bukan Email Sending

- Email Routing menerima email ke alamat domain dan meneruskannya ke inbox. Layanan ini tidak bisa mengirim email keluar secara bebas (Sumber: https://developers.cloudflare.com/email-routing/).
- Untuk mengirim struk, butuh Email Sending atau provider lain.
- Jangan mengira Email Routing cukup untuk notifikasi keluar. Ini kesalahan konfigurasi yang umum.

### 7.5 Praktik email transaksional

- Gunakan `From` di domain sendiri, misalnya `pesanan@batikastina.com`, bukan alamat Gmail.
- SPF, DKIM, dan DMARC wajib (Sumber: https://developers.cloudflare.com/email-service/concepts/deliverability/).
- `Reply-To` diarahkan ke email admin.
- Idempotency key agar retry tidak mengirim struk ganda.
- Jangan kirim lampiran besar. Pakai tautan.
- Untuk transaksional, unsubscribe tidak wajib, tetapi tetap sediakan preferensi.
- Uji ke Gmail, Outlook, dan Yahoo sebelum produksi.
- Pantau bounce dan complaint. Kalau bounce tinggi, hentikan pengiriman dan bersihkan daftar.

### 7.6 Rekomendasi email

- Resend free untuk mulai, karena 3.000 per bulan dan API paling sederhana.
- Cloudflare Email Service kalau sudah Workers Paid dan ingin satu tagihan.
- Postmark kalau deliverability adalah prioritas dan volume sudah stabil.
- Jangan pakai SES untuk tim kecil tanpa pengalaman AWS.

## 8. Arsitektur di Cloudflare Pages

### 8.1 Prinsip

1. Checkout tidak menunggu notifikasi.
2. Event dicatat dulu, notifikasi belakangan.
3. Idempoten: satu event, satu notifikasi.
4. Gagal kirim tidak menggagalkan pesanan.
5. Admin bisa melihat event yang gagal.

### 8.2 Alur

```text
Browser
  └─ POST /api/pesan
       ├─ validasi payload dan Turnstile (opsional)
       ├─ cek idempotency di D1
       ├─ simpan event status=pending
       ├─ context.waitUntil(kirimTelegram(event))
       └─ 202 { id, status: "diterima" }

Telegram API
  └─ 200 ok atau 429 retry_after

Cron atau Queue
  └─ kirim ulang event pending, tandai sent atau gagal
```

### 8.3 Kenapa `waitUntil`, bukan `await`

- `await` membuat pembeli menunggu Telegram. Kalau Telegram lambat, checkout terasa lambat.
- `context.waitUntil` memberi waktu eksekusi setelah response tanpa menahan response.
- `waitUntil` bukan jaminan durable. Kalau isolate mati, pekerjaan bisa hilang. Untuk itu, Queue atau cron retry diperlukan (Sumber: https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil).
- Untuk notifikasi admin yang tidak kritikal, `waitUntil` cukup. Untuk pembayaran, Queue lebih aman.

### 8.4 Idempotensi

- Client mengirim `id` unik per keranjang.
- Server menyimpan `id` di D1 dengan constraint `UNIQUE`.
- Kalau `id` sudah ada, kembalikan `200` tanpa kirim ulang.
- Untuk webhook masuk, pakai `Idempotency-Key` atau hash payload.
- Simpan `event_id`, `channel`, `status`, `attempts`, `last_error`, `created_at`, dan `sent_at`.

### 8.5 Queue

- Producer binding bisa dipakai di Pages Functions. Consumer harus Worker terpisah (Sumber: https://developers.cloudflare.com/pages/functions/bindings/#queues).
- Default batch 10 pesan atau 5 detik. Maksimum 100 pesan atau 60 detik.
- `ack()` dan `retry()` eksplisit.
- Default 3 retry, lalu delete atau DLQ.
- Delay sampai 24 jam.
- `attempts` bisa dipakai untuk exponential backoff.
- Biaya: 1 juta operasi per bulan termasuk Workers Paid, lalu 0,40 dolar per juta. Free 10.000 operasi per hari. Retensi 24 jam di Free, 4 hari default di Paid, maksimal 14 hari untuk Paid (Sumber: https://developers.cloudflare.com/queues/platform/pricing/).

### 8.6 D1

- 10 GB per database di Paid, 500 MB di Free.
- Query maksimal 30 detik.
- Satu database bersifat single-threaded.
- 1.000 query per invocation di Paid, 50 di Free (Sumber: https://developers.cloudflare.com/d1/platform/limits/).
- Untuk event log volume kecil, D1 cukup. Jangan pakai D1 untuk antrean chat atau data yang berubah sangat cepat.

### 8.7 Sketsa `functions/api/pesan.js`

```js
// functions/api/pesan.js
const MAX_ITEM = 20;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

function valid(payload) {
  return (
    payload &&
    typeof payload.id === 'string' &&
    payload.id.length >= 8 &&
    Array.isArray(payload.items) &&
    payload.items.length > 0 &&
    payload.items.length <= MAX_ITEM &&
    payload.items.every(
      (item) =>
        typeof item.slug === 'string' &&
        Number.isInteger(item.qty) &&
        item.qty > 0 &&
        item.qty <= 10,
    )
  );
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

async function kirimTelegram(env, event) {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) return;

  const teks = [
    '<b>Minat pesanan</b>',
    `ID: ${escapeHtml(event.id)}`,
    `Item: ${event.items
      .map((item) => `${escapeHtml(item.slug)} x${item.qty}`)
      .join(', ')}`,
    `Total: Rp${escapeHtml(event.total)}`,
    `Waktu: ${escapeHtml(event.created_at)}`,
  ].join('\n');

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: teks,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`telegram ${res.status}: ${detail.slice(0, 200)}`);
  }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env.DB) return json({ error: 'DB_NOT_CONFIGURED' }, 500);

  let payload;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'INVALID_JSON' }, 400);
  }

  if (!valid(payload)) return json({ error: 'INVALID_PAYLOAD' }, 400);

  const now = new Date().toISOString();
  const event = {
    id: payload.id,
    items: payload.items,
    total: Number(payload.total) || 0,
    created_at: now,
  };

  try {
    await env.DB.prepare(
      `INSERT INTO events (id, payload, status, attempts, created_at)
       VALUES (?, ?, 'pending', 0, ?)`,
    )
      .bind(event.id, JSON.stringify(event), now)
      .run();
  } catch (err) {
    if (String(err).includes('UNIQUE')) {
      return json({ id: event.id, status: 'duplikat' }, 200);
    }
    return json({ error: 'DB_WRITE_FAILED' }, 500);
  }

  context.waitUntil(
    kirimTelegram(env, event).catch(async (err) => {
      await env.DB.prepare(
        `UPDATE events SET status = 'gagal', last_error = ? WHERE id = ?`,
      )
        .bind(String(err).slice(0, 500), event.id)
        .run();
    }),
  );

  return json({ id: event.id, status: 'diterima' }, 202);
}
```

Catatan kode:

- Jangan pernah mengirim `TELEGRAM_BOT_TOKEN` ke client.
- `total` pada sketsa masih memakai angka dari client. Di produksi, harga harus dihitung ulang di server dari katalog atau tabel harga, jangan percaya angka dari browser.
- `context.waitUntil` bersifat best effort. Tambahkan cron atau Queue untuk retry.
- Tambahkan Turnstile kalau endpoint bisa dipanggil siapa saja (Sumber: https://developers.cloudflare.com/turnstile/).
- Skema D1 minimum: `events(id TEXT PRIMARY KEY, payload TEXT, status TEXT, attempts INTEGER, last_error TEXT, created_at TEXT, sent_at TEXT)`.

### 8.8 Keamanan endpoint

- Rate limit per IP, misalnya 5 request per menit.
- Validasi ukuran body, maksimal 16 KB.
- Tolak `Content-Type` selain JSON.
- CORS hanya untuk domain sendiri.
- Turnstile untuk form publik.
- Jangan simpan nomor HP atau alamat penuh di log.
- Secret disimpan di dashboard Cloudflare, bukan di repo.
- Pisahkan nilai preview dan production.

### 8.9 Observability

- Log event ID, status, latency, dan error code.
- Alert kalau status `gagal` lebih dari 3 dalam 10 menit.
- Dashboard sederhana: jumlah minat per hari, jumlah gagal, dan waktu kirim terakhir.
- Retensi log 30 hari.
- Simpan versi payload untuk debugging, tetapi jangan simpan data pribadi yang tidak perlu.

### 8.10 Failure modes

| Kegagalan | Dampak | Mitigasi |
|---|---|---|
| Telegram down | Admin tidak menerima alert | Retry dengan backoff, fallback email |
| Token invalid | Semua kirim gagal | Cek `getMe`, rotasi token, alert |
| D1 penuh | Event baru tidak tercatat | Monitoring kuota, arsip lama, upgrade |
| Queue penuh | Pengiriman tertunda | Backoff, DLQ, alert |
| Email bounce | Pembeli tidak menerima struk | Pantau bounce, hentikan pengiriman |
| Sesi WhatsApp logout | Notifikasi WA gagal | Fallback Telegram, link ulang manual |

## 9. Perbandingan kanal

| Kanal | Biaya | Setup | Keandalan | Reach | Arah | Cocok untuk | Tidak cocok untuk |
|---|---|---|---|---|---|---|---|
| Telegram | Gratis | 15 menit | Tinggi | Admin | Outbound | Alert admin | Pembeli |
| wa.me | Gratis | Tidak ada | Tergantung pembeli | Pembeli | Inbound | Chat pembeli | Notifikasi otomatis |
| WhatsApp Business App | Gratis | 30 menit | Manual | Pembeli | Dua arah | Operasional toko | Notifikasi otomatis |
| Cloud API | Per pesan | 1 sampai 3 hari | Tinggi | Pembeli | Outbound | Konfirmasi dan resi | Volume kecil |
| Email | Gratis sampai murah | 1 jam | Tinggi, ada delay | Pembeli dan admin | Outbound | Struk dan arsip | Alert urgent |
| GoClaw goclaw.org | Self-hosted, biaya belum terverifikasi | 1 sampai 2 jam | Rendah | Admin | Outbound | Eksperimen | Produksi |
| GoClaw nextlevelbuilder | CC BY-NC 4.0, komersial perlu izin | 1 hari | Sedang | Admin | Outbound | Multi-kanal | Pembayaran kritikal |

## 10. Rekomendasi bertahap

### Fase 0: sekarang, tanpa biaya

- Pasang Telegram bot untuk admin.
- Pertahankan `wa.me` untuk pembeli.
- Jangan mengklaim "pesanan terkonfirmasi" pada event minat.
- Catat event secara manual kalau volume masih sangat kecil.

### Fase 1: 1 sampai 2 minggu

- Buat `functions/api/pesan.js`.
- Buat tabel `events` di D1.
- Terapkan idempotency.
- Kirim Telegram lewat `waitUntil`.
- Tambahkan cron retry harian.
- Tambahkan Turnstile kalau endpoint publik.
- Batasi rate limit per IP.

### Fase 2: 1 bulan

- Kirim struk email lewat Resend.
- Kirim ringkasan harian.
- Buat dashboard admin sederhana.
- Tambahkan monitoring kegagalan.

### Fase 3: setelah 50 sampai 100 pesanan per bulan

- Evaluasi Cloud API.
- Pindahkan pengiriman ke Queue dan Worker consumer.
- Ajukan template utility untuk konfirmasi dan resi.
- Kumpulkan opt-in pembeli.

### Fase 4: opsional

- GoClaw hanya kalau ada kebutuhan multi-channel dan owner paham risikonya.
- Jangan jadikan GoClaw satu-satunya kanal untuk pembayaran.

Biaya indikatif:

- Fase 0: 0 rupiah.
- Fase 1: 0 sampai 5 dolar per bulan untuk Workers Paid.
- Fase 2: 0 rupiah dengan Resend free, atau 20 dolar per bulan untuk Resend Pro.
- Fase 3: biaya per pesan WhatsApp ditambah 5 dolar per bulan Workers Paid.

## 11. Kontrak environment variable

| Nama | Isi | Dipakai di | Wajib | Catatan |
|---|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | Token dari BotFather | Functions | Ya | Secret, jangan pernah ke client |
| `TELEGRAM_CHAT_ID` | ID chat admin | Functions | Ya | Bisa berupa angka negatif untuk grup |
| `TELEGRAM_WEBHOOK_SECRET` | String acak | Functions | Hanya jika webhook | Cocokkan header `X-Telegram-Bot-Api-Secret-Token` |
| `NOTIF_EMAIL_TO` | Email admin | Functions | Fase 2 | Bisa berupa daftar dipisah koma |
| `RESEND_API_KEY` | API key Resend | Functions | Fase 2 | Secret |
| `EMAIL_FROM` | Alamat pengirim | Functions | Fase 2 | Harus domain terverifikasi |
| `CLOUDFLARE_ACCOUNT_ID` | ID akun Cloudflare | Functions | Jika Email Service | Bukan secret, tetapi jangan diekspos sembarangan |
| `CLOUDFLARE_EMAIL_API_TOKEN` | Token API email | Functions | Jika Email Service | Secret |
| `WHATSAPP_TOKEN` | Token Cloud API | Functions | Fase 3 | Secret |
| `WHATSAPP_PHONE_NUMBER_ID` | ID nomor Cloud API | Functions | Fase 3 | Bukan token |
| `WHATSAPP_VERIFY_TOKEN` | Token verifikasi webhook | Functions | Fase 3 | Secret |
| `WHATSAPP_APP_SECRET` | App secret Meta | Functions | Fase 3 | Secret |
| `GOCLAW_BASE_URL` | URL instance GoClaw | Functions | Opsional | Hanya untuk eksperimen |
| `GOCLAW_WEBHOOK_ID` | ID webhook GoClaw | Functions | Opsional | Untuk header `X-Webhook-Id` |
| `GOCLAW_WEBHOOK_SECRET` | Secret HMAC GoClaw | Functions | Opsional | Secret |
| `PUBLIC_WHATSAPP_NUMBER` | Nomor WA toko | Client | Ya jika dipindah dari hardcode | Boleh dilihat publik |
| `TURNSTILE_SECRET_KEY` | Secret Turnstile | Functions | Opsional | Secret |
| `PUBLIC_TURNSTILE_SITE_KEY` | Site key Turnstile | Client | Opsional | Boleh dilihat publik |

`DB` bukan environment variable, melainkan binding D1 yang dipasang di dashboard Pages. Binding ini yang dibaca sebagai `env.DB` di kode (Sumber: https://developers.cloudflare.com/pages/functions/bindings/#d1-databases).

Aturan:

- Prefix `PUBLIC_` hanya untuk nilai yang memang boleh dilihat browser.
- Jangan simpan secret di `astro.config.mjs` atau `src/`.
- `.dev.vars` untuk lokal, jangan commit.
- Rotasi token kalau pernah terekspos.
- Pisahkan nilai preview dan production di Cloudflare Pages (Sumber: https://developers.cloudflare.com/pages/configuration/environment-variables/).

## 12. Keputusan yang masih terbuka

1. **GoClaw nextlevelbuilder: sudah dikonfirmasi.** Yang perlu dicek berikutnya: apakah edisi yang terpasang Standard (bukan Lite), apakah `GOCLAW_ENCRYPTION_KEY` sudah diisi, dan apakah instance bisa diakses dari Cloudflare Pages. Lisensi CC BY-NC 4.0 juga perlu diselesaikan untuk pemakaian komersial Batik Astina.
2. Apakah notifikasi admin boleh masuk grup Telegram berisi staf, atau harus chat pribadi?
3. Apakah pembeli memberi nomor HP dan email? Dari mana data itu dikumpulkan?
4. Siapa yang menandai pesanan "dikonfirmasi" dan di mana statusnya disimpan?
5. Apakah perlu struk PDF atau cukup teks dan tautan?
6. Apakah akan migrasi ke Cloud API dalam 6 bulan?
7. Apakah domain email sudah dikelola Cloudflare?
8. Berapa lama log dan payload disimpan?
9. Apakah perlu notifikasi ke pembeli atau hanya admin?
10. Siapa yang bertanggung jawab kalau notifikasi gagal dan bagaimana eskalasinya?

Varian GoClaw sudah dikonfirmasi. Yang masih menentukan integrasi adalah edisi Standard/Lite, akses jaringan ke instance, dan lisensi komersial.

## 13. Sumber

**Repo**

- `src/scripts/keranjang.ts` untuk alur keranjang dan teks WhatsApp.
- `src/data/toko.ts` untuk `NOMOR_WA`.
- `functions/api/ongkir.js` dan `functions/api/area.js` untuk pola Pages Functions dan `context.env`.
- `astro.config.mjs` untuk konfirmasi output statis tanpa adapter.
- `package.json` untuk versi Astro dan dependensi.
- `src/data/katalog.json` untuk struktur katalog tanpa field stok.

**Telegram**

- [Bot API](https://core.telegram.org/bots/api) untuk `sendMessage`, `getUpdates`, `setWebhook`, dan batas teks.
- [Bot FAQ](https://core.telegram.org/bots/faq#broadcasting-to-users) untuk rate limit.

**WhatsApp**

- [WhatsApp Business App](https://business.whatsapp.com/products/business-app) untuk profil bisnis dan katalog manual.
- [Cloud API get started](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started) untuk setup aplikasi dan nomor.
- [Cloud API send messages](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages) untuk window 24 jam.
- [Message templates](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates) untuk kategori dan review.
- [WhatsApp pricing](https://developers.facebook.com/docs/whatsapp/pricing) untuk biaya per pesan dan perubahan 1 Oktober 2026.
- [Rate cards](https://developers.facebook.com/docs/whatsapp/pricing/rate-cards) untuk tarif per negara.
- [Cloud API webhooks](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks) untuk retry dan duplikasi.
- [FAQ wa.me](https://faq.whatsapp.com/5913398998672934) untuk format tautan.

**GoClaw**

- [goclaw.org WhatsApp](https://goclaw.org/docs/whatsapp/) untuk linked device dan batasan.
- [goclaw.org Telegram](https://goclaw.org/docs/telegram/) untuk kanal Telegram.
- [goclaw.org docs](https://goclaw.org/docs/) untuk gambaran runtime dan UI.
- [nextlevelbuilder/goclaw](https://github.com/nextlevelbuilder/goclaw) untuk lisensi dan arsitektur.
- [Webhook API](https://docs.goclaw.sh/advanced/webhooks.md) untuk `POST /v1/webhooks/message`, HMAC, dan retry.
- [Kanal WhatsApp nextlevelbuilder](https://docs.goclaw.sh/channels/whatsapp.md) untuk multi-device.
- [goclawai.com](https://goclawai.com/) untuk konfirmasi bahwa produk ini bukan produk notifikasi.

**Email**

- [Resend pricing](https://resend.com/pricing).
- [Resend idempotency keys](https://resend.com/docs/dashboard/emails/idempotency-keys).
- [Postmark pricing](https://postmarkapp.com/pricing).
- [Mailgun pricing](https://www.mailgun.com/pricing/).
- [Amazon SES pricing](https://aws.amazon.com/ses/pricing/).
- [Cloudflare Email Service](https://developers.cloudflare.com/email-service/).
- [Cloudflare Email Service pricing](https://developers.cloudflare.com/email-service/platform/pricing/).
- [Cloudflare Email deliverability](https://developers.cloudflare.com/email-service/concepts/deliverability/).
- [Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/).

**Cloudflare**

- [Pages Functions](https://developers.cloudflare.com/pages/functions/).
- [Pages Functions bindings](https://developers.cloudflare.com/pages/functions/bindings/).
- [Pages environment variables](https://developers.cloudflare.com/pages/configuration/environment-variables/).
- [Workers context waitUntil](https://developers.cloudflare.com/workers/runtime-apis/context/#waituntil).
- [Queues](https://developers.cloudflare.com/queues/).
- [Queues batching dan retries](https://developers.cloudflare.com/queues/configuration/batching-retries/).
- [Queues pricing](https://developers.cloudflare.com/queues/platform/pricing/).
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/).
- [Turnstile](https://developers.cloudflare.com/turnstile/).
- [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).

**Astro**

- [Environment variables](https://docs.astro.build/en/guides/environment-variables/).
- [Endpoints](https://docs.astro.build/en/guides/endpoints/).

---

*Laporan disusun 23 Oktober 2026 dari dokumentasi resmi dan pembacaan kode repo. Tidak ada pesan uji yang dikirim. Harga, kuota, dan kebijakan vendor dapat berubah. Angka yang ditandai belum terverifikasi harus dicek ulang sebelum produksi.*
