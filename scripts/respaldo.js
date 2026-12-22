// Copia consistente de la base (los datos clínicos siguen cifrados).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, chmodSync } from 'node:fs';
import { join, resolve } from 'node:path';
const destino = resolve(process.env.RESPALDOS || 'respaldos');
mkdirSync(destino, { recursive: true, mode: 0o700 });
const archivo = join(destino, `expedientes-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
const db = new DatabaseSync(join(resolve(process.env.DATOS || 'datos'), 'expedientes.db'), { readOnly: true });
db.prepare('VACUUM INTO ?').run(archivo);
db.close(); chmodSync(archivo, 0o600);
console.log(`Respaldo: ${archivo}\nGuarde la clave (datos/clave.key) en OTRO lugar seguro: sin ella el respaldo no se puede leer.`);
