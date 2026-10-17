## Agent skills

### Issue tracker

Issues live as GitHub issues. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context layout. See `docs/agents/domain.md`.

### Project

Situs statis **Batik Astina** — Astro 7 + Tailwind 4, di root repo ini.

- Perintah: `npm run dev` (port 4321), `npm run build`, `npm run preview`.
- Data produk **diturunkan otomatis** dari folder foto `src/assets/products/`: folder `NN-nama` = 1 produk, nama berkas = 1 varian warna. Menambah produk = menambah folder foto.
- Metadata (nama, urutan, **harga per model**, aktif, sembunyikan warna) membaca overlay `src/data/katalog.json`. Seed ulang: `node scripts/katalog-seed.mjs`. Kelak ditulis oleh admin (issue #7); lapisan `getProduk()` siap mode `scalev` (adaptor — issue #1).
- Harga seragam Rp100.000 (`HARGA`) hanya fallback; harga berlaku = `harga` per model di katalog.json.
- Mockup lama satu file: `mockup/index.html` (arsip).
