/**
 * Catatan ongkir yang tampil di halaman keranjang.
 *
 * Tarif dihitung server (`src/server/ongkir-server.ts`): tarif kurir dari
 * mengantar, atau perkiraan zona otomatis kalau layanan live tidak tersedia.
 * Tidak ada lagi pilihan zona manual di keranjang.
 */
export const ONGKIR_CATATAN =
  'Ongkir dihitung langsung dari kurir berdasarkan area tujuan. Ongkir final dikonfirmasi sebelum pembayaran.';
