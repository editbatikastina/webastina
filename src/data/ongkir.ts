/**
 * Tarif zona cadangan saat layanan ongkir otomatis belum aktif atau gagal.
 *
 * Angka ini SENGAJA hanya perkiraan untuk 1 kg pertama, bukan tarif kurir.
 * Sumber: docs/RESEARCH-2026-10-20-ongkir.md bagian fallback. Ganti angka di
 * sini setelah pemilik menetapkan tarif cadangan yang disetujui.
 *
 * Saat mengantar atau RajaOngkir terpasang dan berhasil, /api/ongkir
 * mengembalikan tarif kurir dan zona ini tidak dipakai.
 */
export type IdZona = 'jawa' | 'luar-jawa';

export interface ZonaOngkir {
  id: IdZona;
  label: string;
  harga: number;
  cakupan: string;
}

export const ZONA_ONGKIR: ZonaOngkir[] = [
  {
    id: 'jawa',
    label: 'Jawa',
    harga: 15000,
    cakupan: 'Pekalongan, Semarang, Jakarta, Surabaya, dan kota lain di Pulau Jawa.',
  },
  {
    id: 'luar-jawa',
    label: 'Luar Jawa',
    harga: 25000,
    cakupan: 'Sumatra, Kalimantan, Sulawesi, Bali, Nusa Tenggara, Maluku, dan Papua.',
  },
];

export const ONGKIR_CATATAN =
  'Perkiraan zona untuk 1 kg pertama. Bukan tarif kurir. Dipakai kalau tarif otomatis tidak tersedia. Ongkir final dikonfirmasi sebelum pembayaran.';

export function zonaOngkir(id: string): ZonaOngkir | undefined {
  return ZONA_ONGKIR.find((z) => z.id === id);
}
