# Producción

## Motor recomendado: Unity 6 para la versión móvil

| | Unity 6 | Unreal 5 | Web (actual) |
|---|---|---|---|
| Alcance en teléfonos medios | Mejor opción | Exige más al teléfono y al equipo | Bueno para probar, limitado para AAA |
| Realismo máximo | Alto | El más alto | Medio |
| Costo de licencia | Personal gratis hasta 200.000 USD anuales; después Pro, unos 2.310 USD por puesto al año (dato de terceros) | 5 % de ingresos por encima de 1 M USD por producto (dato de terceros) | Gratis |

Fuentes: [Unity](https://unity.com/products/pricing-updates), [comparativa 2026](https://tech-insider.org/unity-vs-unreal-engine-2026/). Confirmar en las páginas oficiales antes de decidir.

## Multijugador (diseñado, no construido)

El prototipo es de un jugador con compañeros y rivales controlados por IA, y así lo muestra.

- **Autoridad:** servidor dedicado. El teléfono envía intenciones; el servidor decide movimiento, impactos, salud y puntos.
- **Red:** UDP cifrado, 30 actualizaciones por segundo, predicción en el cliente, interpolación y compensación de retraso limitada a unos 150 ms.
- **Partidas:** 4 contra 4. La IA ocupa puestos vacíos y el jugador puede reconectarse durante 90 s.
- **Datos enviados:** solo rivales que el jugador puede ver u oír; reduce trampas y consumo.
- **Servicios:** identidad, emparejamiento por región y habilidad, asignación de servidores, perfiles, moderación y telemetría.
- **Voz:** servicio externo con silenciar, denunciar y controles para menores.

| Pieza | Referencia de costo |
|---|---|
| Servidores | [GameLift](https://aws.amazon.com/gamelift/servers/pricing/): alrededor de 0,09 USD/hora por máquina pequeña; las interrumpibles bajan entre 50 y 85 % |
| Red en Unity | Photon Fusion: 100 usuarios simultáneos gratis; [unos 125 USD/mes por 500](https://crux.supercraft.host/blog/photon-fusion-pricing-2026/) (dato de terceros). Los servidores se pagan aparte |

Nada de esto está contratado.

## Modelo de negocio

**Recomendado:** descarga gratis, pase de temporada y cosméticos a precio fijo y visible.

- Sin cajas al azar, energía, cuentas atrás falsas ni ventajas de juego.
- Funciones, mapas y armas iguales para todos.
- Alternativa más simple: precio único con demo gratis. Menos alcance, menos costo continuo.
- Comisión de tiendas: normalmente 15 % en [el programa de Apple](https://developer.apple.com/app-store/small-business-program/) hasta 1 M USD anuales, con inscripción. Google tiene condiciones propias que hay que confirmar.

No hay compras implementadas.

## Fases

| Fase | Resultado que la cierra |
|---|---|
| 1. Prototipo (esta entrega) | Una partida completa y divertida en el teléfono |
| 2. Validación | 20 personas ajenas lo prueban; 30 FPS medidos en un teléfono medio; nombre aprobado y revisado |
| 3. Corte vertical en Unity | La misma escena con arte final, captura de movimiento y expresiones |
| 4. Multijugador | 4 contra 4 estable con 100 ms de retraso y pérdida del 2 % |
| 5. Contenido | Tres mapas, dos modos, primeros capítulos |
| 6. Lanzamiento limitado | Un país, con retención y estabilidad medidas |

Las fases 3 a 6 necesitan equipo y presupuesto. El realismo de GTA VI o Red Dead Redemption 2 requiere años y cientos de personas; la meta alcanzable es una escena pequeña con acabado muy alto.
