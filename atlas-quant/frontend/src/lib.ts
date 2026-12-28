import { useCallback, useEffect, useRef, useState } from "react";

export type Any = any; // eslint-disable-line
export class ApiError extends Error { constructor(public status: number, m: string) { super(m); } }

export async function api<T = Any>(path: string, init: { method?: string; body?: unknown; form?: FormData; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { "X-Atlas": "1" };
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  let r: Response;
  try {
    r = await fetch("/api" + path, { method: init.method ?? (init.body !== undefined || init.form ? "POST" : "GET"), headers, body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined), signal: init.signal });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "No hay conexión con el servidor de ATLAS.");
  }
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && !path.startsWith("/login")) window.dispatchEvent(new Event("atlas:logout"));
    throw new ApiError(r.status, j?.detail ?? `El servidor respondió ${r.status}.`);
  }
  return j as T;
}

export function useGet<T = Any>(path: string | null, every = 0) {
  const [s, set] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: !!path });
  const [n, bump] = useState(0);
  useEffect(() => {
    if (!path) { set({ loading: false }); return; }
    const c = new AbortController();
    set((p) => ({ ...p, loading: true }));
    api<T>(path, { signal: c.signal }).then((data) => set({ data, loading: false })).catch((e) => { if (e.name !== "AbortError") set({ error: e.message, loading: false }); });
    return () => c.abort();
  }, [path, n]);
  useEffect(() => { if (!every || !path) return; const t = setInterval(() => { if (!document.hidden) bump((x) => x + 1); }, every); return () => clearInterval(t); }, [every, path]);
  return { ...s, reload: useCallback(() => bump((x) => x + 1), []) };
}

/** Lanza una herramienta y espera el resultado; los trabajos largos informan progreso. */
export async function runTool(name: string, args: object, progress?: (p: number) => void, signal?: AbortSignal): Promise<Any> {
  const r = await api(`/run/${name}`, { body: args, signal });
  if (!r.job_id) return r.result;
  for (let wait = 150; ; wait = Math.min(wait * 1.3, 1200)) {
    await new Promise((f) => setTimeout(f, wait));
    const j = await api(`/jobs/${r.job_id}`, { signal });
    progress?.(j.progress ?? 0);
    if (j.status === "terminado") { const run = await api(`/runs/${j.run_id}`, { signal }); return { ...run.result, run_id: run.id }; }
    if (j.status === "fallido" || j.status === "interrumpido") throw new ApiError(422, j.error ?? "El trabajo falló.");
  }
}

export function useTool(name: string) {
  const [s, set] = useState<{ data?: Any; error?: string; busy: boolean; progress: number }>({ busy: false, progress: 0 });
  const c = useRef<AbortController>(null);
  useEffect(() => () => c.current?.abort(), []);
  const run = useCallback(async (args: object) => {
    c.current?.abort();
    const a = (c.current = new AbortController());
    set((p) => ({ data: p.data, busy: true, progress: 0 }));
    try {
      const data = await runTool(name, args, (progress) => set((p) => ({ ...p, progress })), a.signal);
      set({ data, busy: false, progress: 1 });
    } catch (e) { if ((e as Error).name !== "AbortError") set((p) => ({ data: p.data, busy: false, progress: 0, error: (e as Error).message })); }
  }, [name]);
  return { ...s, run, setData: (data: Any) => set({ data, busy: false, progress: 1 }) };
}

// --- Formato --------------------------------------------------------------------------------------
const nf = (d: number, o = {}) => new Intl.NumberFormat("es-US", { minimumFractionDigits: d, maximumFractionDigits: d, ...o });
export const num = (v: Any, d = 2) => (v == null || !isFinite(v) ? "–" : nf(d).format(v).replace("-", "−"));
export const pct = (v: Any, d = 1, sign = false) => (v == null ? "–" : (sign && v > 0 ? "+" : "") + num(v * 100, d) + "%");
export const usd = (v: Any, d = 2, sign = false) => (v == null ? "–" : (v < 0 ? "−" : sign && v > 0 ? "+" : "") + "$" + nf(d).format(Math.abs(v)));
export const sig = (v: Any, n = 4) => (v == null ? "–" : Number.isInteger(v) && Math.abs(v) < 1e10 ? num(v, 0) : v !== 0 && (Math.abs(v) < 1e-3 || Math.abs(v) >= 1e10) ? v.toExponential(2).replace("-", "−") : num(v, Math.max(0, Math.min(6, n - 1 - Math.floor(Math.log10(Math.abs(v) || 1))))));
export const pval = (v: Any) => (v == null ? "–" : v < 0.001 ? "< 0.001" : num(v, 3));
export function fmt(v: Any, f = "num"): string {
  if (v == null) return "–";
  if (typeof v !== "number") return String(v);
  switch (f) {
    case "int": return num(v, 0); case "num4": return num(v, 4); case "num6": return num(v, 6); case "price": return sig(v, 6);
    case "pct": return pct(v); case "pct2": return pct(v, 2); case "p": return pval(v); case "sci": return v.toExponential(1); case "r": return num(v) + "R"; case "usd": return usd(v, 0);
    default: return sig(v, 4);
  }
}
export const date = (t: Any) => (t == null ? "–" : new Date(t * 1000).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }));
export const when = (t: Any) => (t == null ? "–" : new Date(t * 1000).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }));
export function ago(t: Any): string {
  if (t == null) return "nunca";
  const s = Date.now() / 1000 - t;
  return s < 90 ? "ahora" : s < 5400 ? `hace ${Math.round(s / 60)} min` : s < 129600 ? `hace ${Math.round(s / 3600)} h` : `hace ${Math.round(s / 86400)} días`;
}
export function save(name: string, text: string, type = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export function useSize<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const r = useRef<T>(null), [w, set] = useState(0);
  useEffect(() => { if (!r.current) return; const o = new ResizeObserver((e) => set(Math.floor(e[0].contentRect.width))); o.observe(r.current); return () => o.disconnect(); }, []);
  return [r, w];
}
export function useTheme(): string {
  const [t, set] = useState(document.documentElement.dataset.theme!);
  useEffect(() => { const f = () => set(document.documentElement.dataset.theme!); window.addEventListener("atlas:theme", f); return () => window.removeEventListener("atlas:theme", f); }, []);
  return t;
}
export const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
