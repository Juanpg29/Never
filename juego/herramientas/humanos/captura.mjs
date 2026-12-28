// Capturas reales del laboratorio: node captura.mjs <carpeta> persona:camara:luz:accion:emocion:capa=valor,... …
import { mkdir } from 'node:fs/promises'; import path from 'node:path'; import { abrir } from '../../pruebas/nav.mjs';
export async function capturar(sal, L, { ancho = 720, alto = 900 } = {}) {
  await mkdir(sal, { recursive: true }); const { p, errores, cerrar } = await abrir({ ancho, alto }), R = []; await p.addStyleTag({ content: '#hud,#botones,#menu,#carga,#armeria{display:none!important}' });
  await p.evaluate(async () => { __juego.parar(true); const { Estudio } = await import('./js/escena/estudio.js'); window.E = new Estudio(__juego.j); __juego.j.r.setPixelRatio(1.5); E.tamano(); });
  for (const s of L) { const [id, cam, luz = 'sol', acc = 'quieto', an = 'neutra', cap = ''] = s.split(':'), f = path.join(sal, [id, cam, luz, acc, an].join('_') + '.png'); await p.evaluate(async ([id, cam, luz, acc, an, cap]) => { E.luzK = luz; if (E.id !== id) { E.camara = cam; await E.persona(id); } await E.mirar(cam); E.poner(luz); E.animo = an; E.capa = Object.fromEntries(cap.split(',').filter(Boolean).map((x) => { const [k, v] = x.split('='); return [k, +v]; })); E.hacer(acc); for (let i = 0; i < 70; i++) E.paso(1 / 60); E.dibujar(); if (!['cuerpo', 'espalda'].includes(cam)) await (await import('./js/escena/humano.js')).afinarHumano(id); E.paso(1 / 60); E.c.humano.deformar(true); E.dibujar(); }, [id, cam, luz, acc, an, cap]); await p.screenshot({ path: f }); R.push({ f, ...(await p.evaluate(() => E.datos())) }); }
  await cerrar(); return { capturas: R, errores };
}
if (process.argv[1]?.endsWith('captura.mjs')) { const [, , sal, ...L] = process.argv, r = await capturar(sal, L); console.log(JSON.stringify(r, null, 1)); process.exit(r.errores.length ? 1 : 0); }
