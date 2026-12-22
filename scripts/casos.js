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
