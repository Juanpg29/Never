import type { Instrumento } from '../compartido/instrumentos';
import type { Gustos } from './Lectura';
import type { Ajuste } from './nombres';
import type { Escritura } from './notacion';

const CONCIERTO: Ajuste = { tipo: 'concierto' };
type Perfil = Pick<Gustos, 'vista' | 'ajuste' | 'partitura' | 'claveDeFa' | 'octava'>;
const base: Perfil = { vista: 'completa', ajuste: CONCIERTO, partitura: 'melodia', claveDeFa: false, octava: 0 };

/** Lo que cada uno necesita leer. Todo se puede cambiar después en «Mi vista». */
const PERFILES: Record<Instrumento, Perfil> = {
  teclado: { ...base, partitura: 'completa' },
  guitarra: base,
  cejilla: { ...base, ajuste: { tipo: 'cejilla', traste: 2 } },
  // El bajo se escribe una octava más arriba de lo que suena.
  bajo: { ...base, vista: 'bajo', partitura: 'bajo', octava: 1 },
  voz: base,
  bateria: base,
  trompeta: { ...base, ajuste: { tipo: 'sib' } },
  clarinete: { ...base, ajuste: { tipo: 'sib' } },
  saxo_tenor: { ...base, ajuste: { tipo: 'sib' } },
  saxo_alto: { ...base, ajuste: { tipo: 'mib' } },
  saxo_baritono: { ...base, ajuste: { tipo: 'mib' } },
  flauta: base,
  violin: base,
  trombon: { ...base, claveDeFa: true, octava: -1 },
  violonchelo: { ...base, claveDeFa: true, octava: -1 },
  otro: base,
};
export const perfilDe = (i: Instrumento): Perfil & { instrumento: Instrumento } => ({ ...PERFILES[i], instrumento: i });

export function escrituraDe(g: Gustos): Escritura {
  const n = { concierto: 0, sib: 2, mib: 9, cejilla: g.ajuste.tipo === 'cejilla' ? -g.ajuste.traste : 0 }[g.ajuste.tipo];
  return { vista: g.partitura, semitonos: n + g.octava * 12, claveDeFa: g.claveDeFa, notacion: g.notacion, alteraciones: g.alteraciones };
}
