/**
 * POST /api/admin/sweep: menandai pesanan yang lewat `expires_at` sebagai
 * kedaluwarsa. Lazy expiry di GET tetap sumber kebenaran; sweep hanya
 * menangkap pesanan yang tidak pernah dibuka lagi.
 *
 * Pages Functions tidak punya cron trigger. Panggil manual dari admin atau
 * GitHub Actions terjadwal dengan `Authorization: Bearer <ADMIN_TOKEN>`.
 *
 * Catatan: `menunggu_verifikasi` tidak pernah di-sweep otomatis. Pelanggan
 * sudah membayar; admin harus menerima atau menolak dengan alasan.
 */
import { wajibAdmin } from '../../_lib/admin.js';
import { galat, json, sekarangIso } from '../../_lib/pesanan.js';

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const auth = await wajibAdmin(request, env);
  if (auth.respon) return auth.respon;

  const sekarang = sekarangIso();
  const kueri = env.DB.prepare(
    `UPDATE pesanan
        SET status = 'kedaluwarsa', total_aktif = NULL, updated_at = ?
      WHERE status IN ('menunggu_konfirmasi','menunggu_bayar')
        AND expires_at <= ?
      RETURNING id, kode, status`,
  ).bind(sekarang, sekarang);

  const { results } = await kueri.all();
  const baris = results ?? [];

  if (baris.length > 0) {
    await env.DB.batch(
      baris.map((p) =>
        env.DB.prepare(
          `INSERT INTO pesanan_kejadian
            (pesanan_id, dari_status, ke_status, aktor, catatan, created_at)
           VALUES (?, NULL, 'kedaluwarsa', ?, 'Sweep kedaluwarsa.', ?)`,
        ).bind(p.id, auth.email, sekarang),
      ),
    );
  }

  return json({ jumlah: baris.length, kode: baris.map((p) => p.kode) });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  return onRequestPost(context);
}
