# Versículos en pantalla

Diga «Juan tres dieciséis» y el versículo aparece en las pantallas de la iglesia y en OBS. Se usa en https://versiculos.fg462rdswk.workers.dev con Google Chrome, sin instalar nada.

- **Control** (`/`): micrófono, citas escritas y versículos guardados. La primera visita crea una clave privada, que queda en ese navegador. El enlace de control la lleva a otro equipo; quien lo tenga puede cambiar las pantallas. Si se pierde, los versículos guardados no se recuperan.
- **Pantalla** (`/pantalla#sala`): a tamaño completo, para proyector o televisor.
- **OBS** (`/obs#sala`): fuente *Navegador* de 1920 × 1080, con fondo transparente.

También entiende «versículo dieciocho», «siguiente versículo», «versículo anterior» y «limpiar pantalla». Al hablar, solo reacciona a citas completas, a «capítulo…» o un salmo, y a órdenes dichas solas.

## De dónde sale el texto

- **Reina-Valera 1909, completa.** Es de dominio público (texto de [eBible.org](https://ebible.org/find/show.php?id=spaRV1909)) y va dentro de la aplicación, con la numeración de versículos alineada a la de 1960 y sin corchetes ni notas finales de las cartas, así que cualquier versículo sale en letra grande, también en OBS.
- **Reina-Valera 1960.** Tiene derechos de autor, por eso no viene completa. Los versículos que guarda la iglesia (hasta 500, lo que la editorial permite citar sin permiso escrito) tienen prioridad.

La pantalla dice siempre qué versión es. Quien prefiera RV1960 para lo no guardado puede elegir que el proyector abra la página de Bible Gateway.

## Cómo está hecha

Las páginas de `publico/` van dentro de un Worker de Cloudflare (`worker.js`), con un Durable Object por sala, que reparte lo que se muestra y guarda los versículos. La sala se calcula de la clave, así que el servidor no guarda claves.

    npm install
    npm start          # probar en este equipo
    npm test
    npm run publicar   # requiere acceso a la cuenta de Cloudflare

Chrome envía el audio del micrófono a Google para convertirlo en texto.
