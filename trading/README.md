# Jazon

IA de trading en español: gráfico en vivo, conversación sobre lo que se ve, estrategias creadas al hablar, prueba con precios pasados y seguimiento con dinero simulado. No envía órdenes a ningún bróker.

- `public/motor.js`: indicadores, reglas y simulación. Los resultados salen de aquí, nunca de la IA.
- `public/cerebro.js`: comité de 16 estrategias. Tras cada vela cerrada sube la confianza de las que acertaron y baja la de las que fallaron, por tipo de mercado, y guarda un diario. «No operar» es un experto más.
- `public/memoria.json`: lo aprendido con precios de Yahoo Finance hasta diciembre de 2026 y el resultado del examen. El oro se entrenó con futuros (GC) y se sigue con PAXG.
- `public/ia.js`: instrucciones de la IA y validación de su respuesta.
- `public/pine.js`: pasa una estrategia a Pine Script v6 para TradingView. Los resultados pueden diferir algo por el historial disponible.
- `public/app.js`: pantalla. Los precios llegan por WebSocket desde Kraken.
- `worker.js`: Cloudflare Worker con el historial de velas (Kraken) y la IA (Workers AI).

`npm test` corre las pruebas. `npm run publicar` lo sube a Cloudflare.

## Examen del cerebro

Se ajustó con datos anteriores al período de examen (diario: 2020 a 2026; 1h y 4h: 2026; 5m: los últimos 20 días de unos 60). Cartera diaria de los seis mercados: Sharpe 0.88 con costos, 0.75 con costos por cuatro; repartir la confianza por igual da 0.75, no aprender 0.77 y comprar y esperar 0.65. Caída máxima cercana al 19 % a volatilidad anual del 10 %.

- Casi toda la ventaja viene de Bitcoin y Ethereum. En divisas es casi nula.
- La versión fijada antes del examen llevaba un freno que lo empeoraba (0.65). Se quitó porque también empeoraba en desarrollo, pero la decisión se tomó después de ver el examen: el 0.88 puede ser algo optimista.
- En 1h y 5m pierde y en 4h no se distingue de la suerte. Ahí solo ensaya.
- No se descuenta el interés por mantener posiciones.

Ideas usadas: momento de series temporales (Moskowitz, Ooi y Pedersen), reversión Ornstein-Uhlenbeck y razón de varianzas (Chan; Lo y MacKinlay), filtro de Kalman, canales de ruptura, reparto de confianza con pesos multiplicativos (Herbster y Warmuth) y Sharpe deflactado (Bailey y López de Prado).

Límites: el historial son unas 720 velas por marco; el seguimiento en papel se guarda en el navegador y se pone al día al abrir la app; si pasa cerrada más tiempo que ese historial, puede faltar alguna operación. Toda la app pide la clave guardada en el secreto `CLAVE` del Worker (`npx wrangler secret put CLAVE`); cambiarla cierra todas las sesiones.
