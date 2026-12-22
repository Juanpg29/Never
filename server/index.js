import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { abrirBase } from './base.js';
import { crearApp } from './app.js';

const puerto = Number(process.env.PUERTO || process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';
const base = abrirBase(resolve(process.env.DATOS || 'datos'));
const nuevo = !base.uno('SELECT 1 AS x FROM usuarios LIMIT 1');
const codigoInstalacion = nuevo ? process.env.CODIGO_INSTALACION || randomBytes(4).toString('hex') : null;

const servidor = crearApp(base, {
  codigoInstalacion,
  cookieSegura: process.env.HTTPS === '1',
  detrasDeProxy: process.env.PROXY === '1',
});
if (process.env.CEREBRO !== '0') servidor.cerebro.iniciar(); // lectura diaria de fuentes oficiales
servidor.listen(puerto, host, () => {
  console.log(`Abierto en http://${host}:${puerto}`);
  if (nuevo) console.log(`Primera vez: use el código de instalación  ${codigoInstalacion}`);
  if (host !== '127.0.0.1' && process.env.HTTPS !== '1') console.warn('AVISO: expuesto en la red sin HTTPS. No use datos reales de pacientes así.');
});
