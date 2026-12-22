import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { abrirBase } from './base.js';
import { crearApp } from './app.js';
import { crearModelo } from './alba/modelo.js';
import { crearLocal } from './alba/local.js';
import { crearOido } from './voz.js';

const puerto = Number(process.env.PUERTO || process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const carpeta = resolve(process.env.DATOS || 'datos');
const base = abrirBase(carpeta);
const nuevo = !base.uno('SELECT 1 AS x FROM usuarios LIMIT 1');
const codigoInstalacion = nuevo ? process.env.CODIGO_INSTALACION || randomBytes(4).toString('hex') : null;

// Gratis por defecto: el modelo corre en esta computadora. El de pago solo se usa si se pide.
const ia = process.env.IA === 'nube' ? crearModelo() : crearLocal(resolve(process.env.MODELOS || 'modelos'));
const servidor = crearApp(base, {
  ia,
  oido: crearOido(carpeta),
  codigoInstalacion,
  cookieSegura: process.env.HTTPS === '1',
  detrasDeProxy: process.env.PROXY === '1',
});
if (process.env.CEREBRO !== '0') servidor.cerebro.iniciar(); // lectura diaria de fuentes oficiales
servidor.listen(puerto, host, () => {
  console.log(`Abierto en http://${host}:${puerto}`);
  console.log(ia.local ? `Alba: gratis, dentro de esta computadora (${ia.modelo}).${ia.conectada ? '' : ' Un administrador la instala en Ajustes.'}` : ia.conectada ? 'Alba: servicio de pago, con clave. Un administrador la activa en Ajustes.' : 'Alba: sin conectar (falta ANTHROPIC_API_KEY). Lo demás funciona igual.');
  if (nuevo) console.log(`Primera vez: use el código de instalación  ${codigoInstalacion}`);
  if (host !== '127.0.0.1' && process.env.HTTPS !== '1') console.warn('AVISO: expuesto en la red sin HTTPS. No use datos reales de pacientes así.');
});
