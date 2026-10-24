/**
 * GET /api/admin/pesanan/:kode: detail satu pesanan untuk panel admin.
 *
 * Berbeda dengan `/api/pesanan/:kode` yang memakai token pelanggan, endpoint
 * ini diautentikasi lewat `wajibAdmin` (Access JWT atau ADMIN_TOKEN) dan
 * mengembalikan data internal: item, metadata bukti, dan riwayat kejadian.
 */
import { ambilPesanan, kodeDari, wajibAdmin } from '../../../_lib/admin.js';
import { galat, json } from '../../../_lib/pesanan.js';

/** `bukti_json` disimpan sebagai teks; rusak = null, bukan 500. */
function bacaBukti(mentah) {
  if (typeof mentah !== 'string' || mentah.length === 0) return null;
  try {
    const isi = JSON.parse(mentah);
    return isi && typeof isi === 'object' ? isi : null;
  } catch {
    return null;
  }
}

export async function onRequestGet(context) {
  const { request, params, env } = context;
  if (!env?.DB) return galat('DB_NOT_CONFIGURED', 'Buku pesanan belum disiapkan.', 503);

  const auth = await wajibAdmin(request, env);
  if (auth.respon) return auth.respon;

  const kode = kodeDari(params);
  const pesanan = await ambilPesanan(env.DB, kode);
  if (!pesanan) return galat('TIDAK_DITEMUKAN', 'Pesanan tidak ditemukan.', 404);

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
    pesanan: {
      kode: pesanan.kode,
      status: pesanan.status,
      nama: pesanan.nama,
      wa: pesanan.wa,
      alamat: pesanan.alamat,
      zona: pesanan.zona,
      catatan: pesanan.catatan,
      subtotal: pesanan.subtotal,
      ongkir: pesanan.ongkir,
      kodeUnik: pesanan.kode_unik,
      total: pesanan.total,
      metode: pesanan.metode,
      bukti: bacaBukti(pesanan.bukti_json),
      kurir: pesanan.kurir,
      resi: pesanan.resi,
      expiresAt: pesanan.expires_at,
      dibuatPada: pesanan.created_at,
      diperbaruiPada: pesanan.updated_at,
      diverifikasiPada: pesanan.verified_at,
      diverifikasiOleh: pesanan.verified_by,
    },
    items: items.results ?? [],
    timeline: kejadian.results ?? [],
  });
}

export async function onRequest(context) {
  if (context.request.method === 'OPTIONS') return new Response(null, { status: 204 });
  if (context.request.method !== 'GET') return galat('METHOD_NOT_ALLOWED', 'Gunakan GET.', 405);
  return onRequestGet(context);
}
