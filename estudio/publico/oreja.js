// Saca el sonido final en trozos de 1024 muestras, en estéreo y a 48000 (o 44100, si el equipo ya va así).
const RITMO = sampleRate === 44100 ? 44100 : 48000, PASO = sampleRate / RITMO;
registerProcessor('oreja', class extends AudioWorkletProcessor {
  sale = new Float32Array(2048); n = 0; pos = 0; a = 0; b = 0; inicio = null;
  process([e]) {
    const iz = e[0], de = e[1] || e[0]; this.inicio ??= currentTime;
    const l = i => i < 0 ? this.a : iz ? iz[i] : 0, r = i => i < 0 ? this.b : de ? de[i] : 0;
    // «pos» va de -1 (la última muestra del bloque anterior) a 127
    for (; this.pos < 127 + (PASO === 1 ? 1 : 0); this.pos += PASO) {
      const i = Math.floor(this.pos), f = this.pos - i;
      this.sale[this.n++] = f ? l(i) * (1 - f) + l(i + 1) * f : l(i); this.sale[this.n++] = f ? r(i) * (1 - f) + r(i + 1) * f : r(i);
      if (this.n === 2048) { this.port.postMessage({ inicio: this.inicio, trozo: this.sale }, [this.sale.buffer]); this.sale = new Float32Array(2048); this.n = 0; }
    }
    this.pos -= 128; this.a = l(127); this.b = r(127);
    return true;
  }
});
