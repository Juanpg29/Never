// Pacientes FICTICIOS para las demostraciones.
const DEP = ['F32.9', 'Trastorno depresivo mayor']; const ANS = ['F41.1', 'Trastorno de ansiedad generalizada']; const PAR = ['Z63.0', 'Problemas en la relación con la pareja'];
export const CASOS = [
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
export const SOFIA = { nombre: 'Sofía Demostración', notas: [
  [-21, 'Primera sesión. Refiere tristeza y llanto desde hace dos meses. Dejó de asistir al coro de la iglesia y se aísla de sus amistades. Duerme mal. Niega ideación suicida.'],
  [-14, 'Continúa con ánimo bajo. Ya no disfruta la lectura. Se siente culpable por no atender mejor a sus hijos. Encuentra consuelo en la oración: siente que Dios le habla.'],
  [-7, 'Reporta fatiga y falta de apetito. Expresa que "a veces preferiría desaparecer para siempre". Se exploró red de apoyo y se acordó plan de seguridad.'],
], extra: { motivo: 'Tristeza persistente y aislamiento.', fe: 'Participa en el coro de su iglesia. Desea integrar la oración en la terapia.', nac: '1991-09-03' } };
// [paciente, día de la semana (0 = lunes), hora, estado, modalidad]
export const CITAS = [
  ['Ana', 0, '09', 'asistio'], ['Rosa', 0, '11', 'no_asistio'], ['Marta', 1, '10', 'confirmada'], ['Sofía', 1, '14', 'confirmada'],
  ['Luis', 2, '09'], ['Iván', 2, '13', 'programada', 'virtual'], ['Elena', 3, '15', 'cancelada'], ['Carmen', 3, '10', 'confirmada', 'virtual'],
  ['Julia', 3, '13'], ['Sofía', 8, '14'],
];

// Permiso para Alba, progreso, cuentas y asistencia de los últimos tres meses.
export const CON_ALBA = ['Sofía', 'Ana', 'Teresa', 'Rosa', 'Iván', 'Marta'];
// [paciente, tipo, título, detalle, fecha, pasos: [día, estado, avance, comentario]]
const FICHAS = [
  ['Sofía', 'objetivo', 'Volver al coro al menos dos domingos al mes', 'Asistencia que ella misma anota.', 30, [[-21, 'activo', 0, ''], [-14, 'activo', 10, 'Llamó a la directora del coro.'], [-7, 'activo', 25, 'Fue a un ensayo y se quedó media hora.']]],
  ['Sofía', 'tarea', 'Registro de ánimo y actividades', 'Una línea por la mañana y otra por la noche.', -1, [[-7, 'pendiente', undefined, '']]],
  ['Sofía', 'intervencion', 'Activación conductual', 'Dos actividades con valor personal por semana.', -14, [[-14, 'en_curso', undefined, '']]],
  ['Ana', 'objetivo', 'Tocar guitarra tres veces por semana', 'Quince minutos bastan.', 21, [[-70, 'activo', 0, ''], [-42, 'activo', 30, ''], [-14, 'activo', 60, 'Tocó en una reunión familiar.']]],
  ['Ana', 'intervencion', 'Higiene del sueño', 'Hora fija para levantarse y sin pantallas en la cama.', -56, [[-56, 'en_curso', undefined, ''], [-21, 'favorable', undefined, 'Duerme seis horas y media, antes cuatro.']]],
  ['Rosa', 'objetivo', 'Presentar en una reunión sin cancelar', '', -4, [[-60, 'activo', 0, ''], [-25, 'activo', 40, 'Presentó cinco minutos.']]],
  ['Rosa', 'evaluacion', 'GAD-7', '14 puntos. Administrado por la psicóloga.', -25, [[-25, 'registrada', undefined, '']]],
  ['Iván', 'objetivo', 'Revisar las finanzas una vez al día', 'Con hora fija, por la tarde.', 14, [[-49, 'activo', 0, ''], [-20, 'activo', 50, ''], [-6, 'activo', 75, 'Lo logró cinco de siete días.']]],
  ['Marta', 'objetivo', 'Una conversación semanal sin interrupciones', 'Treinta minutos, teléfonos fuera.', -10, [[-50, 'activo', 0, ''], [-12, 'logrado', 100, 'Cuatro semanas seguidas.']]],
];
// [paciente, día, dólares, pagado, método]
const COBROS = [
  ['Ana', -68, 90, 90, 'ath'], ['Rosa', -63, 90, 90, 'plan'], ['Marta', -58, 120, 120, 'tarjeta'], ['Teresa', -47, 90, 45, 'efectivo'], ['Iván', -44, 90, 90, 'ath'], ['Carmen', -40, 90, 90, 'ath'], ['Luis', -38, 90, 0], ['Marta', -34, 120, 120, 'tarjeta'],
  ['Sofía', -21, 90, 90, 'ath'], ['Ana', -19, 90, 90, 'ath'], ['Rosa', -18, 90, 90, 'plan'], ['Sofía', -14, 90, 90, 'ath'], ['Iván', -12, 90, 90, 'efectivo'], ['Elena', -9, 120, 60, 'tarjeta'], ['Sofía', -7, 90, 0], ['Ana', -1, 90, 90, 'ath'],
];
const GASTOS = [['Alquiler de oficina', 'alquiler', -51, 380], ['Luz e internet', 'servicios', -48, 164.35], ['Pruebas y hojas de registro', 'materiales', -40, 96.2], ['Alquiler de oficina', 'alquiler', -20, 380], ['Luz e internet', 'servicios', -17, 171.8], ['Taller de actualización clínica', 'educacion', -11, 125]];
const RONDA = ['Ana', 'Rosa', 'Marta', 'Luis', 'Iván', 'Teresa', 'Carmen', 'Julia', 'Elena', 'Pedro'];

/** `cita(paciente, día desde el lunes, hora, estado)`; `docs.poner` guarda el resto. */
export function sembrar({ docs, nuevoId, de, dia, psi, autor, cita }) {
  const creado = (d) => `${dia(d)}T14:00:00.000Z`; const c = (d) => Math.round(d * 100);
  for (const [n, clase, titulo, detalle, f, pasos] of FICHAS) {
    const [, estado, avance, comentario] = pasos.at(-1); const a = avance === undefined ? {} : { avance };
    docs.poner({ id: nuevoId(), clase, creado: creado(pasos[0][0]), paciente: de(n), psicologo: psi, titulo, detalle, fecha: dia(f), estado, comentario, ...a, historial: pasos.map(([d, e, v, t]) => ({ momento: creado(d), fecha: dia(d), estado: e, avance: v, comentario: t, titulo, detalle, autor })) });
  }
  COBROS.forEach(([n, d, monto, pago, metodo], i) => docs.poner({ id: nuevoId(), clase: 'cobro', creado: creado(d), numero: i + 1, paciente: de(n), psicologo: psi, fecha: dia(d), vence: dia(d + 30), concepto: 'Sesión', monto: c(monto), anulado: false, pagos: pago ? [{ id: nuevoId(), monto: c(pago), fecha: dia(d), metodo, anulado: false }] : [] }));
  for (const [descripcion, categoria, d, monto] of GASTOS) docs.poner({ id: nuevoId(), clase: 'gasto', creado: creado(d), paciente: null, psicologo: psi, fecha: dia(d), categoria, descripcion, monto: c(monto), anulado: false });
  for (let s = 11; s >= 1; s--) for (let k = 0; k < 5 + ((s * 3) % 4); k++) { const x = s * 5 + k; cita(de(RONDA[x % RONDA.length]), -7 * s + (k % 4), ['09', '10', '13', '15'][(k + s) % 4], x % 9 === 4 ? 'cancelada' : x % 11 === 6 ? 'no_asistio' : 'asistio'); }
}
