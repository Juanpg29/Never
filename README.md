# BrilloYa

Página del producto con Stripe Checkout embebido, en Cloudflare Pages.

- `public/index.html`: página ES/EN, formulario de pago y confirmación
- `public/_worker.js`: crea la sesión de pago y consulta la orden
- `node --test`: pruebas del backend, con Stripe simulado

## Publicar

En Cloudflare Pages, conecta este repositorio sin comando de build y con `public` como carpeta de salida.
En Settings > Variables and Secrets, define en cada entorno:

| Nombre | Tipo | Preview | Production |
| --- | --- | --- | --- |
| `STRIPE_SECRET_KEY` | Secret | clave de prueba | clave live |
| `STRIPE_PUBLISHABLE_KEY` | Text | `pk_test_...` | `pk_live_...` |

Después de cambiarlas hay que volver a desplegar. Las claves nunca van en el repositorio.

Tarjeta de prueba: `4242 4242 4242 4242`, cualquier fecha futura y cualquier CVC.
