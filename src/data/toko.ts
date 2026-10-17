/**
 * Konfigurasi tingkat toko (bukan produk).
 *
 * NOMOR_WA masih placeholder — WAJIB diganti nomor WhatsApp asli toko
 * sebelum landing iklan Meta tayang (issue #6). Format internasional
 * tanpa tanda `+` tanpa spasi, contoh: `6281234567890`
 */
export const NOMOR_WA = '6280000000000';

/** Link wa.me dengan pesan isi otomatis. */
export function linkWa(teks?: string): string {
  const q = teks === undefined ? '' : `?text=${encodeURIComponent(teks)}`;
  return `https://wa.me/${NOMOR_WA}${q}`;
}
