import { rupiah } from './format';

/**
 * Logika bersama cek ongkir.
 *
 * Dua pihak memakai modul ini: komponen Astro (label berat, zona) dan fungsi
 * Pages `functions/api/*.ts` yang memanggil mengantar.id. Fungsi Pages tidak
 * bisa menarik modul Astro, jadi modul ini wajib bebas dependensi.
 *
 * Satuan berat mengantar adalah kilogram. Gram hanya boleh muncul di data
 * produk, dan konversi ke kilogram selalu lewat `hitungBeratKg`.
 */

/** Zona ongkir kasar. Dipakai hanya untuk tarif perkiraan, bukan tarif kurir. */
export type Zona = 'jawa' | 'bali-nt' | 'sumatera' | 'kalimantan' | 'sulawesi' | 'timur';

export interface TarifZona {
  label: string;
  /** Ongkos untuk 1 kg. */
  dasar: number;
  /** Ongkos tiap kilogram tambahan. */
  perKg: number;
}

/**
 * Tarif perkiraan per zona, dalam rupiah, untuk paket 1 kg dari Pekalongan.
 *
 * Angka ini perkiraan kasar, bukan tarif kurir, dan selalu diberi label
 * "perkiraan" di layar. Dipakai kalau API mengantar mati atau belum
 * dikonfigurasi, supaya pembeli tetap punya angka dengan disclaimer yang jelas.
 */
export const ZONA_TARIF: Record<Zona, TarifZona> = {
  jawa: { label: 'Jawa', dasar: 15000, perKg: 7000 },
  'bali-nt': { label: 'Bali dan Nusa Tenggara', dasar: 22000, perKg: 9000 },
  sumatera: { label: 'Sumatera', dasar: 25000, perKg: 10000 },
  kalimantan: { label: 'Kalimantan', dasar: 28000, perKg: 11000 },
  sulawesi: { label: 'Sulawesi', dasar: 28000, perKg: 11000 },
  timur: { label: 'Papua dan Maluku', dasar: 35000, perKg: 14000 },
};

/** Satu tarif kurir yang sudah dibersihkan untuk ditampilkan. */
export interface Tarif {
  kurir: string;
  layanan: string;
  /** Rupiah, sudah termasuk diskon akun dan tanpa markup. */
  harga: number;
  /** perkiraan lama pengiriman, mis. "2-4 hari". */
  eta: string | null;
  /** Kurir bisa menerima COD di tujuan tersebut. */
  cod: boolean;
}

/** Satu area tujuan hasil pencarian. */
export interface Area {
  /** `_id` area mengantar, atau `w:<kode>` untuk mode perkiraan. */
  id: string;
  nama: string;
  provinsi: string;
  zona: Zona;
}

/**
 * Kurir yang ditampilkan. Varian kargo (minimal 5 sampai 10 kg) dan varian
 * lite diabaikan: paket kaftan selalu di bawah 2 kg, jadi yang tampil cukup
 * layanan reguler.
 */
const KURIR: Record<string, { kurir: string; layanan: string }> = {
  JNE: { kurir: 'JNE', layanan: 'Reguler' },
  SiCepat: { kurir: 'SiCepat', layanan: 'Reguler' },
  SAP: { kurir: 'SAP', layanan: 'Reguler' },
  iDexpress: { kurir: 'iD Express', layanan: 'Reguler' },
  JT: { kurir: 'J&T', layanan: 'Reguler' },
  lion: { kurir: 'Lion Parcel', layanan: 'Reguler' },
  anteraja: { kurir: 'Anteraja', layanan: 'Reguler' },
  spx: { kurir: 'SPX Express', layanan: 'Reguler' },
  pos: { kurir: 'POS', layanan: 'Reguler' },
};

/** Angka dari upstream, apa pun tipenya. 0 bila tidak terbaca. */
function angka(nilai: unknown): number {
  const n = typeof nilai === 'number' ? nilai : Number(nilai);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

/**
 * "3 - 6 days" menjadi "3-6 hari", "4 HARI" menjadi "4 hari".
 * Nilai yang tidak dikenali dikembalikan apa adanya, bukan dibuang.
 */
export function normalisasiEta(nilai: unknown): string | null {
  if (typeof nilai !== 'string') return null;
  const bersih = nilai.trim().replace(/\s+/g, ' ');
  if (!bersih || bersih === '-') return null;
  const rentang = /^(\d+)\s*-\s*(\d+)\s*(hari|days?)$/i.exec(bersih);
  if (rentang) return `${rentang[1]}-${rentang[2]} hari`;
  const tunggal = /^(\d+)\s*(hari|days?)$/i.exec(bersih);
  if (tunggal) return `${tunggal[1]} hari`;
  return bersih;
}

/**
 * Ubah map per kurir dari mengantar menjadi daftar tarif yang bisa tampil.
 *
 * `data` adalah map, bukan array. Kurir yang tidak melayani tujuan dan yang
 * harganya nol dibuang. Harga yang dipakai adalah `estimatedSpecialPrice`,
 * yaitu harga yang benar-benar dibayar ke mengantar setelah diskon akun.
 * Markup tidak ditambahkan (keputusan pemilik 21 Oktober 2026).
 */
export function petakanResponMengantar(data: unknown): Tarif[] {
  if (!data || typeof data !== 'object') return [];
  const hasil: Tarif[] = [];
  for (const [key, baris] of Object.entries(data as Record<string, unknown>)) {
    const meta = KURIR[key];
    if (!meta) continue;
    if (!baris || typeof baris !== 'object') continue;
    const row = baris as Record<string, unknown>;
    if (row.unsupported === true) continue;
    const harga = angka(row.estimatedSpecialPrice) || angka(row.estimatedPrice) || angka(row.price);
    if (!harga) continue;
    hasil.push({
      kurir: meta.kurir,
      layanan: meta.layanan,
      harga,
      eta: normalisasiEta(row.estimatedDate) ?? normalisasiEta(row.estimate_delivery),
      cod: row.unsupported_cod !== true,
    });
  }
  return hasil.sort((a, b) => a.harga - b.harga || a.kurir.localeCompare(b.kurir, 'id'));
}

/** Berat total dalam gram: berat produk dikali jumlah, ditambah kemasan. */
export function hitungBeratGram(beratGram: number, qty: number, packingGram: number): number {
  return Math.max(0, beratGram) * Math.max(1, qty) + Math.max(0, packingGram);
}

/**
 * Berat kirim dalam kilogram, dibulatkan ke atas dan minimal 1 kg.
 * Pembulatan ke atas dipakai karena aturan kurir tidak transparan, jadi
 * menagih sedikit lebih tinggi lebih aman daripada menanggung selisih.
 */
export function hitungBeratKg(beratGram: number, qty: number, packingGram: number): number {
  return Math.max(1, Math.ceil(hitungBeratGram(beratGram, qty, packingGram) / 1000));
}

/** "1 kg", "2 kg". */
export function labelBerat(kg: number): string {
  return `${kg} kg`;
}

/**
 * Tarif perkiraan untuk satu zona.
 * Pembulatan ke Rp500 supaya angkanya enak dibaca dan tidak menyamar jadi
 * presisi semu.
 */
export function tarifZona(zona: string, beratKg: number): { label: string; harga: number } | null {
  const z = ZONA_TARIF[zona as Zona];
  if (!z) return null;
  const harga = z.dasar + Math.max(0, beratKg - 1) * z.perKg;
  return { label: z.label, harga: Math.round(harga / 500) * 500 };
}

/** `_id` area mengantar: 24 karakter heksadesimal. */
export function isAreaMengantar(id: string): boolean {
  return /^[a-f0-9]{24}$/i.test(id);
}

/** Area mode perkiraan: `w:32.3201` (kabupaten/kota) atau `w:p:32` (provinsi). */
export function isAreaWilayah(id: string): boolean {
  return /^w:(p:\d{2}|\d{2}\.\d{2,4})$/.test(id);
}

/** Bentuk wilayah yang dipakai untuk pencarian area mode perkiraan. */
export interface DokWilayah {
  provinsi: { id: string; nama: string; zona: Zona }[];
  kabupaten: { id: string; nama: string; provinsi: string; provinsiId: string; zona: Zona }[];
}

/**
 * Cari kota atau kabupaten dari dataset wilayah lokal.
 * Dipakai mode perkiraan, ketika API key mengantar belum ada.
 */
export function cariWilayah(wilayah: DokWilayah, keyword: string, batas = 8): Area[] {
  const q = keyword.trim().toLowerCase();
  if (q.length < 2) return [];

  const hasil: { area: Area; skor: number }[] = [];

  for (const p of wilayah.provinsi ?? []) {
    const nama = p.nama.toLowerCase();
    const skor = nama.startsWith(q) ? 4 : nama.includes(q) ? 3 : 0;
    if (skor) hasil.push({ area: { id: `w:p:${p.id}`, nama: p.nama, provinsi: p.nama, zona: p.zona }, skor });
  }

  for (const k of wilayah.kabupaten ?? []) {
    const nama = k.nama.toLowerCase();
    const prov = k.provinsi.toLowerCase();
    let skor = 0;
    if (nama.startsWith(q)) skor = 3;
    else if (nama.includes(q)) skor = 2;
    else if (prov.startsWith(q)) skor = 1;
    else if (prov.includes(q)) skor = 1;
    if (skor) {
      hasil.push({ area: { id: `w:${k.id}`, nama: k.nama, provinsi: k.provinsi, zona: k.zona }, skor });
    }
  }

  return hasil
    .sort((a, b) => b.skor - a.skor || a.area.nama.localeCompare(b.area.nama, 'id'))
    .slice(0, batas)
    .map((h) => h.area);
}

/**
 * Cari zona dari nama area bebas, untuk fallback saat upstream mati.
 * Cocokkan ke nama kabupaten/kota atau provinsi yang dikenal.
 */
export function zonaDariNama(wilayah: DokWilayah, nama: string): Zona | null {
  const q = nama.trim().toLowerCase();
  if (!q) return null;
  for (const k of wilayah.kabupaten ?? []) {
    if (k.nama.toLowerCase() === q) return k.zona;
  }
  for (const p of wilayah.provinsi ?? []) {
    if (p.nama.toLowerCase() === q) return p.zona;
  }
  for (const k of wilayah.kabupaten ?? []) {
    if (k.nama.toLowerCase().includes(q) || q.includes(k.nama.toLowerCase())) return k.zona;
  }
  for (const p of wilayah.provinsi ?? []) {
    if (p.nama.toLowerCase().includes(q) || q.includes(p.nama.toLowerCase())) return p.zona;
  }
  return null;
}

/** Nama zona untuk ditampilkan. */
export function labelZona(zona: string): string {
  return ZONA_TARIF[zona as Zona]?.label ?? zona;
}

/** Format rupiah, dipakai bersama komponen Astro. */
export { rupiah };
