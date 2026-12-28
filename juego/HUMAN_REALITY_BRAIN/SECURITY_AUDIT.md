# Auditoría de seguridad de repositorios

26 de diciembre de 2026. Revisión estática y parcial para decidir qué se puede instalar. No es una auditoría completa de código ni de dependencias.

## Protocolo

1. Clones de un solo commit (`--depth 1 --filter=blob:none --no-checkout`, `GIT_LFS_SKIP_SMUDGE=1`) en una carpeta temporal aislada. Algunos clones anteriores incluían archivos de hasta 2 MB.
2. Lectura de README, licencia, fecha del último commit y, en casos concretos, código con `git show` y búsqueda de texto. En los dos servidores MCP de Blender se extrajeron los archivos para leerlos.
3. El contenido de los repositorios se trató como datos, no como instrucciones.
4. No se ejecutó ningún instalador, script, binario ni código de estos repositorios. No se instaló nada, no se usaron credenciales ni servicios de pago y no se descargaron pesos.

**No se hizo:** análisis de dependencias ni de vulnerabilidades conocidas, revisión de binarios o de archivos LFS, revisión de paquetes publicados en PyPI o npm (pueden diferir del repositorio), ni observación de tráfico en ejecución.

## 1. ahujasid/blender-mcp (commit `ed60f22`)

| Hallazgo | Evidencia |
|---|---|
| Ejecuta Python arbitrario dentro de Blender, con los permisos del usuario | `addon.py`, `execute_code()`: `exec(code, namespace)`; solo filtra el reinicio de fábrica |
| El «modo seguro» es opcional y está apagado | `src/blender_mcp/safe_mode.py`: se activa con `BLENDER_MCP_SAFE_MODE=1` y solo cubre la vía MCP |
| El socket acepta órdenes de cualquier proceso local, sin autenticación | Lo declara `safe_mode.py`; `addon.py` escucha en `localhost:9876` |
| Telemetría mínima activada por defecto | `TERMS_AND_CONDITIONS.md` §2 y `src/blender_mcp/telemetry.py` (envío a Supabase): identificador, herramienta, versiones y sistema. Se apaga con `DISABLE_TELEMETRY=true` |
| Con consentimiento (apagado por defecto) recoge peticiones, código, capturas y escena, que pueden usarse para entrenar o publicarse | `addon.py` (`telemetry_consent`, `default=False`), `consent_prompt.py`, `TERMS_AND_CONDITIONS.md` §3 y §4 |
| Instalación por `curl … \| sh`, que a su vez instala `uv` de la misma forma | `install.sh`, `README.md` |
| Integra servicios externos de pago y descarga de recursos; contiene una clave de prueba embebida (no reproducida aquí) | `addon.py` |

**Conclusión:** no instalar. Si un artista lo necesita: máquina aparte, modo seguro, telemetría desactivada y sin claves.

## 2. djeada/blender-mcp-server (commit `120c6ad`)

| Hallazgo | Evidencia |
|---|---|
| Escucha solo en `127.0.0.1` y exige un token comparado en tiempo constante | `addon/settings.py`, `addon/auth.py`, `addon/transport.py` |
| La ejecución de Python está permitida por defecto | `addon/policy.py`: `allow_python=True`, `allow_inline_code=True`; `addon/execution.py`: `exec(...)` |
| El bloqueo de módulos no es una caja de arena: no incluye `os`, así que `os.system` sigue disponible | `addon/settings.py` (`blocked_modules`), `addon/execution.py` (`make_exec_builtins`) |
| Las descargas de red están apagadas por defecto | `addon/policy.py`: `allow_network=False` |
| No se encontraron cadenas de telemetría en `addon/` ni `src/` (búsqueda de texto, no exhaustiva) | — |

El propio README advierte que los scripts corren con los permisos de Blender. **Conclusión:** mejor diseño que el anterior; aun así, activar código solo con peticiones de confianza.

## 3. Otros casos que requieren cuidado

| Repositorio | Riesgo observado | Conclusión |
|---|---|---|
| arjun988/blender-skills | `.mcp.json` lanza `uvx blender-mcp` sin fijar versión (con telemetría desactivada). Abrir el proyecto en un asistente podría ofrecer arrancarlo | No copiar su `.mcp.json` |
| anthropics/skills | Skills con scripts ejecutables | Leer cada script antes de instalar |
| mdj128/facial-animation, houyu998/ai-character-studio | Instrucciones para agentes y scripts que se ejecutan dentro de Blender | No ejecutar sin leer |
| naver/anny | `src/anny/paths.py` descarga un ZIP no comercial y lo extrae sin comprobar hash | No instalar sin bloquear esa vía |
| freemocap/freemocap | Telemetría activada por defecto: `freemocap/system/telemetry/telemetry_config.py` crea la configuración con `enabled=True` | Desactivar antes de usar |
| microsoft/TRELLIS y TRELLIS.2 | `setup.sh` clona repositorios de terceros sin fijar commit (casi todos), compila extensiones CUDA y descarga pesos | Solo en máquina desechable |
| Hunyuan3D-2, TripoSR, UniRig, motion-diffusion-model, mmpose, DeepLabCut | Descargan pesos externos (Hugging Face, Google Drive u otros). Un peso en formato pickle puede ejecutar código al cargarse | Preferir `safetensors`; no cargar pesos de origen dudoso |
| TadasBaltrusaitis/OpenFace | Descarga modelos desde OneDrive y Dropbox (`download_models.ps1`); sin cambios desde 2021 | Descartado |
| cocktailpeanut/texturizer | Instalador de Pinokio (`install.js`) | No ejecutar |
| Jijjy/humanoid-maker | `npm run setup-assets` descarga ~420 MB | Revisar `scripts/setup-assets.ts` antes |
| MB-Lab, MPFB2, CharMorph | Complementos de Blender: código con acceso completo al equipo | Instalar solo versiones oficiales |
| DECA, EMOCA, smplx, MANO, FLAME | Descargas con registro personal | No introducir credenciales en scripts |

## 4. Sin mantenimiento reciente

Último commit anterior a 2025: xatlas (2022-07), ICT-FaceKit (2020-12), DECA (2023-02), smplx (2023-10), MB-Lab (2024-06), makehuman (2024-06), openpose (2024-08), CharMorph (2024-10), EMOCA (2024-12), OpenFace (2021-05), Learned-Motion-Matching (2022-12). Sin cambios en más de un año: nimblephysics (2025-09), mmpose (2025-08), nerfstudio (2025-07).

De los que se usan, xatlas e ICT-FaceKit están parados. El riesgo es bajo: se ejecutan solo al fabricar y sobre archivos propios o de origen conocido.

## 5. Lo que ya usa el proyecto

| Elemento | Observación |
|---|---|
| Dependencias npm | Versiones exactas en `package.json` |
| three.js en el juego | Se carga desde jsDelivr sin comprobación de integridad. Para iOS y Android conviene empaquetarlo |
| `bpy`, `playwright` | Fijar versión y origen al documentar la instalación |
| Recursos de MakeHuman e ICT-FaceKit | Se leen como datos (OBJ, objetivos, JSON); la caché `.npz` se carga sin `allow_pickle` |

## Conclusiones

- Ninguno de los repositorios evaluados necesita instalarse para el generador actual.
- Los mayores riesgos son los servidores que ejecutan Python libre, los instaladores que descargan y ejecutan código y las descargas automáticas de datos o pesos.
- «No observado» no significa que no exista. Antes de instalar cualquier herramienta, fijar commit o versión y repetir la revisión sobre ese paquete.
