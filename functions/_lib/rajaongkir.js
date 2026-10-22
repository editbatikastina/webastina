/**
 * Pembantu RajaOngkir (Komerce) untuk Cloudflare Pages Functions.
 *
 * Tujuan:
 * - Cari ID tujuan dan hitung tarif dari server. API key tidak pernah masuk URL
 *   atau dikirim ke browser.
 * - RajaOngkir memakai gram, sedangkan alur situs memakai kilogram bulat.
 *   Konversi dilakukan eksplisit di sini.
 * - Kalau pencarian tujuan tidak yakin, jangan menebak. Kembalikan null supaya
 *   halaman keranjang memakai perkiraan zona.
 */

export const RAJA_BASE = 'https://rajaongkir.komerce.id/api/v1';
export const RAJA_COURIERS =
  'jne:sicepat:ide:sap:jnt:ninja:tiki:lion:pos:wahana:spx';

const TIMEOUT_MS = 5000;
const MAKS_SARAN = 10;

const NAMA_KURIR = {
  jne: 'JNE',
  sicepat: 'SiCepat',
  ide: 'IDExpress',
  sap: 'SAP',
  jnt: 'J&T',
  ninja: 'Ninja',
  tiki: 'TIKI',
  lion: 'Lion',
  pos: 'POS',
  wahana: 'Wahana',
  spx: 'SPX',
};

const teks = (nilai) => (typeof nilai === 'string' ? nilai.trim() : '');

const angkaPositif = (nilai) => {
  const angka = Number(nilai);
  return Number.isInteger(angka) && angka > 0 ? angka : null;
};

const urlDasar = (base) => (teks(base) || RAJA_BASE).replace(/\/$/, '');

async function mintaJson(url, opsi, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, { ...opsi, signal: controller.signal });
    const body = await res.json().catch(() => null);
    return { res, body };
  } catch (error) {
    return { error: error?.name === 'AbortError' ? 'RAJA_TIMEOUT' : 'RAJA_ERROR' };
  } finally {
    clearTimeout(timer);
  }
}

function galatDariStatus(status) {
  if (status === 401 || status === 403) return 'RAJA_AUTH';
  if (status === 429) return 'RAJA_LIMIT';
  if (status === 400 || status === 404) return 'RAJA_NO_SERVICE';
  if (status === 422) return 'RAJA_INVALID_COURIER';
  return 'RAJA_HTTP';
}

/**
 * Cari tujuan domestik. Hasil 404 atau daftar kosong dianggap pencarian valid
 * tanpa hasil, bukan kegagalan, supaya pemanggil bisa mencoba kata kunci lain.
 */
export async function cariTujuanRaja({
  key,
  kata,
  base,
  limit = MAKS_SARAN,
  timeoutMs = TIMEOUT_MS,
}) {
  const kunci = teks(key);
  const query = teks(kata);

  if (!kunci || query.length < 2) return { error: 'RAJA_INVALID_QUERY' };

  const url = new URL(`${urlDasar(base)}/destination/domestic-destination`);
  url.searchParams.set('search', query);
  url.searchParams.set('limit', String(Math.min(100, Math.max(1, Number(limit) || MAKS_SARAN))));
  url.searchParams.set('offset', '0');

  const hasil = await mintaJson(
    url.toString(),
    { headers: { accept: 'application/json', key: kunci } },
    Math.max(1000, Number(timeoutMs) || TIMEOUT_MS),
  );

  if (hasil.error) return { error: hasil.error };

  const { res, body } = hasil;
  const kode = Number(body?.meta?.code);
  const status = body?.meta?.status;

  if (res.status === 404 || kode === 404) return { data: [] };
  if (!res.ok) return { error: galatDariStatus(res.status) };
  if (!body || status === 'error' || status === false) {
    return { error: body?.data === null ? 'RAJA_EMPTY' : 'RAJA_INVALID' };
  }
  if (!Array.isArray(body.data)) return { error: 'RAJA_INVALID' };

  return { data: body.data };
}

/**
 * Hitung tarif domestik. Berat wajib gram. Endpoint ini bisa menjawab 400
 * kalau kurir tidak punya layanan untuk rute tersebut; itu bukan error kode.
 */
export async function ambilTarifRaja({
  key,
  origin,
  dest,
  gram,
  base,
  couriers,
  timeoutMs = TIMEOUT_MS,
}) {
  const kunci = teks(key);
  const asal = angkaPositif(origin);
  const tujuan = angkaPositif(dest);
  const berat = angkaPositif(gram);

  if (!kunci || !asal || !tujuan || !berat) return { error: 'RAJA_INVALID_INPUT' };

  const body = new URLSearchParams({
    origin: String(asal),
    destination: String(tujuan),
    weight: String(berat),
    courier: teks(couriers) || RAJA_COURIERS,
    price: 'lowest',
  });

  const hasil = await mintaJson(
    `${urlDasar(base)}/calculate/domestic-cost`,
    {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/x-www-form-urlencoded',
        key: kunci,
      },
      body: body.toString(),
    },
    Math.max(1000, Number(timeoutMs) || TIMEOUT_MS),
  );

  if (hasil.error) return { error: hasil.error };

  const { res, body: jawaban } = hasil;
  if (!res.ok) {
    if (res.status === 400) return { error: 'RAJA_NO_SERVICE' };
    return { error: galatDariStatus(res.status) };
  }

  if (!jawaban || jawaban?.meta?.status === 'error' || !Array.isArray(jawaban.data)) {
    return { error: 'RAJA_INVALID' };
  }

  return { data: jawaban.data };
}

/** Ubah respons mentah menjadi bentuk yang sama dengan tarif mengantar. */
export function normalisasiTarifRaja(data) {
  if (!Array.isArray(data)) return [];

  const peta = new Map();

  for (const baris of data) {
    if (!baris || typeof baris !== 'object') continue;

    const base = Number(baris.cost);
    if (!Number.isFinite(base) || base <= 0) continue;

    const kode = teks(baris.code).toLowerCase();
    const courier = NAMA_KURIR[kode] || teks(baris.name) || kode.toUpperCase();
    if (!courier) continue;

    const service = teks(baris.service) || null;
    const etdMentah = teks(baris.etd);
    const etd =
      etdMentah && etdMentah !== '-'
        ? etdMentah.replace(/\bdays?\b/gi, 'hari')
        : null;
    const kunci = `${courier}|${service ?? ''}|${base}|${etd ?? ''}`;

    if (peta.has(kunci)) continue;

    peta.set(kunci, {
      courier,
      service,
      base,
      etd,
      cod: false,
    });
  }

  return [...peta.values()]
    .sort((a, b) => a.base - b.base || a.courier.localeCompare(b.courier))
    .slice(0, 12);
}

const normal = (nilai) =>
  teks(nilai)
    .toUpperCase()
    .normalize('NFKD')
    .replace(/[^A-Z0-9 ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const inti = (nilai) =>
  normal(nilai)
    .replace(/^(KOTA|KABUPATEN|KECAMATAN|KELURAHAN|DESA)\s+/, '')
    .trim();

function bagianLabel(label) {
  return teks(label)
    .split(',')
    .map(normal)
    .filter(Boolean);
}

function skorTujuan(baris, meta) {
  const bagian = bagianLabel(meta?.label);
  const kodePos = teks(meta?.kodePos);
  const kota = normal(meta?.kota);
  const kotaInti = inti(meta?.kota);
  const provinsi = normal(meta?.provinsi);

  const zip = teks(baris?.zip_code);
  const sub = normal(baris?.subdistrict_name);
  const dist = normal(baris?.district_name);
  const city = normal(baris?.city_name);
  const cityInti = inti(baris?.city_name);
  const prov = normal(baris?.province_name);

  let skor = 0;
  let bukti = 0;
  let zipCocok = false;
  let subCocok = false;

  if (kodePos && zip && zip === kodePos) {
    skor += 6;
    bukti += 1;
    zipCocok = true;
  }

  if (sub) {
    if (bagian[0] === sub) {
      skor += 5;
      bukti += 1;
      subCocok = true;
    } else if (bagian.includes(sub)) {
      skor += 3;
      bukti += 1;
      subCocok = true;
    }
  }

  if (dist) {
    if (bagian[1] === dist) {
      skor += 4;
      bukti += 1;
    } else if (bagian.includes(dist)) {
      skor += 2;
      bukti += 1;
    }
  }

  if (city) {
    if (bagian[2] === city) {
      skor += 3;
      bukti += 1;
    } else if (bagian[2] && inti(bagian[2]) === cityInti) {
      skor += 2;
      bukti += 1;
    } else if (kota && (kota === city || kotaInti === cityInti)) {
      skor += 2;
      bukti += 1;
    }
  }

  if (prov && provinsi && (prov === provinsi || inti(prov) === inti(provinsi))) {
    skor += 1;
    bukti += 1;
  }

  return { baris, skor, bukti, zipCocok, subCocok };
}

/**
 * Pilih satu tujuan hanya kalau buktinya kuat. Kalau dua kandidat berimbang,
 * lebih baik mengembalikan null daripada menampilkan tarif untuk kecamatan
 * yang salah.
 */
export function pilihTujuanRaja(data, meta) {
  if (!Array.isArray(data) || data.length === 0) return null;

  const kandidat = data
    .map((baris) => {
      const id = angkaPositif(baris?.id);
      if (!id) return null;
      return { ...skorTujuan(baris, meta), id };
    })
    .filter(Boolean)
    .sort((a, b) => b.skor - a.skor || a.id - b.id);

  if (kandidat.length === 0) return null;

  const teratas = kandidat[0];
  const kedua = kandidat[1] ?? null;
  const unggul = !kedua || teratas.skor - kedua.skor >= 2;
  const kuat = teratas.skor >= 8 && teratas.bukti >= 2;
  const sangatKuat = teratas.zipCocok && teratas.subCocok;

  if (!kuat && !sangatKuat) return null;
  if (!unggul) return null;

  return teratas.baris;
}

/**
 * Cari tujuan yang cocok dari label area mengantar. Kode pos dicoba lebih dulu,
 * lalu nama kecamatan. Total waktu pencarian dibatasi timeoutMs, bukan per
 * percobaan, supaya fallback tidak menggantung terlalu lama.
 */
export async function cariTujuanRajaCocok({
  key,
  base,
  meta,
  limit = MAKS_SARAN,
  timeoutMs = TIMEOUT_MS,
}) {
  const kodePos = teks(meta?.kodePos);
  const bagian = teks(meta?.label).split(',').map((s) => s.trim());
  const sub = bagian[0] || '';
  const kota = teks(meta?.kota);

  const daftar = [];
  if (/^\d{5}$/.test(kodePos)) daftar.push(kodePos);
  if (sub.length >= 2) daftar.push(sub);
  if (kota.length >= 2) daftar.push(kota);

  const unik = [...new Set(daftar.map((q) => q.toLowerCase()))].slice(0, 2);
  if (unik.length === 0) return { tujuan: null, error: 'RAJA_DEST_MISSING' };

  const mulai = Date.now();
  const sisa = () => Math.max(0, Number(timeoutMs) - (Date.now() - mulai));
  let error = null;

  for (const kata of unik) {
    const batas = Math.min(Number(timeoutMs), sisa());
    if (batas < 1200) break;

    const hasil = await cariTujuanRaja({ key, kata, base, limit, timeoutMs: batas });

    if (hasil.error) {
      error = hasil.error;
      if (hasil.error === 'RAJA_AUTH' || hasil.error === 'RAJA_LIMIT') break;
      continue;
    }

    const tujuan = pilihTujuanRaja(hasil.data, meta);
    if (tujuan) return { tujuan, error: null };
  }

  return { tujuan: null, error: error || 'RAJA_DEST_NOT_FOUND' };
}
