# Publicar QuotePro en la App Store, paso a paso

Para alguien que nunca ha publicado una aplicación. Requisitos revisados en diciembre de 2026.

**Necesitas antes:** QuotePro publicado en internet ([DEPLOYMENT.md](DEPLOYMENT.md)), porque la app se conecta a esa dirección.

## Quién hace qué

| Ya está hecho | Solo puedes hacerlo tú |
| --- | --- |
| Proyecto de iPhone y iPad, iconos y pantalla de inicio | Crear la cuenta de Apple y pagar $99 |
| Cámara, compartir, avisos, Face ID, uso sin conexión | Verificar tu identidad |
| Compra, restauración y administración de suscripciones | Aceptar contratos de Apple |
| Eliminar la cuenta desde la app | Datos bancarios y fiscales |
| Compilación y envío automático desde GitHub, **aún sin estrenar** | Crear claves y guardarlas |
| Capturas, textos e información de privacidad | Pulsar «Enviar a revisión» |

Ninguna guía garantiza la aprobación. Apple decide.

## 1. Cuenta de Apple Developer

1. Crea o usa una cuenta de Apple con verificación en dos pasos y tu nombre legal.
2. Entra en <https://developer.apple.com/programs/enroll/>.
3. Elige el tipo:
   - **Individual:** solo tu identificación. En la tienda aparece tu nombre personal como vendedor.
   - **Organización:** aparece la empresa. Exige una empresa registrada, un sitio web y un número D-U-N-S, gratis, que puede tardar unos siete días hábiles.

## 2. Costo y requisitos

- $99 al año. Si no renuevas, la app deja de estar disponible.
- Apple exige compilar con Xcode 26 o posterior. GitHub lo hace por ti.
- Hazte miembro del **Small Business Program**: baja la comisión de 30 % a 15 % si vendes menos de $1 millón al año. Hay que solicitarlo; no es automático.

## 3. App Store Connect

Es el panel donde administras la app: <https://appstoreconnect.apple.com>. Entra con la misma cuenta y acepta los contratos pendientes en **Business**.

## 4. Identificador de la app

1. En <https://developer.apple.com/account/resources/identifiers> pulsa **+ → App IDs → App**.
2. Descripción: `QuotePro`. Bundle ID explícito: `app.quotepro.mobile`.
3. Activa **In-App Purchase** y registra.

El identificador no puede cambiarse después de publicar. Si vas a cambiar el nombre por el tema de marca, decide antes.

En App Store Connect: **Apps → + → New App**, plataforma iOS, idioma principal español (México), ese Bundle ID y SKU `quotepro-ios`.

## 5. Certificados y perfiles

Son la firma que demuestra que la app es tuya. Aquí los crea Apple automáticamente usando una clave:

1. App Store Connect → **Users and Access → Integrations → App Store Connect API → Team Keys → +**.
2. Nombre `GitHub`, acceso **Admin**, necesario para que cree certificados.
3. Descarga el archivo `.p8`. Solo se puede una vez; guárdalo en tu gestor de contraseñas.
4. Anota **Key ID** e **Issuer ID**. Tu **Team ID** está en <https://developer.apple.com/account> → Membership.

## 6. Xcode

Es el programa de Apple para compilar. Solo funciona en Mac. Si tienes una:

```bash
cd quotepro && npm ci
VITE_API_BASE=https://TU-DIRECCION npm run mobile:sync
npx cap open ios
```

En **Signing & Capabilities** elige tu equipo, conecta el iPhone y pulsa ▶.

## 7. Sin Mac

Usa las Mac de GitHub. Es gratis mientras el repositorio sea público; en uno privado cada minuto de macOS cuenta como diez.

En GitHub, **Settings → Secrets and variables → Actions**:

| Pestaña | Nombre | Valor |
| --- | --- | --- |
| Variables | `QP_IOS` | `1` |
| Variables | `QP_PUBLIC_URL` | `https://TU-DIRECCION` |
| Secrets | `APPLE_TEAM_ID` | Team ID |
| Secrets | `ASC_KEY_ID` | Key ID |
| Secrets | `ASC_ISSUER_ID` | Issuer ID |
| Secrets | `ASC_KEY_P8` | Contenido completo del archivo `.p8` |

## 8. Compilar

En GitHub: **Releases → Draft a new release**, crea la etiqueta `quotepro-v1.0.0` sobre la rama de QuotePro y publícala. En **Actions → QuotePro tiendas** verás el progreso, unos 20 minutos.

Este flujo no se ha ejecutado con una cuenta real. Es normal que la primera vez pida algún ajuste; pásame el error y lo corrijo.

## 9. TestFlight

1. La versión aparece en App Store Connect → **TestFlight** tras procesarse.
2. Sobre cifrado: responde que usa solo cifrado estándar o exento, si sigue siendo cierto.
3. Crea un grupo interno, agrégate e instala **TestFlight** en tu iPhone.
4. Prueba: cámara, compartir, Face ID, modo avión, comprar, restaurar y eliminar la cuenta. Las compras en TestFlight no cobran.

## 10. Suscripciones

1. En la app → **Monetization → Subscriptions**, crea el grupo `QuotePro`.
2. Crea seis productos con estos identificadores **exactos**, ordenados por nivel:

   | Nivel | Identificador | Duración | Precio |
   | --- | --- | --- | --- |
   | 1 | `quotepro_enterprise_month` / `quotepro_enterprise_year` | 1 mes / 1 año | $79.99 / $799.90 |
   | 2 | `quotepro_business_month` / `quotepro_business_year` | 1 mes / 1 año | $39.99 / $399.90 |
   | 3 | `quotepro_professional_month` / `quotepro_professional_year` | 1 mes / 1 año | $19.99 / $199.90 |

   Si Apple no ofrece el importe exacto, toma el más cercano.
3. En cada uno: nombre y descripción en español e inglés, y una captura de la pantalla de planes.
4. **Users and Access → Integrations → In-App Purchase**: crea una clave y descárgala.
5. En Cloudflare agrega: `APPLE_KEY` (contenido del `.p8`), `APPLE_KEY_ID`, `APPLE_ISSUER` y `APPLE_BUNDLE` = `app.quotepro.mobile`.
6. En **App Information → App Store Server Notifications**, versión 2, pon en producción y pruebas: `https://TU-DIRECCION/api/store/apple`.

La primera suscripción se envía a revisión **junto con** la app.

## 11. Banco e impuestos

**Business → Agreements, Tax, and Banking**: acepta el **Paid Apps Agreement**, agrega la cuenta bancaria a nombre del titular y completa los formularios fiscales (W-9 si eres contribuyente de EE. UU., W-8 si no). Sin esto las suscripciones no aparecen, ni siquiera en pruebas. Consulta a un contador.

## 12. Capturas

Listas en `store/es` y `store/en`, tomadas de la app real con datos de ejemplo:

- `iphone-6.9`: 1320 × 2868
- `ipad-13`: 2064 × 2752

Sube las cinco de cada tamaño e idioma. Apple adapta las de iPhone a pantallas más pequeñas; si te pide la de 6.3 pulgadas, cámbiala de tamaño a 1206 × 2622.

## 13. Icono

Incluido en el proyecto (1024 × 1024, sin transparencia). No tienes que subirlo.

## 14. Descripción

Copia los textos de [docs/FICHA_TIENDAS.md](docs/FICHA_TIENDAS.md): nombre, subtítulo, descripción, palabras clave y novedades.

## 15. Privacidad

En **App Privacy** pega la dirección `https://TU-DIRECCION/es/privacidad` y responde según la tabla de [docs/FICHA_TIENDAS.md](docs/FICHA_TIENDAS.md). Resumen: se recopilan datos **vinculados a la cuenta** para que la app funcione; no hay rastreo ni publicidad.

## 16. Categoría y edad

Principal **Negocios**, secundaria **Productividad**. En el cuestionario de edad responde «No» a violencia, apuestas y demás.

## 17. Países

En **Pricing and Availability** empieza con EE. UU. y México. Para vender en la Unión Europea, Apple exige declarar tu condición de comerciante y publica tu dirección y teléfono; déjalo para después.

## 18. Enviar a revisión

1. Elige la versión de TestFlight.
2. En **App Review Information** crea una cuenta de prueba en QuotePro con plan Business (dásela desde el panel del CEO) y escribe el correo y la contraseña.
3. En notas, pega el texto preparado en la ficha de tiendas.
4. Selecciona **publicación manual** para decidir cuándo sale.
5. Pulsa **Add for Review → Submit**.

Suele tardar uno o dos días, sin garantía.

## 19. Si la rechazan

Es frecuente en la primera versión. Lee el número de la norma, corrige y responde en el **Resolution Center**, con educación y con capturas.

| Norma | Qué significa | Cómo está cubierta |
| --- | --- | --- |
| 2.1 | Falla o no pudieron entrar | Verifica la cuenta de prueba antes de enviar |
| 3.1.1 / 3.1.3(b) | Las suscripciones deben poder comprarse dentro | La app las vende con el sistema de Apple |
| 3.1.2 | Falta precio, duración, términos o privacidad junto al botón | Aparecen en la pantalla de planes |
| 4.2 | «Es solo una página web» | Destaca cámara, Face ID, avisos y uso sin conexión |
| 5.1.1(v) | Debe poder borrarse la cuenta | Ajustes → Mi cuenta → Eliminar |

## 20. Actualizaciones

Publica otra etiqueta (`quotepro-v1.0.1`), crea la versión en App Store Connect y envíala. Lo que cambie solo en el servidor llega sin pasar por Apple; las pantallas de la app no.

## 21. Recibir ingresos

Apple paga dentro de los 45 días siguientes al cierre de su mes fiscal, si tus contratos y banco están completos y superas el mínimo. Míralo en **Payments and Financial Reports**. El panel del CEO muestra una estimación; el dato válido es el de Apple.

## 22. Reseñas

- Responde a todas, sobre todo a las malas, sin pedir datos personales en público.
- Nunca compres reseñas ni las cambies por beneficios: Apple expulsa cuentas por eso.
- QuotePro no pide reseñas automáticamente todavía; está en [ROADMAP.md](ROADMAP.md).

## Fuentes oficiales

[Inscripción](https://developer.apple.com/programs/enroll/) · [Requisitos próximos](https://developer.apple.com/news/upcoming-requirements/) · [Normas de revisión](https://developer.apple.com/app-store/review/guidelines/) · [Tamaños de capturas](https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/) · [Pequeñas empresas](https://developer.apple.com/app-store/small-business-program/) · [Pagos](https://developer.apple.com/help/app-store-connect/getting-paid/overview-of-receiving-payments)
