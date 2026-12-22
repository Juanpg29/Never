import { CandlestickSeries, BarSeries, HistogramSeries, LineSeries, createChart, createSeriesMarkers, type IChartApi, type ISeriesApi, type UTCTimestamp } from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import { Any, css, date, sig, useGet, useTheme } from "./lib";
import { SRC } from "./ui";

export type Drawing = { id: string; type: "hline" | "trend" | "zone" | "fib" | "long" | "short"; a: [number, number]; b?: [number, number]; rr?: number };
export type PaneState = { symbol: string; tf: string; style: string; inds: string[]; compare: string; levels: boolean; sessions: boolean };
export type Plan = { entry: number; stop: number; target?: number | null };
export const TFS = ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w"];
const OVER = new Set(["sma", "ema", "bollinger", "donchian"]);
const FIB = [0, .236, .382, .5, .618, .786, 1];
const line = (i: number) => css(`--s${(i % 8) + 1}`);

export function ChartPane({ st, active, focus, tool, onDraw, drawings, replay, plan, digits, trades }: { st: PaneState; active?: boolean; focus?: () => void; tool?: string | null; onDraw?: (d: Drawing) => void; drawings?: Drawing[]; replay?: number | null; plan?: Plan | null; digits: number; trades?: Any[] }) {
  const theme = useTheme(), host = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const q = useGet(`/bars?symbol=${st.symbol}&tf=${st.tf}&style=${st.style === "heikin" || st.style === "renko" ? st.style : "candles"}&ind_=${encodeURIComponent(st.inds.join(";"))}`, 60000);
  const cmp = useGet(st.compare ? `/bars?symbol=${st.compare}&tf=${st.tf}` : null), lv = useGet(st.levels ? `/levels?symbol=${st.symbol}&tf=${st.tf}` : null), ses = useGet(st.sessions ? "/sessions" : null);
  const chart = useRef<{ c: IChartApi; main: ISeriesApi<Any>; ts: number[] }>(null), [leg, setLeg] = useState<number | null>(null), pending = useRef<[number, number] | null>(null), hover = useRef<[number, number] | null>(null);
  const live = useRef<Any>({}); live.current = { drawings, tool, sessions: st.sessions && ses.data, tf: st.tf, plan };
  const d = q.data, n = d ? (replay != null ? Math.max(30, Math.round(d.ts.length * replay)) : d.ts.length) : 0;

  useEffect(() => {
    if (!d || !host.current) return;
    const ts: number[] = []; for (let i = 0; i < n; i++) ts.push(i && d.ts[i] <= ts[i - 1] ? ts[i - 1] + 1 : d.ts[i]);
    const T = (i: number) => ts[i] as UTCTimestamp, prev = chart.current?.c.timeScale().getVisibleLogicalRange();
    const c = createChart(host.current, { autoSize: true, layout: { background: { color: css("--panel") }, textColor: css("--mute"), fontFamily: "Archivo Variable, sans-serif", fontSize: 12, panes: { separatorColor: css("--line2") } }, grid: { vertLines: { color: css("--line") }, horzLines: { color: css("--line") } }, rightPriceScale: { borderColor: css("--line2") }, timeScale: { borderColor: css("--line2"), timeVisible: !["1d", "1w"].includes(st.tf), rightOffset: 6 }, crosshair: { mode: 0 }, localization: { locale: "es" } });
    const pf = { type: "price" as const, precision: digits, minMove: 10 ** -digits }, up = css("--up"), dn = css("--down");
    const candle = { upColor: up, downColor: dn, borderUpColor: up, borderDownColor: dn, wickUpColor: up, wickDownColor: dn };
    // Con un solo precio por vela no hay cuerpo ni mechas que dibujar.
    const isLine = st.style === "line" || ((st.style === "candles" || st.style === "bars") && d!.meta.quality !== "ohlc");
    const main: ISeriesApi<Any> = isLine ? c.addSeries(LineSeries, { color: line(0), lineWidth: 2, priceFormat: pf }) : st.style === "bars" ? c.addSeries(BarSeries, { upColor: up, downColor: dn, priceFormat: pf }) : c.addSeries(CandlestickSeries, { ...candle, priceFormat: pf });
    main.setData(ts.map((_, i) => (isLine ? { time: T(i), value: d.c[i] } : { time: T(i), open: d.o[i], high: d.h[i], low: d.l[i], close: d.c[i] })));
    if (d.v) { const v = c.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, color: css("--line2"), lastValueVisible: false, priceLineVisible: false }); v.setData(ts.map((_, i) => ({ time: T(i), value: d.v[i] }))); c.priceScale("vol").applyOptions({ scaleMargins: { top: .85, bottom: 0 } }); }
    let k = isLine ? 1 : 0, pane = 0;
    for (const ind of d.indicators) {
      const p = OVER.has(ind.type) ? 0 : ++pane;
      for (const [name, y] of Object.entries<Any>(ind.outputs)) {
        const col = line(k++), data = ts.map((_, i) => (y[i] == null ? { time: T(i) } : { time: T(i), value: y[i] }));
        const o = { priceLineVisible: false, lastValueVisible: p > 0, title: p > 0 && name === "value" ? ind.key.split(":")[0].toUpperCase() : "" };
        if (name === "hist") c.addSeries(HistogramSeries, { ...o, color: css("--line2") }, p).setData(data); else c.addSeries(LineSeries, { ...o, color: col, lineWidth: 1 }, p).setData(data);
      }
    }
    if (pane) c.panes().forEach((p, i) => p.setStretchFactor(i ? 1 : 3));
    if (cmp.data) {
      const m = new Map<number, number>(cmp.data.ts.map((t: number, i: number) => [t, cmp.data.c[i]]));
      c.addSeries(LineSeries, { color: line(1), lineWidth: 2, title: st.compare }).setData(ts.filter((t) => m.has(t)).map((t) => ({ time: t as UTCTimestamp, value: m.get(t)! })));
      c.priceScale("right").applyOptions({ mode: 2 });
    }
    const pl = (price: number, title: string, color: string, dash = 2) => main.createPriceLine({ price, title, color, lineWidth: 1, lineStyle: dash, axisLabelVisible: true });
    if (replay == null) lv.data?.levels.forEach((l: Any) => pl(l.price, `${l.kind} ×${l.touches}`, css("--ref")));
    if (plan) { pl(plan.entry, "Entrada", css("--accent"), 0); pl(plan.stop, "Stop", dn, 0); if (plan.target) pl(plan.target, "Objetivo", up, 0); }
    if (trades?.length) {
      const near = (t: number) => { let a = 0, b = ts.length - 1; while (b > a) { const m = (a + b + 1) >> 1; if (ts[m] <= t) a = m; else b = m - 1; } return T(a); };
      createSeriesMarkers(main, trades.flatMap((t) => [{ time: near(t.entry_ts), position: t.side === "long" ? "belowBar" : "aboveBar", shape: t.side === "long" ? "arrowUp" : "arrowDown", color: css("--accent") }, ...(t.exit_ts ? [{ time: near(t.exit_ts), position: "inBar", shape: "circle", color: (t.net ?? t.pnl) > 0 ? up : dn }] : [])] as Any[]).sort((a: Any, b: Any) => a.time - b.time));
    }
    c.subscribeCrosshairMove((e) => setLeg(e.time ? Math.round(e.logical ?? 0) : null));
    if (prev && replay != null) c.timeScale().setVisibleLogicalRange({ from: n - (prev.to - prev.from) + 4, to: n + 4 }); else if (prev && chart.current?.ts.length === ts.length) c.timeScale().setVisibleLogicalRange(prev); else c.timeScale().setVisibleLogicalRange({ from: Math.max(0, n - 180), to: n + 6 });
    chart.current = { c, main, ts };
    let raf = 0, last = "";
    const loop = () => { raf = requestAnimationFrame(loop); const r = c.timeScale().getVisibleLogicalRange(), k = `${r?.from},${r?.to},${main.priceToCoordinate(d.c[0])},${main.priceToCoordinate(d.c[n - 1])},${host.current?.clientWidth},${host.current?.clientHeight},${hover.current},${pending.current},${live.current.drawings?.length},${live.current.sessions ? 1 : 0},${live.current.drawings?.at(-1)?.id}`; if (k !== last) { last = k; paint(); } };
    loop();
    return () => { cancelAnimationFrame(raf); c.remove(); };
  }, [d, n, st.style, st.compare, cmp.data, lv.data, theme, plan, digits, trades]);

  const xOf = (t: number) => { const { c, ts } = chart.current!; let a = 0, b = ts.length - 1; while (b > a) { const m = (a + b + 1) >> 1; if (ts[m] <= t) a = m; else b = m - 1; } const step = ts.length > 1 ? (ts[ts.length - 1] - ts[0]) / (ts.length - 1) : 1; return c.timeScale().logicalToCoordinate((t > ts[ts.length - 1] ? ts.length - 1 + (t - ts[ts.length - 1]) / step : a) as Any); };
  const at = (e: React.PointerEvent): [number, number] | null => { const h = chart.current; if (!h) return null; const b = e.currentTarget.getBoundingClientRect(), l = h.c.timeScale().coordinateToLogical(e.clientX - b.left), p = h.main.coordinateToPrice(e.clientY - b.top); if (l == null || p == null) return null; const i = Math.max(0, Math.min(h.ts.length - 1, Math.round(l as number))); return [h.ts[i], +(p as number).toFixed(digits)]; };
  function paint() {
    const h = chart.current, el = cv.current, L = live.current; if (!h || !el || !host.current) return;
    const W = host.current.clientWidth, H = host.current.clientHeight, r = devicePixelRatio; el.width = W * r; el.height = H * r; el.style.width = W + "px"; el.style.height = H + "px";
    const g = el.getContext("2d")!; g.scale(r, r); g.clearRect(0, 0, W, H); g.font = "12px 'Archivo Variable', sans-serif";
    const right = W - h.c.priceScale("right").width(); g.save(); g.beginPath(); g.rect(0, 0, right, H - 26); g.clip();
    const Y = (p: number) => h.main.priceToCoordinate(p) ?? -999, ink = css("--accent"), txt = css("--text");
    if (L.sessions && !["1d", "1w", "4h"].includes(L.tf)) {
      const vr = h.c.timeScale().getVisibleLogicalRange()!; const from = Math.max(0, Math.floor(vr.from as number)), to = Math.min(h.ts.length - 1, Math.ceil(vr.to as number));
      if (to - from < 3000) Object.values<Any>(L.sessions).forEach((s, k) => { const fmt = new Intl.DateTimeFormat("en", { hour: "numeric", hourCycle: "h23", timeZone: s.tz }); let run: number | null = null; g.fillStyle = line(k); g.globalAlpha = .07; for (let i = from; i <= to + 1; i++) { const on = i <= to && ((x) => x >= s.start && x < s.end)(+fmt.format(h.ts[i] * 1000)); if (on && run == null) run = i; if (!on && run != null) { const a = h.c.timeScale().logicalToCoordinate(run as Any)!, b = h.c.timeScale().logicalToCoordinate((i - 1) as Any)!; g.fillRect(a, 0, b - a, H); if (b - a > 62) { g.globalAlpha = .9; g.fillText(s.name, a + 3, H - 32 - k * 14); } g.globalAlpha = .07; run = null; } } }); g.globalAlpha = 1;
    }
    const all: Drawing[] = [...(L.drawings ?? [])];
    if (pending.current && hover.current && L.tool) all.push({ id: "tmp", type: L.tool, a: pending.current, b: hover.current, rr: 4 });
    for (const w of all) {
      const y = Y(w.a[1]), x = xOf(w.a[0]) ?? 0; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = 1.5;
      if (w.type === "hline") { g.beginPath(); g.moveTo(0, y); g.lineTo(right, y); g.stroke(); g.fillStyle = txt; g.fillText(w.a[1].toFixed(digits), 6, y - 5); continue; }
      if (!w.b) continue;
      const x2 = xOf(w.b[0]) ?? 0, y2 = Y(w.b[1]);
      if (w.type === "trend") { g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); }
      if (w.type === "zone") { g.globalAlpha = .15; g.fillRect(Math.min(x, x2), Math.min(y, y2), Math.abs(x2 - x), Math.abs(y2 - y)); g.globalAlpha = 1; g.strokeRect(Math.min(x, x2), Math.min(y, y2), Math.abs(x2 - x), Math.abs(y2 - y)); }
      if (w.type === "fib") for (const f of FIB) { const p = w.b[1] + (w.a[1] - w.b[1]) * f, z = Y(p); g.globalAlpha = f === 0 || f === 1 ? 1 : .7; g.beginPath(); g.moveTo(Math.min(x, x2), z); g.lineTo(Math.max(x, x2) + 60, z); g.stroke(); g.globalAlpha = 1; g.fillStyle = txt; g.fillText(`${(f * 100).toFixed(1)}%  ${p.toFixed(digits)}`, Math.min(x, x2) + 4, z - 4); g.fillStyle = ink; }
      if (w.type === "long" || w.type === "short") {
        const dist = Math.abs(w.a[1] - w.b[1]), s = w.type === "long" ? 1 : -1, sl = w.a[1] - s * dist, tp = w.a[1] + s * dist * (w.rr ?? 4), wd = Math.max(90, Math.abs(x2 - x));
        for (const [p, c, t] of [[sl, "--down", "Stop"], [tp, "--up", `Objetivo 1:${w.rr ?? 4}`]] as [number, string, string][]) { g.fillStyle = css(c); g.globalAlpha = .16; g.fillRect(x, Math.min(y, Y(p)), wd, Math.abs(Y(p) - y)); g.globalAlpha = 1; g.fillStyle = txt; g.fillText(`${t} ${p.toFixed(digits)}`, x + 5, Y(p) + (p > w.a[1] ? 14 : -5)); }
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + wd, y); g.stroke();
      }
    }
    g.restore();
  }
  const i = leg != null && leg >= 0 && leg < n ? leg : n - 1;
  const chg = d && i > 0 ? d.c[i] / d.c[i - 1] - 1 : null;
  return <div className={`pane ${active ? "act" : ""}`} onPointerDownCapture={focus}>
    <div className="phead"><b>{st.symbol}</b><span className="mute">{st.tf}</span>{d && i >= 0 && <>{st.style !== "line" && d.meta.quality === "ohlc" && <span className="mute">A {d.o[i].toFixed(digits)}&ensp;Máx {d.h[i].toFixed(digits)}&ensp;Mín {d.l[i].toFixed(digits)}</span>}<span>C <b>{d.c[i].toFixed(digits)}</b></span>{chg != null && <span className={chg >= 0 ? "up" : "down"}>{(chg * 100).toFixed(2)}%</span>}
      {d.indicators.filter((x: Any) => OVER.has(x.type)).map((x: Any) => <span key={x.key} className="mute">{x.key.replace("n=", "")} {sig(Object.values<Any>(x.outputs)[0][i], digits + 1)}</span>)}
      <span className="mute" style={{ marginLeft: "auto" }}>{SRC[d.meta.source] ?? d.meta.source} · {date(d.ts[i])}{replay != null ? " · REPETICIÓN" : d.meta.freshness !== "reciente" ? " · histórico" : ""}</span></>}</div>
    <div className={`cv ${tool ? "drawing" : ""}`}>
      <div ref={host} style={{ position: "absolute", inset: 0 }} />
      <canvas ref={cv} className="draw" onPointerMove={(e) => { hover.current = at(e); }} onPointerDown={(e) => { const p = at(e); if (!p || !tool || !onDraw) return; if (tool === "hline") onDraw({ id: crypto.randomUUID(), type: "hline", a: p }); else if (!pending.current) pending.current = p; else { onDraw({ id: crypto.randomUUID(), type: tool as Any, a: pending.current, b: p, ...(tool === "long" || tool === "short" ? { rr: 4 } : {}) }); pending.current = null; } }} />
      {!d && <div style={{ padding: 20, position: "relative", zIndex: 5, maxWidth: 460 }}>{q.error ? <div className="stack"><p>{q.error}</p><p><a href="#/integraciones">Ir a Integraciones</a></p></div> : <p className="mute">Cargando…</p>}</div>}
    </div></div>;
}
