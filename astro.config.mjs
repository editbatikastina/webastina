import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// Situs statis dulu; adapter (Cloudflare Pages/Vercel) menyusul setelah
// keputusan hosting — lihat issue di GitHub.
export default defineConfig({
  // Astro 7 default 'jsx' bisa menghilangkan spasi antar elemen inline;
  // true mempertahankan perilaku v5/v6.
  compressHTML: true,
  vite: {
    plugins: [tailwindcss()],
  },
});
