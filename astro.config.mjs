import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * URL produksi. Dipakai sitemap, `og:image`, dan canonical — semua jadi
 * takhta saat `site` kosong, jadi 반드시 diisi sebelum deploy.
 *
 * SEMENTARA: placeholder `*.pages.dev`. Ganti dengan URL asli begitu
 * project Cloudflare Pages dibuat (issue #3).
 */
const SITE = 'https://webastina.pages.dev';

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
    plugins: [tailwindcss()],
  },
});
