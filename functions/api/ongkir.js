/**
 * POST/GET /api/ongkir: Cloudflare Pages Function.
 *
 * Tujuan:
 * - Hitung berat dari data katalog di server, bukan dari angka kiriman browser.
 * - Panggil mengantar dari server. API key dan estimatedSpecialPrice tidak
 *   pernah keluar ke browser.
 * - Kalau mengantar gagal, coba RajaOngkir sebagai cadangan. Kalau keduanya
 *   tidak tersedia, kembalikan perkiraan zona yang jujur.
 *
 * Env yang dibaca:
 * - MENGANTAR_API_KEY
 * - MENGANTAR_ORIGIN_ID   (_id area asal dari /address/search, bukan pickup id)
 * - MENGANTAR_HANDLING_RP (opsional, biaya penanganan tetap; default 0)
 * - RAJAONGKIR_API_KEY
 * - RAJAONGKIR_ORIGIN_ID  (id kecamatan asal dari pencarian tujuan RajaOngkir)
 * - RAJAONGKIR_COURIERS   (opsional, daftar kode kurir dipisah titik dua)
 * - MENGANTAR_BASE_URL / RAJAONGKIR_BASE_URL (hanya untuk pengujian lokal)
 *
 * Catatan: endpoint ber-key mengembalikan harga tanpa ETA. ETA hanya ada di
 * respons publik. Kalau ETA tidak ada, kirim null, jangan mengarang.
 */
import katalog from '../../src/data/katalog.json';
import {
  RAJA_BASE,
  RAJA_COURIERS,
  ambilTarifRaja,
  cariTujuanRajaCocok,
  normalisasiTarifRaja,
} from '../_lib/rajaongkir.js';

const BASE = 'https://api-public.mengantar.com';
const MAKS_QTY = 10;
const MAKS_BARIS = 20;
const MAKS_TOTAL_QTY = 50;
const TIMEOUT_MS = 6000;
const RAJA_CARI_MS = 6000;
const RAJA_TARIF_MS = 4000;
const TOTAL_MS = 14000;
const TTL_DETIK = 15 * 60;
const STALE_DETIK = 24 * 60 * 60;
const CACHE_HEADER =
  'public, s-maxage=900, stale-while-revalidate=3600, stale-if-error=86400';

const BERAT_DEFAULT = Math.max(1, Number(katalog.beratDefaultGram) || 350);
const PACKING = Math.max(0, Number(katalog.packingGram) || 100);

/** Samakan dengan src/data/ongkir.ts. */
const ZONA = {
  jawa: { label: 'Jawa', price: 15000 },
  'luar-jawa': { label: 'Luar Jawa', price: 25000 },
};

const META = new Map(
  (katalog.produk ?? [])
    .filter((p) => p && p.slug && p.aktif !== false)
    .map((p) => [p.slug, p]),
);

const json = (body, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
    },
  });

const galat = (code, message, status = 400, tambahan = {}) =>
  json({ error: { code, message }, ...tambahan }, status);

const teks = (nilai, maks = 200) => {
  if (typeof nilai !== 'string') return '';
  return nilai.trim().replace(/\s+/g, ' ').slice(0, maks);
};

/** Bedakan cache produksi dan server tiruan supaya hasil uji tidak tercampur. */
const kunciSumber = (base, asli) =>
  base === asli ? 'prod' : `uji-${encodeURIComponent(base)}`;

function bacaPermintaan(url, body) {
  const dariBody = body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  const ambil = (nama) => {
    if (dariBody && dariBody[nama] !== undefined && dariBody[nama] !== null) {
      return dariBody[nama];
    }
    return url.searchParams.get(nama) ?? '';
  };

  const items = dariBody && Array.isArray(dariBody.items)
    ? dariBody.items
    : dariBody && typeof dariBody.slug === 'string'
      ? [{ slug: dariBody.slug, qty: dariBody.qty ?? 1 }]
      : url.searchParams.has('slug')
        ? [{ slug: url.searchParams.get('slug'), qty: url.searchParams.get('qty') ?? 1 }]
        : [];

  return {
    items,
    dest: teks(ambil('dest'), 64),
    zona: teks(ambil('zona'), 32).toLowerCase(),
    provider: teks(ambil('provider'), 16).toLowerCase(),
    destLabel: teks(ambil('destLabel'), 200),
    destKota: teks(ambil('destKota'), 100),
    destProvinsi: teks(ambil('destProvinsi'), 100),
    destKodePos: teks(ambil('destKodePos'), 10),
  };
}

function normalisasiItem(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: galat('EMPTY_CART', 'Keranjang belum berisi produk.') };
  }

  if (items.length > MAKS_BARIS) {
    return { error: galat('TOO_MANY_ITEMS', `Maksimal ${MAKS_BARIS} model per cek.`) };
  }

  const hasil = [];
  let totalQty = 0;

  for (const mentah of items) {
    if (!mentah || typeof mentah !== 'object') {
      return { error: galat('INVALID_ITEM', 'Ada baris keranjang yang tidak valid.') };
    }

    const slug = typeof mentah.slug === 'string' ? mentah.slug.trim() : '';
    const qty = Number(mentah.qty ?? 1);

    if (!slug || !META.has(slug)) {
      return { error: galat('UNKNOWN_PRODUCT', `Produk tidak dikenal: ${slug || '(kosong)'}.`) };
    }

    if (!Number.isInteger(qty) || qty < 1 || qty > MAKS_QTY) {
      return {
        error: galat('INVALID_QTY', `Jumlah harus bilangan bulat 1 sampai ${MAKS_QTY}.`),
      };
    }

    totalQty += qty;
    hasil.push({ slug, qty });
  }

  if (totalQty > MAKS_TOTAL_QTY) {
    return { error: galat('TOO_MANY_UNITS', `Total jumlah maksimal ${MAKS_TOTAL_QTY} buah per cek.`) };
  }

  return { items: hasil, totalQty };
}

function hitungBerat(items) {
  const gram = items.reduce((n, item) => {
    const meta = META.get(item.slug);
    const berat = Math.max(1, Number(meta?.beratGram) || BERAT_DEFAULT);
    return n + berat * item.qty;
  }, PACKING);

  return { gram, kg: Math.max(1, Math.ceil(gram / 1000)) };
}

/** Harga jual: biaya penanganan + pembulatan ke atas 500 rupiah. */
function hargaJual(base, handling) {
  const angka = Math.max(0, Number(base) || 0);
  if (angka <= 0) return 0;
  return Math.ceil((angka + handling) / 500) * 500;
}

/**
 * Cache menyimpan harga dasar, bukan harga jual, supaya perubahan
 * MENGANTAR_HANDLING_RP langsung berlaku tanpa menunggu cache kedaluwarsa.
 */
function normalisasiRates(data) {
  if (!data || typeof data !== 'object') return [];

  return Object.entries(data)
    .filter(([, row]) => row && !row.unsupported)
    .map(([courier, row]) => {
      const base = Number(row.estimatedSpecialPrice);
      if (!Number.isFinite(base) || base <= 0) return null;

      const etd =
        typeof row.estimatedDate === 'string' && row.estimatedDate.trim()
          ? row.estimatedDate.trim()
          : null;

      return {
        courier,
        service: null,
        base,
        etd,
        cod: row.unsupported_cod === false,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.base - b.base || a.courier.localeCompare(b.courier))
    .slice(0, 12);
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

async function tulisCache(cacheKey, data, ttl = STALE_DETIK) {
  try {
    if (typeof caches === 'undefined' || !caches.default) return;
    await caches.default.put(
      cacheKey,
      new Response(JSON.stringify(data), {
        headers: {
          'content-type': 'application/json',
          'cache-control': `max-age=${ttl}`,
        },
      }),
    );
  } catch {
    /* Cache adalah percepatan, bukan syarat. */
  }
}

function umurCache(data) {
  const umur = data?.fetchedAt ? (Date.now() - Date.parse(data.fetchedAt)) / 1000 : Infinity;
  return {
    detik: umur,
    segar: Number.isFinite(umur) && umur >= 0 && umur < TTL_DETIK,
    layak: Number.isFinite(umur) && umur >= 0 && umur < STALE_DETIK,
  };
}

async function ambilMengantar({ key, origin, dest, kg, base }) {
  const url = new URL(`${base}/api/public/${encodeURIComponent(key)}/order/estimate`);
  url.searchParams.set('origin_id', origin);
  url.searchParams.set('destination_id', dest);
  url.searchParams.set('weight', String(kg));
  url.searchParams.set('courier', 'all');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url.toString(), {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    });

    if (!res.ok) return { error: 'UPSTREAM_HTTP' };

    const body = await res.json();
    if (!body || body.success === false || !body.data) return { error: 'UPSTREAM_INVALID' };

    return { data: body.data };
  } catch (error) {
    return { error: error?.name === 'AbortError' ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_ERROR' };
  } finally {
    clearTimeout(timer);
  }
}

function buatFallback(zonaId, zona, kg, gram) {
  return {
    source: 'fallback',
    beratKg: kg,
    beratGram: gram,
    rates: [],
    fallback: {
      zona: zonaId,
      label: zona.label,
      price: zona.price,
      satuan: '1 kg pertama',
      catatan: 'Perkiraan zona, bukan tarif kurir.',
    },
    fetchedAt: new Date().toISOString(),
    stale: false,
  };
}

function susunRates(data, handling) {
  return (data?.rates ?? [])
    .map((rate) => ({
      courier: rate.courier,
      service: rate.service ?? null,
      price: hargaJual(rate.base, handling),
      etd: rate.etd ?? null,
      cod: rate.cod === true,
    }))
    .filter((rate) => rate.price > 0)
    .sort((a, b) => a.price - b.price || a.courier.localeCompare(b.courier));
}

function responsLive({
  data,
  kg,
  gram,
  handling,
  provider,
  fallbackFrom = null,
  stale = false,
}) {
  const rates = susunRates(data, handling);

  return json(
    {
      source: 'live',
      provider,
      ...(fallbackFrom ? { fallbackFrom } : {}),
      beratKg: data?.beratKg ?? kg,
      beratGram: data?.beratGram ?? gram,
      rates,
      fetchedAt: data?.fetchedAt,
      stale: stale === true,
      handling,
      ...(rates.length === 0 ? { reason: 'NO_SERVICE' } : {}),
      ...(provider === 'raja'
        ? {
            note: fallbackFrom
              ? 'Tarif cadangan dari RajaOngkir karena layanan utama sedang terganggu.'
              : 'Tarif dari RajaOngkir.',
          }
        : {}),
    },
    200,
    CACHE_HEADER,
  );
}

function pesanGalat(kode) {
  switch (kode) {
    case 'UPSTREAM_TIMEOUT':
      return 'Layanan tarif melebihi batas waktu.';
    case 'UPSTREAM_HTTP':
      return 'Layanan tarif sedang tidak bisa dihubungi.';
    case 'UPSTREAM_INVALID':
      return 'Layanan tarif memberi jawaban yang tidak bisa dibaca.';
    case 'NO_SERVICE':
      return 'Belum ada kurir yang melayani tujuan ini.';
    case 'RAJA_TIMEOUT':
      return 'Layanan tarif cadangan melebihi batas waktu.';
    case 'RAJA_AUTH':
    case 'RAJA_NOT_CONFIGURED':
    case 'RAJA_INVALID_COURIER':
      return 'Layanan tarif cadangan belum siap.';
    case 'RAJA_LIMIT':
      return 'Kuota layanan tarif cadangan sedang habis.';
    case 'RAJA_NO_SERVICE':
      return 'Layanan tarif cadangan belum menemukan kurir untuk tujuan ini.';
    case 'RAJA_DEST_NOT_FOUND':
      return 'Tujuan belum bisa dicocokkan dengan layanan tarif cadangan.';
    case 'RAJA_DEST_MISSING':
      return 'Tujuan belum lengkap untuk layanan tarif cadangan.';
    default:
      return 'Layanan tarif sedang tidak bisa dihubungi.';
  }
}

function pilihProvider(nilai, dest) {
  if (nilai === 'mengantar' || nilai === 'raja') return nilai;
  if (nilai) return null;
  if (/^[a-f0-9]{24}$/i.test(dest)) return 'mengantar';
  if (/^\d{1,12}$/.test(dest)) return 'raja';
  return 'mengantar';
}

/** Tarif RajaOngkir dengan cache 15 menit dan data stale maksimal 24 jam. */
async function prosesRaja({
  rajaKey,
  rajaOrigin,
  rajaBase,
  rajaCouriers,
  dest,
  kg,
  gram,
  mulai,
}) {
  const sisa = () => Math.max(0, TOTAL_MS - (Date.now() - mulai));
  const batas = Math.min(RAJA_TARIF_MS, sisa());
  if (batas < 1500) return { error: 'RAJA_TIMEOUT' };

  const versi = kunciSumber(rajaBase, RAJA_BASE);
  const cacheKey = new Request(
    `https://ongkir.internal/v2/raja/${versi}/${rajaOrigin}/${dest}/${kg}/cod0`,
  );

  const cached = await bacaCache(cacheKey);
  const umur = umurCache(cached);
  if (umur.segar) return { data: cached, stale: false };

  const hasil = await ambilTarifRaja({
    key: rajaKey,
    origin: rajaOrigin,
    dest,
    gram: kg * 1000,
    base: rajaBase,
    couriers: rajaCouriers,
    timeoutMs: batas,
  });

  if (hasil.data) {
    const rates = normalisasiTarifRaja(hasil.data);
    if (rates.length > 0) {
      const data = {
        beratKg: kg,
        beratGram: gram,
        rates,
        fetchedAt: new Date().toISOString(),
      };
      await tulisCache(cacheKey, data);
      return { data, stale: false };
    }

    if (cached && umur.layak) return { data: cached, stale: true, error: 'RAJA_NO_SERVICE' };
    return { error: 'RAJA_NO_SERVICE' };
  }

  if (cached && umur.layak) return { data: cached, stale: true, error: hasil.error };
  return { error: hasil.error || 'RAJA_ERROR' };
}

async function prosesRajaFallback({
  rajaKey,
  rajaOrigin,
  rajaBase,
  rajaCouriers,
  meta,
  kg,
  gram,
  mulai,
}) {
  if (!rajaKey || !rajaOrigin) return { error: 'RAJA_NOT_CONFIGURED' };
  if (!meta.label && !meta.kodePos && !meta.kota) return { error: 'RAJA_DEST_MISSING' };

  const sisa = () => Math.max(0, TOTAL_MS - (Date.now() - mulai));
  const batasCari = Math.min(RAJA_CARI_MS, sisa());
  if (batasCari < 2000) return { error: 'RAJA_TIMEOUT' };

  const kunciMeta = [meta.kodePos, meta.label, meta.kota, meta.provinsi]
    .filter(Boolean)
    .join('|')
    .toLowerCase()
    .slice(0, 240);
  const kunciTujuan = new Request(
    `https://ongkir.internal/v2/raja-tujuan/${kunciSumber(rajaBase, RAJA_BASE)}/${encodeURIComponent(kunciMeta)}`,
  );

  let tujuan = null;
  const cachedTujuan = await bacaCache(kunciTujuan);
  const idCache = Number(cachedTujuan?.id);
  if (Number.isInteger(idCache) && idCache > 0) tujuan = { id: idCache };

  if (!tujuan) {
    const hasil = await cariTujuanRajaCocok({
      key: rajaKey,
      base: rajaBase,
      meta,
      limit: 10,
      timeoutMs: batasCari,
    });

    if (!hasil.tujuan) return { error: hasil.error || 'RAJA_DEST_NOT_FOUND' };
    tujuan = hasil.tujuan;

    await tulisCache(
      kunciTujuan,
      { id: Number(tujuan.id), fetchedAt: new Date().toISOString() },
      7 * 24 * 60 * 60,
    );
  }

  return prosesRaja({
    rajaKey,
    rajaOrigin,
    rajaBase,
    rajaCouriers,
    dest: String(tujuan.id),
    kg,
    gram,
    mulai,
  });
}

export async function onRequest({ request, env }) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

  if (request.method !== 'GET' && request.method !== 'POST') {
    return galat('METHOD_NOT_ALLOWED', 'Gunakan GET atau POST.', 405);
  }

  let body = null;
  if (request.method === 'POST') {
    try {
      body = await request.json();
    } catch {
      return galat('INVALID_JSON', 'Body harus berupa JSON.');
    }
  }

  const url = new URL(request.url);
  const permintaan = bacaPermintaan(url, body);
  const olahan = normalisasiItem(permintaan.items);
  if (olahan.error) return olahan.error;

  const { items } = olahan;
  const { gram, kg } = hitungBerat(items);

  const zonaId = permintaan.zona;
  const zona = ZONA[zonaId] ?? null;
  const fallback = zona ? buatFallback(zonaId, zona, kg, gram) : null;
  const dest = permintaan.dest;
  const provider = pilihProvider(permintaan.provider, dest);

  if (!provider) {
    return galat('INVALID_PROVIDER', 'Provider ongkir tidak dikenal.');
  }

  const key = typeof env?.MENGANTAR_API_KEY === 'string' ? env.MENGANTAR_API_KEY.trim() : '';
  const origin =
    typeof env?.MENGANTAR_ORIGIN_ID === 'string' ? env.MENGANTAR_ORIGIN_ID.trim() : '';
  /**
   * Hanya untuk pengujian lokal dengan server tiruan. Di produksi biarkan
   * kosong supaya selalu memakai host mengantar yang asli.
   */
  const baseUji =
    typeof env?.MENGANTAR_BASE_URL === 'string' &&
    /^https?:\/\//i.test(env.MENGANTAR_BASE_URL.trim())
      ? env.MENGANTAR_BASE_URL.trim().replace(/\/$/, '')
      : BASE;

  const rajaKey =
    typeof env?.RAJAONGKIR_API_KEY === 'string' ? env.RAJAONGKIR_API_KEY.trim() : '';
  const rajaOrigin =
    typeof env?.RAJAONGKIR_ORIGIN_ID === 'string' ? env.RAJAONGKIR_ORIGIN_ID.trim() : '';
  const rajaBase =
    typeof env?.RAJAONGKIR_BASE_URL === 'string' &&
    /^https?:\/\//i.test(env.RAJAONGKIR_BASE_URL.trim())
      ? env.RAJAONGKIR_BASE_URL.trim().replace(/\/$/, '')
      : RAJA_BASE;
  const rajaCouriers =
    typeof env?.RAJAONGKIR_COURIERS === 'string' &&
    /^[a-z0-9:]{3,200}$/i.test(env.RAJAONGKIR_COURIERS.trim())
      ? env.RAJAONGKIR_COURIERS.trim()
      : RAJA_COURIERS;
  const rajaSiap = Boolean(rajaKey && /^\d{1,12}$/.test(rajaOrigin));
  const handling = Math.max(0, Number(env?.MENGANTAR_HANDLING_RP) || 0);
  const mulai = Date.now();
  const meta = {
    label: permintaan.destLabel,
    kota: permintaan.destKota,
    provinsi: permintaan.destProvinsi,
    kodePos: permintaan.destKodePos,
  };

  if (!dest) {
    if (!fallback) {
      return galat('INVALID_DEST', 'Tujuan belum dipilih.');
    }

    return json(
      { ...fallback, note: 'Pilih area pengiriman untuk tarif kurir.' },
      200,
      'public, max-age=300',
    );
  }

  if (provider === 'raja') {
    if (!/^\d{1,12}$/.test(dest)) {
      return galat('INVALID_DEST', 'Kode area tujuan tidak valid.');
    }

    if (!rajaSiap) {
      if (!fallback) {
        return galat(
          'NOT_CONFIGURED',
          'Layanan ongkir otomatis belum diset. Pilih zona tujuan untuk perkiraan.',
          503,
        );
      }

      return json(
        { ...fallback, note: 'Layanan ongkir otomatis belum aktif.' },
        200,
        'public, max-age=300',
      );
    }

    const hasil = await prosesRaja({
      rajaKey,
      rajaOrigin,
      rajaBase,
      rajaCouriers,
      dest,
      kg,
      gram,
      mulai,
    });

    if (hasil.data) {
      return responsLive({
        data: hasil.data,
        kg,
        gram,
        handling,
        provider: 'raja',
        stale: hasil.stale,
      });
    }

    if (hasil.error === 'RAJA_NO_SERVICE') {
      return responsLive({
        data: { beratKg: kg, beratGram: gram, rates: [], fetchedAt: new Date().toISOString() },
        kg,
        gram,
        handling,
        provider: 'raja',
      });
    }

    if (fallback) {
      return json(
        { ...fallback, note: 'Tarif kurir belum bisa dihitung. Perkiraan zona ditampilkan.' },
        200,
        'public, max-age=300',
      );
    }

    return json(
      {
        error: { code: hasil.error || 'UPSTREAM_ERROR', message: pesanGalat(hasil.error) },
        source: 'error',
        beratKg: kg,
        beratGram: gram,
        rates: [],
      },
      504,
    );
  }

  if (!/^[a-f0-9]{24}$/i.test(dest)) {
    return galat('INVALID_DEST', 'Kode area tujuan tidak valid.');
  }

  if (!key || !origin) {
    if (rajaSiap) {
      const raja = await prosesRajaFallback({
        rajaKey,
        rajaOrigin,
        rajaBase,
        rajaCouriers,
        meta,
        kg,
        gram,
        mulai,
      });

      if (raja.data) {
        return responsLive({
          data: raja.data,
          kg,
          gram,
          handling,
          provider: 'raja',
          fallbackFrom: 'mengantar',
          stale: raja.stale,
        });
      }
    }

    if (!fallback) {
      return galat(
        'NOT_CONFIGURED',
        'Layanan ongkir otomatis belum diset. Pilih zona tujuan untuk perkiraan.',
        503,
      );
    }

    return json(
      { ...fallback, note: 'Layanan ongkir otomatis belum aktif.' },
      200,
      'public, max-age=300',
    );
  }

  const versi = kunciSumber(baseUji, BASE);
  const cacheKey = new Request(
    `https://ongkir.internal/v2/mengantar/${versi}/${origin}/${dest}/${kg}/cod0`,
  );

  const cached = await bacaCache(cacheKey);
  const umur = umurCache(cached);

  if (umur.segar) {
    return responsLive({
      data: cached,
      kg,
      gram,
      handling,
      provider: 'mengantar',
      stale: false,
    });
  }

  let data = cached && umur.layak ? cached : null;
  let errorUtama = null;
  let kosongValid = false;
  let rajaKosongValid = false;
  let rajaError = null;

  const hasil = await ambilMengantar({ key, origin, dest, kg, base: baseUji });

  if (hasil.data) {
    const rates = normalisasiRates(hasil.data);

    if (rates.length > 0) {
      data = {
        beratKg: kg,
        beratGram: gram,
        rates,
        fetchedAt: new Date().toISOString(),
      };
      await tulisCache(cacheKey, data);

      return responsLive({
        data,
        kg,
        gram,
        handling,
        provider: 'mengantar',
        stale: false,
      });
    }

    kosongValid = true;
    errorUtama = 'NO_SERVICE';
  } else {
    errorUtama = hasil.error || 'UPSTREAM_ERROR';
  }

  if (rajaSiap) {
    const raja = await prosesRajaFallback({
      rajaKey,
      rajaOrigin,
      rajaBase,
      rajaCouriers,
      meta,
      kg,
      gram,
      mulai,
    });

    if (raja.data) {
      return responsLive({
        data: raja.data,
        kg,
        gram,
        handling,
        provider: 'raja',
        fallbackFrom: 'mengantar',
        stale: raja.stale,
      });
    }

    if (raja.error === 'RAJA_NO_SERVICE') {
      rajaKosongValid = true;
    } else if (raja.error) {
      rajaError = raja.error;
    }
  }

  if (data) {
    return responsLive({
      data,
      kg,
      gram,
      handling,
      provider: 'mengantar',
      stale: true,
    });
  }

  if (kosongValid) {
    return responsLive({
      data: { beratKg: kg, beratGram: gram, rates: [], fetchedAt: new Date().toISOString() },
      kg,
      gram,
      handling,
      provider: 'mengantar',
    });
  }

  if (rajaKosongValid) {
    return responsLive({
      data: { beratKg: kg, beratGram: gram, rates: [], fetchedAt: new Date().toISOString() },
      kg,
      gram,
      handling,
      provider: 'raja',
      fallbackFrom: 'mengantar',
    });
  }

  if (fallback) {
    return json(
      { ...fallback, note: 'Layanan tarif sedang tidak bisa dihubungi. Perkiraan zona ditampilkan.' },
      200,
      'public, max-age=300',
    );
  }

  const kodeError = rajaError || errorUtama || 'UPSTREAM_ERROR';

  return json(
    {
      error: {
        code: kodeError,
        message: pesanGalat(kodeError),
      },
      source: 'error',
      beratKg: kg,
      beratGram: gram,
      rates: [],
    },
    504,
  );
}
