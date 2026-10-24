import {
  simpanOngkir,
  tandaKeranjang,
  bacaKeranjang,
  simpanKeranjang,
  ubahJumlah,
  hapusItem,
  kosongkanKeranjang,
  jumlahUnit,
  formatRupiah,
  beratKirimKg,
  pesanPesanan,
  tautanWhatsApp,
  KUNCI_KERANJANG,
  MAKS_QTY,
  type ItemKeranjang,
} from './keranjang';

const MAKS_CEK_UNIT = 50;

interface ProdukKeranjang {
  slug: string;
  nama: string;
  nomor: number;
  harga: number;
  beratGram: number;
  foto: string;
  warna: Record<string, string>;
}

interface ZonaData {
  id: string;
  label: string;
  harga: number;
  cakupan: string;
}

interface DataHalaman {
  katalog: ProdukKeranjang[];
  zona: ZonaData[];
  packingGram: number;
  nomorWa: string | null;
  catatanOngkir: string;
}

interface Rate {
  courier: string;
  service: string | null;
  price: number;
  etd: string | null;
  cod: boolean;
}

interface FallbackApi {
  zona: string;
  label: string;
  price: number;
  satuan?: string;
  catatan?: string;
}

interface DataOngkirApi {
  source?: 'live' | 'fallback' | 'error';
  provider?: 'mengantar' | 'raja';
  fallbackFrom?: 'mengantar';
  beratKg?: number;
  rates?: Rate[];
  fetchedAt?: string;
  stale?: boolean;
  handling?: number;
  reason?: string;
  fallback?: FallbackApi | null;
  note?: string;
  error?: { code?: string; message?: string };
}

interface Area {
  id: string;
  provider?: 'mengantar' | 'raja';
  label: string;
  kota?: string | null;
  provinsi?: string | null;
  kodePos?: string | null;
}

interface DataAreaApi {
  suggestions?: Area[];
  provider?: 'mengantar' | 'raja';
  note?: string;
  error?: { code?: string; message?: string };
}

interface OngkirTerpilih {
  price: number;
  label: string;
  source: 'live' | 'fallback';
}

const kunciRate = (r: Rate) => `${r.courier}|${r.service ?? ''}|${r.price}|${r.etd ?? ''}`;
const labelRate = (r: Rate) => [r.courier, r.service, r.etd].filter(Boolean).join(', ');

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

function mulai() {
  const elemenData = document.getElementById('data-keranjang');
  const daftar = document.getElementById('daftar-item');
  const kosong = document.getElementById('keranjang-kosong');
  const isi = document.getElementById('keranjang-isi');
  const memuat = document.getElementById('memuat-keranjang');
  const status = document.getElementById('status-keranjang');
  const inputArea = document.getElementById('tujuan') as HTMLInputElement | null;
  const pilihZona = document.getElementById('zona') as HTMLSelectElement | null;
  const saranArea = document.getElementById('saran-area') as HTMLUListElement | null;
  const statusArea = document.getElementById('status-area');
  const memuatArea = document.getElementById('memuat-area');
  const pembungkusArea = document.getElementById('pembungkus-area');
  const cek = document.getElementById('cek-ongkir') as HTMLButtonElement | null;
  const statusOngkir = document.getElementById('status-ongkir');
  const hasil = document.getElementById('hasil-ongkir');
  const tautanWa = document.getElementById('pesan-wa') as HTMLAnchorElement | null;
  const kosongkan = document.getElementById('kosongkan') as HTMLButtonElement | null;
  const ringkasQty = document.getElementById('ringkas-qty');
  const ringkasSubtotal = document.getElementById('ringkas-subtotal');
  const ringkasBerat = document.getElementById('ringkas-berat');
  const ringkasTotal = document.getElementById('ringkas-total');
  const labelTotal = document.getElementById('label-total');
  const catatanTotal = document.getElementById('catatan-total');
  const tambahModel = document.getElementById('tambah-model');

  if (
    !elemenData ||
    !daftar ||
    !kosong ||
    !isi ||
    !memuat ||
    !status ||
    !inputArea ||
    !saranArea ||
    !statusArea ||
    !memuatArea ||
    !pembungkusArea ||
    !cek ||
    !statusOngkir ||
    !hasil
  ) {
    return;
  }

  let data: DataHalaman;
  try {
    data = JSON.parse(elemenData.textContent ?? '{}') as DataHalaman;
  } catch {
    memuat.textContent = 'Data keranjang gagal dimuat. Buka ulang halaman.';
    return;
  }

  if (!data || !Array.isArray(data.katalog) || !Array.isArray(data.zona)) {
    memuat.textContent = 'Data keranjang gagal dimuat. Buka ulang halaman.';
    return;
  }

  const peta = new Map(data.katalog.map((p) => [p.slug, p]));
  const petaZona = new Map(data.zona.map((z) => [z.id, z]));
  const packingGram = Math.max(0, Number(data.packingGram) || 100);

  let items: ItemKeranjang[] = [];
  let ongkir: OngkirTerpilih | null = null;
  let rates: Rate[] = [];
  let rateTerpilih: string | null = null;
  let semuaKurir = false;
  let quoteDiminta = false;
  let permintaanKe = 0;
  let area: Area | null = null;
  let saran: Area[] = [];
  let indeksAktif = -1;
  let timerArea: ReturnType<typeof setTimeout> | null = null;
  let permintaanArea = 0;

  const muat = () => {
    const asli = bacaKeranjang();
    const sah = asli.filter((i) => {
      const p = peta.get(i.slug);
      return Boolean(p && p.warna[i.warna]);
    });

    if (sah.length !== asli.length) simpanKeranjang(sah);

    return sah;
  };

  const hitungSubtotal = () =>
    items.reduce((n, i) => n + (peta.get(i.slug)?.harga ?? 0) * i.qty, 0);

  const hitungGram = () =>
    items.reduce((n, i) => n + (peta.get(i.slug)?.beratGram ?? 0) * i.qty, packingGram);

  const hitungKg = () => beratKirimKg(hitungGram());

  const umumkan = (pesan: string) => {
    status.textContent = pesan;
  };

  const formatWaktu = (iso?: string) => {
    if (!iso) return '';
    const waktu = new Date(iso);
    if (Number.isNaN(waktu.getTime())) return '';
    return waktu.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  };

  const perbaruiWa = (subtotal: number, kg: number) => {
    if (!tautanWa) return;

    if (!data.nomorWa || items.length === 0) {
      tautanWa.hidden = true;
      return;
    }

    const baris = items.map((i) => {
      const p = peta.get(i.slug)!;
      return {
        nama: p.nama,
        warna: p.warna[i.warna] ?? i.warna,
        qty: i.qty,
        harga: p.harga,
      };
    });

    const tujuan = area?.label ?? petaZona.get(pilihZona?.value ?? '')?.label;
    const teks = pesanPesanan(baris, {
      subtotal,
      beratKg: kg,
      zona: tujuan,
      ongkir: ongkir?.price ?? null,
      ongkirLabel: ongkir?.label,
    });

    tautanWa.href = tautanWhatsApp(data.nomorWa, teks);
    tautanWa.hidden = false;
    tautanWa.setAttribute(
      'aria-label',
      `Kirim daftar ${jumlahUnit(items)} buah lewat WhatsApp, membuka tab baru`,
    );
  };

  const perbaruiRingkasan = () => {
    simpanOngkir(
      ongkir && area && ongkir.source === 'live'
        ? { price: ongkir.price, label: ongkir.label, area: area.label, sig: tandaKeranjang(items) }
        : null,
    );
    const subtotal = hitungSubtotal();
    const kg = hitungKg();

    if (ringkasQty) ringkasQty.textContent = String(jumlahUnit(items));
    if (ringkasSubtotal) ringkasSubtotal.textContent = formatRupiah(subtotal);
    if (ringkasBerat) ringkasBerat.textContent = `${kg} kg`;

    const total = subtotal + (ongkir?.price ?? 0);
    if (ringkasTotal) ringkasTotal.textContent = formatRupiah(total);
    if (labelTotal) labelTotal.textContent = ongkir ? 'Perkiraan total' : 'Subtotal';
    if (catatanTotal) {
      catatanTotal.textContent = ongkir
        ? `Termasuk ongkir: ${ongkir.label}.`
        : 'Belum termasuk ongkir.';
    }

    cek.disabled = items.length === 0;
    perbaruiWa(subtotal, kg);
  };

  const batalkanOngkir = (pesan = '') => {
    permintaanKe += 1;
    ongkir = null;
    rates = [];
    rateTerpilih = null;
    semuaKurir = false;
    hasil.replaceChildren();
    statusOngkir.textContent = pesan;
    cek.textContent = 'Cek ongkir';
    cek.disabled = items.length === 0;
    perbaruiRingkasan();
  };

  const tutupSaran = () => {
    saranArea.hidden = true;
    inputArea.setAttribute('aria-expanded', 'false');
    inputArea.removeAttribute('aria-activedescendant');
    indeksAktif = -1;
  };

  const pilihArea = (pilihan: Area) => {
    area = pilihan;
    inputArea.value = pilihan.label;
    if (pilihZona) pilihZona.value = '';
    saran = [];
    permintaanArea += 1;

    if (timerArea) {
      clearTimeout(timerArea);
      timerArea = null;
    }

    memuatArea.hidden = true;
    tutupSaran();
    statusArea.textContent = 'Area dipilih. Tekan Cek ongkir.';

    const ada = Boolean(ongkir) || rates.length > 0;
    batalkanOngkir(ada ? 'Area berubah. Cek ongkir lagi.' : '');
  };

  const gambarSaran = () => {
    saranArea.replaceChildren();

    if (saran.length === 0) {
      tutupSaran();
      return;
    }

    saran.forEach((pilihan, i) => {
      const opsi = document.createElement('li');
      opsi.id = `area-opsi-${i}`;
      opsi.setAttribute('role', 'option');
      opsi.setAttribute('aria-selected', String(i === indeksAktif));
      opsi.className = [
        'flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-2 text-[13px] leading-5',
        i === indeksAktif ? 'bg-indigo text-paper' : 'text-ink hover:bg-indigo/5',
      ].join(' ');

      const teks = document.createElement('span');
      teks.className = 'min-w-0';
      teks.textContent = pilihan.label;

      const kode = document.createElement('span');
      kode.className = [
        'tabular shrink-0 text-[11px]',
        i === indeksAktif ? 'text-paper/80' : 'text-muted',
      ].join(' ');
      kode.textContent = pilihan.kodePos ?? '';

      opsi.append(teks, kode);
      opsi.addEventListener('mousedown', (e) => {
        e.preventDefault();
        pilihArea(pilihan);
      });
      opsi.addEventListener('click', () => pilihArea(pilihan));
      saranArea.append(opsi);
    });

    saranArea.hidden = false;
    inputArea.setAttribute('aria-expanded', 'true');

    if (indeksAktif >= 0) {
      inputArea.setAttribute('aria-activedescendant', `area-opsi-${indeksAktif}`);
      saranArea
        .querySelector<HTMLElement>(`#area-opsi-${indeksAktif}`)
        ?.scrollIntoView({ block: 'nearest' });
    } else {
      inputArea.removeAttribute('aria-activedescendant');
    }
  };

  const cariArea = async (kata: string) => {
    const nomor = ++permintaanArea;
    memuatArea.hidden = false;
    statusArea.textContent = 'Mencari area...';

    try {
      const res = await fetch(`/api/area?q=${encodeURIComponent(kata)}`, {
        headers: { accept: 'application/json' },
      });
      const payload = (await res.json().catch(() => null)) as DataAreaApi | null;

      if (nomor !== permintaanArea) return;

      const saranBaru = payload?.suggestions;

      if (!res.ok || !Array.isArray(saranBaru)) {
        saran = [];
        tutupSaran();
        statusArea.textContent =
          res.status === 404 || res.status === 503
            ? 'Pencarian area belum aktif. Pakai perkiraan zona di bawah.'
            : (payload?.error?.message ?? 'Pencarian area gagal. Coba lagi.');
        return;
      }

      saran = saranBaru.slice(0, 5);
      indeksAktif = -1;

      if (saran.length === 0) {
        tutupSaran();
        statusArea.textContent = 'Area tidak ditemukan. Coba nama kota, kecamatan, atau kode pos.';
        return;
      }

      gambarSaran();
      statusArea.textContent = `${saran.length} area ditemukan. Pilih dengan panah atau klik.`;
    } catch {
      if (nomor !== permintaanArea) return;
      saran = [];
      tutupSaran();
      statusArea.textContent =
        'Pencarian area belum bisa dihubungi. Pakai perkiraan zona di bawah.';
    } finally {
      if (nomor === permintaanArea) memuatArea.hidden = true;
    }
  };

  const gambarItem = () => {
    daftar.replaceChildren();

    for (const item of items) {
      const p = peta.get(item.slug);
      if (!p) continue;
      const labelWarna = p.warna[item.warna] ?? item.warna;

      const baris = node(
        'article',
        'grid grid-cols-[76px_1fr] gap-4 border-b border-ink/15 py-5 sm:grid-cols-[96px_1fr]',
      );

      const tautanFoto = node('a', 'block text-ink no-underline');
      tautanFoto.href = `/produk/${p.slug}/`;
      const bingkai = node('div', 'aspect-[4/5] overflow-hidden bg-paper');
      const foto = node('img', 'h-full w-full object-cover');
      foto.src = p.foto;
      foto.alt = `Kaftan ${p.nama} warna ${labelWarna}`;
      foto.width = 200;
      foto.height = 250;
      foto.loading = 'lazy';
      bingkai.append(foto);
      tautanFoto.append(bingkai);

      const isiBaris = node('div', 'min-w-0');
      const kepala = node('div', 'flex items-start justify-between gap-4');
      const kiri = node('div', 'min-w-0');
      kiri.append(
        node('span', 'tabular block text-[12px] leading-none text-soga', String(p.nomor).padStart(2, '0')),
      );

      const nama = node('a', 'mt-1 block font-serif text-[24px] leading-tight text-ink hover:text-soga', p.nama);
      nama.href = `/produk/${p.slug}/`;
      kiri.append(nama);
      kiri.append(node('p', 'mt-1 text-[13px] leading-5 text-muted', `Warna ${labelWarna}`));

      const harga = node('p', 'tabular shrink-0 text-[13px] leading-5 text-indigo', formatRupiah(p.harga));
      kepala.append(kiri, harga);

      const kaki = node('div', 'mt-4 flex flex-wrap items-center justify-between gap-4');
      const grup = node('div', 'flex h-11 w-fit items-center border border-line');
      grup.setAttribute('role', 'group');
      grup.setAttribute('aria-label', `Jumlah ${p.nama}, warna ${labelWarna}`);

      const kurang = node(
        'button',
        'flex h-11 w-11 items-center justify-center text-[18px] text-indigo hover:bg-indigo/5 disabled:cursor-not-allowed disabled:opacity-40',
        '−',
      );
      kurang.type = 'button';
      kurang.disabled = item.qty <= 1;
      kurang.dataset.aksi = 'kurang';
      kurang.dataset.slug = item.slug;
      kurang.dataset.warna = item.warna;
      kurang.setAttribute('aria-label', `Kurangi jumlah ${p.nama} warna ${labelWarna}`);

      const angka = node(
        'span',
        'tabular flex h-11 w-10 items-center justify-center border-x border-line text-[14px]',
        String(item.qty),
      );
      angka.setAttribute('aria-label', `Jumlah ${item.qty}`);

      const tambah = node(
        'button',
        'flex h-11 w-11 items-center justify-center text-[18px] text-indigo hover:bg-indigo/5 disabled:cursor-not-allowed disabled:opacity-40',
        '+',
      );
      tambah.type = 'button';
      tambah.disabled = item.qty >= MAKS_QTY;
      tambah.dataset.aksi = 'tambah';
      tambah.dataset.slug = item.slug;
      tambah.dataset.warna = item.warna;
      tambah.setAttribute('aria-label', `Tambah jumlah ${p.nama} warna ${labelWarna}`);

      grup.append(kurang, angka, tambah);

      const kanan = node('div', 'flex items-center gap-4');
      kanan.append(
        node('p', 'tabular text-[15px] font-medium text-ink', formatRupiah(p.harga * item.qty)),
      );

      const hapus = node(
        'button',
        'min-h-11 px-1 text-[13px] text-muted underline decoration-line underline-offset-4 hover:text-terakota',
        'Hapus',
      );
      hapus.type = 'button';
      hapus.dataset.aksi = 'hapus';
      hapus.dataset.slug = item.slug;
      hapus.dataset.warna = item.warna;
      hapus.setAttribute('aria-label', `Hapus ${p.nama} warna ${labelWarna} dari keranjang`);

      kanan.append(hapus);
      kaki.append(grup, kanan);
      isiBaris.append(kepala, kaki);
      baris.append(tautanFoto, isiBaris);
      daftar.append(baris);
    }
  };

  const fokusKembali = (aksi: string, slug: string, warna: string) => {
    const selector = `button[data-aksi="${aksi}"][data-slug="${slug}"][data-warna="${warna}"]`;
    const target = daftar.querySelector<HTMLButtonElement>(selector);
    if (target && !target.disabled) {
      target.focus();
      return;
    }

    const lain = daftar.querySelector<HTMLButtonElement>(
      `button[data-aksi][data-slug="${slug}"][data-warna="${warna}"]:not(:disabled)`,
    );
    lain?.focus();
  };

  const gambar = () => {
    memuat.hidden = true;
    const ada = items.length > 0;
    kosong.hidden = ada;
    isi.hidden = !ada;

    if (!ada) {
      daftar.replaceChildren();
      quoteDiminta = false;
      ongkir = null;
      rates = [];
      rateTerpilih = null;
      hasil.replaceChildren();
      statusOngkir.textContent = '';
      perbaruiRingkasan();
      return;
    }

    gambarItem();
    perbaruiRingkasan();
  };

  const tampilkanRate = () => {
    const tampil = semuaKurir ? rates : rates.slice(0, 3);
    const fieldset = node('fieldset', 'm-0 border-0 p-0');
    fieldset.append(node('legend', 'sr-only', 'Pilih kurir'));

    for (const rate of tampil) {
      const label = node(
        'label',
        'flex min-h-11 cursor-pointer items-center gap-3 border-b border-ink/15 py-2',
      );

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'kurir';
      radio.value = kunciRate(rate);
      radio.className = 'h-4 w-4 shrink-0 accent-indigo';
      radio.checked = kunciRate(rate) === rateTerpilih;
      radio.setAttribute('aria-label', `${rate.courier}, ${formatRupiah(rate.price)}`);

      radio.addEventListener('change', () => {
        rateTerpilih = kunciRate(rate);
        ongkir = { price: rate.price, label: labelRate(rate), source: 'live' };
        perbaruiRingkasan();
      });

      const nama = node('span', 'min-w-0 flex-1 text-[14px]', rate.courier);
      if (rate.service) nama.append(node('span', 'text-muted', ` ${rate.service}`));

      const kanan = node('span', 'shrink-0 text-right');
      kanan.append(node('span', 'tabular block text-[14px] text-indigo', formatRupiah(rate.price)));
      kanan.append(
        node(
          'span',
          'block text-[12px] leading-5 text-muted',
          rate.etd ? `Estimasi ${rate.etd}` : 'Estimasi belum tersedia',
        ),
      );

      label.append(radio, nama, kanan);
      fieldset.append(label);
    }

    if (!semuaKurir && rates.length > 3) {
      const lihatSemua = node(
        'button',
        'mt-2 inline-flex min-h-11 items-center text-[13px] text-indigo underline decoration-line underline-offset-4 hover:text-soga',
        `Lihat semua ${rates.length} kurir`,
      );
      lihatSemua.type = 'button';
      lihatSemua.addEventListener('click', () => {
        semuaKurir = true;
        tampilkanRate();
      });
      fieldset.append(lihatSemua);
    }

    hasil.replaceChildren(fieldset);
  };

  const tampilkanLive = (payload: DataOngkirApi) => {
    rates = Array.isArray(payload.rates) ? payload.rates : [];
    statusArea.textContent = '';

    if (rates.length === 0) {
      batalkanOngkir('Belum ada kurir yang melayani tujuan ini.');
      return;
    }

    semuaKurir = false;
    if (!rateTerpilih || !rates.some((r) => kunciRate(r) === rateTerpilih)) {
      rateTerpilih = kunciRate(rates[0]);
    }

    const terpilih = rates.find((r) => kunciRate(r) === rateTerpilih) ?? rates[0];
    ongkir = { price: terpilih.price, label: labelRate(terpilih), source: 'live' };

    tampilkanRate();

    const waktu = formatWaktu(payload.fetchedAt);
    const catatanProvider =
      payload.provider === 'raja'
        ? payload.fallbackFrom === 'mengantar'
          ? ' Tarif cadangan dari RajaOngkir karena layanan utama sedang terganggu.'
          : ' Tarif dari RajaOngkir.'
        : '';
    const catatanStale = payload.stale
      ? ' Tarif tersimpan, koneksi ke layanan sedang terganggu.'
      : '';
    const catatanHandling =
      (payload.handling ?? 0) > 0 ? ' Harga sudah termasuk biaya penanganan.' : '';

    statusOngkir.textContent = `Estimasi tarif kurir${waktu ? ` per ${waktu}` : ''}.${catatanProvider}${catatanStale}${catatanHandling}`;
    perbaruiRingkasan();
  };

  const tampilkanFallback = (
    zona: ZonaData | null,
    catatan: string,
    dariApi?: FallbackApi | null,
  ) => {
    const harga = Number(dariApi?.price) || zona?.harga || 0;
    const labelZona = dariApi?.label ?? zona?.label ?? '';

    if (harga <= 0) {
      ongkir = null;
      rates = [];
      rateTerpilih = null;
      semuaKurir = false;

      const galat = node('div', 'border-l-2 border-terakota pl-3');
      galat.append(
        node('p', 'text-[13px] leading-6 text-ink', 'Tarif otomatis belum bisa dihitung.'),
      );
      galat.append(
        node(
          'p',
          'mt-2 text-[12px] leading-5 text-muted',
          catatan || 'Pilih perkiraan zona di bawah atau coba lagi.',
        ),
      );
      hasil.replaceChildren(galat);
      statusOngkir.textContent = 'Tarif kurir belum tersedia.';
      perbaruiRingkasan();
      return;
    }

    ongkir = { price: harga, label: `Perkiraan zona ${labelZona}`, source: 'fallback' };
    rates = [];
    rateTerpilih = null;
    semuaKurir = false;

    const kotak = node('div', 'border-l-2 border-soga pl-3');
    kotak.append(node('p', 'text-[12px] uppercase tracking-[.08em] text-soga', 'Perkiraan zona'));

    const baris = node('div', 'mt-1 flex items-baseline justify-between gap-4');
    baris.append(
      node('span', 'text-[14px] text-ink', `Zona ${labelZona}`),
      node('span', 'tabular text-[18px] text-indigo', formatRupiah(harga)),
    );
    kotak.append(baris);
    kotak.append(
      node('p', 'mt-2 text-[12px] leading-5 text-muted', data.catatanOngkir),
    );

    const kg = hitungKg();
    if (kg > 1) {
      kotak.append(
        node(
          'p',
          'mt-2 text-[12px] leading-5 text-soga',
          `Berat total ${kg} kg. Tambahan kg dikonfirmasi lewat WhatsApp.`,
        ),
      );
    }

    if (catatan) kotak.append(node('p', 'mt-2 text-[12px] leading-5 text-muted', catatan));

    hasil.replaceChildren(kotak);
    statusArea.textContent = '';
    statusOngkir.textContent = 'Perkiraan zona ditampilkan.';
    perbaruiRingkasan();
  };

  const tampilkanHasil = (
    payload: DataOngkirApi | null,
    zona: ZonaData | null,
    catatanTambahan = '',
  ) => {
    if (!payload) {
      tampilkanFallback(zona, catatanTambahan || 'Layanan ongkir otomatis belum bisa dihubungi.');
      return;
    }

    if (payload.source === 'live' && Array.isArray(payload.rates)) {
      tampilkanLive(payload);
      return;
    }

    if (!payload.fallback && !zona) {
      tampilkanFallback(
        zona,
        catatanTambahan ||
          payload.error?.message ||
          'Pilih perkiraan zona di bawah atau coba lagi.',
      );
      return;
    }

    tampilkanFallback(
      zona,
      catatanTambahan || payload.note || '',
      payload.fallback ?? null,
    );
  };

  cek.addEventListener('click', async () => {
    const zona = petaZona.get(pilihZona?.value ?? '');

    if (!area && !zona) {
      statusOngkir.textContent = 'Ketik dan pilih area tujuan dulu.';
      inputArea.focus();
      return;
    }

    if (items.length === 0) {
      statusOngkir.textContent = 'Keranjang masih kosong.';
      return;
    }

    if (jumlahUnit(items) > MAKS_CEK_UNIT) {
      statusOngkir.textContent = `Cek otomatis maksimal ${MAKS_CEK_UNIT} buah. Kurangi jumlah atau hubungi WhatsApp.`;
      return;
    }

    quoteDiminta = true;
    const nomor = ++permintaanKe;
    cek.disabled = true;
    cek.textContent = 'Menghitung...';
    hasil.replaceChildren();
    statusOngkir.textContent = 'Menghubungi layanan ongkir...';

    const kontrol = new AbortController();
    const timer = setTimeout(() => kontrol.abort(), 15000);

    try {
      const res = await fetch('/api/ongkir', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        signal: kontrol.signal,
        body: JSON.stringify({
          ...(area
            ? {
                dest: area.id,
                provider: area.provider ?? 'mengantar',
                destLabel: area.label,
                ...(area.kota ? { destKota: area.kota } : {}),
                ...(area.provinsi ? { destProvinsi: area.provinsi } : {}),
                ...(area.kodePos ? { destKodePos: area.kodePos } : {}),
              }
            : {}),
          ...(zona ? { zona: zona.id } : {}),
          items: items.map((i) => ({ slug: i.slug, qty: i.qty })),
        }),
      });

      const payload = (await res.json().catch(() => null)) as DataOngkirApi | null;

      if (nomor !== permintaanKe) return;

      if (!res.ok && !payload?.fallback) {
        const zonaAman = res.status === 400 ? null : (zona ?? null);
        tampilkanFallback(
          zonaAman,
          payload?.error?.message ?? 'Layanan ongkir otomatis belum bisa dihubungi.',
        );
        return;
      }

      tampilkanHasil(
        payload,
        zona ?? null,
        !res.ok ? 'Layanan tarif sedang tidak bisa dihubungi, perkiraan zona ditampilkan.' : '',
      );
    } catch (error) {
      if (nomor !== permintaanKe) return;
      const pesan =
        (error as { name?: string } | null)?.name === 'AbortError'
          ? 'Pengecekan ongkir melebihi batas waktu.'
          : 'Layanan ongkir otomatis belum bisa dihubungi.';
      tampilkanFallback(zona ?? null, pesan);
    } finally {
      clearTimeout(timer);
      if (nomor === permintaanKe) {
        cek.disabled = items.length === 0;
        cek.textContent = 'Cek ongkir';
      }
    }
  });

  pilihZona?.addEventListener('change', () => {
    if (pilihZona?.value) {
      area = null;
      inputArea.value = '';
      saran = [];
      permintaanArea += 1;

      if (timerArea) {
        clearTimeout(timerArea);
        timerArea = null;
      }

      tutupSaran();
      memuatArea.hidden = true;
      statusArea.textContent = '';
    }

    const ada = Boolean(ongkir) || rates.length > 0;
    batalkanOngkir(ada ? 'Zona berubah. Cek ongkir lagi.' : '');
  });

  inputArea.addEventListener('input', () => {
    const kata = inputArea.value.trim();
    area = null;
    saran = [];
    tutupSaran();
    permintaanArea += 1;

    if (timerArea) {
      clearTimeout(timerArea);
      timerArea = null;
    }

    const ada = Boolean(ongkir) || rates.length > 0;
    batalkanOngkir(ada ? 'Area berubah. Cek ongkir lagi.' : '');

    if (kata.length < 2) {
      memuatArea.hidden = true;
      statusArea.textContent = kata.length === 1 ? 'Ketik minimal 2 huruf.' : '';
      return;
    }

    memuatArea.hidden = false;
    statusArea.textContent = 'Mencari area...';
    timerArea = setTimeout(() => {
      timerArea = null;
      void cariArea(kata);
    }, 300);
  });

  inputArea.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!saranArea.hidden) {
        e.preventDefault();
        tutupSaran();
      }
      return;
    }

    if (saranArea.hidden || saran.length === 0) {
      if (e.key === 'ArrowDown' && saran.length > 0) {
        e.preventDefault();
        indeksAktif = 0;
        gambarSaran();
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      indeksAktif = (indeksAktif + 1) % saran.length;
      gambarSaran();
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      indeksAktif = indeksAktif <= 0 ? saran.length - 1 : indeksAktif - 1;
      gambarSaran();
      return;
    }

    if (e.key === 'Enter' && indeksAktif >= 0) {
      e.preventDefault();
      pilihArea(saran[indeksAktif]);
    }
  });

  inputArea.addEventListener('blur', () => {
    window.setTimeout(() => {
      if (!pembungkusArea.contains(document.activeElement)) tutupSaran();
    }, 150);
  });

  daftar.addEventListener('click', (e) => {
    const target = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-aksi]');
    if (!target) return;

    const aksi = target.dataset.aksi;
    const slug = target.dataset.slug;
    const warna = target.dataset.warna;
    if (!aksi || !slug || !warna) return;

    const p = peta.get(slug);
    const item = items.find((i) => i.slug === slug && i.warna === warna);
    if (!p || !item) return;
    const labelWarna = p.warna[warna] ?? warna;

    if (aksi === 'kurang') {
      if (item.qty <= 1) return;
      const baru = item.qty - 1;
      items = ubahJumlah(slug, warna, baru);
      batalkanOngkir(quoteDiminta ? 'Jumlah berubah. Cek ongkir lagi.' : '');
      gambar();
      umumkan(`Jumlah ${p.nama} warna ${labelWarna} menjadi ${baru}.`);
      fokusKembali('kurang', slug, warna);
      return;
    }

    if (aksi === 'tambah') {
      if (item.qty >= MAKS_QTY) {
        umumkan(`Jumlah ${p.nama} sudah maksimal ${MAKS_QTY} per model.`);
        return;
      }
      const baru = item.qty + 1;
      items = ubahJumlah(slug, warna, baru);
      batalkanOngkir(quoteDiminta ? 'Jumlah berubah. Cek ongkir lagi.' : '');
      gambar();
      umumkan(`Jumlah ${p.nama} warna ${labelWarna} menjadi ${baru}.`);
      fokusKembali('tambah', slug, warna);
      return;
    }

    if (aksi === 'hapus') {
      items = hapusItem(slug, warna);
      batalkanOngkir(quoteDiminta ? 'Keranjang berubah. Cek ongkir lagi.' : '');
      gambar();
      umumkan(`${p.nama} warna ${labelWarna} dihapus dari keranjang.`);
      tambahModel?.focus({ preventScroll: true });
    }
  });

  kosongkan?.addEventListener('click', () => {
    if (!items.length) return;
    if (!window.confirm('Kosongkan semua model dari keranjang?')) return;

    items = kosongkanKeranjang();
    quoteDiminta = false;
    batalkanOngkir();
    gambar();
  });

  window.addEventListener('storage', (e) => {
    if (e.key !== KUNCI_KERANJANG) return;

    items = muat();
    quoteDiminta = false;
    batalkanOngkir();
    gambar();

    if (items.length > 0) umumkan('Keranjang diperbarui dari tab lain.');
  });

  items = muat();
  gambar();
}

mulai();
