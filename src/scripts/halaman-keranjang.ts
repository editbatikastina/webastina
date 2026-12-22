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
const MAKS_CEK_BARIS = 20;

interface ProdukKeranjang {
  slug: string;
  nama: string;
  nomor: number;
  harga: number;
  beratGram: number;
  foto: string;
  warna: Record<string, string>;
}

interface DataHalaman {
  katalog: ProdukKeranjang[];
  packingGram: number;
  nomorWa: string | null;
  catatanOngkir: string;
}

/** Satu tarif seperti yang dikirim `src/server/ongkir-server.ts`. */
interface TarifApi {
  kurir: string;
  layanan: string | null;
  harga: number;
  eta: string | null;
  cod: boolean;
}

/** Tarif yang sudah diseragamkan untuk tampilan. */
interface Rate {
  courier: string;
  service: string | null;
  price: number;
  etd: string | null;
  cod: boolean;
  /** true kalau ini perkiraan zona, bukan tarif kurir sungguhan. */
  perkiraan: boolean;
}

interface DataOngkirApi {
  mode?: 'live' | 'perkiraan';
  beratKg?: number;
  zona?: string | null;
  hasil?: TarifApi[];
  perkiraan?: boolean;
  alasan?: string | null;
  diambilPada?: string;
  fallback?: TarifApi[] | null;
  error?: { code?: string; message?: string };
}

/** Satu area hasil pencarian, sudah diseragamkan untuk tampilan. */
interface Area {
  id: string;
  label: string;
  provinsi: string;
  zona: string;
}

interface DataAreaApi {
  mode?: 'live' | 'perkiraan';
  hasil?: { id: string; nama: string; provinsi: string; zona: string }[];
  alasan?: string | null;
  error?: { code?: string; message?: string };
}

interface OngkirTerpilih {
  price: number;
  label: string;
  source: 'live' | 'fallback';
}

const kunciRate = (r: Rate) => `${r.courier}|${r.service ?? ''}|${r.price}|${r.etd ?? ''}`;
const labelRate = (r: Rate) =>
  r.perkiraan
    ? `Perkiraan zona ${r.courier}`
    : [r.courier, r.service, r.etd].filter(Boolean).join(', ');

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

  if (!data || !Array.isArray(data.katalog)) {
    memuat.textContent = 'Data keranjang gagal dimuat. Buka ulang halaman.';
    return;
  }

  const peta = new Map(data.katalog.map((p) => [p.slug, p]));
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

    const tujuan = area?.label ?? '';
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
      ongkir && area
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
        i === indeksAktif ? 'bg-sogan text-gading' : 'text-sogan hover:bg-gading',
      ].join(' ');

      const teks = document.createElement('span');
      teks.className = 'min-w-0';
      teks.textContent = pilihan.label;

      const kode = document.createElement('span');
      kode.className = [
        'tabular shrink-0 text-[11px]',
        i === indeksAktif ? 'text-pasir' : 'text-muted',
      ].join(' ');
      kode.textContent = pilihan.provinsi;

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
      const res = await fetch(`/api/area?keyword=${encodeURIComponent(kata)}`, {
        headers: { accept: 'application/json' },
      });
      const payload = (await res.json().catch(() => null)) as DataAreaApi | null;

      if (nomor !== permintaanArea) return;

      if (!res.ok) {
        saran = [];
        tutupSaran();
        statusArea.textContent =
          payload?.error?.message ?? 'Pencarian area gagal. Coba lagi.';
        return;
      }

      const daftar = Array.isArray(payload?.hasil) ? payload.hasil : [];
      saran = daftar.slice(0, 5).map((a) => ({
        id: a.id,
        label: a.nama,
        provinsi: a.provinsi,
        zona: a.zona,
      }));
      indeksAktif = -1;

      if (saran.length === 0) {
        tutupSaran();
        statusArea.textContent = 'Area tidak ditemukan. Coba nama kota atau kecamatan.';
        return;
      }

      gambarSaran();
      statusArea.textContent = `${saran.length} area ditemukan. Pilih dengan panah atau klik.`;
    } catch {
      if (nomor !== permintaanArea) return;
      saran = [];
      tutupSaran();
      statusArea.textContent = 'Pencarian area belum bisa dihubungi. Coba lagi sebentar.';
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
        'grid grid-cols-[76px_1fr] gap-4 rounded-[16px] border border-garis bg-kertas p-3 sm:grid-cols-[96px_1fr] sm:p-4',
      );

      const tautanFoto = node('a', 'block text-sogan no-underline');
      tautanFoto.href = `/produk/${p.slug}/`;
      const bingkai = node('div', 'aspect-[4/5] overflow-hidden rounded-[12px] bg-gading');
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
      const nama = node(
        'a',
        'block font-serif text-[22px] font-semibold leading-tight text-sogan hover:underline hover:underline-offset-4',
        `Kaftan ${p.nama}`,
      );
      nama.href = `/produk/${p.slug}/`;
      kiri.append(nama);
      kiri.append(node('p', 'mt-1 text-[13px] leading-5 text-muted', `Warna ${labelWarna}`));

      const harga = node('p', 'tabular shrink-0 text-[13px] leading-5 text-muted', formatRupiah(p.harga));
      kepala.append(kiri, harga);

      const kaki = node('div', 'mt-4 flex flex-wrap items-center justify-between gap-4');
      const grup = node('div', 'flex h-11 w-fit items-center rounded-full border border-garis-kontrol bg-kertas');
      grup.setAttribute('role', 'group');
      grup.setAttribute('aria-label', `Jumlah ${p.nama}, warna ${labelWarna}`);

      const kurang = node(
        'button',
        'flex h-11 w-11 items-center justify-center rounded-full text-[18px] text-sogan hover:bg-gading disabled:cursor-not-allowed disabled:opacity-40',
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
        'tabular flex h-11 w-10 items-center justify-center text-[15px] font-semibold',
        String(item.qty),
      );
      angka.setAttribute('aria-label', `Jumlah ${item.qty}`);

      const tambah = node(
        'button',
        'flex h-11 w-11 items-center justify-center rounded-full text-[18px] text-sogan hover:bg-gading disabled:cursor-not-allowed disabled:opacity-40',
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
        node('p', 'tabular text-[15px] font-bold text-sogan', formatRupiah(p.harga * item.qty)),
      );

      const hapus = node(
        'button',
        'min-h-11 px-1 text-[13px] text-muted underline decoration-garis-kontrol underline-offset-4 hover:text-galat hover:decoration-galat',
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
        'flex min-h-11 cursor-pointer items-center gap-3 border-b border-garis py-2',
      );

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'kurir';
      radio.value = kunciRate(rate);
      radio.className = 'h-4 w-4 shrink-0 accent-sogan';
      radio.checked = kunciRate(rate) === rateTerpilih;
      radio.setAttribute(
        'aria-label',
        `${rate.perkiraan ? `Perkiraan zona ${rate.courier}` : rate.courier}, ${formatRupiah(rate.price)}`,
      );

      radio.addEventListener('change', () => {
        rateTerpilih = kunciRate(rate);
        ongkir = {
          price: rate.price,
          label: labelRate(rate),
          source: rate.perkiraan ? 'fallback' : 'live',
        };
        perbaruiRingkasan();
      });

      const nama = node(
        'span',
        'min-w-0 flex-1 text-[14px]',
        rate.perkiraan ? `Perkiraan zona ${rate.courier}` : rate.courier,
      );
      if (rate.service && !rate.perkiraan) nama.append(node('span', 'text-muted', ` ${rate.service}`));

      const kanan = node('span', 'shrink-0 text-right');
      kanan.append(node('span', 'tabular block text-[14px] font-semibold text-sogan', formatRupiah(rate.price)));
      kanan.append(
        node(
          'span',
          'block text-[12px] leading-5 text-muted',
          rate.perkiraan
            ? 'Bukan tarif kurir'
            : rate.etd
              ? `Estimasi ${rate.etd}`
              : 'Estimasi belum tersedia',
        ),
      );

      label.append(radio, nama, kanan);
      fieldset.append(label);
    }

    if (!semuaKurir && rates.length > 3) {
      const lihatSemua = node(
        'button',
        'tautan mt-2 inline-flex min-h-11 items-center text-[13px]',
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

  const petakanTarif = (t: TarifApi, perkiraan: boolean): Rate => ({
    courier: t.kurir,
    service: t.layanan ?? null,
    price: t.harga,
    etd: t.eta ?? null,
    cod: t.cod === true,
    perkiraan,
  });

  const tampilkanGalat = (pesan: string) => {
    ongkir = null;
    rates = [];
    rateTerpilih = null;
    semuaKurir = false;

    const kotak = node('div', 'rounded-[12px] border border-garis bg-gading p-3');
    kotak.append(
      node('p', 'text-[13px] font-semibold leading-6 text-sogan', 'Ongkir belum bisa dihitung.'),
    );
    kotak.append(
      node(
        'p',
        'mt-2 text-[12px] leading-5 text-muted',
        pesan || 'Coba lagi sebentar atau hubungi kami lewat WhatsApp.',
      ),
    );

    hasil.replaceChildren(kotak);
    statusOngkir.textContent = 'Tarif belum tersedia.';
    perbaruiRingkasan();
  };

  const tampilkanTarif = (
    daftar: Rate[],
    perkiraan: boolean,
    catatan = '',
    waktu = '',
  ) => {
    rates = daftar;
    statusArea.textContent = '';

    if (rates.length === 0) {
      tampilkanGalat(catatan || 'Belum ada kurir yang melayani tujuan ini.');
      return;
    }

    semuaKurir = false;
    if (!rateTerpilih || !rates.some((r) => kunciRate(r) === rateTerpilih)) {
      rateTerpilih = kunciRate(rates[0]);
    }

    const terpilih = rates.find((r) => kunciRate(r) === rateTerpilih) ?? rates[0];
    ongkir = {
      price: terpilih.price,
      label: labelRate(terpilih),
      source: perkiraan ? 'fallback' : 'live',
    };

    tampilkanRate();

    if (data.catatanOngkir) {
      hasil.append(node('p', 'mt-3 text-[12px] leading-5 text-muted', data.catatanOngkir));
    }

    const kapan = waktu ? ` per ${waktu}` : '';
    const utama = perkiraan
      ? `Perkiraan zona${kapan}. Angka ini bukan tarif kurir; ongkir pastinya dikonfirmasi admin.`
      : `Estimasi tarif kurir${kapan}.`;
    statusOngkir.textContent = catatan ? `${utama} ${catatan}` : utama;
    perbaruiRingkasan();
  };

  const pesanGalat = (payload: DataOngkirApi | null) => {
    const kode = payload?.error?.code;
    if (kode === 'TOO_MANY_ITEMS') return 'Terlalu banyak baris. Maksimal 20 baris per pengecekan.';
    if (kode === 'TOO_MANY_UNITS') return 'Maksimal 50 buah per pengecekan. Kurangi jumlah atau hubungi WhatsApp.';
    if (kode === 'EMPTY_CART') return 'Keranjang masih kosong.';
    if (kode === 'INVALID_DEST') return 'Pilih area tujuan dulu.';
    if (kode === 'UNKNOWN_PRODUCT' || kode === 'INVALID_QTY') {
      return 'Ada item yang tidak dikenali. Muat ulang halaman lalu susun keranjang lagi.';
    }
    if (kode === 'UPSTREAM_TIMEOUT') return 'Layanan ongkir terlalu lama menjawab. Coba lagi sebentar.';
    return 'Layanan ongkir otomatis belum bisa dihubungi. Coba lagi sebentar.';
  };

  cek.addEventListener('click', async () => {
    if (!area) {
      statusOngkir.textContent = 'Ketik dan pilih area tujuan dulu.';
      inputArea.focus();
      return;
    }

    if (items.length === 0) {
      statusOngkir.textContent = 'Keranjang masih kosong.';
      return;
    }

    if (items.length > MAKS_CEK_BARIS) {
      statusOngkir.textContent = `Cek otomatis maksimal ${MAKS_CEK_BARIS} baris. Kurangi model atau hubungi WhatsApp.`;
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
          dest: area.id,
          nama: area.label,
          items: items.map((i) => ({ slug: i.slug, qty: i.qty })),
        }),
      });

      const payload = (await res.json().catch(() => null)) as DataOngkirApi | null;

      if (nomor !== permintaanKe) return;

      if (!payload) {
        tampilkanGalat('Layanan ongkir otomatis belum bisa dihubungi. Coba lagi sebentar.');
        return;
      }

      // Hasil utama, atau tarif cadangan yang dikirim bersama galat upstream.
      const utama = Array.isArray(payload.hasil) ? payload.hasil : [];
      const cadangan = Array.isArray(payload.fallback) ? payload.fallback : [];
      const pakai = utama.length > 0 ? utama : cadangan;
      const perkiraan =
        utama.length === 0 || payload.mode === 'perkiraan' || payload.perkiraan === true;

      if (!res.ok && pakai.length === 0) {
        tampilkanGalat(pesanGalat(payload));
        return;
      }

      if (pakai.length === 0) {
        tampilkanGalat('Belum ada kurir yang melayani tujuan ini.');
        return;
      }

      const catatan = !res.ok
        ? 'Layanan tarif sedang tidak bisa dihubungi, perkiraan zona ditampilkan.'
        : '';

      tampilkanTarif(
        pakai.map((t) => petakanTarif(t, perkiraan)),
        perkiraan,
        catatan,
        formatWaktu(payload.diambilPada),
      );
    } catch (error) {
      if (nomor !== permintaanKe) return;
      const pesan =
        (error as { name?: string } | null)?.name === 'AbortError'
          ? 'Pengecekan ongkir melebihi batas waktu. Coba lagi.'
          : 'Layanan ongkir otomatis belum bisa dihubungi. Coba lagi sebentar.';
      tampilkanGalat(pesan);
    } finally {
      clearTimeout(timer);
      if (nomor === permintaanKe) {
        cek.disabled = items.length === 0;
        cek.textContent = 'Cek ongkir';
      }
    }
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
