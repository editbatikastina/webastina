/**
 * POST /api/pesanan: membuat pesanan baru.
 *
 * Harga, berat, dan ongkir dihitung ulang di server. Browser hanya mengirim
 * slug, warna, dan qty. Token pesanan dikembalikan sekali di body respons;
 * gambar bukti bayar tetap dikirim lewat WhatsApp.
 *
 * Env: lihat `functions/_lib/pesanan.js`.
 * Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 8.4 dan 8.7.
 */
import {
  MAKS_BODY_BYTE,
  STATUS,
  detikTtl,
  galat,
  hashToken,
  instruksiBayar,
  json,
  kodePesanan,
  kodeUnikAcak,
  kirimTelegram,
  sekarangIso,
  teks,
  tokenBaru,
  validasiItem,
  validasiPembeli,
  verifikasiTurnstile,
} from '../_lib/pesanan.js';

const MAKS_PERCOBAAN = 8;

const idempotensi = (request) => {
  const nilai = teks(request.headers.get('idempotency-key'), 100);
  return nilai.length >= 8 ? nilai : null;
};

const pesanUnik = (err) => String(err?.message ?? err);

export async function onRequestPost(context) {
  const { request, env } = context;

  const tipe = (request.headers.get('content-type') ?? '').toLowerCase();
  if (!tipe.includes('application/json')) {
    return galat('INVALID_CONTENT_TYPE', 'Gunakan application/json.', 415);
  }

  const mentah = await request.text();
  if (new TextEncoder().encode(mentah).byteLength > MAKS_BODY_BYTE) {
    return galat('BODY_TOO_LARGE', 'Data pesanan terlalu besar.', 413);
  }

  let isi;
  try {
    isi = JSON.parse(mentah);
  } catch {
    return galat('INVALID_JSON', 'Data pesanan tidak bisa dibaca.', 400);
  }

  if (!env?.DB) {
    return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);
  }

  const secret = teks(env?.ORDER_TOKEN_SECRET, 200);
  if (secret.length < 32) {
    return galat('TOKEN_SECRET_NOT_CONFIGURED', 'Kunci token pesanan belum disiapkan.', 503);
  }

  const ip = request.headers.get('cf-connecting-ip') ?? undefined;
  const lolosTurnstile = await verifikasiTurnstile(env, isi?.turnstileToken, ip);
  if (!lolosTurnstile) {
    return galat('TURNSTILE_FAILED', 'Verifikasi keamanan gagal. Coba lagi.', 403);
  }

  const item = validasiItem(isi?.items);
  if (item.galat) return galat('INVALID_ITEMS', item.galat, 400);

  const pembeli = validasiPembeli(isi?.pembeli);
  if (pembeli.galat) return galat('INVALID_BUYER', pembeli.galat[0], 400);

  const { nama, wa, alamat, zona, catatan } = pembeli.pembeli;
  const { baris, subtotal, beratKg } = item;

  // Zona perkiraan sudah dihapus. Ongkir dicatat 0 dulu; admin mengisi tarif
  // kurir final sebelum pelanggan membayar (docs/RESEARCH-2026-10-23-pembayaran.md 2.3).
  // Ongkir boleh dibawa dari pilihan kurir di keranjang sebagai perkiraan.
  // Admin tetap mengisi tarif final sebelum pelanggan membayar.
  void beratKg;
  const kirimanOngkir = isi?.ongkir && typeof isi.ongkir === 'object' ? isi.ongkir : null;
  const hargaOngkir = Number(kirimanOngkir?.price);
  const ongkir = Number.isInteger(hargaOngkir) && hargaOngkir >= 0 && hargaOngkir <= 2_000_000 ? hargaOngkir : 0;
  const kurirPilihan = ongkir > 0 ? teks(kirimanOngkir?.label, 80) : '';
  const zonaSimpan = (ongkir > 0 ? teks(kirimanOngkir?.area, 200) : '') || zona || 'kurir';

  const kunciIdempotensi = idempotensi(request);
  const sekarang = sekarangIso();
  const expiresAt = new Date(Date.now() + detikTtl(env) * 1000).toISOString();

  let kode = '';
  let token = '';
  let kodeUnik = 0;
  let total = 0;
  let tersimpan = false;

  for (let percobaan = 0; percobaan < MAKS_PERCOBAAN && !tersimpan; percobaan += 1) {
    kode = kodePesanan();
    token = tokenBaru();
    kodeUnik = kodeUnikAcak();
    total = subtotal + ongkir + kodeUnik;

    try {
      await env.DB.prepare(
        `INSERT INTO pesanan
          (kode, token_hash, status, nama, wa, alamat, zona, kurir, catatan,
           subtotal, ongkir, kode_unik, total, total_aktif,
           expires_at, created_at, updated_at, idempotency_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
        .bind(
          kode,
          await hashToken(secret, token),
          STATUS[0],
          nama,
          wa,
          alamat,
          zonaSimpan,
          kurirPilihan || null,
          catatan || null,
          subtotal,
          ongkir,
          kodeUnik,
          total,
          total,
          expiresAt,
          sekarang,
          sekarang,
          kunciIdempotensi,
        )
        .run();
      tersimpan = true;
    } catch (err) {
      const pesan = pesanUnik(err);
      if (pesan.includes('idempotency_key')) {
        return galat('DUPLIKAT', 'Pesanan ini sudah tercatat. Hubungi WhatsApp untuk tautan status.', 409);
      }
      if (!pesan.includes('UNIQUE')) {
        return galat('DB_WRITE_FAILED', 'Pesanan gagal disimpan. Coba lagi.', 503);
      }
      // Bentrok kode atau total_aktif: ulangi dengan kode dan kode unik baru.
    }
  }

  if (!tersimpan) {
    return galat('KODE_PENUH', 'Pesanan gagal dibuat. Coba lagi beberapa saat.', 503);
  }

  try {
    await env.DB.batch([
      ...baris.map((b) =>
        env.DB.prepare(
          `INSERT INTO pesanan_item
            (pesanan_id, slug, warna, qty, harga_satuan, nama_snapshot)
           VALUES ((SELECT id FROM pesanan WHERE kode = ?), ?, ?, ?, ?, ?)`,
        ).bind(kode, b.slug, b.warna, b.qty, b.harga, b.nama),
      ),
      env.DB.prepare(
        `INSERT INTO pesanan_kejadian
          (pesanan_id, dari_status, ke_status, aktor, catatan, created_at)
         VALUES ((SELECT id FROM pesanan WHERE kode = ?), NULL, ?, 'pelanggan', ?, ?)`,
      ).bind(kode, STATUS[0], 'Pesanan dibuat dari halaman checkout.', sekarang),
    ]);
  } catch {
    // Baris pesanan sudah ada; item gagal ditulis. Hapus supaya tidak ada
    // pesanan setengah jadi yang bisa dikonfirmasi admin.
    await env.DB.prepare('DELETE FROM pesanan WHERE kode = ?').bind(kode).run().catch(() => {});
    return galat('DB_WRITE_FAILED', 'Pesanan gagal disimpan. Coba lagi.', 503);
  }

  context.waitUntil(
    kirimTelegram(env, {
      kode,
      nama,
      wa,
      alamat,
      catatan,
      subtotal,
      ongkir,
      kodeUnik,
      total,
      items: baris,
    }).catch((err) => console.error('telegram gagal', String(err).slice(0, 300))),
  );

  return json(
    {
      kode,
      token,
      status: STATUS[0],
      subtotal,
      ongkir,
      kodeUnik,
      total,
      instruksi: instruksiBayar(env),
      expiresAt,
    },
    201,
  );
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') {
    return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  }
  return onRequestPost(context);
}
