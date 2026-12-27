# Manual del propietario

Para activar el panel sigue el paso 4 de [DEPLOYMENT.md](../DEPLOYMENT.md). Está en `/app/ceo` y solo existe para tu cuenta.

## Rutina

| Cuándo | Qué | Dónde |
| --- | --- | --- |
| Cada día, 5 min | Responder mensajes y ver fallas nuevas | Soporte, Errores |
| Cada lunes, 15 min | Registros, activación y cancelaciones | Resumen, Mejora continua |
| Día 1 de cada mes | Registrar costos y guardar métricas | Costos, Resumen |
| Una vez por semana | Copia de la base ([SECURITY.md](../SECURITY.md)) | Terminal |

## Secciones

| Sección | Para qué |
| --- | --- |
| **Resumen** | Ingreso recurrente, clientes, embudo de activación, visitas |
| **Mejora continua** | Observaciones, hipótesis y resultados. No cambia nada por su cuenta. Con menos de 20 casos lo advierte |
| **Empresas** | Dar un plan de cortesía, registrar un cobro manual o suspender |
| **Usuarios** | Buscar, suspender o reactivar |
| **Planes y precios** | Precios, límites y funciones de cada plan |
| **Promociones** | Códigos de descuento con vencimiento |
| **Soporte** | Responder; el usuario lo ve en Ajustes → Ayuda |
| **Errores** | Fallas agrupadas. Al resolver, márcalas |
| **Blog** y **Oficios** | Contenido del sitio y plantillas |
| **Costos** | Tus gastos, para calcular ganancia neta |
| **Conexiones** | Conectar o cambiar Stripe y el correo |
| **Sitio** | Datos legales, aviso general, tiendas y Google |

## Tareas comunes

**Permitir el logo en el plan gratis.** Planes y precios → Free → Editar → marca «Logotipo, color y mensaje propios» y «Estilos de documento premium» → Guardar. Se aplica al momento.

**Cambiar un precio.** Vale para altas nuevas; los clientes actuales conservan el suyo. En App Store y Google Play hay que cambiarlo también allí.

**Cobrar por transferencia.** Empresas → Gestionar → plan, meses e importe recibido. Registra solo dinero que ya cobraste. Con importe 0 queda como cortesía y no cuenta como ingreso.

**Devolver un pago.** En Stripe o en la tienda. Apple gestiona sus propios reembolsos. Anota la devolución como costo del mes.

**Pausar el servicio.** Escribe un aviso en Sitio. Si es grave, vuelve a la versión anterior en Cloudflare.

## Reglas para no perder confianza

1. No entres a datos de un cliente sin que te lo pida.
2. Nunca pidas contraseñas ni códigos.
3. Cumple el reembolso de 14 días que promete la página de cancelación, o cambia el texto antes.
4. No publiques testimonios ni cifras que no puedas demostrar.

## Lo que el panel no hace

No declara impuestos, no sustituye los informes de Stripe, Apple y Google, y las comisiones de las tiendas son estimadas.
