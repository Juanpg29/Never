// Español escrito → fonemas (seseo y yeísmo, como en el Caribe). Reglas propias: no usa espeak.
const LETRAS = { b: 'be', c: 'ce', d: 'de', f: 'efe', g: 'ge', h: 'hache', j: 'jota', k: 'ka', l: 'ele', m: 'eme', n: 'ene', p: 'pe', q: 'cu', r: 'erre', s: 'ese', t: 'te', v: 'uve', w: 'doble uve', x: 'equis', z: 'zeta' };
const EXTRANJERAS = { github: 'guitjab', three: 'zri', js: 'yota ese', fps: 'efe pe ese', ui: 'u i', ia: 'i a', ok: 'okéi', okay: 'okéi', bug: 'bog', bugs: 'bogs', sprint: 'esprín', sprite: 'esprait', shader: 'shéider', shaders: 'shéiders', blender: 'blénder', unity: 'iúniti', unreal: 'anríal', mit: 'mit', loop: 'lup', frame: 'fréim', frames: 'fréims', render: 'rénder', mesh: 'mesh', rig: 'rig', web: 'gueb', online: 'onlain', feedback: 'fídbak', motion: 'moushon', matching: 'máching', control: 'control', boost: 'bust', ragdoll: 'rágdol', drones: 'drones', beta: 'beta', demo: 'demo', software: 'sóftuer', hardware: 'járduer', apache: 'apachi', bsd: 'be ese de', gpl: 'ge pe ele', cc: 'ce ce', ik: 'i ka', lod: 'lod', hud: 'jad', gpu: 'ge pe u', cpu: 'ce pe u', hz: 'hercios', ms: 'milisegundos', km: 'kilómetros', kmh: 'kilómetros por hora', seg: 'segundos', jpg: 'jota pe ge', app: 'ap', apps: 'aps', playtest: 'pléitest', level: 'lével', timing: 'táiming', feeling: 'fíling' };
const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'], D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'], C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
export function numero(n) { if (n < 30) return U[n]; if (n < 100) return D[n / 10 | 0] + (n % 10 ? ' y ' + U[n % 10] : ''); if (n === 100) return 'cien'; if (n < 1000) return C[n / 100 | 0] + (n % 100 ? ' ' + numero(n % 100) : ''); const corta = m => numero(m).replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un'); if (n < 1e6) { const m = n / 1000 | 0; return (m > 1 ? corta(m) + ' ' : '') + 'mil' + (n % 1000 ? ' ' + numero(n % 1000) : ''); } if (n < 1e12) { const m = Math.floor(n / 1e6); return (m > 1 ? corta(m) + ' millones' : 'un millón') + (n % 1e6 ? ' ' + numero(n % 1e6) : ''); } return [...String(n)].map(d => U[+d]).join(' '); }
export function normaliza(t) {
  return ' ' + t.normalize('NFC').toLowerCase().replace(/https?:\S+/g, ' ').replace(/(\d)[.,](?=\d{3}(\D|$))/g, '$1').replace(/(\d+)[.,](\d+)/g, (_, a, b) => numero(+a) + ' punto ' + (b[0] === '0' ? [...b].map(d => U[+d]).join(' ') : numero(+b.slice(0, 6))))
    .replace(/(\d+)\s*%/g, '$1 por ciento').replace(/(\d+)\s*€/g, '$1 euros').replace(/\$\s*(\d+)/g, '$1 dólares').replace(/(\d+)\s*[x×]\s*(\d+)/g, '$1 por $2').replace(/\d+/g, d => ' ' + numero(+d) + ' ').replace(/&/g, ' y ').replace(/\+/g, ' más ').replace(/=/g, ' igual a ').replace(/@/g, ' arroba ')
    .replace(/([a-z])\.(?=[a-z])/g, '$1 punto ').replace(/[—–;:()\[\]"«»“”]/g, ', ').replace(/…|\.{2,}/g, '. ').replace(/[^a-záéíóúüñ,.!?\s]/g, ' ') + ' ';
}
const TON = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u' }, FUERTE = 'aeoáéó', VOC = 'aeiouáéíóúü', ATONAS = new Set('el la los las de del en y e o u a al que se me te le lo les nos con por para sin mi tu su mis tus sus si ni pero'.split(' '));
export function palabra(w) {
  if (EXTRANJERAS[w]) return EXTRANJERAS[w].split(' ').map(x => x === w ? regla(x) : regla(x)).join(' ');
  if (w.length > 1 && w !== 'y' && !/[aeiouáéíóúüy]/.test(w)) return [...w].map(l => regla(LETRAS[l] || l)).join(' ');
  if (LETRAS[w]) return regla(LETRAS[w]); return regla(w);
}
function regla(w) {
  const S = []; const n = w.length; let i = 0; const v = c => c && VOC.includes(c); // S: {f fonema, v vocal, t tilde, s semivocal}
  const con = f => S.push({ f });
  while (i < n) {
    const c = w[i], d = w[i + 1], ini = i === 0, trasN = /[nmlns]/.test(w[i - 1] || '');
    if (v(c)) {
      const b = TON[c] || (c === 'ü' ? 'u' : c), debil = (c === 'i' || c === 'u' || c === 'ü'), sig = d === 'h' ? w[i + 2] : d;
      if (debil && v(d) && !(S.at(-1)?.v && !S.at(-1).s) && !'iíuú'.includes(d) || debil && v(d) && 'uúií'.includes(d) && d !== c && !(S.at(-1)?.v)) { if (ini && c === 'i') con('ʝ'); else { const gr = 'ɾl'.includes(S.at(-1)?.f || '-') && S.at(-2) && !S.at(-2).v && !S.at(-2).s || c === 'ü'; S.push({ f: gr ? b : b === 'i' ? 'j' : 'w', s: 1 }); } }
      else if (debil && S.at(-1)?.v && !S.at(-1).s && FUERTE.includes(w[i - 1]) && v(w[i - 1])) S.push({ f: b === 'i' ? 'ɪ' : 'ʊ', s: 1 });
      else S.push({ f: b, v: 1, t: !!TON[c] }); i++; continue;
    }
    if (c === 'h') { if (d === 'u' && v(w[i + 2]) || d === 'i' && w[i + 2] === 'e') { con(d === 'u' ? 'w' : 'ʝ'); i += 2; continue; } i++; continue; }
    if (c === 'c') { if (d === 'h') { con('t'); con('ʃ'); i += 2; } else { con('eiéí'.includes(d || '-') ? 's' : 'k'); i++; } continue; }
    if (c === 's' && d === 'h') { con('ʃ'); i += 2; continue; }
    if (c === 'q') { con('k'); i += d === 'u' ? 2 : 1; continue; }
    if (c === 'g') { if ('eiéí'.includes(d || '-')) { con('x'); i++; } else { const dur = ini || w[i - 1] === 'n'; con(dur ? 'ɡ' : 'ɣ'); i += d === 'u' && 'eiéí'.includes(w[i + 2] || '-') ? 2 : 1; } continue; }
    if (c === 'l' && d === 'l') { con('ʝ'); i += 2; continue; }
    if (c === 'r') { if (d === 'r') { con('r'); i += 2; } else { con(ini || trasN ? 'r' : 'ɾ'); i++; } continue; }
    if (c === 'b' || c === 'v') { con(ini || w[i - 1] === 'm' || w[i - 1] === 'n' ? 'b' : 'β'); i++; continue; }
    if (c === 'd') { con(ini || w[i - 1] === 'n' || w[i - 1] === 'l' ? 'd' : 'ð'); i++; continue; }
    if (c === 'y') { if (n === 1) S.push({ f: 'i', v: 1 }); else if (v(d)) con('ʝ'); else S.push({ f: S.at(-1)?.f === 'u' ? 'i' : 'ɪ', s: 1 }); i++; continue; }
    if (c === 'x') { if (ini) con('s'); else if (/^m[eé]xic/.test(w)) con('x'); else { con('k'); con('s'); } i++; continue; }
    if (c === 'n') { con('ckqgj'.includes(d || '-') ? 'ŋ' : 'vbp'.includes(d || '-') ? 'm' : 'n'); i++; continue; }
    con({ ñ: 'ɲ', j: 'x', z: 's', w: 'w' }[c] || c); i++;
  }
  const K = S.map((x, k) => x.v ? k : -1).filter(k => k >= 0); if (!K.length) return S.map(x => x.f).join('');
  let a = K.find(k => S[k].t); if (a == null) a = K.length === 1 ? K[0] : /[aeiouns]$/.test(w) ? K.at(-2) : K.at(-1);
  if (ATONAS.has(w)) a = -1; return S.map((x, k) => (k === a ? 'ˈ' : '') + x.f).join('').replace(/sʃ/g, 'ʃ');
}
const mente = w => w.length > 7 && w.endsWith('mente') ? palabra(w.slice(0, -5)) + palabra('mente') : palabra(w);
export function fonemas(t) { return normaliza(t).replace(/[a-záéíóúüñ]+/g, mente).replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1').replace(/([,.!?])[,.!? ]*(?=[,.!?])/g, '').trim(); }
/** fonemas → números del modelo: ^ _ f _ f _ … $ */
export function ids(f, mapa) { const I = [1, 0]; for (const c of f) { const m = mapa[c]; if (m != null) I.push(m, 0); } I.push(2); return I; }
/** parte en frases cortas para empezar a sonar enseguida */
export function frases(t) { const L = []; for (const s of t.replace(/[*_#`>]/g, '').match(/[^.!?…\n]+[.!?…]*/g) || []) { let r = s.trim(); while (r.length > 170) { let k = r.lastIndexOf(',', 160); if (k < 40) k = r.lastIndexOf(' ', 160); if (k < 1) k = 160; L.push(r.slice(0, k + 1).trim()); r = r.slice(k + 1).trim(); } if (/[\p{L}\d]/u.test(r)) L.push(r); } return L; }
