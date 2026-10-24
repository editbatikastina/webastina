/**
 * GET /api/admin/pesanan: antrean pesanan untuk admin.
 *
 * Query: `?status=menunggu_verifikasi&limit=50`.
 * Wajib lolos `wajibAdmin` (Access JWT atau ADMIN_TOKEN).
 */
import { wajibAdmin } from '../../_lib/admin.js';
import { STATUS, galat, json, teks } from '../../_lib/pesanan.js';

const KOLOM = `kode, status, nama, wa, alamat, zona, subtotal, ongkir,
               kode_unik, total, metode, kurir, resi, expires_at, created_at, updated_at`;

export async function onRequestGet(context) {
  const { request, env } = context;
  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const auth = await wajibAdmin(request, env);
  if (auth.respon) return auth.respon;

  const url = new URL(request.url);
  const status = teks(url.searchParams.get('status'), 32);
  const limit = Math.min(200, Math.max(1, Math.trunc(Number(url.searchParams.get('limit')) || 50)));

  const kueri =
    status && STATUS.includes(status)
      ? env.DB.prepare(`SELECT ${KOLOM} FROM pesanan WHERE status = ? ORDER BY created_at DESC LIMIT ?`).bind(status, limit)
      : env.DB.prepare(`SELECT ${KOLOM} FROM pesanan ORDER BY created_at DESC LIMIT ?`).bind(limit);

  const { results } = await kueri.all();
  return json({ pesanan: results ?? [], jumlah: (results ?? []).length });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'GET') return galat('METHOD_NOT_ALLOWED', 'Gunakan GET.', 405);
  return onRequestGet(context);
}
