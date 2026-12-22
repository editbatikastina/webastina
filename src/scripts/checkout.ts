/**
 * Halaman checkout: membaca keranjang localStorage, menghitung perkiraan,
 * lalu membuat pesanan lewat POST /api/pesanan.
 *
 * Harga yang tampil hanya untuk ringkasan. Server menghitung ulang dari
 * katalog; angka dari browser tidak pernah dipercaya.
 */
import { bacaOngkir, bacaKeranjang, beratKirimKg, formatRupiah, jumlahUnit } from './keranjang';
import { lacak } from './meta';

interface ProdukData {
  slug: string;
  nama: string;
  harga: number;
  beratGram: number;
  foto: string;
  warna: Record<string, string>;
}

interface DataHalaman {
  katalog: ProdukData[];
  packingGram: number;
  turnstileSiteKey: string;
}

interface JawabanPesanan {
  kode?: string;
  token?: string;
  error?: { code?: string; message?: string };
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;

const dataEl = el<HTMLScriptElement>('data-checkout');
if (dataEl?.textContent) mulai(JSON.parse(dataEl.textContent) as DataHalaman);

function kunciBaru(): string {
  const acak = globalThis.crypto as Crypto | undefined;
  if (acak?.randomUUID) return acak.randomUUID();
  return 'idem-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
}

function labelWarna(slug: string): string {
  if (slug === 'abu-abu') return 'Abu-abu';
  return slug.replace(/(^|[-\s])(\p{L})/gu, (_, p: string, h: string) =>
    p === '-' ? ' ' + h.toUpperCase() : h.toUpperCase(),
  );
}

function mulai(data: DataHalaman) {
  const peta = new Map(data.katalog.map((p) => [p.slug, p]));

  const form = el<HTMLFormElement>('form-checkout');
  const status = el<HTMLParagraphElement>('status-checkout');
  const tombol = el<HTMLButtonElement>('buat-pesanan');
  const memuat = el<HTMLParagraphElement>('memuat-checkout');
  const kosong = el<HTMLElement>('checkout-kosong');
  const isi = el<HTMLElement>('checkout-isi');

  const items = bacaKeranjang().filter((i) => peta.has(i.slug));

  if (items.length === 0) {
    memuat?.setAttribute('hidden', '');
    kosong?.removeAttribute('hidden');
    return;
  }

  memuat?.setAttribute('hidden', '');
  isi?.removeAttribute('hidden');

  const baris = items.map((i) => {
    const produk = peta.get(i.slug)!;
    return {
      ...i,
      produk,
      warnaLabel: produk.warna[i.warna] ?? labelWarna(i.warna),
      jumlah: produk.harga * i.qty,
    };
  });

  const subtotal = baris.reduce((n, b) => n + b.jumlah, 0);
  const gram = baris.reduce((n, b) => n + b.produk.beratGram * b.qty, 0);
  const beratKg = beratKirimKg(gram + data.packingGram);

  /* ── render baris ─────────────────────────────────────────────────────── */

  const daftar = el<HTMLDivElement>('daftar-checkout');
  if (daftar) {
    daftar.innerHTML = '';
    for (const b of baris) {
      const row = document.createElement('div');
      row.className = 'flex gap-3 border-b border-garis py-3';
      row.innerHTML = `
        <img src="${b.produk.foto}" alt="" width="64" height="80" class="h-20 w-16 shrink-0 rounded-[12px] object-cover" />
        <div class="min-w-0 flex-1">
          <p class="font-serif text-[20px] font-semibold leading-tight">Kaftan ${b.produk.nama}</p>
          <p class="mt-1 text-[12px] leading-5 text-muted">${b.warnaLabel} · ${b.qty} x ${formatRupiah(b.produk.harga)}</p>
        </div>
        <p class="tabular shrink-0 text-[14px]">${formatRupiah(b.jumlah)}</p>
      `;
      daftar.append(row);
    }
  }

  const tulis = (id: string, nilai: string) => {
    const node = el(id);
    if (node) node.textContent = nilai;
  };

  tulis('ringkas-qty', String(jumlahUnit(items)));
  tulis('ringkas-subtotal', formatRupiah(subtotal));
  tulis('ringkas-berat', `${beratKg} kg`);

  // Ongkir dari pilihan kurir di keranjang; kalau belum ada, admin mengonfirmasi.
  const ongkirPilihan = bacaOngkir(items);
  if (ongkirPilihan) {
    tulis('ringkas-ongkir', formatRupiah(ongkirPilihan.price));
    tulis('ringkas-kurir', `${ongkirPilihan.label} ke ${ongkirPilihan.area}`);
    tulis('ringkas-total', formatRupiah(subtotal + ongkirPilihan.price));
    const alamatEl = el<HTMLTextAreaElement>('alamat');
    if (alamatEl && !alamatEl.value) alamatEl.value = `\n${ongkirPilihan.area}`;
    el('cek-ongkir-dulu')?.setAttribute('hidden', '');
  } else {
    tulis('ringkas-ongkir', 'Dikonfirmasi admin');
    tulis('ringkas-total', formatRupiah(subtotal));
  }

  const dataPixel = {
    content_ids: [...new Set(items.map((i) => i.slug))],
    content_type: 'product',
    num_items: jumlahUnit(items),
    value: subtotal,
    currency: 'IDR',
  };
  lacak('InitiateCheckout', dataPixel);

  /* ── submit ───────────────────────────────────────────────────────────── */

  let kunciIdempotensi = kunciBaru();

  const pesan = (teks: string) => {
    if (status) status.textContent = teks;
  };

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!form.reportValidity()) return;

    const setuju = el<HTMLInputElement>('setuju');
    if (!setuju?.checked) {
      pesan('Centang persetujuan pemrosesan data dulu.');
      setuju?.focus();
      return;
    }

    const turnstile = document.querySelector<HTMLInputElement>('[name="cf-turnstile-response"]');
    const turnstileToken = turnstile?.value ?? '';
    if (data.turnstileSiteKey && !turnstileToken) {
      pesan('Selesaikan verifikasi keamanan dulu.');
      return;
    }

    const pembeli = {
      nama: el<HTMLInputElement>('nama')?.value ?? '',
      wa: el<HTMLInputElement>('wa')?.value ?? '',
      alamat: el<HTMLTextAreaElement>('alamat')?.value ?? '',
      zona: '',
      catatan: el<HTMLTextAreaElement>('catatan')?.value ?? '',
      setuju: true,
    };

    tombol?.setAttribute('disabled', '');
    pesan('Membuat pesanan...');

    try {
      const res = await fetch('/api/pesanan', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'idempotency-key': kunciIdempotensi,
        },
        body: JSON.stringify({
          items: items.map((i) => ({ slug: i.slug, warna: i.warna, qty: i.qty })),
          pembeli,
          ongkir: ongkirPilihan
            ? { price: ongkirPilihan.price, label: ongkirPilihan.label, area: ongkirPilihan.area }
            : null,
          turnstileToken,
        }),
      });

      const jawaban = (await res.json().catch(() => ({}))) as JawabanPesanan;

      if (!res.ok || !jawaban.kode || !jawaban.token) {
        if (res.status >= 500) kunciIdempotensi = kunciBaru();
        pesan(jawaban.error?.message ?? 'Pesanan gagal dibuat. Coba lagi atau hubungi WhatsApp.');
        tombol?.removeAttribute('disabled');
        return;
      }

      try {
        sessionStorage.setItem(`batik-astina-token-${jawaban.kode}`, jawaban.token);
      } catch {
        /* Mode privat: token tetap dibawa di fragmen URL. */
      }

      const tujuan = `/pesanan/?kode=${encodeURIComponent(jawaban.kode)}#t=${encodeURIComponent(jawaban.token)}`;
      // Pesanan masuk, tapi belum dibayar (admin konfirmasi lewat WhatsApp),
      // jadi dicatat sebagai Lead, bukan Purchase. Jeda singkat supaya
      // kiriman Pixel sempat jalan sebelum pindah halaman.
      lacak('Lead', dataPixel, jawaban.kode);
      window.setTimeout(() => window.location.assign(tujuan), 300);
    } catch {
      pesan('Koneksi terputus. Coba lagi; pesanan yang sama tidak akan tercatat dua kali.');
      tombol?.removeAttribute('disabled');
    }
  });
}
