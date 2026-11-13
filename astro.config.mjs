import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * URL produksi. Dipakai sitemap, `og:image`, dan canonical — semuanya jadi
 * salah saat `site` kosong, jadi wajib diisi sebelum deploy.
 *
 * SEMENTARA: placeholder `*.pages.dev`. Ganti dengan URL asli begitu
 * project Cloudflare Pages dibuat (issue #3).
 */
const SITE = 'https://webastina.pages.dev';

const AKAR = fileURLToPath(new URL('.', import.meta.url));

/**
 * Baca `.dev.vars` (format wrangler) untuk `npm run dev`.
 *
 * Di produksi rahasia datang dari binding Cloudflare Pages; saat dev tidak ada
 * binding, jadi nilainya dibaca dari `.dev.vars` atau environment shell.
 */
function bacaDevVars() {
  const env = {};
  const berkas = `${AKAR}.dev.vars`;
  if (!existsSync(berkas)) return env;

  for (const baris of readFileSync(berkas, 'utf8').split(/\r?\n/)) {
    const rapi = baris.trim();
    if (!rapi || rapi.startsWith('#')) continue;
    const pisah = rapi.indexOf('=');
    if (pisah < 1) continue;
    const kunci = rapi.slice(0, pisah).trim();
    let nilai = rapi.slice(pisah + 1).trim();
    if (
      (nilai.startsWith('"') && nilai.endsWith('"')) ||
      (nilai.startsWith("'") && nilai.endsWith("'"))
    ) {
      nilai = nilai.slice(1, -1);
    }
    env[kunci] = nilai;
  }

  return env;
}

function envDev() {
  const env = { ...bacaDevVars() };
  for (const kunci of [
    'MENGANTAR_API_KEY',
    'MENGANTAR_ORIGIN_ID',
    'MENGANTAR_BASE_URL',
    'MENGANTAR_HANDLING_RP',
  ]) {
    if (process.env[kunci]) env[kunci] = process.env[kunci];
  }
  return env;
}

/** Baca body permintaan Node supaya bisa dibungkus jadi `Request`. */
function bacaTubuh(req) {
  return new Promise((selesai) => {
    const potong = [];
    req.on('data', (c) => potong.push(c));
    req.on('end', () => selesai(Buffer.concat(potong)));
    req.on('error', () => selesai(Buffer.alloc(0)));
  });
}

/**
 * Layani `/api/area` dan `/api/ongkir` saat `npm run dev`.
 *
 * Di produksi Cloudflare Pages memakai `functions/api/*.ts`; tanpa plugin ini
 * `astro dev` tidak punya fungsi sama sekali sehingga cek ongkir selalu gagal
 * di lokal. Keduanya memanggil modul yang sama, jadi kontraknya tidak mungkin
 * berbeda antara dev dan produksi.
 */
function apiDev() {
  const rute = {
    '/api/area': 'tanganiArea',
    '/api/ongkir': 'tanganiOngkir',
  };

  return {
    name: 'webastina-api-dev',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const nama = rute[url.pathname.replace(/\/+$/, '')];
        if (!nama) return next();

        try {
          const mod = server.ssrLoadModule
            ? await server.ssrLoadModule('/src/server/ongkir-server.ts')
            : await server.environments.ssr.runner.import('/src/server/ongkir-server.ts');

          const metode = (req.method ?? 'GET').toUpperCase();
          const adaTubuh = metode !== 'GET' && metode !== 'HEAD';
          const request = new Request(url.toString(), {
            method: metode,
            headers: req.headers,
            ...(adaTubuh ? { body: await bacaTubuh(req) } : {}),
          });

          const jawaban = await mod[nama]({ request, env: envDev() });
          res.statusCode = jawaban.status;
          jawaban.headers.forEach((nilai, kunci) => res.setHeader(kunci, nilai));
          res.end(Buffer.from(await jawaban.arrayBuffer()));
        } catch (e) {
          console.error('[api-dev]', e);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: { code: 'DEV_API_ERROR' } }));
        }
      });
    },
  };
}

// Situs statis dulu; adapter (Cloudflare Pages/Vercel) menyusul setelah
// keputusan hosting — lihat issue di GitHub.
export default defineConfig({
  // Astro 7 default 'jsx' bisa menghilangkan spasi antar elemen inline;
  // true mempertahankan perilaku v5/v6.
  compressHTML: true,
  site: SITE,
  integrations: [
    sitemap({
      // Halaman alat dan transaksi tidak perlu diindeks. `/privasi/` tetap
      // diindeks karena dibutuhkan pembeli dan mesin pencari.
      filter: (page) => {
        const path = new URL(page).pathname.replace(/\/$/, '');
        return !['/keranjang', '/checkout', '/pesanan', '/admin'].some((alat) => path.endsWith(alat));
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss(), apiDev()],
  },
});
