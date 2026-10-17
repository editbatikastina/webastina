/* Admin Batik Astina — logika FE. Semua perubahan ditahan di memori sampai
 * tombol "Simpan & terbitkan" → POST /api/publish → 1 commit → situs rebuild. */
'use strict';

const WARNA_HEX = {
  'abu-abu': '#9b9b95', army: '#55632f', bata: '#a8543a', 'biru-muda': '#9fbcd8',
  'biru-navy': '#232c43', cokelat: '#8a5a2b', coklat: '#8a5a2b', 'coklat-susu': '#b08968',
  denim: '#41608a', 'dusty-pink': '#d8a7b1', hijau: '#2e6b3c', 'hijau-botol': '#1e4d33',
  hitam: '#17171a', jotol: '#5d4037', kuning: '#e5c34a', lavender: '#c5b3e6',
  lemon: '#efe08a', maroon: '#6d2233', merah: '#b03a2e', 'merah-maroon': '#822f35',
  mint: '#a8d8c8', navy: '#232c43', pink: '#e39cb5', 'pink-dusty': '#d8a7b1',
  putih: '#f4f1ea', sage: '#9caf88', ungu: '#6d4d92',
};

const S = { doc: null, fotoPaths: {}, urutFolder: {}, situs: '', fotoBaru: [], dirty: 0 };

/* ── util ─────────────────────────────────────────────────────────────── */

const $ = (sel, el = document) => el.querySelector(sel);
const all = (sel, el = document) => [...el.querySelectorAll(sel)];
const rupiah = (n) => 'Rp' + new Intl.NumberFormat('id-ID').format(n);
const labelWarna = (slug) =>
  slug === 'abu-abu' ? 'Abu-abu' : slug.replace(/(^|[-\s])(\p{L})/gu, (_, p, h) => (p === '-' ? ' ' + h.toUpperCase() : h.toUpperCase()));
const slugify = (s) =>
  s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const warnaHex = (s) => WARNA_HEX[s] ?? '#8d8d85';
const folderSlug = (slug, urut) => String(urut).padStart(2, '0') + '-' + slug;

function status(teks, err = false) {
  const el = $('#status');
  el.textContent = teks;
  el.classList.toggle('error', err);
}
function toast(teks) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; document.body.append(el); }
  el.textContent = teks;
  el.classList.add('tampak');
  clearTimeout(el._x);
  el._x = setTimeout(() => el.classList.remove('tampak'), 6000);
}

/* ── API ──────────────────────────────────────────────────────────────── */

async function apiMuat() {
  const r = await fetch('/api/catalog');
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? 'gagal memuat');
  return j;
}
async function apiTerbit(body) {
  const r = await fetch('/api/publish', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error ?? 'gagal menerbitkan');
  return j;
}

/* ── model ────────────────────────────────────────────────────────────── */

/** Entry dokumen untuk 1 slug (dibuat bila belum ada). */
function jaminhEntrian(slug) {
  let p = S.doc.produk.find((x) => x.slug === slug);
  if (!p) {
    p = { slug, nama: labelWarna(slug), urut: S.urutFolder[slug] ?? 999, harga: S.doc.hargaDefault, aktif: true, warnaSembunyi: [] };
    S.doc.produk.push(p);
  }
  return p;
}

/** Urutan tontongan admin: gabung entri dokumen + foto yang belum punya entri. */
function produkSemua() {
  const map = new Map(S.doc.produk.map((p) => [p.slug, { slug: p.slug, urut: p.urut ?? S.urutFolder[p.slug] ?? 999 }]));
  for (const slug of Object.keys(S.fotoPaths)) if (!map.has(slug)) map.set(slug, { slug, urut: S.urutFolder[slug] ?? 999 });
  return [...map.values()].sort((a, b) => a.urut - b.urut || a.slug.localeCompare(b.slug));
}

function warnaDaftar(slug) {
  const lama = (S.fotoPaths[slug] ?? []).map((path) => path.replace(/\.jpe?g$/i, ''));
  const baru = S.fotoBaru.filter((f) => f.slug === slug).map((f) => f.warna);
  return [...new Set([...lama, ...baru])].sort();
}

/* ── tandai ada perubahan ─────────────────────────────────────────────── */

function tandai(kali = 1) {
  S.dirty += kali;
  const b = $('#tombol-terbit');
  b.disabled = false;
  b.textContent = `Simpan & terbitkan (${S.dirty} ubah)`;
}

/* ── render ───────────────────────────────────────────────────────────── */

function render() {
  const tujuan = $('#daftar-produk');
  tujuan.innerHTML = '';
  const tpl = $('#tpl-produk');

  for (const { slug } of produkSemua()) {
    const p = jaminhEntrian(slug);
    const kartu = tpl.content.firstElementChild.cloneNode(true);
    kartu.dataset.slug = slug;
    kartu.classList.toggle('mati', p.aktif === false);

    /* Tautan pratinjau ke situs */
    const link = kartu.querySelector('[data-nama-link]');
    if (S.situs) {
      link.href = `${S.situs}/produk/${slug}/`;
      link.target = '_blank';
      link.rel = 'noreferrer';
    } else {
      link.textContent = slug.charAt(0).toUpperCase() + slug.slice(1).replace(/-/g, ' ');
      link.removeAttribute('href');
      const kelas = link.className;
      const span = document.createElement('span');
      span.className = kelas;
      span.textContent = p.nama ?? slug;
      link.replaceWith(span);
    }

    /* Nama */
    const inpNama = kartu.querySelector('[data-nama]');
    inpNama.value = p.nama ?? '';
    inpNama.addEventListener('input', () => { p.nama = inpNama.value.trim(); tandai(); });

    /* Harga */
    const inpHarga = kartu.querySelector('.input-harga');
    const tampil = kartu.querySelector('[data-harga-tampil]');
    inpHarga.value = String(p.harga ?? S.doc.hargaDefault);
    tampil.textContent = rupiah(p.harga ?? S.doc.hargaDefault);
    inpHarga.addEventListener('input', () => {
      const v = Number(inpHarga.value);
      p.harga = v > 0 ? v : S.doc.hargaDefault;
      tampil.textContent = rupiah(p.harga);
      tandai();
    });

    /* Toggle tampil */
    const inpAktif = kartu.querySelector('[data-aktif]');
    inpAktif.checked = p.aktif !== false;
    inpAktif.addEventListener('change', () => {
      p.aktif = inpAktif.checked;
      kartu.classList.toggle('mati', !p.aktif);
      tandai();
    });

    renderWarna(kartu.querySelector('.blok-warna'), slug, p);
    pasangUnggah(kartu.querySelector('[data-berkas]'), slug);
    renderPratinjauBaru(kartu, slug);

    tujuan.append(kartu);
  }
}

/* Chip warna: centang = tampil, uncheck = disembunyikan (foto tetap ada). */
function renderWarna(blok, slug, p) {
  blok.innerHTML = '';
  const daftar = warnaDaftar(slug);
  if (!daftar.length) {
    const kosong = document.createElement('span');
    kosong.className = 'kosong';
    kosong.textContent = 'Belum ada foto / contoh warna.';
    blok.append(kosong);
    return;
  }

  const cobakan = () => {
    const sembunyi = all('.warna', blok).filter((w) => !$('input', w).checked).map((w) => w.dataset.warna);
    p.warnaSembunyi = sembunyi;
    tandai();
  };

  for (const w of daftar) {
    const lab = document.createElement('label');
    lab.className = 'warna';
    lab.dataset.warna = w;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = !(p.warnaSembunyi ?? []).includes(w);

    const titik = document.createElement('span');
    titik.className = 'titik';
    titik.style.background = warnaHex(w);

    const nm = document.createElement('span');
    nm.className = 'nama-warna';
    nm.textContent = labelWarna(w);

    cb.addEventListener('change', () => { lab.classList.toggle('on', cb.checked); cobakan(); });
    lab.append(cb, titik, nm);
    blok.append(lab);
  }
  refreshChipOn(blok);
}
function refreshChipOn(blok) {
  for (const lab of all('.warna', blok)) lab.classList.toggle('on', $('input', lab).checked);
}

/* Pratinjau foto-staged ditempatkan ulang setelah file ditambah/dibuang. */
function renderPratinjauBaru(kartu, slug) {
  const blok = kartu.querySelector('.blok-foto-baru');
  blok.innerHTML = '';
  for (const f of S.fotoBaru.filter((x) => x.slug === slug)) {
    const bungkus = document.createElement('div');
    bungkus.className = 'foto-baru';
    const img = document.createElement('img');
    img.src = f.thumb;
    img.alt = f.warna;
    const label = document.createElement('b');
    label.textContent = labelWarna(f.warna);
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '×';
    x.title = 'Batalkan foto ini';
    x.addEventListener('click', () => {
      S.fotoBaru = S.fotoBaru.filter((y) => y !== f);
      renderPratinjauBaru(kartu, slug);
      tandai(-1);
      if (S.dirty <= 0) resetTombol();
    });
    bungkus.append(img, label, x);
    blok.append(bungkus);
  }
}

/* File input: resize → base64 → push ke fotoBaru → tampilkan thumbnail. */
function pasangUnggah(input, slug) {
  input.addEventListener('change', async () => {
    const p = jaminhEntrian(slug);
    const folder = folderSlug(slug, p.urut ?? S.urutFolder[slug] ?? 999);
    const warnaSudah = new Set(warnaDaftar(slug));
    for (const file of input.files) {
      const warnaAsal = slugify(file.name.replace(/\.[^.]+$/, ''));
      if (!warnaAsal) { toast('Nama berkas kosong — skip.'); continue; }
      let w = warnaAsal, nth = 2;
      while (warnaSudah.has(w)) w = `${warnaAsal}-${nth++}`;
      warnaSudah.add(w);
      try {
        const base64 = await keJpegBase64(file);
        const thumb = 'data:image/jpeg;base64,' + base64;
        S.fotoBaru.push({
          slug,
          warna: w,
          path: `src/assets/products/${folder}/${w}.jpg`,
          base64,
          thumb,
        });
        tandai();
      } catch (e) {
        toast(`Gagal memproses ${file.name}: ${e.message}`);
      }
    }
    input.value = '';
    const kartu = input.closest('section.kartu');
    renderPratinjauBaru(kartu, slug);
  });
}

/** Canvas resize → JPEG base64 (maks sisi 1400px, kualitas .82). */
async function keJpegBase64(file) {
  const img = await createImageBitmap(file);
  const sisiMaks = 1400;
  const skala = Math.min(1, sisiMaks / Math.max(img.width, img.height));
  const w = Math.round(img.width * skala);
  const h = Math.round(img.height * skala);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  const dataUrl = c.toDataURL('image/jpeg', 0.82);
  return dataUrl.split(',')[1];
}

/* ── tambah produk baru ───────────────────────────────────────────────── */

function pasangTambah() {
  const inpNama = $('#iled-nama');
  const inpSlug = $('#iled-slug');
  inpNama.addEventListener('input', () => { inpSlug.placeholder = slugify(inpNama.value) || 'otomatis dari nama'; });
  $('#tombol-tambah').addEventListener('click', () => {
    const nama = inpNama.value.trim();
    const slug = slugify(inpSlug.value.trim() || nama);
    if (!nama || !slug) { toast('Nama model wajib diisi.'); return; }
    if (S.doc.produk.some((x) => x.slug === slug) || S.fotoPaths[slug]) {
      toast(`Slug "${slug}" sudah dipakai.`);
      return;
    }
    const urut = Math.max(0, ...S.doc.produk.map((x) => x.urut ?? 0)) + 1;
    S.doc.produk.push({ slug, nama, urut, harga: S.doc.hargaDefault, aktif: true, warnaSembunyi: [] });
    inpNama.value = '';
    inpSlug.value = '';
    inpNama.placeholder = 'mis. Kencana';
    inpSlug.placeholder = 'otomatis dari nama';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

/* ── terbitkan ────────────────────────────────────────────────────────── */

function resetTombol() {
  const b = $('#tombol-terbit');
  b.disabled = true;
  b.textContent = 'Simpan & terbitkan';
  S.dirty = 0;
}

function pasangTerbit() {
  const b = $('#tombol-terbit');
  b.disabled = true;
  b.addEventListener('click', async () => {
    if (!confirm(`Terbitkan perubahan? Situs akan update otomatis dalam ±1–2 menit.`)) return;
    const teksLama = b.textContent;
    b.disabled = true;
    b.textContent = 'Mengirim…';
    status('Mengirim commit ke GitHub…');
    try {
      const hasil = await apiTerbit({
        katalog: S.doc,
        foto: S.fotoBaru.map(({ slug, warna, path, base64 }) => ({ slug, warna, path, base64 })),
      });
      status(`Tersimpan sebagai commit ${hasil.commit.slice(0, 7)} — situs deploy otomatis dalam ±1–2 menit.`);
      if (hasil.url) window.open(hasil.url, '_blank', 'noopener');
      toast('Tersimpan! Situs menyusul sendiri.');
      resetTombol();
      muat();
    } catch (e) {
      status('Gagal terbitkan: ' + e.message, true);
      b.disabled = false;
      b.textContent = teksLama;
    }
  });
}

/* ── mulai ────────────────────────────────────────────────────────────── */

function muat() {
  status('Memuat katalog…');
  apiMuat()
    .then(({ katalog, fotoPaths, urutFolder, situs }) => {
      S.doc = katalog;
      S.fotoPaths = fotoPaths ?? {};
      S.urutFolder = urutFolder ?? {};
      S.situs = (situs ?? '').replace(/\/+$/, '');
      S.fotoBaru = [];
      // pastikan tiap produk punya entri lengkap (termasuk produk foto-repo tanpa entri)
      for (const slug of Object.keys(S.fotoPaths)) jaminhEntrian(slug);
      render();
      status(`Katalog siap — ${S.doc.produk.filter((p) => p.aktif !== false).length} model tampil, urutan diperbarui otomatis. Halaman sama: situs live ${S.situs || '(URL belum diset)'}`);
    })
    .catch((e) => status('Gagal memuat: ' + e.message, true));
}

pasangTerbit();
pasangTambah();
muat();
