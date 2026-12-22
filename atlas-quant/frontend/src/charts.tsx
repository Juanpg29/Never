import { useMemo, useRef, useState, type ReactNode } from "react";
import { Any, date, fmt, num, sig, useSize, useTheme } from "./lib";
import { Status, Table } from "./ui";

const C = (i: number) => `var(--s${(i % 8) + 1})`;
const ok = (v: Any): v is number => typeof v === "number" && isFinite(v);
export function ticks(a: number, b: number, n = 5): number[] {
  if (!(b > a)) return [a];
  const r = (b - a) / n, p = 10 ** Math.floor(Math.log10(r)), s = [1, 2, 2.5, 5, 10].find((k) => k * p >= r)! * p, o: number[] = [];
  for (let v = Math.ceil(a / s) * s; v <= b + s * 1e-9; v += s) o.push(Math.abs(v) < s * 1e-9 ? 0 : v);
  return o;
}
/** Etiquetas de eje con los mismos decimales en todas las marcas. */
const axis = (t: number[], f?: (v: number) => string) => { if (f) return f; const s = t.length > 1 ? Math.abs(t[1] - t[0]) : 1, d = Math.max(0, Math.min(6, Math.ceil(-Math.log10(s) - 1e-9) + (/[^0]5$|^25/.test(String(+(s / 10 ** Math.floor(Math.log10(s))).toFixed(1))) || Math.abs(s / 10 ** Math.floor(Math.log10(s)) - 2.5) < .01 ? 1 : 0))); return (v: number) => (Math.abs(v) >= 1e7 || (v !== 0 && s < 1e-6) ? v.toExponential(1) : num(v, d)); };
const ext = (xs: Any[]): [number, number] => { let a = Infinity, b = -Infinity; for (const v of xs) if (ok(v)) { if (v < a) a = v; if (v > b) b = v; } return a > b ? [0, 1] : a === b ? [a - Math.abs(a || 1) * .05, b + Math.abs(b || 1) * .05] : [a, b]; };
const M = { l: 58, r: 14, t: 8, b: 26 };

function Frame({ title, note, legend, table, children }: { title?: string; note?: string; legend?: { name: string; c: string; band?: boolean }[]; table?: () => { cols: string[]; rows: Any[][] }; children: ReactNode }) {
  const [tab, set] = useState(false);
  const t = tab && table ? table() : null;
  return <figure className="chart">
    {(title || table) && <figcaption><span>{title}</span>{table && <button className="link small noprint" onClick={() => set(!tab)}>{tab ? "Ver gráfico" : "Ver tabla"}</button>}</figcaption>}
    {!t && legend && legend.length > 1 && <div className="legend">{legend.map((l) => <span key={l.name}><i style={{ background: l.c, height: l.band ? 9 : 3, opacity: l.band ? .35 : 1 }} />{l.name}</span>)}</div>}
    {t ? <div style={{ maxHeight: 320, overflow: "auto" }}><Table cols={t.cols.map((c, i) => ({ k: String(i), t: c, n: i > 0 }))} rows={t.rows.slice(0, 400)} /></div> : children}
    {note && <p className="src" style={{ marginTop: 6 }}>{note}</p>}
  </figure>;
}

export type LineSpec = { title?: string; x: number[]; xtype?: string; xlabel?: string; ylabel?: string; series: { name: string; y: Any[]; area?: boolean; muted?: boolean }[]; bands?: { name: string; lo: Any[]; hi: Any[] }[]; refs?: { axis: string; value: number; label: string }[]; log?: boolean; note?: string; f?: (v: number) => string; height?: number };
export function Line({ title, x, xtype, xlabel, series, bands = [], refs = [], log, note, f: f0, height = 240 }: LineSpec) {
  const [box, w] = useSize<HTMLDivElement>(), [at, setAt] = useState<number | null>(null);
  const f = f0 ?? ((v: number) => sig(v, 4));
  const isT = xtype === "date" || xtype === "time";
  const g = useMemo(() => {
    const all: Any[] = [...series.flatMap((s) => s.y), ...bands.flatMap((b) => [...b.lo, ...b.hi]), ...refs.filter((r) => r.axis === "y").map((r) => r.value)];
    const useLog = log && all.every((v) => !ok(v) || v > 0);
    let [a, b] = ext(all); if (useLog) { a = Math.log10(a); b = Math.log10(b); } const p = (b - a) * .05; return { a: a - p, b: b + p, useLog, xe: ext(x) };
  }, [x, series, bands, refs, log]);
  const W = Math.max(w, 200), iw = W - M.l - M.r, ih = height - M.t - M.b;
  const X = (v: number) => M.l + ((v - g.xe[0]) / (g.xe[1] - g.xe[0])) * iw, Y = (v: number) => M.t + ih - (((g.useLog ? Math.log10(v) : v) - g.a) / (g.b - g.a)) * ih;
  const path = (y: Any[]) => { let d = "", on = false; for (let i = 0; i < x.length; i++) { if (!ok(y[i])) { on = false; continue; } d += `${on ? "L" : "M"}${X(x[i]).toFixed(1)} ${Y(y[i]).toFixed(1)}`; on = true; } return d; };
  const area = (lo: Any[], hi: Any[]) => { const k = x.map((_, i) => i).filter((i) => ok(lo[i]) && ok(hi[i])); return k.length ? "M" + k.map((i) => `${X(x[i])} ${Y(hi[i])}`).join("L") + "L" + k.reverse().map((i) => `${X(x[i])} ${Y(lo[i])}`).join("L") + "Z" : ""; };
  const xt = isT ? ticks(0, 1, Math.max(2, Math.floor(W / 150))).map((q) => g.xe[0] + q * (g.xe[1] - g.xe[0])) : ticks(...g.xe, Math.max(3, Math.floor(W / 110)));
  const yt = ticks(g.a, g.b, 4), fy = axis(yt, f0 ?? (g.useLog ? f : undefined)), fxa = axis(xt);
  const fx = (v: number) => (isT ? date(v) : sig(v, 4)), span = g.xe[1] - g.xe[0];
  const move = (px: number) => { const v = g.xe[0] + ((px - M.l) / iw) * span; let lo = 0, hi = x.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (x[m] < v) lo = m; else hi = m; } setAt(Math.abs(x[lo] - v) < Math.abs(x[hi] - v) ? lo : hi); };
  return <Frame title={title} note={note} legend={[...series.map((s, i) => ({ name: s.name, c: s.muted ? "var(--ref)" : C(i) })), ...bands.map((b) => ({ name: b.name, c: C(0), band: true }))]}
    table={() => ({ cols: [xlabel || (isT ? "Fecha" : "x"), ...series.map((s) => s.name), ...bands.flatMap((b) => [b.name + " inf.", b.name + " sup."])], rows: x.map((v, i) => [fx(v), ...series.map((s) => (ok(s.y[i]) ? f(s.y[i]) : "–")), ...bands.flatMap((b) => [b.lo[i], b.hi[i]].map((z) => (ok(z) ? f(z) : "–")))]) })}>
    <div ref={box} style={{ position: "relative" }}>{w > 0 && <svg width={W} height={height + (xlabel ? 14 : 0)} role="img" aria-label={title} tabIndex={0} onPointerMove={(e) => move(e.clientX - e.currentTarget.getBoundingClientRect().left)} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)}
      onKeyDown={(e) => { if (e.key === "ArrowRight") setAt(Math.min(x.length - 1, (at ?? -1) + 1)); if (e.key === "ArrowLeft") setAt(Math.max(0, (at ?? 1) - 1)); }}>
      {yt.map((v) => { const q = g.useLog ? 10 ** v : v; return <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(q)} y2={Y(q)} stroke="var(--line)" /><text x={M.l - 8} y={Y(q) + 4} textAnchor="end">{fy(q)}</text></g>; })}
      {xt.map((v, i) => <text key={v} x={X(v)} y={height - 8} textAnchor={i === 0 && isT ? "start" : i === xt.length - 1 && isT ? "end" : "middle"}>{isT && span > 3e8 ? new Date(v * 1000).getUTCFullYear() : isT ? fx(v) : fxa(v)}</text>)}
      {xlabel && <text x={M.l + iw / 2} y={height + 9} textAnchor="middle">{xlabel}</text>}
      {bands.map((b, i) => <path key={i} d={area(b.lo, b.hi)} fill={C(0)} opacity={.14} />)}
      {series.map((s, i) => s.area && <path key={"a" + i} d={area(s.y.map((v) => (ok(v) ? Math.min(v, 0) : v)), s.y.map((v) => (ok(v) ? Math.max(v, 0) : v)))} fill={C(i)} opacity={.12} />)}
      {refs.map((r, i) => r.axis === "y" ? <g key={i}><line x1={M.l} x2={W - M.r} y1={Y(r.value)} y2={Y(r.value)} stroke="var(--ref)" strokeWidth={1.5} strokeDasharray="4 4" /><text x={W - M.r} y={Y(r.value) - 5} textAnchor="end">{r.label}</text></g>
        : <g key={i}><line y1={M.t} y2={M.t + ih} x1={X(r.value)} x2={X(r.value)} stroke="var(--ref)" strokeWidth={1.5} strokeDasharray="4 4" /><text x={X(r.value) + 5} y={M.t + 11 + i * 14}>{r.label}</text></g>)}
      {series.map((s, i) => <path key={s.name} d={path(s.y)} fill="none" stroke={s.muted ? "var(--ref)" : C(i)} strokeWidth={2} strokeLinejoin="round" />)}
      {at != null && <><line x1={X(x[at])} x2={X(x[at])} y1={M.t} y2={M.t + ih} stroke="var(--mute)" />{series.map((s, i) => ok(s.y[at]) && <circle key={i} cx={X(x[at])} cy={Y(s.y[at])} r={4} fill={s.muted ? "var(--ref)" : C(i)} stroke="var(--panel)" strokeWidth={2} />)}</>}
    </svg>}
      {at != null && <div className="tip" style={{ top: 6, ...(X(x[at]) > W / 2 ? { right: W - X(x[at]) + 10 } : { left: X(x[at]) + 10 }) }}><b>{xlabel && !isT ? `${xlabel}: ` : ""}{fx(x[at])}</b>{series.map((s) => <div key={s.name}><span>{s.name}</span><b>{ok(s.y[at]) ? f(s.y[at]) : "–"}</b></div>)}{bands.map((b) => <div key={b.name}><span>{b.name}</span><b>{ok(b.lo[at]) ? `${f(b.lo[at])} a ${f(b.hi[at])}` : "–"}</b></div>)}</div>}
    </div></Frame>;
}

export function Bars({ title, labels, values, fmt: ff = "num", refs = [], signed, note }: { title?: string; labels: string[]; values: number[]; fmt?: string; refs?: Any[]; signed?: boolean; note?: string }) {
  const [box, w] = useSize<HTMLDivElement>(), [at, set] = useState<number | null>(null);
  const horizontal = labels.some((l) => String(l).length > 9) || (w > 0 && w / labels.length < 34);
  const [a, b] = ext([0, ...values, ...refs.map((r) => r.value)]), W = Math.max(w, 200), f = (v: number) => fmt(v, ff);
  const col = (v: number) => (signed ? (v >= 0 ? "var(--up)" : "var(--down)") : C(0));
  const rr = (x: number, y: number, ww: number, h: number, side: string) => { const r = Math.min(4, ww / 2, h); return side === "t" ? `M${x} ${y + h}V${y + r}q0 ${-r} ${r} ${-r}H${x + ww - r}q${r} 0 ${r} ${r}V${y + h}Z` : `M${x} ${y}V${y + h - r}q0 ${r} ${r} ${r}H${x + ww - r}q${r} 0 ${r} ${-r}V${y}Z`; };
  let body: ReactNode;
  if (horizontal) {
    const L = Math.min(190, W * .42), h = 26, X = (v: number) => L + ((v - a) / (b - a)) * (W - L - 64);
    body = <svg width={W} height={h * labels.length + 4} role="img" aria-label={title}>{labels.map((l, i) => { const x0 = X(Math.min(0, values[i])), x1 = X(Math.max(0, values[i])); return <g key={i}><title>{`${l}: ${f(values[i])}`}</title><text x={L - 9} y={i * h + 17} textAnchor="end">{String(l).length > 30 ? String(l).slice(0, 28) + "…" : l}</text><rect x={x0} y={i * h + 5} width={Math.max(1, x1 - x0)} height={h - 10} rx={3} fill={col(values[i])} /><text x={x1 + 7} y={i * h + 17}>{f(values[i])}</text></g>; })}{refs.map((r, i) => <line key={i} x1={X(r.value)} x2={X(r.value)} y1={0} y2={h * labels.length} stroke="var(--ref)" strokeWidth={1.5} strokeDasharray="4 4" />)}</svg>;
  } else {
    const H = 220, ih = H - M.t - M.b, s = (W - M.l - M.r) / labels.length, bw = Math.min(24, s - 2), Y = (v: number) => M.t + ih - ((v - a) / (b - a)) * ih;
    body = <svg width={W} height={H} role="img" aria-label={title} onPointerLeave={() => set(null)}>{ticks(a, b, 4).map((v) => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={M.l - 8} y={Y(v) + 4} textAnchor="end">{f(v)}</text></g>)}
      {values.map((v, i) => <g key={i} onPointerEnter={() => set(i)}><rect x={M.l + s * i} y={M.t} width={s} height={ih} fill="transparent" /><path d={v >= 0 ? rr(M.l + s * i + (s - bw) / 2, Y(v), bw, Math.max(1, Y(0) - Y(v)), "t") : rr(M.l + s * i + (s - bw) / 2, Y(0), bw, Math.max(1, Y(v) - Y(0)), "b")} fill={col(v)} opacity={at == null || at === i ? 1 : .55} /><text x={M.l + s * i + s / 2} y={H - 8} textAnchor="middle">{labels[i]}</text></g>)}
      {refs.map((r, i) => <g key={i}><line x1={M.l} x2={W - M.r} y1={Y(r.value)} y2={Y(r.value)} stroke="var(--ref)" strokeWidth={1.5} strokeDasharray="4 4" /><text x={W - M.r} y={Y(r.value) - 5} textAnchor="end">{r.label}</text></g>)}</svg>;
  }
  return <Frame title={title} note={note} table={() => ({ cols: ["", "Valor"], rows: labels.map((l, i) => [l, f(values[i])]) })}><div ref={box} style={{ position: "relative" }}>{w > 0 && body}{at != null && !horizontal && <div className="tip" style={{ top: 0, right: 0 }}><div><span>{labels[at]}</span><b>{f(values[at])}</b></div></div>}</div></Frame>;
}

export function Hist({ title, edges, counts, overlay = [], refs = [], xlabel, f: f0, prob }: { title?: string; edges: number[]; counts: number[]; overlay?: { name: string; x: number[]; y: number[] }[]; refs?: Any[]; xlabel?: string; f?: (v: number) => string; prob?: boolean }) {
  const [box, w] = useSize<HTMLDivElement>(), [at, set] = useState<number | null>(null);
  const f = f0 ?? ((v: number) => sig(v, 3));
  const tot = counts.reduce((s, v) => s + v, 0), W = Math.max(w, 200), H = 240, ih = H - M.t - M.b;
  const [x0, x1] = ext([...edges, ...refs.map((r) => r.value)]), top = Math.max(...counts, ...overlay.flatMap((o) => o.y)) * 1.05;
  const X = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r), Y = (v: number) => M.t + ih - (v / top) * ih;
  return <Frame title={title} legend={[{ name: "Datos", c: C(0) }, ...overlay.map((o, i) => ({ name: o.name, c: C(i + 1) }))]} table={() => ({ cols: ["Desde", "Hasta", prob ? "Proporción" : "Densidad"], rows: counts.map((c, i) => [f(edges[i]), f(edges[i + 1]), prob ? fmt(c / tot, "pct2") : sig(c, 3)]) })}>
    <div ref={box} style={{ position: "relative" }}>{w > 0 && <svg width={W} height={H + (xlabel ? 14 : 0)} role="img" aria-label={title} onPointerLeave={() => set(null)}>
      {ticks(0, top, 4).map((v, _, t) => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={M.l - 8} y={Y(v) + 4} textAnchor="end">{prob ? fmt(v / tot, "pct") : axis(t)(v)}</text></g>)}
      {counts.map((c, i) => <rect key={i} x={X(edges[i]) + .5} width={Math.max(1, X(edges[i + 1]) - X(edges[i]) - 1)} y={Y(c)} height={Math.max(0, Y(0) - Y(c))} fill={C(0)} opacity={at === i ? 1 : .8} onPointerEnter={() => set(i)} />)}
      {overlay.map((o, i) => <path key={i} d={"M" + o.x.map((v, k) => `${X(v)} ${Y(o.y[k])}`).join("L")} fill="none" stroke={C(i + 1)} strokeWidth={2} />)}
      {refs.map((r, i) => <g key={i}><line x1={X(r.value)} x2={X(r.value)} y1={M.t} y2={M.t + ih} stroke="var(--ref)" strokeWidth={1.5} strokeDasharray="4 4" /><text x={X(r.value) + (X(r.value) > W * .7 ? -5 : 5)} textAnchor={X(r.value) > W * .7 ? "end" : "start"} y={M.t + 11 + i * 14}>{r.label}</text></g>)}
      {ticks(x0, x1, Math.max(3, Math.floor(W / 110))).map((v, _, t) => <text key={v} x={X(v)} y={H - 8} textAnchor="middle">{axis(t, f0)(v)}</text>)}{xlabel && <text x={W / 2} y={H + 9} textAnchor="middle">{xlabel}</text>}</svg>}
      {at != null && <div className="tip" style={{ top: 0, right: 0 }}>{f(edges[at])} a {f(edges[at + 1])}: <b>{prob ? fmt(counts[at] / tot, "pct2") : sig(counts[at], 3)}</b></div>}</div></Frame>;
}

const mix = (a: string, b: string, t: number) => `color-mix(in oklab, ${b} ${Math.round(Math.max(0, Math.min(1, t)) * 100)}%, ${a})`;
export function Heat({ title, xs, ys, z, fmt: ff = "num", diverging, xlabel, ylabel }: { title?: string; xs: Any[]; ys: Any[]; z: Any[][]; fmt?: string; diverging?: boolean; xlabel?: string; ylabel?: string }) {
  useTheme();
  const [a, b] = ext(z.flat()), m = Math.max(Math.abs(a), Math.abs(b)) || 1;
  const bg = (v: Any) => (!ok(v) ? "transparent" : diverging ? mix("var(--divm)", v >= 0 ? "var(--div0)" : "var(--div1)", Math.abs(v) / m) : mix("var(--seq0)", "var(--seq1)", (v - a) / (b - a || 1)));
  const dark = document.documentElement.dataset.theme === "dark";
  const ink = (v: Any) => { if (!ok(v)) return "var(--mute)"; const t = diverging ? Math.abs(v) / m : (v - a) / (b - a || 1); return diverging ? (dark ? (t > .75 ? "#0e1514" : "#fff") : t > .75 ? "#fff" : "#16211d") : (dark ? t > .45 : t < .5) ? "#0e1514" : "#fff"; };
  const txt = xs.length <= 14, lab = (v: Any) => (typeof v === "number" ? String(+v.toPrecision(3)) : v), cell = (v: Any) => (ff === "num" && m >= .1 ? num(v, 2) : fmt(v, ff));
  return <Frame title={title}><div className="tw"><table style={{ width: "auto", borderCollapse: "separate", borderSpacing: 2 }}><thead><tr><th style={{ border: 0 }}>{ylabel}{ylabel && xlabel ? " \\ " : ""}{xlabel}</th>{xs.map((x, i) => <th key={i} className="n" style={{ border: 0, paddingRight: 6 }}>{txt || i % Math.ceil(xs.length / 10) === 0 ? lab(x) : ""}</th>)}</tr></thead>
    <tbody>{z.map((r, i) => <tr key={i}><th scope="row" style={{ border: 0 }}>{lab(ys[i])}</th>{r.map((v, j) => <td key={j} className="n" title={`${ys[i]} · ${xs[j]}: ${fmt(v, ff)}`} style={{ background: bg(v), color: ink(v), border: 0, padding: txt ? "5px 8px" : "5px 5px", minWidth: txt ? 52 : 12 }}>{txt ? cell(v) : ""}</td>)}</tr>)}</tbody></table></div>
    {!txt && <div className="legend" style={{ marginTop: 6 }}><span>{fmt(diverging ? -m : a, ff)}</span><i style={{ width: 120, height: 9, background: diverging ? "linear-gradient(90deg in oklab, var(--div1), var(--divm), var(--div0))" : "linear-gradient(90deg in oklab, var(--seq0), var(--seq1))" }} /><span>{fmt(diverging ? m : b, ff)}</span></div>}</Frame>;
}
export function Scatter({ title, x, y, xlabel, ylabel, fit }: { title?: string; x: number[]; y: number[]; xlabel?: string; ylabel?: string; fit?: Any }) {
  const [box, w] = useSize<HTMLDivElement>(), W = Math.max(w, 200), H = 280, ih = H - M.t - M.b, ex = ext(x), ey = ext(y);
  const X = (v: number) => M.l + ((v - ex[0]) / (ex[1] - ex[0])) * (W - M.l - M.r), Y = (v: number) => M.t + ih - ((v - ey[0]) / (ey[1] - ey[0])) * ih;
  const fl: [number, number][] | null = Array.isArray(fit) && fit.length === 2 && fit.every(ok) ? ex.map((v) => [v, fit[0] + fit[1] * v]) : fit?.x ? fit.x.map((v: number, i: number) => [v, fit.y[i]]) : null;
  return <Frame title={title} note={ylabel ? `Vertical: ${ylabel}` : undefined} table={() => ({ cols: [xlabel || "x", ylabel || "y"], rows: x.map((v, i) => [sig(v), sig(y[i])]) })}><div ref={box}>{w > 0 && <svg width={W} height={H + 14} role="img" aria-label={title}>{ticks(...ey, 4).map((v, _, t) => <g key={v}><line x1={M.l} x2={W - M.r} y1={Y(v)} y2={Y(v)} stroke="var(--line)" /><text x={M.l - 8} y={Y(v) + 4} textAnchor="end">{axis(t)(v)}</text></g>)}{ticks(...ex, 6).map((v, _, t) => <text key={v} x={X(v)} y={H - 8} textAnchor="middle">{axis(t)(v)}</text>)}
    {x.map((v, i) => <circle key={i} cx={X(v)} cy={Y(y[i])} r={x.length > 400 ? 2 : 3.5} fill={C(0)} opacity={.55} />)}{fl && <path d={"M" + fl.map(([a, b]) => `${X(a)} ${Y(b)}`).join("L")} stroke="var(--ref)" strokeWidth={1.5} strokeDasharray="4 4" fill="none" />}<text x={W / 2} y={H + 9} textAnchor="middle">{xlabel}</text></svg>}</div></Frame>;
}
export function Surface({ title, x, y, z, xlabel, ylabel, zlabel }: { title?: string; x: number[]; y: number[]; z: number[][]; xlabel: string; ylabel: string; zlabel: string }) {
  useTheme();
  const [box, w] = useSize<HTMLDivElement>(), [a, setA] = useState({ yaw: -.7, pitch: .55 }), drag = useRef<number[]>(null);
  const [z0, z1] = ext(z.flat()), W = Math.max(w, 260), H = Math.min(420, W * .72), S = Math.min(W, H * 1.35) * .52, nx = x.length, ny = y.length;
  const P = (i: number, j: number, v: number) => { const u = i / (nx - 1) - .5, q = j / (ny - 1) - .5, h = ((v - z0) / (z1 - z0) - .5) * .62; const c = Math.cos(a.yaw), s = Math.sin(a.yaw), X = u * c - q * s, D = u * s + q * c; return [W / 2 + X * S * 1.15, H / 2 + D * Math.sin(a.pitch) * S - h * Math.cos(a.pitch) * S, D]; };
  const cells: { d: number; p: string; t: number }[] = [];
  const byY = z.length === ny;
  const at = (i: number, j: number) => (byY ? z[j][i] : z[i][j]);
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) { const v = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (!v.every(ok)) continue; const p = [P(i, j, v[0]), P(i + 1, j, v[1]), P(i + 1, j + 1, v[2]), P(i, j + 1, v[3])]; cells.push({ d: p.reduce((s, q) => s + q[2], 0), p: p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" "), t: (v.reduce((s, q) => s + q, 0) / 4 - z0) / (z1 - z0) }); }
  cells.sort((p, q) => p.d - q.d);
  const ax = [P((nx - 1) / 2, ny - 1, z0), P(nx - 1, (ny - 1) / 2, z0)];
  return <Frame title={title} note={`${zlabel}: de ${sig(z0, 3)} a ${sig(z1, 3)}. ${xlabel}: ${sig(x[0], 3)} a ${sig(x[nx - 1], 3)}. ${ylabel}: ${sig(y[0], 3)} a ${sig(y[ny - 1], 3)}. Arrastre o use las flechas para girar.`} table={() => ({ cols: [`${ylabel} \\ ${xlabel}`, ...x.filter((_, i) => i % Math.ceil(nx / 8) === 0).map((v) => sig(v, 3))], rows: y.map((v, j) => [sig(v, 3), ...x.map((_, i) => at(i, j)).filter((_, i) => i % Math.ceil(nx / 8) === 0).map((q) => sig(q, 4))]) })}>
    <div ref={box}>{w > 0 && <svg width={W} height={H} role="img" aria-label={title} tabIndex={0} style={{ cursor: "grab", touchAction: "none" }} onPointerDown={(e) => { drag.current = [e.clientX, e.clientY, a.yaw, a.pitch]; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { const d = drag.current; if (d) setA({ yaw: d[2] + (e.clientX - d[0]) / 160, pitch: Math.max(.1, Math.min(1.4, d[3] + (e.clientY - d[1]) / 200)) }); }} onPointerUp={() => (drag.current = null)}
      onKeyDown={(e) => { const k = { ArrowLeft: [-.1, 0], ArrowRight: [.1, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (k) { e.preventDefault(); setA((q) => ({ yaw: q.yaw + k[0], pitch: Math.max(.1, Math.min(1.4, q.pitch + k[1])) })); } }}>
      {cells.map((c, i) => <polygon key={i} points={c.p} fill={mix("var(--seq0)", "var(--seq1)", .1 + c.t * .8)} stroke="var(--panel)" strokeWidth={.5} />)}{[xlabel, ylabel].map((l, i) => <text key={l} x={ax[i][0]} y={Math.min(H - 4, ax[i][1] + 22)} textAnchor="middle">{l}</text>)}</svg>}</div></Frame>;
}
export function Chart({ c }: { c: Any }) {
  switch (c.type) {
    case "line": return <Line {...c} />; case "hist": return <Hist {...c} />; case "bar": return <Bars {...c} />; case "heatmap": return <Heat {...c} />; case "scatter": return <Scatter {...c} />; case "surface": return <Surface {...c} />;
    default: return null;
  }
}
export function Spark({ y, w = 90, h = 22 }: { y: Any[]; w?: number; h?: number }) {
  const v = y.filter(ok), [a, b] = ext(v);
  return <svg width={w} height={h} aria-hidden="true"><path d={"M" + v.map((q, i) => `${(i / Math.max(1, v.length - 1)) * w} ${h - 2 - ((q - a) / (b - a)) * (h - 4)}`).join("L")} fill="none" stroke="var(--s1)" strokeWidth={1.5} /></svg>;
}
export const Verdict = ({ s, t }: { s: "ok" | "warn" | "bad" | "off"; t: string }) => <p className="lead"><Status s={s}>{""}</Status> {t}</p>;
