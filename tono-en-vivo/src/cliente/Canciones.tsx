import { useState } from 'react';
import type { Modo, Tonalidad } from '../compartido/musica';
import { claveDe, componer, type Paso } from '../motor/hoja';
import type { Cancion, Consola } from './consola';
import { Cifra, NOMBRE_SENAL, type Gustos } from './Lectura';
import { textoAcorde, textoTonalidad } from './nombres';
import { Dialogo, Mus, useVista } from './piezas';

const CLAVES: Tonalidad[] = (['mayor', 'menor'] as Modo[]).flatMap((modo) => Array.from({ length: 12 }, (_, tonica) => ({ tonica, modo })));
const nombre = (k: Tonalidad) => textoTonalidad(k, 'ambas', 'auto');

/** Repertorio del líder. Vive en este navegador, como el resto de sus ajustes. */
export function PanelCanciones({ consola, notacion }: { consola: Consola; notacion: Gustos['notacion'] }) {
  const { canciones, pasos, estado, cancion } = useVista(consola);
  const [abierta, abrir] = useState<Cancion | 'actual' | null>(null);
  const [titulo, ponerTitulo] = useState('');
  const [clave, ponerClave] = useState('');
  const vista = abierta === 'actual' ? { id: cancion ?? '', titulo: estado.titulo ?? '', tonalidad: claveDe(pasos), pasos } : abierta;

  return (
    <details open className="panel">
      <summary>Canciones</summary>
      {canciones.length > 0 ? (
        <ul className="canciones">
          {canciones.map((c) => (
            <li key={c.id}>
              <button type="button" aria-pressed={cancion === c.id} onClick={() => consola.empezar(c)}>
                <span>{c.titulo}</span>
                {c.partitura && <small className="con-partitura">Partitura</small>}
                {c.tonalidad && <small><Mus>{nombre(c.tonalidad)}</Mus></small>}
              </button>
              <button type="button" className="suave" aria-label={`Ver ${c.titulo}`} onClick={() => abrir(c)}>Ver</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nota">Guarde una canción con su tono: al elegirla, la banda ve el nombre y el tono antes de empezar.</p>
      )}
      <button type="button" className="ancho" disabled={pasos.length === 0} onClick={() => abrir('actual')}>
        {pasos.length === 0 ? 'La hoja se escribe mientras toca' : `Ver la hoja de lo que toca (${pasos.length === 1 ? '1 acorde' : `${pasos.length} acordes`})`}
      </button>
      <details>
        <summary>Agregar una canción</summary>
        <form onSubmit={(e) => { e.preventDefault(); if (!titulo.trim()) return; consola.guardarCancion({ titulo, tonalidad: clave ? CLAVES[Number(clave)]! : null, pasos: [] }); ponerTitulo(''); ponerClave(''); }}>
          <label className="campo">Nombre<input value={titulo} maxLength={80} required onChange={(e) => ponerTitulo(e.target.value)} /></label>
          <label className="campo">Tono
            <select value={clave} onChange={(e) => ponerClave(e.target.value)}>
              <option value="">Detectarlo al tocar</option>
              {CLAVES.map((k, i) => <option key={i} value={i}>{nombre(k)}</option>)}
            </select>
          </label>
          <button type="submit" className="ancho">Agregar</button>
        </form>
      </details>
      <Dialogo titulo={abierta === 'actual' ? 'Hoja de lo que toca' : (vista?.titulo ?? '')} abierto={!!vista} alCerrar={() => abrir(null)}>
        {vista && <Hoja key={abierta === 'actual' ? 'actual' : vista.id} c={vista} actual={abierta === 'actual'} notacion={notacion} consola={consola} alCerrar={() => abrir(null)} />}
      </Dialogo>
    </details>
  );
}

function enTexto(c: Omit<Cancion, 'id'>, notacion: Gustos['notacion']): string {
  const cifra = (p: Paso['acorde']) => {
    const t = textoAcorde(p, c.tonalidad, notacion, 'auto');
    return t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : '');
  };
  const cabeza = [c.titulo || 'Hoja de acordes', c.tonalidad ? `Tono: ${nombre(c.tonalidad)}` : ''].filter(Boolean).join('\n');
  const cuerpo = componer(c.pasos).map((b) =>
    [b.parte ? `[${NOMBRE_SENAL[b.parte]}]` : '', ...b.lineas.map((l) => l.acordes.map(cifra).join('  ') + (l.veces > 1 ? `  ×${l.veces}` : ''))].filter(Boolean).join('\n'),
  );
  return [cabeza, ...cuerpo].join('\n\n');
}

function Hoja({ c, actual, notacion, consola, alCerrar }: { c: Cancion; actual: boolean; notacion: Gustos['notacion']; consola: Consola; alCerrar: () => void }) {
  const [titulo, ponerTitulo] = useState(c.titulo);
  const [aviso, ponerAviso] = useState('');
  const [borrando, borrar] = useState(false);
  return (
    <>
      <article className="hoja" data-prueba="hoja">
        <h3>{titulo || 'Sin nombre'}</h3>
        {c.tonalidad && <p className="tono"><Mus>{nombre(c.tonalidad)}</Mus></p>}
        {c.pasos.length === 0 && <p className="nota">Todavía no tiene hoja. Elija la canción, tóquela y guarde.</p>}
        {componer(c.pasos).map((b, i) => (
          <section key={i}>
            {b.parte && <h4>{NOMBRE_SENAL[b.parte]}</h4>}
            {b.lineas.map((l, j) => (
              <p key={j} className="linea">
                {l.acordes.map((a, x) => <Cifra key={x} a={a} k={c.tonalidad} g={{ notacion, alteraciones: 'auto' }} />)}
                {l.veces > 1 && <em>×{l.veces}</em>}
              </p>
            ))}
          </section>
        ))}
      </article>
      {actual && (
        <form className="fila" onSubmit={(e) => { e.preventDefault(); if (!titulo.trim()) return; consola.guardarCancion({ ...c, titulo }); alCerrar(); }}>
          <label className="campo ancho">Nombre de la canción<input value={titulo} maxLength={80} required onChange={(e) => ponerTitulo(e.target.value)} /></label>
          <button type="submit" className="principal">Guardar en canciones</button>
        </form>
      )}
      <p className="nota">La hoja guarda el orden de los acordes, sin compases. Las partes salen de las señales que usted marque.</p>
      <div className="fila">
        <button type="button" disabled={!c.pasos.length} onClick={() => void navigator.clipboard.writeText(enTexto({ ...c, titulo }, notacion)).then(() => ponerAviso('Copiada'), () => ponerAviso('No se pudo copiar'))}>{aviso || 'Copiar'}</button>
        <button type="button" disabled={!c.pasos.length} onClick={() => window.print()}>Imprimir o guardar PDF</button>
        {!actual && <button type="button" className="peligro" onClick={() => { if (borrando) { consola.borrarCancion(c.id); alCerrar(); } else borrar(true); }}>{borrando ? 'Confirmar: borrar' : 'Borrar'}</button>}
      </div>
    </>
  );
}
