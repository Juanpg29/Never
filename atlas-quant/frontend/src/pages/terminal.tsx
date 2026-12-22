import { useEffect, useState } from "react";
import { Any, ago, api, sig, useGet } from "../lib";
import { ChartPane, Drawing, PaneState, Plan, TFS } from "../market";
import { go, useApp } from "../state";
import { F, Modal, Note, Num, Status, act } from "../ui";

const DEF: PaneState = { symbol: "EURUSD", tf: "1d", style: "candles", inds: ["ema:n=20", "ema:n=50"], compare: "", levels: false, sessions: false };
const TOOLS: [string, string][] = [["hline", "Línea horizontal"], ["trend", "Tendencia"], ["zone", "Zona"], ["fib", "Fibonacci"], ["long", "Plan de compra"], ["short", "Plan de venta"]];

export default function Terminal({ q }: { q: URLSearchParams }) {
  const { insts, role } = useApp(), reg = useGet("/indicators"), prefs = useGet("/prefs"), alerts = useGet("/alerts", 60000);
  const [panes, setPanes] = useState<PaneState[]>(() => { try { const s = JSON.parse(localStorage.getItem("atlas.panes") ?? ""); if (Array.isArray(s) && s.length) return s.map((p) => ({ ...DEF, ...p })); } catch { /* primera visita */ } return [DEF]; });
  const [a, setA] = useState(0), [tool, setTool] = useState<string | null>(null), [draw, setDraw] = useState<Record<string, Drawing[]>>({}), [replay, setReplay] = useState<number | null>(null), [play, setPlay] = useState(false), [modal, setModal] = useState(""), [plan, setPlan] = useState<Plan | null>(null);
  const cur = panes[Math.min(a, panes.length - 1)], up = (p: Partial<PaneState>) => { if (p.symbol) setPlan(null); setPanes((s) => s.map((x, i) => (i === Math.min(a, s.length - 1) ? { ...x, ...p } : x))); };
  useEffect(() => { const s = q.get("symbol"); if (s) up({ symbol: s, tf: q.get("tf") ?? "1d" }); const n = (k: string) => (q.get(k) ? Number(q.get(k)) : undefined); if (n("entry") && n("stop")) setPlan({ entry: n("entry")!, stop: n("stop")!, target: n("target") }); }, [q.toString()]);
  useEffect(() => localStorage.setItem("atlas.panes", JSON.stringify(panes)), [panes]);
  useEffect(() => { for (const s of new Set(panes.map((p) => p.symbol))) if (!draw[s]) api(`/drawings?symbol=${s}`).then((d) => setDraw((x) => ({ ...x, [s]: d }))).catch(() => {}); }, [panes]);
  useEffect(() => { if (!play || replay == null) return; const t = setInterval(() => setReplay((r) => { if (r == null || r >= 1) { setPlay(false); return r; } return Math.min(1, r + 1 / 2600); }), 350); return () => clearInterval(t); }, [play, replay == null]);
  const saveD = (s: string, d: Drawing[]) => { setDraw((x) => ({ ...x, [s]: d })); if (role !== "viewer") act(() => api(`/drawings?symbol=${s}`, { method: "PUT", body: d })); };
  const dig = (s: string) => insts.find((i: Any) => i.symbol === s)?.digits ?? 2;
  const mine = draw[cur.symbol] ?? [], last = mine.at(-1), pos = last && (last.type === "long" || last.type === "short") && last.b ? last : null;
  const setN = (n: number) => { setPanes((s) => Array.from({ length: n }, (_, i) => s[i] ?? { ...DEF, symbol: ["EURUSD", "GBPUSD", "USDJPY", "SP500"][i], tf: s[0].tf })); setA(0); };
  const wl: string[] = prefs.data?.watchlist ?? [];
  return <div className="term"><div style={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
    <div className="tbar">
      <select aria-label="Activo" value={cur.symbol} onChange={(e) => up({ symbol: e.target.value })}>{[["forex", "Forex"], ["future", "Futuros"], ["reference", "Referencias"]].map(([k, t]) => <optgroup key={k} label={t}>{insts.filter((i: Any) => i.cls === k).map((i: Any) => <option key={i.symbol} value={i.symbol}>{i.symbol} · {i.name}{i.data.length ? "" : " (sin datos)"}</option>)}</optgroup>)}</select>
      <select aria-label="Temporalidad" value={cur.tf} onChange={(e) => up({ tf: e.target.value })}>{TFS.map((t) => <option key={t}>{t}</option>)}</select>
      <select aria-label="Tipo de gráfico" value={cur.style} onChange={(e) => up({ style: e.target.value })}>{[["candles", "Velas"], ["bars", "Barras"], ["line", "Línea"], ["heikin", "Heikin Ashi"], ["renko", "Renko"]].map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      <button className="btn sm" onClick={() => setModal("ind")}>Indicadores ({cur.inds.length})</button>
      <select aria-label="Comparar con" value={cur.compare} onChange={(e) => up({ compare: e.target.value })}><option value="">Comparar…</option>{insts.filter((i: Any) => i.data.length && i.symbol !== cur.symbol).map((i: Any) => <option key={i.symbol} value={i.symbol}>vs {i.symbol}</option>)}</select>
      <button className={`btn sm ${cur.levels ? "on" : ""}`} aria-pressed={cur.levels} onClick={() => up({ levels: !cur.levels })}>Soportes y resistencias</button>
      <button className={`btn sm ${cur.sessions ? "on" : ""}`} aria-pressed={cur.sessions} disabled={["4h", "1d", "1w"].includes(cur.tf)} title="Solo en velas de menos de 4 horas" onClick={() => up({ sessions: !cur.sessions })}>Sesiones</button>
      <span className="gap" />
      <select aria-label="Herramienta de dibujo" value={tool ?? ""} onChange={(e) => setTool(e.target.value || null)}><option value="">Dibujar…</option>{TOOLS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
      {mine.length > 0 && <button className="btn sm" onClick={() => saveD(cur.symbol, mine.slice(0, -1))}>Deshacer</button>}
      <button className={`btn sm ${replay != null ? "on" : ""}`} onClick={() => { setPlay(false); setReplay(replay == null ? .8 : null); }}>{replay == null ? "Repetición" : "Salir de repetición"}</button>
      <button className="btn sm" onClick={() => setModal("alert")}>Alerta</button>
      <select aria-label="Número de gráficos" value={panes.length} onChange={(e) => setN(+e.target.value)}>{[1, 2, 4].map((n) => <option key={n} value={n}>{n} {n === 1 ? "gráfico" : "gráficos"}</option>)}</select>
    </div>
    {replay != null && <div className="tbar"><button className="btn sm" onClick={() => setPlay(!play)}>{play ? "Pausa" : "Reproducir"}</button><button className="btn sm" onClick={() => setReplay(Math.min(1, replay + 1 / 2600))}>Una vela más</button><input type="range" style={{ width: 260 }} aria-label="Posición en el historial" min={.05} max={1} step={.0004} value={replay} onChange={(e) => setReplay(+e.target.value)} /><span className="small mute">El futuro queda oculto en todos los gráficos.</span></div>}
    {tool && <div className="tbar small">{tool === "hline" ? "Pulse el precio." : tool === "long" || tool === "short" ? "Pulse la entrada y después el stop." : "Pulse el primer punto y después el segundo."}<button className="btn sm" onClick={() => setTool(null)}>Terminar</button></div>}
    {pos && <div className="tbar small"><span>Plan de {pos.type === "long" ? "compra" : "venta"}: entrada {pos.a[1]}, stop {pos.b![1]}, relación 1:</span><input type="number" aria-label="Relación riesgo beneficio" min={.1} step={.5} value={pos.rr} onChange={(e) => saveD(cur.symbol, [...mine.slice(0, -1), { ...pos, id: crypto.randomUUID(), rr: +e.target.value || 1 }])} /><button className="btn sm main" onClick={() => { const s = pos.type === "long" ? 1 : -1, ds = Math.abs(pos.a[1] - pos.b![1]); go("paper", { symbol: cur.symbol, side: pos.type, price: pos.a[1], stop: +(pos.a[1] - s * ds).toFixed(dig(cur.symbol)), target: +(pos.a[1] + s * ds * (pos.rr ?? 4)).toFixed(dig(cur.symbol)), tf: cur.tf }); }}>Llevar a Paper Trading</button></div>}
    <div className="panes" style={{ gridTemplateColumns: panes.length > 1 ? "1fr 1fr" : "1fr", gridTemplateRows: panes.length > 2 ? "1fr 1fr" : "1fr" }}>
      {panes.map((p, i) => <ChartPane key={i} st={p} digits={dig(p.symbol)} active={panes.length > 1 && i === a} focus={() => setA(i)} tool={i === Math.min(a, panes.length - 1) ? tool : null} drawings={draw[p.symbol]} onDraw={(d) => { saveD(p.symbol, [...(draw[p.symbol] ?? []), d]); setTool(null); }} replay={replay} plan={p.symbol === cur.symbol ? plan : null} />)}
    </div></div>
    <aside><div className="stack" style={{ gap: 26 }}>
      <Watch list={wl} pick={(s) => up({ symbol: s })} cur={cur.symbol} toggle={() => act(() => api("/prefs/watchlist", { method: "PUT", body: { value: wl.includes(cur.symbol) ? wl.filter((x) => x !== cur.symbol) : [...wl, cur.symbol] } }).then(prefs.reload))} />
      <Tech symbol={cur.symbol} />
      <div className="stack"><h2>Alertas</h2>{!alerts.data?.length && <p className="mute small">Sin alertas.</p>}{alerts.data?.slice(0, 12).map((x: Any) => <div key={x.id} className="row" style={{ justifyContent: "space-between", flexWrap: "nowrap" }}><span className="small">{x.symbol} {x.condition === "above" ? "sube a" : "baja a"} {x.level}<br /><Status s={x.status === "activa" ? "run" : "warn"}>{x.status === "activa" ? "Activa" : `Disparada ${ago(x.triggered_at)}`}</Status></span><button className="btn sm" onClick={() => act(() => api(`/alerts/${x.id}`, { method: "DELETE" }).then(alerts.reload))}>Quitar</button></div>)}<p className="src">Se comprueban cuando llegan datos nuevos, no tic a tic.</p></div>
    </div></aside>
    {modal === "ind" && reg.data && <IndModal reg={reg.data} inds={cur.inds} set={(inds) => up({ inds })} close={() => setModal("")} />}
    {modal === "alert" && <AlertModal symbol={cur.symbol} close={() => { setModal(""); alerts.reload(); }} />}
  </div>;
}
export function Watch({ list, pick, cur, toggle }: { list: string[]; pick: (s: string) => void; cur?: string; toggle?: () => void }) {
  const { insts } = useApp(), fx = useGet("/watch", 60000);
  const m = new Map<string, Any>((fx.data ?? []).map((r: Any) => [r.symbol, r]));
  return <div className="stack"><div className="row" style={{ justifyContent: "space-between" }}><h2>Lista de seguimiento</h2>{toggle && <button className="link small" onClick={toggle}>{cur && list.includes(cur) ? "Quitar" : "Añadir"} {cur}</button>}</div>
    <div className="wl">{list.map((s) => { const r = m.get(s), i = insts.find((x: Any) => x.symbol === s); return <button key={s} onClick={() => pick(s)}><span style={{ fontWeight: s === cur ? 700 : 400 }}>{s}</span><span>{r ? r.price.toFixed(i?.digits ?? 2) : "sin datos"}</span><span className={r ? (r.d1 >= 0 ? "up" : "down") : ""} style={{ minWidth: 58, textAlign: "right" }}>{r ? `${r.d1 >= 0 ? "+" : ""}${(r.d1 * 100).toFixed(2)}%` : ""}</span></button>; })}</div></div>;
}
function Tech({ symbol }: { symbol: string }) {
  const t = useGet(`/view/technical_analysis?symbol=${symbol}`);
  return <div className="stack"><h2>Lectura técnica diaria</h2>{t.error ? <p className="mute small">{t.error}</p> : t.data ? <><p className="small">{t.data.text}</p>{t.data.levels.length > 0 && <table><tbody>{t.data.levels.map((l: Any) => <tr key={l.price}><td>{l.kind}</td><td className="n">{sig(l.price, 6)}</td><td className="n mute">{l.touches} toques</td></tr>)}</tbody></table>}</> : <p className="mute">Cargando…</p>}</div>;
}
function IndModal({ reg, inds, set, close }: { reg: Any; inds: string[]; set: (x: string[]) => void; close: () => void }) {
  const [t, setT] = useState("sma"), [p, setP] = useState<Any>(reg.sma.params);
  return <Modal title="Indicadores" close={close}>{inds.map((k, i) => <div key={i} className="row" style={{ justifyContent: "space-between" }}><span>{k.replace(":", " · ")}</span><button className="btn sm" onClick={() => set(inds.filter((_, j) => j !== i))}>Quitar</button></div>)}
    <div className="grid2"><F label="Añadir"><select value={t} onChange={(e) => { setT(e.target.value); setP(reg[e.target.value].params); }}>{Object.keys(reg).map((k) => <option key={k}>{k}</option>)}</select></F>{Object.keys(p).map((k) => <Num key={k} label={k} value={p[k]} set={(v) => setP({ ...p, [k]: v })} />)}<button className="btn main" onClick={() => set([...inds, `${t}:${Object.entries(p).map(([a, b]) => `${a}=${b}`).join(",")}`])}>Añadir</button></div></Modal>;
}
function AlertModal({ symbol, close }: { symbol: string; close: () => void }) {
  const [c, setC] = useState("above"), [l, setL] = useState<number>();
  return <Modal title={`Alerta de ${symbol}`} close={close}><div className="grid2"><F label="Condición"><select value={c} onChange={(e) => setC(e.target.value)}><option value="above">Sube hasta</option><option value="below">Baja hasta</option></select></F><Num label="Precio" value={l} set={setL} /><button className="btn main" disabled={!l} onClick={() => act(() => api("/alerts", { body: { symbol, condition: c, level: l } }).then(close), "Alerta creada")}>Crear alerta</button></div><Note>Se avisa en la plataforma cuando un dato nuevo alcanza el precio.</Note></Modal>;
}
