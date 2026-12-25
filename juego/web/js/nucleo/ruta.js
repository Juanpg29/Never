// Navegación en rejilla con A* y simplificación por línea recta.
export class Rejilla {
  constructor(lado, celda, bloqueada) {
    this.n = Math.ceil(lado / celda); this.celda = celda; this.medio = lado / 2;
    this.b = new Uint8Array(this.n * this.n);
    for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) {
      const [x, z] = this.centro(j * this.n + i);
      if (bloqueada(x, z)) this.b[j * this.n + i] = 1;
    }
    this.g = new Float32Array(this.n * this.n); this.de = new Int32Array(this.n * this.n); this.marca = new Int32Array(this.n * this.n); this.cerr = new Int32Array(this.n * this.n); this.M = new Int32Array(this.n * this.n * 4); this.F = new Float64Array(this.n * this.n * 4); this.vez = 0;
  }
  centro(k) { return [((k % this.n) + 0.5) * this.celda - this.medio, (Math.floor(k / this.n) + 0.5) * this.celda - this.medio]; }
  indice(x, z) {
    const c = (v) => Math.min(this.n - 1, Math.max(0, Math.floor((v + this.medio) / this.celda)));
    return c(z) * this.n + c(x);
  }
  libre(x, z) { return !this.b[this.indice(x, z)]; }
  cercana(x, z, radio = 6) {
    const k = this.indice(x, z); if (!this.b[k]) return k;
    const ci = k % this.n, cj = Math.floor(k / this.n); let mejor = -1, md = 1e9;
    for (let j = Math.max(0, cj - radio); j <= Math.min(this.n - 1, cj + radio); j++) for (let i = Math.max(0, ci - radio); i <= Math.min(this.n - 1, ci + radio); i++) {
      const q = j * this.n + i, d = (i - ci) ** 2 + (j - cj) ** 2;
      if (!this.b[q] && d < md) { md = d; mejor = q; }
    }
    return mejor;
  }
  recta(ax, az, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.ceil(d / (this.celda * 0.4));
    for (let i = 0; i <= n; i++) { const t = n ? i / n : 0; if (!this.libre(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  buscar(ax, az, bx, bz, maximo = 9000) {
    const ini = this.cercana(ax, az), fin = this.cercana(bx, bz);
    if (ini < 0 || fin < 0) return null;
    // Montículo y conjunto cerrado en memoria fija: sin basura por búsqueda
    const { n, g, de, marca, cerr, M, F } = this, vez = ++this.vez, fi = fin % n, fj = Math.floor(fin / n); let N = 0, vistos = 0;
    const h = (k) => { const dx = Math.abs((k % n) - fi), dz = Math.abs(Math.floor(k / n) - fj); return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 1.0001; };
    const meter = (q, f) => { let i = N++; while (i) { const p = (i - 1) >> 1; if (F[p] <= f) break; M[i] = M[p]; F[i] = F[p]; i = p; } M[i] = q; F[i] = f; };
    const sacar = () => { const k = M[0], q = M[--N], f = F[N]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= N) break; if (c + 1 < N && F[c + 1] < F[c]) c++; if (F[c] >= f) break; M[i] = M[c]; F[i] = F[c]; i = c; } M[i] = q; F[i] = f; return k; };
    g[ini] = 0; marca[ini] = vez; de[ini] = -1; meter(ini, h(ini));
    while (N && vistos < maximo) {
      const k = sacar(); if (cerr[k] === vez) continue; cerr[k] = vez; vistos++;
      if (k === fin) {
        const celdas = []; for (let q = k; q !== -1; q = de[q]) celdas.push(this.centro(q));
        celdas.reverse();
        const salida = [celdas[0]]; let a = 0;
        while (a < celdas.length - 1) { let b = Math.min(celdas.length - 1, a + 24); while (b > a + 1 && !this.recta(...celdas[a], ...celdas[b])) b--; salida.push(celdas[b]); a = b; }
        return salida;
      }
      const i = k % n, j = Math.floor(k / n);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const q = nj * n + ni; if (this.b[q] || (di && dj && (this.b[j * n + ni] || this.b[nj * n + i]))) continue;
        const c = g[k] + (di && dj ? 1.414 : 1);
        if (marca[q] !== vez || c < g[q]) { marca[q] = vez; g[q] = c; de[q] = k; if (N < M.length) meter(q, c + h(q)); }
      }
    }
    return null;
  }
}
