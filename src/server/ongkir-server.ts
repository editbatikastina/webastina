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

/**
 * Basis URL mengantar. `MENGANTAR_BASE_URL` hanya untuk server tiruan lokal;
 * di produksi nilainya kosong sehingga selalu memakai `BASE_MENGANTAR`.
 */
export function dasarMengantar(env: Record<string, string | undefined>): string {
  const nilai = envBersih(env, 'MENGANTAR_BASE_URL');
  if (/^https?:\/\//i.test(nilai)) return nilai.replace(/\/+$/, '');
  return BASE_MENGANTAR;
}

/**
 * Nilai env yang sudah dirapikan.
 *
 * Panel Cloudflare kadang menyimpan nilai dengan spasi atau baris baru di
 * ujung. Nilai seperti itu tetap "ada", tetapi URL yang dibentuk jadi rusak,
 * jadi semua pembacaan rahasia lewat fungsi ini.
 */
export function envBersih(env: Record<string, string | undefined>, nama: string): string {
  const nilai = env[nama];
  return typeof nilai === 'string' ? nilai.trim() : '';
}

/** Batas waktu satu panggilan ke mengantar, dalam milidetik. */
export const TIMEOUT_UPSTREAM_MS = 6000;

/** Batas jumlah hasil pencarian area. */
export const BATAS_AREA = 8;

/** Batas keranjang yang boleh dicek ongkirnya, sama dengan aturan halaman keranjang. */
export const MAKS_BARIS = 20;
export const MAKS_QTY = 10;
export const MAKS_TOTAL_QTY = 50;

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
  /** `NO_SERVICE` kalau mengantar menjawab tapi tidak ada kurir, selain itu null. */
  alasan: string | null;
  diambilPada: string;
}

/**
 * Pencarian area hanya butuh API key: endpoint `/address/search` tidak memakai
 * area asal. Memisahkan syarat ini membuat area live tetap bisa dipakai walau
 * `MENGANTAR_ORIGIN_ID` belum diisi.
 */
export function siapCari(env: Record<string, string | undefined>): boolean {
  return Boolean(envBersih(env, 'MENGANTAR_API_KEY'));
}

/** Tarif live butuh API key dan area asal sekaligus. */
export function siapTarif(env: Record<string, string | undefined>): boolean {
  return Boolean(envBersih(env, 'MENGANTAR_API_KEY') && envBersih(env, 'MENGANTAR_ORIGIN_ID'));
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

/** Satu baris keranjang yang dikirim browser: slug dan jumlah saja. */
export interface ItemMinta {
  slug: string;
  qty: number;
}

/**
 * Berat total satu keranjang, dalam kilogram. Kemasan dihitung sekali saja,
 * bukan per baris. Produk yang tidak ada di katalog diabaikan di sini karena
 * validasinya sudah dilakukan sebelum fungsi ini dipanggil.
 */
export function beratTotalKg(items: ItemMinta[]): number {
  let gram = 0;
  for (const item of items) {
    const produk = produkBySlug(item.slug);
    if (produk) gram += produk.beratGram * item.qty;
  }
  return hitungBeratKg(gram, 1, BERAT_KEMASAN);
}

/** Harga jual tarif live: tambah biaya penanganan, bulatkan ke atas Rp500. */
export function hargaJual(harga: number, handling: number): number {
  return Math.ceil((Math.max(0, harga) + Math.max(0, handling)) / 500) * 500;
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
  // Bentuk asli mengantar: nama bertingkat dari kecamatan sampai provinsi.
  const bagian = [item.SUBDISTRICT_NAME, item.DISTRICT_NAME, item.CITY_NAME, item.PROVINCE_NAME]
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter(Boolean);
  if (bagian.length) return bagian.join(', ');

  for (const k of ['name', 'formatted', 'label', 'full_address', 'address', 'sub_district', 'district']) {
    const v = item[k];
    if (typeof v === 'string' && v.trim()) return v.trim();
  }
  return '';
}

/** Galat dari upstream yang membawa status HTTP dan pesan singkatnya. */
export class GalatUpstream extends Error {
  readonly status: number;
  readonly pesan: string;

  constructor(status: number, pesan: string) {
    super(`upstream ${status}${pesan ? `: ${pesan}` : ''}`);
    this.name = 'GalatUpstream';
    this.status = status;
    this.pesan = pesan;
  }
}

/** Pesan galat dari body JSON upstream, dipotong supaya log tetap ringkas. */
async function pesanGalat(res: Response): Promise<string> {
  try {
    const isi = (await res.json()) as { message?: unknown; error?: unknown };
    if (typeof isi?.message === 'string') return isi.message.trim().slice(0, 120);
    if (typeof isi?.error === 'string') return isi.error.trim().slice(0, 120);
  } catch {
    /* body bukan JSON, biarkan kosong */
  }
  return '';
}

/** Panggil upstream dengan batas waktu. Mengembalikan body JSON atau null. */
async function panggil(url: URL, timeoutMs: number): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new GalatUpstream(res.status, await pesanGalat(res));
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
    return json({ mode: siapCari(env) ? 'live' : 'perkiraan', hasil: [] }, 200);
  }

  const mode: Mode = siapCari(env) ? 'live' : 'perkiraan';
  let hasil: Area[] = [];
  let modeDipakai: Mode = mode;
  let alasan: 'NO_KEY' | 'UPSTREAM_TIMEOUT' | 'UPSTREAM_ERROR' | 'EMPTY' | null =
    mode === 'live' ? null : 'NO_KEY';
  /** Status dan pesan upstream saat pencarian gagal, untuk diagnosa operator. */
  let upstream: { status: number | null; pesan: string } | null = null;

  if (mode === 'live') {
    try {
      const alamat = new URL(`${dasarMengantar(env)}/api/public/${envBersih(env, 'MENGANTAR_API_KEY')}/address/search`);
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
          (typeof row.PROVINCE_NAME === 'string' && row.PROVINCE_NAME) ||
          (typeof row.province === 'string' && row.province) ||
          (typeof row.provinsi === 'string' && row.provinsi) ||
          (typeof row.provinceName === 'string' && row.provinceName) ||
          (zona ? labelZona(zona) : '');
        hasil.push({ id, nama, provinsi, zona: zona ?? 'jawa' });
        if (hasil.length >= BATAS_AREA) break;
      }
    } catch (e) {
      const nama = (e as Error)?.name;
      alasan = nama === 'AbortError' ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR';
      const status = e instanceof GalatUpstream ? e.status : null;
      const pesan = e instanceof GalatUpstream ? e.pesan : String((e as Error)?.message ?? e).slice(0, 120);
      upstream = { status, pesan };
      catat({ ev: 'area-upstream-gagal', alasan, status, pesan });
      hasil = [];
    }
    if (!hasil.length && !alasan) alasan = 'EMPTY';
  }

  // Mode perkiraan, atau live yang gagal: pakai dataset wilayah lokal.
  if (!hasil.length) {
    hasil = cariWilayah(WILAYAH, keyword, BATAS_AREA);
    modeDipakai = 'perkiraan';
    if (!alasan) alasan = 'EMPTY';
  }

  catat({
    ev: 'area',
    mode: modeDipakai,
    alasan,
    jumlah: hasil.length,
    key: siapCari(env),
    origin: Boolean(envBersih(env, 'MENGANTAR_ORIGIN_ID')),
  });
  return json(
    { mode: modeDipakai, hasil, alasan, ...(upstream ? { upstream } : {}) },
    200,
    'public, s-maxage=1800',
  );
}

/**
 * GET atau POST /api/ongkir
 *
 * Query GET: `dest` (id area tujuan), `nama` (label tujuan untuk fallback zona),
 * lalu salah satu dari:
 * - `slug` + `qty` untuk satu produk, atau
 * - `items=slug:qty,slug:qty` untuk banyak baris.
 *
 * Body POST JSON: `{ dest, nama, items: [{ slug, qty }] }`.
 *
 * Berat tidak pernah datang dari browser. Server yang menghitungnya dari
 * `src/data/katalog.json`, jadi pembeli tidak bisa mengarang ongkir 1 gram.
 *
 * Status:
 *   200  `{ mode, beratKg, zona, hasil, perkiraan, alasan, diambilPada }`
 *   400  `INVALID_DEST` | `EMPTY_CART` | `TOO_MANY_ITEMS` | `UNKNOWN_PRODUCT`
 *        | `INVALID_QTY` | `TOO_MANY_UNITS`
 *   502  `UPSTREAM_ERROR` (dengan `fallback` kalau zona diketahui)
 *   504  `UPSTREAM_TIMEOUT` (dengan `fallback` kalau zona diketahui)
 */
export async function tanganiOngkir({ request, env }: KonteksFungsi): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return json({ error: { code: 'METHOD_NOT_ALLOWED' } }, 405);
  }

  const minta = await bacaMinta(request);
  if (minta instanceof Response) return minta;

  const dest = minta.dest.slice(0, 64);
  if (!isAreaMengantar(dest) && !isAreaWilayah(dest)) {
    return json({ error: { code: 'INVALID_DEST' } }, 400);
  }

  const valid = validasiItems(minta.items);
  if (valid.error) return valid.error;
  const beratKg = valid.beratKg!;

  const mode: Mode = siapTarif(env) ? 'live' : 'perkiraan';

  // Zona hanya perlu dicari kalau tarif live tidak tersedia.
  const zona: Zona | null = minta.nama ? zonaDariNama(WILAYAH, minta.nama) : null;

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
    catat({ ev: 'ongkir', mode: 'perkiraan', dest, beratKg, baris: minta.items.length, kurir: 1 });
    return json(body, 200, 'public, s-maxage=900');
  }

  // Mode live: tarif kurir sungguhan dari mengantar.
  if (mode === 'live') {
    const mulai = Date.now();
    const hasil = await ambilTarif(env, dest, beratKg);
    const ms = Date.now() - mulai;

    if (hasil.ok) {
      catat({
        ev: 'ongkir',
        mode: 'live',
        dest,
        beratKg,
        baris: minta.items.length,
        kurir: hasil.tarif.length,
        ms,
      });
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
    catat({ ev: 'ongkir-upstream-gagal', dest, beratKg, ms, kode: hasil.kode, status: hasil.status, pesan: hasil.pesan });
    const galat = { status: hasil.status, pesan: hasil.pesan };
    if (!zona) {
      return json(
        { error: { code: hasil.kode }, upstream: galat },
        hasil.kode === 'UPSTREAM_TIMEOUT' ? 504 : 502,
      );
    }
    return json(
      {
        error: { code: hasil.kode },
        upstream: galat,
        fallback: tarifPerkiraan(zona, beratKg).map((t) => ({ ...t, mode: 'perkiraan', beratKg, zona })),
      },
      hasil.kode === 'UPSTREAM_TIMEOUT' ? 504 : 502,
    );
  }

  // Belum ada kredensial lengkap: tarif perkiraan dari zona.
  // `dest` bisa berupa id area mengantar (hasil pencarian live) sementara
  // `MENGANTAR_ORIGIN_ID` belum diisi. Zona dari `nama` tetap dipakai supaya
  // pembeli melihat perkiraan, bukan galat "pilih area tujuan".
  const paket = paketZona(dest) ?? zona;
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
  catat({ ev: 'ongkir', mode: 'perkiraan', dest, beratKg, baris: minta.items.length, kurir: 1 });
  return json(body, 200, 'public, s-maxage=900');
}

/** Permintaan ongkir yang sudah dibaca dari query atau body. */
interface MintaOngkir {
  dest: string;
  nama: string;
  items: ItemMinta[];
}

function uraiItemsQuery(raw: string): ItemMinta[] {
  return raw
    .split(',')
    .map((bagian) => bagian.trim())
    .filter(Boolean)
    .map((bagian) => {
      const [slug, qty] = bagian.split(':');
      return { slug: (slug ?? '').trim(), qty: qty ? Number(qty) : 1 };
    });
}

function bacaItemsBody(nilai: unknown): ItemMinta[] | null {
  if (!Array.isArray(nilai)) return null;
  return nilai.map((baris) => {
    const row = (baris && typeof baris === 'object' ? baris : {}) as Record<string, unknown>;
    return {
      slug: typeof row.slug === 'string' ? row.slug.trim() : '',
      qty: Number(row.qty ?? 1),
    };
  });
}

/** Baca permintaan GET/POST tanpa pernah mempercayai berat dari browser. */
async function bacaMinta(request: Request): Promise<MintaOngkir | Response> {
  const url = new URL(request.url);
  let body: Record<string, unknown> | null = null;

  if (request.method === 'POST') {
    try {
      const isi: unknown = await request.json();
      if (!isi || typeof isi !== 'object' || Array.isArray(isi)) {
        return json({ error: { code: 'INVALID_BODY' } }, 400);
      }
      body = isi as Record<string, unknown>;
    } catch {
      return json({ error: { code: 'INVALID_BODY' } }, 400);
    }
  }

  const ambil = (nama: string): string => {
    const dariBody = body?.[nama];
    if (typeof dariBody === 'string') return dariBody.trim();
    if (typeof dariBody === 'number') return String(dariBody);
    return (url.searchParams.get(nama) ?? '').trim();
  };

  const dariBody = bacaItemsBody(body?.items);
  const items =
    dariBody ??
    (typeof body?.slug === 'string'
      ? [{ slug: body.slug.trim(), qty: Number(body.qty ?? 1) }]
      : url.searchParams.has('items')
        ? uraiItemsQuery(url.searchParams.get('items') ?? '')
        : url.searchParams.has('slug')
          ? [
              {
                slug: (url.searchParams.get('slug') ?? '').trim(),
                qty: Number(url.searchParams.get('qty') ?? 1),
              },
            ]
          : []);

  return { dest: ambil('dest'), nama: ambil('nama'), items };
}

/** Validasi isi keranjang dan hitung berat kirimnya di server. */
function validasiItems(items: ItemMinta[]): { beratKg?: number; error?: Response } {
  if (items.length === 0) {
    return { error: json({ error: { code: 'EMPTY_CART' } }, 400) };
  }
  if (items.length > MAKS_BARIS) {
    return { error: json({ error: { code: 'TOO_MANY_ITEMS' } }, 400) };
  }

  let totalQty = 0;
  for (const item of items) {
    if (!item.slug || !produkBySlug(item.slug)) {
      return { error: json({ error: { code: 'UNKNOWN_PRODUCT', slug: item.slug } }, 400) };
    }
    if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAKS_QTY) {
      return { error: json({ error: { code: 'INVALID_QTY' } }, 400) };
    }
    totalQty += item.qty;
  }
  if (totalQty > MAKS_TOTAL_QTY) {
    return { error: json({ error: { code: 'TOO_MANY_UNITS' } }, 400) };
  }

  return { beratKg: beratTotalKg(items) };
}

/** Hasil permintaan tarif ke mengantar. */
export type HasilTarif =
  | { ok: true; tarif: Tarif[] }
  | {
      ok: false;
      kode: 'UPSTREAM_TIMEOUT' | 'UPSTREAM_ERROR';
      /** Status HTTP upstream, null kalau gagal sebelum ada balasan. */
      status: number | null;
      /** Pesan singkat dari upstream, untuk log dan diagnosa. */
      pesan: string;
    };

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
  const kunci = envBersih(env, 'MENGANTAR_API_KEY');
  const url = new URL(`${dasarMengantar(env)}/api/public/${kunci}/order/estimate`);
  url.searchParams.set('origin_id', envBersih(env, 'MENGANTAR_ORIGIN_ID'));
  url.searchParams.set('destination_id', destinationId);
  url.searchParams.set('weight', String(beratKg));
  url.searchParams.set('courier', 'all');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_UPSTREAM_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { accept: 'application/json' } });
    if (!res.ok) {
      return { ok: false, kode: 'UPSTREAM_ERROR', status: res.status, pesan: await pesanGalat(res) };
    }
    const body = (await res.json()) as { success?: boolean; data?: unknown };
    if (!body || body.success !== true || !body.data) {
      return { ok: false, kode: 'UPSTREAM_ERROR', status: res.status, pesan: 'balasan tanpa data' };
    }

    // Biaya penanganan hanya untuk tarif live, lalu dibulatkan ke atas Rp500.
    const handling = Math.max(0, Number(env.MENGANTAR_HANDLING_RP) || 0);
    const tarif = petakanResponMengantar(body.data).map((t) => ({
      ...t,
      harga: hargaJual(t.harga, handling),
    }));
    return { ok: true, tarif };
  } catch (e) {
    const pesan = String((e as Error)?.message ?? e);
    if (pesan.includes('abort') || (e as Error)?.name === 'AbortError') {
      return { ok: false, kode: 'UPSTREAM_TIMEOUT', status: null, pesan: 'timeout' };
    }
    return { ok: false, kode: 'UPSTREAM_ERROR', status: null, pesan: pesan.slice(0, 120) };
  } finally {
    clearTimeout(timer);
  }
}
