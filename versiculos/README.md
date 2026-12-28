# Versículos en pantalla

Diga «Juan tres dieciséis» y el versículo aparece en las pantallas de la iglesia, en Reina-Valera 1960.

## Usarla

1. Instale [Node.js](https://nodejs.org) (20 o más reciente) y Google Chrome en la computadora del proyector.
2. Abra `Iniciar-Windows.bat` o `Iniciar-Mac.command` (o ejecute `npm start`). Use Chrome en `http://localhost:3100`.
3. Pulse **Abrir pantalla**, lleve esa ventana al proyector y póngala completa con F11 (en Mac, Control+Cmd+F).
4. Pulse **Encender micrófono** y hable.

| Diga | Qué hace |
|---|---|
| «Primera de Corintios trece, del cuatro al siete» | Muestra el pasaje; si es largo, por partes |
| «Versículo dieciocho» | Cambia de versículo en el mismo capítulo |
| «Siguiente versículo», «versículo anterior» | Avanza o retrocede |
| «Limpiar pantalla» | La deja en negro |

Durante la predicación solo reacciona a una cita con capítulo y versículo, o a una orden dicha sola. También se puede escribir la cita o usar las flechas y Escape.

## De dónde sale el texto

RV1960 tiene derechos de autor, por eso la Biblia completa no viene incluida.

1. **Versículos guardados.** En *Preparar versículos del culto*, pegue los del sermón. Salen en letra grande y sin internet. El máximo es 500, lo que la editorial permite citar sin permiso escrito.
2. **Bible.com.** Cualquier otro versículo se abre en su página oficial, solo en la ventana abierta con **Abrir pantalla**. Agrande la letra una vez con Ctrl y +; Chrome lo recuerda. Los demás televisores muestran solo la cita.
3. **Licencia (opcional).** Si la iglesia consigue una clave de YouVersion Platform o API.Bible que incluya RV1960, conéctela en *Ajustes* y toda la Biblia saldrá en letra grande. Permisos: American Bible Society o Sociedades Bíblicas Unidas. API.Bible exige además su sistema de uso justo (FUMS), que esta aplicación aún no incluye.

## Conectarla con OBS

1. Abra primero esta aplicación y después OBS.
2. En **Fuentes**, pulse **+**, **Navegador**, y ponga la URL `http://localhost:3100/obs`, ancho 1920 y alto 1080.
3. Deje esa fuente encima de la cámara. El versículo aparece abajo, con fondo transparente, y desaparece al limpiar la pantalla.

Para una escena con el versículo a pantalla completa, use `http://localhost:3100/pantalla`. Si OBS está en otra computadora, use la dirección que aparece en *Ajustes*. Si OBS se abrió antes que la aplicación, pulse **Actualizar** en la fuente.

En la transmisión, los versículos sin guardar muestran solo la cita: Bible.com no se abre dentro de OBS.

## Más pantallas y teléfonos

En la misma red wifi, abra la dirección que aparece en *Ajustes*. Para controlar desde otro equipo se pide el PIN, que cambia cada vez que se inicia. El micrófono solo funciona en la computadora principal.

## Privacidad

Chrome envía el audio a Google para convertirlo en texto; por eso la voz necesita internet. Apague el micrófono cuando no lo use. La clave y los versículos quedan en `datos/`.

`npm test` ejecuta las pruebas.
