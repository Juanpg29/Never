# Versículos en pantalla

Diga «Juan tres dieciséis» y el versículo aparece en las pantallas de la iglesia y en OBS, en Reina-Valera 1960. Se usa en https://versiculos.fg462rdswk.workers.dev con Google Chrome, sin instalar nada.

- **Control** (`/`): micrófono, citas escritas y versículos guardados. La primera visita crea una clave privada, que queda en ese navegador. El enlace de control la lleva a otro equipo; quien lo tenga puede cambiar las pantallas. Si se pierde, los versículos guardados no se recuperan.
- **Pantalla** (`/pantalla#sala`): a tamaño completo, para proyector o televisor.
- **OBS** (`/obs#sala`): fuente *Navegador* de 1920 × 1080, con fondo transparente.

También entiende «versículo dieciocho», «siguiente versículo», «versículo anterior» y «limpiar pantalla». Al hablar, solo reacciona a citas completas, a «capítulo…» o un salmo, y a órdenes dichas solas.

## De dónde sale el texto

RV1960 tiene derechos de autor, por eso la Biblia completa no viene incluida. Los versículos que guarda la iglesia (hasta 500, lo que la editorial permite citar sin permiso escrito) salen en letra grande. Los demás se abren en Bible.com, solo en la ventana abierta con **Abrir pantalla**; en OBS y otros televisores se ve la cita.

## Cómo está hecha

Las páginas de `publico/` van dentro de un Worker de Cloudflare (`worker.js`), con un Durable Object por sala, que reparte lo que se muestra y guarda los versículos. La sala se calcula de la clave, así que el servidor no guarda claves.

    npm install
    npm start          # probar en este equipo
    npm test
    npm run publicar   # requiere acceso a la cuenta de Cloudflare

Chrome envía el audio del micrófono a Google para convertirlo en texto.
