/**
 * Bundel fungsi Pages `functions/api/*.ts` ke `dist/functions/api/*.js`.
 *
 * Situs tetap statis. Hanya `/api/*` yang on-demand, dan Cloudflare Pages
 * menjalankan fungsi dari folder `functions/` di dalam folder output build.
 * Astro tidak menyalin folder `functions/`, jadi bundling dilakukan di sini.
 *
 * Dipanggil otomatis oleh `npm run build`.
 */
import { build } from 'esbuild';
import { mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const akar = fileURLToPath(new URL('..', import.meta.url));
const keluar = fileURLToPath(new URL('../dist/functions/', import.meta.url));

await rm(keluar, { recursive: true, force: true });
await mkdir(keluar, { recursive: true });

await build({
  absWorkingDir: akar,
  entryPoints: {
    'api/ongkir': 'functions/api/ongkir.ts',
    'api/area': 'functions/api/area.ts',
  },
  outdir: keluar,
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  legalComments: 'none',
  logLevel: 'info',
});

console.log('fungsi Pages → dist/functions/api/{ongkir,area}.js');
