/**
 * Autentikasi endpoint admin.
 *
 * Dua mode, dipilih dari env:
 * 1. Cloudflare Access (produksi): `CF_ACCESS_AUD` + `CF_ACCESS_TEAM_DOMAIN`.
 *    JWT `Cf-Access-Jwt-Assertion` (atau cookie `CF_Authorization`) diverifikasi
 *    terhadap JWKS Access, lalu email dicek terhadap `ADMIN_EMAILS`.
 *    Access saja tidak cukup: request ke `*.pages.dev` tidak melewati Access,
 *    jadi Function tetap menolak tanpa JWT valid.
 * 2. `ADMIN_TOKEN` (hanya untuk pengujian lokal / transisi): Bearer token acak.
 *    Jangan dipakai sebagai satu-satunya proteksi di produksi.
 *
 * Kalau tidak ada keduanya, endpoint menjawab 503, bukan terbuka.
 *
 * Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 1 dan 8.3.
 */
import { galat, sekarangIso, teks } from './pesanan.js';

const decoder = new TextDecoder();

function dariBase64url(nilai) {
  const b64 = nilai.replace(/-/g, '+').replace(/_/g, '/');
  const biner = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const bytes = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i += 1) bytes[i] = biner.charCodeAt(i);
  return bytes;
}

const cookie = (request, nama) => {
  const header = request.headers.get('cookie') ?? '';
  for (const bagian of header.split(';')) {
    const [kunci, ...sisa] = bagian.trim().split('=');
    if (kunci === nama) return sisa.join('=');
  }
  return null;
};

const daftarEmail = (env) =>
  teks(env?.ADMIN_EMAILS, 500)
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

async function verifikasiJwt(request, env) {
  const aud = teks(env?.CF_ACCESS_AUD, 200);
  const tim = teks(env?.CF_ACCESS_TEAM_DOMAIN, 200).replace(/\/$/, '');
  if (!aud || !tim) return null;

  const jwt =
    teks(request.headers.get('cf-access-jwt-assertion'), 4000) ||
    cookie(request, 'CF_Authorization');
  if (!jwt) return { status: 401, code: 'TANPA_JWT', pesan: 'Login Access diperlukan.' };

  const bagian = jwt.split('.');
  if (bagian.length !== 3) {
    return { status: 401, code: 'JWT_INVALID', pesan: 'Token Access tidak valid.' };
  }

  const [kepala, badan, tanda] = bagian;

  let header;
  let payload;
  try {
    header = JSON.parse(decoder.decode(dariBase64url(kepala)));
    payload = JSON.parse(decoder.decode(dariBase64url(badan)));
  } catch {
    return { status: 401, code: 'JWT_INVALID', pesan: 'Token Access tidak valid.' };
  }

  if (header.alg !== 'RS256') {
    return { status: 401, code: 'JWT_ALG', pesan: 'Algoritma token tidak didukung.' };
  }

  let kunci;
  try {
    const res = await fetch(`${tim}/cdn-cgi/access/certs`, {
      headers: { accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`jwks ${res.status}`);
    const jwks = await res.json();
    const jwk = (jwks.keys ?? []).find((k) => k.kid === header.kid) ?? (jwks.keys ?? [])[0];
    if (!jwk) throw new Error('kunci tidak ada');

    kunci = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify'],
    );
  } catch {
    return { status: 503, code: 'JWKS_GAGAL', pesan: 'Verifikasi Access sedang tidak tersedia.' };
  }

  const sah = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    kunci,
    dariBase64url(tanda),
    new TextEncoder().encode(`${kepala}.${badan}`),
  );
  if (!sah) return { status: 401, code: 'JWT_INVALID', pesan: 'Tanda tangan token tidak sah.' };

  const sekarang = Math.floor(Date.now() / 1000);
  const audiens = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audiens.includes(aud)) {
    return { status: 403, code: 'JWT_AUD', pesan: 'Token bukan untuk aplikasi ini.' };
  }
  if (!Number.isFinite(payload.exp) || payload.exp <= sekarang) {
    return { status: 401, code: 'JWT_KEDALUWARSA', pesan: 'Sesi Access sudah berakhir.' };
  }
  if (Number.isFinite(payload.nbf) && payload.nbf > sekarang + 60) {
    return { status: 401, code: 'JWT_BELUM_AKTIF', pesan: 'Token belum berlaku.' };
  }
  if (typeof payload.iss !== 'string' || !payload.iss.startsWith(tim)) {
    return { status: 403, code: 'JWT_ISS', pesan: 'Penerbit token tidak dikenal.' };
  }

  const email = teks(payload.email, 200).toLowerCase();
  const izin = daftarEmail(env);
  if (!email || izin.length === 0 || !izin.includes(email)) {
    return { status: 403, code: 'BUKAN_ADMIN', pesan: 'Email ini tidak terdaftar sebagai admin.' };
  }

  return { email };
}

/**
 * Hasil: `{ email }` kalau lolos, atau `{ respon }` berisi Response siap kirim.
 */
export async function wajibAdmin(request, env) {
  const pakaiAccess = teks(env?.CF_ACCESS_AUD, 200) && teks(env?.CF_ACCESS_TEAM_DOMAIN, 200);

  if (pakaiAccess) {
    const hasil = await verifikasiJwt(request, env);
    if (hasil?.status) return { respon: galat(hasil.code, hasil.pesan, hasil.status) };
    return { email: hasil.email };
  }

  const token = teks(env?.ADMIN_TOKEN, 200);
  if (token.length >= 24) {
    const header = request.headers.get('authorization') ?? '';
    const cocok = header.match(/^Bearer\s+(.+)$/i);
    const dikirim = cocok ? cocok[1] : '';
    if (dikirim.length !== token.length) {
      return { respon: galat('TANPA_ADMIN', 'Token admin diperlukan.', 401) };
    }
    let beda = 0;
    for (let i = 0; i < token.length; i += 1) beda |= token.charCodeAt(i) ^ dikirim.charCodeAt(i);
    if (beda !== 0) return { respon: galat('TANPA_ADMIN', 'Token admin salah.', 401) };
    return { email: 'admin-token' };
  }

  return {
    respon: galat(
      'ADMIN_NOT_CONFIGURED',
      'Panel admin belum disiapkan. Set CF_ACCESS_AUD atau ADMIN_TOKEN.',
      503,
    ),
  };
}

export async function ambilPesanan(db, kode) {
  return db.prepare('SELECT * FROM pesanan WHERE kode = ?').bind(kode).first();
}

export async function catatKejadian(db, pesananId, dari, ke, aktor, catatan) {
  await db
    .prepare(
      `INSERT INTO pesanan_kejadian
        (pesanan_id, dari_status, ke_status, aktor, catatan, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(pesananId, dari, ke, aktor, catatan ?? null, sekarangIso())
    .run();
}

export const kodeDari = (params) => teks(params?.kode, 40).toUpperCase();
