# Tono en Vivo

**Sitio:** <https://tono-en-vivo.fg462rdswk.workers.dev>

El pianista toca su teclado conectado por USB. Los demás músicos ven en su celular la tonalidad, el acorde y el bajo, sin tocar nada.

```
Teclado ──USB MIDI──▶ Navegador del pianista ──▶ Sala en Cloudflare ──▶ Celulares
                      (reconoce los acordes)      (solo reparte el estado)
```

El análisis ocurre en la computadora del pianista: si se cae internet, su pantalla sigue funcionando. No se usa micrófono, cámara ni cuenta de usuario.

## Probarla en su computadora

Necesita [Node.js 24 LTS o 22.12+](https://nodejs.org) y [Git](https://git-scm.com). En la Terminal (Mac) o PowerShell (Windows):

```
git clone -b claude/determined-pascal-kjxt5r https://github.com/Juanpg29/Never.git
cd Never/tono-en-vivo
npm ci
npm run inicio
```

Abra <http://localhost:8787/lider> en **Chrome o Edge**. Sin teclado a mano, use «Probar sin teclado».

**Con celulares en el mismo wifi, sin publicar:** use `npm run inicio:red` en vez de `npm run inicio`. Busque la dirección IP de la computadora (`ipconfig` en Windows, `ipconfig getifaddr en0` en Mac) y escríbala en «Dirección que abrirán los teléfonos», por ejemplo `http://192.168.1.20:8787`. El pianista sigue usando `localhost`, porque MIDI exige una página segura. Los celulares, por HTTP, no pueden mantener la pantalla encendida: para tocar en vivo, publique.

## Conectar el teclado

1. Encienda el teclado y conéctelo a la computadora con un **cable USB de datos**. Casi todos usan el puerto cuadrado (USB-B) rotulado **USB TO HOST** o **USB COMPUTER**. El puerto TO DEVICE es para memorias y no sirve.
2. **Windows:** en Administrador de dispositivos debe aparecer el teclado. Si no aparece, instale el controlador USB-MIDI del fabricante (Yamaha, Roland, Casio, Korg).
   **Mac:** abra Configuración de Audio y MIDI → Ventana → Mostrar estudio MIDI. El teclado debe verse sin atenuar. Normalmente no hace falta controlador.
3. Abra `/lider` en Chrome o Edge, pulse **Conectar teclado** y acepte el permiso MIDI. Las próximas veces se conecta sola.
4. Toque una tecla y pise el pedal. El panel debe decir «Conexión correcta» y mostrar la nota, el canal y el pedal. Si el teclado aparece como varias entradas MIDI, la app elige sola la que envía las notas.
5. Toque un Do. Si lo que se oye no es Do (teclado transpuesto o en otra afinación), ajuste **Transposición del teclado** hasta que coincida. Se recuerda para ese teclado.

| Qué pasa | Qué hacer |
|---|---|
| No aparece en la lista | Pruebe otro cable, revise que sea USB TO HOST, instale el controlador y vuelva a cargar la página. |
| Aparece, pero no llegan notas | Active MIDI por USB en el menú del teclado y elija «Todos» los canales. Algunos teclados envían solo audio por USB: eso suena, pero no informa las teclas. |
| «Otro programa tiene el teclado ocupado» | Cierre el DAW u otra pestaña que lo use y pulse **Reintentar**. |
| Llegan notas, pero no salen acordes | Los filtros de canal o de rango las descartan: pulse **Escuchar todo**. |
| El permiso está bloqueado | Pulse el icono a la izquierda de la dirección, permita «Dispositivos MIDI» y recargue. |
| Solo tiene MIDI OUT redondo | Use una interfaz MIDI a USB: MIDI OUT del teclado → MIDI IN de la interfaz. |
| Usa iPhone o iPad para dirigir | No funciona: iOS no ofrece MIDI en el navegador. Como pantalla de músico sí funciona. |

## Publicarla en internet

Necesita una cuenta gratuita de Cloudflare.

```
npx wrangler login
npm run publicar:simular
npm run publicar
```

El último comando muestra la dirección pública (`https://tono-en-vivo.<su-subdominio>.workers.dev`). El QR usará esa dirección automáticamente.

**Dominio propio** (debe estar administrado en su cuenta de Cloudflare): agregue esto en `wrangler.jsonc`, con su dominio, y publique de nuevo.

```jsonc
"routes": [{ "pattern": "tono.sudominio.com", "custom_domain": true }],
```

**Clave para crear salas** (recomendada, así nadie más gasta su cuota): `npx wrangler secret put CLAVE_LIDER`. Los músicos no la necesitan. Para probarla localmente, copie `.dev.vars.example` como `.dev.vars`.

**No publique durante una presentación.** Las páginas abiertas no se recargan, pero la publicación reinicia las conexiones y cada pantalla tarda unos segundos en volver.

### Costos y límites

Según la [página de precios de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/), consultada en diciembre de 2026:

- **Plan gratuito:** 100.000 solicitudes y 13.000 GB-s al día. Calculo unas 28 horas de sala activa por día. Si se agota, la app deja de responder hasta las 00:00 UTC, pero no genera cobros.
- **Plan de pago:** desde 5 USD al mes, con 1 millón de solicitudes y 400.000 GB-s incluidos; el exceso se cobra.
- Límites propios: 80 músicos por sala, sala de 12 horas, código corto de 4 horas, 20 salas nuevas cada 10 minutos por red. Las horas se cambian en `wrangler.jsonc`.

## Ensayo de cinco minutos

1. Conecte el USB, abra `/lider`, pulse **Conectar teclado** y acepte el permiso.
2. Toque una tecla y pise el pedal: revise que el panel los muestre.
3. Toque un Do y confirme la transposición.
4. Pulse **Crear sala**. Una dos celulares con el QR; el segundo puede entrar con el código.
5. Pulse **Dar el tono** (tecla T) y toque un Re. En los celulares debe leerse «Re».
6. Pulse **Volver a automático** y toque Do con el Mi abajo. Debe leerse **C/E, Do con bajo en Mi**.
7. Toque C F G7 C hasta ver «Do mayor». Pase a Re mayor con A7, D y G: la tonalidad cambia tras varios acordes.
8. Ponga un celular en modo avión diez segundos y quítelo: debe volver solo al acorde actual.

## Repertorio y hoja de acordes

En **Canciones** guarde el nombre y el tono. Al elegir una, la banda ve ambos antes de la primera nota, y los cambios de tono se siguen detectando. Mientras toca, la hoja se escribe sola: las partes salen de las señales y las vueltas repetidas se pliegan (×2). Puede guardarla, copiarla o imprimirla. No registra compases ni letra; para eso, grabe una partitura.

Las canciones se guardan en el navegador del pianista: no pasan a otra computadora y se pierden si borra los datos del sitio.

## Grabar una partitura y tocarla todos juntos

1. En **Partitura**, ponga el tempo (o púlselo en «Marcar tempo») y el compás: 4/4, 3/4, 2/4 o 6/8.
2. **Grabar partitura.** Suenan los pulsos de entrada y después la app escribe lo que toca. **Terminar grabación** al acabar.
3. Revise. Puede cambiar la tonalidad, simplificar a corcheas, mover la barra un pulso, escucharla, imprimirla o descargarla para MuseScore (MusicXML).
4. **Guardar y abrir a la banda.** Todos los celulares pasan a la partitura con los acordes encima: el teclado ve las dos manos; el bajo, su línea; los demás, la melodía. Cada uno, transportado a su instrumento.
5. **Tocar juntos** cuenta la entrada y marca el compás en todas las pantallas. Un toque en un compás lleva a todos allí.

Límites: hace falta seguir el metrónomo; sin él no hay forma segura de saber dónde va cada barra (para tocar libre está la hoja de acordes). No escribe tresillos, y cada mano se escribe a una voz: si una nota larga suena bajo una melodía en la misma mano, se acorta. Conviene revisar la partitura antes de usarla; para corregir notas sueltas, use MuseScore.

## Entrar con un instrumento

Al entrar por QR o por código, cada músico elige qué toca. La app ajusta el transporte, la vista y la partitura, y el líder ve la lista de instrumentos en **Sala**. Se cambia en **Mi vista**.

## Los doce agentes

En **Agentes**, doce especialistas revisan lo que toca o una canción guardada: Armonía, Tonalidad, Partitura, Arreglos, Rearmonización, Bajo, Guitarra, Voces, Batería, Vientos, Ensayo y Repertorio. Se actualizan solos cuando la canción cambia, y cada informe se puede copiar para mandárselo a un músico.

Son reglas de teoría musical (`src/cliente/agentes.ts`), no un modelo de IA generativa: no cuestan nada, no envían la canción a ningún servicio y no conversan ni aprenden por su cuenta. Solo trabajan con su ventana abierta, así que no retrasan los acordes en vivo. Son sugerencias; no cambian nada de lo que ve la banda.

## Durante la canción

| Control | Tecla | Para qué |
|---|---|---|
| Dar el tono | T | La próxima nota o acorde fija el tono. También se asigna a un botón MIDI. |
| Fijar tonalidad | F | Deja quieta la tonalidad detectada. |
| Corregir | | Elegir la tonalidad a mano. |
| Volver a automático | | Quitar lo fijado. |
| Nueva canción | Shift+N | Empezar de cero. |
| Pausar | P | La banda ve «En pausa» y no recibe lo que toque. |
| Señales a la banda | 1 a 9 | Intro, verso, coro, puente, final, otra vez, suave, fuerte, solo piano. |
| Limpiar notas | | Si una nota queda pegada. |

El tono aparece con el **primer acorde**, marcado «Probable». Si la canción no empezó en su tónica, se corrige solo en los acordes siguientes y pasa a «Estable». Para no depender de eso, use **Dar el tono**.

## Pruebas y mediciones

```
npm run tipos        # tipos
npm test             # motor musical y servidor
npx playwright install chromium   # solo la primera vez
npm run test:e2e     # líder y músicos en navegadores reales
npm run medir        # latencia con diez receptores
```

Resultados completos en [`resultados/`](resultados).

**Latencia**, 150 acordes por 10 receptores (1.500 muestras), Chromium y servidor en la misma computadora, teclado simulado:

| Etapa | Mediana | p95 |
|---|---|---|
| Detección (incluye la ventana de 30 ms) | 31 ms | 31 ms |
| Comunicación | 6 ms | 13 ms |
| Renderizado | 15 ms | 27 ms |
| **Desde la última nota hasta la pantalla** | **52 ms** | **65 ms** |

Contra el sitio publicado en Cloudflare, con 2 receptores y 56 muestras: mediana 96 ms, p95 102 ms. La medición con 10 receptores (`latencia-internet.json`: 133 y 153 ms) es anterior, con la ventana de 60 ms.

La meta era p95 ≤ 250 ms. **No** están incluidos el wifi del lugar, el USB ni el refresco físico de la pantalla.

**Tonalidad**, 500 piezas sintéticas que no se usaron para ajustar el motor. Tres de cada diez empiezan fuera de la tónica, y eso limita el acierto del primer acorde:

| Después del acorde | 1 | 3 | 4 | 6 | 8 | 16 |
|---|---|---|---|---|---|---|
| Tono correcto en pantalla | 69 % | 76 % | 80 % | 85 % | 89 % | 92 % |

Al cambiar de tonalidad acierta en 89 %, con una mediana de 7 acordes. Una vez correcta, cambió en falso en 103 de 10.483 acordes (1 %). Con música real puede ser menor.

El motor consulta una base de datos (`src/motor/atlas.ts`) con 46 tipos de acorde sobre las 12 notas, comparados con las 24 tonalidades: 13.248 relaciones. Reconoce las disposiciones que omiten notas, y entiende dominantes secundarias, acordes prestados (iv menor, ♭VII, ♭VI, ♭III) y blues. `pruebas/motor/teoria.test.ts` es su examen.

Una vuelta como Lam–Fa–Do–Sol, sin cadencia, pertenece por igual a Do mayor y a La menor: la app muestra una y ofrece la otra. Si prefiere la otra, use **Corregir**.

**Medir con equipos físicos.** Los relojes de dos aparatos no coinciden, así que restar sus horas no sirve. Grabe en un mismo video a 240 cuadros por segundo la mano sobre el teclado y el celular. Cuente los cuadros entre que baja la última tecla y cambia la pantalla: cada cuadro son 4,2 ms. Repita al menos 30 veces.

## En qué se diferencia

Comparación de diciembre de 2026, hecha con las descripciones públicas de cada app, sin instalarlas.

| Tipo de app | Ejemplos | Qué hace | Qué no indica |
|---|---|---|---|
| Identifica acordes MIDI | WhatChord, ChordBeam, ChordViewer | Nombra lo que se toca en ese equipo | Enviarlo a los celulares de la banda |
| Comparte el teclado | Chordwatch (LivePlay) | Otro usuario de Chordwatch ve las teclas | Vista por músico en el celular, sin instalar |
| Sincroniza hojas escritas | OnSong, StageSync, Chordmo, ChartBuilder | La banda ve la misma canción y tono | Detectar lo que el pianista improvisa |
| **Tono en Vivo** | | Detecta lo que se toca y lo muestra a cada músico en su notación | No tiene letras, pistas ni metrónomo |

## Herramientas

Versiones exactas en `package-lock.json`.

| Usada | Para qué |
|---|---|
| Web MIDI API | Leer el teclado, sin SysEx y sin abrir salidas |
| PartyServer, PartySocket, Durable Objects, Wrangler | Salas, reconexión y publicación |
| Zod | Validar cada mensaje en el servidor |
| React, Vite, TypeScript, node-qrcode, Archivo | Interfaz |
| abcjs (MIT) | Dibujar las partituras |
| Vitest, `@cloudflare/vitest-plugin`, Playwright | Pruebas |

| Evaluada y no usada | Motivo |
|---|---|
| WEBMIDI.js, JZZ | La API del navegador bastaba para una sola entrada. |
| `@cloudflare/vite-plugin` | Su versión actual ya no lee `wrangler.jsonc`; Vite y Wrangler por separado hacen lo mismo. |
| `vite-plugin-pwa` | Un service worker podría cambiar la versión durante una presentación. |
| `web-midi-test` | Un sustituto de pocas líneas permite también simular el desenchufe. |
| react-piano | El teclado visual son dos bucles de SVG. |
| music21 | Es Python; se usa el mismo método (perfiles de Krumhansl) escrito en TypeScript. |
| WhatChord, CxChord, Keyscene, chord-symbol, web-midi-chord-finder | Referencias. No se copió código. |
| ws, `microsoft/MIDI` | Innecesarios en navegador y Workers. |

## Falta comprobar con equipos reales

- Un teclado USB físico en Windows y en Mac, con su pedal.
- iPhone (Safari) y Android reales: lectura del QR, pantalla encendida, bloqueo y desbloqueo.
- Latencia con el wifi y los datos móviles del lugar.
- Precisión de la tonalidad con repertorio real.
