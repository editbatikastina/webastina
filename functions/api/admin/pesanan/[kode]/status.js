/**
 * POST /api/admin/pesanan/:kode/status
 *
 * Body: `{ aksi: 'kirim' | 'selesai' | 'batal', kurir?, resi?, catatan? }`.
 * Melengkapi transisi di docs/RESEARCH-2026-10-23-pembayaran.md 8.6:
 * - dibayar -> dikirim (kurir dan resi wajib)
 * - dikirim -> selesai
 * - menunggu_konfirmasi / menunggu_bayar / ditolak -> dibatalkan
 */
import { ambilPesanan, catatKejadian, kodeDari, wajibAdmin } from '../../../../_lib/admin.js';
import { galat, json, sekarangIso, teks } from '../../../../_lib/pesanan.js';

export async function onRequestPost(context) {
  const { request, params, env } = context;
  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const auth = await wajibAdmin(request, env);
  if (auth.respon) return auth.respon;

  let isi;
  try {
    isi = await request.json();
  } catch {
    return galat('INVALID_JSON', 'Body harus JSON.', 400);
  }

  const kode = kodeDari(params);
  const pesanan = await ambilPesanan(env.DB, kode);
  if (!pesanan) return galat('TIDAK_DITEMUKAN', 'Pesanan tidak ditemukan.', 404);

  const aksi = teks(isi?.aksi, 20).toLowerCase();
  const catatan = teks(isi?.catatan, 300);
  const sekarang = sekarangIso();

  if (aksi === 'kirim') {
    if (pesanan.status !== 'dibayar') {
      return galat('STATUS_TIDAK_COCOK', `Status sekarang ${pesanan.status}.`, 409);
    }
    const kurir = teks(isi?.kurir, 40);
    const resi = teks(isi?.resi, 60);
    if (kurir.length < 2) return galat('KURIR_WAJIB', 'Nama kurir wajib diisi.', 400);
    if (resi.length < 4) return galat('RESI_WAJIB', 'Nomor resi wajib diisi.', 400);

    await env.DB.prepare(
      `UPDATE pesanan SET status = 'dikirim', kurir = ?, resi = ?, updated_at = ? WHERE id = ? AND status = 'dibayar'`,
    )
      .bind(kurir, resi, sekarang, pesanan.id)
      .run();

    await catatKejadian(env.DB, pesanan.id, 'dibayar', 'dikirim', auth.email, `${kurir} ${resi}. ${catatan}`.trim());
    return json({ kode, status: 'dikirim', kurir, resi });
  }

  if (aksi === 'selesai') {
    if (pesanan.status !== 'dikirim') {
      return galat('STATUS_TIDAK_COCOK', `Status sekarang ${pesanan.status}.`, 409);
    }
    await env.DB.prepare(
      `UPDATE pesanan SET status = 'selesai', updated_at = ? WHERE id = ? AND status = 'dikirim'`,
    )
      .bind(sekarang, pesanan.id)
      .run();
    await catatKejadian(env.DB, pesanan.id, 'dikirim', 'selesai', auth.email, catatan || 'Barang diterima.');
    return json({ kode, status: 'selesai' });
  }

  if (aksi === 'batal') {
    if (!['menunggu_konfirmasi', 'menunggu_bayar', 'ditolak'].includes(pesanan.status)) {
      return galat('STATUS_TIDAK_COCOK', `Pesanan berstatus ${pesanan.status} tidak bisa dibatalkan.`, 409);
    }
    await env.DB.prepare(
      `UPDATE pesanan SET status = 'dibatalkan', total_aktif = NULL, updated_at = ? WHERE id = ?`,
    )
      .bind(sekarang, pesanan.id)
      .run();
    await catatKejadian(env.DB, pesanan.id, pesanan.status, 'dibatalkan', auth.email, catatan || 'Dibatalkan admin.');
    return json({ kode, status: 'dibatalkan' });
  }

  return galat('AKSI_TIDAK_DIKENAL', 'Gunakan aksi "kirim", "selesai", atau "batal".', 400);
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  return onRequestPost(context);
}
