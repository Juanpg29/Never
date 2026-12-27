# Trazalar: estudio de arquitectura e interiores

Un solo modelo para el plano, el 3D, los interiores, las láminas y las exportaciones. Módulos ES sin compilación; `../index.html` los carga con un mapa de importación.

| Archivo | Función |
|---|---|
| `modelo.js` | Entidades con id permanente, niveles, capas, deshacer y rehacer |
| `unidades.js`, `geometria.js`, `derivado.js` | Unidades (todo se guarda en mm), geometría, uniones de muros, aberturas y espacios |
| `planta.js`, `pinta.js`, `vista2d.js` | Plano y editor 2D |
| `solidos.js`, `materiales.js`, `vista3d.js` | Geometría 3D, materiales, luz, recorrido e imagen final |
| `alzados.js`, `laminas.js` | Elevaciones, secciones, tablas y PDF a escala |
| `exporta.js`, `ifc.js`, `importa.js`, `convierte.js` | DXF, SVG, IFC, imágenes, PDF y casas del diseñador anterior |
| `analisis.js`, `genera.js`, `ia.js` | Revisión de distribución, casas generadas y órdenes con vista previa |
| `guarda.js`, `estudio.js`, `paneles.js`, `dialogos.js` | Guardado, versiones e interfaz |

## Dependencias

| Paquete | Versión | Licencia | Uso |
|---|---|---|---|
| three | 0.187.0 | MIT | 3D, GLB, glTF y OBJ |
| three-mesh-bvh | 0.10.1 | MIT | Lo requiere el trazador |
| three-gpu-pathtracer | 0.0.26 | MIT | Imagen final con rebotes de luz |
| @flatten-js/core | 1.7.1 | MIT | Cruces de líneas y arcos |
| polygon-clipping | 0.15.7 | MIT | Unión y resta de polígonos |
| pdf-lib | 1.17.1 | MIT | PDF vectorial |
| pdfjs-dist | 6.5.438 | Apache-2.0 | Leer PDF |
| dxf-parser | 1.1.2 | MIT | Leer DXF |
| @tarikjabiri/dxf | 2.10.1 | MIT | Escribir DXF |
| web-ifc | 0.0.81 | MPL-2.0 | Solo para comprobar IFC |
| three | 0.147.0 | MIT | Diseñador anterior |

## Pruebas

`npm install && npm test`

## Límites

- No lee ni escribe DWG o RVT, y no importa IFC.
- No tiene panoramas 360, escaneo LiDAR ni realidad aumentada.
- La detección de muros en imágenes es una estimación: se calibra y se confirma antes de crear nada.
- Las láminas y la revisión son preliminares. Lo estructural, eléctrico, normativo y de seguridad lo revisa un profesional autorizado.
