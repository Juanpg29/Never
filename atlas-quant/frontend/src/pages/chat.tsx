import { useEffect, useRef, useState } from "react";
import { Any, api, num, usd, useGet } from "../lib";
import { go, useApp } from "../state";
import { Md, Note, Status, act, jobState } from "../ui";
import { Issues } from "./strategies";

type Msg = { role: string; text: string; files?: string[]; tools?: Any[]; cards?: Any[]; offline?: boolean };
const IDEAS = ["Revisión completa de EURUSD", "¿Qué dice el consenso sobre GBPUSD a 5 días?", "Panorama macro", "Compara mis estrategias", "Estado de riesgo"];

export default function Chat({ q }: { q: URLSearchParams }) {
  const { ai } = useApp(), list = useGet("/conversations"), [cid, setCid] = useState(q.get("id") ?? ""), [msgs, setMsgs] = useState<Msg[]>([]), [text, setText] = useState(""), [files, setFiles] = useState<File[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [speak, setSpeak] = useState(false);
  const end = useRef<HTMLDivElement>(null), stop = useRef<AbortController>(null), loaded = useRef("");
  useEffect(() => { if (!cid) { setMsgs([]); return; } if (loaded.current === cid) return; loaded.current = cid; api(`/conversations/${cid}`).then((m: Any[]) => setMsgs(fold(m))).catch((e) => setErr(e.message)); }, [cid]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [msgs]);
  useEffect(() => { const p = q.get("ask"); if (p) { history.replaceState(null, "", "#/atlas"); void send(p); } return () => { stop.current?.abort(); speechSynthesis?.cancel(); }; }, []);

  async function send(t = text) {
    t = t.trim(); if (!t || busy) return;
    setText(""); setErr(""); setBusy(true);
    const f = new FormData(); f.append("text", t); f.append("conversation_id", cid); f.append("screen", "Atlas AI"); files.forEach((x) => f.append("files", x));
    setMsgs((m) => [...m, { role: "user", text: t, files: files.map((x) => x.name) }, { role: "assistant", text: "", tools: [], cards: [] }]); setFiles([]);
    const patch = (fn: (m: Msg) => Msg) => setMsgs((m) => [...m.slice(0, -1), fn(m[m.length - 1])]);
    let full = "";
    try {
      const c = (stop.current = new AbortController());
      const r = await fetch("/api/chat", { method: "POST", headers: { "X-Atlas": "1" }, body: f, signal: c.signal });
      if (!r.ok) throw new Error((await r.json().catch(() => null))?.detail ?? "No se pudo enviar.");
      const rd = r.body!.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); const ev = buf.split("\n\n"); buf = ev.pop()!;
        for (const l of ev) {
          const e = JSON.parse(l.slice(6));
          if (e.type === "conversation") { loaded.current = e.id; setCid(e.id); }
          if (e.type === "mode") patch((m) => ({ ...m, offline: !e.ai }));
          if (e.type === "text") { full += e.delta; patch((m) => ({ ...m, text: m.text + e.delta })); }
          if (e.type === "tool") patch((m) => ({ ...m, tools: [...m.tools!.filter((x) => x.id !== e.id), e] }));
          if (e.type === "card") patch((m) => ({ ...m, cards: [...m.cards!, e] }));
          if (e.type === "error") setErr(e.detail);
        }
      }
      if (speak && full) say(full);
    } catch (e) { if ((e as Error).name !== "AbortError") setErr((e as Error).message); }
    setBusy(false); list.reload();
  }
  const SR = (window as Any).SpeechRecognition ?? (window as Any).webkitSpeechRecognition, [hear, setHear] = useState(false), rec = useRef<Any>(null);
  const listen = () => { if (hear) { rec.current?.stop(); return; } const r = (rec.current = new SR()); r.lang = navigator.language.startsWith("en") ? "en-US" : "es-US"; r.interimResults = true; let fin = ""; r.onresult = (e: Any) => { let s = ""; for (const x of e.results) s += x[0].transcript; fin = s; setText(s); }; r.onend = () => { setHear(false); if (fin) void send(fin); }; r.onerror = (e: Any) => { setHear(false); if (e.error !== "no-speech" && e.error !== "aborted") setErr("No se pudo usar el micrófono: " + e.error); }; r.start(); setHear(true); setSpeak(true); };
  return <div className="chat"><aside><div style={{ padding: "0 16px 12px" }}><button className="btn" onClick={() => { setCid(""); loaded.current = ""; setErr(""); }}>Nueva conversación</button></div>
    {list.data?.map((c: Any) => <button key={c.id} className="item" aria-current={c.id === cid || undefined} title={c.title} onClick={() => setCid(c.id)}>{c.title}</button>)}</aside>
    <div className="talk"><div className="msgs">
      {!msgs.length && <div className="stack" style={{ gap: 18 }}><h1>¿Qué quiere investigar?</h1><p className="mute prose">{ai ? "Atlas responde con los cálculos de la plataforma y cita la fuente y la fecha. Puede adjuntar un PDF, una imagen o código con su estrategia." : "Atlas funciona en modo sin IA: entiende órdenes concretas y ejecuta las herramientas reales. Para conversar, leer archivos y traducir estrategias hace falta una clave de Anthropic."}</p>{!ai && <div><a href="#/integraciones">Añadir la clave en Integraciones</a></div>}<div className="stack" style={{ gap: 6 }}>{IDEAS.map((i) => <button key={i} className="link" onClick={() => send(i)}>{i}</button>)}</div></div>}
      {msgs.map((m, i) => <div key={i}>{m.role === "user" ? <div className="me">{m.text}{!!m.files?.length && <div className="src">Adjunto: {m.files.join(", ")}</div>}</div> : <div className="stack">
        {!!m.tools?.length && <ul className="small">{m.tools.map((t, j) => <li key={j}><Status s={t.status ? (jobState(t.status) as Any) : t.ok ? "ok" : "bad"}>{t.agent ? `${t.agent}: ` : ""}{t.title}</Status></li>)}</ul>}
        {m.text ? <Md t={m.text} /> : busy && i === msgs.length - 1 && <p className="mute">Pensando…</p>}
        {m.cards?.map((c, j) => <Card key={j} c={c} />)}{m.offline && m.text && <p className="src">Respuesta del modo sin IA.</p>}</div>}</div>)}
      {err && <div><Note kind="err">{err}</Note></div>}<div ref={end} style={{ margin: 0 }} /></div>
      <div className="ask"><div className="stack" style={{ gap: 8 }}>{files.length > 0 && <div className="row small">{files.map((f) => <span key={f.name}>{f.name} <button className="link" onClick={() => setFiles(files.filter((x) => x !== f))}>quitar</button></span>)}</div>}
        <textarea aria-label="Mensaje para Atlas" style={{ minHeight: 56 }} value={text} placeholder="Pregunte, describa una estrategia o pida un análisis" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }} />
        <div className="row">{ai && <label className="btn">Adjuntar<input type="file" hidden multiple accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.md,.csv,.py,.pine,.mq5,.mq4,.cs,.json" onChange={(e) => { setFiles([...files, ...(e.target.files ?? [])].slice(0, 5)); e.target.value = ""; }} /></label>}
          {SR && <button className={`btn ${hear ? "on" : ""}`} title="El reconocimiento de voz lo hace su navegador; algunos envían el audio a su proveedor." onClick={listen}>{hear ? "Escuchando…" : "Hablar"}</button>}
          {"speechSynthesis" in window && <label className="c"><input type="checkbox" checked={speak} onChange={(e) => { setSpeak(e.target.checked); speechSynthesis.cancel(); }} />Leer respuestas</label>}
          {cid && <button className="link small" onClick={() => act(() => api(`/conversations/${cid}`, { method: "DELETE" }).then(() => { setCid(""); loaded.current = ""; list.reload(); }), "Conversación eliminada")}>Eliminar conversación</button>}
          <span style={{ flex: 1 }} />{busy ? <button className="btn" onClick={() => stop.current?.abort()}>Detener</button> : <button className="btn main" onClick={() => send()} disabled={!text.trim()}>Enviar</button>}</div></div></div>
    </div></div>;
}
function fold(m: Any[]): Msg[] {
  const out: Msg[] = [];
  for (const x of m) {
    const l = out.at(-1);
    if (x.role === "tools") { if (l?.role === "assistant") { l.tools = [...(l.tools ?? []), ...(x.tools ?? [])]; l.cards = [...(l.cards ?? []), ...(x.cards ?? [])]; } }
    else if (x.role !== "user" && l?.role === "assistant") l.text += (l.text && x.text ? "\n\n" : "") + x.text;
    else out.push({ role: x.role === "user" ? "user" : "assistant", text: x.text, files: x.files, tools: [], cards: [], offline: x.offline });
  }
  return out;
}
function say(t: string) {
  const u = new SpeechSynthesisUtterance(t.replace(/\$[^$]*\$|[*#`|]/g, " ").slice(0, 3000)); u.lang = "es-US";
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith("es")); if (v) u.voice = v; speechSynthesis.speak(u);
}
function Card({ c }: { c: Any }) {
  const [done, set] = useState(false), d = c.data;
  if (c.kind === "strategy") return <div className="note stack"><b>Borrador: {d.spec.name}</b><Md t={d.description} /><Issues list={d.issues} />{done ? <p>Guardada. <a href="#/estrategias">Ver estrategias</a></p> : <div><button className="btn main" onClick={() => act(() => api("/strategies", { body: { spec: d.spec, note: "Borrador de Atlas" } }).then(() => set(true)), "Estrategia guardada")}>Guardar estrategia</button></div>}</div>;
  if (c.kind === "order") return <div className="note stack"><b>Propuesta simulada: {d.side === "long" ? "compra" : "venta"} de {num(d.qty, 2)} {d.unit_label} de {d.symbol}</b><p>Entrada {d.entry}, stop {d.stop}{d.target ? `, objetivo ${d.target}` : ""}. Arriesga {usd(d.risk_usd)}. {d.allowed ? "Pasa los controles de riesgo." : "No pasa los controles de riesgo."}</p><div><button className="btn" onClick={() => go("paper", { symbol: d.symbol, side: d.side, stop: d.stop, target: d.target, type: d.type, price: d.entry, tf: d.tf })}>Revisar y confirmar</button></div></div>;
  if (c.kind === "memory") return <div className="note stack"><p>Atlas quiere recordar: «{d.text}». En esta conversación hay textos de terceros; confírmelo solo si es su intención.</p>{done ? <p>Guardado.</p> : <div><button className="btn" onClick={() => act(() => api("/memories", { body: d }).then(() => set(true)))}>Recordar</button></div>}</div>;
  return null;
}
