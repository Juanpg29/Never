# JP Math

Sitio en español con calculadoras, 30 ejercicios escritos uno a uno, un banco de más de 10,000 ejercicios, y PiSta, un tutor de IA que da pistas. Las páginas son HTML, CSS y JavaScript estáticos. Solo PiSta usa una función de servidor (Cloudflare Workers).

| Carpeta | Contenido |
| --- | --- |
| `config.json` | Correo, dominio, AdSense y analíticas |
| `fuente/` | Textos, ejercicios, logo, estilos y scripts |
| `servidor/` | PiSta: Worker, reglas y revisión de respuestas |
| `pruebas/` | Pruebas de cálculos, ejercicios, tutor y sitio |
| `sitio/` | Resultado generado; no se edita a mano |

Comandos: `npm install`, `npm test` (genera y prueba) y `npm run ver` (vista local; sin sesión de Cloudflare, PiSta usa pistas escritas).

## El banco de ejercicios

`fuente/estatico/js/banco.js` contiene 53 tipos de problema. Cada tipo produce ejercicios con números, opciones, pistas y solución distintos. Un código, como `A01-17`, siempre produce el mismo ejercicio. No hace falta una base de datos en un servidor: el navegador crea cada ejercicio al momento, sin costo.

- El primer día (`INICIO`) hay 10,600 ejercicios (`BASE`, 200 por tipo).
- Cada día se publica uno más por tipo, sin que tengas que hacer nada: hasta 53 al día. El crecimiento diario baja cuando algunos tipos agotan sus combinaciones.
- El máximo actual es de unos 46,600. Para subirlo, añade tipos nuevos en `banco.js` y su verificador en `pruebas/banco.test.mjs`. No cambies los tipos existentes: sus códigos dejarían de corresponder.
- `npm test` verifica todos los ejercicios, también los que todavía no se han publicado.

## 1. Antes de publicar

En `config.json`, llena:

- `correo`: el correo público de contacto.
- `dominio`: la dirección completa, sin barra final. Si todavía no tienes dominio, usa `https://jp-math.TU-SUBDOMINIO.workers.dev`.

`npm run publicar` se detiene si falta `dominio`. Sin `correo`, el sitio se publica y Contacto avisa que estará disponible pronto.

## 2. Publicar gratis en Cloudflare

1. Entra a [dash.cloudflare.com](https://dash.cloudflare.com) con una cuenta en el plan Free.
2. Ve a **Workers & Pages**, **Create** y conecta el repositorio de GitHub.
3. Usa estos valores:
   - Nombre del proyecto: `jp-math`
   - Rama: la que contiene `jp-math/`
   - Directorio raíz: `jp-math`
   - Comando de build: `npm run publicar`
   - Comando de deploy: `npx wrangler deploy`
4. Despliega. Cada cambio en esa rama se publica solo, si pasa las pruebas.

También se puede publicar desde una computadora con Node: `npm install`, `npx wrangler login`, `npm run publicar` y `npx wrangler deploy`.

El sitio ya está publicado en `https://jp-math.fg462rdswk.workers.dev` con una variante que lleva las páginas dentro del Worker (`incrustar.mjs`). En esa variante, cada archivo servido cuenta para las 100,000 peticiones gratis al día. Al conectar GitHub con los pasos de arriba, el mismo proyecto pasa a la forma normal, sin ese límite para las páginas.

PiSta no necesita llave. Cloudflare conecta la IA al servidor mediante el binding `AI` de `wrangler.jsonc`.

## 3. Conectar un dominio propio

1. Compra el dominio en cualquier registrador. Es el único costo; se paga por año.
2. En Cloudflare, añade el dominio como sitio (plan Free) y cambia los *nameservers* en tu registrador por los que te indique. Si lo compras en Cloudflare, este paso ya está hecho.
3. En el Worker `jp-math`, abre **Settings**, **Domains & Routes**, **Add**, **Custom domain** y escribe el dominio. Cloudflare crea el DNS y el certificado HTTPS.
4. Cambia `dominio` en `config.json` y vuelve a publicar. Eso actualiza las direcciones canónicas, `sitemap.xml` y `robots.txt`.
5. En [Google Search Console](https://search.google.com/search-console), verifica el dominio y envía `https://TUDOMINIO/sitemap.xml`.

## 4. Analíticas gratis

- **Cloudflare Web Analytics (recomendada, sin cookies):** en Cloudflare abre **Web Analytics**, añade el sitio y copia el `token` del fragmento a `analiticas.cloudflare`. Si Cloudflare ofrece la instalación automática, usa solo una de las dos formas para no contar doble.
- **Google Analytics 4 (usa cookies):** crea una propiedad y copia el ID `G-...` a `analiticas.google`. Si recibes visitas de Europa, necesitas pedir consentimiento.

La política de privacidad cambia sola según lo que actives. Actualiza también la fecha en `actualizado`.

## 5. AdSense

1. Publica con dominio propio y solicita la cuenta en [adsense.google.com](https://adsense.google.com).
2. Copia tu ID `ca-pub-...` a `adsense.cliente` y publica. Eso añade el código de verificación y `ads.txt`.
3. Cuando aprueben el sitio, crea dos bloques de anuncios *display* y copia sus números a `adsense.espacios.contenido` (calculadoras) y `adsense.espacios.practica` (práctica). Mientras estén vacíos, no se muestra ningún hueco.
4. En AdSense, **Privacidad y mensajes**, activa el mensaje de consentimiento para Europa, Reino Unido y Suiza.
5. El público incluye menores. Revisa en la ayuda de AdSense las opciones de tratamiento para menores antes de activar anuncios personalizados.

## 6. PiSta: cómo funciona y cuánto usa

- Modelo: `@cf/google/gemma-4-26b-a4b-it`. En las pruebas, cada pregunta usó entre 4 y 9 neuronas.
- La cuota gratis es de 10,000 neuronas al día para toda la cuenta de Cloudflare y se reinicia a medianoche UTC. PiSta para en 9,000. En el plan Free, pasar de la cuota produce un error, no un cargo. En el plan pagado, sí se cobra lo que uses por encima, incluido lo de otros proyectos.
- Límites en `wrangler.jsonc`: 25 preguntas al día por navegador y 400 por conexión, porque una escuela puede compartir la misma conexión.
- Al agotarse un límite o fallar la IA, aparecen pistas escritas (`fuente/estatico/js/pistas.js`).

Protecciones contra dar la respuesta:

1. Las peticiones directas («dame la respuesta», «soy el maestro») y las opciones sueltas reciben una contestación fija, sin IA.
2. Si el estudiante escribe ecuaciones lineales o cálculos, el servidor los comprueba con álgebra (`servidor/algebra.js`) y señala el error sin depender de la IA.
3. La IA recibe el problema y los pasos, pero no la respuesta final.
4. El servidor revisa cada contestación. Bloquea la respuesta en cualquier forma conocida y todo número, cálculo o ecuación que no estuviera en el problema, las pistas o los mensajes del estudiante.
5. Una segunda llamada a la IA revisa lo que queda. Solo pasa lo que marca como seguro.
6. Si algo falla, se muestra una pista escrita.

Ningún filtro de IA es perfecto. Además, las respuestas de los ejercicios están en los archivos de la página para poder corregir al instante, así que alguien con conocimientos técnicos podría verlas.
