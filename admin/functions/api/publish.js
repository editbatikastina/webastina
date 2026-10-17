/**
 * POST /api/publish — satu commit atomik: katalog.json + berapa pun foto baru.
 * Body JSON: { katalog: DokKatalog, foto: [{ path, base64 }, ...] }
 * Alur Git Data API: ref → commit dasar → blobs → tree → commit → update ref.
 * Sehingga: riwayat utuh, satu deploy Pages, gampang dibatalkan (revert).
 */
const REPO = 'rifqiabd/webastina';
const KATALOG_PATH = 'src/data/katalog.json';
const POLA_FOTO = /^src\/assets\/products\/\d{2}-[a-z0-9-]+\/[a-z0-9-]+\.jpe?g$/i;

const utkGitHub = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'admin-webastina',
  'Content-Type': 'application/json',
});

async function pastikan(resp, label) {
  if (!resp.ok) {
    const isi = await resp.text().catch(() => '');
    throw new Error(`${label} gagal (${resp.status}): ${isi.slice(0, 300)}`);
  }
  return resp.json();
}

export async function onRequest({ env, request }) {
  if (request.method !== 'POST') return Response.json({ error: 'Hanya POST.' }, { status: 405 });
  if (!env.GITHUB_TOKEN) {
    return Response.json({ error: 'GITHUB_TOKEN belum diset (Pages → Settings → Environment variables).' }, { status: 500 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Body bukan JSON.' }, { status: 400 });
  }

  const { katalog, foto = [] } = body ?? {};
  if (!katalog || !Array.isArray(katalog.produk)) {
    return Response.json({ error: 'katalog/produk tidak lengkap.' }, { status: 400 });
  }
  for (const p of katalog.produk) {
    if (typeof p.slug !== 'string' || !p.slug) {
      return Response.json({ error: 'Ada produk tanpa slug.' }, { status: 400 });
    }
  }
  for (const f of foto) {
    if (typeof f.path !== 'string' || !POLA_FOTO.test(f.path)) {
      return Response.json({ error: `Jalur foto tidak sah: ${f?.path}` }, { status: 400 });
    }
    if (typeof f.base64 !== 'string' || !f.base64) {
      return Response.json({ error: `Foto tanpa isi: ${f?.path}` }, { status: 400 });
    }
  }

  try {
    const h = utkGitHub(env.GITHUB_TOKEN);

    const ref = await pastikan(
      await fetch(`https://api.github.com/repos/${REPO}/git/ref/heads/main`, { headers: h }), 'baca ref');
    const dasar = await pastikan(
      await fetch(`https://api.github.com/repos/${REPO}/git/commits/${ref.object.sha}`, { headers: h }), 'baca commit');

    /* Blob katalog (utf-8) + blob foto (base64) */
    const daftarBlob = [{
      path: KATALOG_PATH,
      isinya: JSON.stringify(katalog, null, 2) + '\n',
      encoding: 'utf-8',
    }];
    for (const f of foto) daftarBlob.push({ path: f.path, isinya: f.base64, encoding: 'base64' });

    const blob = await Promise.all(
      daftarBlob.map((b) =>
        pastikan(
          fetch(`https://api.github.com/repos/${REPO}/git/blobs`,
            { method: 'POST', headers: h, body: JSON.stringify({ content: b.isinya, encoding: b.encoding }) }),
          `blob ${b.path}`),
      ),
    );

    const pohon = await pastikan(
      await fetch(`https://api.github.com/repos/${REPO}/git/trees`,
        {
          method: 'POST',
          headers: h,
          body: JSON.stringify({
            base_tree: dasar.tree.sha,
            tree: daftarBlob.map((b, i) => ({ path: b.path, mode: '100644', type: 'blob', sha: blob[i].sha })),
          }),
        }),
      'buat tree');

    const pesan = `admin: terbitkan katalog${foto.length ? ` + ${foto.length} foto baru` : ''}`;
    const commit = await pastikan(
      await fetch(`https://api.github.com/repos/${REPO}/git/commits`,
        {
          method: 'POST',
          headers: h,
          body: JSON.stringify({ message: pesan, tree: pohon.sha, parents: [ref.object.sha] }),
        }),
      'buat commit');

    await pastikan(
      await fetch(`https://api.github.com/repos/${REPO}/git/refs/heads/main`,
        { method: 'PATCH', headers: h, body: JSON.stringify({ sha: commit.sha, force: false }) }),
      'perbarui ref');

    return Response.json({ ok: true, commit: commit.sha, url: commit.html_url });
  } catch (e) {
    return Response.json({ error: String(e.message ?? e) }, { status: 502 });
  }
}
