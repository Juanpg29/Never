import { DurableObject } from 'cloudflare:workers';

interface Destino {
  sala: string;
  invitado: string;
  vence: number;
}

/** Un objeto por código corto: lo traduce a una sala mientras no caduque. */
export class Codigo extends DurableObject<Env> {
  async reclamar(d: Destino): Promise<boolean> {
    const previo = await this.ctx.storage.get<Destino>('d');
    if (previo && previo.vence > Date.now() && previo.sala !== d.sala) return false;
    await this.ctx.storage.put('d', d);
    await this.ctx.storage.setAlarm(d.vence);
    return true;
  }
  async resolver(): Promise<{ sala: string; invitado: string } | null> {
    const d = await this.ctx.storage.get<Destino>('d');
    return d && d.vence > Date.now() ? { sala: d.sala, invitado: d.invitado } : null;
  }
  async soltar(sala: string): Promise<void> {
    if ((await this.ctx.storage.get<Destino>('d'))?.sala === sala) await this.borrar();
  }
  override async alarm(): Promise<void> {
    await this.borrar();
  }
  private async borrar(): Promise<void> {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
}

const VENTANA_MS = 10 * 60_000;
export const LIMITES = {
  /** Fallos de código por red en 10 min. Los aciertos no cuentan: toda la banda comparte el wifi. */
  fallos: 15,
  salas: 20,
} as const;

/** Un objeto por dirección de red (guardada solo como huella): frena intentos de adivinar. */
export class Portero extends DurableObject<Env> {
  async permite(que: keyof typeof LIMITES): Promise<boolean> {
    return (await this.recientes(que)).length < LIMITES[que];
  }
  async anotar(que: keyof typeof LIMITES): Promise<void> {
    await this.ctx.storage.put(que, [...(await this.recientes(que)), Date.now()]);
    await this.ctx.storage.setAlarm(Date.now() + VENTANA_MS);
  }
  private async recientes(que: string): Promise<number[]> {
    return ((await this.ctx.storage.get<number[]>(que)) ?? []).filter((t) => Date.now() - t < VENTANA_MS);
  }
  override async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}
