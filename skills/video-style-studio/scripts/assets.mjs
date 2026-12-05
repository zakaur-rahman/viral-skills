// Free CC0 photoreal assets from Poly Haven (HDRI lighting, scanned PBR textures, 3D models) for Blender or Three.js.
// Usage:
//   node assets.mjs search <words> [hdris|textures|models]      -> best matching asset ids
//   node assets.mjs get <id> <dest-dir> [--res=1k|2k|4k]         -> downloads it, appends a line to <dest-dir>/credits.md
// Downloads: HDRI -> <id>_<res>.hdr | texture -> <id>_<map>_<res>.jpg (diff, nor_gl, rough, disp, ao)
//            model -> <id>/<id>.gltf with its .bin and textures (load it with GLTFLoader or Blender's glTF importer).
// Poly Haven assets are CC0: free for any use, no attribution required (credits.md is a courtesy record).
import { mkdir, writeFile, appendFile } from 'node:fs/promises';
import path from 'node:path';

const API = 'https://api.polyhaven.com';
const [cmd, ...rest] = process.argv.slice(2);
const flag = (n, d) => rest.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const args = rest.filter((a) => !a.startsWith('--'));

async function getJson(url) {
  for (let attempt = 1; ; attempt++) { // the network can be flaky; retry a few times
    try { const r = await fetch(url, { headers: { 'User-Agent': 'video-style-studio' } }); if (!r.ok) throw new Error(`${r.status} ${url}`); return await r.json(); }
    catch (e) { if (attempt >= 4) throw e; await new Promise((res) => setTimeout(res, 1500 * attempt)); }
  }
}
async function download(url, file) {
  for (let attempt = 1; ; attempt++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'video-style-studio' } }); if (!r.ok) throw new Error(`${r.status} ${url}`); await mkdir(path.dirname(file), { recursive: true }); await writeFile(file, Buffer.from(await r.arrayBuffer())); return file; }
    catch (e) { if (attempt >= 4) throw e; await new Promise((res) => setTimeout(res, 1500 * attempt)); }
  }
}

if (cmd === 'search') {
  const type = ['hdris', 'textures', 'models'].includes(args.at(-1)) ? args.pop() : 'all';
  const words = args.join(' ').toLowerCase().split(/\s+/).filter(Boolean);
  const all = await getJson(`${API}/assets?t=${type}`);
  const scored = Object.entries(all).map(([id, a]) => {
    const hay = [id, a.name, ...(a.tags ?? []), ...(a.categories ?? [])].join(' ').toLowerCase();
    return { id, a, score: words.reduce((n, w) => n + (hay.includes(w) ? 1 : 0), 0) };
  }).filter((x) => x.score > 0).sort((x, y) => y.score - x.score || (y.a.download_count ?? 0) - (x.a.download_count ?? 0));
  const kind = ['hdri', 'texture', 'model'];
  for (const { id, a } of scored.slice(0, 15)) console.log(`${id.padEnd(32)} ${kind[a.type].padEnd(8)} ${a.name}`);
  if (!scored.length) console.log('No matches. Try fewer or broader words.');
} else if (cmd === 'get') {
  const [id, dest] = args, res = flag('res', '2k');
  if (!id || !dest) { console.error('Usage: node assets.mjs get <id> <dest-dir> [--res=2k]'); process.exit(1); }
  const info = await getJson(`${API}/info/${id}`), files = await getJson(`${API}/files/${id}`);
  const pick = (byRes) => byRes[res] ?? byRes[Object.keys(byRes).sort((a, b) => parseInt(a) - parseInt(b)).at(-1)];
  const saved = [];
  if (info.type === 0) { // HDRI
    saved.push(await download(pick(files.hdri).hdr.url, path.join(dest, `${id}_${res}.hdr`)));
  } else if (info.type === 1) { // texture: the maps a PBR material needs
    for (const [map, key] of [['diff', 'Diffuse'], ['nor_gl', 'nor_gl'], ['rough', 'Rough'], ['disp', 'Displacement'], ['ao', 'AO']]) {
      if (files[key]) saved.push(await download(pick(files[key]).jpg.url, path.join(dest, `${id}_${map}_${res}.jpg`)));
    }
  } else { // model as glTF with its includes
    const g = pick(files.gltf).gltf, dir = path.join(dest, id);
    saved.push(await download(g.url, path.join(dir, `${id}.gltf`)));
    for (const [rel, f] of Object.entries(g.include ?? {})) saved.push(await download(f.url, path.join(dir, rel)));
  }
  await appendFile(path.join(dest, 'credits.md'), `- ${info.name} (\`${id}\`, ${res}): Poly Haven, CC0. https://polyhaven.com/a/${id}\n`);
  console.log(saved.map((f) => path.relative(process.cwd(), f)).join('\n'));
} else {
  console.error('Usage: node assets.mjs search <words> [hdris|textures|models]  |  node assets.mjs get <id> <dest-dir> [--res=2k]');
  process.exit(1);
}
