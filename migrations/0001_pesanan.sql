-- Skema buku pesanan Batik Astina.
-- Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 8.5.
-- Jalankan di D1: wrangler d1 execute batik-astina --remote --file migrations/0001_pesanan.sql
--
-- Catatan:
-- - `total_aktif` unik mencegah dua pesanan aktif dengan total sama masuk
--   antrean verifikasi. Isi saat pesanan dibuat, kosongkan (NULL) saat status
--   menjadi dibayar, kedaluwarsa, atau dibatalkan.
-- - `bukti_json` menyimpan metadata bukti, bukan gambar. Gambar tetap di WhatsApp.

CREATE TABLE IF NOT EXISTS pesanan (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kode TEXT NOT NULL UNIQUE,
  token_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'menunggu_konfirmasi'
    CHECK (status IN ('menunggu_konfirmasi','menunggu_bayar','menunggu_verifikasi','dibayar','dikirim','selesai','ditolak','kedaluwarsa','dibatalkan')),
  nama TEXT NOT NULL,
  wa TEXT NOT NULL,
  alamat TEXT NOT NULL,
  zona TEXT NOT NULL,
  catatan TEXT,
  subtotal INTEGER NOT NULL,
  ongkir INTEGER NOT NULL,
  kode_unik INTEGER NOT NULL CHECK (kode_unik BETWEEN 1 AND 999),
  total INTEGER NOT NULL,
  total_aktif INTEGER UNIQUE,
  metode TEXT,
  bukti_json TEXT,
  kurir TEXT,
  resi TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  verified_at TEXT,
  verified_by TEXT,
  idempotency_key TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS pesanan_item (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id INTEGER NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  warna TEXT NOT NULL,
  qty INTEGER NOT NULL,
  harga_satuan INTEGER NOT NULL,
  nama_snapshot TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pesanan_kejadian (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pesanan_id INTEGER NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  dari_status TEXT,
  ke_status TEXT NOT NULL,
  aktor TEXT NOT NULL,
  catatan TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_pesanan_status ON pesanan(status, created_at);
CREATE INDEX IF NOT EXISTS idx_pesanan_expires ON pesanan(expires_at);
CREATE INDEX IF NOT EXISTS idx_pesanan_wa ON pesanan(wa, created_at);
CREATE INDEX IF NOT EXISTS idx_pesanan_item ON pesanan_item(pesanan_id);
CREATE INDEX IF NOT EXISTS idx_pesanan_kejadian ON pesanan_kejadian(pesanan_id, created_at);
