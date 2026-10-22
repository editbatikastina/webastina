#!/usr/bin/env node
/**
 * Cari ID tujuan RajaOngkir untuk area asal atau tujuan.
 *
 * Pakai:
 *   RAJAONGKIR_API_KEY=... node scripts/cari-tujuan-raja.mjs "Pekalongan"
 *
 * Untuk server tiruan lokal, isi juga RAJAONGKIR_BASE_URL. Jangan pernah
 * menaruh API key di file yang ikut di-commit.
 */

const BASE =
  process.env.RAJAONGKIR_BASE_URL?.trim().replace(/\/$/, '') ||
  'https://rajaongkir.komerce.id/api/v1';
const key = process.env.RAJAONGKIR_API_KEY?.trim() || '';
const kata = process.argv.slice(2).join(' ').trim() || 'Pekalongan';

if (!key) {
  console.error('Set RAJAONGKIR_API_KEY dulu.');
  process.exit(1);
}

if (kata.length < 2) {
  console.error('Kata kunci minimal 2 huruf.');
  process.exit(1);
}

const url = new URL(`${BASE}/destination/domestic-destination`);
url.searchParams.set('search', kata);
url.searchParams.set('limit', '20');
url.searchParams.set('offset', '0');

let res;
let body;

try {
  res = await fetch(url, {
    headers: { accept: 'application/json', key },
  });
  body = await res.json().catch(() => null);
} catch (error) {
  console.error(`Gagal menghubungi RajaOngkir: ${error?.message ?? 'error jaringan'}`);
  process.exit(1);
}

if (!res.ok || !Array.isArray(body?.data)) {
  const pesan = body?.meta?.message ?? `HTTP ${res.status}`;
  console.error(`Gagal mencari tujuan: ${pesan}`);
  process.exit(1);
}

if (body.data.length === 0) {
  console.log('Tidak ada hasil. Coba nama kecamatan, kota, atau kode pos lain.');
  process.exit(0);
}

console.table(
  body.data.map((baris) => ({
    id: baris.id,
    kecamatan: baris.subdistrict_name,
    kota: baris.city_name,
    provinsi: baris.province_name,
    kodePos: baris.zip_code,
  })),
);

console.log('Salin id kecamatan asal ke RAJAONGKIR_ORIGIN_ID.');
