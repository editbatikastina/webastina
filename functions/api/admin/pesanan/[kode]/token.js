/**
 * POST /api/admin/pesanan/:kode/token
 *
 * Membuat token baru dan mengembalikannya sekali. Dipakai kalau respons
 * pembuatan pesanan terputus dan pelanggan tidak menerima tautan status.
 * Admin mengirim tautan baru lewat WhatsApp.
 */
import { ambilPesanan, catatKejadian, kodeDari, wajibAdmin } from '../../../../_lib/admin.js';
import { detikTtl, galat, hashToken, json, sekarangIso, teks, tokenBaru } from '../../../../_lib/pesanan.js';

export async function onRequestPost(context) {
  const { request, params, env } = context;
  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const auth = await wajibAdmin(request, env);
  if (auth.respon) return auth.respon;

  const secret = teks(env?.ORDER_TOKEN_SECRET, 200);
  if (secret.length < 32) return galat('TOKEN_SECRET_NOT_CONFIGURED', 'Kunci token belum disiapkan.', 503);

  const kode = kodeDari(params);
  const pesanan = await ambilPesanan(env.DB, kode);
  if (!pesanan) return galat('TIDAK_DITEMUKAN', 'Pesanan tidak ditemukan.', 404);

  const token = tokenBaru();
  const sekarang = sekarangIso();
  const expiresAt = new Date(Date.now() + detikTtl(env) * 1000).toISOString();

  // Pesanan yang belum dibayar ikut diperpanjang; yang sudah dibayar hanya
  // diganti tokennya tanpa mengubah status.
  const perpanjang = ['menunggu_konfirmasi', 'menunggu_bayar'].includes(pesanan.status);

  await env.DB.prepare(
    `UPDATE pesanan SET token_hash = ?, expires_at = ?, updated_at = ? WHERE id = ?`,
  )
    .bind(await hashToken(secret, token), perpanjang ? expiresAt : pesanan.expires_at, sekarang, pesanan.id)
    .run();

  await catatKejadian(env.DB, pesanan.id, pesanan.status, pesanan.status, auth.email, 'Token status direset.');

  return json({ kode, token, expiresAt: perpanjang ? expiresAt : pesanan.expires_at });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  return onRequestPost(context);
}
