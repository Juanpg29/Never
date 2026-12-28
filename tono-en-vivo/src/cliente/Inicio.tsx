import { useState } from 'react';
import { LARGO_CODIGO, limpiarCodigo } from '../compartido/protocolo';
import { Demo } from './Demo';
import { pedir } from './red';

const ERRORES: Record<string, string> = {
  codigo: 'Ese código no existe o ya caducó. Revíselo con el líder.',
  demasiados_intentos: 'Demasiados intentos fallidos desde esta red. Espere diez minutos o escanee el QR.',
  sin_red: 'No hay conexión. Revise el wifi o los datos del teléfono.',
};

export function Inicio() {
  const [codigo, poner] = useState('');
  const [error, ponerError] = useState<string | null>(null);
  const [ocupado, ponerOcupado] = useState(false);

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (codigo.length !== LARGO_CODIGO) return ponerError(`El código tiene ${LARGO_CODIGO} letras o números.`);
    ponerOcupado(true);
    ponerError(null);
    const r = await pedir<{ sala: string; invitado: string }>('/api/entrar', { codigo });
    ponerOcupado(false);
    if (r.ok) location.assign(`/s#${r.datos.sala}.${r.datos.invitado}`);
    else ponerError(ERRORES[r.error] ?? 'El servidor no respondió bien. Intente de nuevo.');
  };

  return (
    <div className="portada">
      <header className="barra">
        <img src="/icono.svg" alt="" width="36" height="36" />
        <strong>Tono en Vivo</strong>
        <span className="hueco" />
        <a className="boton" href="/lider">Soy el pianista</a>
      </header>
      <main>
        <section className="entrada">
          <h1>Toque libre.<br />La banda lo sigue.</h1>
          <p>Conecte su teclado y cada músico lee en su celular el tono, el acorde y el bajo que suenan en ese momento.</p>
          <form onSubmit={(e) => void entrar(e)}>
            <label htmlFor="codigo">Código de la sala</label>
            <div className="entrar">
              <input id="codigo" value={codigo} onChange={(e) => poner(limpiarCodigo(e.target.value))} autoComplete="off" autoCapitalize="characters" spellCheck={false}
                inputMode="text" maxLength={12} aria-describedby={error ? 'error-codigo' : undefined} />
              <button type="submit" className="principal" disabled={ocupado}>{ocupado ? 'Entrando' : 'Entrar a la sala'}</button>
            </div>
            {error && <p id="error-codigo" className="error" role="alert">{error}</p>}
          </form>
          <p className="nota">Los músicos no instalan nada ni crean cuenta. También pueden escanear el QR del pianista.</p>
        </section>
        <Demo />
        <dl className="razones">
          <div><dt>Sin partitura previa</dt><dd>Lee lo que usted toca, aunque lo esté improvisando. También los cambios de tono.</dd></div>
          <div><dt>Cada uno en su idioma</dt><dd>Do Re Mi, C D E o números. Transpuesto para Si♭, Mi♭ o guitarra con cejilla.</dd></div>
          <div><dt>Señales sin levantar la mano</dt><dd>Coro, puente, otra vez, suave: un toque y toda la banda lo ve.</dd></div>
          <div><dt>Partitura al instante</dt><dd>Grabe con el metrónomo y todos la leen, con sus acordes y para su instrumento.</dd></div>
        </dl>
      </main>
    </div>
  );
}
