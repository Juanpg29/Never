import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { estadoVacio } from '../compartido/estado';
import { CREDENCIAL, SALA_ID } from '../compartido/protocolo';
import { marca } from './almacen';
import { GUSTOS, Lectura, textoConcierto, type Gustos, type VistaElegida } from './Lectura';
import { textoAjuste, type Ajuste } from './nombres';
import { INSTRUMENTOS, NOMBRE_INSTRUMENTO, type Instrumento } from '../compartido/instrumentos';
import { guardar, leer } from './almacen';
import { escrituraDe, perfilDe } from './instrumentos';
import { NOMBRE_SENAL } from './Lectura';
import { Partitura, prepararPartituras } from './Partitura';
import { Dialogo, Interruptor, Mus, Opciones, useGuardado, usePantallaCompleta, usePantallaEncendida, useVista } from './piezas';
import { ConexionMusico, type FinDeSala, type VistaRed } from './red';

const FINAL: Record<FinDeSala, [string, string]> = {
  cerrada: ['La sala terminó', 'El líder la cerró o se cumplió su tiempo.'],
  acceso: ['Esta invitación ya no sirve', 'Pida al líder el QR o el código nuevo.'],
  renovado: ['El líder renovó el acceso', 'Escanee el QR nuevo para volver a entrar.'],
  llena: ['La sala está llena', 'Pida al líder que revise quién está conectado.'],
  abuso: ['Se cortó la conexión', 'Este teléfono envió demasiadas solicitudes. Recargue la página.'],
};

function leerInvitacion(): { sala: string; credencial: string } | null {
  const [sala = '', credencial = ''] = location.hash.slice(1).split('.');
  return SALA_ID.test(sala) && CREDENCIAL.test(credencial) ? { sala, credencial } : null;
}

export function Musico() {
  const [invitacion, poner] = useState(leerInvitacion);
  useEffect(() => {
    // Escanear otro QR con la página ya abierta solo cambia el fragmento.
    const f = () => poner(leerInvitacion());
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  if (!invitacion) return <Mensaje titulo="La invitación está incompleta" texto="Vuelva a escanear el QR o entre con el código." />;
  return <Sala key={invitacion.sala + invitacion.credencial} {...invitacion} />;
}

function Mensaje({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <main className="mensaje">
      <h1>{titulo}</h1>
      <p>{texto}</p>
      <a className="boton" href="/">Entrar con código</a>
    </main>
  );
}

/** Muestra una novedad unos segundos, y solo si llegó en vivo: quien entra tarde no ve noticias viejas. */
export function useReciente<T extends { n: number }>(novedad: T | null | undefined, enVivo: boolean, ms: number): T | null {
  const [visible, poner] = useState<T | null>(null);
  const visto = useRef<number | null>(null);
  const n = novedad?.n ?? null;
  useEffect(() => {
    const nuevo = n !== null && n !== visto.current && enVivo;
    visto.current = n;
    if (n === null) poner(null);
    if (!nuevo) return;
    poner(novedad!);
    const h = setTimeout(() => poner(null), ms);
    return () => clearTimeout(h);
    // Solo interesa cuándo aparece una novedad con número nuevo.
  }, [n]);
  return visible;
}

export function textoConexion(v: VistaRed): { texto: string; tono: 'bien' | 'atento' | 'mal'; viva: boolean } {
  if (v.conexion === 'conectando') return { texto: 'Conectando', tono: 'atento', viva: false };
  if (v.conexion !== 'viva') return { texto: 'Reconectando', tono: 'mal', viva: false };
  if (!v.lider) return { texto: 'Líder desconectado', tono: 'mal', viva: false };
  if (v.estado?.pausado) return { texto: 'En pausa', tono: 'atento', viva: false };
  if (v.estado?.teclado === 'desconectado') return { texto: 'Teclado desconectado', tono: 'mal', viva: false };
  return { texto: 'En vivo', tono: 'bien', viva: true };
}

function Sala({ sala, credencial }: { sala: string; credencial: string }) {
  const [conexion, crear] = useState<ConexionMusico | null>(null);
  useEffect(() => {
    const c = new ConexionMusico(sala, credencial, (nueva) => history.replaceState(null, '', `#${sala}.${nueva}`));
    crear(c);
    return () => c.cerrar();
  }, [sala, credencial]);
  return conexion ? <Pantalla conexion={conexion} sala={sala} /> : null;
}

/** Al entrar, cada músico dice qué toca: de ahí salen su transporte, su vista y su partitura. */
function Elegir({ previo, alElegir }: { previo: Instrumento | null; alElegir: (i: Instrumento) => void }) {
  return (
    <main className="elegir">
      <h1>¿Qué toca hoy?</h1>
      <p>La app se adapta a su instrumento para seguir al líder.</p>
      <div className="instrumentos">
        {INSTRUMENTOS.map((i) => <button key={i} type="button" aria-pressed={i === previo} onClick={() => alElegir(i)}>{NOMBRE_INSTRUMENTO[i]}</button>)}
      </div>
    </main>
  );
}

function Pantalla({ conexion, sala }: { conexion: ConexionMusico; sala: string }) {
  const v = useVista(conexion);
  const [g, ponerGustos] = useGuardado<Gustos>('gustos', GUSTOS);
  const gustos = { ...GUSTOS, ...g };
  const [ajustes, abrirAjustes] = useState(false);
  // Se pregunta una vez por sala: recargar en plena canción no vuelve a preguntar.
  const [elegido, marcarElegido] = useState(() => !!gustos.instrumento && leer('salaElegida', '') === sala);
  const [soloAcorde, verAcorde] = useState(false);
  useEffect(() => {
    if (elegido && gustos.instrumento) conexion.tocar(gustos.instrumento);
  }, [conexion, elegido, gustos.instrumento]);
  useEffect(() => {
    const h = setTimeout(() => void prepararPartituras().catch(() => {}), 1500);
    return () => clearTimeout(h);
  }, []);
  const aviso = useReciente(v.estado?.aviso, v.enVivo, 6000);
  const senal = useReciente(v.estado?.senal, v.enVivo, 4000);
  const [pantalla] = usePantallaEncendida();
  const completa = usePantallaCompleta();
  const e = v.estado ?? estadoVacio();
  const red = textoConexion(v);
  const ajuste = textoAjuste(gustos.ajuste);

  useLayoutEffect(() => {
    const acorde = v.estado?.acorde;
    if (!acorde?.vigente) return;
    // Después de este cuadro, la cifra ya está en la pantalla.
    requestAnimationFrame(() => {
      const c = new MessageChannel();
      c.port1.onmessage = () => marca('pintado', acorde);
      c.port2.postMessage(0);
    });
  }, [v.estado]);

  if (v.conexion === 'terminada') {
    const [titulo, texto] = FINAL[v.fin ?? 'cerrada'];
    return <Mensaje titulo={titulo} texto={texto} />;
  }
  if (!elegido) {
    return (
      <Elegir previo={gustos.instrumento} alElegir={(i) => {
        // Si repite instrumento, conserva lo que ya había ajustado a su gusto.
        if (i !== gustos.instrumento) ponerGustos({ ...gustos, ...perfilDe(i) });
        guardar('salaElegida', sala);
        marcarElegido(true);
        if (i === 'cejilla' && i !== gustos.instrumento) abrirAjustes(true);
      }} />
    );
  }
  const atril = e.atril && v.partitura?.id === e.atril.id ? e.atril : null;
  const cambiar = (c: Partial<Gustos>) => ponerGustos({ ...gustos, ...c });

  return (
    <main className="musico">
      <header className="barra">
        <span className={`punto ${red.tono}`} role="status" data-prueba="conexion">{red.texto}</span>
        {e.fuente === 'prueba' && <span className="etiqueta">Prueba</span>}
        <span className="hueco" />
        {atril && <button type="button" className="suave" onClick={() => verAcorde(!soloAcorde)}>{soloAcorde ? 'Partitura' : 'Ver acorde'}</button>}
        {completa.disponible && (
          <button type="button" className="suave" onClick={completa.alternar}>{completa.activa ? 'Salir' : 'Ampliar'}</button>
        )}
        <button type="button" className="suave" onClick={() => abrirAjustes(true)}>Mi vista</button>
      </header>

      {atril && !soloAcorde ? (
        <section className="atril">
          <p className="cancion-atril"><strong>{v.partitura!.titulo}</strong>{atril.compas !== null && <span>Compás {atril.compas + 1} de {v.partitura!.compases}</span>}</p>
          <div className="atril-papel">
            {atril.cuenta ? <div className="senal cuenta" data-prueba="cuenta">{atril.cuenta}</div> : senal && <div className="senal" role="status" data-prueba="senal-banda">{NOMBRE_SENAL[senal.id]}</div>}
            <Partitura p={v.partitura!} escritura={escrituraDe(gustos)} compas={atril.compas} escala={gustos.escala} />
          </div>
        </section>
      ) : <Lectura e={e} g={gustos} atenuada={!red.viva} aviso={aviso} senal={senal} />}

      {ajuste && (
        <footer className="local" data-prueba="ajuste">
          <strong><Mus>{ajuste}</Mus></strong>
          <span>Concierto: <Mus>{textoConcierto(e, gustos)}</Mus></span>
        </footer>
      )}

      <Dialogo titulo="Mi vista" abierto={ajustes} alCerrar={() => abrirAjustes(false)}>
        <p className="nota">Estos ajustes son solo de este teléfono. Nada de aquí cambia la sala.</p>
        <div className="fila-instrumento">
          <span>Instrumento: <strong data-prueba="instrumento">{gustos.instrumento && NOMBRE_INSTRUMENTO[gustos.instrumento]}</strong></span>
          <button type="button" onClick={() => { abrirAjustes(false); marcarElegido(false); }}>Cambiar</button>
        </div>
        <Opciones<VistaElegida> nombre="Qué quiero ver" valor={gustos.vista} alElegir={(vista) => cambiar({ vista })}
          opciones={[['completa', 'Vista completa'], ['tono', 'Tono base'], ['acordes', 'Acordes'], ['bajo', 'Bajo']]} />
        <Opciones nombre="Cómo está escrito" valor={gustos.ajuste.tipo} alElegir={(tipo) => cambiar({ ajuste: tipo === 'cejilla' ? { tipo, traste: 2 } : ({ tipo } as Ajuste) })}
          opciones={[['concierto', 'Tono real'], ['sib', 'En Si♭ (trompeta, clarinete, tenor)'], ['mib', 'En Mi♭ (saxo alto, barítono)'], ['cejilla', 'Guitarra con cejilla']]} />
        {gustos.ajuste.tipo === 'cejilla' && (
          <Opciones nombre="Cejilla en el traste" valor={gustos.ajuste.traste} alElegir={(traste) => cambiar({ ajuste: { tipo: 'cejilla', traste } })}
            opciones={Array.from({ length: 9 }, (_, i) => [i + 1, String(i + 1)] as [number, string])} />
        )}
        <Opciones nombre="En la partitura" valor={gustos.partitura} alElegir={(partitura) => cambiar({ partitura })}
          opciones={[['completa', 'Dos manos'], ['melodia', 'Melodía'], ['bajo', 'Línea del bajo']]} />
        <Opciones nombre="Tamaño de la partitura" valor={gustos.escala} alElegir={(escala) => cambiar({ escala })}
          opciones={[[0.8, 'Pequeña'], [1, 'Normal'], [1.35, 'Grande']]} />
        <Opciones nombre="Cómo leo los acordes" valor={gustos.notacion} alElegir={(notacion) => cambiar({ notacion })}
          opciones={[['ambas', 'Do y C'], ['latina', 'Do Re Mi'], ['cifrado', 'C D E'], ['numeros', 'Números 1 4 5']]} />
        <Opciones nombre="Alteraciones" valor={gustos.alteraciones} alElegir={(alteraciones) => cambiar({ alteraciones })}
          opciones={[['auto', 'Según la tonalidad'], ['bemoles', 'Bemoles ♭'], ['sostenidos', 'Sostenidos ♯']]} />
        <Interruptor texto="Acorde simplificado" valor={gustos.sencillo} alCambiar={(sencillo) => cambiar({ sencillo })} />
        <Interruptor texto="Mostrar el grado de la escala" valor={gustos.grados} alCambiar={(grados) => cambiar({ grados })} />
        <Interruptor texto="Mostrar los tres acordes anteriores" valor={gustos.historial} alCambiar={(historial) => cambiar({ historial })} />
        <p className="nota">
          {pantalla === 'encendida' ? 'La pantalla se mantendrá encendida.' : pantalla === 'libre' ? 'Toque la pantalla para mantenerla encendida.' : 'Este navegador no puede mantener la pantalla encendida: cambie el bloqueo automático en los ajustes del teléfono.'}
        </p>
      </Dialogo>
    </main>
  );
}
