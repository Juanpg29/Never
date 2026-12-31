# Versículos en pantalla

Diga «Juan tres dieciséis» y el versículo aparece en las pantallas de la iglesia y en OBS. Se usa en https://versiculos.fg462rdswk.workers.dev con Google Chrome, sin instalar nada.

- **Control** (`/`): micrófono, citas escritas, lista del culto, versículos guardados, apariencia y enlaces. La primera visita crea una clave privada, que queda en ese navegador. El enlace de control la lleva a otro equipo; quien lo tenga puede cambiar las pantallas. Si se pierde, los datos guardados no se recuperan. «Cambiar todos los enlaces» crea una clave nueva, copia los datos y borra la sala anterior.
- **Presentar** (`/presentar`): el programa del culto para las pantallas: cantos, versículos, anuncios, fotos y cuenta regresiva. Se toca una lámina y sale; «Siguiente» (o un control de presentaciones) recorre el programa. Sirve también en el celular, con el código de «Conectar pantallas». Usa la misma sala y las mismas pantallas que el control por voz, y lo último que se manda desde cualquiera de los dos es lo que se ve.
  - En un canto, una línea en blanco separa las láminas y escribir solo «Coro» lo repite.
  - Lo que se quita del programa queda en «Biblioteca», para otro culto.
  - Si se cae el internet, la pantalla abierta desde esa misma computadora sigue funcionando con lo que ya cargó.
  - Hay tres capas que se ponen y se quitan por separado: el fondo (en movimiento, foto o video propio), la lámina y un mensaje encima de todo. Los videos se guardan en trozos.
  - Los videos tienen su pestaña: se suben (hasta 200 MB), se usan sin subir (el navegador guarda el archivo y solo lo ven las ventanas de ese equipo) o se enlazan de YouTube. Cada uno tiene recorte, volumen, qué hacer al terminar y si espera en pausa. Las pantallas los van bajando antes de que toquen y avisan al control si algo falla (`reproductor.js`, `informe`).
  - El sonido de los videos pasa por una mesa en la pantalla (`reproductor.js`): los lleva a un nivel parejo, evita la distorsión y no corta en seco. Se arma solo cuando el navegador permite sonar; YouTube va aparte. «Probar sonido» da un toque en cada pantalla y dice cuál no pudo.
  - Cada pantalla tiene nombre y recuerda qué muestra: *público*, *escenario* o *pasillo* (anuncios que rotan solos, aparte del culto). Se cambia desde el control, sin tocar la pantalla; «Identificar» pone el nombre en cada una.
  - Los cantos, anuncios y fotos no salen en OBS; los versículos sí.
- **Pantalla** (`/pantalla#sala`): a tamaño completo, para proyector o televisor.
- **Escenario** (`/escenario#sala`): para músicos y predicador: lo que está en pantalla, lo que sigue, la hora y la cuenta regresiva.

  Se pueden abrir varias pantallas de cada tipo a la vez, por cable o por internet.
- **OBS** (`/obs#sala`): fuente *Navegador* de 1920 × 1080, con fondo transparente, encima de la cámara. Desde el control se elige qué se ve:
  - *Entrada*: el logo en movimiento, en bucle, con un mensaje. Es para antes de empezar.
  - *Banner*: el nombre de la iglesia abajo, con líneas que van rotando. Se aparta mientras hay un versículo.
  - *Solo cámara*: nada encima, salvo los versículos.

  El logo queda siempre en la esquina inferior derecha, también con la pantalla limpia. El versículo sale a pantalla completa, solo con la cita y el logo, sobre un fondo azul con el río del logo (`fondo.svg`). En *Apariencia* se puede cambiar el fondo o ponerlo en un recuadro sobre la cámara.

## Qué entiende

- Citas: «Juan 3 con 16», «Romanos 8 del 28 al 30», «Salmo 23 completo», «Mateo 5 versículo 3 en adelante», «Juan 3:16 al capítulo 4 versículo 2».
- Órdenes, solo si son la frase completa: «siguiente», «pasa al siguiente», «atrás», «lee el versículo 18», «limpia la pantalla».
- Si duda («Mateo 5», «Corintios 13:4», «Marcos 10 15 personas…»), no cambia la pantalla: lo sugiere en el control. Con «Preguntarme antes» lo hace con todas las citas dichas.
- No entiende versículos salteados: «Romanos 8:28 al 30 y 35» muestra del 28 al 30.

Teclado: flechas para pasar, Esc para limpiar, Enter para aceptar la sugerencia.

## De dónde sale el texto

- **Reina-Valera 1909, completa.** Es de dominio público (texto de [eBible.org](https://ebible.org/find/show.php?id=spaRV1909)) y va dentro de la aplicación, con la numeración de versículos alineada a la de 1960 y sin corchetes ni notas finales de las cartas ni mayúsculas de adorno al empezar capítulo, así que cualquier versículo sale en letra grande, también en OBS. Al mostrarla se actualiza la ortografía de unas pocas palabras (á→a, é→e, ó→o, ú→u, fué→fue, fuí→fui, dió→dio, vió→vio, ví→vi); en Apariencia se puede elegir la original.
- **Reina-Valera 1960.** Tiene derechos de autor, por eso no viene completa. Los versículos que guarda la iglesia (hasta 500, lo que la editorial permite citar sin permiso escrito) tienen prioridad.

La pantalla dice siempre qué versión es. Quien prefiera RV1960 para lo no guardado puede elegir que el proyector abra la página de Bible Gateway.

## Imagen de la iglesia

`logo-blanco.png`, `logo-azul.png` y `emblema.png` salen del logo oficial. `entrada.mp4` se generó una vez con Higgsfield a partir del logo; usar la aplicación no gasta créditos.

## Cómo está hecha

Las páginas de `publico/` van dentro de un Worker de Cloudflare (`worker.js`), con un Durable Object por sala, que reparte lo que se muestra y guarda los datos de la iglesia. La sala se calcula de la clave, así que el servidor no guarda claves.

    npm install
    npm start          # probar en este equipo
    npm test
    npm run publicar   # requiere acceso a la cuenta de Cloudflare

Chrome envía el audio del micrófono a Google para convertirlo en texto.
