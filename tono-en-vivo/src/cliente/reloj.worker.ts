/** Chrome frena los temporizadores de pestañas ocultas hasta 1 por minuto. En un Worker siguen puntuales. */
const activos = new Map<number, ReturnType<typeof setTimeout>>();
self.onmessage = (e: MessageEvent<{ id: number; ms?: number }>) => {
  const { id, ms } = e.data;
  if (ms === undefined) {
    clearTimeout(activos.get(id));
    activos.delete(id);
    return;
  }
  activos.set(id, setTimeout(() => {
    activos.delete(id);
    self.postMessage(id);
  }, ms));
};
