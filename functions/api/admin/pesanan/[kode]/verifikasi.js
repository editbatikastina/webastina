/**
 * POST /api/admin/pesanan/:kode/verifikasi
 *
 * Body: `{ aksi: 'terima' | 'tolak', catatan?: string }`.
 * Hanya dari status `menunggu_verifikasi`. Penolakan wajib beralasan.
 * Verifikasi dilakukan di aplikasi bank/PJP, bukan dari screenshot.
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
  if (pesanan.status !== 'menunggu_verifikasi') {
    return galat('STATUS_TIDAK_COCOK', `Status sekarang ${pesanan.status}.`, 409);
  }

  const aksi = teks(isi?.aksi, 10).toLowerCase();
  const catatan = teks(isi?.catatan, 300);
  const sekarang = sekarangIso();

  if (aksi === 'terima') {
    await env.DB.prepare(
      `UPDATE pesanan
          SET status = 'dibayar', total_aktif = NULL, verified_at = ?, verified_by = ?, updated_at = ?
        WHERE id = ? AND status = 'menunggu_verifikasi'`,
    )
      .bind(sekarang, auth.email, sekarang, pesanan.id)
      .run();

    await catatKejadian(env.DB, pesanan.id, 'menunggu_verifikasi', 'dibayar', auth.email, catatan || 'Dana cocok.');
    return json({ kode, status: 'dibayar' });
  }

  if (aksi === 'tolak') {
    if (catatan.length < 5) {
      return galat('CATATAN_WAJIB', 'Tulis alasan penolakan minimal 5 karakter.', 400);
    }

    // `total_aktif` dipertahankan supaya pesanan yang dibuka kembali tidak
    // bentrok dengan pesanan lain pada total yang sama.
    await env.DB.prepare(
      `UPDATE pesanan SET status = 'ditolak', updated_at = ? WHERE id = ? AND status = 'menunggu_verifikasi'`,
    )
      .bind(sekarang, pesanan.id)
      .run();

    await catatKejadian(env.DB, pesanan.id, 'menunggu_verifikasi', 'ditolak', auth.email, catatan);
    return json({ kode, status: 'ditolak' });
  }

  return galat('AKSI_TIDAK_DIKENAL', 'Gunakan aksi "terima" atau "tolak".', 400);
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  return onRequestPost(context);
}
