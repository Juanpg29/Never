# Jazon

IA de trading en español: gráfico en vivo, conversación sobre lo que se ve, estrategias creadas al hablar, prueba con precios pasados y seguimiento con dinero simulado. No envía órdenes a ningún bróker.

- `public/motor.js`: indicadores, reglas y simulación. Los resultados salen de aquí, nunca de la IA.
- `public/ia.js`: instrucciones de la IA y validación de su respuesta.
- `public/app.js`: pantalla. Los precios llegan por WebSocket desde Kraken.
- `worker.js`: Cloudflare Worker con el historial de velas (Kraken) y la IA (Workers AI).

`npm test` corre las pruebas. `npm run publicar` lo sube a Cloudflare.

Límites: el historial son unas 720 velas por marco; el seguimiento en papel se guarda en el navegador y se pone al día al abrir la app; si pasa cerrada más tiempo que ese historial, puede faltar alguna operación. `/api/ia` no pide cuenta: quien tenga la dirección gasta la cuota diaria de Workers AI.
