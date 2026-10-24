/**
 * Format angka untuk tampilan. Dipisah supaya modul inti ongkir tidak
 * menarik dependensi apa pun: fungsi Pages membundel modul ini tanpa Astro.
 */
export const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(n));
