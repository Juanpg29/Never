# Herramientas y repositorios

Revisión del 28 de diciembre de 2026 para la demostración «Valle de Ela»: web, Three.js r170, WebGL2, sin compilación.

**Cómo se comprobó.** «Disponible», versión y commit salen de `git ls-remote` contra GitHub; la licencia, del archivo de licencia del propio repositorio; el hardware, de su README. La columna «encaje» es criterio técnico nuestro, no una prueba: solo se ha ejecutado lo marcado como **usado**. Esto no es asesoramiento legal.

## 1. Lo que se usa hoy

| Pieza | Versión | Licencia leída | Para qué |
|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) y sus addons | r170 (la última publicada es r188) | MIT | Motor de render |
| [N8AO](https://github.com/N8python/n8ao) | 1.9.4 de npm (última etiqueta v2.1.2) | CC0 en el archivo LICENSE; el `package.json` dice ISC. Las dos son permisivas | Oclusión ambiental |
| [MakeHuman](https://github.com/makehumancommunity/makehuman), solo datos | commit a8bc2d54ff | **Datos CC0**; código AGPL-3.0 | Malla base y formas (targets) |
| [MPFB2](https://github.com/makehumancommunity/mpfb2), solo datos | commit 30c159e463 | **Datos CC0**; código GPL-3.0 | Esqueleto y pesos |
| [Blender](https://github.com/blender/blender) como módulo `bpy` | 5.3.1 | GPL | Tela y proceso de mallas, sin interfaz. No se distribuye con el juego |
| [Playwright](https://github.com/microsoft/playwright) | el del entorno | Apache 2.0 | Pruebas en navegador y capturas |
| [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | 4.5.1 | MIT | Optimizar los GLB |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | 1.3.0 | MIT | Compresión de mallas y su decodificador web |
| [cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) | commit 09a07f54f3 | Sin archivo LICENSE. Su `READMEFIRST.txt` cita a la CMU: uso libre en proyectos de investigación y comerciales | Captura de movimiento |
| Texturas de ambientCG | copia en Hugging Face: [nyuuzyou/ambientcg](https://huggingface.co/datasets/nyuuzyou/ambientcg) | CC0, según la ficha de la copia | Suelo, roca, tela |
| HDRI de Poly Haven | copia en Hugging Face: [Shashipandey/polyhaven-4k](https://huggingface.co/datasets/Shashipandey/polyhaven-4k) | La copia **no declara licencia**. El README oficial de [Public-API](https://github.com/Poly-Haven/Public-API) dice que los recursos son CC0 | Luz del cielo |

El código AGPL y GPL de MakeHuman, MPFB2 y Blender no se incluye en el juego. MakeHuman y MPFB2 declaran además que no reclaman nada sobre lo exportado. El sonido (`js/sonido.js`) es código propio, sin archivos ni bibliotecas.

Crédito que pide la CMU: *The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.*

## 2. Repositorios pedidos

Todos estaban disponibles. En «hardware», «—» significa que no se vio un requisito especial en su README.

### Personajes y animación

| Repositorio | Visto | Licencia | Hardware | Encaje y veredicto |
|---|---|---|---|---|
| [makehuman](https://github.com/makehumancommunity/makehuman) | v1.3.0 | AGPL-3.0 (código), CC0 (datos) | — | **Usado**: datos |
| [mpfb2](https://github.com/makehumancommunity/mpfb2) | v2010-submitted-to-blender | GPL-3.0 (código), CC0 (datos) | Blender | **Usado**: datos |
| [MB-Lab](https://github.com/animate1978/MB-Lab) | 1_8_1; su README la llama versión final | GPL-3.0 (código), **AGPL-3.0 (datos y modelos generados)** | Blender 4.0 o posterior | **Descartado**: los personajes exportados heredan la AGPL |
| [ozz-animation](https://github.com/guillaumeblanc/ozz-animation) | 0.17.0 | MIT | — | **Descartado aquí**: es C++; Three.js ya mezcla clips. Útil en un motor nativo |
| [AnimatedDrawings](https://github.com/facebookresearch/AnimatedDrawings) | v0.0.1, archivado | MIT, pesos incluidos | Docker; recomienda 16 GB si falta memoria | **Descartado**: anima dibujos infantiles en 2D |
| [mediapipe](https://github.com/google-ai-edge/mediapipe) | v1.5.0 | Apache-2.0 | — | **Útil más adelante**: capturar gestos con cámara. Falta revisar la licencia de cada modelo |

### Motores y render

| Repositorio | Visto | Licencia | Hardware | Encaje y veredicto |
|---|---|---|---|---|
| [blender](https://github.com/blender/blender) | v5.3.1 | GPL | Funciona aquí sin GPU | **Usado** en el taller |
| [godot](https://github.com/godotengine/godot) | 4.8-stable | MIT | — | **Descartado hoy**: obliga a rehacer el juego. Alternativa libre si se deja la web |
| [three.js](https://github.com/mrdoob/three.js) | r188 | MIT | WebGL2 en este proyecto | **Usado** (r170). Subir de versión exige repasar materiales y pases |
| [Babylon.js](https://github.com/BabylonJS/Babylon.js) | 9.40.0 | Apache-2.0 | — | **Descartado**: buen motor web, pero cambiar no resuelve el límite principal, que son los modelos y las texturas |
| [filament](https://github.com/google/filament) | v1.82.0 | Apache-2.0 | — | **Descartado**: solo cubre el render; habría que rehacer el resto |
| [MaterialX](https://github.com/AcademySoftwareFoundation/MaterialX) | v1.39.6 | Apache-2.0 | — | **Útil más adelante**: llevar materiales a otro motor |
| [OpenImageIO](https://github.com/AcademySoftwareFoundation/OpenImageIO) | v3.2.3.0 | Apache-2.0 | — | **Útil más adelante**: lotes grandes de texturas. Hoy basta con Pillow y OpenEXR |

### Física, navegación y comportamiento

| Repositorio | Visto | Licencia | Encaje y veredicto |
|---|---|---|---|
| [JoltPhysics](https://github.com/jrouwe/JoltPhysics) | v5.7.0 | MIT | **Útil más adelante**, con su versión para la web (sección 3) |
| [bullet3](https://github.com/bulletphysics/bullet3) | 3.25 | zlib, salvo `Extras` y bibliotecas de terceros | **Descartado**: hay opciones más modernas para la web |
| [rapier](https://github.com/dimforge/rapier) | v0.36.1 | Apache-2.0 | **Útil más adelante** si hacen falta objetos que caigan y choquen de verdad |
| [recastnavigation](https://github.com/recastnavigation/recastnavigation) | v1.6.0 | zlib | **Útil más adelante**: búsqueda de caminos. En el valle abierto bastan círculos de colisión |
| [BehaviorTree.CPP](https://github.com/BehaviorTree/BehaviorTree.CPP) | 4.11.2 | MIT | **Descartado**: C++. La idea se puede escribir en poco JavaScript |

### Formatos y recursos

| Repositorio | Visto | Licencia | Encaje y veredicto |
|---|---|---|---|
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | v1.3 | MIT | **Usado** |
| [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | v4.5.1 | MIT | **Usado** |
| [draco](https://github.com/google/draco) | 1.5.9 | Apache-2.0 | **Descartado**: ya se comprime con meshoptimizer; sería un segundo decodificador |
| [glTF-Blender-IO](https://github.com/KhronosGroup/glTF-Blender-IO) | v4.2.3 | Apache-2.0 | **Disponible sin instalarlo**: viene dentro de Blender |
| [glTF-Validator](https://github.com/KhronosGroup/glTF-Validator) | 2.0.0-dev.3.10 | Apache-2.0 | **Útil ya**: conviene pasarlo a cada GLB. No se ha ejecutado |
| [Poly-Haven/polyhavenassets](https://github.com/Poly-Haven/polyhavenassets) | v1.2.4 | GPL-3.0 (complemento) | **No necesario**: complemento de Blender. Se usan solo los HDRI |
| [Poly-Haven/Public-API](https://github.com/Poly-Haven/Public-API) | commit ff96508111 | AGPL-3.0 (código) | **No usado**: su API en vivo pide el crédito «Powered by Poly Haven» |

### Modelos generativos y captura de escenas

| Repositorio | Visto | Licencia | Hardware (README) | Veredicto |
|---|---|---|---|---|
| [TRELLIS](https://github.com/microsoft/TRELLIS) | commit 193e0502b5 | MIT en código y modelos. Ojo: `diffoctreerast` deriva de un componente de gaussian-splatting **no comercial** | NVIDIA, 16 GB de VRAM o más | **Útil más adelante** para utilería, evitando ese submódulo. Aquí no hay GPU |
| [Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) | commit f8db63096c | **Licencia comunitaria propia, no libre** | 6 GB de VRAM para la forma, 16 GB con textura | **Descartado** (ver abajo) |
| [TripoSR](https://github.com/VAST-AI-Research/TripoSR) | commit 107cefdc24 | MIT, pesos incluidos | Unos 6 GB de VRAM | **Útil más adelante** como boceto de objetos; no para caras |
| [gaussian-splatting](https://github.com/graphdeco-inria/gaussian-splatting) | commit 54c035f783 | **Solo investigación y evaluación, no comercial** | CUDA; 24 GB de VRAM para la calidad del artículo | **Descartado** por licencia, y porque la escena no admite bien luz nueva ni personajes animados |

**Hunyuan3D-2.** La licencia no se aplica en la Unión Europea, el Reino Unido ni Corea del Sur. La cláusula 5.c prohíbe usar, distribuir o mostrar allí también los *resultados* generados. Una web pública llega a esos países, así que ni siquiera un modelo exportado sería seguro. Además exige permiso aparte a partir de un millón de usuarios al mes.

## 3. Otros repositorios útiles

| Repositorio | Visto | Licencia | Para qué |
|---|---|---|---|
| [N8AO](https://github.com/N8python/n8ao) | v2.1.2 | CC0 / ISC | **Usado** |
| [cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) | commit 09a07f54f3 | Uso libre según la CMU | **Usado** |
| [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | v0.10.1 | MIT | Rayos y colisiones rápidos contra mallas densas |
| [recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js) | 0.43.0 | MIT | Recast para la web |
| [JoltPhysics.js](https://github.com/jrouwe/JoltPhysics.js) | 1.1.2 | MIT | Jolt para la web |
| [rapier.js](https://github.com/dimforge/rapier.js) | v0.19.3 | Apache-2.0 | Rapier para la web |
| [KTX-Software](https://github.com/KhronosGroup/KTX-Software) | v4.4.2 (v5 en pruebas) | Apache-2.0 casi todo; el decodificador `etcdec` **no es libre** y se puede excluir | Texturas comprimidas en la GPU: la mejora más clara para móviles |
| [three-good-godrays](https://github.com/Ameobea/three-good-godrays) | commit 2d15ba9239 | zlib | Rayos de luz volumétricos |
| [postprocessing](https://github.com/pmndrs/postprocessing) | v7 en beta | zlib | Cadena de efectos; hoy se usa la de Three.js |
| [GaussianSplats3D](https://github.com/mkkellogg/GaussianSplats3D) | v0.4.7 | MIT (solo el visor) | Fondos capturados con fotos, si se entrenan con una herramienta de licencia libre |

Estado de la demostración, mediciones y límites: [REVISION.md](REVISION.md).

## 4. Migrar a Unreal Engine 5

Hoy no se recomienda. La demostración web debe servir antes para fijar el relato, los controles y la escala; después se decide.

**Qué ganaríamos**

- **Lumen**: luz rebotada y reflejos dinámicos. Aquí se aproximan con HDRI y oclusión ambiental.
- **Nanite**: roca y terreno con muchísimo más detalle, sin preparar niveles a mano.
- **MetaHuman**: caras con gestos de calidad cinematográfica, el punto más difícil de lograr en la web.
- **Groom**: cabello y barba por mechones, con física.

**Qué exige**

- **Un PC de trabajo.** Epic recomienda Windows 11, procesador de cuatro núcleos, 32 GB de RAM y 8 GB de VRAM o más ([requisitos](https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine)). El entorno actual no tiene GPU: el trabajo no se podría hacer ni comprobar en él.
- **Aceptar la licencia de Epic.** En juegos, 5 % de los ingresos brutos por encima del primer millón de dólares por producto ([licencia](https://www.unrealengine.com/en-US/license)). El motor no es software libre.
- **Perder la partida en el navegador.** Se descarga un ejecutable, o se transmite vídeo desde servidores con GPU, con coste por jugador.
- **Jugadores con mejor equipo** y personas con experiencia en Unreal.

**Pasos**

1. Terminar y medir esta demostración; anotar qué diferencias con la referencia se deben de verdad al motor.
2. Conseguir el PC y revisar las licencias vigentes.
3. Prueba pequeña: David en primer plano, con MetaHuman y Groom, junto al arroyo.
4. Compararla con la web en imagen, FPS, tamaño y coste. Seguir solo si la mejora lo justifica.
5. Rehacer la misión 05 completa.
6. Pasar las otras misiones por bloques, con la versión web en línea mientras tanto.

**Qué se reaprovecha**

| Se conserva | Se adapta | Se rehace |
|---|---|---|
| Relato, orden de las 50 misiones y referencias bíblicas | Modelos y clips glTF: escala, ejes y esqueleto | Shaders, posproceso y agua |
| Texturas y HDRI CC0 | Mapa de alturas y posiciones del valle | Controles, cámara, interfaz e IA |
| Criterios de prueba y diseño de los encuentros | Sonidos, grabándolos a WAV | Lógica en JavaScript, a Blueprint o C++ |

Paso intermedio posible: desde junio de 2025 MetaHuman se puede usar en otros motores, según [CG Channel](https://www.cgchannel.com/2025/06/you-can-now-sell-metahumans-or-use-them-in-unity-or-godot/). Llevar uno a Three.js exigiría reducir mucho la malla, los gestos y el cabello, y aclarar si una web pública, que entrega el archivo del modelo a cualquiera, cumple la licencia.

## 5. Verificado y no verificado

**Verificado hoy**

- Existencia, etiqueta o commit de cada repositorio de las tablas.
- Licencia leída en su archivo, salvo cmu-mocap, que no lo tiene y se leyó en su `READMEFIRST.txt`.
- Hardware de TRELLIS, Hunyuan3D-2, TripoSR y gaussian-splatting, leído en sus README.
- Licencia MIT en las fichas de pesos de TRELLIS y TripoSR en Hugging Face.

**No verificado**

- **Webs oficiales de ambientCG y Poly Haven**: la red de este entorno las bloquea. La CC0 se apoya en la ficha de la copia y en el README de Public-API.
- **Que las copias de Hugging Face sean idénticas a los originales.** Las mantienen terceros. Antes de publicar conviene descargar los mismos archivos de la fuente oficial.
- **Páginas de Epic**: también bloqueadas. Requisitos y regalías proceden de resultados de búsqueda que las citan; lo de MetaHuman, de prensa especializada. Falta leer el contrato vigente.
- **Pérdida del navegador, transmisión de vídeo y valoración de Lumen, Nanite y Groom**: conocimiento general, no comprobado hoy.
- **Licencia de cada modelo de MediaPipe** y de las dependencias internas de cada repositorio.
- **Rendimiento** de lo que no está marcado como usado.
