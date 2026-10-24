/**
 * Halaman status pesanan.
 *
 * Token dibaca dari fragmen URL (`#t=...`) atau sessionStorage, lalu dikirim
 * sebagai `Authorization: Bearer`. Fragmen tidak pernah sampai ke server,
 * log akses, atau header Referer.
 *
 * Rujukan: docs/RESEARCH-2026-10-23-pembayaran.md bagian 8.7.
 */

interface ItemPesanan {
  slug: string;
  warna: string;
  qty: number;
  harga: number;
  nama: string;
}

interface InstruksiQris {
  gambar: string;
  merchant: string;
  nmid: string | null;
}

interface InstruksiBank {
  nama: string | null;
  rekening: string;
  atasNama: string | null;
}

interface InstruksiEwallet {
  nama: string | null;
  nomor: string;
  atasNama: string | null;
}

interface Pesanan {
  kode: string;
  status: string;
  subtotal: number;
  ongkir: number;
  kodeUnik: number;
  total: number;
  items: ItemPesanan[];
  pembeli: { nama: string; wa: string; alamat: string; zona: string };
  catatan?: string | null;
  metode?: string | null;
  kurir?: string | null;
  resi?: string | null;
  instruksi: { qris: InstruksiQris | null; bank: InstruksiBank | null; ewallet: InstruksiEwallet | null };
  timeline: { dari: string | null; ke: string; aktor: string; catatan: string | null; pada: string }[];
  expiresAt: string;
  dibuatPada: string;
  error?: { code?: string; message?: string };
}

const LABEL: Record<string, string> = {
  menunggu_konfirmasi: 'Menunggu konfirmasi',
  menunggu_bayar: 'Dikonfirmasi, siap dibayar',
  menunggu_verifikasi: 'Pembayaran dicek',
  dibayar: 'Pembayaran diterima',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
  ditolak: 'Bukti ditolak',
  kedaluwarsa: 'Kedaluwarsa',
  dibatalkan: 'Dibatalkan',
};

const JELAS: Record<string, string> = {
  menunggu_konfirmasi:
    'Pesanan sudah masuk. Kami cek stok, warna, dan ongkir final, lalu kirim total lewat WhatsApp. Belum ada yang perlu dibayar sekarang.',
  menunggu_bayar:
    'Total sudah final. Bayar dengan nominal persis, termasuk 3 digit kode unik, lalu tandai sudah bayar di bawah.',
  menunggu_verifikasi:
    'Bukti pembayaran sudah diterima. Admin mencocokkan dengan mutasi bank atau laporan QRIS. Kirim gambar bukti lewat WhatsApp kalau belum.',
  dibayar: 'Pembayaran sudah diterima. Pesanan disiapkan untuk dikirim.',
  dikirim: 'Pesanan sedang dalam pengiriman.',
  selesai: 'Pesanan selesai. Terima kasih sudah memesan.',
  ditolak: 'Bukti pembayaran belum cocok. Hubungi admin lewat WhatsApp untuk menyelesaikan.',
  kedaluwarsa: 'Pesanan melewati batas waktu. Buat pesanan baru atau hubungi WhatsApp.',
  dibatalkan: 'Pesanan dibatalkan. Hubungi WhatsApp kalau ini keliru.',
};

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

const rupiah = (n: number) => 'Rp' + new Intl.NumberFormat('id-ID').format(Math.max(0, Math.round(n)));

const tanggal = (iso: string) => {
  const waktu = new Date(iso);
  if (Number.isNaN(waktu.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Jakarta',
  }).format(waktu);
};

const tampil = (id: string, teks: string) => {
  const node = el(id);
  if (node) node.textContent = teks;
};

function gagal(pesan: string) {
  el('memuat-pesanan')?.setAttribute('hidden', '');
  el('pesanan-isi')?.setAttribute('hidden', '');
  el('pesanan-galat')?.removeAttribute('hidden');
  tampil('pesan-galat', pesan);
}

function ambilToken(kode: string): string | null {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const dariHash = hash.get('t');
  if (dariHash) {
    try {
      sessionStorage.setItem(`batik-astina-token-${kode}`, dariHash);
    } catch {
      /* Mode privat: token tetap dipakai dari hash. */
    }
    return dariHash;
  }
  try {
    return sessionStorage.getItem(`batik-astina-token-${kode}`);
  } catch {
    return null;
  }
}

function barisItem(item: ItemPesanan): HTMLElement {
  const row = document.createElement('div');
  row.className = 'flex items-baseline justify-between gap-4 border-b border-ink/15 py-3';

  const kiri = document.createElement('div');
  kiri.className = 'min-w-0';

  const nama = document.createElement('p');
  nama.className = 'font-serif text-[16px] leading-tight';
  nama.textContent = item.nama;

  const detail = document.createElement('p');
  detail.className = 'mt-1 text-[12px] leading-5 text-muted';
  detail.textContent = `${item.warna} · ${item.qty} x ${rupiah(item.harga)}`;

  kiri.append(nama, detail);

  const kanan = document.createElement('p');
  kanan.className = 'tabular shrink-0 text-[14px]';
  kanan.textContent = rupiah(item.harga * item.qty);

  row.append(kiri, kanan);
  return row;
}

function blokInstruksi(pesanan: Pesanan): HTMLElement[] {
  const hasil: HTMLElement[] = [];
  const { qris, bank, ewallet } = pesanan.instruksi;

  if (qris) {
    const kotak = document.createElement('div');
    kotak.className = 'border border-ink/15 p-3';

    const judul = document.createElement('p');
    judul.className = 'text-[13px] font-medium text-indigo';
    judul.textContent = 'QRIS';

    const gambar = document.createElement('img');
    gambar.src = qris.gambar;
    gambar.alt = `QRIS ${qris.merchant}`;
    gambar.width = 260;
    gambar.height = 260;
    gambar.className = 'mx-auto mt-3 h-auto w-full max-w-[260px] bg-paper object-contain';

    const merchant = document.createElement('p');
    merchant.className = 'mt-3 text-[12px] leading-5 text-muted';
    merchant.textContent = `Merchant: ${qris.merchant}${qris.nmid ? ` · NMID ${qris.nmid}` : ''}`;

    const nominal = document.createElement('p');
    nominal.className = 'mt-2 text-[13px] font-medium text-ink';
    nominal.textContent = `Ketik nominal persis ${rupiah(pesanan.total)}.`;

    kotak.append(judul, gambar, merchant, nominal);
    hasil.push(kotak);
  }

  if (bank) {
    const kotak = document.createElement('div');
    kotak.className = 'border border-ink/15 p-3';

    const judul = document.createElement('p');
    judul.className = 'text-[13px] font-medium text-indigo';
    judul.textContent = `Transfer ${bank.nama ?? 'bank'}`;

    const rekening = document.createElement('p');
    rekening.className = 'tabular mt-2 text-[20px] leading-tight text-ink';
    rekening.textContent = bank.rekening;

    const atasNama = document.createElement('p');
    atasNama.className = 'mt-1 text-[12px] leading-5 text-muted';
    atasNama.textContent = `Atas nama ${bank.atasNama ?? '-'}`;

    const nominal = document.createElement('p');
    nominal.className = 'mt-2 text-[13px] font-medium text-ink';
    nominal.textContent = `Nominal persis ${rupiah(pesanan.total)}.`;

    kotak.append(judul, rekening, atasNama, nominal);
    hasil.push(kotak);
  }

  if (ewallet) {
    const kotak = document.createElement('div');
    kotak.className = 'border border-ink/15 p-3';

    const judul = document.createElement('p');
    judul.className = 'text-[13px] font-medium text-indigo';
    judul.textContent = `E-wallet ${ewallet.nama ?? ''}`.trim();

    const nomor = document.createElement('p');
    nomor.className = 'tabular mt-2 text-[20px] leading-tight text-ink';
    nomor.textContent = ewallet.nomor;

    const atasNama = document.createElement('p');
    atasNama.className = 'mt-1 text-[12px] leading-5 text-muted';
    atasNama.textContent = `Atas nama ${ewallet.atasNama ?? '-'}`;

    kotak.append(judul, nomor, atasNama);
    hasil.push(kotak);
  }

  if (hasil.length === 0) {
    const kosong = document.createElement('p');
    kosong.className = 'text-[13px] leading-6 text-muted';
    kosong.textContent = 'Instruksi pembayaran belum tersedia. Admin mengirimkannya lewat WhatsApp.';
    hasil.push(kosong);
  }

  return hasil;
}

async function mulai() {
  const kode = (new URLSearchParams(window.location.search).get('kode') ?? '').trim().toUpperCase();
  if (!kode) return gagal('Kode pesanan tidak ada di tautan.');

  const token = ambilToken(kode);
  if (!token) return gagal('Kunci pesanan tidak ada di tautan. Minta tautan baru ke admin.');

  let res: Response;
  try {
    res = await fetch(`/api/pesanan/${encodeURIComponent(kode)}`, {
      headers: { authorization: `Bearer ${token}` },
    });
  } catch {
    return gagal('Koneksi terputus. Coba muat ulang halaman.');
  }

  const pesanan = (await res.json().catch(() => ({}))) as Pesanan;
  if (!res.ok) {
    return gagal(pesanan.error?.message ?? 'Pesanan tidak ditemukan atau tautan sudah tidak berlaku.');
  }

  el('memuat-pesanan')?.setAttribute('hidden', '');
  el('pesanan-isi')?.removeAttribute('hidden');

  tampil('kode-pesanan', pesanan.kode);
  tampil('status-pesanan', LABEL[pesanan.status] ?? pesanan.status);
  tampil('catatan-status', JELAS[pesanan.status] ?? '');

  tampil('total-subtotal', rupiah(pesanan.subtotal));
  tampil('total-ongkir', rupiah(pesanan.ongkir));
  tampil('total-unik', String(pesanan.kodeUnik));
  tampil('total-total', rupiah(pesanan.total));
  tampil(
    'catatan-total',
    pesanan.status === 'menunggu_konfirmasi'
      ? 'Ongkir masih perkiraan. Total final dikonfirmasi admin.'
      : `Bayar nominal persis sampai 3 digit terakhir (${String(pesanan.kodeUnik).padStart(3, '0')}).`,
  );

  const daftar = el('daftar-pesanan');
  if (daftar) {
    daftar.innerHTML = '';
    for (const item of pesanan.items) daftar.append(barisItem(item));
  }

  const riwayat = el('riwayat-pesanan');
  if (riwayat) {
    riwayat.innerHTML = '';
    for (const kejadian of pesanan.timeline) {
      const li = document.createElement('li');
      li.className = 'flex flex-wrap items-baseline gap-x-2';
      const status = document.createElement('span');
      status.className = 'font-medium text-ink';
      status.textContent = LABEL[kejadian.ke] ?? kejadian.ke;
      const waktu = document.createElement('span');
      waktu.className = 'text-[12px]';
      waktu.textContent = tanggal(kejadian.pada);
      li.append(status, waktu);
      if (kejadian.catatan) {
        const catatan = document.createElement('span');
        catatan.className = 'w-full text-[12px]';
        catatan.textContent = kejadian.catatan;
        li.append(catatan);
      }
      riwayat.append(li);
    }
  }

  if (pesanan.status === 'menunggu_bayar') {
    const blokBayar = el('blok-bayar');
    const instruksi = el('instruksi-bayar');
    if (blokBayar && instruksi) {
      instruksi.innerHTML = '';
      for (const node of blokInstruksi(pesanan)) instruksi.append(node);
      blokBayar.removeAttribute('hidden');
    }

    const blokBukti = el('blok-bukti');
    if (blokBukti) {
      blokBukti.removeAttribute('hidden');

      const nominal = el<HTMLInputElement>('nominal');
      if (nominal) nominal.value = String(pesanan.total);

      const waktu = el<HTMLInputElement>('waktu');
      if (waktu) {
        const sekarang = new Date();
        const lokal = new Date(sekarang.getTime() - sekarang.getTimezoneOffset() * 60_000);
        waktu.value = lokal.toISOString().slice(0, 16);
      }

      pasangFormBukti(pesanan, token);
    }
  }

  if (['menunggu_verifikasi', 'dibayar', 'dikirim', 'selesai', 'ditolak'].includes(pesanan.status)) {
    const blok = el('blok-selesai');
    if (blok) {
      blok.removeAttribute('hidden');
      const bagian: string[] = [JELAS[pesanan.status] ?? ''];
      if (pesanan.kurir || pesanan.resi) {
        bagian.push(`Kurir: ${pesanan.kurir ?? '-'}${pesanan.resi ? ` · Resi ${pesanan.resi}` : ''}`);
      }
      tampil('pesan-selesai', bagian.filter(Boolean).join('\n'));
    }
  }
}

function pasangFormBukti(pesanan: Pesanan, token: string) {
  const form = el<HTMLFormElement>('form-bukti');
  const tombol = el<HTMLButtonElement>('kirim-bukti');
  const status = el<HTMLParagraphElement>('status-bukti');
  const tautan = el<HTMLAnchorElement>('tautan-wa');

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;

    const metode = el<HTMLSelectElement>('metode')?.value ?? '';
    const namaPengirim = el<HTMLInputElement>('pengirim')?.value ?? '';
    const nominal = Number(el<HTMLInputElement>('nominal')?.value ?? 0);
    const waktuLokal = el<HTMLInputElement>('waktu')?.value ?? '';
    const catatan = el<HTMLInputElement>('catatan-bukti')?.value ?? '';

    tombol?.setAttribute('disabled', '');
    if (status) status.textContent = 'Mengirim...';

    try {
      const res = await fetch(`/api/pesanan/${encodeURIComponent(pesanan.kode)}/bukti`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          metode,
          namaPengirim,
          nominal,
          waktu: waktuLokal ? new Date(waktuLokal).toISOString() : null,
          catatan,
        }),
      });

      const jawaban = (await res.json().catch(() => ({}))) as {
        status?: string;
        waUrl?: string;
        nominalSesuai?: boolean;
        error?: { message?: string };
      };

      if (!res.ok) {
        if (status) status.textContent = jawaban.error?.message ?? 'Bukti gagal dikirim.';
        tombol?.removeAttribute('disabled');
        return;
      }

      if (jawaban.waUrl && tautan) tautan.href = jawaban.waUrl;
      if (status) {
        status.textContent = jawaban.nominalSesuai
          ? 'Bukti dicatat. Lanjut kirim gambar lewat WhatsApp.'
          : 'Bukti dicatat, tetapi nominal berbeda dari total. Admin akan memeriksa.';
      }
      if (tautan) tautan.focus();
      tombol?.setAttribute('disabled', '');
    } catch {
      if (status) status.textContent = 'Koneksi terputus. Coba lagi.';
      tombol?.removeAttribute('disabled');
    }
  });
}

void mulai();
