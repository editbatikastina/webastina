/**
 * GET /api/catalog
 * Kirim katalog.json terkini + daftar berkas foto per produk (dari Git Trees).
 * Token GitHub wajib diisi sebagai environment variable GITHUB_TOKEN di
 * Pages project (Settings → Environment variables), TIDAK di browser.
 */
const REPO = 'rifqiabd/webastina';

const utkGitHub = (token) => ({
  Authorization: `Bearer ${token}`,
  Accept: 'application/vnd.github+json',
  'X-GitHub-Api-Version': '2022-11-28',
  'User-Agent': 'admin-webastina',
});

export async function onRequest({ env }) {
  if (!env.GITHUB_TOKEN) {
    return Response.json({ error: 'GITHUB_TOKEN belum diset (Pages → Settings → Environment variables).' }, { status: 500 });
  }

  const cpt = { headers: utkGitHub(env.GITHUB_TOKEN) };
  const [file, tree] = await Promise.all([
    fetch(`https://api.github.com/repos/${REPO}/contents/src/data/katalog.json?ref=main`,
      { ...cpt, headers: { ...cpt.headers, Accept: 'application/vnd.github.raw' } }),
    fetch(`https://api.github.com/repos/${REPO}/git/trees/main?recursive=1`, cpt),
  ]);

  if (!file.ok || !tree.ok) {
    return Response.json({ error: `GitHub API gagal (katalog ${file.status}, tree ${tree.status})` }, { status: 502 });
  }

  let katalog;
  try {
    katalog = await file.json();
  } catch {
    return Response.json({ error: 'katalog.json tak terbaca sebagai JSON' }, { status: 502 });
  }
  const st = await tree.json();

  const fotoPaths = {};
  const urutFolder = {};
  for (const e of st.tree ?? []) {
    const m = e.path?.match(/^src\/assets\/products\/(\d+)-([^/]+)\/([^/]+)\.jpe?g$/i);
    if (!m) continue;
    const [, nomor, slug, berkas] = m;
    (fotoPaths[slug] ??= []).push(berkas);
    urutFolder[slug] = Math.min(urutFolder[slug] ?? 999, Number(nomor));
  }
  for (const k in fotoPaths) fotoPaths[k] = [...new Set(fotoPaths[k])].sort();

  return Response.json({
    katalog,
    fotoPaths,
    urutFolder,
    situs: env.SITUS_URL ?? '',
  });
}
