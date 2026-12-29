// Apariencia de las pantallas. La primera opción de cada una es la normal.
export const OPCIONES = {
  letra: ['normal', 'grande', 'pequena'],
  tipo: ['serif', 'sans'],
  tema: ['negro', 'azul', 'blanco'],
  alinear: ['izquierda', 'centro'],
  obsLugar: ['abajo', 'arriba', 'izquierda', 'derecha'],
  obsPanel: ['oscuro', 'claro', 'sin'],
  ortografia: ['actual', 'antigua'],
};
const LETRAS = { grande: 230, normal: 380, pequena: 620 }; // letras por parte

export function completar(e) {
  const r = Object.fromEntries(Object.entries(OPCIONES).map(([k, v]) => [k, v.includes(e?.[k]) ? e[k] : v[0]]));
  for (const k of ['fondo', 'logo']) r[k] = Number.isSafeInteger(e?.[k]) ? e[k] : 0;
  return r;
}
export const letrasPorParte = e => LETRAS[e.letra];
export const rutaImagen = (sala, cual, version) => `/api/${sala}/imagen/${cual}?v=${version}`;

/** Pone la apariencia en una pantalla. */
export function aplicar(sala, estilo) {
  const e = completar(estilo), raiz = document.documentElement;
  for (const k of Object.keys(OPCIONES)) raiz.dataset[k.toLowerCase()] = e[k];
  raiz.dataset.imagen = e.fondo ? 'si' : 'no';
  raiz.style.setProperty('--imagen', e.fondo ? `url("${rutaImagen(sala, 'fondo', e.fondo)}")` : 'none');
  const logo = document.getElementById('logo');
  logo.hidden = !e.logo;
  if (e.logo) logo.src = rutaImagen(sala, 'logo', e.logo);
}

/** Escribe los versículos con su número delante, si hay más de uno. */
export function escribirVersos(p, versos) {
  p.replaceChildren(...versos.flatMap(v => {
    if (versos.length === 1) return [v.texto];
    const n = document.createElement('sup'); n.textContent = v.num ?? v.n;
    return [n, v.texto + ' '];
  }));
}
