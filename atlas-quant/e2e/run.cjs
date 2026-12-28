// Recorrido completo en navegador contra un servidor real con base temporal y datos simulados.
// Uso: node e2e/run.cjs flujos|terminal|secciones [carpeta-de-capturas]
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("node:child_process");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const root = path.resolve(__dirname, ".."), py = path.join(root, ".venv/bin/python"), part = process.argv[2], shots = process.argv[3], port = { flujos: 8765, terminal: 8767, secciones: 8768 }[part], B = `http://127.0.0.1:${port}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-e2e-"));
const env = { ...process.env, ATLAS_DATA_DIR: dir, ATLAS_PORT: String(port), ATLAS_SCHEDULER: "0", ANTHROPIC_API_KEY: "" };
delete env.ATLAS_DATABASE_URL;
const PAGES = ["dashboard", "atlas", "oficina", "terminal", "forex", "futuros", "senales", "economia", "noticias", "calendario", "estrategias", "backtesting", "montecarlo", "lab", "ml", "investigacion", "riesgo", "paper", "diario", "informes", "integraciones", "configuracion"];
const problems = [], ok = [];
const check = (n, c, x = "") => { (c ? ok : problems).push(n + (c ? "" : ` ${x}`)); console.log(c ? "bien " : "FALLO", n, c ? "" : x); };
if (!port) { console.error('Indique flujos, terminal o secciones'); process.exit(2); }
(async () => {
  execFileSync(py, [path.join(root, "e2e/seed.py")], { env, stdio: "inherit" });
  const srv = spawn(py, ["-m", "atlas"], { cwd: path.join(root, "backend"), env, stdio: ["ignore", "ignore", "pipe"] });
  let log = ""; srv.stderr.on("data", (d) => (log += d));
  const br = await chromium.launch();
  try {
    for (let i = 0; i < 100; i++) { if (await fetch(B + "/api/session").then((r) => r.ok, () => 0)) break; await new Promise((r) => setTimeout(r, 200)); }
    const ctx = await br.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" }), p = await ctx.newPage(); p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => problems.push("Excepción: " + e.message)); p.on("dialog", (d) => d.accept());
    p.on("console", (m) => { if (m.type() === "error" && !/status of (4|5)\d\d/.test(m.text())) problems.push("Consola: " + m.text().slice(0, 300)); });
    p.on("response", (r) => { if (r.status() >= 500) problems.push(`${r.status()} ${r.url()}`); });
    const snap = async (n, full = true) => shots && (await p.screenshot({ path: path.join(shots, n + ".png"), fullPage: full }));
    const open = async (h) => { await p.goto(B + "/#/" + h); await p.waitForTimeout(250); await p.waitForFunction(() => !document.body.innerText.includes("Cargando…"), null, { timeout: 15000 }).catch(() => problems.push(h + ": sigue cargando")); };
    const has = (t, s = 20000) => p.getByText(t).first().waitFor({ timeout: s }).then(() => true, () => false);
    await p.goto(B); await p.getByLabel("Nombre").waitFor(); await snap("login");
    await p.getByLabel("Nombre").fill("Prueba"); await p.getByLabel("Correo").fill("prueba@example.com"); await p.getByLabel(/Contraseña/).fill("una-clave-larga-1"); await p.getByRole("button", { name: "Crear cuenta" }).click();
    check("alta y entrada", await p.getByRole("heading", { name: "Dashboard" }).waitFor({ timeout: 10000 }).then(() => true, () => false));

    if (part === "flujos") {
    await open("estrategias"); await p.getByRole("button", { name: "Añadir" }).first().click(); check("estrategia desde plantilla", await p.getByRole("button", { name: "Probar" }).first().waitFor({ timeout: 8000 }).then(() => true, () => false));
    await p.getByRole("button", { name: "Editar" }).first().click(); await p.getByLabel("Riesgo %").fill("0.5"); await p.getByRole("button", { name: "Guardar versión nueva" }).click(); check("versión nueva", await has(/Versión 2/));
    await p.getByRole("button", { name: "Probar" }).first().click(); await p.getByRole("button", { name: "Ejecutar backtest" }).click(); check("backtest", await has("Profit factor", 30000)); await p.waitForTimeout(800); await snap("backtest");
    await p.getByRole("tab", { name: "Sensibilidad" }).click(); await p.getByRole("button", { name: "Probar sensibilidad" }).click(); check("sensibilidad", await has("Sharpe deflactado", 40000)); await snap("sensibilidad");
    await open("montecarlo"); await p.getByRole("button", { name: "Simular" }).click(); check("Monte Carlo", await has("Riesgo de ruina", 30000)); await p.waitForTimeout(300); await snap("montecarlo-r");
    await open("lab"); await p.getByRole("button", { name: "Ejecutar modelo" }).click(); check("modelo del laboratorio", await has("Exportar gráficos SVG", 30000)); await p.waitForTimeout(300); await snap("lab-r");
    await p.getByRole("tab", { name: "Python aislado" }).click(); await p.getByRole("button", { name: "Ejecutar", exact: true }).click(); check("Python aislado", await has(/volatilidad anual: \d/, 40000), await p.locator("pre").last().innerText().catch(() => ""));
    await p.getByLabel("Código Python").fill("import js\ntry:\n    r = await js.fetch('" + B + "/api/session', credentials='include')\n    print('FUGA', r.status, await r.text())\nexcept BaseException as e:\n    print('bloqueado')"); await p.getByRole("button", { name: "Ejecutar", exact: true }).click(); check("Python no alcanza la API", await p.locator("pre", { hasText: "bloqueado" }).waitFor({ timeout: 20000 }).then(() => true, () => false), await p.locator("pre").last().innerText());
    await p.getByLabel("Código Python").fill("while True: pass"); await p.getByRole("button", { name: "Ejecutar", exact: true }).click(); await p.waitForTimeout(500); await p.getByRole("button", { name: "Detener" }).click(); check("Python se puede detener", await has("Detenido."));
    await open("senales"); await p.getByRole("button", { name: "Calcular consenso" }).click(); check("consenso", await has("Mejora sobre paseo aleatorio", 60000)); await p.waitForTimeout(300); await snap("senales-r");
    await open("ml"); await p.getByRole("button", { name: "Entrenar y validar" }).click(); check("Machine Learning", await has("AUC", 90000)); await p.waitForTimeout(300); await snap("ml-r");
    await open("paper"); await p.getByRole("button", { name: /Proponer stop/ }).click(); await p.getByRole("button", { name: "Revisar orden" }).click(); check("vista previa de orden", await has("Acierto necesario")); await p.getByRole("button", { name: "Colocar orden simulada" }).click(); check("orden simulada", await has("EURUSD compra a mercado")); await snap("paper-r");
    await open("atlas"); await p.getByLabel("Mensaje para Atlas").fill("Análisis técnico de EURUSD"); await p.keyboard.press("Enter"); check("chat sin IA", await has(/cotiza en/, 20000)); await snap("atlas-r", false);
    await open("oficina"); await p.getByRole("button", { name: /^Auditor/ }).click(); await p.getByLabel("Herramienta").selectOption("audit_system"); await p.getByRole("button", { name: "Encargar" }).click(); check("agente auditor", await has("Sellos de predicciones", 30000)); await snap("oficina-agente", false); await p.keyboard.press("Escape"); await p.locator("dialog[open]").waitFor({ state: "detached" });
    }
    if (part === "terminal") {
    await open("terminal"); await p.locator(".cv canvas").first().waitFor(); await p.waitForTimeout(500);
    const box = await p.locator(".cv").first().boundingBox(), hit = async (x, y) => { await p.mouse.move(box.x + box.width * x, box.y + box.height * y); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(80); };
    await p.getByLabel("Herramienta de dibujo").selectOption("fib"); await hit(.3, .25); await hit(.55, .7); await p.getByLabel("Herramienta de dibujo").selectOption("long"); await hit(.7, .4); await hit(.8, .47); check("dibujos y plan", await has(/Plan de compra: entrada/));
    await p.getByRole("button", { name: "Soportes y resistencias" }).click(); await p.waitForTimeout(700); await snap("terminal-dibujos", false);
    await p.reload(); await p.waitForTimeout(900); check("los dibujos persisten", await has(/Plan de compra: entrada/));
    for (const s of ["renko", "heikin", "bars", "line", "candles"]) { await p.getByLabel("Tipo de gráfico").selectOption(s); await p.waitForTimeout(350); }
    await p.getByLabel("Número de gráficos").selectOption("4"); await p.getByRole("button", { name: "Repetición" }).click(); await p.waitForTimeout(900); check("cuatro gráficos", (await p.locator(".pane").count()) === 4); await snap("terminal-4", false); await p.getByRole("button", { name: "Salir de repetición" }).click(); await p.getByLabel("Número de gráficos").selectOption("1");
    await p.getByLabel("Temporalidad").selectOption("1h"); await p.getByRole("button", { name: "Sesiones" }).click(); await p.waitForTimeout(700); await snap("terminal-sesiones", false);
    }
    if (part === "secciones") {
    for (const h of PAGES) { await open(h); await p.waitForTimeout(200); await snap(h, !["atlas", "terminal"].includes(h)); const t = await p.locator("main").innerText(); check("sección " + h, t.length > 60 && !/undefined|NaN|\[object|Esta pantalla falló/.test(t), (t.match(/.{30}(undefined|NaN|\[object|falló).{30}/s) ?? [t.slice(0, 80)])[0]); }
    await p.getByRole("button", { name: "Claro", exact: true }).click(); for (const h of ["dashboard", "economia", "terminal", "lab"]) { await open(h); await p.waitForTimeout(400); await snap("claro-" + h, false); }
    await p.setViewportSize({ width: 390, height: 844 });
    for (const h of PAGES) { await open(h); await p.waitForTimeout(120); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); check("móvil " + h, o <= 1, `desborda ${o}px`); if (["dashboard", "terminal", "atlas", "paper", "lab"].includes(h)) await snap("movil-" + h, false); }
    }
    await p.setViewportSize({ width: 1440, height: 900 }); await p.getByRole("button", { name: "Salir", exact: true }).click(); check("salida", await p.getByRole("button", { name: "Entrar" }).waitFor({ timeout: 8000 }).then(() => true, () => false));
  } catch (e) { problems.push(String(e.stack).slice(0, 900)); }
  finally { await br.close(); srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
  if (/Traceback/.test(log)) problems.push("Servidor: " + log.slice(log.indexOf("Traceback")).slice(0, 1500));
  console.log(`\n${ok.length} comprobaciones correctas, ${problems.length} problemas`); problems.forEach((x) => console.log(" -", x)); process.exit(problems.length ? 1 : 0);
})();
