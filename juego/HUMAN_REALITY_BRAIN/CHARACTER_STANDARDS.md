# Estándares de personaje

## Datos que necesita la fábrica
- `MH_DATA`: carpeta `makehuman/data` de MakeHuman (malla base CC0).
- `ICT_DATA`: raíz de ICT-FaceKit (MIT).
- `PY`: Python con numpy, scipy, scikit-image, Pillow y `bpy`. `BASISU`: ejecutable de Basis Universal.
- `HUM_CACHE` (opcional): carpeta donde guardar las telas ya simuladas.

Los datos no se copian al repositorio. Las fichas de `herramientas/humanos/personas/` son el original editable; lo de `web/recursos/humanos/` es la versión optimizada y se regenera.

## Requisitos
- Persona adulta. La fábrica rechaza menores de 18 años.
- Original: no se nombra ni se imita a nadie real.
- Estatura entre 1,45 y 2,05 m; rareza facial hasta 1,2 recomendada y 1,6 como tope; entre 3 y 6 rasgos marcados.
- Menos de 60 puntos de piel atravesando la ropa.
- Malla de menos de 900 KB y texturas medias de menos de 3 MB.
- Cuatro niveles de detalle que bajan de triángulos.
- La ropa cae sobre el cuerpo; no lo copia.

## Rúbrica (100 puntos)
Anatomía 10, rostro 15, piel 15, ojos 10, pelo 5, manos 10, ropa 5, animación 15, luz 5, rendimiento móvil 10.

- La referencia es la fotografía de una persona, no el prototipo anterior.
- Quien crea no puntúa. Lo hace `realism-critic` con capturas del motor.
- Lo que no se midió no puntúa. Sin prueba en teléfono, el rendimiento móvil no puede pasar de 5.
- Una corrección se vuelve a evaluar con las mismas cámaras y luces.
