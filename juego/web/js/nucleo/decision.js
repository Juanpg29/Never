// Utility AI: cada acción recibe una puntuación según lo que el personaje sabe y cómo está su cuerpo.
export function decidir(c) {
  const p = {};
  const peligro = c.blancoVisible ? 1 : c.memoria < 6 ? 0.55 : 0;
  const herido = 1 - c.vitalidad;
  p.objetivo = 0.3 + (c.orden ? 0.25 : 0);
  if (c.sonido != null) p.investigar = 0.42 + 0.2 * (1 - Math.min(1, c.sonido / 30)) - 0.3 * herido;
  if (c.memoria < 14 && !c.blancoVisible) p.buscar = 0.5 - 0.35 * herido - 0.02 * c.memoria;
  if (c.blancoVisible && c.cargador > 0) p.atacar = 0.72 - 0.4 * herido + (c.blancoDist < 8 ? 0.2 : 0);
  if (c.cargador === 0 && c.reserva > 0) p.recargar = 0.8 - (c.blancoVisible && !c.cubierto ? 0.25 : 0);
  else if (c.cargador < c.capacidad * 0.4 && c.reserva > 0 && !peligro) p.recargar = 0.6;
  p.cubrirse = peligro * (0.3 + 0.6 * herido + (c.bajoFuego ? 0.25 : 0) + (c.cargador === 0 ? 0.4 : 0)) * (c.cubierto ? 0.45 : 1);
  if (c.caidoDist != null && c.manos > 0) p.asistir = 0.92 - c.caidoDist * 0.007 - (c.blancoVisible ? 0.32 : 0) - 0.25 * herido;
  if (c.botiquines > 0 && herido > 0.35 && c.manos > 0) p.curarse = 0.45 + 0.5 * herido - (c.blancoVisible ? 0.5 : 0);
  if (c.cargador === 0 && c.reserva === 0) p.pedirMunicion = 0.7;
  if (c.actual in p) p[c.actual] += 0.08; // inercia: evita cambiar de idea cada instante
  let accion = 'objetivo';
  for (const k in p) if (p[k] > p[accion]) accion = k;
  return { accion, puntajes: p };
}
