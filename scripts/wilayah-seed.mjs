/**
 * Seed `public/data/wilayah.json` dari API wilayah Indonesia.
 *
 * Dipakai untuk mode perkiraan: saat API key mengantar belum ada, situs
 * masih bisa menanyakan "kota tujuan" dan memberi tarif perkiraan per zona.
 * Sumber: emsifa (API wilayah publik,uxlsx dari BPS).
 *
 * Jalankan: node scripts/wilayah-seed.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SUMBER = 'https://www.emsifa.com/api-wilayah-indonesia/api';

/**
 * Pembagian zona ongkir per provinsi. Ini kasar dan disengaja: zona dipakai
 * hanya untuk tarif perkiraan, bukan tarif kurir. ID = kode provinsi BPS.
 */
const ZONA_PROVINSI = {
  11: 'sumatera', 12: 'sumatera', 13: 'sumatera', 14: 'sumatera', 15: 'sumatera',
  16: 'sumatera', 17: 'sumatera', 18: 'sumatera', 19: 'sumatera', 21: 'sumatera',
  31: 'jawa', 32: 'jawa', 33: 'jawa', 34: 'jawa', 35: 'jawa', 36: 'jawa',
  51: 'bali-nt', 52: 'bali-nt', 53: 'bali-nt',
  61: 'kalimantan', 62: 'kalimantan', 63: 'kalimantan', 64: 'kalimantan', 65: 'kalimantan',
  71: 'sulawesi', 72: 'sulawesi', 73: 'sulawesi', 74: 'sulawesi', 75: 'sulawesi', 76: 'sulawesi',
  81: 'timur', 82: 'timur',
  91: 'timur', 92: 'timur', 93: 'timur', 94: 'timur', 95: 'timur', 96: 'timur',
  97: 'timur', 98: 'timur', 99: 'timur',
};

const ambilJson = async (url) => {
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url} gagal (${res.status})`);
  return res.json();
};

/** "KOTA SURABAYA" menjadi "Kota Surabaya", "DKI JAKARTA" menjadi "DKI Jakarta". */
const judul = (teks) =>
  teks
    .toLowerCase()
    .split(' ')
    .map((kata) => kata.charAt(0).toUpperCase() + kata.slice(1))
    .join(' ')
    .replace(/\bDki\b/g, 'DKI')
    .replace(/\bDi\b/g, 'DI');

const provinces = await ambilJson(`${SUMBER}/provinces.json`);
const daftarKabupaten = [];
const dilewati = [];

for (const p of provinces) {
  const zona = ZONA_PROVINSI[p.id];
  if (!zona) throw new Error(`Provinsi tanpa zona: ${p.id} ${p.name}`);
  let kab;
  try {
    kab = await ambilJson(`${SUMBER}/regencies/${p.id}.json`);
  } catch {
    dilewati.push(`${p.id} ${p.name}`);
    continue;
  }
  for (const k of kab) {
    daftarKabupaten.push({
      id: `${p.id}.${k.id}`,
      nama: judul(k.name),
      provinsi: judul(p.name),
      provinsiId: p.id,
      zona,
    });
  }
}

const doc = {
  diperbarui: new Date().toISOString().slice(0, 10),
  sumber: 'emsifa (API wilayah publik, basis kode BPS)',
  zona: {
    jawa: 'Jawa',
    'bali-nt': 'Bali dan Nusa Tenggara',
    sumatera: 'Sumatera',
    kalimantan: 'Kalimantan',
    sulawesi: 'Sulawesi',
    timur: 'Papua dan Maluku',
  },
  provinsi: provinces.map((p) => ({ id: p.id, nama: judul(p.name), zona: ZONA_PROVINSI[p.id] })),
  kabupaten: daftarKabupaten,
};

const target = fileURLToPath(new URL('../public/data/wilayah.json', import.meta.url));
await mkdir(fileURLToPath(new URL('../public/data/', import.meta.url)), { recursive: true });
await writeFile(target, JSON.stringify(doc) + '\n', 'utf8');
console.log(`wilayah.json: ${doc.provinsi.length} provinsi, ${daftarKabupaten.length} kabupaten/kota → ${target}`);
if (dilewati.length) console.log(`dilewati (tidak ada kabupaten di sumber): ${dilewati.join(', ')}`);
