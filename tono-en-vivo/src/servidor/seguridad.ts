export function aleatorio(bytes: number): string {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

export function codigoAleatorio(alfabeto: string, largo: number): string {
  // Se descartan los valores que sesgarían el módulo.
  const tope = 256 - (256 % alfabeto.length);
  let s = '';
  while (s.length < largo) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < tope && s.length < largo) s += alfabeto[b % alfabeto.length];
  }
  return s;
}

export async function huella(texto: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compara huellas en tiempo constante. */
export async function coincide(texto: string, esperada: string): Promise<boolean> {
  const cod = new TextEncoder();
  const a = cod.encode(await huella(texto));
  const b = cod.encode(esperada);
  return a.byteLength === b.byteLength && crypto.subtle.timingSafeEqual(a, b);
}
