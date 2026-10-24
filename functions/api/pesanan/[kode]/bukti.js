/**
 * POST /api/pesanan/:kode/bukti: pelanggan menandai sudah membayar.
 *
 * Endpoint ini hanya menyimpan metadata bukti (metode, nama pengirim, nominal,
 * waktu, catatan). Gambar bukti tetap dikirim lewat WhatsApp, karena D1 bukan
 * tempat menyimpan gambar.
 *
 * Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 8.4 dan 8.6.
 */
import {
  MAKS_BODY_BYTE,
  ambilToken,
  galat,
  hashToken,
  json,
  sekarangIso,
  samaPersis,
  teks,
} from '../../../_lib/pesanan.js';

const METODE = new Set(['qris', 'transfer', 'ewallet']);
const NOMOR_WA_DEFAULT = '6285183331500';

const TIDAK_DITEMUKAN = () =>
  galat('TIDAK_DITEMUKAN', 'Pesanan tidak ditemukan. Periksa tautan Anda.', 404);

function tautanWa(env, pesanan) {
  const nomor = teks(env?.WHATSAPP_NUMBER, 20) || NOMOR_WA_DEFAULT;
  const isi = [
    `Halo Batik Astina, saya sudah bayar untuk pesanan ${pesanan.kode}.`,
    `Total: Rp${new Intl.NumberFormat('id-ID').format(pesanan.total)}`,
    'Bukti bayar saya kirim di chat ini.',
  ].join('\n');
  return `https://wa.me/${nomor}?text=${encodeURIComponent(isi)}`;
}

export async function onRequestPost(context) {
  const { request, params, env } = context;

  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const secret = teks(env?.ORDER_TOKEN_SECRET, 200);
  if (secret.length < 32) {
    return galat('TOKEN_SECRET_NOT_CONFIGURED', 'Kunci token pesanan belum disiapkan.', 503);
  }

  const kode = teks(params?.kode, 40).toUpperCase();
  const token = ambilToken(request);
  if (!kode || !token) return TIDAK_DITEMUKAN();

  const mentah = await request.text();
  if (new TextEncoder().encode(mentah).byteLength > MAKS_BODY_BYTE) {
    return galat('BODY_TOO_LARGE', 'Data bukti terlalu besar.', 413);
  }

  let isi;
  try {
    isi = JSON.parse(mentah);
  } catch {
    return galat('INVALID_JSON', 'Data bukti tidak bisa dibaca.', 400);
  }

  const pesanan = await env.DB.prepare('SELECT * FROM pesanan WHERE kode = ?')
    .bind(kode)
    .first();
  if (!pesanan) return TIDAK_DITEMUKAN();

  const hash = await hashToken(secret, token);
  if (!samaPersis(hash, pesanan.token_hash)) return TIDAK_DITEMUKAN();

  if (pesanan.status !== 'menunggu_bayar') {
    return galat(
      'STATUS_TIDAK_COCOK',
      'Pesanan belum siap dibayar atau bukti sudah dikirim.',
      409,
    );
  }

  const metode = teks(isi?.metode, 20).toLowerCase();
  const namaPengirim = teks(isi?.namaPengirim, 80);
  const nominal = Math.trunc(Number(isi?.nominal));
  const waktu = teks(isi?.waktu, 40);
  const catatan = teks(isi?.catatan, 300);

  if (!METODE.has(metode)) return galat('INVALID_METHOD', 'Pilih metode pembayaran.', 400);
  if (namaPengirim.length < 2) return galat('INVALID_NAME', 'Nama pengirim wajib diisi.', 400);
  if (!Number.isFinite(nominal) || nominal < 1 || nominal > 10_000_000) {
    return galat('INVALID_AMOUNT', 'Nominal pembayaran tidak valid.', 400);
  }
  if (waktu && Number.isNaN(Date.parse(waktu))) {
    return galat('INVALID_TIME', 'Waktu pembayaran tidak valid.', 400);
  }

  const sekarang = sekarangIso();
  const bukti = { metode, namaPengirim, nominal, waktu: waktu || null, catatan: catatan || null };

  await env.DB.batch([
    env.DB.prepare(
      `UPDATE pesanan
          SET status = 'menunggu_verifikasi', metode = ?, bukti_json = ?, updated_at = ?
        WHERE id = ? AND status = 'menunggu_bayar'`,
    ).bind(metode, JSON.stringify(bukti), sekarang, pesanan.id),
    env.DB.prepare(
      `INSERT INTO pesanan_kejadian
        (pesanan_id, dari_status, ke_status, aktor, catatan, created_at)
       VALUES (?, 'menunggu_bayar', 'menunggu_verifikasi', 'pelanggan', ?, ?)`,
    ).bind(pesanan.id, `Bukti ${metode}, nominal Rp${nominal}.`, sekarang),
  ]);

  return json({
    status: 'menunggu_verifikasi',
    nominalSesuai: nominal === pesanan.total,
    total: pesanan.total,
    waUrl: tautanWa(env, pesanan),
  });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') {
    return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  }
  return onRequestPost(context);
}
