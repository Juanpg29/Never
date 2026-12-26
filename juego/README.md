# Primera escena jugable

Shooter táctico en primera persona donde el objetivo es recuperar núcleos y sacar al equipo con vida. Prototipo web con three.js; funciona en teléfono y computadora. Nombre público pendiente de aprobación (`web/js/marca.js`).

```bash
npm install
npm run abrir          # servidor local; abre la dirección que muestra
npm test               # reglas del juego
npm run prueba-escena  # escena completa en un navegador real
```

`web/js/nucleo` contiene las reglas (salud, marcha, rutas, decisiones, misión) sin depender del motor gráfico. `web/js/escena` contiene mundo, cuerpos, IA, sonido y dibujo.

`bancos` guarda las mediciones comparativas y `herramientas` prepara los rostros y cuerpos de `web/recursos`.

La **Armería** y el **Laboratorio** del menú muestran el equipo. `herramientas/fabrica` crea esos modelos; las herramientas del proceso se instalan con `npm install`, salvo [basisu](https://github.com/BinomialLLC/basis_universal), que se compila aparte.

Documentos: [personas](docs/personas.md) · [equipo](docs/armas.md) · [auditoría](docs/auditoria.md) · [nombre](docs/nombre.md) · [diseño](docs/diseno.md) · [producción](docs/produccion.md) · [pruebas](docs/pruebas.md) · [tecnologías](TECHNOLOGY_REGISTRY.md)
