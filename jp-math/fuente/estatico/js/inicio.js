// Gráfica interactiva de la portada: y = a(x − 1)² − 4
const X0 = 300, Y0 = 150, U = 36; // origen y píxeles por unidad
const a = document.querySelector('#a');
const n = v => String(Math.round(v * 100) / 100).replace('-', '−');
function dibujar() {
  const k = Number(a.value);
  let d = '';
  for (let x = -8.5; x <= 8.5; x += 0.1) d += `${d ? 'L' : 'M'}${(X0 + x * U).toFixed(1)} ${Math.max(-900, Math.min(1200, Y0 - (k * (x - 1) ** 2 - 4) * U)).toFixed(1)}`;
  document.querySelector('#curva').setAttribute('d', d);
  const r = k > 0 ? 2 / Math.sqrt(k) : null;
  document.querySelectorAll('.corte').forEach((c, j) => {
    c.style.display = r === null ? 'none' : '';
    if (r !== null) c.setAttribute('cx', X0 + (1 + (j ? r : -r)) * U);
  });
  document.querySelector('#ecuacion').innerHTML = `<i>y</i> = ${k === 1 ? '' : k === -1 ? '−' : n(k)}(<i>x</i> − 1)<sup>2</sup> − 4`;
  document.querySelector('#lectura').textContent = k === 0 ? 'Con a = 0 ya no es una parábola: es la recta y = −4.'
    : k < 0 ? 'Abre hacia abajo y no cruza el eje x.'
      : `Abre hacia arriba y cruza el eje x en ${Number.isInteger(r) ? '' : 'aproximadamente '}${n(1 - r)} y ${n(1 + r)}.`;
}
a.addEventListener('input', dibujar);
dibujar();
