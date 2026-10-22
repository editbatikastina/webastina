/**
 * GET /api/area?q=pekalongan: Cloudflare Pages Function.
 *
 * Tujuan:
 * - Cari ID area tujuan untuk /api/ongkir tanpa membocorkan API key.
 * - Kembalikan label yang bisa dibaca manusia, bukan dump data mentah.
 * - mengantar adalah sumber utama. Kalau key belum diset atau permintaan
 *   gagal, coba RajaOngkir. Kalau keduanya tidak siap, jawab 503 supaya
 *   halaman keranjang bisa menawarkan perkiraan zona.
 *
 * Env yang dibaca:
 * - MENGANTAR_API_KEY
 * - MENGANTAR_BASE_URL (hanya untuk pengujian lokal dengan server tiruan)
 * - RAJAONGKIR_API_KEY
 * - RAJAONGKIR_ORIGIN_ID
 * - RAJAONGKIR_BASE_URL (hanya untuk pengujian lokal dengan server tiruan)
 */
import { RAJA_BASE, cariTujuanRaja } from '../_lib/rajaongkir.js';

const BASE = 'https://api-public.mengantar.com';
const TIMEOUT_MS = 5000;
const TTL_DETIK = 60 * 60;
const TTL_CADANGAN_DETIK = 5 * 60;
const MAKS_SARAN = 5;
const MAKS_KATA = 60;
const CACHE_HEADER =
  'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400';
const CACHE_HEADER_CADANGAN =
  'public, max-age=0, s-maxage=300, stale-while-revalidate=3600';

const headerCache = (provider) =>
  provider === 'raja' ? CACHE_HEADER_CADANGAN : CACHE_HEADER;

const json = (body, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
    },
  });

const galat = (code, message, status = 400) =>
  json({ suggestions: [], error: { code, message } }, status);

const teks = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

/** Bedakan cache produksi dan server tiruan supaya hasil uji tidak tercampur. */
const kunciSumber = (base, asli) =>
  base === asli ? 'prod' : `uji-${encodeURIComponent(base)}`;

function normalisasiMengantar(data) {
  if (!Array.isArray(data)) return [];

  const peta = new Map();

  for (const baris of data) {
    if (!baris || typeof baris !== 'object') continue;

    const id = teks(baris._id);
    if (!/^[a-f0-9]{24}$/i.test(id) || peta.has(id)) continue;

    const label = [
      baris.SUBDISTRICT_NAME,
      baris.DISTRICT_NAME,
      baris.CITY_NAME,
      baris.PROVINCE_NAME,
    ]
      .map(teks)
      .filter(Boolean)
      .join(', ');

    if (!label) continue;

    peta.set(id, {
      id,
      provider: 'mengantar',
      label,
      kota: teks(baris.CITY_NAME) || null,
      provinsi: teks(baris.PROVINCE_NAME) || null,
      kodePos: teks(baris.ZIP_CODE) || null,
    });

    if (peta.size >= MAKS_SARAN) break;
  }

  return [...peta.values()];
}

function normalisasiRaja(data) {
  if (!Array.isArray(data)) return [];

  const peta = new Map();

  for (const baris of data) {
    if (!baris || typeof baris !== 'object') continue;

    const id = Number(baris.id);
    if (!Number.isInteger(id) || id <= 0) continue;

    const kunci = String(id);
    if (peta.has(kunci)) continue;

    const label = [
      baris.subdistrict_name,
      baris.district_name,
      baris.city_name,
      baris.province_name,
    ]
      .map(teks)
      .filter(Boolean)
      .join(', ');

    if (!label) continue;

    peta.set(kunci, {
      id: kunci,
      provider: 'raja',
      label,
      kota: teks(baris.city_name) || null,
      provinsi: teks(baris.province_name) || null,
      kodePos: teks(baris.zip_code) || null,
    });

    if (peta.size >= MAKS_SARAN) break;
  }

  return [...peta.values()];
}

async function bacaCache(cacheKey) {
  try {
    if (typeof caches === 'undefined' || !caches.default) return null;
    const res = await caches.default.match(cacheKey);
    if (!res) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function tulisCache(cacheKey, data, ttlDetik = TTL_DETIK) {
  try {
    if (typeof caches === 'undefined' || !caches.default) return;
    await caches.default.put(
      cacheKey,
      new Response(JSON.stringify(data), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `max-age=${ttlDetik}`,
        },
      }),
    );
  } catch {
    /* Cache adalah percepatan, bukan syarat. */
  }
}

async function ambilMengantar({ key, kata, base }) {
  const url = new URL(`${base}/api/public/${encodeURIComponent(key)}/address/search`);
  url.searchParams.set('keyword', kata);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });

    if (!res.ok) return { error: 'UPSTREAM_HTTP' };

    const body = await res.json();
    if (!body || body.success === false || !Array.isArray(body.data)) {
      return { error: 'UPSTREAM_INVALID' };
    }

    return { data: body.data };
  } catch (error) {
    return { error: error?.name === 'AbortError' ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR' };
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

  if (request.method !== 'GET') {
    return galat('METHOD_NOT_ALLOWED', 'Gunakan GET.', 405);
  }

  const url = new URL(request.url);
  const kata = teks(url.searchParams.get('q')).replace(/\s+/g, ' ');

  if (kata.length < 2) {
    return galat('INVALID_QUERY', 'Ketik minimal 2 huruf.', 400);
  }

  if (kata.length > MAKS_KATA) {
    return galat('INVALID_QUERY', 'Kata kunci terlalu panjang.', 400);
  }

  const key = typeof env?.MENGANTAR_API_KEY === 'string' ? env.MENGANTAR_API_KEY.trim() : '';
  const rajaKey =
    typeof env?.RAJAONGKIR_API_KEY === 'string' ? env.RAJAONGKIR_API_KEY.trim() : '';
  const rajaOrigin =
    typeof env?.RAJAONGKIR_ORIGIN_ID === 'string' ? env.RAJAONGKIR_ORIGIN_ID.trim() : '';
  const rajaSiap = Boolean(rajaKey && /^\d{1,12}$/.test(rajaOrigin));

  if (!key && !rajaSiap) {
    return galat(
      'AREA_NOT_CONFIGURED',
      'Pencarian area belum aktif. Pakai perkiraan zona.',
      503,
    );
  }

  /**
   * Hanya untuk pengujian lokal dengan server tiruan. Di produksi biarkan
   * kosong supaya selalu memakai host aslinya.
   */
  const baseUji =
    typeof env?.MENGANTAR_BASE_URL === 'string' &&
    /^https?:\/\//i.test(env.MENGANTAR_BASE_URL.trim())
      ? env.MENGANTAR_BASE_URL.trim().replace(/\/$/, '')
      : BASE;
  const rajaBase =
    typeof env?.RAJAONGKIR_BASE_URL === 'string' &&
    /^https?:\/\//i.test(env.RAJAONGKIR_BASE_URL.trim())
      ? env.RAJAONGKIR_BASE_URL.trim().replace(/\/$/, '')
      : RAJA_BASE;

  const versi = [
    'v2',
    kunciSumber(baseUji, BASE),
    kunciSumber(rajaBase, RAJA_BASE),
    key ? 'm1' : 'm0',
    rajaSiap ? 'r1' : 'r0',
  ].join('-');
  const cacheKey = new Request(
    `https://area.internal/${versi}/${encodeURIComponent(kata.toLowerCase())}`,
  );

  const cached = await bacaCache(cacheKey);
  if (cached) {
    return json({ ...cached, cached: true }, 200, headerCache(cached.provider));
  }

  let data = null;
  let provider = null;
  let error = null;

  if (key) {
    const hasil = await ambilMengantar({ key, kata, base: baseUji });

    if (hasil.data) {
      data = normalisasiMengantar(hasil.data);
      provider = 'mengantar';
    } else {
      error = hasil.error;
    }
  }

  if ((!data || data.length === 0) && rajaSiap) {
    const hasil = await cariTujuanRaja({
      key: rajaKey,
      kata,
      base: rajaBase,
      limit: 10,
      timeoutMs: TIMEOUT_MS,
    });

    if (hasil.data) {
      data = normalisasiRaja(hasil.data);
      provider = 'raja';
    } else {
      error = error || hasil.error;
    }
  }

  if (!data) {
    const pesan =
      error === 'UPSTREAM_TIMEOUT' || error === 'RAJA_TIMEOUT'
        ? 'Pencarian area melebihi batas waktu.'
        : error === 'RAJA_AUTH' || error === 'RAJA_LIMIT' || error === 'RAJA_INVALID_COURIER'
          ? 'Pencarian area cadangan belum siap.'
          : 'Pencarian area sedang tidak bisa dihubungi.';
    return galat(error || 'UPSTREAM_ERROR', pesan, 502);
  }

  const payload = {
    suggestions: data,
    provider,
    fetchedAt: new Date().toISOString(),
  };

  await tulisCache(
    cacheKey,
    payload,
    provider === 'raja' ? TTL_CADANGAN_DETIK : TTL_DETIK,
  );

  return json(payload, 200, headerCache(provider));
}
