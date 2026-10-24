/**
 * Panel admin antrean pesanan.
 *
 * Autentikasi mengikuti `functions/_lib/admin.js`:
 * - Produksi: cookie/JWT Cloudflare Access ikut terkirim otomatis.
 * - Lokal: `ADMIN_TOKEN` diisi lewat form, disimpan di sessionStorage tab ini,
 *   lalu dikirim sebagai `Authorization: Bearer`.
 *
 * Tidak ada harga atau status yang dihitung di sini. Semua aksi memanggil
 * endpoint admin dan memuat ulang data dari server.
 */

interface PesananRingkas {
  kode: string;
  status: string;
  nama: string;
  wa: string;
  alamat: string;
  zona: string;
  subtotal: number;
  ongkir: number;
  kode_unik: number;
  total: number;
  metode: string | null;
  kurir: string | null;
  resi: string | null;
  expires_at: string;
  created_at: string;
  updated_at: string;
}

interface ItemPesanan {
  slug: string;
  warna: string;
  qty: number;
  harga: number;
  nama: string;
}

interface Kejadian {
  dari: string | null;
  ke: string;
  aktor: string;
  catatan: string | null;
  pada: string;
}

interface Bukti {
  metode?: string;
  namaPengirim?: string;
  nominal?: number;
  waktu?: string | null;
  catatan?: string | null;
}

interface PesananDetail {
  kode: string;
  status: string;
  nama: string;
  wa: string;
  alamat: string;
  zona: string;
  catatan: string | null;
  subtotal: number;
  ongkir: number;
  kodeUnik: number;
  total: number;
  metode: string | null;
  bukti: Bukti | null;
  kurir: string | null;
  resi: string | null;
  expiresAt: string;
  dibuatPada: string;
  diperbaruiPada: string;
  diverifikasiPada: string | null;
  diverifikasiOleh: string | null;
}

interface DetailJawaban {
  pesanan: PesananDetail;
  items: ItemPesanan[];
  timeline: Kejadian[];
}

const LABEL: Record<string, string> = {
  menunggu_konfirmasi: 'Menunggu konfirmasi',
  menunggu_bayar: 'Menunggu bayar',
  menunggu_verifikasi: 'Menunggu verifikasi',
  dibayar: 'Siap kirim',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
  kedaluwarsa: 'Kedaluwarsa',
  dibatalkan: 'Dibatalkan',
};

const GAYA_STATUS: Record<string, string> = {
  menunggu_konfirmasi: 'bg-soga/10 text-soga',
  menunggu_bayar: 'bg-indigo/10 text-indigo',
  menunggu_verifikasi: 'bg-terakota/10 text-terakota',
  dibayar: 'bg-indigo/10 text-indigo',
  dikirim: 'bg-indigo/10 text-indigo',
  selesai: 'bg-ink/10 text-ink',
  ditolak: 'bg-terakota/10 text-terakota',
  kedaluwarsa: 'bg-ink/10 text-muted',
  dibatalkan: 'bg-ink/10 text-muted',
};

const FILTER: { id: string; label: string }[] = [
  { id: '', label: 'Semua' },
  { id: 'menunggu_konfirmasi', label: 'Perlu konfirmasi' },
  { id: 'menunggu_bayar', label: 'Menunggu bayar' },
  { id: 'menunggu_verifikasi', label: 'Perlu verifikasi' },
  { id: 'dibayar', label: 'Siap kirim' },
  { id: 'dikirim', label: 'Dikirim' },
  { id: 'selesai', label: 'Selesai' },
];

const METODE: Record<string, string> = {
  qris: 'QRIS',
  transfer: 'Transfer bank',
  ewallet: 'E-wallet',
};

const KUNCI_TOKEN = 'batik-astina-admin-token';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

const rupiah = (n: number) =>
  'Rp' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0));

const tanggal = (iso: string | null | undefined) => {
  if (!iso) return '-';
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(waktu);
};

class GalatApi extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let token = '';
try {
  token = sessionStorage.getItem(KUNCI_TOKEN) ?? '';
} catch {
  token = '';
}

let filter = '';
let dipilih: string | null = null;

const gate = el<HTMLElement>('admin-gate');
const app = el<HTMLElement>('admin-app');
const gatePesan = el<HTMLParagraphElement>('gate-pesan');
const gateAccess = el<HTMLElement>('gate-access');
const gateConfig = el<HTMLElement>('gate-config');
const formToken = el<HTMLFormElement>('form-token');
const statusToken = el<HTMLParagraphElement>('status-token');
const statusAdmin = el<HTMLParagraphElement>('status-admin');
const daftar = el<HTMLTableSectionElement>('daftar-pesanan');
const tabelWrap = el<HTMLElement>('tabel-wrap');
const daftarKosong = el<HTMLElement>('daftar-kosong');
const jumlah = el<HTMLParagraphElement>('jumlah-pesanan');
const detailKosong = el<HTMLElement>('detail-kosong');
const detailIsi = el<HTMLElement>('detail-isi');

/* ── pesan & gerbang ─────────────────────────────────────────────────────── */

function pesan(teks: string, nada: 'galat' | 'info' = 'galat') {
  if (!statusAdmin) return;
  statusAdmin.textContent = teks;
  statusAdmin.className = `mt-4 min-h-6 text-[13px] leading-6 ${
    nada === 'galat' ? 'text-terakota' : 'text-indigo'
  }`;
}

function tampilGate(mode: 'token' | 'access' | 'config', teks = '') {
  if (app) app.setAttribute('hidden', '');
  if (gate) gate.removeAttribute('hidden');
  if (gatePesan) gatePesan.textContent = teks;
  if (formToken) formToken.toggleAttribute('hidden', mode !== 'token');
  if (gateAccess) gateAccess.toggleAttribute('hidden', mode !== 'access');
  if (gateConfig) gateConfig.toggleAttribute('hidden', mode !== 'config');
}

function tampilApp() {
  if (gate) gate.setAttribute('hidden', '');
  if (app) app.removeAttribute('hidden');
}

function tangani(err: unknown) {
  if (!(err instanceof GalatApi)) {
    pesan('Koneksi terputus. Coba muat ulang.');
    return;
  }

  if (err.code === 'ADMIN_NOT_CONFIGURED' || err.code === 'DB_NOT_CONFIGURED') {
    tampilGate('config', err.message);
    return;
  }
  if (err.code === 'TANPA_ADMIN') {
    token = '';
    try {
      sessionStorage.removeItem(KUNCI_TOKEN);
    } catch {
      /* abaikan */
    }
    tampilGate('token', 'Token admin diperlukan.');
    return;
  }
  if (err.code.startsWith('JWT_') || err.code === 'TANPA_JWT' || err.code === 'BUKAN_ADMIN') {
    tampilGate('access', err.message);
    return;
  }

  pesan(err.message);
}

/* ── permintaan ──────────────────────────────────────────────────────────── */

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set('authorization', `Bearer ${token}`);
  if (init.body) headers.set('content-type', 'application/json');

  const res = await fetch(path, { ...init, headers, cache: 'no-store' });
  const data = (await res.json().catch(() => ({}))) as {
    error?: { code?: string; message?: string };
  };

  if (!res.ok) {
    throw new GalatApi(
      data.error?.message ?? 'Permintaan ditolak server.',
      res.status,
      data.error?.code ?? 'GALAT',
    );
  }

  return data as T;
}

/* ── daftar & filter ─────────────────────────────────────────────────────── */

function pasangFilter() {
  const wadah = el<HTMLElement>('filter-status');
  if (!wadah) return;

  for (const item of FILTER) {
    const tombol = document.createElement('button');
    tombol.type = 'button';
    tombol.textContent = item.label;
    tombol.dataset.status = item.id;
    tombol.className =
      'min-h-9 border px-3 py-1.5 text-[12px] transition-colors';
    tombol.addEventListener('click', () => {
      filter = item.id;
      tandaiFilter();
      void muatDaftar();
    });
    wadah.append(tombol);
  }

  tandaiFilter();
}

function tandaiFilter() {
  const wadah = el<HTMLElement>('filter-status');
  if (!wadah) return;

  for (const tombol of wadah.querySelectorAll<HTMLButtonElement>('button')) {
    const aktif = (tombol.dataset.status ?? '') === filter;
    tombol.setAttribute('aria-pressed', String(aktif));
    tombol.className = aktif
      ? 'min-h-9 border border-indigo bg-indigo px-3 py-1.5 text-[12px] text-paper'
      : 'min-h-9 border border-line px-3 py-1.5 text-[12px] text-ink hover:border-indigo hover:text-indigo';
  }
}

async function muatDaftar(bersihkanPesan = true) {
  if (bersihkanPesan) pesan('');
  if (jumlah) jumlah.textContent = 'Memuat...';

  try {
    const kueri = filter
      ? `?status=${encodeURIComponent(filter)}&limit=100`
      : '?limit=100';
    const data = await api<{ pesanan: PesananRingkas[]; jumlah: number }>(
      `/api/admin/pesanan${kueri}`,
    );

    tampilApp();
    renderDaftar(data.pesanan ?? []);
  } catch (err) {
    if (jumlah) jumlah.textContent = '-';
    tangani(err);
  }
}

function renderDaftar(baris: PesananRingkas[]) {
  if (!daftar) return;
  daftar.replaceChildren();

  if (jumlah) {
    jumlah.textContent =
      baris.length === 0
        ? 'Tidak ada pesanan.'
        : `${baris.length} pesanan${filter ? ` · ${LABEL[filter] ?? filter}` : ''}`;
  }

  if (daftarKosong) daftarKosong.toggleAttribute('hidden', baris.length > 0);
  if (tabelWrap) tabelWrap.toggleAttribute('hidden', baris.length === 0);

  for (const pesanan of baris) {
    const tr = document.createElement('tr');
    tr.className =
      'cursor-pointer border-b border-ink/10 align-top hover:bg-ink/[.03]';
    tr.tabIndex = 0;
    tr.dataset.kode = pesanan.kode;
    if (pesanan.kode === dipilih) tr.classList.add('bg-indigo/[.06]');

    const kode = document.createElement('td');
    kode.className = 'tabular whitespace-nowrap py-2.5 pr-2 font-medium';

    const kodeTeks = document.createElement('span');
    kodeTeks.textContent = pesanan.kode;
    const waktu = document.createElement('span');
    waktu.className = 'mt-0.5 block text-[11px] font-normal text-muted';
    waktu.textContent = tanggal(pesanan.created_at);
    kode.append(kodeTeks, waktu);

    const pembeli = document.createElement('td');
    pembeli.className = 'max-w-[140px] break-words py-2.5 pr-2';
    pembeli.textContent = pesanan.nama;

    const total = document.createElement('td');
    total.className = 'tabular whitespace-nowrap py-2.5 pr-2 text-right';
    total.textContent = rupiah(pesanan.total);

    const status = document.createElement('td');
    status.className = 'py-2.5 pr-2';
    const badge = document.createElement('span');
    badge.className = `inline-block px-2 py-0.5 text-[11px] font-medium ${
      GAYA_STATUS[pesanan.status] ?? 'bg-ink/10 text-ink'
    }`;
    badge.textContent = LABEL[pesanan.status] ?? pesanan.status;
    status.append(badge);

    const dibuat = document.createElement('td');
    dibuat.className = 'whitespace-nowrap py-2.5 text-[12px] text-muted';
    dibuat.textContent = tanggal(pesanan.created_at);

    tr.append(kode, pembeli, total, status, dibuat);

    const buka = () => void bukaDetail(pesanan.kode);
    tr.addEventListener('click', buka);
    tr.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        buka();
      }
    });

    daftar.append(tr);
  }
}

/* ── detail ──────────────────────────────────────────────────────────────── */

async function bukaDetail(kode: string) {
  pesan('');
  try {
    const data = await api<DetailJawaban>(`/api/admin/pesanan/${encodeURIComponent(kode)}`);
    dipilih = kode;
    renderDetail(data);
    for (const tr of daftar?.querySelectorAll<HTMLTableRowElement>('tr') ?? []) {
      tr.classList.toggle('bg-indigo/[.06]', tr.dataset.kode === kode);
    }
  } catch (err) {
    tangani(err);
  }
}

function renderDetail({ pesanan: p, items, timeline }: DetailJawaban) {
  if (!detailKosong || !detailIsi) return;
  detailKosong.setAttribute('hidden', '');
  detailIsi.removeAttribute('hidden');

  const tulis = (id: string, teks: string) => {
    const node = el(id);
    if (node) node.textContent = teks;
  };

  tulis('detail-kode', p.kode);

  const badge = el('detail-status');
  if (badge) {
    badge.textContent = LABEL[p.status] ?? p.status;
    badge.className = `px-2 py-1 text-[12px] font-medium ${
      GAYA_STATUS[p.status] ?? 'bg-ink/10 text-ink'
    }`;
  }

  const kedaluwarsa = ['menunggu_konfirmasi', 'menunggu_bayar'].includes(p.status)
    ? ` · Kedaluwarsa ${tanggal(p.expiresAt)}`
    : '';
  tulis(
    'detail-waktu',
    `Dibuat ${tanggal(p.dibuatPada)} · Diperbarui ${tanggal(p.diperbaruiPada)}${kedaluwarsa}`,
  );

  tulis('detail-nama', p.nama);
  tulis('detail-alamat', p.alamat);

  const wa = el<HTMLAnchorElement>('detail-wa');
  if (wa) {
    wa.href = `https://wa.me/${p.wa}`;
    wa.textContent = `+${p.wa}`;
  }

  const barisCatatan = el('baris-catatan');
  if (barisCatatan) {
    const ada = Boolean(p.catatan);
    barisCatatan.toggleAttribute('hidden', !ada);
    if (ada) tulis('detail-catatan', p.catatan ?? '');
  }

  const itemBox = el('detail-items');
  if (itemBox) {
    itemBox.replaceChildren();
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'flex items-baseline justify-between gap-3 border-b border-ink/10 py-2 text-[13px]';

      const kiri = document.createElement('div');
      kiri.className = 'min-w-0';
      const nama = document.createElement('p');
      nama.className = 'break-words';
      nama.textContent = item.nama;
      const detail = document.createElement('p');
      detail.className = 'mt-0.5 text-[12px] text-muted';
      detail.textContent = `${item.warna} · ${item.qty} x ${rupiah(item.harga)}`;
      kiri.append(nama, detail);

      const kanan = document.createElement('p');
      kanan.className = 'tabular shrink-0';
      kanan.textContent = rupiah(item.harga * item.qty);

      row.append(kiri, kanan);
      itemBox.append(row);
    }
  }

  tulis('detail-subtotal', rupiah(p.subtotal));
  tulis('detail-ongkir', rupiah(p.ongkir));
  tulis('detail-unik', String(p.kodeUnik));
  tulis('detail-total', rupiah(p.total));

  renderBukti(p);

  const riwayat = el('detail-riwayat');
  if (riwayat) {
    riwayat.replaceChildren();
    for (const kejadian of timeline) {
      const li = document.createElement('li');
      const kepala = document.createElement('span');
      kepala.className = 'font-medium text-ink';
      kepala.textContent = LABEL[kejadian.ke] ?? kejadian.ke;
      li.append(kepala);
      li.append(` · ${tanggal(kejadian.pada)} · ${kejadian.aktor}`);
      if (kejadian.catatan) {
        const catatan = document.createElement('span');
        catatan.className = 'mt-0.5 block break-words';
        catatan.textContent = kejadian.catatan;
        li.append(catatan);
      }
      riwayat.append(li);
    }
  }

  renderAksi(p);
}

function renderBukti(p: PesananDetail) {
  const kotak = el('detail-bukti');
  const isi = el('detail-bukti-isi');
  if (!kotak || !isi) return;

  const bukti = p.bukti;
  if (!bukti) {
    kotak.toggleAttribute('hidden', p.status !== 'menunggu_verifikasi');
    isi.replaceChildren();
    if (p.status === 'menunggu_verifikasi') {
      const li = document.createElement('p');
      li.className = 'text-muted';
      li.textContent = 'Metadata bukti tidak ada. Minta pelanggan mengirim ulang lewat WhatsApp.';
      isi.append(li);
    }
    return;
  }

  kotak.removeAttribute('hidden');
  isi.replaceChildren();

  const baris = (label: string, nilai: string, kelas = '') => {
    const row = document.createElement('div');
    row.className = 'flex gap-3';
    const dt = document.createElement('dt');
    dt.className = 'w-28 shrink-0 text-muted';
    dt.textContent = label;
    const dd = document.createElement('dd');
    dd.className = `min-w-0 break-words ${kelas}`;
    dd.textContent = nilai;
    row.append(dt, dd);
    isi.append(row);
  };

  baris('Metode', METODE[bukti.metode ?? p.metode ?? ''] ?? bukti.metode ?? p.metode ?? '-');
  baris('Pengirim', bukti.namaPengirim ?? '-');
  baris(
    'Nominal',
    bukti.nominal === undefined ? '-' : rupiah(bukti.nominal),
    bukti.nominal !== undefined && bukti.nominal !== p.total ? 'font-medium text-terakota' : '',
  );
  if (bukti.nominal !== undefined && bukti.nominal !== p.total) {
    baris('Selisih', rupiah(bukti.nominal - p.total), 'text-terakota');
  }
  baris('Waktu bayar', tanggal(bukti.waktu));
  if (bukti.catatan) baris('Catatan', bukti.catatan);
}

/* ── aksi ────────────────────────────────────────────────────────────────── */

function bungkus(label: string, node: HTMLElement, petunjuk?: string): HTMLElement {
  const wrapper = document.createElement('div');
  const id = `aksi-${Math.random().toString(36).slice(2, 8)}`;
  node.id = id;

  const lbl = document.createElement('label');
  lbl.htmlFor = id;
  lbl.className = 'block text-[12px] text-muted';
  lbl.textContent = label;

  wrapper.append(lbl, node);

  if (petunjuk) {
    const hint = document.createElement('p');
    hint.className = 'mt-1 text-[11px] leading-4 text-muted';
    hint.textContent = petunjuk;
    wrapper.append(hint);
  }

  return wrapper;
}

function inputTeks(label: string, nilai = '', petunjuk?: string) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = nilai;
  input.className = 'mt-1 h-10 w-full border border-line bg-paper px-3 text-[14px] text-ink focus:border-indigo';
  return { input, wrapper: bungkus(label, input, petunjuk) };
}

function inputAngka(label: string, nilai: number, petunjuk?: string) {
  const input = document.createElement('input');
  input.type = 'number';
  input.min = '0';
  input.max = '1000000';
  input.step = '500';
  input.inputMode = 'numeric';
  input.value = String(nilai);
  input.className = 'tabular mt-1 h-10 w-full border border-line bg-paper px-3 text-[14px] text-ink focus:border-indigo';
  return { input, wrapper: bungkus(label, input, petunjuk) };
}

function tombol(label: string, gaya: 'utama' | 'sekunder' | 'bahaya' = 'utama') {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.className =
    gaya === 'utama'
      ? 'inline-flex min-h-10 w-full items-center justify-center bg-indigo px-4 py-2 text-[13px] font-medium text-paper hover:bg-ink disabled:opacity-50'
      : gaya === 'bahaya'
        ? 'inline-flex min-h-10 w-full items-center justify-center border border-terakota px-4 py-2 text-[13px] font-medium text-terakota hover:bg-terakota hover:text-paper disabled:opacity-50'
        : 'inline-flex min-h-10 w-full items-center justify-center border border-line px-4 py-2 text-[13px] font-medium text-ink hover:border-indigo hover:text-indigo disabled:opacity-50';
  return button;
}

async function jalankan(path: string, body: unknown, sukses: string) {
  pesan('Menyimpan...', 'info');
  try {
    await api(path, { method: 'POST', body: JSON.stringify(body) });
    await muatDaftar(false);
    if (dipilih) await bukaDetail(dipilih);
    pesan(sukses, 'info');
  } catch (err) {
    tangani(err);
  }
}

function renderAksi(p: PesananDetail) {
  const wadah = el('detail-aksi');
  if (!wadah) return;
  wadah.replaceChildren();

  const tambah = (...nodes: Node[]) => wadah.append(...nodes);
  const dasar = `/api/admin/pesanan/${encodeURIComponent(p.kode)}`;

  if (p.status === 'menunggu_konfirmasi') {
    const ongkir = inputAngkaPesanan(p);
    const catatan = inputTeks('Catatan konfirmasi (opsional)', '', 'Dikirim ke WhatsApp pelanggan oleh admin.');
    const kirim = tombol('Konfirmasi & kirim total');

    kirim.addEventListener('click', () => {
      const nilai = Math.trunc(Number(ongkir.input.value));
      if (!Number.isFinite(nilai) || nilai < 0 || nilai > 1_000_000) {
        pesan('Ongkir final tidak valid.');
        return;
      }
      void jalankan(
        `${dasar}/konfirmasi`,
        { ongkirFinal: nilai, catatan: catatan.input.value.trim() },
        `Pesanan ${p.kode} dikonfirmasi. Total final ${rupiah(p.subtotal + nilai + p.kodeUnik)}.`,
      );
    });

    tambah(ongkir.wrapper, catatan.wrapper, kirim);
  }

  if (p.status === 'menunggu_bayar') {
    const info = document.createElement('p');
    info.className = 'text-[13px] leading-6 text-muted';
    info.textContent = `Menunggu pembayaran pelanggan. Nominal ${rupiah(p.total)}, termasuk kode unik ${p.kodeUnik}.`;
    tambah(info);
  }

  if (p.status === 'menunggu_verifikasi') {
    const terima = tombol('Terima pembayaran');
    terima.addEventListener('click', () => {
      void jalankan(`${dasar}/verifikasi`, { aksi: 'terima' }, `Pembayaran ${p.kode} diterima.`);
    });

    const alasan = document.createElement('textarea');
    alasan.rows = 2;
    alasan.maxLength = 300;
    alasan.className = 'mt-1 w-full border border-line bg-paper px-3 py-2 text-[14px] text-ink focus:border-indigo';
    const alasanWrap = bungkus('Alasan penolakan', alasan, 'Wajib diisi saat menolak, minimal 5 karakter.');

    const tolak = tombol('Tolak bukti', 'bahaya');
    tolak.addEventListener('click', () => {
      const isi = alasan.value.trim();
      if (isi.length < 5) {
        pesan('Tulis alasan penolakan minimal 5 karakter.');
        alasan.focus();
        return;
      }
      void jalankan(`${dasar}/verifikasi`, { aksi: 'tolak', catatan: isi }, `Bukti ${p.kode} ditolak.`);
    });

    tambah(terima, alasanWrap, tolak);
  }

  if (p.status === 'dibayar') {
    const kurir = inputTeks('Kurir', p.kurir ?? '');
    const resi = inputTeks('Nomor resi', p.resi ?? '');
    const kirim = tombol('Tandai dikirim');

    kirim.addEventListener('click', () => {
      if (kurir.input.value.trim().length < 2) {
        pesan('Nama kurir wajib diisi.');
        kurir.input.focus();
        return;
      }
      if (resi.input.value.trim().length < 4) {
        pesan('Nomor resi wajib diisi.');
        resi.input.focus();
        return;
      }
      void jalankan(
        `${dasar}/status`,
        { aksi: 'kirim', kurir: kurir.input.value.trim(), resi: resi.input.value.trim() },
        `Pesanan ${p.kode} ditandai dikirim.`,
      );
    });

    tambah(kurir.wrapper, resi.wrapper, kirim);
  }

  if (p.status === 'dikirim') {
    const info = document.createElement('p');
    info.className = 'text-[13px] leading-6 text-muted';
    info.textContent = `Dikirim via ${p.kurir ?? '-'}${p.resi ? ` · resi ${p.resi}` : ''}.`;
    const selesai = tombol('Tandai selesai');
    selesai.addEventListener('click', () => {
      void jalankan(`${dasar}/status`, { aksi: 'selesai' }, `Pesanan ${p.kode} selesai.`);
    });
    tambah(info, selesai);
  }

  if (['menunggu_konfirmasi', 'menunggu_bayar', 'ditolak'].includes(p.status)) {
    const batal = tombol('Batalkan pesanan', 'bahaya');
    batal.addEventListener('click', () => {
      if (!window.confirm(`Batalkan pesanan ${p.kode}? Tindakan ini tercatat di riwayat.`)) return;
      void jalankan(`${dasar}/status`, { aksi: 'batal' }, `Pesanan ${p.kode} dibatalkan.`);
    });
    tambah(batal);
  }

  if (!['kedaluwarsa', 'dibatalkan'].includes(p.status)) {
    const tautan = tombol('Buat tautan status baru', 'sekunder');
    const hasil = document.createElement('div');
    hasil.className = 'mt-2';
    hasil.toggleAttribute('hidden', true);

    tautan.addEventListener('click', async () => {
      tautan.disabled = true;
      pesan('Membuat tautan baru...', 'info');
      try {
        const data = await api<{ token: string; expiresAt: string }>(`${dasar}/token`, {
          method: 'POST',
          body: JSON.stringify({}),
        });
        const url = `${location.origin}/pesanan/?kode=${encodeURIComponent(p.kode)}#t=${encodeURIComponent(data.token)}`;

        const input = document.createElement('input');
        input.type = 'text';
        input.readOnly = true;
        input.value = url;
        input.className = 'tabular h-10 w-full border border-line bg-paper px-3 text-[12px] text-ink';

        const salin = tombol('Salin tautan', 'sekunder');
        salin.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(url);
            salin.textContent = 'Tersalin';
          } catch {
            input.select();
            salin.textContent = 'Tekan Ctrl+C';
          }
        });

        const catatan = document.createElement('p');
        catatan.className = 'mt-1 text-[11px] leading-4 text-muted';
        catatan.textContent = `Berlaku sampai ${tanggal(data.expiresAt)}. Kirim lewat WhatsApp pribadi, bukan grup.`;

        hasil.replaceChildren(input, salin, catatan);
        hasil.removeAttribute('hidden');
        pesan('Tautan baru dibuat. Tautan lama sudah tidak berlaku.', 'info');
      } catch (err) {
        tangani(err);
      } finally {
        tautan.disabled = false;
      }
    });

    tambah(tautan, hasil);
  }
}

function inputAngkaPesanan(p: PesananDetail) {
  return inputAngka('Ongkir final (Rp)', p.ongkir, 'Isi ongkir hasil pengecekan kurir, bukan perkiraan zona.');
}

/* ── start ───────────────────────────────────────────────────────────────── */

formToken?.addEventListener('submit', (event) => {
  event.preventDefault();
  const input = el<HTMLInputElement>('admin-token');
  const nilai = input?.value.trim() ?? '';

  if (nilai.length < 24) {
    if (statusToken) statusToken.textContent = 'Token minimal 24 karakter.';
    input?.focus();
    return;
  }

  token = nilai;
  try {
    sessionStorage.setItem(KUNCI_TOKEN, nilai);
  } catch {
    /* Mode privat: token tetap dipakai selama tab terbuka. */
  }
  if (statusToken) statusToken.textContent = '';
  void muatDaftar();
});

el('gate-muat-ulang')?.addEventListener('click', () => window.location.reload());
el('muat-ulang')?.addEventListener('click', () => {
  void muatDaftar();
  if (dipilih) void bukaDetail(dipilih);
});

pasangFilter();
void muatDaftar();
