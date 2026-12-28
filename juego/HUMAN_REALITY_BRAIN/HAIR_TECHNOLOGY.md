# Pelo

## Generación

`pelo.py` reparte raíces según una máscara de nacimiento irregular y hace crecer cada mechón siguiendo un campo de dirección por estilo, con gravedad, rigidez, separación del cráneo y rizo. Cada mechón se convierte en una tarjeta con normal suave y dirección del cabello.

Estilos: `atras`, `raya`, `corto`, `melena`, `mono`, `rizado` y `rapado`. La raíz se pinta además en la piel para que no se vean huecos.

## Barba, cejas y vello

- Sombra y puntos en la textura de la piel.
- A partir de 1,5 mm, tarjetas finas de un tramo.
- Cejas en textura con relieve; pestañas en tarjetas.

## Luz y movimiento

`RE_Pelo` usa dos brillos desplazados a lo largo del cabello. El viento, el giro y la inercia mueven la punta con un muelle; el agua lo oscurece, lo pega y le da brillo.

## Costo

Es la parte más cara de una persona cercana: hasta 18.000 triángulos en el primer nivel. Por eso se descartan tarjetas al azar con la distancia y se ensanchan las que quedan.

## Fuentes

- Marschner et al., 2003: https://doi.org/10.1145/882262.882345
- Scheuermann, 2004, *Practical Real-Time Hair Rendering and Shading*, SIGGRAPH Sketches
