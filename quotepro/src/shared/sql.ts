/** Separa sentencias: cada una termina en ';' al final de línea, salvo dentro de un TRIGGER, que termina en 'END;'. */
export function statements(sql: string) {
  const out: string[] = []; let cur = ''
  for (const l of sql.split('\n')) {
    if (!l.trim() || l.trimStart().startsWith('--')) continue
    cur += (cur && '\n') + l
    if (l.trimEnd().endsWith(';') && (!/^CREATE TRIGGER/.test(cur) || /\bEND;$/.test(l.trimEnd()))) { out.push(cur); cur = '' }
  }
  return cur ? [...out, cur] : out
}
