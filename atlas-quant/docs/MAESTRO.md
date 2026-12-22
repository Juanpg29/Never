# Archivo maestro de ATLAS QUANT

Léalo antes de continuar el trabajo. Última revisión: 22-dic-2026.

## Objetivo

Plataforma cuantitativa real para Forex y futuros, con una IA central (Atlas) y 18 agentes que usan herramientas verificables. Regla principal: ninguna cifra inventada. Cada dato lleva fuente y fecha; cada predicción se sella antes de conocer el resultado.

## Arquitectura

| Pieza | Dónde | Por qué |
|---|---|---|
| API y servidor | `backend/atlas/api/app.py` (FastAPI) | Un solo proceso sirve API e interfaz |
| Base de datos | `db.py` (SQLAlchemy Core) | SQLite para una persona; PostgreSQL con `ATLAS_DATABASE_URL` |
| Datos | `data/providers.py`, `data/store.py` | Conectores y series con fuente, calidad y huella |
| Matemática | `quant/` | Backtesting, Monte Carlo, consenso, ML, 32 modelos de laboratorio |
| Estrategias | `strategy/`, `library.py` | Reglas verificables con versiones |
| Herramientas | `tools.py` | 29 herramientas comunes a la interfaz, los agentes y la IA |
| Agentes | `agents/roster.py`, `agents/atlas.py` | 18 agentes; bucle de conversación propio |
| Operativa | `paper.py`, `predict.py`, `reports.py`, `scheduler.py`, `jobs.py` | Simulación, predicciones selladas, informes, tareas |
| Interfaz | `frontend/src` (React, TypeScript) | 22 secciones; gráficos con Lightweight Charts |
| Pruebas | `backend/tests`, `e2e/` | Unidad, API y navegador |

## Decisiones

- La señal se calcula al cierre y se ejecuta en la apertura siguiente. Si una vela toca stop y objetivo, cuenta como stop.
- El consenso pondera por error fuera de muestra y responde «evidencia insuficiente» si no mejora al paseo aleatorio.
- La optimización descuenta el número de pruebas (Sharpe deflactado).
- El Python del usuario corre en su navegador, en un marco aislado sin acceso a la sesión ni a la API, con límite de 2 minutos.
- La IA solo puede proponer órdenes simuladas y cambios; aplicarlos exige confirmación.
- Quedan fuera Yahoo Finance y Forex Factory: sus condiciones no autorizan este uso.
- El BCE se lee de su archivo histórico oficial, porque su API de datos respondía 504 el 22-dic-2026.
- `LIVE_TRADING_ENABLED = False` y no existe código que envíe órdenes a un bróker.

## Estado por fase

| Fase | Estado |
|---|---|
| 1. Arquitectura, acceso y seguridad | Probada |
| 2. Datos | Probada con datos reales: BCE, FRED, CFTC, bancos centrales, arXiv. Twelve Data y OANDA escritos, sin probar en vivo (faltan claves) |
| 3. Terminal de mercados | Probada. Sin profundidad ni precios tic a tic |
| 4. Matemática y Quant Lab | Probada frente a valores conocidos y QuantLib |
| 5. Estrategias y backtesting | Probada |
| 6. Monte Carlo y riesgo | Probada, hasta un millón de trayectorias |
| 7. Consenso y Machine Learning | Probada. Sin LSTM, Transformers ni refuerzo |
| 8. Atlas AI | **Incompleta**: modo sin IA probado; conversación real probada solo con respuestas simuladas (falta clave) |
| 9. Oficina virtual | Agentes y herramientas probados; el razonamiento con IA depende de la fase 8 |
| 10. Economía | Parcial: falta el consenso de analistas (de pago) y el calendario pide la clave gratuita de FRED |
| 11. Paper Trading, diario e informes | Probada |
| 12. Despliegue | Imagen probada en GitHub Actions con los límites de un plan gratuito (0,1 de procesador, 512 MB, sin disco) y PostgreSQL. **Falta** que el propietario cree las cuentas de Neon y Render y publique con `render.yaml` |

## Pruebas del 22-dic-2026

- 45 pruebas del servidor en SQLite y las mismas 45 en PostgreSQL 16.
- 68 comprobaciones en navegador: flujos, terminal, 22 secciones en escritorio y móvil.
- Con datos reales de EURUSD a 5 días, el consenso respondió «evidencia insuficiente» (p = 0,70).

## Costos

Consultados el 22-dic-2026 en buscador, con fuentes que a veces no coinciden. Confirme antes de pagar. El detalle está en Integraciones.

| Servicio | Para qué | Costo |
|---|---|---|
| FRED, clave | Calendario económico | Gratis |
| OANDA demo o Twelve Data | Velas Forex intradía | Gratis, con límites |
| Anthropic | Conversación de Atlas | 4 USD de entrada y 20 USD de salida por millón de tokens; tope diario inicial de 5 USD |
| TradingView Essential | Enviar alertas a ATLAS | Unos 15 USD al mes |
| Databento Standard | Futuros CME en tiempo real y profundidad (sin conector todavía) | Unos 199 USD al mes |
| Trading Economics | Consenso económico (sin conector todavía) | Desde unos 149 USD al mes |

## Límites conocidos

- Con los datos del BCE hay un precio al día: sin máximos ni mínimos, los stops intradía no se pueden comprobar.
- Los índices de FRED son al contado, no los futuros ES, NQ o YM.
- numpy y pandas en el Python aislado se descargan de jsDelivr; aquí solo se probó Python base.
- La copia de seguridad descargable es solo para SQLite; con PostgreSQL use `pg_dump`.
- No se leen videos. Hull-White y opciones exóticas no están implementados.
- El proyecto comparte repositorio con otra aplicación; conviene separarlo.

## Siguientes tareas

1. Poner la clave de Anthropic y probar conversación, PDF e imágenes.
2. Poner claves de FRED y de OANDA o Twelve Data y probarlas en vivo.
3. Publicar gratis: base en Neon (1 GB) y app en Render con `render.yaml`. Se duerme tras 15 minutos sin visitas; no se borra nada. Alternativas descartadas: Hugging Face exige plan de pago para Docker; el disco de Render es de pago.
4. Conector de futuros (Databento), si se autoriza el gasto.
5. Acumular 30 predicciones resueltas antes de juzgar el consenso.
