/**
 * Keranjang Batik Astina: daftar pilihan di localStorage, bukan checkout.
 * Pembayaran tetap lewat WhatsApp atau marketplace. Modul ini dipakai header,
 * halaman produk, dan halaman keranjang supaya bentuk datanya satu.
 */
export interface ItemKeranjang {
  slug: string;
  warna: string;
  qty: number;
}

export interface BarisPesan {
  nama: string;
  warna: string;
  qty: number;
  harga: number;
}

export interface OpsiPesan {
  subtotal: number;
  beratKg: number;
  zona?: string;
  ongkir?: number | null;
  ongkirLabel?: string;
}

export const KUNCI_KERANJANG = 'batik-astina-keranjang-v1';
export const EVENT_KERANJANG = 'keranjang:ubah';
export const MAKS_QTY = 10;
export const MAKS_BARIS = 20;

const bilangan = (n: unknown, min: number, max: number) => {
  const angka = typeof n === 'number' ? n : Number(n);
  if (!Number.isFinite(angka)) return min;
  return Math.min(max, Math.max(min, Math.trunc(angka)));
};

function penyimpanan(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Baca dan bersihkan isi localStorage. Baris rusak, qty di luar batas, dan
 * duplikat slug+warna dibuang supaya halaman tidak pernah menampilkan data
 * yang tidak bisa dipesan.
 */
export function bacaKeranjang(): ItemKeranjang[] {
  const simpan = penyimpanan();
  if (!simpan) return [];

  try {
    const mentah: unknown = JSON.parse(simpan.getItem(KUNCI_KERANJANG) ?? '[]');
    if (!Array.isArray(mentah)) return [];

    const peta = new Map<string, ItemKeranjang>();
    for (const baris of mentah.slice(0, MAKS_BARIS)) {
      if (!baris || typeof baris !== 'object') continue;
      const slug = String((baris as ItemKeranjang).slug ?? '').trim();
      const warna = String((baris as ItemKeranjang).warna ?? '').trim();
      if (!slug || !warna) continue;
      const qty = bilangan((baris as ItemKeranjang).qty, 1, MAKS_QTY);
      const kunci = `${slug}::${warna}`;
      const ada = peta.get(kunci);
      if (ada) ada.qty = Math.min(MAKS_QTY, ada.qty + qty);
      else peta.set(kunci, { slug, warna, qty });
    }
    return [...peta.values()];
  } catch {
    return [];
  }
}

export function simpanKeranjang(items: ItemKeranjang[], umumkan = true): void {
  try {
    penyimpanan()?.setItem(KUNCI_KERANJANG, JSON.stringify(items));
  } catch {
    /* Penyimpanan penuh atau diblokir: halaman tetap boleh menampilkan state. */
  }

  if (umumkan && typeof document !== 'undefined') {
    document.dispatchEvent(new CustomEvent<ItemKeranjang[]>(EVENT_KERANJANG, { detail: items }));
  }
}

export function tambahKeranjang(slug: string, warna: string, qty = 1): ItemKeranjang[] {
  const items = bacaKeranjang();
  const jumlah = bilangan(qty, 1, MAKS_QTY);
  const ada = items.find((i) => i.slug === slug && i.warna === warna);

  if (ada) ada.qty = Math.min(MAKS_QTY, ada.qty + jumlah);
  else if (items.length < MAKS_BARIS) items.push({ slug, warna, qty: jumlah });

  simpanKeranjang(items);
  return items;
}

export function ubahJumlah(slug: string, warna: string, qty: number): ItemKeranjang[] {
  const items = bacaKeranjang();
  const item = items.find((i) => i.slug === slug && i.warna === warna);
  if (item) item.qty = bilangan(qty, 1, MAKS_QTY);
  simpanKeranjang(items);
  return items;
}

export function hapusItem(slug: string, warna: string): ItemKeranjang[] {
  const items = bacaKeranjang().filter((i) => !(i.slug === slug && i.warna === warna));
  simpanKeranjang(items);
  return items;
}

export function kosongkanKeranjang(): ItemKeranjang[] {
  simpanKeranjang([]);
  return [];
}

/** Pilihan kurir dari halaman keranjang, dibawa ke checkout. */
export interface OngkirTersimpan {
  price: number;
  label: string;
  area: string;
  sig: string;
}

export const KUNCI_ONGKIR = 'batik-astina-ongkir-v1';

/** Tanda isi keranjang; ongkir hanya berlaku untuk isi yang sama. */
export function tandaKeranjang(items: ItemKeranjang[]): string {
  return items.map((i) => `${i.slug}:${i.warna}:${i.qty}`).sort().join('|');
}

export function simpanOngkir(nilai: OngkirTersimpan | null): void {
  try {
    if (nilai) localStorage.setItem(KUNCI_ONGKIR, JSON.stringify(nilai));
    else localStorage.removeItem(KUNCI_ONGKIR);
  } catch {
    /* penyimpanan tidak tersedia */
  }
}

/** Ongkir tersimpan, atau null bila tidak ada / isi keranjang sudah berubah. */
export function bacaOngkir(items: ItemKeranjang[]): OngkirTersimpan | null {
  try {
    const o = JSON.parse(localStorage.getItem(KUNCI_ONGKIR) ?? 'null') as OngkirTersimpan | null;
    if (!o || typeof o.price !== 'number' || o.sig !== tandaKeranjang(items)) return null;
    return o;
  } catch {
    return null;
  }
}

export function jumlahUnit(items: ItemKeranjang[]): number {
  return items.reduce((n, i) => n + i.qty, 0);
}

const formatter = new Intl.NumberFormat('id-ID');

export function formatRupiah(n: number): string {
  return 'Rp' + formatter.format(Math.max(0, Math.round(n)));
}

/** Sama dengan aturan server: kg penuh, minimum 1 kg. */
export function beratKirimKg(totalGram: number): number {
  return Math.max(1, Math.ceil(Math.max(0, totalGram) / 1000));
}

/** Susun pesan WhatsApp dari isi keranjang. Tanpa em dash. */
export function pesanPesanan(baris: BarisPesan[], opsi: OpsiPesan): string {
  const isi: string[] = ['Halo Batik Astina, saya mau pesan:', ''];

  baris.forEach((b, i) => {
    isi.push(
      `${i + 1}. ${b.nama}, warna ${b.warna}, ${b.qty} x ${formatRupiah(b.harga)} = ${formatRupiah(b.harga * b.qty)}`,
    );
  });

  isi.push('', `Subtotal: ${formatRupiah(opsi.subtotal)}`);
  isi.push(`Berat kirim: ${opsi.beratKg} kg`);

  if (opsi.zona) isi.push(`Tujuan: ${opsi.zona}`);
  if (opsi.ongkir != null) {
    const label = opsi.ongkirLabel ? ` (${opsi.ongkirLabel})` : '';
    isi.push(`Perkiraan ongkir: ${formatRupiah(opsi.ongkir)}${label}`);
    isi.push(`Perkiraan total: ${formatRupiah(opsi.subtotal + opsi.ongkir)}`);
  } else {
    isi.push('Ongkir: belum dihitung, mohon dibantu.');
  }

  isi.push('', 'Mohon konfirmasi stok dan ongkir final. Terima kasih.');
  return isi.join('\n');
}

export function tautanWhatsApp(nomor: string, teks: string): string {
  return `https://wa.me/${nomor}?text=${encodeURIComponent(teks)}`;
}
