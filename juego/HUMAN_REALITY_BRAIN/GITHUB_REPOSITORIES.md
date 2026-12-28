# Repositorios de GitHub para el generador de personajes

Verificado el 26 de diciembre de 2026 leyendo README, licencia y último commit de cada repositorio (clones superficiales, sin ejecutar su código).

**Lectura.** Decisión: USADO (ya está en el proyecto), COMPATIBLE (compatible, no necesario), REFERENCIA (solo referencia) o DESCARTADO. «arch.» es el número de archivos del último commit, como medida aproximada de tamaño; los MB son de un clon parcial. Los requisitos de GPU salen del README y no se han comprobado. «Offline» significa que no puede correr dentro del juego web o móvil. Licencias y obligaciones: [LICENSE_REGISTRY.md](LICENSE_REGISTRY.md). Seguridad: [SECURITY_AUDIT.md](SECURITY_AUDIT.md).

No se encontró ningún repositorio inexistente entre los pedidos.

## 1. Agentes, skills y control de Blender

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [anthropics/skills](https://github.com/anthropics/skills) | Skills de ejemplo para asistentes | 2026-12-22 | Apache-2.0 por carpeta | 484 arch.; sin GPU | COMPATIBLE | Nada específico de humanos |
| [houyu998/ai-character-studio](https://github.com/houyu998/ai-character-studio) | Flujo para que un agente cree personajes con MPFB | 2026-10-21 | MIT | 59 arch.; Blender 4.4, MPFB2, Mixamo | REFERENCIA | Buena idea de correcciones medibles; depende de Blender de escritorio |
| [arjun988/blender-skills](https://github.com/arjun988/blender-skills) | 95 skills para Blender por MCP | 2026-12-10 | MIT | 581 arch.; Blender y MCP | REFERENCIA | Texto de guía; su `.mcp.json` lanza un paquete sin fijar versión |
| [ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) | Servidor MCP que controla Blender | 2026-12-21 | GPL-3.0 (MIT hasta 2.3.4) | 104 arch.; Blender, uv | DESCARTADO | Ejecuta Python libre y envía telemetría mínima por defecto; `bpy` ya cubre la necesidad |
| [djeada/blender-mcp-server](https://github.com/djeada/blender-mcp-server) | Alternativa MCP con token y política | 2026-12-26 | MIT | 541 arch.; Python 3.10+, Blender 3.6+ | REFERENCIA | Mejor diseño de permisos; no hace falta un MCP sin interfaz |
| [kevindowling/blender_animation_mcp](https://github.com/kevindowling/blender_animation_mcp) | MCP de animación | 2026-08-23 | **Sin licencia** | 11 arch.; Blender | DESCARTADO | Sin permiso de uso |
| [Guilherme-M-Mateus/keyframe-coach](https://github.com/Guilherme-M-Mateus/keyframe-coach) | Skill para revisar animación | 2026-10-21 | MIT | 15 arch.; Blender para su flujo | **USADO** (referencia) | Límites articulares como referencia |

## 2. Generadores y modelos de cuerpo

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [blender/blender](https://github.com/blender/blender) | Editor 3D | 2026-12-25 | GPL | 21k arch.; CPU | **USADO** (offline, paquete `bpy` 5.3.1) | Herramienta de fabricación; no viaja en el juego |
| [makehumancommunity/makehuman](https://github.com/makehumancommunity/makehuman) | Generador de humanos | 2024-06-26 | Código AGPL-3.0; recursos CC0 | 2,1k arch., 158 MB | **USADO** (solo recursos CC0) | Malla base, objetivos y rostros; ningún código |
| [makehumancommunity/mpfb2](https://github.com/makehumancommunity/mpfb2) | MakeHuman dentro de Blender | 2026-12-20 | Código GPL-3.0; recursos CC0 | 2,9k arch., 108 MB; Blender 4.2+ | COMPATIBLE | Sucesor activo; hoy se leen los datos CC0 sin el complemento |
| [animate1978/MB-Lab](https://github.com/animate1978/MB-Lab) | Generador en Blender (terminado) | 2024-06-08 | Código GPL-3.0; **datos y modelos generados AGPL-3.0** | 1,9k arch.; Blender 4.0+ | DESCARTADO | La AGPL alcanza a los personajes exportados |
| [vchoutas/smplx](https://github.com/vchoutas/smplx) | Modelo corporal SMPL-X | 2023-10-12 | **No comercial** (MPI) | 70 arch.; descarga con registro | DESCARTADO | Prohíbe uso comercial |
| [naver/anny](https://github.com/naver/anny) | Modelo corporal paramétrico sobre datos de MakeHuman | 2026-10-26 | Apache-2.0; datos CC0; extras no comerciales | 1,7k arch.; PyTorch | REFERENCIA | Buena alternativa libre a SMPL; puede descargar datos no comerciales solo |
| [facebookresearch/MHR](https://github.com/facebookresearch/MHR) | Cuerpo paramétrico de Meta con 7 niveles de detalle | 2026-12-24 | Apache-2.0 | 111 arch.; corre en CPU | REFERENCIA | Candidato a base permisiva; licencia de los recursos descargados sin comprobar |
| [google/GNM](https://github.com/google/GNM) | Modelo estadístico de cabeza y vista previa de cuerpo | 2026-12-21 | Apache-2.0 | 392 arch.; NumPy, PyTorch u otros | REFERENCIA | El README declara uso comercial; conviene evaluarlo frente a ICT y MakeHuman |
| [USC-ICT/ICT-FaceKit](https://github.com/USC-ICT/ICT-FaceKit) | Modelo facial con expresiones | 2020-12-01 | MIT | 200 arch., 444 MB; CPU | **USADO** | Elegido para la cabeza; sin mantenimiento |
| [kblood/CharacterCreator](https://github.com/kblood/CharacterCreator) | Generador MPFB a GLB con visor three.js | 2026-12-14 | GPL-3.0; salidas CC0 | 190 arch.; Blender | REFERENCIA | Muy cercano a nuestro objetivo; el código no puede entrar en un juego cerrado |
| [Jijjy/humanoid-maker](https://github.com/Jijjy/humanoid-maker) | Generador web sobre MakeHuman CC0 | 2026-11-06 | MIT; datos CC0; mocap CMU | 571 arch.; navegador; descarga ~420 MB | REFERENCIA | Muestra que el enfoque funciona en web |
| [rwrife/CharacterStudio](https://github.com/rwrife/CharacterStudio) | Aplicación de escritorio con IA local | 2026-11-04 | **Sin archivo de licencia** | 194 arch.; 4 a 24 GB de VRAM | DESCARTADO | Sin permiso de uso |
| [SUPERpowerGT/3DCharacterAutomationPipeline](https://github.com/SUPERpowerGT/3DCharacterAutomationPipeline) | Scripts Hunyuan3D, Mixamo y Blender | 2025-11-07 | **Sin licencia** | 7 arch. | DESCARTADO | Sin permiso de uso |
| [Upliner/CharMorph](https://github.com/Upliner/CharMorph) | Sucesor de MB-Lab | 2024-10-10 | Código GPL-3.0; base de datos mixta, con partes AGPL | 65 arch.; Blender | DESCARTADO | Revisar licencia modelo por modelo |

## 3. Imagen a 3D, texturas y reconstrucción

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [Tencent-Hunyuan/Hunyuan3D-2](https://github.com/Tencent-Hunyuan/Hunyuan3D-2) | Imagen a malla y textura | 2025-10-28 | Licencia Tencent con territorio | 226 arch.; GPU 6 GB forma, 16 GB con textura; offline | DESCARTADO | Excluye UE, Reino Unido y Corea del Sur, también para las salidas |
| [VAST-AI-Research/TripoSR](https://github.com/VAST-AI-Research/TripoSR) | Imagen a malla rápida | 2026-06-04 | MIT (código y pesos, según README) | 35 arch.; GPU ~6 GB; offline | COMPATIBLE | Calidad insuficiente y sin esqueleto para humanos (juicio sin probar) |
| [microsoft/TRELLIS](https://github.com/microsoft/TRELLIS) | Imagen o texto a 3D | 2026-10-27 | MIT con submódulos y dependencias **no comerciales** | 208 arch.; NVIDIA 16 GB, Linux; offline | DESCARTADO | diffoctreerast y nvdiffrast son no comerciales |
| [microsoft/TRELLIS.2](https://github.com/microsoft/TRELLIS.2) | Versión nueva con materiales PBR | 2026-06-05 | MIT; depende de nvdiffrast y nvdiffrec | 272 arch.; NVIDIA 24 GB; offline | DESCARTADO | Mismas dependencias no comerciales |
| [cocktailpeanut/texturizer](https://github.com/cocktailpeanut/texturizer) | Lanzador Pinokio de Hunyuan3D | 2026-04-25 | **Sin licencia** | 14 arch.; 8 a 12 GB de VRAM | DESCARTADO | Sin licencia y hereda la de Hunyuan |
| [NVlabs/nvdiffrec](https://github.com/NVlabs/nvdiffrec) | Malla y materiales desde fotos | 2026-08-12 | **No comercial** (NVIDIA) | 87 arch.; CUDA 11.3+ | DESCARTADO | Solo investigación |
| [nerfstudio-project/nerfstudio](https://github.com/nerfstudio-project/nerfstudio) | NeRF y splats | 2025-07-28 | Apache-2.0 | 497 arch.; NVIDIA con CUDA | COMPATIBLE | No produce personajes con esqueleto |

## 4. Biomecánica, física y captura

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [opensim-org/opensim-core](https://github.com/opensim-org/opensim-core) | Simulación musculoesquelética | 2026-12-03 | Apache-2.0 | 2,3k arch., 211 MB; CPU | COMPATIBLE | El juego ya usa datos de gait2392 (CC BY 3.0, de `opensim-models`), no este código |
| [google-deepmind/mujoco](https://github.com/google-deepmind/mujoco) | Motor físico | 2026-12-23 | Apache-2.0 | 2,6k arch., 209 MB; CPU | **USADO** (referencia) | Límites articulares y validación de caídas |
| [keenon/nimblephysics](https://github.com/keenon/nimblephysics) | Física diferenciable de humanos | 2025-09-14 | Tipo BSD; modelo Rajagopal MIT | 7,9k arch.; CPU | COMPATIBLE | No aporta al generador |
| [sofa-framework/sofa](https://github.com/sofa-framework/sofa) | Simulación de tejidos blandos | 2026-12-24 | LGPL-2.1, partes GPL | 6,5k arch.; C++ | DESCARTADO | Demasiado pesado para este alcance |
| [google-ai-edge/mediapipe](https://github.com/google-ai-edge/mediapipe) | Postura, manos y rostro desde video | 2026-12-24 | Apache-2.0; licencia de cada modelo sin comprobar | 4,7k arch., 129 MB; CPU, web y móvil | COMPATIBLE | Útil para capturar animaciones o rostro |
| [freemocap/freemocap](https://github.com/freemocap/freemocap) | Captura sin marcadores con varias cámaras | 2026-11-11 | AGPL-3.0 | 838 arch.; GPU opcional | REFERENCIA | Offline; telemetría activada por defecto |
| [open-mmlab/mmpose](https://github.com/open-mmlab/mmpose) | Estimación de postura | 2025-08-04 | Apache-2.0; excepciones en `LICENSES.md` | 2k arch.; PyTorch, GPU recomendable | COMPATIBLE | Pesos sujetos a sus datos de entrenamiento |
| [CMU-Perceptual-Computing-Lab/openpose](https://github.com/CMU-Perceptual-Computing-Lab/openpose) | Estimación de postura | 2024-08-02 | **No comercial** | 582 arch.; CUDA, OpenCL o CPU | DESCARTADO | Solo investigación académica |
| [DeepLabCut/DeepLabCut](https://github.com/DeepLabCut/DeepLabCut) | Seguimiento de puntos, sobre todo animales | 2026-11-18 | LGPL-3.0; modelos SuperAnimal no comerciales | 980 arch.; GPU recomendable | DESCARTADO | Pensado para laboratorio animal |

## 5. Animación, cinemática, habla y rostro

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [guillaumeblanc/ozz-animation](https://github.com/guillaumeblanc/ozz-animation) | Reproducción de animación en C++ | 2026-08-01 | MIT | 711 arch., 168 MB; CPU, portable a móvil y WASM | COMPATIBLE | Las animaciones actuales se calculan |
| [pau1o-hs/Learned-Motion-Matching](https://github.com/pau1o-hs/Learned-Motion-Matching) | Implementación de la técnica | 2022-12-28 | **Sin licencia** | 16 arch., 51 MB | DESCARTADO | Sin permiso y parado |
| [orangeduck/Motion-Matching](https://github.com/orangeduck/Motion-Matching) | Alternativa de referencia | 2025-02-05 | Código MIT; datos LaFAN1 **no comerciales** | 38 arch.; C++ | REFERENCIA | Usar solo el código, con datos propios o libres |
| [GuyTevet/motion-diffusion-model](https://github.com/GuyTevet/motion-diffusion-model) | Texto a movimiento | 2025-09-30 | Código MIT; datos y SMPL con licencias propias | 125 arch.; CUDA; offline | DESCARTADO | Pesos ligados a SMPL y HumanML3D |
| [Phylliade/ikpy](https://github.com/Phylliade/ikpy) | Cinemática inversa en Python | 2026-12-23 | Apache-2.0 | 199 arch.; CPU | COMPATIBLE | La IK del juego es propia |
| [FedUni/caliko](https://github.com/FedUni/caliko) | Cinemática inversa FABRIK en Java | 2025-01-29 | MIT | 91 arch.; JVM | REFERENCIA | Otro lenguaje |
| [mdj128/facial-animation](https://github.com/mdj128/facial-animation) | Rig facial y habla para cabezas generadas | 2026-09-06 | MIT | 114 arch.; Blender 5.1, Rhubarb | REFERENCIA | Experimental; útil como lista de controles de calidad |
| [DanielSWolf/rhubarb-lip-sync](https://github.com/DanielSWolf/rhubarb-lip-sync) | Formas de boca desde audio | 2025-04-03 | MIT y dependencias permisivas | 5,2k arch.; CPU; offline | COMPATIBLE | Candidato si hay voces grabadas |
| [TadasBaltrusaitis/OpenFace](https://github.com/TadasBaltrusaitis/OpenFace) | Puntos faciales, mirada y unidades de acción | 2021-05-28 | **No comercial** | 3,7k arch.; CPU | DESCARTADO | Solo investigación |
| [yfeng95/DECA](https://github.com/yfeng95/DECA) | Rostro 3D desde una foto | 2023-02-22 | **No comercial** | 104 arch.; PyTorch, GPU; FLAME | DESCARTADO | Código y modelo no comerciales |
| [radekd91/emoca](https://github.com/radekd91/emoca) | DECA con expresiones | 2024-12-06 | **No comercial** | 403 arch.; PyTorch3D, CUDA | DESCARTADO | Igual que DECA |

## 6. Geometría y UV

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [mikedh/trimesh](https://github.com/mikedh/trimesh) | Mallas en Python | 2026-12-21 | MIT | 586 arch.; numpy | COMPATIBLE | numpy y `bpy` bastan hoy |
| [isl-org/Open3D](https://github.com/isl-org/Open3D) | Nubes de puntos y mallas | 2026-12-13 | MIT | 2,4k arch.; GPU opcional | COMPATIBLE | No hace falta sin escaneos |
| [cnr-isti-vclab/meshlab](https://github.com/cnr-isti-vclab/meshlab) | Limpieza de mallas | 2026-07-24 | GPL-3.0 | 4,7k arch.; escritorio | COMPATIBLE | Uso manual como herramienta |
| [PixarAnimationStudios/OpenSubdiv](https://github.com/PixarAnimationStudios/OpenSubdiv) | Superficies de subdivisión | 2026-10-26 | TOST 1.0 (Apache modificada) | 1,1k arch.; CPU o GPU | COMPATIBLE | Blender ya la incluye |
| [facebookresearch/pytorch3d](https://github.com/facebookresearch/pytorch3d) | 3D diferenciable | 2026-12-23 | BSD | 1,1k arch.; PyTorch, CUDA | DESCARTADO | Solo para entrenar o ajustar modelos |
| [jpcy/xatlas](https://github.com/jpcy/xatlas) | Mapas UV | 2022-07-26 | MIT | 972 arch.; CPU | **USADO** (npm `watlas`) | UV en la fábrica; sin cambios desde 2022 |

## 7. Materiales, imagen y motores

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [AcademySoftwareFoundation/MaterialX](https://github.com/AcademySoftwareFoundation/MaterialX) | Intercambio de materiales | 2026-12-23 | Apache-2.0 | 1,4k arch. | COMPATIBLE | glTF cubre los materiales actuales |
| [RodZill4/material-maker](https://github.com/RodZill4/material-maker) | Texturas por nodos | 2026-12-24 | MIT | 3k arch.; GPU, escritorio | COMPATIBLE | Para un artista |
| [armory3d/armorpaint](https://github.com/armory3d/armorpaint) | Pintado 3D | 2026-12-22 | zlib | 762 arch.; GPU | COMPATIBLE | Para un artista |
| [AcademySoftwareFoundation/OpenImageIO](https://github.com/AcademySoftwareFoundation/OpenImageIO) | Lectura y escritura de imágenes | 2026-12-24 | Apache-2.0 | 2,1k arch.; C++ | COMPATIBLE | Pillow basta |
| [AcademySoftwareFoundation/OpenColorIO](https://github.com/AcademySoftwareFoundation/OpenColorIO) | Gestión de color | 2026-12-22 | BSD 3 cláusulas | 1,7k arch.; C++ | COMPATIBLE | Blender ya la incluye |
| [AcademySoftwareFoundation/openexr](https://github.com/AcademySoftwareFoundation/openexr) | Imágenes HDR | 2026-12-21 | BSD 3 cláusulas | 1,4k arch. | COMPATIBLE | No hay mapas EXR en el juego |
| [mrdoob/three.js](https://github.com/mrdoob/three.js) | Motor web (r170 en el proyecto) | 2026-12-26 | MIT | 6k arch.; WebGL en móvil | **USADO** | Motor del prototipo |
| [BabylonJS/Babylon.js](https://github.com/BabylonJS/Babylon.js) | Motor web alternativo | 2026-12-26 | Apache-2.0 | 10k arch.; WebGL o WebGPU | DESCARTADO | Cambiar de motor no aporta |
| [google/filament](https://github.com/google/filament) | Render PBR móvil | 2026-12-23 | Apache-2.0 | 54k arch., 2,3 GB; móvil y web | REFERENCIA | Referencia para piel y materiales |

## 8. Compresión, perfilado y pruebas

| Repositorio | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| [zeux/meshoptimizer](https://github.com/zeux/meshoptimizer) | LOD y compresión de mallas | 2026-12-12 | MIT | 118 arch.; el lector corre en web | **USADO** | Preparación y lectura de mallas |
| [BinomialLLC/basis_universal](https://github.com/BinomialLLC/basis_universal) | Texturas KTX2 | 2026-12-24 | Apache-2.0 | 506 arch., 456 MB; lector WASM | **USADO** | Texturas del equipo |
| [donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform) | Preparación de glTF | 2026-12-09 | MIT | 559 arch.; Node | COMPATIBLE | No necesario para el generador; `herramientas/fabrica` sí lo usa (dependencia de desarrollo) |
| [google/draco](https://github.com/google/draco) | Compresión de geometría | 2026-11-16 | Apache-2.0 | 1,1k arch.; lector WASM | COMPATIBLE | meshoptimizer ya cubre morfos y animación |
| [ARM-software/astc-encoder](https://github.com/ARM-software/astc-encoder) | Codificador ASTC | 2026-12-17 | Apache-2.0 | 251 arch.; CPU | COMPATIBLE | Para la etapa nativa |
| [KhronosGroup/KTX-Software](https://github.com/KhronosGroup/KTX-Software) | Herramientas KTX2 | 2026-12-23 | Apache-2.0 en su mayoría; excepciones | 2k arch.; CPU | COMPATIBLE | Basis cubre la creación |
| [wolfpld/tracy](https://github.com/wolfpld/tracy) | Perfilador | 2026-12-23 | BSD 3 cláusulas | 612 arch.; código nativo | COMPATIBLE | Etapa nativa |
| [baldurk/renderdoc](https://github.com/baldurk/renderdoc) | Depurador gráfico | 2026-12-18 | MIT | 6k arch.; escritorio y Android | COMPATIBLE | Útil al medir en Android |
| [google/perfetto](https://github.com/google/perfetto) | Trazas de rendimiento | 2026-12-25 | Apache-2.0 | 8,9k arch.; Android y navegador | COMPATIBLE | Útil al medir en teléfonos |
| [microsoft/playwright](https://github.com/microsoft/playwright) | Automatización de navegador | 2026-12-25 | Apache-2.0 | 3,1k arch.; descarga navegadores | **USADO** (pruebas) | Pruebas de escena |

## 9. Herramientas adicionales

| Repositorio o fuente | Qué es | Último commit | Licencia | Requisitos | Decisión | Motivo |
|---|---|---|---|---|---|---|
| FLAME ([código](https://github.com/TimoBolkart/TF_FLAME)) | Modelo de cabeza | 2022-12-30 (código) | CC BY 4.0 solo para «FLAME 2023 Open»; otras versiones no comerciales | Descarga con registro | REFERENCIA | Fácil confundir de versión |
| [MANO](https://github.com/otaheri/MANO) | Modelo de manos | 2023-08-31 | **No comercial** | Descarga con registro | DESCARTADO | Prohíbe uso comercial |
| [VAST-AI-Research/UniRig](https://github.com/VAST-AI-Research/UniRig) | Esqueleto y pesos automáticos | 2026-06-04 | Código MIT; licencia de pesos sin comprobar | GPU; offline | REFERENCIA | Nuestro cuerpo ya tiene esqueleto conocido |
| [pixiv/three-vrm](https://github.com/pixiv/three-vrm) | Avatares VRM en three.js | 2026-12-22 | MIT | Web | COMPATIBLE | Referencia de expresiones y huesos secundarios |
| [met4citizen/TalkingHead](https://github.com/met4citizen/TalkingHead) | Avatar que habla en el navegador | 2026-12-20 | MIT | Web; rig tipo Mixamo y visemas | REFERENCIA | Sincronía de labios en tiempo real |
| [met4citizen/HeadTTS](https://github.com/met4citizen/HeadTTS) | Voz y visemas en el navegador (inglés) | 2026-12-21 | MIT; modelo Kokoro Apache-2.0 | WebGPU o CPU | REFERENCIA | No cubre español |
| [wass08/wawa-lipsync](https://github.com/wass08/wawa-lipsync) | Visemas desde audio en el navegador | 2025-11-07 | MIT | Web Audio | COMPATIBLE | Candidato ligero para móvil |
| [Meshcapade/difflocks](https://github.com/Meshcapade/difflocks) | Cabello por hebras desde una foto | 2025-10-31 | **No comercial** | GPU | DESCARTADO | El pelo se genera con código propio y curvas de Blender |
| [una-dinosauria/cmu-mocap](https://github.com/una-dinosauria/cmu-mocap) | Copia BVH de la captura de CMU | 2015-12-08 | Permiso de CMU citado en `READMEFIRST.txt` | 2,6k arch. | COMPATIBLE | Primera fuente para animación real; confirmar en la web de CMU |
| [100STYLE](https://ianxmason.github.io/100style/) | Estilos de locomoción | sin dato | CC BY 4.0 según el registro del proyecto; **no comprobada hoy** | BVH | COMPATIBLE | Pide atribución |
| [LaFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) | Captura de Ubisoft | 2021-11-22 | CC BY-NC-ND 4.0 | BVH | DESCARTADO | No comercial y sin derivadas |
| [Bandai-Namco Motion](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset) | Captura estilizada | 2023-07-04 | CC BY-NC 4.0 (en `dataset/*/LICENSE`) | BVH | DESCARTADO | No comercial |
| [facebookresearch/momentum](https://github.com/facebookresearch/momentum) | Cinemática y ajuste de cuerpos | 2026-12-26 | MIT | C++ y Python | REFERENCIA | Acompaña a MHR |
