# Experimentos fallidos

Léelo antes de tocar a una persona. Cada caso ocurrió en este proyecto: síntoma, causa y salida.

## Ojos saltones por un centro mal medido
Síntoma: globos fuera de los párpados en cinco personas. Causa: el centro se tomaba como media de los puntos de la esclerótica, que solo cubren la parte visible. Salida: ajuste de esfera por mínimos cuadrados (`esfera()` en `persona.py`).

## Cuello de camisa negro y deshilachado
Síntoma: triángulos negros alrededor del cuello. Causa: la hoja del cuello quedaba con las caras al revés y a menos de 2 mm de la camisa. Salida: separar la hoja, invertir sus caras y apoyarla 10 mm por fuera.

## Costura de color cruzando las rodillas
Síntoma: línea naranja en los vaqueros a la altura de la rodilla. Causa: el relieve de costura del patrón coincidía con la unión de mallas. Salida: zona lisa anclada a la rodilla (`liso` en `vestir.py`).

## Barba a trazos negros
Síntoma: guiones negros sobre la piel. Causa: tarjetas de 3 mm con decenas de pelos dentro; al reducirse la textura se vuelven manchas opacas. Salida: cintas de alrededor de 1 mm con una o dos hebras y barba pintada debajo.

## Sienes y raya sin pelo
Síntoma: franja de piel entre la cara y la melena. Causa: la línea de nacimiento era demasiado alta en las sienes y las tarjetas nacen hacia atrás. Salida: línea corregida y una capa base corta pegada al cráneo.

## Prenda que copia el cuerpo
Síntoma: chaqueta ceñida que marcaba el torso como si fuera pintura. Causa: la tela chocaba con el cuerpo detallado y caía en cada hueco. Salida: `puente()` en `ropa.py`, una envolvente suave del tronco como base y como superficie de choque.

## Pañuelo roto
Síntoma: solo asomaban trozos con borde dentado. Causa: radio fijo, menor que el de la chaqueta. Salida: medir el radio en cada ángulo sobre la prenda ya puesta.

## Chaleco con picos a los lados
Síntoma: puntas negras a la altura de la cintura. Causa: el ancho se medía en el hombro y alcanzaba los brazos. Salida: medir el costado del tronco sin contar los brazos.

## Pestañas deformadas con el resto del pelo
Síntoma: al parpadear se quedaban abiertas. Salida: copia propia de posiciones, movida por los mismos pesos que el párpado.

## Equipo casi negro
Síntoma: casco y chaleco oscuros aunque su color fuera verde. Causa: las piezas por campo de distancia salían con las caras hacia dentro y la luz les llegaba por detrás. Salida: `empaquetar.mjs` compara cara y normal y gira la pieza entera.

## Empujar los bajos fuera de la bota en línea recta
Síntoma: la tela explotaba en picos. Salida: empuje en polar alrededor de la caña, con tope de 22 mm.

## Codo partido al llevar el brazo atrás
Síntoma: el antebrazo se separaba de la manga. Causa: la dirección del codo cambiaba de lado a mitad del balanceo y parte del faldón pesaba en el brazo. Salida: codo siempre hacia atrás y pesos que ignoran la tela que mira hacia otro lado.

## Dar por buenas las pruebas del cuerpo ligero
Síntoma: la recarga fallaba 78 mm y el laboratorio de equipo se cerraba, pero las pruebas anteriores estaban en verde. Causa: corrían antes de tener las personas detalladas y medían el cuerpo de reserva. Salida: repetir toda la batería con los recursos definitivos.

## Lo que no se intentó y por qué
- FLAME, SMPL-X y MANO: sus licencias no permiten el uso comercial sin acuerdo.
- Generadores de caras por difusión: no dan malla animable ni garantizan que la cara no sea de alguien.
