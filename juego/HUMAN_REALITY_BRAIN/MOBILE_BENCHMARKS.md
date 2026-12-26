# Rendimiento móvil

**No hay ninguna medición en teléfono.** Lo de abajo se midió en Chromium sobre un servidor, sin GPU de teléfono. Sirve para comparar versiones, no para afirmar 30 o 60 FPS.

| Medida | Valor | Cómo |
|---|---|---|
| Persona en primer plano | 57 881 triángulos, 8 llamadas | Contador del motor en el laboratorio |
| Texturas de personas en memoria | 90 MB en el laboratorio | KTX2, sumando las cargadas |
| Cara: 53 expresiones y arrugas | 1,0 a 1,2 ms por cuadro | Reloj del motor, primer plano |
| Simulación de la operación | 0,9 a 1,6 ms por cuadro | Casos 17 y perfil de CPU |
| Escena de operación | 658 mil triángulos con sombras, 172 llamadas | Caso 17 |
| Descarga por persona | 0,4 a 0,9 MB de malla y unos 2 MB de texturas medias; 8 MB en alta | Archivos |

## Qué se adapta

- Cuatro niveles de cuerpo: 16 271, 6 551, 2 031 y 742 triángulos.
- La cara no se calcula a más de 7 m.
- Texturas medias primero; las altas solo para quien está cerca y si la calidad lo permite.
- Resolución adaptable. Si faltan los archivos, el juego arranca con cuerpos ligeros (caso H6).

## Qué falta medir en un iPhone y un Android

FPS medio y peor 1 %, memoria, temperatura a los 15 minutos, consumo de batería y tiempo de carga. El juego muestra la fluidez en la pausa y al terminar la partida: con esas dos cifras y el modelo del teléfono basta para la primera fila real.
