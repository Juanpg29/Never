// Convierte notación breve entre ~ ~ a HTML accesible. Ej.: ~\frac{x^2}{3}~
const SIMBOLOS = { pi: 'π', le: '≤', ge: '≥', cdot: '·', times: '×', approx: '≈', div: '÷', tan: 'tan', ne: '≠', suma: '∑', deg: '°', to: '→' };

function grupo(s, i) {
  if (s[i] !== '{') return [s[i], i + 1];
  let n = 1, j = i + 1;
  while (n && j < s.length) { if (s[j] === '{') n++; if (s[j] === '}') n--; j++; }
  if (n) throw new Error('Llave sin cerrar: ' + s);
  return [s.slice(i + 1, j - 1), j];
}

export function formula(s) {
  let out = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const nombre = /^[a-z]+/.exec(s.slice(i + 1))[0];
      i += 1 + nombre.length;
      if (nombre === 'frac') {
        const [a, j] = grupo(s, i), [b, k] = grupo(s, j); i = k;
        out += `<span class="fr"><span>${formula(a)}</span><span class="vh"> entre </span><span>${formula(b)}</span></span>`;
      } else if (nombre === 'sqrt') {
        const [a, j] = grupo(s, i); i = j;
        out += `<span class="rz"><span aria-hidden="true">√</span><span class="vh">raíz cuadrada de </span><span>${formula(a)}</span></span>`;
      } else if (nombre === 'text') {
        const [a, j] = grupo(s, i); i = j; out += a;
      } else if (SIMBOLOS[nombre]) out += SIMBOLOS[nombre];
      else throw new Error('Símbolo desconocido: ' + nombre);
    } else if (c === '^' || c === '_') {
      const [a, j] = grupo(s, i + 1); i = j;
      out += c === '^' ? `<sup>${formula(a)}</sup>` : `<sub>${formula(a)}</sub>`;
    } else {
      out += c === '-' ? '−' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : /[a-zA-Z]/.test(c) ? `<i>${c}</i>` : c;
      i++;
    }
  }
  return out;
}

export function mat(t) {
  if ((t.split('~').length - 1) % 2) throw new Error('Falta un ~ en: ' + t);
  return t.replace(/~([^~]+)~/g, (_, s) => `<span class="m${s.length < 24 ? ' nw' : ''}">${formula(s)}</span>`);
}
