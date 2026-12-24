// Varias personas por empresa: entrar, invitar, y mantener los datos iguales en todos los equipos.
// Lo que se hace sin señal queda en una cola en el equipo y sale solo cuando vuelve la conexión.
const Cuenta = c => {
  const { $, esc, forma, aviso, dlg } = c, ROL = { dueno: 'Dueño', oficina: 'Oficina', capataz: 'Capataz' }, lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, pon = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { } };
  let yo = null, ia = false, rev = '', cola = [], enviando = false, trayendo = false, sinRed = false, tE, equipo = null;
  const kc = () => 'obra.cola.' + yo.id, kd = () => 'obra.datos.' + yo.id;
  async function pide(m, ruta, b, tipo) {
    let r; try { r = await fetch('/api/' + ruta, { method: m, headers: b ? { 'content-type': tipo || 'application/json' } : {}, body: b && !tipo ? JSON.stringify(b) : b }); } catch { throw Object.assign(new Error('Sin conexión. Prueba de nuevo cuando tengas señal.'), { estado: 0 }); }
    const d = await r.json().catch(() => ({})); if (!r.ok) throw Object.assign(new Error(d.error || 'Algo falló. Prueba de nuevo.'), { estado: r.status }); return d;
  }
  const estado = () => { const e = $('#red'), n = cola.length; e.hidden = !yo || !(sinRed || n > 3); e.textContent = (sinRed ? 'Sin conexión.' : 'Enviando…') + (n ? ` ${n} ${n === 1 ? 'cambio' : 'cambios'} por enviar. Quedan guardados en este equipo.` : ' Ves los últimos datos guardados.'); };
  const guarda = () => { pon(kc(), cola); pon(kd(), { yo, ia, D: c.D }); };
  function cambio(x) { cola.push(x); guarda(); estado(); envia(); }
  async function envia() {
    if (enviando || !yo || !cola.length) return; enviando = true; clearTimeout(tE); let choque = '';
    while (cola.length && yo) { try { await pide('POST', 'cambios', cola[0]); sinRed = false; cola.shift(); } catch (e) { if (e.estado === 401) { enviando = false; return fuera(); } if (!e.estado || e.estado >= 500 || e.estado === 429) { sinRed = !e.estado; tE = setTimeout(envia, 8000); break; } choque = e.message; cola.shift(); rev = ''; } guarda(); }
    enviando = false; estado(); if (!cola.length) { if (choque) aviso(choque); trae(); }
  }
  const ocupado = () => { const a = document.activeElement; return cola.length || enviando || dlg.open || (a && a.closest('#vista') && /INPUT|TEXTAREA/.test(a.tagName)); };
  async function trae(primera) {
    if (trayendo || !yo && !primera || !primera && ocupado()) return; trayendo = true;
    try { const r = await pide('GET', 'datos?rev=' + rev); sinRed = false; if (!r.igual && !ocupado()) { rev = r.rev; yo = r.yo; ia = r.ia; c.D = r.D; pon('obra.yo', yo.id); guarda(); c.pinta(); } } catch (e) { if (e.estado === 401) { trayendo = false; return fuera(); } if (!e.estado) sinRed = true; if (primera) throw e; } finally { trayendo = false; } estado();
  }
  // La sesión venció: se piden los datos otra vez, y la cola espera a la misma persona.
  function fuera() { yo = null; rev = ''; equipo = null; if (dlg.open) dlg.close(); estado(); c.pinta(); }
  async function entra(u) { yo = u; cola = lee(kc()) || []; rev = ''; equipo = null; history.replaceState(null, '', '#inicio'); const v = lee(kd()); if (cola.length && v) { c.D = v.D; c.pinta(); envia(); } else await trae(true); scrollTo(0, 0); }

  const caja = (t, p, f) => `<div class="cielo puerta"><div class="dentro"><h1>${t}</h1><p>${p}</p></div></div><div class="banda entra">${f}</div>`, C = (id, l, o = '') => `<label>${l}<input id="${id}" required maxlength="140" ${o}></label>`, CL = (id, l, a) => C(id, l, `type="password" autocomplete="${a}" ${a === 'new-password' ? 'minlength="10"' : ''}`);
  const envio = b => `<p id="nota" role="alert"></p><button class="fuerte">${b}</button>`;
  function puerta() {
    const [v, t] = location.hash.slice(1).split('-');
    if (v === 'invita') { if (puerta.t !== t) { puerta.t = t; puerta.d = null; pide('POST', 'enlace', { t }).then(d => { puerta.d = d; c.pinta(); }, e => { puerta.d = { error: e.message }; c.pinta(); }); } const d = puerta.d; if (!d) return caja('Abriendo tu enlace', '', ''); if (d.error) return caja('Este enlace no sirve', esc(d.error), '<a class="boton" href="#entrar">Entrar con mi cuenta</a>');
      return caja(d.tipo === 'invita' ? `Bienvenido a ${esc(d.empresa)}` : 'Escoge tu contraseña nueva', d.tipo === 'invita' ? `${esc(d.n)}, crea tu acceso${d.rol === 'capataz' ? ' para anotar el trabajo de tus obras' : ''}.` : esc(d.empresa), `<form data-f="aceptar">${d.tipo === 'invita' ? C('e-ident', 'Tu correo o teléfono', 'autocomplete="username"') : `<input type="hidden" id="e-ident" value="${esc(d.ident)}">`}${CL('e-clave', 'Contraseña nueva, 10 caracteres o más', 'new-password')}${envio('Entrar')}</form>`); }
    if (v === 'registro') return caja('Registra tu empresa', 'Serás el dueño de la cuenta. Después invitas a los demás.', `<form data-f="registro">${C('e-codigo', 'Código de registro', 'autocomplete="off"')}${C('e-emp', 'Nombre de la empresa', 'autocomplete="organization"')}${C('e-n', 'Tu nombre', 'autocomplete="name"')}${C('e-ident', 'Tu correo o teléfono', 'autocomplete="username"')}${CL('e-clave', 'Contraseña, 10 caracteres o más', 'new-password')}${envio('Crear empresa')}</form><p><a href="#entrar">Ya tengo cuenta</a></p>`);
    return caja('Entra a tus obras', 'Con el correo o teléfono de tu cuenta.', `<form data-f="entrar">${C('e-ident', 'Correo o teléfono', 'autocomplete="username"')}${CL('e-clave', 'Contraseña', 'current-password')}${envio('Entrar')}</form><p><a href="#registro">Registrar una empresa</a></p><p class="sub">¿Olvidaste la contraseña? El dueño de tu empresa puede enviarte un enlace nuevo.</p>`);
  }
  document.addEventListener('submit', async e => { const f = e.target.dataset.f; if (!f) return; e.preventDefault(); const b = $('button', e.target), v = i => ($('#e-' + i) || {}).value, x = { ident: v('ident'), clave: v('clave') }; b.disabled = true; $('#nota').textContent = '';
    try { const r = await pide('POST', f, f === 'registro' ? { ...x, codigo: v('codigo'), empresa: v('emp'), n: v('n') } : f === 'aceptar' ? { ...x, t: puerta.t } : x); await entra(r.yo); } catch (err) { if (b.isConnected) { b.disabled = false; $('#nota').textContent = err.message; } } });

  // --- Usuarios (solo el dueño) ---
  async function cargaEquipo() { try { equipo = await pide('GET', 'usuarios'); } catch (e) { equipo = { error: e.message }; } if (!dlg.open && location.hash === '#empresa') c.pinta(); }
  const hora = t => new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  function vista() {
    const mia = `<section><h2>Tu cuenta</h2><p style="margin:10px 0 14px">${esc(yo.n)}, ${esc(yo.ident)}</p><div class="fila"><button data-a="clave">Cambiar contraseña</button><button data-a="salir">Salir</button></div></section>`; if (yo.rol !== 'dueno') return mia; if (!equipo) cargaEquipo(); const E = equipo || {};
    return `<section><div class="cab"><h2>Quién puede entrar</h2><button class="fuerte" data-a="invitar">Invitar</button></div>${E.error ? `<p class="mal">${esc(E.error)}</p>` : `<ul class="lista">${(E.usuarios || []).map(u => `<li><div><b>${esc(u.n)}</b><p class="sub">${esc(u.ident)}</p></div><span>${u.activo ? ROL[u.rol] + (u.rol === 'capataz' ? `, ${u.obras.length} ${u.obras.length === 1 ? 'obra' : 'obras'}` : '') : 'Sin acceso'}</span><div class="fila"><button data-a="usuario:${u.id}">Cambiar acceso</button></div></li>`).join('')}</ul>`}
      ${(E.actividad || []).length ? `<details style="margin-top:20px"><summary>Quién hizo qué</summary><ul class="lista">${E.actividad.map(a => `<li><div><b>${esc(a.quien)}</b> ${esc(a.texto)}</div><span class="sub">${hora(a.t)}</span></li>`).join('')}</ul></details>` : ''}</section>${mia}`;
  }
  const campos = u => [{ k: 'n', l: 'Nombre', req: 1, v: u.n, c: 'todo' }, { k: 'rol', l: 'Acceso', t: 'sel', op: Object.entries(ROL), v: u.rol || 'capataz', c: 'todo' }, ...c.D.obras.map(o => ({ k: 'o' + o.id, l: esc(o.n), t: 'check', v: (u.obras || []).includes(o.id), c: 'todo obra' }))], obras = v => c.D.obras.filter(o => v['o' + o.id]).map(o => o.id);
  const QUE = { dueno: 'Ve y cambia todo, y maneja los usuarios.', oficina: 'Ve y cambia todo, incluido el dinero. No maneja usuarios.', capataz: 'Ve solo las obras que marques, sin precios ni ganancia. Anota avance, horas, recibos, diario y cambios del cliente.' }, listo = () => { const f = () => { $('#que').textContent = QUE[$('#f-rol').value]; dlg.querySelectorAll('.obra').forEach(x => { x.hidden = $('#f-rol').value !== 'capataz'; }); }; $('#f-rol').onchange = f; f(); }, extra = '<p class="sub" id="que"></p>';
  const enlace = (t, n, nueva) => () => { const u = `${location.origin}/#invita-${t}`, m = `${n}, ${nueva ? 'escoge tu contraseña nueva' : `entra a las obras de ${c.D.emp.n}`} con este enlace: ${u}`; forma(nueva ? 'Enlace para contraseña nueva' : 'Invitación lista', [{ k: 'u', l: `Envíalo solo a ${esc(n)}`, v: u, c: 'todo', nota: `Sirve una vez y vence en ${nueva ? '1 día' : '7 días'}.`, max: 400 }], () => '', { boton: 'Listo', extra: `<div class="fila"><a class="boton" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(m)}">WhatsApp</a><button type="button" data-a="copiar" data-x="${esc(m)}">Copiar mensaje</button></div>` }); cargaEquipo(); };
  const A = {
    invitar() { forma('Invitar a alguien', campos({}), async v => { if (v.rol === 'capataz' && c.D.obras.length && !obras(v).length) return 'Marca al menos una obra.'; const r = await pide('POST', 'invitar', { n: v.n, rol: v.rol, obras: obras(v) }); return enlace(r.t, v.n); }, { boton: 'Crear invitación', extra, listo }); },
    usuario(id) { const u = equipo.usuarios.find(x => x.id === id); forma('Acceso de ' + esc(u.n), [...campos(u), { k: 'activo', l: 'Puede entrar', t: 'check', v: u.activo }, ...(u.activo ? [{ k: 'nueva', l: 'Olvidó la contraseña: crear enlace nuevo', t: 'check' }] : [])], async v => { await pide('POST', 'usuario', { id, n: v.n, rol: v.rol, obras: obras(v), activo: v.activo }); if (v.nueva && v.activo) return enlace((await pide('POST', 'restablecer', { id })).t, v.n, 1); aviso('Acceso actualizado'); equipo = null; rev = ''; trae(); }, { extra, listo }); },
    clave() { forma('Cambiar contraseña', [{ k: 'actual', l: 'Contraseña actual', t: 'password', req: 1, c: 'todo' }, { k: 'clave', l: 'Contraseña nueva, 10 caracteres o más', t: 'password', req: 1, c: 'todo' }], async v => { await pide('POST', 'clave', v); aviso('Contraseña cambiada. Se cerraron tus otros equipos.'); }); },
    async salir() { if (cola.length) return aviso('Todavía hay cambios por enviar. Espera a tener señal.'); try { await pide('POST', 'salir', {}); } catch (e) { return aviso(e.message); } pon(kc(), null); pon(kd(), null); pon('obra.yo', null); c.D = null; c.limpia(); fuera(); },
  };
  const foto = async (b, obra) => pide('POST', 'fotos?obra=' + encodeURIComponent(obra), b, 'image/jpeg');
  async function arranca() {
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { }); const id = lee('obra.yo'), v = id && lee('obra.datos.' + id); if (v && !location.hash.startsWith('#invita-')) { yo = v.yo; ia = v.ia; c.D = v.D; cola = lee(kc()) || []; } c.pinta();
    if (!location.hash.startsWith('#invita-')) { if (cola.length) envia(); else await trae(true).catch(() => { }); }
    setInterval(() => { if (!document.hidden) trae(); }, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) { envia(); trae(); } }); addEventListener('online', () => { envia(); trae(); });
  }
  return { get yo() { return yo; }, get ia() { return ia; }, pide, trae, puerta, vista, A, cambio, foto, arranca, get cola() { return cola; } };
};
