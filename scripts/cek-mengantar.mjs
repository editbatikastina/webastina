#!/usr/bin/env node
/**
 * Cek kredensial mengantar dari mesin lokal, tanpa perlu deploy.
 *
 *   node scripts/cek-mengantar.mjs                # pakai .dev.vars
 *   node scripts/cek-mengantar.mjs pekalongan     # ganti kata kunci tujuan
 *   MENGANTAR_API_KEY=... MENGANTAR_ORIGIN_ID=... node scripts/cek-mengantar.mjs
 *
 * Skrip ini memanggil tiga endpoint yang dipakai situs:
 *   1. GET /api/public/{key}/address/search   -> pencarian area di keranjang
 *   2. GET /api/public/{key}/order/estimate   -> tarif kurir (butuh origin + tujuan)
 *   3. GET /api/order/allEstimatePublic       -> pembanding, tidak butuh API key
 *
 * Tujuannya membedakan tiga penyebab tarif live tidak muncul: kunci salah,
 * kunci sandbox, atau area asal salah. Kunci tidak pernah dicetak penuh.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_DEFAULT = 'https://api-public.mengantar.com';
const TIMEOUT_MS = 15_000;

/** Baca `.dev.vars` (format wrangler) tanpa menimpa environment shell. */
function bacaDevVars() {
  const file = resolve(AKAR, '.dev.vars');
  if (!existsSync(file)) return {};
  const hasil = {};
  for (const baris of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const bersih = baris.trim();
    if (!bersih || bersih.startsWith('#')) continue;
    const pisah = bersih.indexOf('=');
    if (pisah < 1) continue;
    const nama = bersih.slice(0, pisah).trim();
    let nilai = bersih.slice(pisah + 1).trim();
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1);
    }
    hasil[nama] = nilai;
  }
  return hasil;
}

const devVars = bacaDevVars();
const env = (nama) => (process.env[nama] ?? devVars[nama] ?? '').trim();

const KEY = env('MENGANTAR_API_KEY');
const ORIGIN = env('MENGANTAR_ORIGIN_ID');
const BASE = (env('MENGANTAR_BASE_URL') || BASE_DEFAULT).replace(/\/+$/, '');
const HANDLING = Number(env('MENGANTAR_HANDLING_RP')) || 0;
const KEYWORD = (process.argv[2] || 'pekalongan').trim();

const hijau = (t) => `\x1b[32m${t}\x1b[0m`;
const merah = (t) => `\x1b[31m${t}\x1b[0m`;
const kuning = (t) => `\x1b[33m${t}\x1b[0m`;
const redup = (t) => `\x1b[2m${t}\x1b[0m`;

const lulus = (label, detail = '') => console.log(`${hijau('OK   ')} ${label}${detail ? redup(` — ${detail}`) : ''}`);
const gagal = (label, detail = '') => console.log(`${merah('GAGAL')} ${label}${detail ? ` — ${detail}` : ''}`);
const catatan = (label, detail = '') => console.log(`${kuning('INFO ')} ${label}${detail ? ` — ${detail}` : ''}`);

function samarkan(nilai) {
  if (!nilai) return '(kosong)';
  if (nilai.length <= 8) return `${nilai.slice(0, 2)}…`;
  return `${nilai.slice(0, 4)}…${nilai.slice(-4)} (${nilai.length} karakter)`;
}

async function panggil(url) {
  const mulai = Date.now();
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: 'application/json' },
    });
    const teks = await res.text();
    let body = null;
    try {
      body = JSON.parse(teks);
    } catch {
      /* bukan JSON */
    }
    return { status: res.status, ok: res.ok, body, teks, ms: Date.now() - mulai };
  } catch (e) {
    return { status: 0, ok: false, body: null, teks: String(e?.message ?? e), ms: Date.now() - mulai };
  }
}

function pesanUpstream(hasil) {
  const pesan = hasil.body?.message ?? hasil.body?.error;
  if (typeof pesan === 'string') return pesan;
  return hasil.status ? `HTTP ${hasil.status}` : hasil.teks.slice(0, 120);
}

/** Jumlah tarif yang bisa dipakai situs dari balasan estimate. */
function hitungTarif(data) {
  if (!data || typeof data !== 'object') return [];
  return Object.entries(data)
    .filter(([, baris]) => baris && typeof baris === 'object' && baris.unsupported !== true)
    .map(([kurir, baris]) => ({
      kurir,
      harga:
        Number(baris.estimatedSpecialPrice) ||
        Number(baris.estimatedPrice) ||
        Number(baris.price) ||
        0,
    }))
    .filter((t) => t.harga > 0)
    .sort((a, b) => a.harga - b.harga);
}

function rupiah(n) {
  return `Rp${Math.round(n).toLocaleString('id-ID')}`;
}

console.log(`\nCek mengantar — ${redup(new Date().toISOString())}`);
console.log(`Basis URL : ${BASE}${BASE === BASE_DEFAULT ? '' : kuning(' (MENGANTAR_BASE_URL aktif)')}`);
console.log(`API key   : ${samarkan(KEY)}`);
console.log(`Origin id : ${ORIGIN || '(kosong)'}`);
console.log(`Handling  : ${HANDLING ? rupiah(HANDLING) : '0'}`);
console.log(`Kata kunci: "${KEYWORD}"\n`);

let adaMasalah = false;

/* ── 1. Pencarian area ───────────────────────────────────────────────────── */
let tujuan = null;

if (!KEY) {
  gagal('MENGANTAR_API_KEY kosong', 'isi di .dev.vars atau dashboard Cloudflare Pages');
  adaMasalah = true;
} else {
  const url = new URL(`${BASE}/api/public/${encodeURIComponent(KEY)}/address/search`);
  url.searchParams.set('keyword', KEYWORD);
  const hasil = await panggil(url);

  if (hasil.ok && hasil.body?.success === true && Array.isArray(hasil.body.data)) {
    const daftar = hasil.body.data.slice(0, 3);
    if (!daftar.length) {
      gagal('Pencarian area', `tidak ada hasil untuk "${KEYWORD}"`);
      adaMasalah = true;
    } else {
      lulus('Pencarian area', `${hasil.body.data.length} hasil, ${hasil.ms} ms`);
      for (const baris of daftar) {
        const nama = [baris.SUBDISTRICT_NAME, baris.DISTRICT_NAME, baris.CITY_NAME, baris.PROVINCE_NAME]
          .filter(Boolean)
          .join(', ');
        console.log(`       ${redup(baris._id)}  ${nama || '(tanpa nama)'}`);
      }
      tujuan = daftar[0]._id;
    }
  } else {
    gagal('Pencarian area', `${pesanUpstream(hasil)} (${hasil.status}, ${hasil.ms} ms)`);
    adaMasalah = true;
    if (hasil.status === 403) {
      catatan(
        '403 Not allowed',
        'kunci ditolak: cek apakah kunci dari aplikasi produksi (bukan sandbox.mengantar.com), ' +
          'apakah ada batasan IP di Pengaturan Akun, dan apakah kunci masih aktif',
      );
    }
  }
}

/* ── 2. Tarif live (butuh origin + tujuan) ───────────────────────────────── */
if (!ORIGIN) {
  gagal('MENGANTAR_ORIGIN_ID kosong', 'ambil _id area asal dari hasil /address/search, bukan pickup id');
  adaMasalah = true;
} else if (!/^[a-f0-9]{24}$/i.test(ORIGIN)) {
  gagal('MENGANTAR_ORIGIN_ID bukan 24 hex', `nilai sekarang: ${ORIGIN}`);
  adaMasalah = true;
} else if (!tujuan) {
  catatan('Tarif live dilewati', 'pencarian area gagal, jadi tidak ada tujuan untuk diuji');
} else if (!KEY) {
  catatan('Tarif live dilewati', 'API key kosong');
} else {
  const url = new URL(`${BASE}/api/public/${encodeURIComponent(KEY)}/order/estimate`);
  url.searchParams.set('origin_id', ORIGIN);
  url.searchParams.set('destination_id', tujuan);
  url.searchParams.set('weight', '1');
  url.searchParams.set('courier', 'all');
  const hasil = await panggil(url);
  const tarif = hasil.ok && hasil.body?.success === true ? hitungTarif(hasil.body.data) : [];

  if (hasil.ok && hasil.body?.success === true && tarif.length) {
    lulus('Tarif live', `${tarif.length} kurir, ${hasil.ms} ms`);
    for (const t of tarif.slice(0, 3)) {
      const jual = Math.ceil((t.harga + Math.max(0, HANDLING)) / 500) * 500;
      console.log(`       ${t.kurir.padEnd(10)} ${rupiah(jual)}${HANDLING ? redup(` (dasar ${rupiah(t.harga)})`) : ''}`);
    }
  } else if (hasil.ok && hasil.body?.success === true) {
    gagal('Tarif live', 'balasan sukses tetapi tanpa kurir yang melayani rute ini');
    adaMasalah = true;
  } else {
    gagal('Tarif live', `${pesanUpstream(hasil)} (${hasil.status}, ${hasil.ms} ms)`);
    adaMasalah = true;
  }
}

/* ── 3. Pembanding tanpa API key ─────────────────────────────────────────── */
if (ORIGIN && /^[a-f0-9]{24}$/i.test(ORIGIN) && tujuan) {
  const url = new URL(`${BASE}/api/order/allEstimatePublic`);
  url.searchParams.set('origin_id', ORIGIN);
  url.searchParams.set('destination_id', tujuan);
  url.searchParams.set('weight', '1');
  const hasil = await panggil(url);
  const tarif = hasil.ok && hasil.body?.success === true ? hitungTarif(hasil.body.data) : [];
  if (tarif.length) {
    lulus('allEstimatePublic (tanpa key)', `${tarif.length} kurir, termurah ${rupiah(tarif[0].harga)}`);
  } else {
    catatan('allEstimatePublic (tanpa key)', pesanUpstream(hasil));
  }
}

console.log('');
if (adaMasalah) {
  console.log(merah('Ada yang perlu diperbaiki.') + ' Perbaiki baris GAGAL di atas, lalu ulangi skrip ini.');
  process.exitCode = 1;
} else {
  console.log(hijau('Semua pemeriksaan lulus.') + ' Kalau produksi masih perkiraan, env di Cloudflare Pages belum terbaca.');
}
