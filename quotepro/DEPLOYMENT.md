# Publicar QuotePro

Tiempo aproximado: 15 minutos. Costo: $0. No tienes que instalar nada ni entregar claves a nadie.

## 1. Publicar

La base de datos `quotepro` ya existe en tu cuenta de Cloudflare y está vacía. La aplicación crea sus tablas sola la primera vez que abre.

1. Entra en <https://dash.cloudflare.com> con la cuenta donde está esa base.
2. Abre **Workers & Pages → Create application** y elige importar un repositorio de **GitHub**.
3. Autoriza a Cloudflare en GitHub. Dale acceso **solo** al repositorio `Never`.
4. Selecciona `Never` y completa exactamente esto:

   | Campo | Valor |
   | --- | --- |
   | Project name | `quotepro` |
   | Production branch | `claude/exciting-bohr-koj8qg` |
   | Root directory (Path) | `quotepro` |
   | Build command | `npm run build` |
   | Deploy command | `npx wrangler deploy` |

5. Pulsa **Deploy** y espera a que termine. El nombre debe ser `quotepro`: si no coincide con el de `wrangler.jsonc`, la publicación falla.

## 2. Poner los dos secretos

Sin ellos la página abre, pero nadie puede registrarse.

1. En el proyecto, abre **Settings → Variables and Secrets → Add**.
2. Tipo **Secret**:

   | Nombre | Valor |
   | --- | --- |
   | `APP_SECRET` | Entre 40 y 64 caracteres al azar. Genéralo con tu gestor de contraseñas |
   | `ADMIN_SETUP_CODE` | Otro código al azar, de 16 caracteres o más |

3. Agrega también `PUBLIC_URL`, tipo **Text**, con tu dirección completa, por ejemplo `https://quotepro.tu-subdominio.workers.dev`, sin barra final.
4. Guarda y despliega.

**Guarda `APP_SECRET` en tu gestor de contraseñas y no lo cambies.** Si lo cambias, se cierran las sesiones, dejan de servir las contraseñas y los enlaces enviados.

## 3. Comprobar

Abre `https://TU-DIRECCION/api/health`. Debe responder:

```json
{"ok":true,"configured":true}
```

- `configured: false`: falta `APP_SECRET` o tiene menos de 32 caracteres.
- Error 500: revisa **Observability → Logs** en el proyecto.

| Página | Dirección |
| --- | --- |
| Sitio | `https://TU-DIRECCION/` |
| Registro | `https://TU-DIRECCION/app/register` |
| Entrada | `https://TU-DIRECCION/app/login` |
| Panel del CEO | `https://TU-DIRECCION/app/ceo` |

## 4. Activar tu panel del CEO

1. Regístrate en la aplicación con tu correo.
2. En **Ajustes → Mi cuenta** activa la verificación en dos pasos con Google Authenticator u otra aplicación similar.
3. Sal y vuelve a entrar con el código de seis dígitos.
4. En **Ajustes → Mi cuenta → Activar panel del propietario** escribe tu `ADMIN_SETUP_CODE`.
5. Abre **Panel del CEO → Sitio** y completa nombre legal, correo público, dirección y jurisdicción: aparecen en los términos y la privacidad.
6. Borra el secreto `ADMIN_SETUP_CODE` en Cloudflare.

## Publicación en un solo archivo

`npm run pack && npx wrangler deploy -c .packed/wrangler.json` incluye las imágenes y pantallas dentro del programa. Sirve cuando no se pueden subir los archivos por separado. Funciona igual, pero cada archivo cuenta dentro de las 100,000 peticiones diarias gratis. Al conectar GitHub como en el paso 1, se vuelve a la forma normal.

## 5. Actualizar

Cada cambio que llegue a la rama de producción se publica solo. GitHub ejecuta antes las pruebas; mira el resultado en la pestaña **Actions**. Para impedir que se publique algo con pruebas fallidas, protege la rama en GitHub y exige que pasen antes de combinar.

**Volver atrás:** en el proyecto de Cloudflare, **Deployments**, elige la versión anterior y pulsa **Rollback**. Esto recupera el código, no los datos.

**Recuperar datos** (hasta 7 días atrás en el plan gratis):

```bash
npx wrangler d1 time-travel restore quotepro --timestamp=2027-01-15T10:00:00Z
```

## 6. Dominio propio (opcional, tiene costo)

1. Compra el dominio. Antes lee el aviso sobre el nombre en [BUSINESS_PLAN.md](BUSINESS_PLAN.md).
2. En Cloudflare pulsa **Add a domain** y cambia los servidores de nombres donde lo compraste. Si lo compras en Cloudflare, este paso no hace falta.
3. En el proyecto: **Settings → Domains & Routes → Add → Custom domain**. El certificado HTTPS es automático y gratis.
4. Cambia `PUBLIC_URL` a la dirección nueva.

## 7. Google Search Console

1. Entra en <https://search.google.com/search-console> y agrega una propiedad de tipo **Prefijo de URL** con tu dirección.
2. Elige verificar con **Etiqueta HTML** y copia solo el valor de `content`.
3. Pégalo en **Panel del CEO → Sitio → Tiendas y Google** y guarda. Pulsa **Verificar** en Google.
4. En **Sitemaps** envía `sitemap.xml`.

Aparecer en Google toma de días a semanas y nadie puede garantizar una posición.

## 8. Cobros con Stripe

Mientras no lo conectes, los planes de pago aparecen como no disponibles y nadie puede ser cobrado.

1. Crea tu cuenta en <https://stripe.com>.
2. Abre <https://dashboard.stripe.com/test/apikeys> y copia la **clave secreta** de prueba (`sk_test_…`).
3. Pégala en **Panel del CEO → Conexiones → Conectar Stripe**. QuotePro la comprueba, registra los avisos de pago y crea el portal de clientes.
4. En **Ajustes → Plan y pagos** compra un plan con la tarjeta `4242 4242 4242 4242`. En modo de prueba solo tú ves esos botones, y las compras no cuentan como ingresos.
5. Para cobrar de verdad, completa en Stripe los datos del negocio y del banco, y pega la clave `sk_live_…` en el mismo lugar.

Los productos y precios se crean solos a partir de **Panel del CEO → Planes y precios**. Antes de cobrar en real: revisión legal ([docs/LEGAL.md](docs/LEGAL.md)) e impuestos con un contador.

## 9. Correos

Sirven para recuperar contraseñas, enviar cotizaciones y mandar recordatorios.

**Sin dominio propio (Brevo, gratis):**

1. Crea una cuenta en <https://www.brevo.com>. Verifica tu correo como remitente en **Remitentes**.
2. Crea una **clave API** (`xkeysib-…`) en <https://app.brevo.com/settings/keys/api>.
3. Pégala en **Panel del CEO → Conexiones → Correos** con ese mismo correo. Se guarda solo si la prueba sale bien.

Si usas Gmail u otro correo gratuito, Brevo cambia la dirección visible del remitente por una suya. El nombre se mantiene y las respuestas a una cotización te llegan a ti.

Si Brevo rechaza el envío por la dirección IP, desactiva el bloqueo de IP para claves API en **Seguridad → IP autorizadas**: Cloudflare no usa una dirección fija.

**Con dominio propio:** autentícalo en Brevo, o elige Resend en la misma pantalla. Llega mejor a la bandeja principal.

## 10. Referencia de variables

| Nombre | Obligatoria | Uso |
| --- | --- | --- |
| `APP_SECRET` | Sí | Contraseñas y enlaces privados |
| `ADMIN_SETUP_CODE` | Solo al activar el panel | Convierte tu cuenta en propietaria |
| `PUBLIC_URL` | Recomendada | Dirección usada en correos |
| `STRIPE_KEY`, `STRIPE_WEBHOOK_SECRET` | No | Alternativa a **Conexiones**, que tiene prioridad |
| `RESEND_KEY`, `MAIL_FROM` | No | Alternativa a **Conexiones**, que tiene prioridad |
| `APPLE_KEY`, `APPLE_KEY_ID`, `APPLE_ISSUER`, `APPLE_BUNDLE` | Para vender en iPhone | Ver [APP_STORE_GUIDE.md](APP_STORE_GUIDE.md) |
| `GOOGLE_SA`, `GOOGLE_PACKAGE` | Para vender en Android | Ver [docs/GOOGLE_PLAY.md](docs/GOOGLE_PLAY.md) |
| `STORE_FEE` | No | Comisión estimada de las tiendas en %, 30 si no la pones |

## Publicar desde tu computadora

```bash
npx wrangler login
npm run deploy
npx wrangler secret put APP_SECRET
```

Fuentes: [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/), [configuración](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/), [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/).
