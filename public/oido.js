// Junta el sonido del micrófono en trozos de 0,2 s y se los pasa al motor de voz, en este mismo equipo.
class Oido extends AudioWorkletProcessor {
  constructor() { super(); this.trozo = new Float32Array(Math.round(sampleRate / 5)); this.n = 0; }

  process([entrada]) {
    const s = entrada[0]; if (!s) return true;
    for (let i = 0; i < s.length; i++) { this.trozo[this.n++] = s[i]; if (this.n === this.trozo.length) { this.port.postMessage(this.trozo, [this.trozo.buffer]); this.trozo = new Float32Array(Math.round(sampleRate / 5)); this.n = 0; } }
    return true;
  }
}
registerProcessor('oido', Oido);
