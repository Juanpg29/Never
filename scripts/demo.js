// Demostración con pacientes FICTICIOS, en una carpeta aparte (datos-demo).
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { abrirBase } from '../server/base.js';
import { crearApp, ahoraLocal } from '../server/app.js';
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
  b.ejecutar('INSERT INTO pacientes (id, psicologo, contacto, clinico, consiente, creado) VALUES (?,?,?,?,1,?)', id, psi,
    b.cifrar({ nombre, telefono: '787-555-01' + String(Math.floor(Math.random() * 90) + 10), correo: '', nacimiento: extra.nac || '1988-04-12', emergencia: '' }, `contacto:${id}`),
    b.cifrar({ motivo: extra.motivo || '', antecedentes: '', medicamentos: '', fe: extra.fe || '' }, `clinico:${id}`), ts);
  notas.forEach(([d, t]) => { const n = nuevoId(); b.ejecutar('INSERT INTO notas (id, paciente, autor, fecha, contenido, creado) VALUES (?,?,?,?,?,?)', n, id, psi, dia(d), b.cifrar(t, `nota:${n}`), ts); });
  if (dx) { const x = nuevoId(); b.ejecutar('INSERT INTO diagnosticos VALUES (?,?,?,?,?,?,?)', x, id, psi, 'confirmado', 1, b.cifrar({ codigo: dx[0], nombre: dx[1], comentario: '' }, `dx:${x}`), `${dia(-10)}T10:00`); }
  return id;
}
const DEP = ['F32.9', 'Trastorno depresivo mayor']; const ANS = ['F41.1', 'Trastorno de ansiedad generalizada']; const PAR = ['Z63.0', 'Problemas en la relación con la pareja'];
const casos = [
  ['Ana Ficticia', 'Ánimo deprimido hace dos meses. Ya no disfruta tocar guitarra. Se aísla en su cuarto, duerme mal y llora casi a diario.', DEP],
  ['Luis Ejemplo', 'Tristeza y llanto frecuente. Dejó de asistir al coro, se aísla de sus amistades. Fatiga, se siente culpable.', DEP],
  ['Carmen Prueba', 'Pérdida de interés en sus actividades. Se aísla, pasa el día en cama, sin energía y con desesperanza.', DEP],
  ['Pedro Muestra', 'Deprimido, falta de apetito, pasa el día en cama. Se aísla de la familia.', DEP],
  ['Teresa Inventada', 'Tristeza y llanto. Dejó de asistir a la iglesia y al coro. Se aísla de sus amistades, duerme mal, se siente culpable.', DEP],
  ['Hugo Imaginario', 'Ánimo bajo, ya no disfruta la lectura. Fatiga, falta de apetito. Dejó de ver a sus amistades y se aísla.', DEP],
  ['Rosa Modelo', 'Se preocupa por todo, tensión muscular en hombros, le cuesta dormir. Bruxismo nocturno y dolor de estómago antes de reuniones.', ANS],
  ['Iván Ensayo', 'Ansiedad constante, no puede dejar de pensar en las finanzas. Dolor de estómago, bruxismo, inquietud.', ANS],
  ['Julia Demo', 'Preocupación excesiva por la salud de sus hijos. Nerviosismo, dolor de estómago, revisa el teléfono continuamente.', ANS],
  ['Marta y José Demo', 'Conflicto de pareja por las finanzas del hogar. Falta de comunicación, discuten constantemente.', PAR],
  ['Elena Simulada', 'Problemas de pareja desde el nacimiento del bebé. Discuten constantemente por la crianza. Considera separarse.', PAR],
  ['Raúl y Nora Demo', 'Crisis matrimonial tras infidelidad. No se comunican, discuten constantemente por la crianza y el dinero.', PAR],
];
const ids = casos.map(([n, t, d]) => paciente(n, [[-30, t]], d));
const sofia = paciente('Sofía Demostración', [
  [-21, 'Primera sesión. Refiere tristeza y llanto desde hace dos meses. Dejó de asistir al coro de la iglesia y se aísla de sus amistades. Duerme mal. Niega ideación suicida.'],
  [-14, 'Continúa con ánimo bajo. Ya no disfruta la lectura. Se siente culpable por no atender mejor a sus hijos. Encuentra consuelo en la oración: siente que Dios le habla.'],
  [-7, 'Reporta fatiga y falta de apetito. Expresa que "a veces preferiría desaparecer para siempre". Se exploró red de apoyo y se acordó plan de seguridad.'],
], null, { motivo: 'Tristeza persistente y aislamiento.', fe: 'Participa en el coro de su iglesia. Desea integrar la oración en la terapia.', nac: '1991-09-03' });

const de = (n) => ids[casos.findIndex((c) => c[0].startsWith(n))];
const lunes = -((new Date(`${hoy}T00:00:00Z`).getUTCDay() + 6) % 7);
const cita = (id, d, hora, estado = 'programada', mod = 'presencial') => b.ejecutar('INSERT INTO citas VALUES (?,?,?,?,?,?,?,?)', nuevoId(), id, psi, `${dia(lunes + d)}T${hora}:00`, `${dia(lunes + d)}T${hora}:50`, mod, estado, ts);
cita(de('Ana'), 0, '09', 'asistio'); cita(de('Rosa'), 0, '11', 'no_asistio'); cita(de('Marta'), 1, '10', 'confirmada'); cita(sofia, 1, '14', 'confirmada');
cita(de('Luis'), 2, '09'); cita(de('Iván'), 2, '13', 'programada', 'virtual'); cita(de('Elena'), 3, '15', 'cancelada'); cita(de('Carmen'), 3, '10', 'confirmada', 'virtual'); cita(de('Julia'), 3, '13'); cita(sofia, 8, '14');

const puerto = Number(process.env.PUERTO || 3000);
const servidor = crearApp(b);
if (process.env.CEREBRO !== '0') servidor.cerebro.iniciar();
servidor.listen(puerto, '127.0.0.1', () => console.log(`DEMOSTRACIÓN (datos ficticios): http://127.0.0.1:${puerto}\n  psicologo@demo.pr / ${CLAVE}\n  recepcion@demo.pr / ${CLAVE}`));
