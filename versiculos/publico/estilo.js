// Apariencia de las pantallas. La primera opción de cada una es la normal.
export const OPCIONES = {
  letra: ['normal', 'grande', 'pequena'],
  tipo: ['serif', 'sans'],
  tema: ['rio', 'liso', 'azul', 'blanco'],
  alinear: ['izquierda', 'centro'],
  obsLugar: ['completa', 'franja', 'arriba', 'izquierda', 'derecha'],
  obsPanel: ['oscuro', 'claro', 'sin'],
  ortografia: ['actual', 'antigua'],
  marca: ['si', 'no'],
};
const LETRAS = { grande: 230, normal: 380, pequena: 620 }; // letras por parte

export function completar(e) {
  const r = Object.fromEntries(Object.entries(OPCIONES).map(([k, v]) => [k, v.includes(e?.[k]) ? e[k] : v[0]]));
  for (const k of ['fondo', 'logo']) r[k] = Number.isSafeInteger(e?.[k]) ? e[k] : 0;
  return r;
}

// ---- En vivo por OBS ----
export const ESCENAS = ['camara', 'entrada', 'banner'];
const TEXTOS = { nombre: 'ICM Rivieras de Cupey', lineas: ['Cupey, Puerto Rico'], entrada: 'En breve comenzamos' };
const corto = (t, normal, maximo) => typeof t === 'string' ? t.trim().slice(0, maximo) : normal;
export function completarDirecto(d) {
  return {
    escena: ESCENAS.includes(d?.escena) ? d.escena : ESCENAS[0],
    nombre: corto(d?.nombre, TEXTOS.nombre, 60),
    lineas: Array.isArray(d?.lineas) ? d.lineas.slice(0, 8).map(l => corto(l, '', 90)).filter(Boolean) : TEXTOS.lineas,
    entrada: corto(d?.entrada, TEXTOS.entrada, 80),
  };
}
export const letrasPorParte = e => LETRAS[e.letra];
export const rutaImagen = (sala, cual, version) => `/api/${sala}/imagen/${cual}?v=${version}`;

/** Pone la apariencia en una pantalla. `claro`: si el logo va sobre un fondo claro. */
export function aplicar(sala, estilo, claro) {
  const e = completar(estilo), raiz = document.documentElement;
  for (const k of Object.keys(OPCIONES)) raiz.dataset[k.toLowerCase()] = e[k];
  raiz.dataset.imagen = e.fondo ? 'si' : 'no';
  raiz.style.setProperty('--imagen', e.fondo ? `url("${rutaImagen(sala, 'fondo', e.fondo)}")` : 'url(/fondo.svg)');
  const logo = document.getElementById('logo');
  // Sin logo propio va el de la iglesia, en blanco o azul marino según el fondo.
  logo.hidden = !e.logo && e.marca === 'no';
  raiz.dataset.logo = logo.hidden ? 'no' : 'si';
  const src = e.logo ? rutaImagen(sala, 'logo', e.logo) : claro(e) ? '/logo-azul.png' : '/logo-blanco.png';
  if (!logo.hidden && logo.getAttribute('src') !== src) logo.src = src;
}

/** Si el logo va sobre blanco en una pantalla completa. */
export const sobreBlanco = e => e.tema === 'blanco' && !e.fondo;

/** La letra más grande con la que el texto cabe entero en su caja. */
export function encajar(texto, caja, maximo) {
  let a = 16, b = Math.round(maximo);
  while (a < b) {
    const m = Math.ceil((a + b) / 2);
    texto.style.fontSize = m + 'px';
    if (texto.offsetHeight <= caja.clientHeight && texto.scrollWidth <= caja.clientWidth) a = m; else b = m - 1;
  }
  texto.style.fontSize = a + 'px';
}

/** Escribe los versículos con su número delante, si hay más de uno. */
export function escribirVersos(p, versos) {
  p.replaceChildren(...versos.flatMap(v => {
    if (versos.length === 1) return [v.texto];
    const n = document.createElement('sup'); n.textContent = v.num ?? v.n;
    return [n, v.texto + ' '];
  }));
}
