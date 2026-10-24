/**
 * Utilitas pesanan untuk Pages Functions.
 *
 * Tujuan:
 * - Harga dan berat selalu dihitung dari `src/data/katalog.json`, bukan angka
 *   kiriman browser. Pola ini sama dengan `functions/api/ongkir.js`.
 * - Kode pesanan, token, dan kode unik dibuat acak di server; token disimpan
 *   sebagai HMAC-SHA-256, bukan teks asli.
 *
 * Env yang dibaca di sini:
 * - ORDER_TOKEN_SECRET   wajib, string acak minimal 32 karakter
 * - ORDER_TTL_JAM        opsional, default 48
 * - TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID  opsional, notifikasi admin
 * - TURNSTILE_SECRET_KEY opsional, verifikasi form publik
 *
 * Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 8 dan
 * docs/RESEARCH-2026-10-23-notifikasi.md bagian 8.
 */
import katalog from '../../src/data/katalog.json';

export const MAKS_BARIS = 20;
export const MAKS_QTY = 10;
export const MAKS_TOTAL_QTY = 50;
export const MAKS_BODY_BYTE = 16 * 1024;

const HARGA_DEFAULT = Math.max(1, Number(katalog.hargaDefault) || 100000);
const BERAT_DEFAULT = Math.max(1, Number(katalog.beratDefaultGram) || 350);
export const PACKING_GRAM = Math.max(0, Number(katalog.packingGram) || 0);

/** Metadata produk aktif; slug di luar peta ini ditolak. */
const META = new Map(
  (katalog.produk ?? [])
    .filter((p) => p && p.slug && p.aktif !== false)
    .map((p) => [p.slug, p]),
);

/**
 * Perkiraan zona. Disalin dari `src/data/ongkir.ts` supaya Functions tidak
 * perlu mengimpor modul khusus Astro. Kalau angka di sana berubah, ubah juga
 * di sini dan di `functions/api/ongkir.js`.
 */
export const ZONA = {
  jawa: { label: 'Jawa', price: 15000 },
  'luar-jawa': { label: 'Luar Jawa', price: 25000 },
};

export const STATUS = [
  'menunggu_konfirmasi',
  'menunggu_bayar',
  'menunggu_verifikasi',
  'dibayar',
  'dikirim',
  'selesai',
  'ditolak',
  'kedaluwarsa',
  'dibatalkan',
];

/** Status yang masih memegang `total_aktif`. */
export const STATUS_AKTIF = new Set([
  'menunggu_konfirmasi',
  'menunggu_bayar',
  'menunggu_verifikasi',
  'ditolak',
]);

export const json = (body, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
    },
  });

export const galat = (code, message, status = 400) =>
  json({ error: { code, message } }, status);

export const teks = (nilai, maks = 200) => {
  if (typeof nilai !== 'string') return '';
  return nilai.trim().replace(/\s+/g, ' ').slice(0, maks);
};

export const bilangan = (nilai, min, maks) => {
  const angka = typeof nilai === 'number' ? nilai : Number(nilai);
  if (!Number.isFinite(angka)) return null;
  const bulat = Math.trunc(angka);
  return bulat < min || bulat > maks ? null : bulat;
};

/** Harga satuan dan berat satu unit untuk slug yang aktif. */
export function produkHarga(slug) {
  const meta = META.get(teks(slug, 64));
  if (!meta) return null;

  return {
    slug: meta.slug,
    nama: teks(meta.nama, 80) || meta.slug,
    harga: Math.max(1, Number(meta.harga) || HARGA_DEFAULT),
    beratGram: Math.max(1, Number(meta.beratGram) || BERAT_DEFAULT),
  };
}

/** Slug warna dari browser: huruf kecil, angka, tanda hubung. */
export const warnaValid = (nilai) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(nilai) && nilai.length <= 40;

/** Kilogram penuh, minimum 1 kg. Sama dengan halaman keranjang. */
export const beratKirimKg = (totalGram) =>
  Math.max(1, Math.ceil(Math.max(0, totalGram) / 1000));

/** Ongkir perkiraan: tarif zona 1 kg pertama dikali jumlah kg. */
export function ongkirPerkiraan(zonaId, kg) {
  const zona = ZONA[zonaId];
  if (!zona) return null;
  return { label: zona.label, harga: zona.price * Math.max(1, kg) };
}

/* ── kode pesanan ────────────────────────────────────────────────────────── */

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

const dua = (n) => String(n).padStart(2, '0');

/** Tanggal WIB dalam bentuk YYMMDD. */
function tanggalWib() {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return dua(wib.getUTCFullYear() % 100) + dua(wib.getUTCMonth() + 1) + dua(wib.getUTCDate());
}

/** Empat karakter Crockford base32; 256 habis dibagi 32, jadi tanpa bias. */
function acakKode(length = 4) {
  const byte = crypto.getRandomValues(new Uint8Array(length));
  let hasil = '';
  for (const b of byte) hasil += CROCKFORD[b % 32];
  return hasil;
}

/** `BA-YYMMDD-XXXX`. Keunikan tetap dicek di D1. */
export const kodePesanan = () => `BA-${tanggalWib()}-${acakKode(4)}`;

/** Kode unik 3 digit untuk rekonsiliasi pembayaran. */
export const kodeUnikAcak = () => 1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 999);

/* ── token ───────────────────────────────────────────────────────────────── */

const encoder = new TextEncoder();

function keBase64url(bytes) {
  let biner = '';
  for (const b of bytes) biner += String.fromCharCode(b);
  return btoa(biner).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function dariBase64url(nilai) {
  const b64 = nilai.replace(/-/g, '+').replace(/_/g, '/');
  const biner = atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, '='));
  const bytes = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i += 1) bytes[i] = biner.charCodeAt(i);
  return bytes;
}

/** Token 32 byte acak, sekitar 43 karakter base64url. */
export const tokenBaru = () => keBase64url(crypto.getRandomValues(new Uint8Array(32)));

/** HMAC-SHA-256 hex dari token. Token asli tidak pernah disimpan. */
export async function hashToken(secret, token) {
  const kunci = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const tanda = await crypto.subtle.sign('HMAC', kunci, encoder.encode(token));
  return [...new Uint8Array(tanda)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Perbandingan constant-time untuk rahasia. */
export function samaPersis(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let beda = 0;
  for (let i = 0; i < a.length; i += 1) beda |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return beda === 0;
}

/** `Authorization: Bearer <token>`; null kalau tidak ada. */
export function ambilToken(request) {
  const header = request.headers.get('authorization') ?? '';
  const cocok = header.match(/^Bearer\s+([A-Za-z0-9_-]{20,100})$/i);
  return cocok ? cocok[1] : null;
}

/* ── waktu ───────────────────────────────────────────────────────────────── */

export const detikTtl = (env) => {
  const jam = Number(env?.ORDER_TTL_JAM);
  return (Number.isFinite(jam) && jam > 0 ? Math.min(168, jam) : 48) * 60 * 60;
};

export const sudahKedaluwarsa = (iso, sekarang = Date.now()) => {
  const waktu = Date.parse(iso);
  return Number.isFinite(waktu) && waktu <= sekarang;
};

export const sekarangIso = () => new Date().toISOString();

/* ── validasi pembeli ────────────────────────────────────────────────────── */

/** Nomor WhatsApp Indonesia menjadi bentuk 62... tanpa spasi. */
export function normalisasiWa(nilai) {
  const digit = teks(nilai, 24).replace(/[^\d]/g, '');
  if (digit.length < 9 || digit.length > 15) return null;
  if (digit.startsWith('0')) return '62' + digit.slice(1);
  if (digit.startsWith('8')) return '62' + digit;
  if (digit.startsWith('62')) return digit;
  return null;
}

export function validasiPembeli(pembeli) {
  const sumber = pembeli && typeof pembeli === 'object' ? pembeli : {};
  const nama = teks(sumber.nama, 80);
  const wa = normalisasiWa(sumber.wa);
  const alamat = teks(sumber.alamat, 400);
  const zona = teks(sumber.zona, 20).toLowerCase();
  const catatan = teks(sumber.catatan, 300);
  const setuju = sumber.setuju === true;

  const galatInput = [];
  if (nama.length < 2) galatInput.push('Nama minimal 2 huruf.');
  if (!wa) galatInput.push('Nomor WhatsApp tidak valid.');
  if (alamat.length < 10) galatInput.push('Alamat minimal 10 karakter.');
  if (!ZONA[zona]) galatInput.push('Zona pengiriman tidak dikenal.');
  if (!setuju) galatInput.push('Persetujuan pemrosesan data wajib dicentang.');

  if (galatInput.length > 0) return { galat: galatInput };

  return { pembeli: { nama, wa, alamat, zona, catatan, setuju } };
}

/** Item bersih + subtotal + berat. `galat` berisi pesan pertama yang gagal. */
export function validasiItem(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { galat: 'Keranjang kosong.' };
  }
  if (items.length > MAKS_BARIS) {
    return { galat: `Maksimal ${MAKS_BARIS} baris pesanan.` };
  }

  const baris = [];
  let subtotal = 0;
  let gram = 0;
  let totalQty = 0;

  for (const item of items) {
    const slug = teks(item?.slug, 64);
    const warna = teks(item?.warna, 40).toLowerCase();
    const qty = bilangan(item?.qty, 1, MAKS_QTY);

    if (!slug || !warnaValid(warna) || !qty) {
      return { galat: 'Ada baris pesanan yang tidak valid.' };
    }

    const produk = produkHarga(slug);
    if (!produk) return { galat: `Model "${slug}" tidak tersedia.` };

    totalQty += qty;
    if (totalQty > MAKS_TOTAL_QTY) {
      return { galat: `Maksimal ${MAKS_TOTAL_QTY} buah per pesanan.` };
    }

    subtotal += produk.harga * qty;
    gram += produk.beratGram * qty;
    baris.push({ ...produk, warna, qty });
  }

  return { baris, subtotal, gram, totalQty, beratKg: beratKirimKg(gram + PACKING_GRAM) };
}

/* ── Turnstile ───────────────────────────────────────────────────────────── */

/** true kalau lolos atau kalau Turnstile belum diset. */
export async function verifikasiTurnstile(env, token, ip) {
  const secret = teks(env?.TURNSTILE_SECRET_KEY, 200);
  if (!secret) return true;

  const badan = new FormData();
  badan.append('secret', secret);
  badan.append('response', teks(token, 4000));
  if (ip) badan.append('remoteip', ip);

  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: badan,
    });
    const hasil = await res.json();
    return hasil?.success === true;
  } catch {
    return false;
  }
}

/* ── instruksi pembayaran ────────────────────────────────────────────────── */

const escapeHtml = (nilai) =>
  String(nilai)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/**
 * Instruksi pembayaran dari env. Metode yang belum diset tidak dikirim sama
 * sekali supaya halaman tidak menampilkan rekening kosong.
 */
export function instruksiBayar(env) {
  const qrisMerchant = teks(env?.QRIS_MERCHANT, 80);
  const bankRekening = teks(env?.BANK_REKENING, 40);
  const ewalletNomor = teks(env?.EWALLET_NOMOR, 40);

  return {
    qris: qrisMerchant
      ? {
          gambar: teks(env?.QRIS_GAMBAR, 200) || '/pembayaran/qris-batik-astina.webp',
          merchant: qrisMerchant,
          nmid: teks(env?.QRIS_NMID, 60) || null,
        }
      : null,
    bank: bankRekening
      ? {
          nama: teks(env?.BANK_NAMA, 40) || null,
          rekening: bankRekening,
          atasNama: teks(env?.BANK_ATAS_NAMA, 80) || null,
        }
      : null,
    ewallet: ewalletNomor
      ? {
          nama: teks(env?.EWALLET_NAMA, 40) || null,
          nomor: ewalletNomor,
          atasNama: teks(env?.EWALLET_ATAS_NAMA, 80) || null,
        }
      : null,
  };
}

/* ── notifikasi Telegram ─────────────────────────────────────────────────── */

/** Kirim ringkasan pesanan baru ke admin. Tanpa token, fungsi ini no-op. */
export async function kirimTelegram(env, pesanan) {
  const token = teks(env?.TELEGRAM_BOT_TOKEN, 200);
  const chatId = teks(env?.TELEGRAM_CHAT_ID, 80);
  if (!token || !chatId) return;

  const baris = [
    '<b>Pesanan baru</b>',
    `Kode: ${escapeHtml(pesanan.kode)}`,
    `Nama: ${escapeHtml(pesanan.nama)}`,
    `WA: ${escapeHtml(pesanan.wa)}`,
    '',
    ...pesanan.items.map(
      (i) => `• ${escapeHtml(i.nama)} / ${escapeHtml(i.warna)} x${i.qty}`,
    ),
    '',
    `Subtotal: Rp${escapeHtml(pesanan.subtotal)}`,
    `Ongkir: Rp${escapeHtml(pesanan.ongkir)} (perkiraan)`,
    `Kode unik: ${escapeHtml(pesanan.kodeUnik)}`,
    `Total: Rp${escapeHtml(pesanan.total)}`,
    '',
    `Alamat: ${escapeHtml(pesanan.alamat)}`,
  ];
  if (pesanan.catatan) baris.push(`Catatan: ${escapeHtml(pesanan.catatan)}`);

  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text: baris.join('\n'),
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  });

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`telegram ${res.status}: ${detail.slice(0, 200)}`);
  }
}
