# Rostro

## Cómo nace una cara

`cara.py` usa los 100 ejes de identidad de ICT-FaceKit (MIT). En vez de elegir ejes a ciegas, se fijan 18 medidas (largo y ancho de nariz, labio superior, mandíbula, mentón, separación de ojos…) y se resuelven con mínimos cuadrados regularizados. La semilla completa el resto. El resultado se vigila con la distancia de Mahalanobis: 0,6 a 1 da carácter; más de 1,2 empieza a ser caricatura.

La edad añade lo que los ejes no tienen: caída de mejilla y párpado, pérdida de grasa en sien, oreja y nariz algo mayores, y arrugas en la textura.

## Gestos

53 formas con los nombres de ARKit. `nucleo/facs.js` traduce 20 unidades de acción FACS a esas formas y define 12 emociones, dolor incluido.

- La intensidad social normal no pasa de 0,6.
- Los dos lados nunca valen lo mismo; cada persona tiene su asimetría.
- Hay tono muscular de fondo y microgestos de 0,2 a 0,4 s.
- Los labios se cierran por completo en m, b y p, y cada sonido empieza antes de oírse.

## Límite

Leer emociones en una cara es poco fiable incluso entre personas (Barrett et al., 2019). El juego no comunica nada importante solo con el gesto: siempre hay texto o sonido.

## Fuentes

- ICT-FaceKit: https://github.com/ICT-VGL/ICT-FaceKit
- Barrett et al., 2019: https://doi.org/10.1177/1529100619832930
- Edwards et al., 2016, JALI: https://doi.org/10.1145/2897824.2925984
