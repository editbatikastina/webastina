/**
 * POST /api/admin/pesanan/:kode/konfirmasi
 *
 * Body: `{ ongkirFinal?: number, catatan?: string }`.
 * Mengubah status `menunggu_konfirmasi` menjadi `menunggu_bayar`, dengan
 * ongkir final dan total yang dihitung ulang di server. `total_aktif` tetap
 * unik; kalau bentrok, kode unik dipilih ulang.
 */
import { ambilPesanan, catatKejadian, kodeDari, wajibAdmin } from '../../../../_lib/admin.js';
import { galat, json, sekarangIso, teks } from '../../../../_lib/pesanan.js';

const MAKS_PERCOBAAN = 8;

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
  if (pesanan.status !== 'menunggu_konfirmasi') {
    return galat('STATUS_TIDAK_COCOK', `Status sekarang ${pesanan.status}.`, 409);
  }

  const ongkirFinal = Math.trunc(Number(isi?.ongkirFinal));
  if (!Number.isFinite(ongkirFinal) || ongkirFinal < 0 || ongkirFinal > 1_000_000) {
    return galat('INVALID_SHIPPING', 'Ongkir final tidak valid.', 400);
  }
  const catatan = teks(isi?.catatan, 300);
  const sekarang = sekarangIso();

  let kodeUnik = pesanan.kode_unik;
  let total = 0;
  let tersimpan = false;

  for (let percobaan = 0; percobaan < MAKS_PERCOBAAN && !tersimpan; percobaan += 1) {
    total = pesanan.subtotal + ongkirFinal + kodeUnik;
    try {
      await env.DB.prepare(
        `UPDATE pesanan
            SET status = 'menunggu_bayar', ongkir = ?, kode_unik = ?, total = ?,
                total_aktif = ?, updated_at = ?
          WHERE id = ? AND status = 'menunggu_konfirmasi'`,
      )
        .bind(ongkirFinal, kodeUnik, total, total, sekarang, pesanan.id)
        .run();
      tersimpan = true;
    } catch (err) {
      const pesan = String(err?.message ?? err);
      if (!pesan.includes('total_aktif')) {
        return galat('DB_WRITE_FAILED', 'Konfirmasi gagal disimpan.', 503);
      }
      kodeUnik = 1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 999);
    }
  }

  if (!tersimpan) return galat('TOTAL_PENUH', 'Tidak ada kode unik tersedia. Tutup pesanan lama.', 503);

  await catatKejadian(
    env.DB,
    pesanan.id,
    'menunggu_konfirmasi',
    'menunggu_bayar',
    auth.email,
    catatan || `Ongkir final Rp${ongkirFinal}.`,
  );

  return json({ kode, status: 'menunggu_bayar', ongkir: ongkirFinal, kodeUnik, total });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'POST') return galat('METHOD_NOT_ALLOWED', 'Gunakan POST.', 405);
  return onRequestPost(context);
}
