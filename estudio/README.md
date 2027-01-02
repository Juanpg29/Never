# Estudio en vivo (ejemplo)

Un OBS pequeño que funciona en el navegador, aparte de la aplicación de los versículos. Mezcla dos cámaras, micrófono, una pantalla compartida, textos, banner y logo; graba el resultado y lo enseña en una segunda pantalla. **Todavía no transmite en vivo**: un navegador no puede mandar la señal directa a YouTube o Facebook.

La imagen, el sonido y las grabaciones no salen del equipo. `worker.js` solo sirve los archivos de `publico/`.

En el celular sale una versión adaptada: girar cámara, foto en vez de pantalla compartida, y guardar o compartir el video al terminar.

**Otros teléfonos:** «Añadir teléfonos» enseña un código QR que sirve para dos; entran como Cámara 2 y Cámara 3. En «Sonido» se elige qué micrófonos se oyen; el de cada teléfono está cerrado hasta que se elige. La imagen va directa al principal (WebRTC, cifrada); `worker.js` solo los presenta y no guarda nada. Sin servidor de reenvío (TURN): conviene el mismo wifi. `publico/qr.js` es qrcode-generator 2.0.4 (MIT).

**iPhone:** Safari pide los videos por partes (`worker.js` responde rangos), solo abre una cámara a la vez y algunas versiones graban sin imagen; por eso al conectar se graban 2 segundos de prueba y se avisa si salen mal.

**Dos versiones, un solo código:** `marcas/iglesia` lleva el logo, el fondo y los textos de la iglesia; `marcas/libre` sale sin marca y cada persona pone su logo, colores, fondo y entrada, que se quedan en su navegador (`guardado.js`). Para probar o publicar la libre, añada `-c wrangler.libre.jsonc`. No pruebe las dos a la vez: comparten `archivos.js`.

**Grabación a salvo:** en el celular, lo grabado se va guardando en el equipo; si la página se cierra de golpe, aparece al volver.

- Probar aquí: `../versiculos/node_modules/.bin/wrangler dev`
- Publicar: `../versiculos/node_modules/.bin/wrangler deploy`

## Facebook Live

Todo lo que se oye (micrófonos y pantalla compartida) pasa por la misma mezcla, que va a la grabación y a Facebook. Cada micrófono se pasa a mono y sin zumbido grave; «Quitar ruido de fondo» usa el filtro del navegador; «Probar sonido» graba cinco segundos y los pone.

«Transmitir en Facebook» pide la clave de [Live Producer](https://www.facebook.com/live/producer). El equipo prepara el video (H.264, 720p, hasta 2,5 Mbps) y el sonido (AAC) y arma el RTMP (`rtmp.js`, `directo.js`); el Durable Object `Directo` solo lo reenvía cifrado a `live-api-s.facebook.com`, sin guardarlo. La clave no se guarda ni se registra. Que se envíe la señal no significa que el video sea público: eso se decide en Facebook.

Donde el navegador no codifica AAC (Safari anterior a iOS 26) se usa `aac.js`, de [@mediabunny/aac-encoder](https://www.npmjs.com/package/@mediabunny/aac-encoder) (MPL-2.0, con código de FFmpeg bajo LGPL 2.1; textos en `licencias/`).

Para probar sin Facebook: `wrangler dev --var FB_PRUEBA:127.0.0.1:1935` con un receptor local como MediaMTX.
