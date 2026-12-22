import { DatabaseSync } from 'node:sqlite';
import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { cargarClave, crearCifrador } from './cifrado.js';

const ESQUEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY, correo TEXT UNIQUE NOT NULL, nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('psicologo','recepcion')),
  admin INTEGER NOT NULL DEFAULT 0, activo INTEGER NOT NULL DEFAULT 1,
  contrasena TEXT NOT NULL, creado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sesiones (
  huella TEXT PRIMARY KEY, usuario TEXT NOT NULL REFERENCES usuarios(id),
  creada INTEGER NOT NULL, uso INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS pacientes (
  id TEXT PRIMARY KEY, psicologo TEXT NOT NULL REFERENCES usuarios(id),
  contacto BLOB NOT NULL, clinico BLOB NOT NULL,
  consiente INTEGER NOT NULL DEFAULT 0, archivado INTEGER NOT NULL DEFAULT 0, creado TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS notas (
  id TEXT PRIMARY KEY, paciente TEXT NOT NULL REFERENCES pacientes(id),
  autor TEXT NOT NULL REFERENCES usuarios(id), fecha TEXT NOT NULL,
  contenido BLOB NOT NULL, creado TEXT NOT NULL, editado TEXT
);
CREATE INDEX IF NOT EXISTS notas_paciente ON notas(paciente, fecha);
CREATE TABLE IF NOT EXISTS notas_versiones (
  nota TEXT NOT NULL REFERENCES notas(id), fecha TEXT NOT NULL, contenido BLOB NOT NULL,
  usuario TEXT NOT NULL, reemplazada TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS diagnosticos (
  id TEXT PRIMARY KEY, paciente TEXT NOT NULL REFERENCES pacientes(id),
  autor TEXT NOT NULL REFERENCES usuarios(id),
  estado TEXT NOT NULL CHECK (estado IN ('confirmado','descartado','retirado')),
  sugerido INTEGER NOT NULL DEFAULT 0, contenido BLOB NOT NULL, creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS diag_paciente ON diagnosticos(paciente);
CREATE TABLE IF NOT EXISTS citas (
  id TEXT PRIMARY KEY, paciente TEXT NOT NULL REFERENCES pacientes(id),
  psicologo TEXT NOT NULL REFERENCES usuarios(id),
  inicio TEXT NOT NULL, fin TEXT NOT NULL,
  modalidad TEXT NOT NULL CHECK (modalidad IN ('presencial','virtual')),
  estado TEXT NOT NULL CHECK (estado IN ('programada','confirmada','asistio','no_asistio','cancelada')),
  creado TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS citas_inicio ON citas(psicologo, inicio);
CREATE TABLE IF NOT EXISTS biblioteca (
  codigo TEXT NOT NULL, url TEXT NOT NULL, fuente TEXT NOT NULL, titulo TEXT NOT NULL,
  resumen TEXT NOT NULL, huella TEXT NOT NULL, visto TEXT NOT NULL, cambiado TEXT NOT NULL,
  PRIMARY KEY (codigo, url)
);
CREATE TABLE IF NOT EXISTS propuestas (
  id TEXT PRIMARY KEY, codigo TEXT NOT NULL, frase TEXT NOT NULL, fuente TEXT NOT NULL, url TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('pendiente','aprobada','rechazada')),
  creado TEXT NOT NULL, usuario TEXT, decidido TEXT, busqueda TEXT, UNIQUE (codigo, frase)
);
CREATE TABLE IF NOT EXISTS lecturas (
  momento TEXT NOT NULL, bien INTEGER NOT NULL, errores INTEGER NOT NULL,
  nuevos INTEGER NOT NULL, propuestas INTEGER NOT NULL, error TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS documentos (
  id TEXT PRIMARY KEY, clase TEXT NOT NULL, paciente TEXT REFERENCES pacientes(id),
  psicologo TEXT REFERENCES usuarios(id), contenido BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS doc_psicologo ON documentos(clase, psicologo);
CREATE INDEX IF NOT EXISTS doc_paciente ON documentos(paciente, clase);
CREATE TABLE IF NOT EXISTS auditoria (
  n INTEGER PRIMARY KEY AUTOINCREMENT, momento TEXT NOT NULL,
  usuario TEXT, accion TEXT NOT NULL, objeto TEXT
);
CREATE TRIGGER IF NOT EXISTS auditoria_fija BEFORE UPDATE ON auditoria
  BEGIN SELECT RAISE(ABORT, 'La auditoría no se modifica'); END;
CREATE TRIGGER IF NOT EXISTS auditoria_fija2 BEFORE DELETE ON auditoria
  BEGIN SELECT RAISE(ABORT, 'La auditoría no se borra'); END;
`;

export function abrirBase(dir) {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const ruta = join(dir, 'expedientes.db');
  const cifrador = crearCifrador(cargarClave(dir, { hayDatos: existsSync(ruta) }));
  const db = new DatabaseSync(ruta);
  db.exec(ESQUEMA);
  // Permiso aparte para que Alba (un servicio externo) lea el expediente. Apagado en todos los existentes.
  if (!db.prepare('PRAGMA table_info(pacientes)').all().some((c) => c.name === 'ia')) db.exec('ALTER TABLE pacientes ADD COLUMN ia INTEGER NOT NULL DEFAULT 0');
  const cache = new Map();
  const q = (sql) => {
    if (!cache.has(sql)) cache.set(sql, db.prepare(sql));
    return cache.get(sql);
  };
  let nivel = 0;
  // Se puede anidar: por dentro usa puntos de retorno.
  function transaccion(fn) {
    const n = nivel; db.exec(n ? `SAVEPOINT n${n}` : 'BEGIN IMMEDIATE'); nivel++;
    try { const r = fn(); db.exec(n ? `RELEASE n${n}` : 'COMMIT'); return r; } catch (e) { db.exec(n ? `ROLLBACK TO n${n}; RELEASE n${n}` : 'ROLLBACK'); throw e; } finally { nivel = n; }
  }
  // Seguimiento, cuentas y Alba guardan documentos cifrados enteros; fuera del cifrado solo queda a quién pertenecen.
  const abrirDoc = (f) => f && cifrador.descifrar(f.contenido, `doc:${f.clase}:${f.id}`);
  const docs = {
    uno: (id) => abrirDoc(q('SELECT * FROM documentos WHERE id = ?').get(id)),
    lista(clase, { paciente, psicologo } = {}) {
      const p = [clase, ...(paciente ? [paciente] : []), ...(psicologo ? [psicologo] : [])];
      return q(`SELECT * FROM documentos WHERE clase = ?${paciente ? ' AND paciente = ?' : ''}${psicologo ? ' AND psicologo = ?' : ''} ORDER BY rowid`).all(...p).map(abrirDoc);
    },
    poner: (d) => q('INSERT INTO documentos VALUES (?,?,?,?,?) ON CONFLICT (id) DO UPDATE SET contenido = excluded.contenido').run(d.id, d.clase, d.paciente ?? null, d.psicologo ?? null, cifrador.cifrar(d, `doc:${d.clase}:${d.id}`)),
    quitar: (id) => q('DELETE FROM documentos WHERE id = ?').run(id),
  };
  return {
    ...cifrador,
    uno: (sql, ...p) => q(sql).get(...p),
    todos: (sql, ...p) => q(sql).all(...p),
    ejecutar: (sql, ...p) => q(sql).run(...p),
    transaccion, docs,
    cerrar: () => db.close(),
  };
}
