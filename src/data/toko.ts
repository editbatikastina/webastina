/**
 * Konfigurasi tingkat toko (bukan produk).
 *
 * Nomor WhatsApp asli toko (format internasional tanpa `+` dan spasi).
 * Ganti di satu tempat ini, semua tombol WA ikut.
 */
export const NOMOR_WA = '6285183331500';

export const WA_TERSEDIA = NOMOR_WA.length > 0;

export const WA_CATATAN =
  'Chat WhatsApp untuk tanya stok, warna, dan cara pesan sebelum lanjut ke marketplace.';

/** Link wa.me dengan pesan isi otomatis, atau null saat nomor belum ada. */
export function linkWa(teks?: string): string | null {
  if (!WA_TERSEDIA) return null;
  const q = teks === undefined ? '' : `?text=${encodeURIComponent(teks)}`;
  return `https://wa.me/${NOMOR_WA}${q}`;
}
