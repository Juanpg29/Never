// Copia el intérprete de Python (WebAssembly) a la carpeta pública: así no depende de terceros para arrancar.
import { cpSync, mkdirSync } from "node:fs";
mkdirSync("public/pyodide", { recursive: true });
for (const f of ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "pyodide-lock.json", "python_stdlib.zip"]) cpSync(`node_modules/pyodide/${f}`, `public/pyodide/${f}`);
