import "@fontsource-variable/archivo/wdth.css";
import "katex/dist/katex.min.css";
import "./style.css";
import { Component, Suspense, lazy, useEffect, useMemo, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Any, api, useGet } from "./lib";
import { Ctx } from "./state";
import { F, Note, Toaster } from "./ui";

const pick = (f: () => Promise<Any>, k: string) => lazy(() => f().then((m) => ({ default: m[k] as (p: Any) => ReactNode })));
const mk = () => import("./pages/markets"), qt = () => import("./pages/quant"), op = () => import("./pages/ops"), sy = () => import("./pages/system"), sg = () => import("./pages/strategies");
const NAV: [string, [string, string, ReturnType<typeof pick>][]][] = [
  ["", [["dashboard", "Dashboard", pick(mk, "Dashboard")], ["atlas", "Atlas AI", pick(() => import("./pages/chat"), "default")], ["oficina", "Oficina virtual", pick(op, "Office")]]],
  ["Mercados", [["terminal", "Terminal de mercados", pick(() => import("./pages/terminal"), "default")], ["forex", "Forex", pick(mk, "Forex")], ["futuros", "Futuros", pick(mk, "Futures")], ["senales", "Señales y escenarios", pick(qt, "Signals")]]],
  ["Economía", [["economia", "Inteligencia económica", pick(mk, "Macro")], ["noticias", "Noticias financieras", pick(mk, "News")], ["calendario", "Calendario económico", pick(mk, "Calendar")]]],
  ["Investigación", [["estrategias", "Estrategias", pick(sg, "default")], ["backtesting", "Backtesting", pick(sg, "Backtesting")], ["montecarlo", "Monte Carlo", pick(qt, "MonteCarlo")], ["lab", "Quant Lab", pick(qt, "Lab")], ["ml", "Machine Learning", pick(qt, "ML")], ["investigacion", "Centro de investigación", pick(qt, "Research")]]],
  ["Operativa", [["riesgo", "Gestión de riesgos", pick(op, "Risk")], ["paper", "Paper Trading", pick(op, "Paper")], ["diario", "Diario de trading", pick(op, "Journal")], ["informes", "Informes", pick(op, "Reports")]]],
  ["Sistema", [["integraciones", "Integraciones", pick(sy, "Integrations")], ["configuracion", "Configuración", pick(sy, "Settings")]]],
];
const ALL = new Map(NAV.flatMap(([, l]) => l).map((x) => [x[0], x]));
const Mark = () => <svg width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="var(--accent)" strokeWidth="2" aria-hidden="true"><path d="M1 18C6 18 8 2 13 2s7 16 12 16" /><path d="M6 18c4 0 4-8 7-8s3 8 7 8" /></svg>;

class Boundary extends Component<{ children: ReactNode }, { e?: Error }> {
  state: { e?: Error } = {};
  static getDerivedStateFromError(e: Error) { return { e }; }
  render() { return this.state.e ? <div className="page"><h1>Esta pantalla falló</h1><Note kind="err">{this.state.e.message}</Note><div><button className="btn" onClick={() => location.reload()}>Recargar</button></div></div> : this.props.children; }
}

function App() {
  const s = useGet("/session"), [theme, setT] = useState(document.documentElement.dataset.theme!), [hash, setHash] = useState(location.hash), [open, setOpen] = useState(false);
  const setTheme = (t: string) => { document.documentElement.dataset.theme = t; localStorage.setItem("atlas.theme", t); setT(t); window.dispatchEvent(new Event("atlas:theme")); };
  useEffect(() => { const h = () => { setHash(location.hash); setOpen(false); scrollTo(0, 0); }; addEventListener("hashchange", h); addEventListener("atlas:logout", s.reload); addEventListener("atlas:session", s.reload); return () => { removeEventListener("hashchange", h); removeEventListener("atlas:logout", s.reload); removeEventListener("atlas:session", s.reload); }; }, []);
  const user = s.data?.user, ins = useGet(user ? "/instruments" : null);
  const [name, qs] = hash.replace(/^#\/?/, "").split("?"), page = ALL.get(name) ?? ALL.get("dashboard")!, q = useMemo(() => new URLSearchParams(qs), [qs]), P = page[2];
  useEffect(() => { document.title = `${page[1]} · ATLAS QUANT`; }, [page]);
  if (!s.data) return <div className="page">{s.error ? <><Note kind="err">{s.error}</Note><div><button className="btn" onClick={s.reload}>Reintentar</button></div></> : <p className="mute">Cargando…</p>}</div>;
  if (!user) return <Login s={s.data} done={s.reload} />;
  const nd = (ins.data ?? []).flatMap((i: Any) => i.data), ls = nd.length ? Math.max(...nd.map((d: Any) => d.updated_at ?? 0)) : 0;
  return <Ctx.Provider value={{ user, role: user.role, insts: ins.data ?? [], reloadInsts: ins.reload, ai: s.data.ai }}><div className="app"><nav className={`nav ${open ? "open" : ""}`} aria-label="Secciones"><div className="brand"><Mark />ATLAS QUANT</div>{NAV.map(([g, l]) => <div key={g}>{g && <h2>{g}</h2>}{l.map(([k, t]) => <a key={k} href={`#/${k}`} aria-current={k === page[0] ? "page" : undefined}>{t}</a>)}</div>)}</nav>{open && <div className="veil" onClick={() => setOpen(false)} />}
    <main className="main"><div className="top noprint"><button className="btn sm burger" aria-expanded={open} onClick={() => setOpen(true)}>Menú</button><span className="hide-s">{nd.length ? `${nd.length} series de precios, actualizadas ${new Date(ls * 1000).toLocaleString("es", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Sin datos de mercado todavía"}</span><span className="grow" /><span>Solo simulación</span><button className="btn sm" onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? "Claro" : "Oscuro"}</button><button className="btn sm" onClick={() => api("/logout", { body: {} }).finally(s.reload)}>Salir</button></div>
      <Boundary key={page[0]}><Suspense fallback={<div className="page"><p className="mute">Cargando…</p></div>}>{ins.data ? <P q={q} theme={theme} setTheme={setTheme} /> : <div className="page"><p className="mute">{ins.error ?? "Cargando…"}</p></div>}</Suspense></Boundary></main></div><Toaster /></Ctx.Provider>;
}

function Login({ s, done }: { s: Any; done: () => void }) {
  const [v, setV] = useState({ email: "", password: "", name: "", code: "" }), [err, setErr] = useState(""), [busy, setB] = useState(false), up = s.needs_setup;
  const f = (k: keyof typeof v) => ({ value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value }) });
  return <div className="login"><form onSubmit={(e) => { e.preventDefault(); setB(true); setErr(""); api(up ? "/setup" : "/login", { body: up ? v : { email: v.email, password: v.password } }).then(done).catch((x) => setErr(x.message)).finally(() => setB(false)); }}><div className="brand" style={{ padding: 0 }}><Mark />ATLAS QUANT</div><div><h1>{up ? "Cree la cuenta del propietario" : "Entrar"}</h1><p className="mute" style={{ marginTop: 6 }}>{up ? "Es la única cuenta con acceso a claves, usuarios y copias de seguridad." : "Mathematics. Intelligence. Markets."}</p></div>
    {up && <F label="Nombre"><input autoComplete="name" {...f("name")} /></F>}<F label="Correo"><input type="email" autoComplete="username" required {...f("email")} /></F><F label={up ? "Contraseña, mínimo 10 caracteres" : "Contraseña"}><input type="password" autoComplete={up ? "new-password" : "current-password"} required minLength={up ? 10 : 1} {...f("password")} /></F>{s.needs_code && <F label="Código de instalación (aparece en la consola del servidor)"><input {...f("code")} /></F>}{err && <Note kind="err">{err}</Note>}<div><button className="btn main" disabled={busy}>{busy ? "Un momento…" : up ? "Crear cuenta" : "Entrar"}</button></div></form><Contours /></div>;
}
/** Curvas de nivel de la gamma de Black-Scholes: horizontal, precio; vertical, plazo. */
function Contours() {
  const d = useMemo(() => {
    const N = 120, S = (i: number) => 60 + (80 * i) / N, T = (j: number) => .015 + 1.3 * (j / N) ** 1.6, g = (s: number, t: number) => { const v = .22 * Math.sqrt(t), d1 = (Math.log(s / 100) + .5 * v * v) / v; return Math.exp(-d1 * d1 / 2) / (s * v * Math.sqrt(2 * Math.PI)); };
    const z = Array.from({ length: N + 1 }, (_, j) => Array.from({ length: N + 1 }, (_, i) => Math.log(g(S(i), T(j)))));
    return Array.from({ length: 15 }, (_, k) => { const c = -9.5 + k * .48; let p = ""; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const e: number[][] = [], A = z[j][i], B = z[j][i + 1], C = z[j + 1][i + 1], D = z[j + 1][i]; if ((A < c) !== (B < c)) e.push([i + (c - A) / (B - A), j]); if ((B < c) !== (C < c)) e.push([i + 1, j + (c - B) / (C - B)]); if ((D < c) !== (C < c)) e.push([i + (c - D) / (C - D), j + 1]); if ((A < c) !== (D < c)) e.push([i, j + (c - A) / (D - A)]); if (e.length === 2) p += `M${e[0].map((x) => x.toFixed(2)).join(" ")}L${e[1].map((x) => x.toFixed(2)).join(" ")}`; } return p; });
  }, []);
  return <svg viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">{d.map((p, i) => <path key={i} d={p} fill="none" stroke={i === 11 ? "var(--accent)" : "var(--line2)"} strokeWidth={i === 11 ? 1.8 : 1} vectorEffect="non-scaling-stroke" />)}</svg>;
}
document.documentElement.dataset.theme = localStorage.getItem("atlas.theme") ?? (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
createRoot(document.getElementById("root")!).render(<App />);
