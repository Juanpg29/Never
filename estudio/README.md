# Estudio en vivo (ejemplo)

Un OBS pequeño que funciona en el navegador, aparte de la aplicación de los versículos. Mezcla dos cámaras, micrófono, una pantalla compartida, textos, banner y logo; graba el resultado y lo enseña en una segunda pantalla. **Todavía no transmite en vivo**: un navegador no puede mandar la señal directa a YouTube o Facebook.

La imagen, el sonido y las grabaciones no salen de la computadora. `worker.js` solo sirve los archivos de `publico/`.

- Probar aquí: `../versiculos/node_modules/.bin/wrangler dev`
- Publicar: `../versiculos/node_modules/.bin/wrangler deploy`
