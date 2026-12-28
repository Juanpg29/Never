import { useMemo, useRef, useState } from 'react';
import type { EstadoMusical } from '../compartido/estado';
import type { Modo, Tonalidad } from '../compartido/musica';
import { NOMBRES_COMPAS, type Compas, type Partitura as Datos } from '../compartido/partitura';
import { AJUSTES_PARTITURA, tonalidadDe, transcribir, type AjustesPartitura, type Toma } from '../motor/transcripcion';
import type { Consola } from './consola';
import { NOMBRE_SENAL, type Gustos } from './Lectura';
import { textoTonalidad } from './nombres';
import { aMusicXML, type Escritura } from './notacion';
import { Partitura } from './Partitura';
import { Dialogo, Interruptor, Opciones, useGuardado, useVista } from './piezas';

const CLAVES: Tonalidad[] = (['mayor', 'menor'] as Modo[]).flatMap((modo) => Array.from({ length: 12 }, (_, tonica) => ({ tonica, modo })));
const escrituraLider = (notacion: Gustos['notacion']): Escritura => ({ vista: 'completa', semitonos: 0, claveDeFa: false, notacion: notacion === 'ambas' ? 'cifrado' : notacion, alteraciones: 'auto' });
const entre = (n: number) => Math.max(30, Math.min(240, Math.round(n)));

function Tempo({ valor, alCambiar }: { valor: number; alCambiar: (n: number) => void }) {
  const toques = useRef<number[]>([]);
  return (
    <div className="tempo">
      <button type="button" aria-label="Más lento" onClick={() => alCambiar(entre(valor - 2))}>−</button>
      <label><span className="oculto">Pulsos por minuto</span><input type="number" min={30} max={240} value={valor} onChange={(e) => alCambiar(Number(e.target.value))} onBlur={() => alCambiar(entre(valor))} /></label>
      <button type="button" aria-label="Más rápido" onClick={() => alCambiar(entre(valor + 2))}>+</button>
      <button type="button" onClick={() => {
        const t = performance.now();
        const previos = toques.current.filter((x) => t - x < 6000);
        toques.current = previos.length && t - previos.at(-1)! > 2000 ? [t] : [...previos, t].slice(-6);
        const n = toques.current.length;
        if (n >= 3) alCambiar(entre((60_000 * (n - 1)) / (t - toques.current[0]!)));
      }}>Marcar tempo</button>
    </div>
  );
}

/** Grabar lo que se toca y convertirlo en partitura. */
export function PanelPartitura({ consola, notacion }: { consola: Consola; notacion: Gustos['notacion'] }) {
  const { grabacion, toma, estado, canciones, partitura, sinEspacio } = useVista(consola);
  const [bpm, ponerBpm] = useGuardado('grabar.bpm', 80);
  const [compas, ponerCompas] = useGuardado<Compas>('grabar.compas', '4/4');
  const [sonido, ponerSonido] = useGuardado('grabar.sonido', true);
  const listas = canciones.filter((c) => c.partitura);
  const sinTeclado = estado.teclado !== 'conectado';

  return (
    <details open className="panel">
      <summary>Partitura</summary>
      {grabacion ? (
        <div className="grabando" role="status" data-prueba="grabando">
          <strong>{grabacion.compas === null ? `Entrada: ${grabacion.cuenta ?? ''}` : `Grabando, compás ${grabacion.compas + 1}`}</strong>
          <button type="button" className="principal ancho" onClick={() => consola.terminarGrabacion()}>Terminar grabación</button>
        </div>
      ) : (
        <>
          <p className="nota">Toque con el metrónomo y la app escribe las notas y los acordes.</p>
          <Tempo valor={bpm} alCambiar={ponerBpm} />
          <Opciones nombre="Compás" valor={compas} alElegir={ponerCompas} opciones={NOMBRES_COMPAS.map((c) => [c, c])} />
          <Interruptor texto="Oír el metrónomo" valor={sonido} alCambiar={ponerSonido} />
          <button type="button" className="principal ancho" disabled={sinTeclado} onClick={() => consola.grabar(entre(bpm), compas, sonido)}>Grabar partitura</button>
          {sinTeclado && <p className="nota">Conecte el teclado para grabar, o active el modo Prueba.</p>}
        </>
      )}
      {sinEspacio && <p className="error" role="alert">El navegador no tiene espacio para guardar. Descargue las partituras y borre algunas canciones.</p>}
      {listas.length > 0 && !grabacion && (
        <ul className="canciones" aria-label="Partituras guardadas">
          {listas.map((c) => (
            <li key={c.id}>
              <button type="button" aria-pressed={partitura?.id === c.partitura!.id} onClick={() => consola.empezar(c)}><span>{c.titulo}</span><small>Abrir a la banda</small></button>
            </li>
          ))}
        </ul>
      )}
      <Dialogo grande titulo="Su partitura" abierto={!!toma} alCerrar={() => consola.descartarToma()}>
        {toma && <Revisar consola={consola} toma={toma} notacion={notacion} />}
      </Dialogo>
    </details>
  );
}

function Revisar({ consola, toma, notacion }: { consola: Consola; toma: Toma; notacion: Gustos['notacion'] }) {
  const { tocando, estado, cancion } = useVista(consola);
  const [titulo, ponerTitulo] = useState(estado.titulo ?? '');
  const [ajustes, ajustar] = useState<AjustesPartitura>(() => ({ ...AJUSTES_PARTITURA, tonalidad: tonalidadDe(toma) }));
  const p = useMemo(() => transcribir(toma, titulo.trim(), crypto.randomUUID(), ajustes), [toma, titulo, ajustes]);
  const k = ajustes.tonalidad!;
  const guardar = (mostrar: boolean) => {
    // Con una canción elegida, la partitura es de ella; si le cambió el nombre, es otra.
    const id = cancion && titulo.trim() === estado.titulo ? cancion : crypto.randomUUID();
    const c = { id, titulo, tonalidad: p.tonalidad, pasos: consola.leer().pasos, partitura: p };
    consola.guardarCancion(c);
    consola.descartarToma();
    if (mostrar) consola.empezar(consola.leer().canciones.find((x) => x.id === id)!);
  };
  return (
    <form className="revisar" onSubmit={(e) => { e.preventDefault(); if (titulo.trim()) guardar(true); }}>
      <article className="hoja">
        <h3>{titulo || 'Sin nombre'}</h3>
        <p className="tono">{textoTonalidad(k, 'ambas', 'auto')}, {p.compas}, {p.bpm} por minuto</p>
        <Partitura p={p} escritura={escrituraLider(notacion)} />
      </article>
      <div className="fila corregir">
        <label className="campo">Tonalidad
          <select value={CLAVES.findIndex((x) => x.tonica === k.tonica && x.modo === k.modo)} onChange={(e) => ajustar({ ...ajustes, tonalidad: CLAVES[Number(e.target.value)]! })}>
            {CLAVES.map((x, i) => <option key={i} value={i}>{textoTonalidad(x, 'ambas', 'auto')}</option>)}
          </select>
        </label>
        <label className="campo">Figura más corta
          <select value={ajustes.minima} onChange={(e) => ajustar({ ...ajustes, minima: Number(e.target.value) as 1 | 2 })}>
            <option value={1}>Semicorchea</option>
            <option value={2}>Corchea (más limpia)</option>
          </select>
        </label>
        <div className="campo">Mover un pulso
          <div className="fila">
            <button type="button" onClick={() => ajustar({ ...ajustes, mover: ajustes.mover - 1 })}>Antes</button>
            <button type="button" onClick={() => ajustar({ ...ajustes, mover: ajustes.mover + 1 })}>Después</button>
          </div>
        </div>
      </div>
      <label className="campo">Nombre de la canción<input value={titulo} maxLength={80} required onChange={(e) => ponerTitulo(e.target.value)} /></label>
      <div className="fila">
        <button type="submit" className="principal">Guardar y abrir a la banda</button>
        <button type="button" disabled={!titulo.trim()} onClick={() => guardar(false)}>Solo guardar</button>
        <button type="button" onClick={() => (tocando ? consola.detener() : consola.escuchar(p))}>{tocando ? 'Detener' : 'Escuchar'}</button>
        <button type="button" onClick={() => window.print()}>Imprimir o guardar PDF</button>
        <button type="button" onClick={() => descargar(p)}>Descargar para MuseScore</button>
      </div>
      <p className="nota">Al cerrar sin guardar, la grabación se descarta.</p>
    </form>
  );
}

function descargar(p: Datos) {
  const url = URL.createObjectURL(new Blob([aMusicXML(p)], { type: 'application/vnd.recordare.musicxml+xml' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${p.titulo.replace(/[\\/:*?"<>|]/g, '') || 'Partitura'}.musicxml`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** La partitura abierta, tal como la dirige el líder. */
export function AtrilLider({ consola, p, notacion, senal }: { consola: Consola; p: Datos; notacion: Gustos['notacion']; senal: EstadoMusical['senal'] }) {
  const { estado, tocando } = useVista(consola);
  const [bpm, ponerBpm] = useState(p.bpm);
  const [sonido, ponerSonido] = useGuardado('atril.sonido', true);
  const [viendo, ver] = useState(false);
  const { compas = null, cuenta = null } = estado.atril ?? {};
  return (
    <section className="atril atril-lider">
      <div className="atril-barra">
        <strong>{p.titulo}</strong>
        <span>{compas === null ? `${p.compases} compases` : `Compás ${compas + 1} de ${p.compases}`}</span>
        <span className="hueco" />
        <button type="button" className="suave" onClick={() => ver(true)}>Imprimir o descargar</button>
        <button type="button" className="suave" onClick={() => consola.mostrar(null)}>Cerrar partitura</button>
      </div>
      <div className="atril-papel">
        {cuenta ? <div className="senal cuenta">{cuenta}</div> : senal && <div className="senal">{NOMBRE_SENAL[senal.id]}</div>}
        <Partitura p={p} escritura={escrituraLider(notacion)} compas={compas} alElegir={(c) => consola.irACompas(c)} />
      </div>
      <div className="atril-barra">
        <button type="button" className="principal" onClick={() => (tocando ? consola.detener() : consola.tocarJuntos(entre(bpm), sonido))}>{tocando ? 'Detener' : 'Tocar juntos'}</button>
        <button type="button" aria-label="Compás anterior" onClick={() => consola.irACompas((compas ?? 0) - 1)}>‹</button>
        <button type="button" aria-label="Compás siguiente" onClick={() => consola.irACompas(compas === null ? 0 : compas + 1)}>›</button>
        <Tempo valor={bpm} alCambiar={ponerBpm} />
        <Interruptor texto="Metrónomo" valor={sonido} alCambiar={(s) => { ponerSonido(s); consola.metronomo.sonido = s; }} />
      </div>
      <Dialogo grande titulo={p.titulo} abierto={viendo} alCerrar={() => ver(false)}>
        <article className="hoja">
          <h3>{p.titulo}</h3>
          <p className="tono">{textoTonalidad(p.tonalidad, 'ambas', 'auto')}, {p.compas}, {p.bpm} por minuto</p>
          <Partitura p={p} escritura={escrituraLider(notacion)} />
        </article>
        <div className="fila">
          <button type="button" className="principal" onClick={() => window.print()}>Imprimir o guardar PDF</button>
          <button type="button" onClick={() => descargar(p)}>Descargar para MuseScore</button>
        </div>
      </Dialogo>
    </section>
  );
}
