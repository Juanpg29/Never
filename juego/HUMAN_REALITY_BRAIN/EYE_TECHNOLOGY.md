# Ojos

Todos los ojos de la escena se dibujan en una llamada.

| Parte | Cómo se hace |
|---|---|
| Globo | esfera ajustada por mínimos cuadrados a la esclerótica de cada cara |
| Iris | plano detrás de la córnea, visto con refracción (n = 1,376) |
| Córnea | abombamiento y reflejo propios |
| Esclerótica | blanco roto con venas y sombra del párpado |
| Pestañas | tarjetas que siguen al párpado |

## Movimiento

- Sacudida: 21 ms más 2,2 ms por grado.
- Microsacudidas entre 0,15 y 0,6 grados.
- Parpadeo cada 3 a 6 s; más al hablar y menos con miedo o concentración.
- Los dos ojos convergen: a 40 cm cada uno gira 4,6 grados.
- Primero llegan los ojos y luego la cabeza.
- La pupila responde a la luz: cierra más rápido de lo que abre.

`pruebas/facs.test.js` mide duración, convergencia, parpadeo y pupila.

## Fuentes

- Bahill, Clark y Stark, 1975: https://doi.org/10.1016/0025-5564(75)90075-9
- Bérard et al., 2014: https://doi.org/10.1145/2661229.2661285
