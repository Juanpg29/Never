# David, el juego

Juego 3D en español sobre la vida de David, para teléfono y computadora. No necesita internet ni instalar nada más que Node.js:

    node juego-david/servir.js

Abra http://127.0.0.1:3100. También funciona en cualquier alojamiento de páginas estáticas subiendo esta carpeta.

| Capítulo | Pasaje | Se juega |
|---|---|---|
| El pastor | 1 Samuel 16 y 17:34-37 | Reunir ovejas y espantar al león y al oso con la honda |
| El arpa | 1 Samuel 16:14-23 | Ritmo con cuatro cuerdas para calmar a Saúl |
| El gigante | 1 Samuel 17 | Escoger cinco piedras y apuntar a la frente |
| La cueva | 1 Samuel 24 | Sigilo, y decidir qué hacer con Saúl |
| El rey | 2 Samuel 6 | Danzar al compás e invitar al pueblo |
| Noche de fieras | 1 Samuel 17:34-37 | Modo sin fin: oleadas cada vez más rápidas (se abre al ganar El pastor) |

Cada acierto seguido sube el multiplicador hasta ×5 y cada capítulo guarda su récord. Las teselas ganadas desbloquean ropa para David.

Controles: palanca táctil y un botón, o WASD/flechas y espacio. En el arpa: tocar las cuerdas, o D, F, J y K. Escape pausa. El avance se guarda en el navegador.

`js/main.js` lleva el ciclo del juego; cada `js/cap-*.js` es un capítulo; `js/figuras.js` construye personajes y mundo; `js/mosaico.js` es el efecto de teselas; `js/sonido.js` sintetiza música y efectos.

Créditos: three.js (MIT); Mona Sans y Suez One (SIL OFL 1.1); licencias en `recursos/`. Dirección visual guiada por [impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0), sin incluir su código. Citas: Reina-Valera 1909, dominio público. Hay libertades de juego: el escudero que alza el escudo, las jabalinas y los guardias dentro de la cueva no están así en el texto bíblico.
