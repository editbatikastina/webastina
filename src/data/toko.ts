/**
 * Konfigurasi tingkat toko (bukan produk).
 *
 * NOMOR_WA sengaja kosong sampai nomor asli toko tersedia. Jangan memakai
 * nomor placeholder: tautan WhatsApp yang mati lebih buruk daripada status
 * "belum tersedia". Isi dengan format internasional tanpa tanda `+` dan
 * tanpa spasi, contoh: `6281234567890`.
 */
export const NOMOR_WA = '';

export const WA_TERSEDIA = NOMOR_WA.length > 0;

export const WA_CATATAN =
  'Nomor WhatsApp toko belum tersedia. Sementara ini, pembelian lewat Tokopedia atau Shopee.';

/** Link wa.me dengan pesan isi otomatis, atau null saat nomor belum ada. */
export function linkWa(teks?: string): string | null {
  if (!WA_TERSEDIA) return null;
  const q = teks === undefined ? '' : `?text=${encodeURIComponent(teks)}`;
  return `https://wa.me/${NOMOR_WA}${q}`;
}
