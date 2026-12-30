# Estudio en vivo (ejemplo)

Un OBS pequeño que funciona en el navegador, aparte de la aplicación de los versículos. Mezcla dos cámaras, micrófono, una pantalla compartida, textos, banner y logo; graba el resultado y lo enseña en una segunda pantalla. **Todavía no transmite en vivo**: un navegador no puede mandar la señal directa a YouTube o Facebook.

La imagen, el sonido y las grabaciones no salen del equipo. `worker.js` solo sirve los archivos de `publico/`.

En el celular sale una versión adaptada: girar cámara, foto en vez de pantalla compartida, y guardar o compartir el video al terminar.

**Otro teléfono:** «Añadir otro teléfono» enseña un código QR; el segundo teléfono entra como Cámara 2, sin sonido. La imagen va directa entre los dos (WebRTC, cifrada); `worker.js` solo los presenta y no guarda nada. Sin servidor de reenvío (TURN): conviene el mismo wifi. `publico/qr.js` es qrcode-generator 2.0.4 (MIT).

- Probar aquí: `../versiculos/node_modules/.bin/wrangler dev`
- Publicar: `../versiculos/node_modules/.bin/wrangler deploy`
