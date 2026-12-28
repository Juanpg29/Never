import { useEffect, useState } from 'react';
import { estadoVacio, type EstadoMusical } from '../compartido/estado';
import { AJUSTES_MOTOR, Motor } from '../motor/motor';
import type { NotaSonando } from '../motor/notas';
import { leerMidi } from '../motor/midi';
import { GUSTOS, Lectura } from './Lectura';
import { Piano } from './Piano';
import { RelojNavegador } from './reloj';

/** Sol, Re con bajo en Fa♯, Mi menor, Do: lo que se oye en cualquier domingo. */
const VUELTA = [[43, 62, 67, 71], [42, 57, 62, 69], [40, 59, 64, 67], [48, 60, 64, 67], [43, 62, 67, 71], [47, 62, 67, 74], [48, 60, 64, 67], [50, 60, 66, 69]];
const COMPAS = 1900;

/** No es un video: el mismo motor de la consola recibe notas simuladas. */
export function Demo() {
  const [v, poner] = useState<{ e: EstadoMusical; sonando: NotaSonando[] }>({ e: estadoVacio('prueba', 'conectado'), sonando: [] });
  useEffect(() => {
    const reloj = new RelojNavegador();
    const motor: Motor = new Motor(reloj, AJUSTES_MOTOR, (e) => poner({ e, sonando: motor.monitor().sonando }));
    const enviar = (notas: number[], abajo: boolean) => notas.forEach((n) => motor.midi(leerMidi([abajo ? 0x90 : 0x80, n, abajo ? 80 : 0], 'demo')!));
    const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    let parar = () => {};
    const paso = () => {
      const notas = VUELTA[i++ % VUELTA.length]!;
      enviar(notas, true);
      if (quieto) return;
      parar = reloj.en(COMPAS - 80, () => {
        enviar(notas, false);
        parar = reloj.en(80, paso);
      });
    };
    parar = reloj.en(300, paso);
    return () => parar();
  }, []);
  return (
    <figure className="demo" aria-label="Demostración: lo que toca el pianista y lo que lee la banda">
      <div className="demo-lectura"><Lectura e={v.e} g={GUSTOS} atenuada={false} aviso={null} /></div>
      <Piano sonando={v.sonando} pedal={false} tocable={false} alTocar={() => {}} />
      <figcaption>Demostración con el mismo motor que usa la consola.</figcaption>
    </figure>
  );
}
