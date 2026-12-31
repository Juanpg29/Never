# Estudio en vivo (ejemplo)

Un OBS pequeño que funciona en el navegador, aparte de la aplicación de los versículos. Mezcla dos cámaras, micrófono, una pantalla compartida, textos, banner y logo; graba el resultado y lo enseña en una segunda pantalla. **Todavía no transmite en vivo**: un navegador no puede mandar la señal directa a YouTube o Facebook.

La imagen, el sonido y las grabaciones no salen del equipo. `worker.js` solo sirve los archivos de `publico/`.

En el celular sale una versión adaptada: girar cámara, foto en vez de pantalla compartida, y guardar o compartir el video al terminar.

**Otros teléfonos:** «Añadir teléfonos» enseña un código QR que sirve para dos; entran como Cámara 2 y Cámara 3. En «Sonido» se elige qué micrófonos se oyen; el de cada teléfono está cerrado hasta que se elige. La imagen va directa al principal (WebRTC, cifrada); `worker.js` solo los presenta y no guarda nada. Sin servidor de reenvío (TURN): conviene el mismo wifi. `publico/qr.js` es qrcode-generator 2.0.4 (MIT).

**iPhone:** Safari pide los videos por partes (`worker.js` responde rangos), solo abre una cámara a la vez y algunas versiones graban sin imagen; por eso al conectar se graban 2 segundos de prueba y se avisa si salen mal.

- Probar aquí: `../versiculos/node_modules/.bin/wrangler dev`
- Publicar: `../versiculos/node_modules/.bin/wrangler deploy`
