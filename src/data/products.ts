import type { ImageMetadata } from 'astro';

/** Satu varian warna dari sebuah produk. */
export interface VariantFoto {
  /** Label tampilan, mis. "Biru Muda". */
  warna: string;
  /** Slug warna dari nama berkas, mis. "biru-muda". */
  slugWarna: string;
  src: ImageMetadata;
}

/** Satu produk katalog. */
export interface Produk {
  slug: string;
  nama: string;
  harga: number;
  foto: VariantFoto[];
}

/**
 * Harga seragam sampai panel admin siap (lihat issue GitHub).
 * Data terverifikasi sebelumnya: Almina Rp85.000 & Lukis Rp100.000 di marketplace;
 * pemilik memutuskan harga web Rp100.000 untuk semua model.
 */
export const HARGA = 100000;

export const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);

const WARNA_HEX: Record<string, string> = {
  'abu-abu': '#9b9b95', army: '#55632f', bata: '#a8543a', 'biru-muda': '#9fbcd8',
  'biru-navy': '#232c43', cokelat: '#8a5a2b', coklat: '#8a5a2b', 'coklat-susu': '#b08968',
  denim: '#41608a', 'dusty-pink': '#d8a7b1', hijau: '#2e6b3c', 'hijau-botol': '#1e4d33',
  hitam: '#17171a', jotol: '#5d4037', kuning: '#e5c34a', lavender: '#c5b3e6',
  lemon: '#efe08a', maroon: '#6d2233', merah: '#b03a2e', 'merah-maroon': '#822f35',
  mint: '#a8d8c8', navy: '#232c43', pink: '#e39cb5', 'pink-dusty': '#d8a7b1',
  putih: '#f4f1ea', sage: '#9caf88', ungu: '#6d4d92',
};

export function warnaHex(slugWarna: string): string {
  return WARNA_HEX[slugWarna] ?? '#8d8d85';
}

/** "biru-muda" → "Biru Muda"; "abu-abu" → "Abu-abu". */
export function labelWarna(slug: string): string {
  if (slug === 'abu-abu') return 'Abu-abu';
  return slug.replace(/(^|[-\s])(\p{L})/gu, (_, pemisah: string, huruf: string) =>
    pemisah === '-' ? ' ' + huruf.toUpperCase() : huruf.toUpperCase(),
  );
}

/**
 * Seluruh foto produk, dikelompokkan otomatis dari struktur folder
 * `src/assets/products/`: folder `NN-nama` = satu produk, nama berkas =
 * satu varian warna. Menambah produk = menambah folder foto, tanpa daftar manual.
 *
 * Produk dengan beberapa folder (mis. `03-jogja` + `12-jogja`) digabung:
 * warna yang sama mengambil foto dari folder bernomor lebih kecil.
 */
const berkas = import.meta.glob<{ default: ImageMetadata }>('../assets/products/*/*.jpg', {
  eager: true,
});

export function getProduk(): Produk[] {
  const kumpulan = new Map<string, { urut: number; warna: Map<string, VariantFoto> }>();

  for (const [path, modul] of Object.entries(berkas)) {
    const cocok = path.match(/\.\.\/assets\/products\/([^/]+)\/([^/]+)\.jpg$/);
    if (!cocok) continue;
    const [, folder, namaBerkas] = cocok;
    const pecah = folder.match(/^(\d+)-(.+)$/);
    const urut = pecah ? Number(pecah[1]) : 999;
    const slug = pecah ? pecah[2] : folder;
    const slugWarna = namaBerkas.toLowerCase();

    const entri = kumpulan.get(slug) ?? { urut, warna: new Map<string, VariantFoto>() };
    entri.urut = Math.min(entri.urut, urut);
    if (!entri.warna.has(slugWarna)) {
      entri.warna.set(slugWarna, { warna: labelWarna(slugWarna), slugWarna, src: modul.default });
    }
    kumpulan.set(slug, entri);
  }

  return [...kumpulan.entries()]
    .sort(([a, ea], [b, eb]) => ea.urut - eb.urut || a.localeCompare(b))
    .map(([slug, { warna }]) => ({ slug, nama: labelWarna(slug), harga: HARGA, foto: [...warna.values()] }));
}

/** Foto satu produk; warna pertama bila `slugWarna` tidak diberikan. */
export function foto(slug: string, slugWarna?: string): ImageMetadata | undefined {
  const p = getProduk().find((x) => x.slug === slug);
  if (!p) return undefined;
  const v = slugWarna ? (p.foto.find((f) => f.slugWarna === slugWarna) ?? p.foto[0]) : p.foto[0];
  return v?.src;
}
