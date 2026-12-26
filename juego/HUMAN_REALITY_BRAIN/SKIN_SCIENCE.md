# Piel

## Color

El tono sale de dos pigmentos, melanina y hemoglobina, no de elegir un color. `piel.py` suma mapas de cada uno: sol en frente, nariz y pómulos; sangre en mejillas, orejas, labios y nudillos; pecas, lunares, manchas de edad y ojeras. Subir `mel` de 0,2 a 1,55 recorre desde piel muy clara hasta oscura con el mismo código.

## Relieve

- 2048 px por persona para poros grandes, arrugas y cicatrices.
- Una textura fina repetible para el poro cercano, con escala distinta por zona.
- Las arrugas dinámicas aparecen cuando el gesto comprime la malla. Se mide el área de cada triángulo frente al reposo.

## Luz

`RE_Piel` en `escena/humano.js`:

- Difusa con envoltura distinta por canal: el rojo entra más en la sombra que el azul.
- Normal suave para el rojo y detallada para el azul.
- Dos lóbulos de brillo y reflectancia frontal de 0,028.
- Luz que atraviesa la oreja.

Es una aproximación barata pensada para teléfono. No hay difusión en pantalla ni trazado de rayos.

## Capas

Sudor, agua, barro, polvo, rubor y marcas se aplican con ruido y con altura respecto al suelo, así que nunca son un tinte uniforme. La ropa usa las mismas capas.

## Fuentes

- Donner y Jensen, 2006: https://doi.org/10.2312/EGWR/EGSR06/409-417
- Jimenez et al., 2015: https://doi.org/10.1111/cgf.12529
- Graham et al., 2013, microgeometría: https://doi.org/10.1111/cgf.12053
- Penner y Borshukov, 2011, *Pre-Integrated Skin Shading*, GPU Pro 2
