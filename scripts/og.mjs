/**
 * Membuat `public/og.jpg` (1200×630) untuk preview share & iklan.
 * Menyelaraskan area paling menarik dari foto produk pilihan.
 * Jalankan: `node scripts/og.mjs` — cukup sekali, ulangi bila foto ganti.
 */
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const src = fileURLToPath(new URL('../src/assets/products/26-pamela/sage.jpg', import.meta.url));
const out = fileURLToPath(new URL('../public/og.jpg', import.meta.url));

await sharp(src)
  .resize(1200, 630, { fit: 'cover', position: 'attention' })
  .jpeg({ quality: 82, mozjpeg: true })
  .toFile(out);

console.log('og.jpg selesai dibuat → public/og.jpg');
