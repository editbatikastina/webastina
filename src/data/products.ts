import type { ImageMetadata } from 'astro';
import katalogJson from '../data/katalog.json';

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
 * Fallback harga seragam kalau `katalog.json` tidak punya `hargaDefault`.
 * Harga per model sekarang diatur di `src/data/katalog.json`
 * (diedit lewat admin nanti — issue #7).
 */
export const HARGA = 100000;

/** Satu baris metadata produk di `src/data/katalog.json`; semua kecuali `slug` opsional. */
interface MetaKatalog {
  slug: string;
  nama?: string;
  urut?: number;
  harga?: number;
  aktif?: boolean;
  warnaSembunyi?: string[];
}

interface DokKatalog {
  hargaDefault?: number;
  produk?: MetaKatalog[];
}

const DOK = katalogJson as unknown as DokKatalog;
/** Metadata per slug; berkas ini yang ditulis admin saat "Publikasikan". */
const META = new Map<string, MetaKatalog>(DOK.produk?.map((e) => [e.slug, e]) ?? []);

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
 * Produk dengan beberapa folder bernama sama digabung (urut = nomor folder
 * terkecil), lalu overlay `katalog.json` bisa menata ulang urutan, harga,
 * mematikan produk, atau menyembunyikan warna — tanpa menyentuh foto.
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

  // Overlay metadata katalog.json: nama, urutan, harga per model, produk di-
  // matikan (`aktif: false`), warna disembunyikan (`warnaSembunyi`) — tanpa
  // menyentuh foto. Inilah titik tukar adaptor nanti (mode file / scalev).
  return [...kumpulan.entries()]
    .filter(([slug]) => META.get(slug)?.aktif !== false)
    .map(([slug, { urut, warna }]) => {
      const meta = META.get(slug);
      const sembunyi = new Set(meta?.warnaSembunyi ?? []);
      const foto = [...warna.values()].filter((v) => !sembunyi.has(v.slugWarna));
      return {
        slug,
        urut: meta?.urut ?? urut,
        p: {
          slug,
          nama: meta?.nama ?? labelWarna(slug),
          harga: meta?.harga ?? DOK.hargaDefault ?? HARGA,
          foto,
        } as Produk,
      };
    })
    .filter(({ p }) => p.foto.length > 0)
    .sort((a, b) => a.urut - b.urut || a.slug.localeCompare(b.slug))
    .map(({ p }) => p);
}

/** Foto satu produk; warna pertama bila `slugWarna` tidak diberikan. */
export function foto(slug: string, slugWarna?: string): ImageMetadata | undefined {
  const p = getProduk().find((x) => x.slug === slug);
  if (!p) return undefined;
  const v = slugWarna ? (p.foto.find((f) => f.slugWarna === slugWarna) ?? p.foto[0]) : p.foto[0];
  return v?.src;
}
