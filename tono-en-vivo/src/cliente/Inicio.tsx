import { useState } from 'react';
import { LARGO_CODIGO, limpiarCodigo } from '../compartido/protocolo';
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
    <main className="inicio">
      <h1>Tono en Vivo</h1>
      <p>El pianista toca. La banda ve el tono, el acorde y el bajo.</p>
      <form onSubmit={(e) => void entrar(e)}>
        <label htmlFor="codigo">Código de la sala</label>
        <input id="codigo" value={codigo} onChange={(e) => poner(limpiarCodigo(e.target.value))} autoComplete="off" autoCapitalize="characters" spellCheck={false}
          inputMode="text" maxLength={12} aria-describedby={error ? 'error-codigo' : undefined} />
        {error && <p id="error-codigo" className="error" role="alert">{error}</p>}
        <button type="submit" className="principal" disabled={ocupado}>{ocupado ? 'Entrando' : 'Entrar a la sala'}</button>
      </form>
      <a className="boton" href="/lider">Soy el pianista: dirigir</a>
    </main>
  );
}
