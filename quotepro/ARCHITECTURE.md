# Arquitectura

## Vista general

```
Navegador / iPhone / Android ──► Cloudflare Worker (Hono) ──► D1 (SQLite)
   React + IndexedDB              API, sitio público, portal     datos y archivos
                                        │
                                        ├─► Stripe (opcional)
                                        ├─► Resend, correo (opcional)
                                        └─► Apple / Google, suscripciones (opcional)
```

Un solo Worker sirve todo: sitio comercial, aplicación, portal del cliente y API. Menos piezas significa menos costo y menos cosas que se rompen.

| Carpeta | Contenido |
| --- | --- |
| `src/shared` | Motor matemático, reglas del asesor, PDF, planes, textos. Lo usan navegador y servidor |
| `src/worker` | API, permisos, portal, suscripciones, tareas diarias, sitio público |
| `src/app` | Aplicación React |
| `src/site` | Estilos y calculadoras del sitio público |
| `migrations` | Esquema de la base |
| `ios`, `android` | Proyectos nativos (Capacitor) |
| `tests` | Unitarias, API y navegador |

## Decisiones

| Decisión | Alternativa | Motivo |
| --- | --- | --- |
| Cloudflare Workers + D1 | Vercel + Supabase | El plan gratis de Cloudflare admite uso comercial y no pausa el proyecto por inactividad. Una sola factura futura |
| Archivos dentro de D1 (máx. 1.4 MB) | R2 | R2 pide tarjeta. Las fotos se comprimen en el teléfono antes de subir. Migrar a R2 es el primer paso al crecer |
| PDF en el navegador | Generarlo en el servidor | Cero costo, funciona sin conexión y no consume los 10 ms de CPU gratis |
| Dinero en enteros `BigInt` | Números con decimales | Los decimales de JavaScript producen errores de centavos |
| Contraseña derivada en el dispositivo (PBKDF2, 600,000 vueltas) | Hacerlo en el servidor | El límite de CPU gratis no alcanza para un cifrado seguro. El servidor aplica además un HMAC con su secreto |
| Asesor por reglas | IA de pago | Costo cero y cada consejo explica su cálculo |
| Capacitor | Escribir apps nativas aparte | Una sola base de código, con cámara, compartir, avisos y biometría nativos |
| Migraciones al arrancar | Comando manual | Permite publicar conectando GitHub, sin entregar claves a nadie |

## Aislamiento entre empresas

D1 no ofrece seguridad por fila (RLS). Se compensa con tres barreras:

1. Toda tabla de negocio lleva `org_id` y claves foráneas compuestas `(org_id, id)`: la base rechaza relacionar datos de dos empresas.
2. Toda consulta filtra por la empresa de la sesión, nunca por un dato que envíe el navegador.
3. `tests/integration/tenancy.test.ts` intenta leer y modificar datos ajenos por todas las rutas.

## Inmutabilidad

Disparadores de la base impiden modificar una cotización aceptada, una versión enviada o una factura emitida, y registrar pagos por más del total. Ni un error de programación puede saltárselos.

## Funcionamiento sin conexión

Cada cambio se guarda primero en el dispositivo y luego se envía. Cada cotización lleva un número de revisión: si dos personas editan lo mismo, la aplicación muestra ambas versiones y deja elegir. El Service Worker guarda solo archivos públicos; los datos privados viven en IndexedDB y se borran al cerrar sesión.

## Migraciones

`src/worker/schema.ts` aplica los archivos de `migrations/` que falten, cada uno en una transacción. Usa la misma tabla que `wrangler d1 migrations`, así que ambos métodos conviven. Para cambiar el esquema: crea `000N_nombre.sql`, agrégalo en `schema.ts` y ejecuta `npm test`. Nunca edites una migración publicada.

## Límites y camino de crecimiento

| Etapa | Qué cambia | Costo |
| --- | --- | --- |
| Inicio | Todo en planes gratis | $0 |
| ~20 clientes de pago | Workers Paid: sin tope diario, 30 días de recuperación | desde $5/mes |
| Muchas fotos | Archivos a R2 | según uso |
| Base cercana a 8 GB | Repartir empresas entre varias bases por `org_id` | según uso |

El tope estimado del plan gratis depende del uso real. Como orden de magnitud: si una empresa activa hace 150 solicitudes diarias, 100,000 solicitudes alcanzan para unas 600 empresas activas al día. Es un cálculo, no una medición con usuarios reales.
