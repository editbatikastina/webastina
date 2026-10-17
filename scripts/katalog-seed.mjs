/**
 * Seed `src/data/katalog.json` dari struktur folder foto.
 * Logika slug/urut/nama HARUS sama dengan src/data/products.ts — keduanya
 * membaca konvensi yang sama: folder `NN-nama` = 1 produk, berkas = 1 warna.
 * Produk dengan beberapa folder (mis. 03-jogja + 12-jogja) digabung: urut = nomor
 * folder terkecil. Jalankan sekali (atau setelah banyak folder baru ditambahkan
 * tanpa lewat admin) lalu commit hasilnya. Jalankan: `node scripts/katalog-seed.mjs`
 */
import { readdir, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const HARGA_DEFAULT = 100000;

const labelWarna = (slug) => {
  if (slug === 'abu-abu') return 'Abu-abu';
  return slug.replace(/(^|[-\s])(\p{L})/gu, (_, p, h) => (p === '-' ? ' ' + h.toUpperCase() : h.toUpperCase()));
};

const akar = fileURLToPath(new URL('..', import.meta.url));
const dirProduk = new URL('../src/assets/products/', import.meta.url);
const entri = await readdir(dirProduk, { withFileTypes: true });

/** @type {Map<string, {urut: number, nama: string}>} */
const kumpulan = new Map();
for (const e of entri) {
  if (!e.isDirectory()) continue;
  const m = e.name.match(/^(\d+)-(.+)$/);
  if (!m) continue;
  const urut = Number(m[1]);
  const slug = m[2];
  const lama = kumpulan.get(slug);
  if (!lama) kumpulan.set(slug, { urut, nama: labelWarna(slug) });
  else if (urut < lama.urut) lama.urut = urut;
}

const produk = [...kumpulan.entries()]
  .sort(([a, ea], [b, eb]) => eb.urut - ea.urut || a.localeCompare(b))
  .map(([slug, { urut, nama }]) => ({
    slug,
    nama,
    urut,
    harga: HARGA_DEFAULT,
    aktif: true,
  }));

const json = { hargaDefault: HARGA_DEFAULT, produk };
const target = fileURLToPath(new URL('../src/data/katalog.json', import.meta.url));
await writeFile(target, JSON.stringify(json, null, 2) + '\n', 'utf8');
console.log(`katalog.json seed: ${produk.length} produk → ${target}`);
