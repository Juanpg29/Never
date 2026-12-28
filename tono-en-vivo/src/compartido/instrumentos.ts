export const INSTRUMENTOS = [
  'teclado', 'guitarra', 'cejilla', 'bajo', 'voz', 'bateria', 'trompeta', 'saxo_alto', 'saxo_tenor', 'saxo_baritono', 'clarinete', 'flauta', 'violin', 'trombon', 'violonchelo', 'otro',
] as const;
export type Instrumento = (typeof INSTRUMENTOS)[number];
export const NOMBRE_INSTRUMENTO: Record<Instrumento, string> = {
  teclado: 'Teclado', guitarra: 'Guitarra', cejilla: 'Guitarra con cejilla', bajo: 'Bajo', voz: 'Voz', bateria: 'Batería o percusión', trompeta: 'Trompeta',
  saxo_alto: 'Saxo alto', saxo_tenor: 'Saxo tenor', saxo_baritono: 'Saxo barítono', clarinete: 'Clarinete', flauta: 'Flauta', violin: 'Violín', trombon: 'Trombón', violonchelo: 'Violonchelo', otro: 'Otro',
};
