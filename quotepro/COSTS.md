# Costos

Cifras consultadas en diciembre de 2026. Los proveedores pueden cambiarlas.

## Hoy: $0

| Servicio | Plan | Límite gratis | Uso comercial | Al llegar al límite |
| --- | --- | --- | --- | --- |
| Cloudflare Workers | Free | 100,000 solicitudes al día, 10 ms de CPU por solicitud | Sí | Muestra error hasta las 00:00 UTC. No cobra |
| Cloudflare D1 | Free | 5 millones de filas leídas y 100,000 escritas al día; 500 MB por base | Sí | Las consultas fallan hasta las 00:00 UTC. No cobra |
| GitHub y Actions | Free | Sin costo en repositorios públicos; 2,000 min al mes en privados | Sí | Se detiene |
| Brevo (opcional) | Free | Unos 300 correos al día según fuentes de terceros; confírmalo en Brevo | Confirmar condiciones al registrarte | No envía más |
| Resend (opcional) | Free | 3,000 correos al mes, 100 al día | Sí | No envía más |
| Dirección `workers.dev` | Incluida | — | Sí | — |

No hay tarjeta registrada, así que no puede haber un cobro sorpresa.

## Opcional

| Concepto | Costo | Cuándo |
| --- | --- | --- |
| Dominio | Unos $10 a $15 al año, según extensión | Antes de promocionar en serio |
| Apple Developer Program | $99 al año | Para publicar en iPhone |
| Google Play | $25 una vez | Para publicar en Android |
| Cloudflare Workers Paid | Desde $5 al mes | Con unos 20 clientes de pago |
| Resend Pro | $20 al mes | Al pasar de 70 correos diarios |
| Abogado: términos, privacidad y marca | Cotización local | Antes de cobrar |

## Al cobrar

| Canal | Comisión | Te quedan de $19.99 |
| --- | --- | ---: |
| Web con Stripe, tarjeta de EE. UU. | 2.9 % + $0.30, más 0.7 % de Billing | unos $18.97 |
| App Store, programa para pequeñas empresas | 15 % | $16.99 |
| App Store, primer año sin el programa | 30 % | $13.99 |
| Google Play en EE. UU., Reino Unido y EEE | 10 %, más 5 % si usas su cobro | $16.99 |

La tarifa de Stripe proviene de guías de terceros; confírmala en tu cuenta. Las tarjetas extranjeras y el cambio de moneda añaden recargos.

Proyección completa: [docs/SIMULACION.md](docs/SIMULACION.md).

## Fuentes

- [Precios de Workers](https://developers.cloudflare.com/workers/platform/pricing/) y [de D1](https://developers.cloudflare.com/d1/platform/pricing/)
- [Límite gratis de D1 desde septiembre de 2026](https://developers.cloudflare.com/changelog/post/2026-09-01-d1-free-tier-limit-enforcement/)
- [Facturación de GitHub Actions](https://docs.github.com/en/billing) · [Resend](https://resend.com/pricing)
- [Apple Developer Program](https://developer.apple.com/programs/) · [Programa para pequeñas empresas](https://developer.apple.com/app-store/small-business-program/)
- [Registro en Google Play](https://support.google.com/googleplay/android-developer/answer/6112435) · [Tarifas de Google Play](https://support.google.com/googleplay/android-developer/answer/16954621)
- [Tarifas de Stripe, guía de terceros](https://checkoutpage.com/blog/stripe-processing-fees)
