// Demostración con pacientes FICTICIOS, en una carpeta aparte (datos-demo).
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearApp, ahoraLocal } from '../server/app.js';
import { CASOS, SOFIA, CITAS, CON_ALBA, sembrar } from './casos.js';
import { crearLocal } from '../server/alba/local.js';
import { crearModelo } from '../server/alba/modelo.js';
import { crearOido } from '../server/voz.js';
import { hashContrasena, nuevoId } from '../server/cifrado.js';

const dir = resolve('datos-demo');
rmSync(dir, { recursive: true, force: true });
delete process.env.CLAVE_CIFRADO;
const b = abrirBase(dir);
const CLAVE = 'demostracion-2026';
const h = await hashContrasena(CLAVE);
const psi = nuevoId(); const rec = nuevoId();
const usr = 'INSERT INTO usuarios (id, correo, nombre, rol, admin, contrasena, creado) VALUES (?,?,?,?,?,?,?)';
const ts = new Date().toISOString();
b.ejecutar(usr, psi, 'psicologo@demo.pr', 'Dra. Demo', 'psicologo', 1, h, ts);
b.ejecutar(usr, rec, 'recepcion@demo.pr', 'Recepción Demo', 'recepcion', 0, h, ts);

const hoy = ahoraLocal().slice(0, 10);
const dia = (n) => new Date(Date.parse(`${hoy}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
function paciente(nombre, notas, dx, extra = {}) {
  const id = nuevoId();
  b.ejecutar('INSERT INTO pacientes (id, psicologo, contacto, clinico, consiente, ia, creado) VALUES (?,?,?,?,1,?,?)', id, psi,
    b.cifrar({ nombre, telefono: '787-555-01' + String(Math.floor(Math.random() * 90) + 10), correo: '', nacimiento: extra.nac || '1988-04-12', emergencia: '' }, `contacto:${id}`),
    b.cifrar({ motivo: extra.motivo || '', antecedentes: '', medicamentos: '', fe: extra.fe || '' }, `clinico:${id}`), CON_ALBA.some((n) => nombre.startsWith(n)) ? 1 : 0, ts);
  notas.forEach(([d, t]) => { const n = nuevoId(); b.ejecutar('INSERT INTO notas (id, paciente, autor, fecha, contenido, creado) VALUES (?,?,?,?,?,?)', n, id, psi, dia(d), b.cifrar(t, `nota:${n}`), ts); });
  if (dx) { const x = nuevoId(); b.ejecutar('INSERT INTO diagnosticos VALUES (?,?,?,?,?,?,?)', x, id, psi, 'confirmado', 1, b.cifrar({ codigo: dx[0], nombre: dx[1], comentario: '' }, `dx:${x}`), `${dia(-10)}T10:00`); }
  return id;
}
const ids = CASOS.map(([n, t, d]) => paciente(n, [[-30, t]], d));
const sofia = paciente(SOFIA.nombre, SOFIA.notas, null, SOFIA.extra);

const de = (n) => (n === 'Sofía' ? sofia : ids[CASOS.findIndex((c) => c[0].startsWith(n))]);
const lunes = -((new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7);
const cita = (id, d, hora, estado = 'programada', mod = 'presencial') => b.ejecutar('INSERT INTO citas VALUES (?,?,?,?,?,?,?,?)', nuevoId(), id, psi, `${dia(lunes + d)}T${hora}:00`, `${dia(lunes + d)}T${hora}:50`, mod, estado, ts);
for (const [n, ...c] of CITAS) cita(de(n), ...c);
sembrar({ docs: b.docs, nuevoId, de, dia, psi, autor: 'Dra. Demo', cita });

const ia = process.env.IA === 'nube' ? crearModelo() : crearLocal(resolve(process.env.MODELOS || 'modelos'));
const puerto = Number(process.env.PUERTO || 3000);
const servidor = crearApp(b, { ia, oido: crearOido(resolve('datos-voz')) });
if (process.env.CEREBRO !== '0') servidor.cerebro.iniciar();
servidor.listen(puerto, '127.0.0.1', () => console.log(`DEMOSTRACIÓN (datos ficticios): http://127.0.0.1:${puerto}\n  psicologo@demo.pr / ${CLAVE}\n  recepcion@demo.pr / ${CLAVE}`));
