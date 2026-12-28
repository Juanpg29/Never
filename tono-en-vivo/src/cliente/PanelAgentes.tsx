import { Fragment, useMemo, useState } from 'react';
import { claveDe } from '../motor/hoja';
import { AGENTES, consultar, type Informe, type Material } from './agentes';
import type { Consola } from './consola';
import type { Gustos } from './Lectura';
import { Dialogo, Mus, useVista } from './piezas';

/** Solo trabajan con el diálogo abierto: mientras se toca no gastan nada. */
export function PanelAgentes({ consola, notacion }: { consola: Consola; notacion: Gustos['notacion'] }) {
  const [abierto, abrir] = useState(false);
  return (
    <details open className="panel">
      <summary>Agentes</summary>
      <p className="nota">Doce especialistas revisan su canción y se actualizan cuando cambia. Gratis y sin internet: usan reglas de teoría musical.</p>
      <button type="button" className="ancho" onClick={() => abrir(true)}>Consultar a los {AGENTES.length} agentes</button>
      <Dialogo grande titulo="Agentes" abierto={abierto} alCerrar={() => abrir(false)}>
        {abierto && <Mesa consola={consola} notacion={notacion} />}
      </Dialogo>
    </details>
  );
}

function Mesa({ consola, notacion }: { consola: Consola; notacion: Gustos['notacion'] }) {
  const { canciones, pasos, estado, cancion, partitura } = useVista(consola);
  const hayActual = pasos.length > 0 || !!partitura;
  const [elegida, elegir] = useState(hayActual ? '' : (canciones.findLast((c) => c.pasos.length || c.partitura)?.id ?? ''));
  const guardada = canciones.find((c) => c.id === elegida);
  const material: Material = useMemo(() => guardada
    ? { id: guardada.id, titulo: guardada.titulo, tonalidad: guardada.tonalidad, pasos: guardada.pasos, partitura: guardada.partitura ?? null, canciones }
    : { id: cancion, titulo: estado.titulo ?? '', tonalidad: claveDe(pasos), pasos, partitura, canciones },
  [guardada, canciones, cancion, estado.titulo, pasos, partitura]);
  const informes = useMemo(() => consultar(material, notacion), [material, notacion]);
  return (
    <>
      <label className="campo">Canción
        <select value={guardada ? elegida : ''} onChange={(e) => elegir(e.target.value)}>
          <option value="">Lo que toco ahora</option>
          {canciones.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
        </select>
      </label>
      {informes ? (
        <div className="agentes">{informes.map((i) => <Agente key={i.id} i={i} />)}</div>
      ) : (
        <p>{guardada ? 'Esta canción todavía no tiene acordes. Elíjala en Canciones, tóquela y guárdela, o grabe su partitura.' : 'Toque unos acordes o elija una canción guardada y los agentes empiezan a trabajar.'}</p>
      )}
    </>
  );
}

/** Palabra por palabra: la línea se puede partir, pero nunca entre Si y su bemol. */
const Frase = ({ t }: { t: string }) => t.split(' ').map((p, i) => <Fragment key={i}>{i > 0 && ' '}<Mus>{p}</Mus></Fragment>);

function Agente({ i }: { i: Informe }) {
  const [aviso, avisar] = useState('');
  const copiar = () => void navigator.clipboard.writeText([`${i.nombre}: ${i.titular}`, ...i.puntos].join('\n')).then(() => avisar('Copiado'), () => avisar('No se pudo copiar')).then(() => setTimeout(() => avisar(''), 2000));
  return (
    <section data-prueba={`agente-${i.id}`}>
      <header><h3>{i.nombre}</h3><button type="button" className="suave" aria-label={`Copiar lo de ${i.nombre}`} onClick={copiar}>{aviso || 'Copiar'}</button></header>
      <p className="titular"><Frase t={i.titular} /></p>
      <ul>{i.puntos.map((p) => <li key={p}><Frase t={p} /></li>)}</ul>
    </section>
  );
}
