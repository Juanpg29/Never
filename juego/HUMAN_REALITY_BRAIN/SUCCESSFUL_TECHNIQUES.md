# Técnicas que funcionan

- **Deformación inversa.** El cuerpo se modela con los brazos a 45° y se lleva a la postura base con la inversa exacta. No se hunde el hombro al bajar el brazo. `ajuste.py`, `a_base`.
- **Cara estadística con límite.** Se combinan identidades de ICT-FaceKit y se mide la rareza (Mahalanobis). Por encima de 1,2 empieza a parecer caricatura. `cara.py`.
- **Color de piel por pigmentos.** Melanina y hemoglobina deciden el color; el mapa añade pecas, vasos y zonas. Evita la piel de un solo tono. `piel.py`.
- **Dispersión barata.** Curvatura y ángulo de luz tiñen el borde de la sombra; la oreja transmite luz. Sin pasadas extra. `humano.js`, `matPiel`.
- **Arrugas por compresión.** La malla sabe cuánto se encoge cada zona y ahí sube el relieve. No hace falta un mapa por gesto.
- **Expresiones dispersas.** Solo se guardan los vértices que se mueven más que un umbral.
- **Ropa por fuera garantizada.** Tras simular, `separar()` empuja lo que quede a menos de 3,5 mm de la piel y cuenta lo que no pudo.
- **Capas vivas.** Sudor, lluvia, barro, polvo, enrojecimiento y marcas son valores de 0 a 1 que cambian color y brillo, no texturas nuevas.
- **Equipo medido sobre el cuerpo.** Botas, chaleco y casco son campos de distancia que leen la anatomía de cada persona.
- **Carga por orden de cercanía.** El menú espera solo a los compañeros; el resto llega después. Si falla, quedan los cuerpos ligeros.
