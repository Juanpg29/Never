# Seguridad y privacidad

Revisión interna del código y pruebas automáticas. **No sustituye una auditoría externa**, recomendable antes de superar 100 clientes de pago.

## Controles

| Riesgo | Control | Prueba |
| --- | --- | --- |
| Ver datos de otra empresa | `org_id` en toda consulta y claves foráneas compuestas | `tenancy.test.ts` |
| Robo de contraseñas | PBKDF2-SHA256 de 600,000 vueltas en el dispositivo y HMAC en el servidor | `auth.test.ts` |
| Adivinar contraseñas | Límite por correo y por conexión; segundo paso TOTP opcional | `auth.test.ts` |
| Robo de sesión | Cookie `HttpOnly`, `SameSite=Lax` y `Secure` en HTTPS; cierre remoto de sesiones | `auth.test.ts` |
| Falsificación de solicitudes | Cabecera propia y verificación de origen | `auth.test.ts` |
| Código inyectado | React escapa los textos; política de contenido estricta, sin scripts en línea | Pruebas de navegador |
| Adivinar enlaces privados | Identificador aleatorio más firma HMAC; vencimiento y revocación | `quotes.test.ts` |
| Alterar lo aceptado | Disparadores en la base y huella SHA-256 | `quotes.test.ts` |
| Pagos falsos | Firma de Stripe verificada; a Apple y Google se les consulta directamente | `billing.test.ts`, `stores.test.ts` |
| Fórmulas maliciosas en CSV | Se neutralizan al exportar | `features.spec.ts` |
| Archivos peligrosos | Solo JPG, PNG, WebP y PDF, verificados por contenido y tamaño | `quotes.test.ts` |
| Acceso al panel del CEO | Código de activación que deja de servir cuando ya existe un administrador, más segundo paso obligatorio; los demás reciben «no existe» | `auth.test.ts`, `team.spec.ts` |

**Tarjetas:** QuotePro nunca las recibe. Las captura Stripe en su propia página.

**Claves:** viven solo como secretos de Cloudflare. No están en el repositorio ni en el navegador.

## Riesgos conocidos

1. **El repositorio es público.** Cualquiera puede leer el código. No contiene claves, pero reduce el valor del código como activo. Hazlo privado antes de vender (ver [docs/VENTA.md](docs/VENTA.md)).
2. **Sin correo configurado**, quien pierda la contraseña solo puede recuperar la cuenta con su código de recuperación.
3. **La firma es electrónica simple.** Registra quién dijo ser, cuándo, desde dónde y qué aceptó, pero no verifica identidad.
4. **Notificaciones móviles locales:** la aplicación las programa en el teléfono; no llegan avisos enviados desde el servidor si la app nunca se abre.
5. **Una sola región de base de datos.** Una caída de Cloudflare detiene el servicio.

## Privacidad

- Se guarda lo necesario para el servicio: cuenta, empresa, clientes, cotizaciones y evidencia de aceptación.
- La analítica es propia y agregada: visitas por día, página, sitio de origen y país. Sin cookies de seguimiento.
- El usuario exporta sus datos y elimina su cuenta desde **Ajustes → Mi cuenta**, sin pedir permiso.
- Los recordatorios por correo requieren consentimiento marcado y llevan enlace de baja.
- Limpieza automática: sesiones y códigos vencidos cada día, notificaciones a 180 días, visitas a 400 días, auditoría a 2 años.

## Respaldos y recuperación

| Qué | Cómo | Ventana |
| --- | --- | --- |
| Error humano o dato dañado | D1 Time Travel restaura la base a un minuto exacto | 7 días gratis, 30 en el plan de pago |
| Copia propia | `npx wrangler d1 export quotepro --remote --output copia.sql` una vez por semana | La que tú decidas |
| Código | GitHub | Permanente |

Guarda las copias cifradas: contienen datos personales. Prueba una restauración cada trimestre.

## Si ocurre un incidente

1. Cambia `APP_SECRET` si pudo filtrarse. Cierra sesiones, invalida contraseñas y enlaces: cada usuario tendrá que recuperar su cuenta. Úsalo solo ante una filtración real.
2. Suspende la cuenta afectada en **Panel del CEO → Empresas**.
3. Revisa los registros en Cloudflare y la tabla `audit`.
4. Restaura con Time Travel si hubo cambios indebidos.
5. Consulta a un abogado de inmediato: en la Unión Europea el aviso a la autoridad puede vencer a las 72 horas.

## Reportar una falla

Usa el formulario de contacto del sitio con el asunto «Seguridad».

## Claves de Stripe y correo

Se guardan en la base con AES-256-GCM y una clave derivada de `APP_SECRET`, que está fuera de la base. Solo el propietario con verificación en dos pasos puede cambiarlas, y nunca se devuelven al navegador ni se registran. Quien obtuviera a la vez la base y `APP_SECRET` podría leerlas.
