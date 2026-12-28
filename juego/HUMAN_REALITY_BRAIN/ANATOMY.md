# Anatomía

Lo que el generador usa, de dónde sale y en qué código vive.

| Hecho | Uso en el juego | Código | Fuente |
|---|---|---|---|
| El adulto mide entre 7 y 7,8 cabezas y la entrepierna queda cerca de la mitad | Comprobación visual en la cámara `cuerpo` | `estudio.js` | [1] |
| Las articulaciones están dentro del volumen, no en la piel | 46 posiciones calculadas sobre la malla anatómica | `ajuste.py` `esqueleto` | [1][2] |
| El músculo conserva volumen al acortarse | Modelado en postura relajada y deformación inversa exacta | `ajuste.py` `a_base` | [1] |
| La masa muscular baja con la edad | Tope de `musculo`: 0,92 hasta los 45 años y menos después | `persona.py` `limites` | [1] |
| El pulgar se opone en otro eje | Eje de giro propio | `cuerpo.js` | [1] |
| Los ojos están a media altura de la cabeza | Medidas de la cara en desviaciones típicas | `cara.py` `MEDIDAS` | [3] |

## Cadena de un cuerpo

1. `persona(q)` mezcla formas CC0 por género, edad, masa muscular, grasa, proporción y mezcla ancestral.
2. `esqueleto()` obtiene las articulaciones y `pesos46()` reparte cada vértice entre cuatro huesos como máximo.
3. `a_reposo()` lleva el cuerpo a la postura del motor sin aplastar axilas ni hombros.
4. La cabeza anatómica se sustituye por la del modelo facial y se cose en el cuello.

## Límites conocidos

- No hay músculos simulados: el cambio de volumen sale de las formas y de la mezcla de huesos.
- El hombro con el brazo por encima de la cabeza pierde volumen. No se usa esa postura en el juego.

## Fuentes

1. OpenStax, *Anatomy and Physiology 2e* (CC BY 4.0): https://openstax.org/details/books/anatomy-and-physiology-2e
2. MakeHuman, malla y formas CC0: https://github.com/makehumancommunity/makehuman
3. Li et al., 2020, ICT-FaceKit: https://arxiv.org/abs/2004.03458
