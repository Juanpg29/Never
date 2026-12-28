import QRCode from 'qrcode';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { SENALES } from '../compartido/estado';
import type { Modo, Tonalidad } from '../compartido/musica';
import { guardar, leer } from './almacen';
import { Consola } from './consola';
import type { ProblemaMidi } from './entradaMidi';
import { AtrilLider, PanelPartitura } from './PanelPartitura';
import { NOMBRE_INSTRUMENTO, type Instrumento } from '../compartido/instrumentos';
import { PanelCanciones } from './Canciones';
import { PanelAgentes } from './PanelAgentes';
import { GUSTOS, Lectura, NOMBRE_SENAL, type Gustos } from './Lectura';
import { textoAcorde, textoNota, textoTonalidad } from './nombres';
import { Dialogo, Mus, Opciones, usePantallaEncendida, useVista } from './piezas';
import { Piano } from './Piano';
import { textoConexion, useReciente } from './Musico';
import { ConexionLider, type VistaLider } from './red';

const consola = new Consola();
const NADA = () => () => {};
const useSala = (): [ConexionLider | null, VistaLider | null] => {
  useVista(consola);
  const s = consola.sala;
  return [s, useSyncExternalStore(s?.suscribir ?? NADA, s?.leer ?? (() => null))];
};

export function Lider() {
  const c = useVista(consola);
  const midi = useVista(consola.midi);
  const [sala, red] = useSala();
  const [corrigiendo, corregir] = useState(false);
  const [confirmar, pedirConfirmacion] = useState<'finalizar' | 'expulsar' | null>(null);
  const [notacion, ponerNotacion] = useState<Gustos['notacion']>(() => leer('notacionLider', 'ambas'));
  usePantallaEncendida();
  const e = c.estado;
  const aviso = useReciente(e.aviso, true, 6000);
  const senal = useReciente(e.senal, true, 1500);
  const g: Gustos = { ...GUSTOS, notacion };
  const viva = !!red && red.conexion !== 'terminada';

  useEffect(() => {
    const tecla = (ev: KeyboardEvent) => {
      if (ev.repeat || ev.ctrlKey || ev.metaKey || ev.altKey || (ev.target as HTMLElement).closest('input:not([type=radio]):not([type=checkbox]),select,textarea,dialog')) return;
      if (ev.key.toLowerCase() === 't') consola.motor.darTono(!consola.motor.actual.dandoTono);
      else if (ev.key.toLowerCase() === 'f') consola.fijar();
      else if (ev.key.toLowerCase() === 'p') consola.motor.pausar(!consola.motor.actual.pausado);
      else if (SENALES[Number(ev.key) - 1]) consola.motor.senalar(SENALES[Number(ev.key) - 1]!);
      else if (ev.key === 'N' && ev.shiftKey) consola.nuevaCancion();
      else return;
      ev.preventDefault();
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);
  useEffect(() => void consola.midi.recuperar(), []);
  // Cerrar la pestaña en plena canción casi siempre es un accidente.
  useEffect(() => {
    if (!viva) return;
    const f = (ev: BeforeUnloadEvent) => ev.preventDefault();
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, [viva]);

  const fijada = e.tonalidad?.estado === 'fijada';
  const conexion = red ? textoConexion({ ...red, estado: null, lider: true }) : null;

  return (
    <main className="lider">
      <header className="barra">
        <h1>Tono en Vivo</h1>
        <span className={`punto ${c.prueba ? 'atento' : midi.conectado ? 'bien' : 'mal'}`} data-prueba="teclado">
          {c.prueba ? 'Modo Prueba' : midi.conectado ? midi.elegido!.nombre : e.teclado === 'desconectado' ? 'Teclado desconectado' : 'Sin teclado'}
        </span>
        <span className={`punto ${conexion?.tono ?? 'atento'}`} data-prueba="red">{red ? (red.conexion === 'viva' ? 'Sala en línea' : red.conexion === 'terminada' ? 'Sala terminada' : `${conexion!.texto}: su análisis sigue aquí`) : 'Sin sala'}</span>
        {red && <span className="contador" data-prueba="musicos">{red.musicos === 1 ? '1 músico' : `${red.musicos} músicos`}</span>}
      </header>

      {red && red.conexion === 'viva' && !red.activo && (
        <div className="franja" role="alert">
          <span>Otra pestaña está dirigiendo esta sala. Aquí no se publica nada.</span>
          <button type="button" className="principal" onClick={() => sala!.tomar()}>Dirigir desde aquí</button>
        </div>
      )}

      <div className="mesa">
        <section className={`monitor ${c.partitura ? 'con-atril' : ''}`}>
          {c.partitura ? <AtrilLider consola={consola} p={c.partitura} notacion={notacion} senal={senal} /> : <Lectura e={e} g={g} atenuada={e.pausado} aviso={aviso} senal={senal} />}
          {!c.partitura && <Alternativas />}
          {(!c.partitura || c.prueba) && <Piano sonando={c.monitor.sonando} pedal={c.monitor.pedal} tocable={c.prueba} alTocar={(n, abajo) => consola.tecla(n, abajo)} />}
          <div className="senales" role="group" aria-label="Señales a la banda">
            {SENALES.map((s, i) => <button key={s} type="button" aria-pressed={e.parte === s} onClick={() => consola.motor.senalar(s)}>{NOMBRE_SENAL[s]}<kbd>{i + 1}</kbd></button>)}
          </div>
        </section>

        <aside>
          <PanelSala alExpulsar={() => pedirConfirmacion('expulsar')} />
          <PanelPartitura consola={consola} notacion={notacion} />
          <PanelCanciones consola={consola} notacion={notacion} />
          <PanelAgentes consola={consola} notacion={notacion} />
          <PanelTeclado />
          <PanelPrueba />
          <details>
            <summary>Mi pantalla</summary>
            <Opciones nombre="Nombres" valor={notacion} alElegir={(v) => { ponerNotacion(v); guardar('notacionLider', v); }}
              opciones={[['ambas', 'Do y C'], ['latina', 'Do Re Mi'], ['cifrado', 'C D E'], ['numeros', 'Números']]} />
          </details>
        </aside>
      </div>

      <nav className="mandos" aria-label="Dirección">
        <button type="button" className={e.dandoTono ? 'armado' : 'principal'} aria-pressed={e.dandoTono} onClick={() => consola.motor.darTono(!e.dandoTono)}>
          {e.dandoTono ? 'Toque el tono…' : 'Dar el tono'}<kbd>T</kbd>
        </button>
        <button type="button" disabled={!e.tonalidad || fijada} onClick={() => consola.fijar()}>Fijar tonalidad<kbd>F</kbd></button>
        <button type="button" onClick={() => corregir(true)}>Corregir</button>
        <button type="button" disabled={!fijada && !e.dandoTono} onClick={() => consola.motor.automatico()}>Volver a automático</button>
        <button type="button" onClick={() => consola.nuevaCancion()}>Nueva canción<kbd>⇧N</kbd></button>
        <button type="button" aria-pressed={e.pausado} onClick={() => consola.motor.pausar(!e.pausado)}>{e.pausado ? 'Reanudar' : 'Pausar'}<kbd>P</kbd></button>
        <button type="button" onClick={() => consola.motor.silenciar()}>Limpiar notas</button>
        <button type="button" className="peligro" disabled={!viva} onClick={() => pedirConfirmacion('finalizar')}>Finalizar sala</button>
      </nav>

      <Corregir abierto={corrigiendo} actual={e.tonalidad} notacion={notacion} alCerrar={() => corregir(false)} />
      <Dialogo titulo={confirmar === 'expulsar' ? 'Renovar y sacar a todos' : 'Finalizar sala'} abierto={!!confirmar} alCerrar={() => pedirConfirmacion(null)}>
        <p>{confirmar === 'expulsar' ? 'Todos los celulares saldrán y tendrán que escanear el QR nuevo.' : 'Los músicos dejarán de ver los acordes y el QR ya no servirá. No se puede deshacer.'}</p>
        <button type="button" className="peligro" onClick={() => {
          if (confirmar === 'expulsar') sala?.renovar(true);
          else if (!sala?.finalizar()) consola.olvidarSala();
          pedirConfirmacion(null);
        }}>{confirmar === 'expulsar' ? 'Renovar y sacar a todos' : 'Finalizar sala'}</button>
      </Dialogo>
    </main>
  );
}

function Alternativas() {
  const { monitor, estado } = useVista(consola);
  const [a, b] = monitor.alternativas;
  const cerca = a && b && a.puntaje - b.puntaje < 0.22;
  const otra = monitor.otrasLecturas.filter(Boolean)[0];
  const auto = monitor.claveAuto;
  return (
    <p className="alternativas">
      {estado.acorde?.vigente && estado.acorde.confianza !== 'alta' && otra && <span>También podría ser <Mus>{cifra(otra)}</Mus></span>}
      {cerca && estado.tonalidad?.estado !== 'fijada' && <span>Tonalidad dudosa: <Mus>{textoTonalidad(a, 'latina', 'auto')}</Mus> o <Mus>{textoTonalidad(b, 'latina', 'auto')}</Mus></span>}
      {estado.tonalidad?.estado === 'fijada' && auto && (auto.tonica !== estado.tonalidad.tonica || (estado.tonalidad.modo && auto.modo !== estado.tonalidad.modo)) && (
        <span>Lo que suena apunta a <Mus>{textoTonalidad(auto, 'latina', 'auto')}</Mus></span>
      )}
    </p>
  );
}
const cifra = (a: Parameters<typeof textoAcorde>[0]) => {
  const t = textoAcorde(a, null, 'cifrado', 'auto');
  return t.raiz + t.sufijo + (t.bajo ? `/${t.bajo}` : '');
};

const AYUDA: Record<ProblemaMidi, string> = {
  sin_soporte: 'Este navegador no lee teclados MIDI. Abra esta página en Chrome o Edge, en Windows o Mac.',
  inseguro: 'El navegador solo permite MIDI en páginas HTTPS o en localhost. Abra la dirección segura del sitio.',
  permiso: 'El permiso MIDI está bloqueado. Pulse el icono a la izquierda de la dirección, permita «Dispositivos MIDI» y recargue.',
  ocupado: 'Otro programa tiene el teclado ocupado. Ciérrelo (o quítele esa entrada MIDI) y pulse «Reintentar».',
  otro: 'El navegador no pudo abrir MIDI. Desconecte y conecte el cable, y pulse «Conectar teclado» de nuevo.',
};
const nombreMidi = (n: number) => `${textoNota(((n % 12) + 12) % 12, null, 'latina', 'auto')} ${Math.floor(n / 12) - 1}`;

function PanelTeclado() {
  const c = useVista(consola);
  const m = useVista(consola.midi);
  const [, red] = useSala();
  const { ajustes, senal } = c;
  const { transposicion } = ajustes;
  return (
    <details open className="panel">
      <summary>Teclado y prueba de conexión</summary>
      {m.fase !== 'listo' && <button type="button" className="principal ancho" disabled={m.fase === 'pidiendo'} onClick={() => void consola.midi.conectar()}>{m.fase === 'pidiendo' ? 'Acepte el permiso MIDI' : 'Conectar teclado'}</button>}
      {m.problema && <p className="error" role="alert">{AYUDA[m.problema]}</p>}
      {m.problema === 'ocupado' && m.elegido && <button type="button" className="ancho" onClick={() => void consola.midi.elegir(m.elegido!.id)}>Reintentar</button>}
      {m.fase === 'listo' && m.puertos.length === 0 && <p className="error" role="alert">El navegador no ve ningún teclado. Revise la lista de abajo.</p>}
      {m.puertos.length > 0 && (
        <label className="campo">Teclado
          <select value={m.elegido?.id ?? ''} onChange={(ev) => void consola.midi.elegir(ev.target.value)}>
            <option value="" disabled>Elija su teclado</option>
            {m.puertos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
      )}
      <Diagnostico />
      <dl className="prueba" data-prueba="senal">
        <div><dt>Última nota</dt><dd>{senal.nota === null ? 'Toque una tecla' : <Mus>{nombreMidi(senal.nota + transposicion)}</Mus>}</dd></div>
        <div><dt>Canal</dt><dd>{senal.canal ?? '—'}</dd></div>
        <div><dt>Pedal</dt><dd>{senal.pedal ? 'Pisado' : senal.pedalVisto ? 'Suelto' : 'Píselo una vez'}</dd></div>
        <div><dt>Red</dt><dd>{!red ? 'Sin sala' : red.conexion === 'viva' ? 'En línea' : 'Sin conexión'}</dd></div>
      </dl>

      <div className="campo">
        <span>Transposición del teclado</span>
        <div className="paso">
          <button type="button" aria-label="Bajar un semitono" onClick={() => consola.configurar({ transposicion: Math.max(-12, transposicion - 1) })}>−</button>
          <output data-prueba="transposicion">{transposicion > 0 ? `+${transposicion}` : transposicion}</output>
          <button type="button" aria-label="Subir un semitono" onClick={() => consola.configurar({ transposicion: Math.min(12, transposicion + 1) })}>+</button>
        </div>
        <p className="nota">
          {senal.nota === null ? 'Toque un Do y compare con lo que se oye.' : <>El teclado envía <Mus>{nombreMidi(senal.nota)}</Mus>; aquí se lee <Mus>{nombreMidi(senal.nota + transposicion)}</Mus>. ¿Es la nota que se oye? Si no, ajuste hasta que coincida.</>}
        </p>
      </div>

      <details>
        <summary>Canales, rango y controles</summary>
        <label className="campo">Canales que se escuchan
          <select value={ajustes.canales?.join() ?? ''} onChange={(ev) => consola.configurar({ canales: ev.target.value ? ev.target.value.split(',').map(Number) : null })}>
            <option value="">Todos</option>
            <option value="1,2,3,4,5,6,7,8,9,11,12,13,14,15,16">Todos menos el 10 (batería)</option>
            {Array.from({ length: 16 }, (_, i) => <option key={i} value={i + 1}>Solo el {i + 1}</option>)}
          </select>
        </label>
        <div className="campo rango">
          <label>Desde la tecla
            <select value={ajustes.desde} onChange={(ev) => consola.configurar({ desde: Math.min(Number(ev.target.value), ajustes.hasta) })}>{TECLAS}</select>
          </label>
          <label>Hasta la tecla
            <select value={ajustes.hasta} onChange={(ev) => consola.configurar({ hasta: Math.max(Number(ev.target.value), ajustes.desde) })}>{TECLAS}</select>
          </label>
        </div>
        <label className="campo">Ventana para agrupar un acorde: {ajustes.ventana} ms
          <input type="range" min={20} max={80} step={5} value={ajustes.ventana} onChange={(ev) => consola.configurar({ ventana: Number(ev.target.value) })} />
        </label>
        <div className="campo">
          <span>Botón MIDI para «Dar el tono»: {c.controlTono === null ? 'ninguno' : `control ${c.controlTono}`}</span>
          <button type="button" onClick={() => consola.aprenderControl(!c.aprendiendo)}>{c.aprendiendo ? 'Pulse el botón en el teclado…' : 'Asignar'}</button>
          {c.controlTono !== null && <button type="button" onClick={() => consola.asignarControl(null)}>Quitar</button>}
          <p className="nota">El pedal de sustain no se puede asignar.</p>
        </div>
      </details>

      <details>
        <summary>El teclado no responde</summary>
        <ol className="ayuda">
          <li>Use un cable USB de datos. Los que solo cargan no sirven.</li>
          <li>Conéctelo al puerto cuadrado del teclado que diga USB TO HOST o USB COMPUTER, no al de memorias (TO DEVICE).</li>
          <li>Encienda el teclado antes de abrir esta página.</li>
          <li>En Windows, algunos modelos piden instalar el controlador del fabricante (Yamaha, Roland, Casio, Korg).</li>
          <li>Cierre otros programas que usen el teclado y vuelva a elegirlo.</li>
          <li>Si aparece en la lista pero no llegan notas, active MIDI por USB en el menú del teclado. Algunos solo envían audio por ese puerto: eso suena, pero no dice qué teclas toca.</li>
          <li>Si el teclado solo tiene MIDI OUT redondo, use una interfaz MIDI a USB: del MIDI OUT del teclado al MIDI IN de la interfaz.</li>
        </ol>
      </details>
    </details>
  );
}
/** Una sola frase: en qué punto va la conexión y qué hacer ahora. */
function Diagnostico() {
  const { senal, ajustes } = useVista(consola);
  const m = useVista(consola.midi);
  const { canales, desde, hasta } = ajustes;
  const filtrada = senal.nota !== null && ((!!canales && !canales.includes(senal.canal!)) || senal.nota < desde || senal.nota > hasta);
  const [callado, ponerCallado] = useState(false);
  const espera = m.conectado && senal.veces === 0;
  useEffect(() => {
    ponerCallado(false);
    if (!espera) return;
    const t = setTimeout(() => ponerCallado(true), 12_000);
    return () => clearTimeout(t);
  }, [espera]);
  if (m.fase !== 'listo' || m.problema || !m.puertos.length) return null;
  const [bien, texto] = !m.conectado
    ? [false, m.puertos.length > 1 ? `Veo ${m.puertos.length} entradas MIDI. Toque una tecla y elijo la del piano.` : 'Abriendo el teclado…']
    : filtrada
      ? [false, `Llegan notas por el canal ${senal.canal}, pero sus filtros las descartan. Pulse «Escuchar todo».`]
      : senal.veces
        ? [true, 'Conexión correcta: llegan las notas del piano.']
        : callado
          ? [false, senal.vivo ? 'El cable funciona, pero no llegan notas. Active el envío de notas MIDI en el menú del teclado.' : 'El teclado aparece, pero no envía nada. Revise que esté encendido y que tenga activado MIDI por USB, no solo audio.']
          : [false, 'Teclado abierto. Toque una tecla para comprobarlo.'];
  return (
    <div className={`diagnostico ${bien ? 'bien' : ''}`} data-prueba="diagnostico">
      <p role="status">{texto}</p>
      {filtrada && <button type="button" className="ancho" onClick={() => consola.configurar({ canales: null, desde: 0, hasta: 127 })}>Escuchar todo</button>}
    </div>
  );
}
const TECLAS = Array.from({ length: 128 }, (_, n) => <option key={n} value={n}>{nombreMidi(n)}</option>);

const esLocal = (h: string) => /^(localhost|127\.|\[::1\]|0\.0\.0\.0)/.test(h);
/** Dirección que los teléfonos puedan abrir. Nunca localhost. */
function direccionValida(texto: string): string | null {
  try {
    const u = new URL(/^https?:\/\//.test(texto) ? texto : `https://${texto}`);
    return esLocal(u.hostname) ? null : u.origin;
  } catch {
    return null;
  }
}

function PanelSala({ alExpulsar }: { alExpulsar: () => void }) {
  const c = useVista(consola);
  const [sala, v] = useSala();
  const [visible, mostrar] = useState(true);
  const [clave, ponerClave] = useState('');
  const [direccion, ponerDireccion] = useState<string>(() => (esLocal(location.hostname) ? leer('direccion', '') : location.origin));
  const [qr, ponerQr] = useState('');
  const [copiado, ponerCopiado] = useState(false);
  const base = direccionValida(direccion);
  const id = consola.sala ? leer<{ sala: string } | null>('sala', null)?.sala : null;
  const enlace = v?.acceso && base && id ? `${base}/s#${id}.${v.acceso.invitado}` : null;

  useEffect(() => {
    if (!enlace) return ponerQr('');
    void QRCode.toDataURL(enlace, { width: 640, margin: 2, errorCorrectionLevel: 'M' }).then(ponerQr);
  }, [enlace]);

  if (!v || v.conexion === 'terminada') {
    const pideClave = c.errorSala === 'clave_requerida' || c.errorSala === 'clave_incorrecta';
    return (
      <details open className="panel">
        <summary>Sala</summary>
        {v?.conexion === 'terminada' && <p className="nota">La sala anterior terminó.</p>}
        {pideClave && <label className="campo">Clave para crear salas<input type="password" value={clave} onChange={(e) => ponerClave(e.target.value)} autoComplete="current-password" /></label>}
        {c.errorSala && c.errorSala !== 'clave_requerida' && (
          <p className="error" role="alert">
            {{ clave_incorrecta: 'La clave no es correcta.', sin_red: 'No hay internet. El análisis local sigue funcionando.', demasiadas_salas: 'Se crearon demasiadas salas desde esta red. Espere diez minutos.', demasiados_intentos: 'Demasiados intentos. Espere diez minutos.' }[c.errorSala] ?? 'No se pudo crear la sala. Intente de nuevo.'}
          </p>
        )}
        <button type="button" className="principal ancho" disabled={c.creando} onClick={() => { consola.olvidarSala(); void consola.crearSala(clave || undefined); }}>{c.creando ? 'Creando' : 'Crear sala'}</button>
      </details>
    );
  }
  return (
    <details open className="panel">
      <summary>Sala: invitar músicos</summary>
      {esLocal(location.hostname) && (
        <label className="campo">Dirección que abrirán los teléfonos
          <input value={direccion} placeholder="http://192.168.1.20:8787" onChange={(e) => { ponerDireccion(e.target.value.trim()); guardar('direccion', e.target.value.trim()); }} />
          {!base && <span className="error">Un teléfono no puede abrir localhost. Escriba la dirección de esta computadora en la red (vea la guía) o publique el sitio.</span>}
        </label>
      )}
      {visible && enlace && qr && <img className="qr" src={qr} alt="QR de invitación para los músicos" />}
      {visible && v.acceso && (
        <p className="codigo">Código <strong data-prueba="codigo">{v.acceso.codigo.slice(0, 3)} {v.acceso.codigo.slice(3)}</strong>
          <span className="nota">Sirve hasta las {new Date(v.acceso.codigoVence).toLocaleTimeString('es', { hour: 'numeric', minute: '2-digit' })}</span>
        </p>
      )}
      {v.instrumentos.length > 0 && <p className="banda" data-prueba="banda">En la sala: {contar(v.instrumentos)}</p>}
      <div className="fila">
        <button type="button" onClick={() => mostrar(!visible)}>{visible ? 'Ocultar QR' : 'Mostrar QR'}</button>
        {enlace && <button type="button" data-enlace={enlace} onClick={() => void navigator.clipboard.writeText(enlace).then(() => { ponerCopiado(true); setTimeout(() => ponerCopiado(false), 1500); })}>{copiado ? 'Copiado' : 'Copiar enlace'}</button>}
        <button type="button" onClick={() => sala!.renovar(false)}>Renovar acceso</button>
        <button type="button" onClick={alExpulsar}>Renovar y sacar a todos</button>
      </div>
    </details>
  );
}

/** «Bajo, Trompeta (2)». */
function contar(lista: Instrumento[]): string {
  const n = new Map<Instrumento, number>();
  for (const i of lista) n.set(i, (n.get(i) ?? 0) + 1);
  return [...n].map(([i, c]) => NOMBRE_INSTRUMENTO[i] + (c > 1 ? ` (${c})` : '')).join(', ');
}

const EJEMPLOS: [string, number[][], number][] = [
  ['Una nota: Re', [[62]], 1500],
  ['Do con bajo en Mi', [[40, 55, 60, 64]], 2000],
  ['Do mayor: C F G7 C', [[36, 55, 60, 64], [41, 57, 60, 65], [43, 55, 59, 65], [36, 55, 60, 64]], 1200],
  ['De Do a Re mayor', [
    [36, 55, 60, 64], [41, 57, 60, 65], [43, 55, 59, 65], [36, 55, 60, 64], [41, 57, 60, 65], [43, 55, 59, 65], [36, 55, 60, 64],
    [45, 57, 61, 67], [38, 57, 62, 66], [43, 55, 59, 62], [45, 57, 61, 67], [38, 57, 62, 66], [43, 55, 59, 62], [45, 57, 61, 67], [38, 57, 62, 66],
  ], 1100],
];
function PanelPrueba() {
  const { prueba } = useVista(consola);
  return (
    <details className="panel">
      <summary>Probar sin teclado</summary>
      <p className="nota">Envía mensajes MIDI simulados al mismo motor. Los músicos verán la etiqueta «Prueba». Al tocar una tecla real se apaga solo.</p>
      <button type="button" aria-pressed={prueba} onClick={() => consola.probar(!prueba)}>{prueba ? 'Salir del modo Prueba' : 'Activar modo Prueba'}</button>
      {prueba && <div className="fila">{EJEMPLOS.map(([t, b, ms]) => <button key={t} type="button" onClick={() => consola.tocarPrueba(b, ms)}>{t}</button>)}</div>}
    </details>
  );
}

function Corregir({ abierto, actual, notacion, alCerrar }: { abierto: boolean; actual: Tonalidad | null; notacion: Gustos['notacion']; alCerrar: () => void }) {
  const [modo, ponerModo] = useState<Modo | 'sin'>('mayor');
  useEffect(() => {
    if (abierto) ponerModo(actual ? (actual.modo ?? 'sin') : 'mayor');
  }, [abierto]);
  const m = modo === 'sin' ? null : modo;
  return (
    <Dialogo titulo="Corregir la tonalidad" abierto={abierto} alCerrar={alCerrar}>
      <Opciones nombre="Modo" valor={modo} alElegir={ponerModo} opciones={[['mayor', 'Mayor'], ['menor', 'Menor'], ['sin', 'Solo la tónica']]} />
      <div className="tonicas">
        {Array.from({ length: 12 }, (_, tonica) => (
          <button key={tonica} type="button" className={actual?.tonica === tonica && actual.modo === m ? 'elegida' : ''} onClick={() => { consola.fijar({ tonica, modo: m }); alCerrar(); }}>
            <Mus>{textoTonalidad({ tonica, modo: m }, notacion === 'cifrado' ? 'cifrado' : 'latina', 'auto').split(' ')[0]!}</Mus>
          </button>
        ))}
      </div>
      <p className="nota">Quedará fija hasta que pulse «Volver a automático». Los acordes se siguen detectando.</p>
    </Dialogo>
  );
}
