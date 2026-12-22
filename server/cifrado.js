// Cifrado de datos clínicos (AES-256-GCM) y contraseñas (scrypt).
import { createCipheriv, createDecipheriv, randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);

export function cargarClave(dir, { hayDatos = false } = {}) {
  if (process.env.CLAVE_CIFRADO) {
    const k = Buffer.from(process.env.CLAVE_CIFRADO, 'hex');
    if (k.length !== 32) throw new Error('CLAVE_CIFRADO debe tener 64 caracteres hexadecimales.');
    return k;
  }
  const ruta = join(dir, 'clave.key');
  if (existsSync(ruta)) {
    const k = Buffer.from(readFileSync(ruta, 'utf8').trim(), 'hex');
    if (k.length !== 32) throw new Error(`El archivo ${ruta} está dañado.`);
    return k;
  }
  // Crear una clave nueva junto a datos existentes los dejaría ilegibles sin aviso.
  if (hayDatos) throw new Error(`Falta la clave de cifrado (${ruta}). Restáurela desde su copia segura.`);
  const k = randomBytes(32);
  writeFileSync(ruta, k.toString('hex'), { mode: 0o600, flag: 'wx' });
  return k;
}

export function crearCifrador(clave) {
  return {
    // `contexto` amarra el dato a su fila: no se puede copiar a otro expediente.
    cifrar(valor, contexto) {
      const iv = randomBytes(12);
      const c = createCipheriv('aes-256-gcm', clave, iv);
      c.setAAD(Buffer.from(contexto));
      const cuerpo = Buffer.concat([c.update(JSON.stringify(valor), 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), cuerpo]);
    },
    descifrar(blob, contexto) {
      const b = Buffer.from(blob);
      const d = createDecipheriv('aes-256-gcm', clave, b.subarray(0, 12));
      d.setAAD(Buffer.from(contexto));
      d.setAuthTag(b.subarray(12, 28));
      return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
    },
  };
}

export async function hashContrasena(texto) {
  const sal = randomBytes(16);
  const h = await scryptAsync(texto, sal, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return `${sal.toString('hex')}:${h.toString('hex')}`;
}

export async function verificarContrasena(texto, guardado) {
  const [sal, hash] = guardado.split(':').map((x) => Buffer.from(x, 'hex'));
  const h = await scryptAsync(texto, sal, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(h, hash);
}

export const nuevoToken = () => randomBytes(32).toString('base64url');
export const huella = (t) => createHash('sha256').update(t).digest('hex');
export const nuevoId = () => randomBytes(12).toString('hex');
