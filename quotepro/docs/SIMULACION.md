# Simulación financiera

> Generado por `node scripts/finance.ts`. Son escenarios con supuestos editables, **no pronósticos ni promesas de ingreso**. Hoy QuotePro tiene cero clientes.

## Supuestos

| Supuesto | Valor | Por qué |
| --- | --- | --- |
| Mezcla de planes | 75 % Professional, 20 % Business, 5 % Enterprise | Hipótesis; se corrige con las primeras 50 ventas |
| Pago anual | 20 % de clientes, al precio de 10 meses | Hipótesis |
| Ingreso medio por cliente | $26.09 al mes | Resultado de lo anterior |
| Ventas dentro de las apps | 20 %, con 15 % de comisión | Apple cobra 15 % en su programa para pequeñas empresas; Google varía por región |
| Tarjeta en la web | 3.6 % + $0.30 | 2.9 % + $0.30 más 0.7 % de Stripe Billing. Confírmalo en tu cuenta de Stripe |
| Cancelación mensual | 5 % | Las referencias públicas para pymes van de 3 % a 7 % |
| Paso de gratis a pago | 4 % | De 3 % a 5 % se considera bueno en modelos gratuitos de autoservicio |
| Reembolsos y contracargos | 2 % | Hipótesis prudente |
| Impuesto sobre la ganancia | 25 % | Solo para reservar dinero. La tasa real depende de tu país y de la forma de la empresa |
| Soporte | 15 % de los clientes escribe cada mes, 15 min por caso | Las primeras 20 horas las cubres tú; después, $15 por hora |

## Resultado mensual

| Ingreso mensual | $1,000 | $5,000 | $10,000 | $25,000 | $50,000 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Suscriptores de pago | 38 | 192 | 383 | 958 | 1,916 |
| Cuentas totales necesarias | 958 | 4,791 | 9,582 | 23,955 | 47,910 |
| Cobro con tarjeta | $36 | $182 | $363 | $908 | $1,816 |
| Comisión de tiendas | $30 | $150 | $300 | $750 | $1,500 |
| Reembolsos | $20 | $100 | $200 | $500 | $1,000 |
| Servidores y correo | $0 | $25 | $28 | $59 | $117 |
| Apple, dominio, contabilidad | $9 | $59 | $159 | $159 | $159 |
| Horas de soporte | 1 | 7 | 14 | 36 | 72 |
| Costo de soporte contratado | $0 | $0 | $0 | $239 | $778 |
| **Costos totales** | $96 | $516 | $1,051 | $2,615 | $5,370 |
| Ganancia antes de impuestos | $904 | $4,484 | $8,949 | $22,385 | $44,630 |
| Reserva para impuestos | $226 | $1,121 | $2,237 | $5,596 | $11,157 |
| **Queda después de impuestos** | **$678** | **$3,363** | **$6,712** | **$16,789** | **$33,472** |
| Bajas que hay que reponer al mes | 2 | 10 | 19 | 48 | 96 |
| Registros nuevos solo para no bajar | 48 | 240 | 479 | 1,198 | 2,396 |

No incluye publicidad ni tu sueldo.

## Qué pasa si cambia la cancelación

Con 5 % de cancelación, sostener $50,000 exige reponer 96 clientes cada mes. Retener importa más que vender.

| Cancelación mensual | Valor de un cliente (85 % de margen) | Gasto máximo sano por cliente nuevo (un tercio) | Registros al mes para sostener $10,000 |
| ---: | ---: | ---: | ---: |
| 3 % | $739 | $246 | 287 |
| 5 % | $444 | $148 | 479 |
| 7 % | $317 | $106 | 671 |
| 10 % | $222 | $74 | 958 |

Con estos precios, la publicidad pagada solo tiene sentido si traer un cliente cuesta menos que la tercera columna. Por eso el plan comercial empieza por canales sin costo.

## Cuándo pasar a infraestructura de pago

No por ingresos, sino por señales. Pasa a Workers Paid (mínimo $5 al mes) cuando ocurra cualquiera:

1. Cloudflare muestra más de 60,000 solicitudes en un día (el límite gratis es 100,000).
2. La base supera 350 MB (el límite gratis es 500 MB por base).
3. Aparecen errores de límite de CPU en los registros.
4. Tienes 20 clientes de pago. A esa altura una interrupción cuesta más que $5.

Correo: el plan gratis de Resend permite 100 envíos al día; pasa al de $20 cuando llegues a 70 diarios.
