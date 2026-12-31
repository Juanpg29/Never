// Lo justo de RTMP para publicar: saludo, conectar, publicar y mandar H.264 y AAC.
const u8 = (...p) => { let n = 0; for (const x of p) n += x.length; const r = new Uint8Array(n); n = 0; for (const x of p) { r.set(x, n); n += x.length; } return r; };
const letras = t => new TextEncoder().encode(t), n16 = n => [n >> 8 & 255, n & 255], n24 = n => [n >> 16 & 255, n >> 8 & 255, n & 255], n32 = n => [n >>> 24, n >> 16 & 255, n >> 8 & 255, n & 255];
const propiedad = ([k, v]) => { const l = letras(k); return u8(n16(l.length), l, amf(v)); };
function amf(v) {
  if (v === null) return new Uint8Array([5]);
  if (typeof v === 'number') { const b = new Uint8Array(9); new DataView(b.buffer).setFloat64(1, v); return b; }
  if (typeof v === 'boolean') return new Uint8Array([1, v ? 1 : 0]);
  if (typeof v === 'string') { const l = letras(v); return u8([2], n16(l.length), l); }
  return u8([3], ...Object.entries(v).map(propiedad), [0, 0, 9]);
}
function leerAmf(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.length); let i = 0; const T = new TextDecoder();
  const texto = largo => { const n = largo ? v.getUint32(i) : v.getUint16(i); i += largo ? 4 : 2; const t = T.decode(b.subarray(i, i + n)); i += n; return t; };
  const uno = () => {
    const t = v.getUint8(i++);
    if (t === 0) { i += 8; return v.getFloat64(i - 8); }
    if (t === 1) return !!v.getUint8(i++);
    if (t === 2) return texto();
    if (t === 12) return texto(true);
    if (t === 3 || t === 8) { if (t === 8) i += 4; const o = {}; for (;;) { const k = texto(); if (!k && v.getUint8(i) === 9) { i++; return o; } o[k] = uno(); } }
    if (t === 10) { const n = v.getUint32(i); i += 4; return Array.from({ length: n }, uno); }
    if (t === 5 || t === 6) return null;
    throw new Error('AMF ' + t);
  };
  const r = []; while (i < b.length) r.push(uno()); return r;
}
const TROZO = 4096;
export class Rtmp {
  /** mandar(bytes) lleva los datos al servidor; alPublicar() avisa de que aceptó; alFallar(motivo), de que no. */
  constructor({ mandar, alPublicar, alFallar, app, url, clave }) {
    Object.assign(this, { mandar, alPublicar, alFallar, app, url, clave, paso: 0, resto: new Uint8Array(), trozo: 128, canales: {}, recibido: 0, avisado: 0, ventana: 2.5e6, flujo: 0 });
    mandar(u8([3], n32(0), n32(0), crypto.getRandomValues(new Uint8Array(1528))));
  }
  mensaje(canal, tipo, flujo, t, datos) {
    t = Math.max(0, Math.round(t)) >>> 0; const largo = t >= 0xffffff, ext = largo ? n32(t) : [];
    const p = [new Uint8Array([canal, ...n24(largo ? 0xffffff : t), ...n24(datos.length), tipo, flujo & 255, flujo >> 8 & 255, flujo >> 16 & 255, flujo >>> 24, ...ext])];
    for (let i = 0; i < datos.length || !i; i += TROZO) { if (i) p.push(new Uint8Array([0xc0 | canal, ...ext])); p.push(datos.subarray(i, i + TROZO)); }
    this.mandar(u8(...p));
  }
  orden(flujo, ...v) { this.mensaje(3, 20, flujo, 0, u8(...v.map(amf))); }
  llegan(b) {
    this.recibido += b.length; this.resto = u8(this.resto, b);
    if (this.paso === 0) {
      if (this.resto.length < 3073) return;
      this.mandar(this.resto.slice(1, 1537)); this.resto = this.resto.slice(3073); this.paso = 1;
      this.mensaje(2, 1, 0, 0, new Uint8Array(n32(TROZO)));
      this.orden(0, 'connect', 1, { app: this.app, type: 'nonprivate', flashVer: 'FMLE/3.0 (compatible; Estudio)', tcUrl: this.url });
    }
    while (this.trozoEntero());
    if (this.recibido - this.avisado > this.ventana / 2) { this.avisado = this.recibido; this.mensaje(2, 3, 0, 0, new Uint8Array(n32(this.recibido))); }
  }
  trozoEntero() {
    const b = this.resto; if (!b.length) return false;
    const forma = b[0] >> 6; let id = b[0] & 63, i = 1;
    if (id < 2) { if (b.length < 2 + id) return false; id = id ? b[1] + b[2] * 256 + 64 : b[1] + 64; i = 2 + (b[0] & 63); }
    const largo = [11, 7, 3, 0][forma]; if (b.length < i + largo + 4 && b.length < i + largo) return false;
    const c = this.canales[id] ||= { n: 0, tipo: 0, ext: false, partes: [], tiene: 0 }, x = { n: c.n, tipo: c.tipo, ext: c.ext };
    if (forma < 3) x.ext = (b[i] << 16 | b[i + 1] << 8 | b[i + 2]) === 0xffffff;
    if (forma < 2) { x.n = b[i + 3] << 16 | b[i + 4] << 8 | b[i + 5]; x.tipo = b[i + 6]; }
    i += largo + (x.ext ? 4 : 0);
    const toca = Math.min(this.trozo, x.n - c.tiene); if (b.length < i + toca) return false;
    Object.assign(c, x); c.partes.push(b.slice(i, i + toca)); c.tiene += toca; this.resto = b.slice(i + toca);
    if (c.tiene >= c.n) { const m = u8(...c.partes); c.partes = []; c.tiene = 0; this.recibe(c.tipo, m); }
    return true;
  }
  recibe(tipo, m) {
    const v = new DataView(m.buffer);
    if (tipo === 1) this.trozo = v.getUint32(0) & 0x7fffffff;
    else if (tipo === 5) this.ventana = v.getUint32(0) || this.ventana;
    else if (tipo === 4 && v.getUint16(0) === 6) this.mensaje(2, 4, 0, 0, u8([0, 7], m.subarray(2, 6)));
    else if (tipo === 20) {
      const [que, id, , d] = leerAmf(m);
      if (que === '_error') return this.alFallar('rechazo');
      if (que === '_result' && id === 1) { this.orden(0, 'releaseStream', 2, null, this.clave); this.orden(0, 'FCPublish', 3, null, this.clave); this.orden(0, 'createStream', 4, null); }
      else if (que === '_result' && id === 4) { this.flujo = d; this.orden(d, 'publish', 5, null, this.clave, 'live'); }
      else if (que === 'onStatus') { if (d?.code === 'NetStream.Publish.Start') { this.paso = 2; this.alPublicar(); } else if (d?.level === 'error') this.alFallar('rechazo'); }
    }
  }
  datos(o) { this.mensaje(4, 18, this.flujo, 0, u8(amf('@setDataFrame'), amf('onMetaData'), amf(o))); }
  video(t, clave, cabecera, datos) { this.mensaje(6, 9, this.flujo, t, u8([clave ? 0x17 : 0x27, cabecera ? 0 : 1, 0, 0, 0], datos)); }
  sonido(t, cabecera, datos) { this.mensaje(5, 8, this.flujo, t, u8([0xaf, cabecera ? 0 : 1], datos)); }
  fin() { if (this.paso === 2) { this.orden(0, 'FCUnpublish', 6, null, this.clave); this.orden(0, 'deleteStream', 7, null, this.flujo); } }
}
