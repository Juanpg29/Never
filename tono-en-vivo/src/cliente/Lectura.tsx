import type { EstadoMusical, Senal } from '../compartido/estado';
import type { Acorde, Tonalidad } from '../compartido/musica';
import type { Instrumento } from '../compartido/instrumentos';
import type { VistaPartitura } from './notacion';
import { mod12 } from '../compartido/musica';
import {
  grado, semitonosDe, simplificar, textoAcorde, textoModulacion, textoNota, textoTonalidad, transportarAcorde, transportarTonalidad,
  type Ajuste, type Alteraciones, type Notacion,
} from './nombres';
import { Ajustado, Mus } from './piezas';

export type VistaElegida = 'completa' | 'tono' | 'acordes' | 'bajo';
export interface Gustos {
  vista: VistaElegida;
  notacion: Notacion;
  alteraciones: Alteraciones;
  ajuste: Ajuste;
  grados: boolean;
  sencillo: boolean;
  historial: boolean;
  instrumento: Instrumento | null;
  partitura: VistaPartitura;
  claveDeFa: boolean;
  octava: number;
  /** Tamaño de la partitura. */
  escala: number;
}
export const GUSTOS: Gustos = { vista: 'completa', notacion: 'ambas', alteraciones: 'auto', ajuste: { tipo: 'concierto' }, grados: false, sencillo: false, historial: false, instrumento: null, partitura: 'completa', claveDeFa: false, octava: 0, escala: 1 };

export const NOMBRE_SENAL: Record<Senal, string> = {
  intro: 'Intro', verso: 'Verso', coro: 'Coro', puente: 'Puente', final: 'Final', otra: 'Otra vez', suave: 'Suave', fuerte: 'Fuerte', solo: 'Solo piano',
};
const ESTADO_CLAVE = { probable: 'Probable', estable: 'Estable', fijada: 'Fijado por el líder' } as const;

/** Traduce el estado de la sala (siempre en tono de concierto) a lo que lee este músico. Una sola vez, aquí. */
export function leerPara(e: EstadoMusical, g: Gustos) {
  const n = semitonosDe(g.ajuste);
  const k: Tonalidad | null = e.tonalidad ? transportarTonalidad(e.tonalidad, n) : null;
  const acorde = e.acorde ? transportarAcorde(e.acorde, n) : null;
  const visto = acorde && g.sencillo ? simplificar(acorde) : acorde;
  const historial = e.historial.map((a) => transportarAcorde(a, n)).map((a) => (g.sencillo ? simplificar(a) : a));
  return { n, k, acorde, visto, historial, nota: e.nota === null ? null : mod12(e.nota + n) };
}

export function Cifra({ a, k, g }: { a: Acorde; k: Tonalidad | null; g: Pick<Gustos, 'notacion' | 'alteraciones'> }) {
  const t = textoAcorde(a, k, g.notacion, g.alteraciones);
  return (
    <span className="cifra" aria-label={t.frase.replaceAll('♯', ' sostenido').replaceAll('♭', ' bemol')} role="img">
      <Mus>{t.raiz}</Mus>
      {t.sufijo && <small><Mus>{t.sufijo}</Mus></small>}
      {t.bajo && <b>/<Mus>{t.bajo}</Mus></b>}
    </span>
  );
}
const medidaDe = (a: Acorde, k: Tonalidad | null, g: Gustos) => {
  const t = textoAcorde(a, k, g.notacion, g.alteraciones);
  return `${t.raiz}${t.sufijo}/${t.bajo}`;
};

/** La lectura del músico. El monitor del líder usa exactamente la misma. */
export function Lectura({ e, g, atenuada, aviso, senal = null }: { e: EstadoMusical; g: Gustos; atenuada: boolean; aviso: EstadoMusical['aviso']; senal?: EstadoMusical['senal'] }) {
  const { n, k, visto, acorde, historial, nota } = leerPara(e, g);
  const vigente = !!e.acorde?.vigente && !atenuada;
  // La nota sola manda mientras no haya un acorde sonando.
  const mandaNota = nota !== null && !vigente && !e.incierto;
  const bajo = acorde ? acorde.bajo : nota;
  const clave = k ? textoTonalidad(k, g.notacion, g.alteraciones) : 'Escuchando';
  const detalle = e.tonalidad ? ESTADO_CLAVE[e.tonalidad.estado] : null;

  const Clave = (
    <section className={`clave ${e.tonalidad?.estado ?? 'escuchando'}`} data-prueba="tonalidad">
      <h2>{k && !k.modo ? 'Tono' : 'Tonalidad'}</h2>
      <Ajustado medida={clave + g.vista} maximo={g.vista === 'tono' ? 400 : 64}><Mus>{clave}</Mus></Ajustado>
      <p>{detalle ?? 'Todavía sin evidencia suficiente'}</p>
    </section>
  );
  const Bajo = (
    <section className="bajo" data-prueba="bajo">
      <h2>Bajo</h2>
      <Ajustado medida={`${bajo}${k?.tonica}${g.notacion}${g.alteraciones}${g.vista}${acorde?.raiz}`} maximo={g.vista === 'bajo' ? 600 : 72}>
        {bajo === null ? '' : <Mus>{textoBajo(acorde, bajo, k, g)}</Mus>}
      </Ajustado>
    </section>
  );
  const estadoAcorde = e.incierto ? 'Acorde incierto' : mandaNota ? 'Nota de referencia' : !visto ? null : vigente ? 'Ahora' : 'Anterior';
  const gr = g.grados && visto && k ? grado(visto, k) : null;
  const Centro = (
    <section className={`acorde ${vigente || mandaNota ? '' : 'anterior'} ${e.incierto ? 'incierto' : ''}`} data-prueba="acorde" aria-live="off">
      <h2>{estadoAcorde ?? 'Esperando al piano'}</h2>
      {mandaNota ? (
        <Ajustado medida={`n${nota}${k?.tonica}${g.notacion}${g.alteraciones}`}><Mus>{textoNota(nota, k, g.notacion, g.alteraciones)}</Mus></Ajustado>
      ) : visto ? (
        <Ajustado medida={medidaDe(visto, k, g)}><Cifra a={visto} k={k} g={g} /></Ajustado>
      ) : (
        <div />
      )}
      <p className="frase">
        {!mandaNota && visto && (g.notacion === 'ambas' || g.notacion === 'numeros') && <Mus>{textoAcorde(visto, k, 'ambas', g.alteraciones).frase}</Mus>}
        {!mandaNota && gr && <span className="grado">Grado <Mus>{gr}</Mus></span>}
        {!mandaNota && g.sencillo && acorde && visto && acorde.calidad !== visto.calidad && <span className="grado">Simplificado</span>}
      </p>
    </section>
  );

  return (
    <div className={`lectura vista-${g.vista} ${atenuada ? 'atenuada' : ''}`}>
      {(e.titulo || e.parte) && <p className="cancion" data-prueba="cancion">{e.parte && <strong>{NOMBRE_SENAL[e.parte]}</strong>}{e.titulo && <span>{e.titulo}</span>}</p>}
      {senal && <div className="senal" role="status" data-prueba="senal-banda">{NOMBRE_SENAL[senal.id]}</div>}
      {aviso && !senal && <Aviso aviso={aviso} n={n} g={g} />}
      {g.vista === 'completa' && <>{Clave}{Centro}{Bajo}</>}
      {g.vista === 'tono' && <>{Clave}{Centro}</>}
      {g.vista === 'acordes' && <>{Clave}{Centro}</>}
      {g.vista === 'bajo' && <>{Clave}{Bajo}{Centro}</>}
      {g.historial && historial.length > 0 && (
        <ol className="historial" aria-label="Acordes anteriores">
          {historial.toReversed().map((a, i) => <li key={i}><Cifra a={a} k={k} g={g} /></li>)}
        </ol>
      )}
    </div>
  );
}

function textoBajo(a: Acorde | null, bajo: number, k: Tonalidad | null, g: Gustos): string {
  // El nombre del bajo sale del mismo acorde: en D/F♯ el bajista lee Fa♯, no Sol♭.
  if (g.notacion === 'numeros' && k) return textoNota(bajo, k, 'numeros', g.alteraciones);
  const t = a && a.bajo !== a.raiz ? textoAcorde(a, k, g.notacion === 'latina' ? 'latina' : 'cifrado', g.alteraciones).bajo : null;
  if (t && (g.notacion === 'latina' || g.notacion === 'cifrado')) return t;
  if (t) return `${textoAcorde(a!, k, 'latina', g.alteraciones).bajo} · ${t}`;
  if (a) {
    const r = (x: Notacion) => textoAcorde({ ...a, bajo: a.raiz }, k, x, g.alteraciones).raiz;
    return g.notacion === 'latina' || g.notacion === 'cifrado' ? r(g.notacion) : `${r('latina')} · ${r('cifrado')}`;
  }
  return textoNota(bajo, k, g.notacion, g.alteraciones);
}

function Aviso({ aviso, n, g }: { aviso: NonNullable<EstadoMusical['aviso']>; n: number; g: Gustos }) {
  const hacia = transportarTonalidad(aviso.hacia, n);
  const desde = aviso.desde && transportarTonalidad(aviso.desde, n);
  const nombre = (k: Tonalidad) => textoTonalidad(k, g.notacion === 'cifrado' ? 'cifrado' : 'latina', g.alteraciones);
  const sentido = desde && textoModulacion(desde, hacia);
  return (
    <div className="aviso" role="status">
      <strong>{sentido ?? (aviso.tipo === 'lider' ? 'El líder dio el tono' : 'Cambio de tonalidad')}</strong>
      <span><Mus>{desde ? `${nombre(desde)} → ${nombre(hacia)}` : nombre(hacia)}</Mus></span>
    </div>
  );
}

/** Tono de concierto, siempre a la vista cuando hay un ajuste local. */
export function textoConcierto(e: EstadoMusical, g: Gustos): string {
  const partes: string[] = [];
  if (e.acorde && !(e.nota !== null && !e.acorde.vigente)) {
    const t = textoAcorde(e.acorde, e.tonalidad, g.notacion, g.alteraciones);
    partes.push(t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : ''));
  } else if (e.nota !== null) partes.push(textoNota(mod12(e.nota), e.tonalidad, g.notacion, g.alteraciones));
  if (e.tonalidad) partes.push(textoTonalidad(e.tonalidad, g.notacion === 'cifrado' ? 'cifrado' : 'latina', g.alteraciones));
  return partes.join(', ') || '—';
}
