# Preparar QuotePro para una venta futura

Nadie puede garantizar que se venda ni a qué precio. Esto reduce las razones para que un comprador diga que no.

## Qué revisa un comprador

| Área | Estado hoy | Qué falta |
| --- | --- | --- |
| Código propio | Escrito para este proyecto | Pasarlo a un repositorio privado y separado: hoy comparte uno público con otra aplicación |
| Licencias de terceros | Todas permiten uso comercial ([lista](LICENCIAS.md)) | Repetir `npm run licenses` antes de vender |
| Marca | Logotipo propio | **Resolver el conflicto del nombre** y registrar la marca |
| Titularidad | — | Contrato que ceda a la empresa los derechos sobre código y marca |
| Ingresos | $0 | 12 meses de historia en Stripe |
| Dependencia del dueño | Documentación y pruebas automáticas | Que otra persona publique una versión siguiendo solo las guías |
| Datos personales | Exportación y eliminación | Contratos y permiso para transferirlos |

Sobre autoría: parte del código se produjo con asistencia de inteligencia artificial. En algunos países eso limita la protección por derechos de autor. Decláralo y consulta a un abogado.

## Pasar a un repositorio propio

```bash
git clone --branch claude/exciting-bohr-koj8qg https://github.com/juanpg29/never.git quotepro-propio
cd quotepro-propio
git filter-repo --subdirectory-filter quotepro
```

Crea un repositorio privado vacío y súbelo ahí. Mueve los tres archivos `quotepro*.yml` a su carpeta `.github/workflows` y quita las rutas `quotepro/`. Al ser privado, compilar para iPhone consumirá minutos de pago.

## Métricas que debes guardar cada mes

El panel las calcula. Descárgalas el día 1:

ingreso recurrente · clientes de pago · altas · cancelaciones y motivo · conversión de gratis a pago · costo por cliente nuevo · costos · horas de soporte · caídas.

## Escenarios de valor

En ventas de software pequeño se ven rangos de **2 a 4 veces el ingreso anual** o de **2 a 6 veces la ganancia del dueño**. Las fuentes no coinciden y muchas son de intermediarios.

| Ingreso mensual | Ingreso anual | Bajo (2×) | Alto (4×) |
| ---: | ---: | ---: | ---: |
| $1,000 | $12,000 | $24,000 | $48,000 |
| $5,000 | $60,000 | $120,000 | $240,000 |
| $10,000 | $120,000 | $240,000 | $480,000 |
| $25,000 | $300,000 | $600,000 | $1,200,000 |

Baja el valor: cancelaciones altas, un cliente dominante, problemas de marca o que todo dependa de ti. Lo sube: retención, crecimiento constante y procesos escritos.

## Carpeta para el comprador

Registro de la empresa, declaraciones de impuestos, estados de Stripe, Apple y Google, contratos, marca, lista de proveedores, este repositorio, métricas mensuales e incidentes.

## Traspaso

1. Contrato de confidencialidad antes de mostrar datos; nunca entregues datos personales en la revisión.
2. Transferir: GitHub, Cloudflare, dominio, Stripe (cuenta nueva y migración de clientes), Apple (**App Transfer**), Google Play (transferencia), correo.
3. Cambiar todas las claves menos `APP_SECRET`, que se entrega de forma segura porque de ella dependen las contraseñas.
4. De 30 a 90 días de acompañamiento por escrito.

## Continuidad si tú faltas

Deja en un gestor de contraseñas con acceso de emergencia: Cloudflare, GitHub, Stripe, Apple, Google, dominio, correo, `APP_SECRET` y la clave de firma de Android.

Fuentes: [FE International](https://www.feinternational.com/blog/saas-valuation-multiples) · [Peony](https://www.peony.ink/blog/saas-valuation-multiples) · [Beancount](https://beancount.io/blog/2026/07/11/bootstrapped-saas-valuation-multiples-2026-acquire-com-indie-founders-guide)
