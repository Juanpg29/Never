# QuotePro

Cotizaciones, seguimiento, facturas y rentabilidad para profesionales y pequeños negocios. Español e inglés.

Aplicación web instalable, portal para clientes, generador de PDF, panel privado del propietario y proyectos para iPhone y Android, sobre una sola base de código.

## Estado

| Parte | Estado |
| --- | --- |
| Aplicación, portal, PDF, CRM, facturación, panel del CEO | Funciona y está probado (ver [TESTING.md](TESTING.md)) |
| Publicación en internet | Pendiente: requiere conectar una cuenta de Cloudflare ([DEPLOYMENT.md](DEPLOYMENT.md)) |
| Cobro de suscripciones | Programado y probado contra un Stripe simulado; falta tu cuenta |
| Correo automático | Programado y probado contra un proveedor simulado; falta tu cuenta |
| iPhone y Android | Proyectos listos; faltan tus cuentas de Apple y Google |

## Empezar en tu computadora

Necesitas Node 24.

```bash
cd quotepro
npm ci
printf 'APP_SECRET=solo-para-desarrollo-0123456789-abcdef\nADMIN_SETUP_CODE=codigo-de-prueba\n' > .dev.vars
npm run dev        # http://localhost:8787
```

La base local se crea sola en el primer arranque.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `npm run check` | Tipos, pruebas unitarias, compilación y pruebas de la API |
| `npm run test:e2e` | Pruebas en navegador (escritorio y móvil) |
| `npm run deploy` | Compila y publica en Cloudflare |
| `npm run licenses` | Revisa las licencias de terceros |
| `npm run mobile:sync` | Copia la app a los proyectos de iOS y Android (`VITE_API_BASE=https://…`) |
| `node scripts/finance.ts` | Recalcula la simulación financiera |
| `node scripts/store.ts` | Vuelve a tomar las capturas para las tiendas |

## Documentos

- **Publicar y operar:** [DEPLOYMENT](DEPLOYMENT.md) · [Manual del propietario](docs/MANUAL_ADMIN.md) · [COSTS](COSTS.md)
- **Usar:** [Manual de usuario](docs/MANUAL_USUARIO.md)
- **Técnica:** [ARCHITECTURE](ARCHITECTURE.md) · [SECURITY](SECURITY.md) · [TESTING](TESTING.md) · [CHANGELOG](CHANGELOG.md) · [ROADMAP](ROADMAP.md)
- **Negocio:** [BUSINESS_PLAN](BUSINESS_PLAN.md) · [Simulación financiera](docs/SIMULACION.md) · [Venta futura](docs/VENTA.md) · [Obligaciones legales](docs/LEGAL.md)
- **Tiendas:** [APP_STORE_GUIDE](APP_STORE_GUIDE.md) · [Google Play](docs/GOOGLE_PLAY.md) · [Textos y capturas](docs/FICHA_TIENDAS.md)
- **Marca y licencias:** [Guía de marca](docs/MARCA.md) · [Licencias](docs/LICENCIAS.md)

## Propiedad

Código propietario, todos los derechos reservados. Las bibliotecas de terceros conservan sus licencias.
