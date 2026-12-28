import { leerNumero, promedioPonderado, notaNecesaria, ESCALA, letra, interesCompuesto, prestamo, dinero, num, grafica } from './calculos.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const res = $('#resultado');
const mostrar = (grande, etiqueta, extra = '') => { res.innerHTML = `<p class="et">${etiqueta}</p><p class="grande">${grande}</p>${extra}`; };
const error = m => { res.innerHTML = `<p class="et">Revisa los datos</p><p class="aviso">${esc(m)}</p>`; };
const datos = pares => `<dl>${pares.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

/** Lee un campo y valida su rango; lanza un mensaje claro si no sirve. */
function campo(el, nombre, min, max) {
  const v = leerNumero(el.value);
  const mal = Number.isNaN(v) || v < min || v > max;
  el.setAttribute('aria-invalid', mal);
  if (mal) throw new Error(Number.isNaN(v)
    ? `Escribe un número en «${nombre}». Usa punto para los decimales, por ejemplo 85.5.`
    : `«${nombre}» debe estar entre ${num(min)} y ${num(max)}.`);
  return v;
}
function guardado(clave) { try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; } }
function guardar(clave, v) { try { localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento */ } }
const activo = calcular => () => { try { calcular(); } catch (e) { error(e.message); } };

const CALC = {
  promedio() {
    const cuerpo = $('#filas');
    let k = 0;
    const fila = (n = '', nota = '', peso = '') => {
      k++;
      cuerpo.insertAdjacentHTML('beforeend', `<div class="fila"><input id="n${k}" class="nom" aria-label="Nombre de la evaluación" placeholder="Evaluación" value="${esc(n)}"><input id="v${k}" class="nota" aria-label="Nota" inputmode="decimal" autocomplete="off" placeholder="Nota" value="${nota}"><input id="p${k}" class="peso" aria-label="Peso en porcentaje" inputmode="decimal" autocomplete="off" placeholder="Peso %" value="${peso}"><button type="button" class="quitar" aria-label="Quitar evaluación">×</button></div>`);
    };
    [['Asignaciones', 95, 20], ['Pruebas cortas', 82, 30], ['Exámenes', 88, 50]].forEach(f => fila(...f));
    const calcular = activo(() => {
      const filas = [];
      for (const f of cuerpo.children) {
        const nota = f.querySelector('.nota'), peso = f.querySelector('.peso');
        const nombre = f.querySelector('.nom').value.trim() || 'Evaluación';
        if (!nota.value.trim()) { // nota pendiente: no cuenta todavía
          nota.removeAttribute('aria-invalid'); peso.removeAttribute('aria-invalid'); continue;
        }
        filas.push({ nota: campo(nota, `Nota de ${nombre}`, 0, 1000), peso: campo(peso, `Peso de ${nombre}`, 0, 1000) });
      }
      const r = promedioPonderado(filas);
      if (!r) throw new Error('Añade al menos una nota con un peso mayor que cero.');
      const falta = 100 - r.pesoTotal;
      $('#meta-caja').hidden = !(falta > 0);
      let extra = datos([['Peso evaluado', num(r.pesoTotal) + '%']]);
      if (falta > 0) {
        const meta = campo($('#meta'), 'Promedio que quieres', 0, 1000);
        const x = notaNecesaria(filas, meta);
        extra += `<p>${x <= 0 ? `Ya aseguraste un promedio final de ${num(meta)}.` : `Para terminar con ${num(meta)} necesitas un promedio de <strong>${num(Math.ceil(x * 100 - 1e-6) / 100)}</strong> en el ${num(falta)}% que falta.${x > 100 ? ' Eso pasa de 100, así que necesitarías puntos adicionales.' : ''}`}</p>`;
      } else if (falta < 0) extra += '<p>Los pesos suman más de 100%. El promedio se ajustó al peso total; verifica que los hayas escrito bien.</p>';
      mostrar(num(r.promedio), 'Tu promedio', extra);
    });
    $('#anadir').onclick = () => { fila(); cuerpo.lastElementChild.querySelector('input').focus(); };
    cuerpo.addEventListener('click', e => {
      if (!e.target.closest('.quitar')) return;
      e.target.closest('.fila').remove(); if (!cuerpo.children.length) fila();
      $('#anadir').focus(); calcular();
    });
    return calcular;
  },

  letra() {
    const cuerpo = $('#escala');
    const pintar = escala => {
      cuerpo.innerHTML = escala.map((f, k) => `<div class="fila esc"><input id="l${k}" class="let" aria-label="Letra" maxlength="3" value="${esc(f.letra)}"><input id="m${k}" class="min" aria-label="Porcentaje mínimo" inputmode="decimal" autocomplete="off" value="${esc(f.min)}"><button type="button" class="quitar" aria-label="Quitar letra">×</button></div>`).join('');
    };
    const previa = guardado('jpmath-escala');
    pintar(Array.isArray(previa) && previa.length && previa.every(f => f && typeof f.letra === 'string' && Number.isFinite(f.min)) ? previa : ESCALA);
    const calcular = activo(() => {
      const total = campo($('#total'), 'Puntos totales', 0.01, 1e6);
      const puntos = campo($('#puntos'), 'Puntos obtenidos', 0, 1e6);
      const escala = [...cuerpo.children].map(f => {
        const l = f.querySelector('.let').value.trim();
        if (!l) throw new Error('Cada fila de la escala necesita una letra.');
        return { letra: l, min: campo(f.querySelector('.min'), `Mínimo de ${l}`, 0, 1000) };
      });
      if (new Set(escala.map(f => f.min)).size < escala.length) throw new Error('Dos letras tienen el mismo mínimo. Cambia una de ellas.');
      if (new Set(escala.map(f => f.letra)).size < escala.length) throw new Error('Hay una letra repetida en la escala.');
      guardar('jpmath-escala', escala);
      const r = letra(puntos, total, escala, $('#redondear').checked);
      if (!r.letra) throw new Error(`${num(r.porcentaje)}% queda por debajo del mínimo más bajo de tu escala.`);
      mostrar(esc(r.letra), 'Tu nota', datos([['Porcentaje', num(r.porcentaje) + '%'], ['Puntos', `${num(puntos)} de ${num(total)}`]]));
    });
    $('#anadir').onclick = () => {
      cuerpo.insertAdjacentHTML('beforeend', '<div class="fila esc"><input class="let" aria-label="Letra" maxlength="3"><input class="min" aria-label="Porcentaje mínimo" inputmode="decimal" autocomplete="off"><button type="button" class="quitar" aria-label="Quitar letra">×</button></div>');
      cuerpo.lastElementChild.querySelector('input').focus();
    };
    $('#restaurar').onclick = () => { pintar(ESCALA); calcular(); };
    cuerpo.addEventListener('click', e => {
      if (!e.target.closest('.quitar') || cuerpo.children.length < 2) return;
      e.target.closest('.fila').remove(); $('#anadir').focus(); calcular();
    });
    return calcular;
  },

  interes: () => activo(() => {
    const principal = campo($('#principal'), 'Cantidad inicial', 0, 1e9);
    const aporte = campo($('#aporte'), 'Aportación por período', 0, 1e7);
    const tasa = campo($('#tasa'), 'Tasa anual', 0, 100);
    const anos = campo($('#anos'), 'Años', 0.01, 100);
    const n = Number($('#n').value);
    const N = n * anos;
    if (aporte > 0 && Math.abs(N - Math.round(N)) > 1e-6) throw new Error('Con aportaciones, los años deben completar un número entero de períodos. Prueba con años completos.');
    const r = interesCompuesto({ principal, tasa, n, anos, aporte });
    const puntos = Array.from({ length: 41 }, (_, k) => {
      const t = anos * k / 40;
      return interesCompuesto({ principal, tasa, n, anos: t, aporte });
    });
    const g = r.final > 0 ? `<div class="graf">${grafica([[puntos.map(p => p.final), 'g1'], [puntos.map(p => p.aportado), 'g2']], r.final)}<p><span>Hoy</span><span>${num(anos)} ${anos === 1 ? 'año' : 'años'}</span></p></div>` : '';
    mostrar(dinero(r.final), 'Cantidad final', g + datos([['<i class="k2"></i>Dinero que pones', dinero(r.aportado)], ['<i class="k1"></i>Interés ganado', dinero(r.interes)]]));
  }),

  prestamo: () => activo(() => {
    const principal = campo($('#principal'), 'Cantidad del préstamo', 1, 1e9);
    const tasa = campo($('#tasa'), 'Tasa anual', 0, 100);
    const plazo = campo($('#plazo'), 'Plazo', 1, 600);
    const meses = plazo * Number($('#unidad').value);
    if (Math.abs(meses - Math.round(meses)) > 1e-9 || meses > 600) throw new Error('El plazo debe completar meses enteros y no pasar de 50 años.');
    const r = prestamo({ principal, tasa, meses });
    let filas = '';
    for (let a = 1; a <= Math.ceil(meses / 12); a++) {
      const ini = (a - 1) * 12, fin = Math.min(a * 12, meses);
      const capital = r.saldo(ini) - r.saldo(fin);
      filas += `<tr><td>${a}</td><td>${dinero(capital)}</td><td>${dinero(Math.max(0, r.pago * (fin - ini) - capital))}</td><td>${dinero(Math.abs(r.saldo(fin)))}</td></tr>`;
    }
    const saldos = Array.from({ length: 41 }, (_, k) => Math.max(0, r.saldo(meses * k / 40)));
    mostrar(dinero(r.pago), 'Pago mensual', `<div class="graf">${grafica([[saldos, 'g1']], principal)}<p><span>Saldo hoy: ${dinero(principal)}</span><span>Mes ${meses}: $0</span></p></div>` +
      datos([['Total de los pagos', dinero(r.total)], ['Interés total', dinero(r.interes)]]));
    $('#amortizacion').innerHTML = `<thead><tr><th>Año</th><th>Capital</th><th>Interés</th><th>Saldo</th></tr></thead><tbody>${filas}</tbody>`;
  }),
};

const forma = $('form[data-calc]');
const calcular = CALC[forma.dataset.calc]();
forma.addEventListener('input', calcular);
forma.addEventListener('change', calcular);
forma.addEventListener('submit', e => { e.preventDefault(); calcular(); });
calcular();
