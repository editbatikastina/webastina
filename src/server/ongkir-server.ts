import wilayahJson from '../../public/data/wilayah.json';
import katalogJson from '../data/katalog.json';
import {
  cariWilayah,
  hitungBeratKg,
  isAreaMengantar,
  isAreaWilayah,
  labelZona,
  petakanResponMengantar,
  tarifZona,
  zonaDariNama,
  type Area,
  type DokWilayah,
  type Tarif,
  type Zona,
} from '../data/ongkir-core';

/**
 * Logika server cek ongkir.
 *
 * Satu implementasi dipakai dua kali: fungsi Pages `functions/api/*.ts` saat
 * produksi, dan middleware dev di `astro.config.mjs` saat `npm run dev`.
 * Karena itu modul ini tidak boleh menarik apa pun dari Astro.
 *
 * Rahasia (`MENGANTAR_API_KEY`) selalu datang lewat parameter `env`, tidak
 * pernah lewat `import.meta.env`, supaya di produksi nilainya dibaca dari
 * binding Cloudflare saat runtime, bukan dibekukan saat build.
 */

export interface KonteksFungsi {
  request: Request;
  env: Record<string, string | undefined>;
}

export const BASE_MENGANTAR = 'https://api-public.mengantar.com';

/** Batas waktu satu panggilan ke mengantar, dalam milidetik. */
export const TIMEOUT_UPSTREAM_MS = 6000;

/** Batas jumlah hasil pencarian area. */
export const BATAS_AREA = 8;

export const WILAYAH = wilayahJson as unknown as DokWilayah;

interface DokKatalogServer {
  beratDefaultGram?: number;
  packingGram?: number;
  produk?: { slug: string; beratGram?: number }[];
}

const KATALOG = katalogJson as unknown as DokKatalogServer;

/** Berat default dan kemasan, dibaca dari katalog yang sama dengan situs. */
const BERAT_DEFAULT = KATALOG.beratDefaultGram ?? 350;
const BERAT_KEMASAN = KATALOG.packingGram ?? 100;

/** Mode ongkir: tarif kurir sungguhan, atau perkiraan kasar per zona. */
export type Mode = 'live' | 'perkiraan';

export interface Balasan {
  mode: Mode;
  beratKg: number;
  zona: string | null;
  hasil: Tarif[];
  /** true kalau angkanya perkiraan zona, bukan tarif kurir. */
  perkiraan: boolean;
  /** 'NO_SERVICE', 'NO_ZONE', 'UPSTREAM_ERROR', atau null. */
  alasan: string | null;
  diambilPada: string;
}

/** API key dan area asal sekaligus ada kalau mode live bisa dipakai. */
export function siapLive(env: Record<string, string | undefined>): boolean {
  return Boolean(env.MENGANTAR_API_KEY && env.MENGANTAR_ORIGIN_ID);
}

/**
 * Balasan JSON.
 * `cache` menentukan header cache-control. Respons tarif diberi `s-maxage`
 * supaya edge Cloudflare menahan 15 menit, dengan `stale-if-error` supaya
 * pembeli tetap melihat tarif terakhir saat mengantar sedang mati.
 */
export function json(body: unknown, status = 200, cache = 'no-store'): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
    },
  });
}

/** Log terstruktur tanpa PII: id area, berat, jumlah kurir, durasi, status. */
export function catat(ev: Record<string, unknown>): void {
  console.log(JSON.stringify({ t: new Date().toISOString(), ...ev }));
}

/** Produk yang ada di katalog, atau null. */
export function produkBySlug(slug: string): { slug: string; beratGram: number } | null {
  const meta = KATALOG.produk?.find((p) => p.slug === slug);
  if (!meta) return null;
  return { slug: meta.slug, beratGram: meta.beratGram ?? BERAT_DEFAULT };
}

/** Berat kirim dalam kilogram, dihitung server dari data produk. */
export function beratKgUntuk(beratGram: number, qty: number): number {
  return hitungBeratKg(beratGram, qty, BERAT_KEMASAN);
}

/** Satu tarif perkiraan zona, dibungkus supaya bentuknya sama dengan tarif kurir. */
export function tarifPerkiraan(zona: Zona, beratKg: number): Tarif[] {
  const t = tarifZona(zona, beratKg);
  if (!t) return [];
  return [
    {
      kurir: t.label,
      layanan: 'Perkiraan',
      harga: t.harga,
      eta: null,
      cod: false,
    },
  ];
}

/**
 * Zona dari id area wilayah lokal (`w:32.3201` untuk kabupaten/kota,
 * `w:p:32` untuk provinsi). Id sudah dipetakan ke zona saat data wilayah dibuat.
 */
export function paketZona(dest: string): Zona | null {
  const id = dest.slice(2);
  if (id.startsWith('p:')) {
    const p = WILAYAH.provinsi?.find((x) => x.id === id.slice(2));
    return p ? p.zona : null;
  }
  const k = WILAYAH.kabupaten?.find((x) => x.id === id);
  return k ? k.zona : null;
}

/** Semua nilai teks di dalam satu objek, untuk pencocokan nama area. */
function teksNilai(nilai: unknown, kedalaman = 0): string[] {
  if (typeof nilai === 'string') return [nilai];
  if (!nilai || typeof nilai !== 'object' || kedalaman > 2) return [];
  const hasil: string[] = [];
  for (const v of Object.values(nilai as Record<string, unknown>)) {
    hasil.push(...teksNilai(v, kedalaman + 1));
  }
  return hasil;
}

/** Cari array pertama di dalam respons, untuk parsing data area mengantar. */
function cariArray(nilai: unknown, kedalaman = 0): unknown[] {
  if (Array.isArray(nilai)) return nilai;
  if (!nilai || typeof nilai !== 'object' || kedalaman > 3) return [];
  const isi = Object.values(nilai as Record<string, unknown>);
  for (const v of isi) if (Array.isArray(v)) return v;
  for (const v of isi) {
    const found = cariArray(v, kedalaman + 1);
    if (found.length) return found;
  }
  return [];
}

function ambilIdArea(item: Record<string, unknown>): string {
  for (const k of ['_id', 'id', 'area_id', 'areaId', 'address_id']) {
    const v = item[k];
    if (typeof v === 'string' && isAreaMengantar(v)) return v;
  }
  return '';
}

/** Nama area yang enak dibaca, dari beberapa kemungkinan field. */
function ambilNamaArea(item: Record<string, unknown>): string {
  for (const k of ['name', 'formatted', 'label', 'full_address', 'address', 'sub_district', 'district']) {
    const v = item[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

/** Panggil upstream dengan batas waktu. Mengembalikan body JSON atau null. */
async function panggil(url: URL, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * GET /api/area?keyword=<kata>
 *
 * Mencari area tujuan. Mode live memakai `/address/search` mengantar, mode
 * perkiraan memakai dataset wilayah lokal. Kalau upstream gagal, pencarian
 * turun ke mode perkiraan supaya pembeli tetap bisa memilih tujuan.
 */
export async function tanganiArea({ request, env }: KonteksFungsi): Promise<Response> {
  if (request.method !== 'GET') {
    return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  }

  const url = new URL(request.url);
  const keyword = (url.searchParams.get('keyword') ?? '').trim();

  if (!keyword) {
    return json({ error: { code: 'INVALID_KEYWORD' } }, 400);
  }
  if (keyword.length < 2) {
    return json({ mode: siapLive(env) ? 'live' : 'perkiraan', hasil: [] }, 200);
  }

  const mode = siapLive(env) ? 'live' : 'perkiraan';
  let hasil: Area[] = [];
  let modeDipakai: Mode = mode;

  if (mode === 'live') {
    try {
      const alamat = new URL(`${BASE_MENGANTAR}/api/public/${env.MENGANTAR_API_KEY}/address/search`);
      alamat.searchParams.set('keyword', keyword);
      const body = (await panggil(alamat, TIMEOUT_UPSTREAM_MS)) as { data?: unknown };
      const items = cariArray(body?.data ?? body);
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const row = item as Record<string, unknown>;
        const id = ambilIdArea(row);
        if (!id) continue;
        const nama = ambilNamaArea(row);
        const zona = teksNilai(row).map((t) => zonaDariNama(WILAYAH, t)).find((z) => z !== null) ?? null;
        const provinsi =
          (typeof row.province === 'string' && row.province) ||
          (typeof row.provinsi === 'string' && row.provinsi) ||
          (typeof row.provinceName === 'string' && row.provinceName) ||
          (zona ? labelZona(zona) : '');
        hasil.push({ id, nama, provinsi, zona: zona ?? 'jawa' });
        if (hasil.length >= BATAS_AREA) break;
      }
    } catch (e) {
      catat({ ev: 'area-upstream-gagal', pesan: String((e as Error)?.message ?? e) });
      hasil = [];
    }
  }

  // Mode perkiraan, atau live yang gagal: pakai dataset wilayah lokal.
  if (!hasil.length) {
    hasil = cariWilayah(WILAYAH, keyword, BATAS_AREA);
    modeDipakai = 'perkiraan';
  }

  catat({ ev: 'area', mode: modeDipakai, jumlah: hasil.length });
  return json({ mode: modeDipakai, hasil }, 200, 'public, s-maxage=1800');
}

/**
 * GET /api/ongkir
 *
 * Query: `dest` (id area tujuan), `slug` (produk), `qty` (jumlah, 1 sampai 10),
 * `nama` (label area tujuan, dipakai untuk fallback zona).
 *
 * Berat tidak pernah datang dari browser. Server yang menghitungnya dari
 * `src/data/katalog.json`, jadi pembeli tidak bisa mengarang ongkir 1 gram.
 *
 * Status:
 *   200  `{ mode, beratKg, zona, hasil, perkiraan, alasan, diambilPada }`
 *   400  `INVALID_DEST` | `UNKNOWN_PRODUCT` | `INVALID_QTY`
 *   502  `UPSTREAM_ERROR` (dengan `fallback` kalau zona diketahui)
 *   504  `UPSTREAM_TIMEOUT` (dengan `fallback` kalau zona diketahui)
 */
export async function tanganiOngkir({ request, env }: KonteksFungsi): Promise<Response> {
  if (request.method !== 'GET') {
    return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  }

  const url = new URL(request.url);
  const dest = (url.searchParams.get('dest') ?? '').trim();
  const slug = (url.searchParams.get('slug') ?? '').trim();
  const nama = (url.searchParams.get('nama') ?? '').trim();
  const qtyRaw = url.searchParams.get('qty');

  if (!isAreaMengantar(dest) && !isAreaWilayah(dest)) {
    return json({ error: { code: 'INVALID_DEST' } }, 400);
  }

  const produk = produkBySlug(slug);
  if (!produk) {
    return json({ error: { code: 'UNKNOWN_PRODUCT' } }, 400);
  }

  const qty = qtyRaw === null ? 1 : Number(qtyRaw);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
    return json({ error: { code: 'INVALID_QTY' } }, 400);
  }

  const beratKg = beratKgUntuk(produk.beratGram, qty);
  const mode: Mode = siapLive(env) ? 'live' : 'perkiraan';

  // Zona hanya perlu dicari kalau tarif live tidak tersedia.
  const zona: Zona | null = nama ? zonaDariNama(WILAYAH, nama) : null;

  // Area dari dataset wilayah lokal: tarif per zona, tanpa memanggil upstream.
  if (isAreaWilayah(dest)) {
    const paket = paketZona(dest);
    if (!paket) return json({ error: { code: 'INVALID_DEST' } }, 400);
    const body: Balasan = {
      mode: 'perkiraan',
      beratKg,
      zona: paket,
      hasil: tarifPerkiraan(paket, beratKg),
      perkiraan: true,
      alasan: null,
      diambilPada: new Date().toISOString(),
    };
    catat({ ev: 'ongkir', mode: 'perkiraan', dest, beratKg, kurir: 1 });
    return json(body, 200, 'public, s-maxage=900');
  }

  // Mode live: tarif kurir sungguhan dari mengantar.
  if (mode === 'live') {
    const mulai = Date.now();
    const hasil = await ambilTarif(env, dest, beratKg);
    const ms = Date.now() - mulai;

    if (hasil.ok) {
      catat({ ev: 'ongkir', mode: 'live', dest, beratKg, kurir: hasil.tarif.length, ms });
      const body: Balasan = {
        mode: 'live',
        beratKg,
        zona,
        hasil: hasil.tarif,
        perkiraan: false,
        alasan: hasil.tarif.length ? null : 'NO_SERVICE',
        diambilPada: new Date().toISOString(),
      };
      return json(body, 200, 'public, s-maxage=900, stale-while-revalidate=3600, stale-if-error=86400');
    }

    // Upstream gagal: turun ke tarif zona kalau zona diketahui.
    catat({ ev: 'ongkir-upstream-gagal', dest, beratKg, ms, kode: hasil.kode });
    if (!zona) {
      return json({ error: { code: hasil.kode } }, hasil.kode === 'UPSTREAM_TIMEOUT' ? 504 : 502);
    }
    return json(
      {
        error: { code: hasil.kode },
        fallback: tarifPerkiraan(zona, beratKg).map((t) => ({ ...t, mode: 'perkiraan', beratKg, zona })),
      },
      hasil.kode === 'UPSTREAM_TIMEOUT' ? 504 : 502,
    );
  }

  // Belum ada API key: tarif perkiraan dari zona.
  const paket = paketZona(dest);
  if (!paket) return json({ error: { code: 'INVALID_DEST' } }, 400);
  const body: Balasan = {
    mode: 'perkiraan',
    beratKg,
    zona: paket,
    hasil: tarifPerkiraan(paket, beratKg),
    perkiraan: true,
    alasan: null,
    diambilPada: new Date().toISOString(),
  };
  catat({ ev: 'ongkir', mode: 'perkiraan', dest, beratKg, kurir: 1 });
  return json(body, 200, 'public, s-maxage=900');
}

/** Hasil permintaan tarif ke mengantar. */
export type HasilTarif =
  | { ok: true; tarif: Tarif[] }
  | { ok: false; kode: 'UPSTREAM_TIMEOUT' | 'UPSTREAM_ERROR' };

/**
 * Minta tarif semua kurir ke mengantar.
 * Berat dikirim dalam kilogram, `COD_AMOUNT` tidak dikirim supaya ongkos COD
 * tidak ikut terhitung.
 */
export async function ambilTarif(
  env: Record<string, string | undefined>,
  destinationId: string,
  beratKg: number,
): Promise<HasilTarif> {
  const url = new URL(`${BASE_MENGANTAR}/api/public/${env.MENGANTAR_API_KEY}/order/estimate`);
  url.searchParams.set('origin_id', env.MENGANTAR_ORIGIN_ID!);
  url.searchParams.set('destination_id', destinationId);
  url.searchParams.set('weight', String(beratKg));
  url.searchParams.set('courier', 'all');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_UPSTREAM_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!res.ok) return { ok: false, kode: 'UPSTREAM_ERROR' };
    const body = (await res.json()) as { success?: boolean; data?: unknown };
    if (!body || body.success !== true || !body.data) return { ok: false, kode: 'UPSTREAM_ERROR' };
    return { ok: true, tarif: petakanResponMengantar(body.data) };
  } catch (e) {
    const pesan = String((e as Error)?.message ?? e);
    if (pesan.includes('abort') || (e as Error)?.name === 'AbortError') {
      return { ok: false, kode: 'UPSTREAM_TIMEOUT' };
    }
    return { ok: false, kode: 'UPSTREAM_ERROR' };
  } finally {
    clearTimeout(timer);
  }
}
