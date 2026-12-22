import katex from "katex";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Any, ago, date, fmt } from "./lib";

export const Page = ({ title, intro, actions, children }: { title: string; intro?: ReactNode; actions?: ReactNode; children: ReactNode }) => (
  <div className="page"><div className="head"><div><h1>{title}</h1>{intro && <p>{intro}</p>}</div>{actions && <div className="row noprint">{actions}</div>}</div>{children}</div>
);
export const Sec = ({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) => <section className="sec"><header><h2>{title}</h2>{aside && <small>{aside}</small>}</header>{children}</section>;
export const F = ({ label, children }: { label: string; children: ReactNode }) => <label className="f">{label}{children}</label>;
export function Num({ label, value, set, step, min, max }: { label: string; value: Any; set: (v: Any) => void; step?: number | string; min?: number; max?: number }) {
  return <F label={label}><input type="number" inputMode="decimal" value={value ?? ""} step={step ?? "any"} min={min} max={max} onChange={(e) => set(e.target.value === "" ? undefined : Number(e.target.value))} /></F>;
}
export const Sel = ({ label, value, set, options }: { label: string; value: string; set: (v: string) => void; options: (string | [string, string])[] }) => (
  <F label={label}><select value={value} onChange={(e) => set(e.target.value)}>{options.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return <option key={v} value={v}>{t}</option>; })}</select></F>
);
export const Note = ({ kind, children }: { kind?: "err" | "warn"; children: ReactNode }) => <p className={`note ${kind ?? ""}`} role={kind === "err" ? "alert" : undefined}>{children}</p>;
export function Status({ s, children }: { s: "ok" | "warn" | "bad" | "run" | "off"; children: ReactNode }) {
  const c = { ok: "var(--up)", warn: "var(--warn)", bad: "var(--down)", run: "var(--accent)", off: "var(--ref)" }[s];
  const d = { ok: <path d="M2.5 6.5l2.5 2.5 5-6" />, warn: <path d="M6 1.5v5.5M6 9.6v.8" />, bad: <path d="M2.5 2.5l7 7M9.5 2.5l-7 7" />, run: <path d="M6 1.5a4.5 4.5 0 1 1-4.5 4.5" />, off: <path d="M2 6h8" /> }[s];
  return <span className="st"><svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" aria-hidden="true">{d}</svg>{children}</span>;
}
export const jobState = (s: string) => ({ "en curso": "run", "en cola": "run", terminado: "ok", fallido: "bad", interrumpido: "warn" } as Any)[s] ?? "off";

export type Col = { k: string; t: string; f?: string | ((r: Any) => ReactNode); n?: boolean };
export function Table({ cols, rows, empty = "Sin registros.", onRow }: { cols: Col[]; rows: Any[]; empty?: string; onRow?: (r: Any) => void }) {
  if (!rows?.length) return <p className="mute">{empty}</p>;
  return <div className="tw"><table><thead><tr>{cols.map((c) => <th key={c.k} className={c.n ? "n" : ""}>{c.t}</th>)}</tr></thead>
    <tbody>{rows.map((r, i) => <tr key={r.id ?? i}>{cols.map((c, j) => { const v = typeof c.f === "function" ? c.f(r) : fmt(r[c.k], c.f); return <td key={c.k} className={c.n ? "n" : ""}>{onRow && j === 0 ? <button className="link" onClick={() => onRow(r)}>{v}</button> : v}</td>; })}</tr>)}</tbody></table></div>;
}
export const Facts = ({ items }: { items: { label: string; value: ReactNode; note?: ReactNode }[] }) => <dl className="facts">{items.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.value}{x.note && <small>{x.note}</small>}</dd></div>)}</dl>;

/** Procedencia de los datos: fuente, unidad temporal, fecha y si están al día. */
export function Source({ d }: { d: Any }) {
  if (!d) return null;
  return <p className="src">{(Array.isArray(d) ? d : [d]).map((x: Any) => `${x.symbol} ${x.tf} · ${SRC[x.source] ?? x.source} · ${x.bars} velas hasta el ${date(x.last_ts)} · ${x.freshness}${x.quality !== "ohlc" ? " · un precio por día" : ""} · huella ${x.data_hash}`).join("  |  ")}</p>;
}
export const SRC: Record<string, string> = { ecb: "BCE", fred: "FRED", csv: "archivo importado", oanda: "OANDA demo", twelvedata: "Twelve Data" };
export function Run({ busy, progress, onClick, children, disabled }: { busy: boolean; progress: number; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return <div className="stack"><button className="btn main" onClick={onClick} disabled={busy || disabled}>{busy ? `Calculando${progress > 0.02 ? ` ${Math.round(progress * 100)}%` : "…"}` : children}</button>{busy && <div className="bar"><i style={{ width: `${Math.max(3, progress * 100)}%` }} /></div>}</div>;
}
export function Load({ q, children }: { q: { data?: Any; error?: string; loading: boolean; reload?: () => void }; children: (d: Any) => ReactNode }) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.error) return <div className="stack"><Note kind="err">{q.error}</Note>{q.reload && <div><button className="btn" onClick={q.reload}>Reintentar</button></div>}</div>;
  return <p className="mute">Cargando…</p>;
}
export const Tabs = ({ items, value, set }: { items: [string, string][]; value: string; set: (v: string) => void }) => <div className="tabs" role="tablist">{items.map(([k, t]) => <button key={k} role="tab" aria-selected={k === value} onClick={() => set(k)}>{t}</button>)}</div>;
export function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { r.current?.showModal(); }, []);
  return <dialog ref={r} onClose={close} onClick={(e) => e.target === r.current && close()} aria-label={title}><div className="stack"><div className="row" style={{ justifyContent: "space-between" }}><h2>{title}</h2><button className="btn sm" onClick={close}>Cerrar</button></div>{children}</div></dialog>;
}
let show: (t: string) => void = () => {};
export const toast = (t: string) => show(t);
export function Toaster() {
  const [t, set] = useState("");
  useEffect(() => { show = set; }, []);
  useEffect(() => { if (!t) return; const h = setTimeout(() => set(""), 4500); return () => clearTimeout(h); }, [t]);
  return t ? <div className="toast" role="status">{t}</div> : null;
}
/** Ejecuta una acción y avisa si falla. */
export const act = (fn: () => Promise<Any>, ok?: string) => fn().then((r) => { if (ok) toast(ok); return r; }).catch((e: Error) => { toast(e.message); });

export function Tex({ t, block }: { t: string; block?: boolean }) {
  const h = useMemo(() => katex.renderToString(t, { throwOnError: false, displayMode: block, trust: false, strict: false }), [t, block]);
  return <span className={block ? "formula" : ""} style={block ? { display: "block" } : undefined} dangerouslySetInnerHTML={{ __html: h }} />;
}
function inline(t: string): ReactNode[] {
  return t.split(/(\$[^$\n]+\$|\*\*[^*]+\*\*|`[^`]+`|https:\/\/[^\s)<>\]]+)/g).map((x, i) => x.length > 2 && x.startsWith("$") && x.endsWith("$") ? <Tex key={i} t={x.slice(1, -1)} /> : x.startsWith("**") && x.length > 4 ? <b key={i}>{x.slice(2, -2)}</b> : x.startsWith("`") && x.length > 2 ? <code key={i}>{x.slice(1, -1)}</code>
    : x.startsWith("https://") ? <a key={i} href={x} target="_blank" rel="noreferrer noopener">{x.replace("https://", "").slice(0, 60)}</a> : x);
}
/** Markdown mínimo y seguro: nunca interpreta HTML. */
export function Md({ t }: { t: string }) {
  const out: ReactNode[] = [];
  const parts = t.split(/(```[\s\S]*?(?:```|$)|\$\$[\s\S]*?(?:\$\$|$))/g);
  parts.forEach((p, i) => {
    if (p.startsWith("```")) { out.push(<pre key={i}><code>{p.replace(/^```\w*\n?/, "").replace(/```$/, "")}</code></pre>); return; }
    if (p.startsWith("$$")) { out.push(<Tex key={i} block t={p.replace(/^\$\$|\$\$$/g, "")} />); return; }
    p.split(/\n{2,}/).forEach((b, j) => {
      const L = b.trim().split("\n"), k = `${i}-${j}`;
      if (!b.trim()) return;
      if (L.length > 1 && /^\|.*\|$/.test(L[0].trim()) && /^[|\s:-]+$/.test(L[1])) {
        const c = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim());
        out.push(<div className="tw" key={k}><table><thead><tr>{c(L[0]).map((x, a) => <th key={a}>{inline(x)}</th>)}</tr></thead><tbody>{L.slice(2).map((l, a) => <tr key={a}>{c(l).map((x, z) => <td key={z}>{inline(x)}</td>)}</tr>)}</tbody></table></div>); return;
      }
      let buf: string[] = [];
      let list: string[] = [], ord = false;
      const flush = () => { if (buf.length) { out.push(<p key={k + out.length}>{inline(buf.join("\n"))}</p>); buf = []; } if (list.length) { const li = list.map((x, a) => <li key={a}>{inline(x)}</li>); out.push(ord ? <ol key={k + out.length}>{li}</ol> : <ul key={k + out.length}>{li}</ul>); list = []; } };
      for (const l of L) {
        const h = l.match(/^#{1,4}\s+(.*)/), u = l.match(/^\s*(?:[-*]|(\d+)\.)\s+(.*)/);
        if (h) { flush(); out.push(<h3 key={k + out.length}>{inline(h[1])}</h3>); } else if (u) { if (buf.length) flush(); ord = !!u[1]; list.push(u[2]); } else { if (list.length) flush(); buf.push(l); }
      }
      flush();
    });
  });
  return <div className="md">{out}</div>;
}
export const Fresh = ({ t }: { t: Any }) => <span className="src">{ago(t)}</span>;
