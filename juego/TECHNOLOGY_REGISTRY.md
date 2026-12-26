# Registro de tecnologías

25 de diciembre de 2026. 27 repositorios pedidos y las alternativas encontradas durante la búsqueda.

**Cómo leerlo.** «Probado» significa que se ejecutó aquí y hay un número. «Revisado» significa que se leyeron código, licencia y documentación, sin ejecutarlo. Las mediciones son de un servidor Linux con gráficos por software: sirven para comparar versiones, no para predecir un teléfono. **Ninguna prueba se hizo en iPhone o Android.**

La licencia se leyó en el archivo del propio repositorio. Esto no sustituye una revisión legal antes de vender el juego.

## 1. Resultado: antes y después

| Mejora integrada | Origen | Antes | Después |
|---|---|---|---|
| Ángulo de cadera al andar, error frente a una persona medida | OpenSim | 15,0° | **4,0°** |
| Ángulo de rodilla | OpenSim | 24,4° | **8,6°** |
| Ángulo de tobillo | OpenSim | 12,6° | **4,6°** |
| Duración del paso completo a 1,07 m/s (persona: 1,23 s) | OpenSim | 0,93 s | **1,24 s** |
| Deslizamiento máximo del pie que sostiene | OpenSim | 0,40 m/s | **0,18 m/s** |
| Rodilla doblada al revés durante una caída | MuJoCo | 4,3 % de los cuadros | **0,1 %** |
| Cadera fuera de rango en una caída | MuJoCo | 14,3 % | **0 %** |
| Tiempo de caída (referencia: 0,89 s) | MuJoCo | 0,60 s | **0,92 s** |
| Rostros | ICT-FaceKit y MakeHuman | Máscara fija | **53 expresiones, mirada, parpadeo, emoción y habla** |
| Triángulos por cuadro, media de 6 puntos del mapa | meshoptimizer | 637 mil | **465 mil** |
| Memoria de texturas de los materiales | Reorganización propia | 21,5 MB | **17,7 MB** |
| Tiempo de búsqueda de rutas, media | Comparación con Recast | 0,97 ms | **0,31 ms** |
| Agua | Espectro JONSWAP y olas de Gerstner | 3 olas | **13 olas, espuma en crestas, cáusticas** |
| Dibujo por cuadro, 3 vistas (software) | Suma de lo anterior | 371 a 473 ms | **330 a 438 ms** |

![Antes y después](docs/antes_despues.jpg)

**Lo que costó.** La descarga sube de 70 a 712 KB comprimidos, sin contar three.js, por los rostros y los cuerpos preparados. Las llamadas de dibujo suben de 83 a 105 de media. El estiramiento máximo momentáneo del cuerpo al caer sube de 5,8 a 9,6 %.

**Equilibrio del combate.** El jugador automático gana 9 de 16 partidas antes y 17 de 29 después (normal e intensa): sin cambio apreciable.

Repetir las mediciones: `npm test`, `npm run prueba-escena` y los programas de [`bancos/`](bancos). Con `RAIZ=<carpeta web>` se mide otra versión.

## 2. Selección por departamento

| Departamento | Prototipo actual | Versión de producción para teléfono |
|---|---|---|
| Marcha y biomecánica | Curvas de OpenSim | Igual, más captura de movimiento con licencia comercial |
| Caídas | Física propia ajustada con MuJoCo | Jolt |
| Rostros | Recursos CC0 de MakeHuman | MPFB2 en Blender o personajes a medida |
| Animación | Procedimental propia | Motor de animación de Unity; ozz solo con motor propio |
| Modelos | meshoptimizer, glTF-Transform y xatlas | Igual, con piezas retocadas por artistas |
| Texturas | Generadas al cargar; KTX2 en el equipo | KTX2 de Basis Universal |
| Agua | Propia | Propia, portada al motor |
| Navegación | A* propio | Recast |
| Multijugador | Ninguno; Colyseus medido aparte | Servidor autoritativo; Colyseus o Nakama para salas y cuentas |
| Audio | Web Audio | Steam Audio |
| Perfilado | Medidor propio | Tracy, RenderDoc y las herramientas de Apple y Android |

## 3. Repositorios pedidos

«Último cambio» es la fecha del último commit. En seguridad se indica solo lo observado; no se hizo una auditoría de código de cada uno.

### Anatomía, animación y biomecánica

| Tecnología | Licencia | Último cambio | Ventajas y límites | Decisión |
|---|---|---|---|---|
| [opensim-core](https://github.com/opensim-org/opensim-core) | Apache-2.0; modelo gait2392 CC BY 3.0 | 2026-12-03 | Modelo musculoesquelético con datos de una persona real. Solo un sujeto y una velocidad. 211 MB: no va en el teléfono | **Integrado como datos.** Probado |
| [mujoco](https://github.com/google-deepmind/mujoco) | Apache-2.0 | 2026-12-23 | Límites articulares y caídas creíbles. Su humanoide es simplificado. Versión web de 13 MB | **Integrado como referencia.** Probado |
| [makehuman](https://github.com/makehumancommunity/makehuman) | Código AGPL; recursos CC0 | 2024-06-26 | Rostro y expresiones reutilizables. Programa casi sin cambios desde 2024 | **Integrados solo los recursos CC0.** Probado. No se usa su código |
| [ozz-animation](https://github.com/guillaumeblanc/ozz-animation) | MIT | 2026-08-01 | Reproducción de animación muy eficiente en C++. Requiere animaciones ya hechas y motor propio | Reserva. Revisado |
| [mediapipe](https://github.com/google-ai-edge/mediapipe) | Apache-2.0 | 2026-12-24 | Extrae postura y rostro de un video. 69 MB en web; menos preciso que una captura profesional | Solo para producir animaciones. Revisado |
| [keyframe-coach](https://github.com/Guilherme-M-Mateus/keyframe-coach) | MIT | 2026-10-21 | Skill para revisar animación en Blender. Necesita Blender | Útil con un artista. Revisado |
| [blender_animation_mcp](https://github.com/kevindowling/blender_animation_mcp) | **Sin licencia** | 2026-08-23 | Controla Blender por un puerto local; la clave de acceso es opcional | Rechazado: sin permiso de uso |
| [Learned-Motion-Matching](https://github.com/pau1o-hs/Learned-Motion-Matching) | **Sin licencia** | 2022-12-28 | Buena técnica, proyecto detenido y sin permiso de uso | Rechazado. Alternativa: [Motion-Matching](https://github.com/orangeduck/Motion-Matching), MIT |
| [justrigit](https://github.com/SuddleMercury/justrigit) | AGPL-3.0 | 2026-11-02 | Esqueletos automáticos. La licencia no conviene dentro de un juego cerrado | No integrado. Revisado |

### Gráficos y optimización

| Tecnología | Licencia | Último cambio | Ventajas y límites | Decisión |
|---|---|---|---|---|
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT | 2026-12-12 | 313 KB y sin dependencias. Reduce el cuerpo de 24.000 a 1.320 triángulos con 18 mm de error, solo a distancia | **Integrado en la preparación de cuerpos y equipo.** Probado. El juego solo lleva el lector de geometría comprimida |
| [basis_universal](https://github.com/BinomialLLC/basis_universal) | Apache-2.0 | 2026-12-24 | Baja a un cuarto la memoria de texturas. El lector añade 582 KB | **Integrado en el equipo** (sección 5). Los materiales del mundo se siguen generando al cargar |
| [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | MIT | 2026-12-09 | Automatiza la preparación de modelos glTF | **Integrado en la fábrica de modelos.** Probado. No viaja en el juego |
| [filament](https://github.com/google/filament) | Apache-2.0 | 2026-12-23 | Dibujo físico de gran calidad en móvil. Es otro motor gráfico: obligaría a reescribir la escena. Su paquete web es de 2024 | No integrado. Revisado |
| [renderdoc](https://github.com/baldurk/renderdoc) | MIT | 2026-12-18 | Inspecciona cada cuadro en Android. No sirve para iOS | Para la etapa nativa. Sin probar |
| [tracy](https://github.com/wolfpld/tracy) | BSD de 3 cláusulas | 2026-12-23 | Mide tiempos muy finos. Requiere código nativo | Para la etapa nativa. Sin probar |

### Naturaleza

| Tecnología | Licencia | Último cambio | Ventajas y límites | Decisión |
|---|---|---|---|---|
| [ProceduralTerrains](https://github.com/ZyFou/ProceduralTerrains) | MIT | 2026-12-21 | Editor completo de terreno y agua. Trae React y 17 dependencias que el juego no necesita | Estudiado; sin copiar código |
| [jbouny/ocean](https://github.com/jbouny/ocean) | MIT | 2015-09-30 | Reflejo plano que obliga a dibujar la escena dos veces. Abandonado | Rechazado |
| [threejs-grass-water-shaders](https://github.com/boona13/threejs-grass-water-shaders) | MIT | 2026-05-09 | Buena referencia de hierba y agua | Estudiado; el juego ya tiene hierba interactiva |
| [polyfish](https://github.com/unclemattmakes/polyfish) | MIT | 2026-12-09 | Ecosistema marino; incluye el motor Jolt completo | Referencia para fauna futura. Revisado |
| [procedural-planet](https://github.com/jsquared71/procedural-planet) | Sin archivo de licencia | 2025-12-24 | Escala planetaria, innecesaria aquí | Rechazado |
| [threejs-ocean](https://github.com/mehmetkahya0/threejs-ocean) | **Sin licencia** | 2026-09-25 | Vistoso, sin permiso de uso | Rechazado |

El agua nueva es código propio basado en fórmulas públicas: espectro JONSWAP, olas de Gerstner y espuma donde la ola se pliega.

### Físicas e inteligencia artificial

| Tecnología | Licencia | Último cambio | Resultado | Decisión |
|---|---|---|---|---|
| [rapier](https://github.com/dimforge/rapier) | Apache-2.0 | 2026-10-10 | 8 cuerpos: 1,1 a 1,9 ms por paso, frente a unos 0,4 ms de la física propia. 1,66 MB comprimidos | Rechazado en el prototipo. Probado |
| [JoltPhysics](https://github.com/jrouwe/JoltPhysics) | MIT | 2026-12-24 | Muy usado en juegos y pensado para varios núcleos. El paquete web completo ocupa 46,8 MB | Elegido para la etapa nativa. Revisado |
| [recastnavigation](https://github.com/recastnavigation/recastnavigation) | Zlib | 2026-02-27 | 300 rutas: 0,12 ms de media; 17 no encontradas con esta configuración. El A* propio encuentra las 300 en 0,31 ms, sin añadir descarga | No integrado. Probado. Conviene en mapas mayores |

La comparación con Recast mostró dónde perdía tiempo el A* propio. Se reescribió y quedó tres veces más rápido.

### Multijugador y audio

| Tecnología | Licencia | Último cambio | Resultado | Decisión |
|---|---|---|---|---|
| [colyseus](https://github.com/colyseus/colyseus) | MIT | 2026-12-12 | 8 clientes reales en red local, 20 actualizaciones por segundo: 3 KB/s de bajada y 1,3 KB/s de subida por jugador, 93 MB de memoria, estados idénticos | Candidato. Probado en un banco aparte; **el juego no tiene multijugador** |
| [nakama](https://github.com/heroiclabs/nakama) | Apache-2.0 | 2026-12-19 | Cuentas, amigos y emparejamiento. Necesita base de datos y servidor | Para producción. Sin probar |
| [miniaudio](https://github.com/mackron/miniaudio) | Dominio público o MIT-0 | 2026-10-31 | Un solo archivo en C. El navegador ya ofrece audio espacial | Solo con motor propio. Revisado |

## 4. Tecnologías nuevas encontradas

| Área | Tecnología | Licencia y último cambio | Valoración |
|---|---|---|---|
| Anatomía | [MPFB2](https://github.com/makehumancommunity/mpfb2) | Recursos CC0, código con licencia propia aparte; 2026-12-20 | Sucesor activo de MakeHuman dentro de Blender. Recomendado |
| Rostros | [ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit) | MIT; 2020-12-01 | Modelo facial con expresiones. Su [laboratorio](https://vgl.ict.usc.edu/Data/ICTFaceModel) vende aparte la versión de alta resolución |
| Simulación muscular | [MyoSuite](https://github.com/MyoHub/myosuite) | Apache-2.0; 2026-11-29 | Músculos sobre MuJoCo. Solo para investigar |
| Simulación muscular | [MyoConverter](https://github.com/MyoHub/myoconverter) | Apache-2.0; 2023-09-28 | Pasa modelos de OpenSim a MuJoCo |
| Captura de movimiento | [100STYLE](https://ianxmason.github.io/100style/) | CC BY 4.0 según sus autores | Primera opción para locomoción; pide crédito |
| Captura de movimiento | [LaFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) | CC BY-NC-ND | Rechazado: no permite uso comercial |
| Captura de movimiento | [Bandai Namco](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) | CC BY-NC 4.0: no permite uso comercial | Descartado |
| Animación procedimental e IK | [Traverser](https://github.com/unitycoder/Traverser) | MIT; 2021-09-16 | Trepar y saltar en Unity. Sin mantenimiento |
| Animación procedimental e IK | [kinema](https://github.com/Nekuzaky/kinema) | Sin archivo de licencia en la raíz; 2026-07-22 | [Un listado](https://awesome.ecosyste.ms/projects/github.com%2Fnekuzaky%2Fkinema) dice MIT; confirmar antes de usar |
| Movimiento ocular | Implementación propia | Propia | Mirada con saltos rápidos y parpadeo. No apareció una biblioteca que la mejore |
| Materiales fotorrealistas | [Poly Haven](https://polyhaven.com/license) | CC0 | Escaneos con uso comercial libre. Recomendado para producción |
| Iluminación, cielo y clima | [three-geospatial](https://github.com/takram-design-engineering/three-geospatial) | MIT; 2026-05-27 | Atmósfera y nubes volumétricas. Su costo en teléfono está sin medir |
| Agua | [WebTide](https://github.com/BarthPaleologue/WebTide) | MIT; 2025-01-03 | Océano por FFT; necesita WebGPU |
| Agua | [fft-ocean](https://github.com/jbouny/fft-ocean) | MIT; 2015-09-28 | Abandonado |
| Colisiones y sombras | [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | MIT; 2026-12-17 | Útil si el mapa pasa a modelos complejos |
| Audio espacial | [Steam Audio](https://github.com/ValveSoftware/steam-audio) | Apache-2.0; 2026-12-02 | Oclusión y reflejos reales. Elegido para la etapa nativa |
| Audio espacial | [Resonance Audio](https://github.com/resonance-audio/resonance-audio) | Apache-2.0; 2022-09-08 | Detenido desde 2022 |
| Inteligencia artificial | [Yuka](https://github.com/Mugen87/yuka) | MIT; 2023-01-16 | Sin cambios desde 2023; la IA propia ya cubre su función |
| Multijugador | [FishNet](https://github.com/FirstGearGames/FishNet) | Apache-2.0, la edición Pro aparte; 2026-12-17 | Candidato en Unity |
| Multijugador | [Mirror](https://github.com/MirrorNetworking/Mirror) | MIT; 2026-11-18 | Candidato en Unity |
| Multijugador | [Netcode for GameObjects](https://github.com/Unity-Technologies/com.unity.netcode.gameobjects) | Licencia de Unity; 2026-12-24 | [Unity lo orienta](https://unity.com/blog/games/how-to-choose-the-right-netcode-for-your-game) a juegos casuales o cooperativos |
| MCP | [unity-mcp](https://github.com/CoplayDev/unity-mcp) | MIT; 2026-12-24 | Permite trabajar en Unity desde un asistente. Útil al pasar a Unity |
| MCP | [blender-mcp](https://github.com/ahujasid/blender-mcp) | GPL-3.0; 2026-12-21 | Herramienta externa; exige revisar los permisos antes de instalar |
| Skills | [threejs-game-skills](https://github.com/majidmanzarpour/threejs-game-skills) | MIT; 2026-12-10 | No instalada |
| Skills | [threejs-skills](https://github.com/CloudAI-X/threejs-skills) | MIT; 2026-12-23 | No instalada |
| Skills | [mint-threejs-skills](https://github.com/mintdotgg/mint-threejs-skills) | MIT; 2026-12-24 | No instalada |

Las tecnologías de esta sección se investigaron, pero no se ejecutaron. No se encontró una biblioteca que mejorara la vegetación interactiva o la física de materiales actuales sin cambiar de motor.

## 5. Equipo en primera persona

Detalle, imágenes y mediciones en [docs/armas.md](docs/armas.md).

### Repositorios pedidos

| Tecnología | Licencia | Para qué se evaluó | Decisión |
|---|---|---|---|
| [glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | MIT | Exportar los modelos | **Integrado.** Probado |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | MIT | Niveles de detalle y compresión | **Integrado.** Probado: de 1,2 millones a 20 mil triángulos con 0,16 mm de error |
| [basis_universal](https://github.com/BinomialLLC/basis_universal) | Apache-2.0 | Texturas KTX2, que se convierten a ASTC en teléfonos compatibles | **Integrado.** Probado en Chromium; ASTC sin comprobar en un teléfono |
| [blender-mcp](https://github.com/ahujasid/blender-mcp) | GPL-3.0 | Modelar en Blender desde un asistente | No instalado: ejecuta código en Blender y aquí no hay Blender. Útil con un artista |
| [ozz-animation](https://github.com/guillaumeblanc/ozz-animation) | MIT | Animación y compresión de animación | No integrado: aquí las animaciones se calculan y no ocupan descarga. Revisado |
| [filament](https://github.com/google/filament) | Apache-2.0 | Materiales físicos | No integrado: obligaría a cambiar de motor gráfico. Revisado |
| [JoltPhysics](https://github.com/jrouwe/JoltPhysics) | MIT | Caída de casquillos y objetos | No integrado: la física propia cubre estas piezas. Elegido para la versión nativa |
| [miniaudio](https://github.com/mackron/miniaudio) | Dominio público o MIT-0 | Sonido espacial y eco | No integrado: el navegador ya lo ofrece. Reserva para un motor propio |

### Herramientas nuevas encontradas

Licencia leída en el repositorio. Solo xatlas se ejecutó; las demás se revisaron.

| Área | Tecnología | Licencia | Valoración |
|---|---|---|---|
| Mapas UV | [xatlas](https://github.com/jpcy/xatlas), mediante el paquete npm `watlas` | MIT | **Integrado en la fábrica.** Aprovecha del 67 al 71 % de cada textura |
| Superficies duras | [ND](https://github.com/HugeMenace/nd) | GPL-3.0 | Modelado no destructivo en Blender |
| Superficies duras | [Hardflow](https://extensions.blender.org/add-ons/hardflow/) | GPL-3.0 | Cortes y biseles en Blender |
| Superficies duras | [Manifold](https://github.com/elalish/manifold) | Apache-2.0 | Operaciones sólidas fiables. Alternativa a los volúmenes propios |
| Superficies duras | [sdf](https://github.com/fogleman/sdf) | MIT | Mismo enfoque que la fábrica propia, en Python y sin conservar aristas vivas |
| Materiales PBR | [Material Maker](https://github.com/RodZill4/material-maker) | MIT | Texturas por nodos. [Versión 1.6 en abril de 2026](https://www.cgchannel.com/2026/04/open-source-material-authoring-software-material-maker-1-6-is-out/). Recomendado para un artista |
| Materiales PBR | [ArmorPaint](https://github.com/armory3d/armorpaint) | zlib | Pintado 3D. [El programa ya compilado es de pago](https://armory.itch.io/armorpaint) |
| Efectos | [three.quarks](https://github.com/Alchemist0823/three.quarks) | MIT | Partículas agrupadas. Las propias ya comparten una sola llamada de dibujo |
| Compresión | [KTX-Software](https://github.com/KhronosGroup/KTX-Software) | Apache-2.0 en su mayoría; algunos archivos tienen otra | Alternativa a Basis para crear KTX2 |
| Compresión | [astc-encoder](https://github.com/ARM-software/astc-encoder) | Apache-2.0 | ASTC directo, con más calidad. Recomendado para la versión nativa |
| Primera persona | [godot-4-fps-arms](https://github.com/gdquest-demos/godot-4-fps-arms) | Dos licencias, código y arte | Referencia para Godot |
| Primera persona | [COBRA FPS Feel Kit](https://godotengine.org/asset-library/asset/4536) | MIT según su ficha | Balanceo y retroceso en Godot. No resuelve el contacto de los dedos |
| Audio espacial | [Steam Audio](https://github.com/ValveSoftware/steam-audio) | Apache-2.0 | Sigue elegido para la versión nativa |

## 6. Atribuciones obligatorias

- **Marcha.** Derivada de OpenSim gait2392, sujeto 01. Autores: Scott Delp, Peter Loan, Melissa Hoy, Felix Zajac, Eric Topp, Joseph Rosen, Darryl Thelen, Frank Anderson y Ajay Seth. [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Modificada: muestreada, normalizada y ajustada a otras velocidades. El crédito aparece también en Ajustes.
- **Personas.** Cuerpo derivado de la malla CC0 de MakeHuman; cabeza y expresiones de ICT-FaceKit (MIT, aviso en `web/recursos/humanos/LICENCIAS.txt`). Compresión con meshoptimizer (MIT) y Basis Universal (Apache 2.0, aviso en `web/recursos/basis`). Los rostros ligeros de reserva siguen usando recursos CC0 de MakeHuman.
- **three.js**, **meshoptimizer**, **glTF-Transform** y **xatlas.** MIT.
- **Basis Universal.** Apache-2.0; su licencia acompaña al lector en `web/recursos/basis`.

## 7. Pendiente

- Medir FPS, temperatura, batería y memoria en teléfonos reales.
- Una persona debe juzgar el sonido y las expresiones faciales.
- La marcha parte de un solo sujeto a 1,07 m/s. Correr y cojear son extrapolaciones propias.
- Probar Jolt, Steam Audio, RenderDoc y Tracy exige la versión nativa.
