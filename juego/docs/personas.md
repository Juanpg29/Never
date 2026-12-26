# Personas: generador, motores y laboratorio

Seis personajes y tres cuerpos de operación hechos desde cero con una fábrica propia. No se usó ningún recurso de otro juego ni la cara de nadie real.

![Antes y después](personas_antes_despues.jpg)

[Video del motor](personas.mp4). El detalle técnico está en [HUMAN_REALITY_BRAIN](../HUMAN_REALITY_BRAIN).

## Reparto

| Persona | Quién es | En el juego |
|---|---|---|
| Iria y Taro | Mujer y hombre con equipo táctico | Compañeros |
| Bruno y Noa | Hombre y mujer civiles | Vecinos |
| Anselmo y Edna | Hombre y mujer mayores | Vecinos |
| Tú, Rival 1 y Rival 2 | Cuerpos de operación | Jugador y rivales |
| Marta | Pescadora creada solo con una frase por la fábrica | Laboratorio |

Los vecinos siguen una rutina, hablan si te acercas, se refugian de la lluvia y del ruido y detienen cualquier disparo sin recibir daño.

## Motores

| Motor | Qué hace | Archivo |
|---|---|---|
| Generador | Estatura, edad, músculo, grasa, cráneo, cara, piel, ojos, pelo, barba, ropa, postura y forma de moverse, con topes de coherencia | `herramientas/humanos/persona.py` |
| Piel | Pigmentos, poros, arrugas por compresión, luz que atraviesa las orejas; sudor, agua, barro, polvo, enrojecimiento y marcas | `web/js/escena/humano.js` |
| Ojos | Refracción en la córnea, iris, pupila que reacciona a la luz, parpadeo y microsacadas | `web/js/escena/humano.js`, `web/js/nucleo/facs.js` |
| Pelo | Tarjetas con doble brillo; viento, humedad, inercia y gravedad | `herramientas/humanos/pelo.py` |
| Cara | 53 expresiones, 11 emociones, microexpresiones y labios por texto | `web/js/nucleo/facs.js` |
| Ropa | Tela simulada en Blender y equipo medido sobre el cuerpo | `herramientas/humanos/ropa.py`, `equipo.py` |
| Movimiento | Terreno, postura, cansancio, lesiones y peso de lo que se lleva | `web/js/escena/cuerpo.js`, `web/js/nucleo/carga.js` |
| Capas vivas | Clima, suelo y esfuerzo cambian la piel y la ropa | `web/js/nucleo/capas.js` |

## Laboratorio

Menú **Personas**: 8 cámaras, 9 luces, acciones, emociones y capas, con triángulos, memoria y coste de la cara en pantalla. En **Ajustes** se activa la voz sintética del dispositivo; viene apagada.

## Pedir una persona nueva

```bash
node herramientas/humanos/fabrica.mjs --id marta --describe "mujer de 45 años, pescadora, fuerte, pelo gris recogido"
```

Recorre los 25 pasos, guarda la ficha editable y registra cada resultado. El paso 19, la evaluación, queda pendiente a propósito: la hace el agente `realism-critic`, no la fábrica. Requisitos en [CHARACTER_STANDARDS](../HUMAN_REALITY_BRAIN/CHARACTER_STANDARDS.md).

## Límites

- No se confunden con una fotografía: ver la puntuación y los defectos abiertos en [CHARACTER_DATABASE](../HUMAN_REALITY_BRAIN/CHARACTER_DATABASE.md).
- La tela se simula al crear a la persona, no durante la partida.
- Los movimientos son procedimentales; no hay captura de movimiento.
- La voz es la del dispositivo. No hay actores.
- No se midió en ningún teléfono.
