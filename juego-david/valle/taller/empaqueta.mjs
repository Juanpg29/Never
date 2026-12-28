// Comprime los GLB (texturas, meshopt) y crea la versión lejana de los soldados (un material, color por vértice).
// node empaqueta.mjs <carpeta con node_modules> <entrada> <salida>
import { createRequire } from 'module'; import { statSync, writeFileSync } from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const [, , NM, ENT, SAL] = process.argv; const rq = createRequire(path.join(NM, 'x.js')); const im = (n) => import(pathToFileURL(rq.resolve(n)));
const { NodeIO } = await im('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await im('@gltf-transform/extensions'), F = await im('@gltf-transform/functions'), { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } = await im('meshoptimizer'), sharp = (await im('sharp')).default;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const TAM = { david: 2048, goliat: 2048, saul: 2048 }, QUIEN = (process.argv[5] || 'david,goliat,saul,soldado_a,soldado_b').split(',');
for (const q of QUIEN) {
  const d = await io.read(`${ENT}/${q}.glb`), T = TAM[q] || 1024, lejos = q.startsWith('soldado') || q === 'goliat' ? await lejano(d) : null;
  for (const t of d.getRoot().listTextures()) { const n = t.getName() || t.getURI(); const m = /cabeza-color|cabeza-normal/.test(n) ? T : /cuerpo/.test(n) ? T / 2 : /cabeza-orm/.test(n) ? T / 2 : /pelo/.test(n) ? 1024 : /ojo\./.test(n) ? 512 : /escama/.test(n) ? 1024 : 512; const s = sharp(Buffer.from(t.getImage())); const a = await s.metadata(); t.setImage(new Uint8Array(await s.resize(Math.min(m, a.width)).webp({ quality: /normal/.test(n) ? 82 : 84, alphaQuality: 90, effort: 5, exact: true }).toBuffer())).setMimeType('image/webp'); }
  await d.transform(F.dedup(), F.quantize({ pattern: /^(NORMAL|TANGENT|TEXCOORD|JOINTS|WEIGHTS|COLOR)(_\d+)?$/, patternTargets: /^NORMAL$/, quantizeNormal: 10, quantizeTexcoord: 14 }), F.reorder({ encoder: MeshoptEncoder, target: 'performance' }), F.prune({ keepLeaves: true, keepAttributes: true }));
  d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); await io.write(`${SAL}/${q}.glb`, d); console.log(q, (statSync(`${SAL}/${q}.glb`).size / 1e6).toFixed(1), 'MB', lejos ? 'lejos ' + lejos.tri : '');
  if (lejos) writeFileSync(`${SAL}/${q}_lejos.json`, JSON.stringify(lejos.datos));
}
async function lejano(d) {
  const P = [], N = [], C = [], J = [], W = [], I = []; let tri = 0; const META = { cabeza: 320, cuerpo: 560, pelo: 0, barba: 0 };
  for (const nodo of d.getRoot().listNodes()) { const m = nodo.getMesh(); if (!m) continue; const nom = m.getName(); if (/boca|ojos|cornea|dientes|pestanas|cejas|cuero_claro_x/.test(nom)) continue;
    const pr = m.listPrimitives()[0], pos = pr.getAttribute('POSITION').getArray(), idx = Uint32Array.from(pr.getIndices().getArray()), mat = pr.getMaterial(), tx = mat.getBaseColorTexture(), f = mat.getBaseColorFactor(), uv = pr.getAttribute('TEXCOORD_0').getArray(); let nn = pr.getAttribute('NORMAL').getArray(), jj = pr.getAttribute('JOINTS_0').getArray(), ww = pr.getAttribute('WEIGHTS_0').getArray();
    let ob = META[nom] ?? Math.max(60, Math.min(700, idx.length / 3 * 0.04)), it; const pelo = nom === 'pelo' || nom === 'barba';
    if (pelo) { ob = 130; const k = nom === 'pelo' ? 1 : 1, paso = Math.max(1, Math.floor(idx.length / 3 / (ob * 4))); const r = []; for (let i = 0; i < idx.length; i += 3 * 2 * paso) for (let j = 0; j < 6; j++) r.push(idx[i + j]); it = Uint32Array.from(r.filter((x) => x !== undefined)); it = it.slice(0, it.length - it.length % 3); }
    else it = MeshoptSimplifier.simplifySloppy(idx, pos, 3, null, Math.round(ob) * 3, 0.2)[0];
    const mm = new Map(), { data, info } = await sharp(Buffer.from(tx.getImage())).resize(256, 256).removeAlpha().raw().toBuffer({ resolveWithObject: true }); const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), met = mat.getMetallicFactor();
    for (const v of it) { let k = mm.get(v); if (k === undefined) { k = P.length / 3; mm.set(v, k); for (let i = 0; i < 3; i++) P.push(+pos[v * 3 + i].toFixed(4)); for (let i = 0; i < 3; i++) N.push(+nn[v * 3 + i].toFixed(2)); const x = (((uv[v * 2] % 1) + 1) % 1 * 255) | 0, y = (((uv[v * 2 + 1] % 1) + 1) % 1 * 255) | 0; for (let i = 0; i < 3; i++) C.push(+(lin(data[(y * info.width + x) * 3 + i] / 255) * f[i] * (pelo ? 0.8 : 1)).toFixed(3)); C.push(met); for (let i = 0; i < 4; i++) { J.push(jj[v * 4 + i]); W.push(+ww[v * 4 + i].toFixed(2)); } } I.push(k); } tri += it.length / 3; }
  return { tri, datos: { p: P, n: N, c: C, j: J, w: W, i: I } };
}
