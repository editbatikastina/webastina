# Arsip Percakapan — 15 Okt 2026

Repo: `rifqiabd/webastina` (private, branch `main`)
Lokal: `C:\Users\Public\apps\webastina`

## Ringkasan
1. **Plan mode** — diskusi awal riset Batik Astina, output md.
2. **Konteks repo** — `index.html` (mockup satu file React+Tailwind CDN), `RESEARCH.md` (snapshot Tokopedia Batik Astina + Shopee El-Rumy Collection).
3. **Riset (2 jalur paralel)** — katalog marketplace + brand/pasar.
   - Katalog: slug 2 produk Tokopedia terkonfirmasi (ID 1729583016016840627 Almina, 1731530199253419955 lukis); fetch harga/varian gagal (timeout anti-bot); Shopee hanya JS shell.
   - Brand/pasar: motif Pekalongan (jlamprang, buketan, encim), kompetitor Rp68–130rb, positioning Rp85–100rb = rayon printing, risiko foto & klaim produsen.
   - Output: `RESEARCH-2026-10-15.md` (baru, bukan update `RESEARCH.md`).
4. **Setup skill (`setup-matt-pocock-skills`)** — issue tracker GitHub, domain single-context, tanpa triage.
   - `CLAUDE.md` (blok Agent skills), `docs/agents/issue-tracker.md`, `docs/agents/domain.md`.
5. **Ask-matt** — sebelum ngoding: grill-with-docs dulu, prototype bila perlu, baru spec/tickets/implement. Astro belum dibutuhkan untuk demo; justified saat produksi (SEO, katalog CMS, multi-halaman).
6. **GitHub** — awal cek `gh auth` (rifqiabd login), `git init -b main`, commit awal, sempat push ke `rifqiabd/astina` (repo lama, ternyata sudah tidak dipakai), lalu buat baru `rifqiabd/webastina` (private) dan push `main` ke sana.

## Keputusan
- Satu identitas: **Batik Astina**; label Shopee "El-Rumy Collection" hanya di tautan tujuan.
- 4 kartu mockup = 2 listing + varian warna, bukan 4 SKU.
- Copy aman: "rayon santung, motif batik gaya pesisir Pekalongan"; hindari klaim tulis/cap & "produsen" tanpa bukti.
- Next: verifikasi manual browser ke-4 URL marketplace, sinkron harga/stok/foto, baru putuskan migrasi Astro.
