// Evaluador independiente de la notación ~...~: devuelve un número o NaN si falta una variable.
export function evaluar(s, env = {}) {
  let i = 0;
  const esp = () => { while (s[i] === ' ') i++; };
  const llave = () => { if (s[i] !== '{') return s[i++]; let n = 1, a = ++i; while (n) { if (s[i] === '{') n++; if (s[i] === '}') n--; i++; } return s.slice(a, i - 1); };
  const sub = t => evaluar(t, env);
  function base() {
    esp(); const c = s[i]; let v;
    if (/[\d.]/.test(c)) { const m = /^\d*\.?\d+/.exec(s.slice(i))[0]; i += m.length; v = Number(m); }
    else if (c === '(' || c === '|') { const fin = c === '(' ? ')' : '|'; i++; v = suma(); esp(); if (s[i++] !== fin) throw new Error('paréntesis: ' + s); if (c === '|') v = Math.abs(v); }
    else if (s.startsWith('\\frac', i)) { i += 5; const a = sub(llave()); v = a / sub(llave()); }
    else if (s.startsWith('\\sqrt', i)) { i += 5; v = Math.sqrt(sub(llave())); }
    else if (s.startsWith('\\pi', i)) { i += 3; v = Math.PI; }
    else if (/[a-z]/i.test(c)) { i++; v = c in env ? env[c] : NaN; }
    else throw new Error(`no entiendo «${c}» en ${s}`);
    if (s[i] === '^') { i++; v = v ** sub(llave()); }
    return v;
  }
  const inicia = () => { esp(); return i < s.length && (/[\d.(a-z]/i.test(s[i]) || /^\\(frac|sqrt|pi)/.test(s.slice(i))); };
  function prod() {
    esp(); if (s[i] === '-') { i++; return -prod(); }
    let v = base();
    for (;;) { esp(); if (s.startsWith('\\cdot', i)) { i += 5; v *= signo(); } else if (s.startsWith('\\times', i)) { i += 6; v *= signo(); } else if (s.startsWith('\\div', i)) { i += 4; v /= signo(); } else if (inicia()) v *= base(); else return v; }
  }
  function signo() { esp(); if (s[i] === '-') { i++; return -base(); } return base(); }
  function suma() { let v = prod(); for (;;) { esp(); if (s[i] === '+') { i++; v += prod(); } else if (s[i] === '-') { i++; v -= prod(); } else return v; } }
  const v = suma(); esp(); if (i < s.length) throw new Error('sobra: ' + s.slice(i) + ' en ' + s);
  return v;
}
