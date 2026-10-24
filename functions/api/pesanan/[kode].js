/**
 * GET /api/pesanan/:kode: status pesanan.
 *
 * Token wajib (Authorization: Bearer). Kode tidak ditemukan dan token salah
 * sama-sama dijawab 404 supaya kode pesanan tidak bisa ditebak.
 * Pesanan yang lewat `expires_at` ditandai kedaluwarsa saat dibaca (lazy
 * expiry), karena Pages Functions tidak punya cron.
 *
 * Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 8.4, 8.7, 8.8.
 */
import {
  ambilToken,
  galat,
  hashToken,
  instruksiBayar,
  json,
  sekarangIso,
  sudahKedaluwarsa,
  samaPersis,
  teks,
} from '../../_lib/pesanan.js';

const TIDAK_DITEMUKAN = () =>
  galat('TIDAK_DITEMUKAN', 'Pesanan tidak ditemukan. Periksa tautan Anda.', 404);

async function tandaiKedaluwarsa(env, pesanan, sekarang) {
  await env.DB.batch([
    env.DB.prepare(
      `UPDATE pesanan
          SET status = 'kedaluwarsa', total_aktif = NULL, updated_at = ?
        WHERE id = ? AND status IN ('menunggu_konfirmasi','menunggu_bayar')`,
    ).bind(sekarang, pesanan.id),
    env.DB.prepare(
      `INSERT INTO pesanan_kejadian
        (pesanan_id, dari_status, ke_status, aktor, catatan, created_at)
       VALUES (?, ?, 'kedaluwarsa', 'sistem', 'Melewati batas waktu pembayaran.', ?)`,
    ).bind(pesanan.id, pesanan.status, sekarang),
  ]);

  return { ...pesanan, status: 'kedaluwarsa', total_aktif: null };
}

export async function onRequestGet(context) {
  const { request, params, env } = context;

  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const secret = teks(env?.ORDER_TOKEN_SECRET, 200);
  if (secret.length < 32) {
    return galat('TOKEN_SECRET_NOT_CONFIGURED', 'Kunci token pesanan belum disiapkan.', 503);
  }

  const kode = teks(params?.kode, 40).toUpperCase();
  const token = ambilToken(request);
  if (!kode || !token) return TIDAK_DITEMUKAN();

  const pesanan = await env.DB.prepare('SELECT * FROM pesanan WHERE kode = ?')
    .bind(kode)
    .first();

  if (!pesanan) return TIDAK_DITEMUKAN();

  const hash = await hashToken(secret, token);
  if (!samaPersis(hash, pesanan.token_hash)) return TIDAK_DITEMUKAN();

  const sekarang = sekarangIso();
  const aktif = pesanan.status === 'menunggu_konfirmasi' || pesanan.status === 'menunggu_bayar';
  const hasil = aktif && sudahKedaluwarsa(pesanan.expires_at)
    ? await tandaiKedaluwarsa(env, pesanan, sekarang)
    : pesanan;

  const [items, kejadian] = await env.DB.batch([
    env.DB.prepare(
      `SELECT slug, warna, qty, harga_satuan AS harga, nama_snapshot AS nama
         FROM pesanan_item WHERE pesanan_id = ? ORDER BY id`,
    ).bind(pesanan.id),
    env.DB.prepare(
      `SELECT dari_status AS dari, ke_status AS ke, aktor, catatan, created_at AS pada
         FROM pesanan_kejadian WHERE pesanan_id = ? ORDER BY id`,
    ).bind(pesanan.id),
  ]);

  return json({
    kode: hasil.kode,
    status: hasil.status,
    subtotal: hasil.subtotal,
    ongkir: hasil.ongkir,
    kodeUnik: hasil.kode_unik,
    total: hasil.total,
    items: items.results ?? [],
    pembeli: { nama: hasil.nama, wa: hasil.wa, alamat: hasil.alamat, zona: hasil.zona },
    catatan: hasil.catatan,
    metode: hasil.metode,
    kurir: hasil.kurir,
    resi: hasil.resi,
    instruksi: instruksiBayar(env),
    timeline: kejadian.results ?? [],
    expiresAt: hasil.expires_at,
    dibuatPada: hasil.created_at,
  });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'GET') {
    return galat('METHOD_NOT_ALLOWED', 'Gunakan GET.', 405);
  }
  return onRequestGet(context);
}
