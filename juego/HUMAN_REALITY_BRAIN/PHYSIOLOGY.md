# Fisiología visible

Abstracción de juego, no guía médica. El estado vive en `nucleo/salud.js` y `nucleo/capas.js`; el material solo lo dibuja.

| Señal | Causa | Sube | Baja |
|---|---|---|---|
| Respiración | cansancio, dolor | 0,2 a 0,7 ciclos/s | con el descanso |
| Sudor | calor y esfuerzo | constante de 10 s | constante de 45 s |
| Rubor | esfuerzo o frío | 8 s | 8 s |
| Agua | lluvia o mar | 8 s; el mar moja al instante | 70 s, menos con viento |
| Barro | suelo blando mojado | por pasos, agachado o tumbado | lo lava el mar |
| Vaho | frío | por debajo de 0,42 de temperatura | — |

La temperatura es un número de 0 a 1 que combina hora, lluvia, viento, techo, ropa mojada y esfuerzo.

`pruebas/capas.test.js` comprueba que secarse tarda más que sudar, que bajo techo no llueve, que el barro sube con la postura y que ninguna capa sale de rango.

Fuente: OpenStax, *Anatomy and Physiology 2e*, capítulos 5, 22 y 24: https://openstax.org/details/books/anatomy-and-physiology-2e
