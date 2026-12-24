# Obra Clara

Aplicación para empresas de construcción: cotizaciones, costos, cambios firmados, cobros, cuadrilla, diario y permisos. Incluye usuarios por empresa, acceso para el capataz y un cerebro de inteligencia artificial que aprende de resultados anotados.

- `app/`: la aplicación. Funciona igual dentro de claude.ai (una persona) y servida por el servidor (varias empresas).
- `servidor/`: cuentas, permisos, datos y conexión con Claude. `node.js` para cualquier alojamiento con Node; `worker.js` para Cloudflare, sin probar todavía.
- `pruebas/`: `npm test`.

## Arrancar

Requiere Node 22.13 o más nuevo.

```
npm install
ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart
ANTHROPIC_API_KEY=... npm start
```

El servidor activa el cerebro solo si existe `ANTHROPIC_API_KEY`. Abre `http://127.0.0.1:3100`. El código para registrar empresas queda en `datos/codigo.txt`.

| Variable | Para qué |
|---|---|
| `DATOS` | Carpeta de la base de datos. Respáldala completa, con el servidor apagado. |
| `CODIGO_REGISTRO` | Código para registrar empresas |
| `HOST`, `PUERTO` | Dónde escucha; por defecto solo este equipo |
| `HTTPS=1`, `PROXY=1` | Detrás de un proxy con HTTPS. La cámara, la voz y la instalación en el teléfono exigen HTTPS. |
| `ANTHROPIC_API_KEY` | Activa el cerebro |
| `CONSULTAS_DIA` | Tope diario aproximado de consultas completas por empresa (40) |

Una consulta completa hace de 4 a 6 llamadas y puede tardar minutos: el proxy debe permitir respuestas largas.

## Quién ve qué

| | Dueño | Oficina | Capataz |
|---|---|---|---|
| Usuarios | Sí | No | No |
| Dinero de la empresa | Sí | Sí | No |
| Obras | Todas | Todas | Las asignadas |
| Consultar al cerebro | Sí | Sí | En sus obras, sin costos |
| Validar conocimiento | Sí | No | No |

## Cómo piensa y aprende

1. El director mira el caso y escoge especialistas. Cada uno opina por separado y el supervisor de calidad compara y resuelve contradicciones.
2. El código comprueba la respuesta: quita citas inexistentes, no acepta costos «del historial» si no hay historial y exige un profesional en electricidad, estructura, gas, excavación, altura, plomo o asbesto y soldadura.
3. Antes de responder se buscan (BM25, por palabras) las fichas técnicas y los trabajos parecidos de esa empresa. No es una base vectorial.
4. Un trabajo solo enseña cuando se anota su resultado. Con tres o más del mismo material se puede proponer una regla, que nace sin validar.
5. El investigador busca en internet cuando se le pide. Solo acepta páginas que la búsqueda devolvió y siempre las guarda sin validar.

Nada pasa de una empresa a otra. Las reglas están en `app/cerebro.js`.

## Todavía no existe

Investigación periódica automática, videos y renders, gemelo digital con planos y 3D, lectura de CAD o BIM y fotogrametría.
