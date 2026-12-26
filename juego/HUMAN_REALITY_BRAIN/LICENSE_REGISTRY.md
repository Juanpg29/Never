# Registro de licencias

26 de diciembre de 2026. Licencias leídas en los archivos de cada repositorio. No sustituye una revisión legal antes de publicar en las tiendas.

«Comercial» responde si puede formar parte de un juego de pago o con ingresos.

## 1. Va dentro del juego (`web/`)

| Elemento | Código | Datos, pesos o recursos | Comercial | Obligación | Fuente |
|---|---|---|---|---|---|
| three.js 0.170.0 (cargado desde jsDelivr; incluye GLTFLoader, KTX2Loader y lector meshopt) | MIT | — | Sí | Incluir aviso y texto MIT | [LICENSE](https://github.com/mrdoob/three.js/blob/r170/LICENSE) |
| Lector meshoptimizer | MIT | — | Sí | Incluir aviso y texto MIT | [LICENSE.md](https://github.com/zeux/meshoptimizer/blob/HEAD/LICENSE.md) |
| Transcodificador Basis Universal (`web/recursos/basis`) | Apache-2.0 (incluye zstd, BSD) | — | Sí | Licencia **y archivo NOTICE** | [LICENSE](https://github.com/BinomialLLC/basis_universal/blob/HEAD/LICENSE), [NOTICE](https://github.com/BinomialLLC/basis_universal/blob/HEAD/NOTICE) |
| Rostros derivados de MakeHuman (`rostro.bin`, `rostro.jpg`) | Ningún código suyo | CC0 1.0 | Sí | Ninguna; crédito voluntario | [LICENSE.ASSETS.md](https://github.com/makehumancommunity/makehuman/blob/HEAD/LICENSE.ASSETS.md) |
| Curvas de marcha derivadas de OpenSim gait2392, sujeto 01 | — | CC BY 3.0 (texto en el propio modelo) | Sí | **Atribución obligatoria** e indicar cambios | [modelo](https://github.com/opensim-org/opensim-models/blob/HEAD/Models/Gait2392_Simbody/gait2392_thelen2003muscle.osim) |
| Límites articulares tomados como referencia del humanoide de MuJoCo | Apache-2.0 | — | Sí | Ninguna si solo son valores; conservar la mención en el código | [LICENSE](https://github.com/google-deepmind/mujoco/blob/HEAD/LICENSE) |

### Textos de atribución

- `three.js — Copyright © 2010-2024 three.js authors. Licencia MIT.`
- `meshoptimizer — Copyright (c) 2016-2026 Arseny Kapoulkine. Licencia MIT.`
- `Basis Universal — Copyright © 2016–2026 Binomial LLC. Licencia Apache 2.0. "Basis Universal" es marca de Binomial LLC.`
- `Marcha derivada del modelo gait2392 de OpenSim (Delp S.L., Loan J.P., Hoy M.G., Zajac F.E., Topp E.L., Rosen J.M., Thelen D.G., Anderson F.C., Seth A.), CC BY 3.0 (http://creativecommons.org/licenses/by/3.0/). Modificada: muestreada, normalizada y ajustada a otras velocidades.`
- `Rostros derivados de recursos CC0 de MakeHuman.` (voluntario)

**Pendiente detectado:** los créditos del juego nombran three.js, Basis, OpenSim y MakeHuman, pero no meshoptimizer. No incluyen los textos MIT completos. `web/recursos/basis` tiene `LICENSE.txt` pero no el `NOTICE`, que la sección 4(d) de Apache 2.0 pide redistribuir. Añadir una pantalla o archivo de licencias de terceros.

## 2. Se usa para fabricar, no viaja en el juego

| Elemento | Código | Datos, pesos o recursos | Comercial | Obligación | Fuente |
|---|---|---|---|---|---|
| Blender como `bpy` 5.3.1 (pip) | GPL | Lo exportado es del autor | Sí | No redistribuir `bpy` dentro del juego. Si se distribuyen scripts que importan `bpy`, la posición de la Fundación Blender es que deben ser compatibles con GPL (no verificado hoy; revisar antes de publicarlos con otra licencia) | [COPYING](https://github.com/blender/blender/blob/HEAD/COPYING) |
| Recursos de MakeHuman (malla base y objetivos) | No se usa (AGPL-3.0) | CC0 1.0 | Sí | No copiar código de MakeHuman | [LICENSE.md](https://github.com/makehumancommunity/makehuman/blob/HEAD/LICENSE.md) |
| ICT-FaceKit (`FaceXModel`) | MIT | MIT | Sí | `Copyright (c) 2020 USC Institute for Creative Technologies`, con texto MIT, cuando sus derivados se distribuyan. La versión de alta resolución del laboratorio se vende aparte | [LICENSE](https://github.com/USC-ICT/ICT-FaceKit/blob/HEAD/LICENSE) |
| xatlas mediante `watlas` 1.0.1 | MIT | — | Sí | `Copyright (c) 2018-2020 Jonathan Young`, si se distribuye | [LICENSE](https://github.com/jpcy/xatlas/blob/HEAD/LICENSE) |
| glTF-Transform 4.5.1 | MIT | — | Sí | Aviso MIT si se distribuye | [LICENSE.md](https://github.com/donmccurdy/glTF-Transform/blob/HEAD/LICENSE.md) |
| meshoptimizer 1.3.0 (npm) y basisu | MIT / Apache-2.0 | — | Sí | Como en la sección 1 | — |
| Playwright (pruebas) | Apache-2.0 | Navegadores con licencias propias | Sí | Ninguna si no se redistribuye | [LICENSE](https://github.com/microsoft/playwright/blob/HEAD/LICENSE) |
| keyframe-coach (referencia) | MIT | — | Sí | Aviso MIT solo si se copia texto o código | [LICENSE](https://github.com/Guilherme-M-Mateus/keyframe-coach/blob/HEAD/LICENSE) |

Con los recursos anteriores, los humanos generados (cuerpo CC0 y cabeza MIT) se pueden vender; la única obligación es conservar el aviso de ICT-FaceKit. Cualquier textura, pelo, ropa o animación externa que se añada debe entrar en este registro antes.

## 3. Evaluado, no usado

### 3.1 Modelos y datos con trampa de licencia

| Elemento | Código | Pesos, datos o recursos | Comercial | Nota | Fuente |
|---|---|---|---|---|---|
| SMPL-X | No comercial | No comercial | No | Tampoco para entrenar modelos comerciales; licencia comercial aparte | [LICENSE](https://github.com/vchoutas/smplx/blob/HEAD/LICENSE) |
| MANO | No comercial | No comercial | No | Igual que SMPL-X | [LICENSE](https://github.com/otaheri/MANO/blob/HEAD/LICENSE) |
| FLAME | Varía | CC BY 4.0 en «FLAME 2023 Open»; el resto no comercial | Incierto | La web oficial no fue accesible desde este entorno; confirmar versión y texto | [modellicense](https://flame.is.tue.mpg.de/modellicense.html), [README](https://github.com/TimoBolkart/TF_FLAME) |
| DECA | No comercial | No comercial; usa FLAME y albedo aparte | No | | [LICENSE](https://github.com/yfeng95/DECA/blob/HEAD/LICENSE) |
| EMOCA | No comercial | No comercial | No | | [LICENSE](https://github.com/radekd91/emoca/blob/HEAD/LICENSE) |
| OpenPose | No comercial | Igual | No | Licencia comercial de CMU aparte | [LICENSE](https://github.com/CMU-Perceptual-Computing-Lab/openpose/blob/HEAD/LICENSE) |
| OpenFace | No comercial | Modelos y datos de entrenamiento con licencias propias | No | Licencia comercial de CMU aparte | [OpenFace-license.txt](https://github.com/TadasBaltrusaitis/OpenFace/blob/HEAD/OpenFace-license.txt) |
| motion-diffusion-model | MIT | SMPL, HumanML3D y otros con licencias propias | No o incierto | El MIT no cubre los datos | [README](https://github.com/GuyTevet/motion-diffusion-model#license) |
| Hunyuan3D 2 | Licencia Tencent | Igual, pesos incluidos | Solo dentro del territorio | Excluye UE, Reino Unido y Corea del Sur, también para usar y mostrar las salidas. Más de 1 millón de usuarios activos mensuales a la fecha de publicación del modelo exige permiso. No usar salidas para mejorar otras IA | [LICENSE](https://github.com/Tencent-Hunyuan/Hunyuan3D-2/blob/HEAD/LICENSE) |
| TRELLIS | MIT | Modelos MIT según README | Incierto | `setup.sh` instala nvdiffrast (no comercial) y diffoctreerast (no comercial); FlexiCubes es Apache-2.0 | [README](https://github.com/microsoft/TRELLIS#%EF%B8%8F-license), [nvdiffrast](https://github.com/NVlabs/nvdiffrast/blob/HEAD/LICENSE.txt), [diffoctreerast](https://github.com/JeffreyXiang/diffoctreerast/blob/HEAD/LICENSE) |
| TRELLIS.2 | MIT | MIT según README; revisar ficha del modelo | Incierto | Depende de nvdiffrast y nvdiffrec | [README](https://github.com/microsoft/TRELLIS.2#%EF%B8%8F-license) |
| nvdiffrec | No comercial | `data/` con licencias propias | No | | [LICENSE.txt](https://github.com/NVlabs/nvdiffrec/blob/HEAD/LICENSE.txt) |
| MakeHuman (programa) | AGPL-3.0 | CC0 | Recursos sí | | [LICENSE.md](https://github.com/makehumancommunity/makehuman/blob/HEAD/LICENSE.md) |
| MPFB2 | GPL-3.0 | CC0; las salidas no llevan código | Sí (salidas) | Paquetes de recursos de la comunidad pueden ser CC BY | [LICENSE.md](https://github.com/makehumancommunity/mpfb2/blob/HEAD/LICENSE.md) |
| MB-Lab | GPL-3.0 | **AGPL-3.0, incluidos los modelos generados** | No en juego cerrado | Los renders 2D quedan libres | [license.txt](https://github.com/animate1978/MB-Lab/blob/HEAD/license.txt) |
| CharMorph | GPL-3.0 | Base de datos mixta con partes AGPL | Incierto | Depende del personaje base | [license.txt](https://github.com/Upliner/CharMorph/blob/HEAD/license.txt) |
| Anny | Apache-2.0 | CC0; topologías SMPL y SMPL-X no comerciales | Sí, sin esos extras | La instalación puede descargar datos no comerciales sola | [README](https://github.com/naver/anny#license) |
| MHR | Apache-2.0 | Recursos publicados con cada versión; sin comprobar | Incierto | | [LICENSE](https://github.com/facebookresearch/MHR/blob/HEAD/LICENSE) |
| GNM | Apache-2.0 | Apache-2.0 según README | Sí según README | Conservar LICENSE y avisos | [LICENSE](https://github.com/google/GNM/blob/HEAD/LICENSE) |
| DeepLabCut | LGPL-3.0 | SuperAnimal: solo investigación | Código sí; esos modelos no | | [README](https://github.com/DeepLabCut/DeepLabCut#license) |
| mmpose | Apache-2.0 (EDPose: IDEA 1.0) | Según cada conjunto de datos | Incierto | | [LICENSES.md](https://github.com/open-mmlab/mmpose/blob/HEAD/LICENSES.md) |
| mediapipe | Apache-2.0 | Modelos `.task`: sin comprobar | Incierto para los modelos | Leer la ficha de cada modelo | [LICENSE](https://github.com/google-ai-edge/mediapipe/blob/HEAD/LICENSE) |
| freemocap | AGPL-3.0 | — | Como herramienta interna sí | La AGPL obliga a publicar cambios si se ofrece como servicio | [LICENSE](https://github.com/freemocap/freemocap/blob/HEAD/LICENSE) |
| UniRig | MIT | Entrenado con Objaverse y VRoid; licencia de pesos sin comprobar | Incierto | | [LICENSE](https://github.com/VAST-AI-Research/UniRig/blob/HEAD/LICENSE) |
| DiffLocks | No comercial | No comercial | No | | [LICENSE](https://github.com/Meshcapade/difflocks/blob/HEAD/LICENSE) |
| kblood/CharacterCreator | GPL-3.0-or-later | Salidas CC0 | Salidas sí; código no en juego cerrado | | [LICENSE-NOTES.md](https://github.com/kblood/CharacterCreator/blob/HEAD/LICENSE-NOTES.md) |
| Jijjy/humanoid-maker | MIT | MakeHuman CC0, mocap CMU, música con derechos propios | Código y personajes sí; música no | | [LICENSE](https://github.com/Jijjy/humanoid-maker/blob/HEAD/LICENSE) |

Sin archivo de licencia (no se puede copiar ni usar su código): blender_animation_mcp, Learned-Motion-Matching, CharacterStudio, texturizer, 3DCharacterAutomationPipeline.

AMASS: web no accesible desde aquí; tratar como no comercial hasta verificar.

### 3.2 Captura de movimiento

| Conjunto | Licencia | Comercial | Atribución u obligación | Fuente |
|---|---|---|---|---|
| CMU Graphics Lab Motion Capture | Permiso propio: «free for use in research and commercial projects worldwide» (copiado en un repositorio de terceros) | Sí según la copia; confirmar en la web oficial | `The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.` No revender los datos solos | [READMEFIRST.txt](https://github.com/una-dinosauria/cmu-mocap/blob/HEAD/READMEFIRST.txt), [mocap.cs.cmu.edu](http://mocap.cs.cmu.edu) |
| 100STYLE | CC BY 4.0 según el registro del proyecto | Sí, sin verificar hoy | Citar autores, licencia y cambios | [web](https://ianxmason.github.io/100style/) |
| LaFAN1 | CC BY-NC-ND 4.0 | No | Incluye los datos y redes derivadas de Motion-Matching | [license.txt](https://github.com/ubisoft/ubisoft-laforge-animation-dataset/blob/HEAD/license.txt) |
| Bandai-Namco 1 y 2 | CC BY-NC 4.0 | No | Corrige el registro anterior: la licencia está en `dataset/*/LICENSE` | [README](https://github.com/BandaiNamcoResearchInc/Bandai-Namco-Research-Motiondataset#license) |
| Mixamo | Términos de Adobe; no leídos | Incierto | No redistribuir como biblioteca | — |

### 3.3 Herramientas y bibliotecas sin trampa de modelos

| Licencia | Comercial | Repositorios | Obligación si se redistribuyen |
|---|---|---|---|
| MIT | Sí | trimesh, Open3D, Motion-Matching (solo código), Material Maker, caliko, facial-animation, Rhubarb (dependencias permisivas), TripoSR (incluye pesos, según README), ozz-animation, renderdoc, three-vrm, TalkingHead, HeadTTS (modelo Apache-2.0), wawa-lipsync, momentum, ai-character-studio, blender-skills, djeada/blender-mcp-server | Aviso y texto MIT |
| Apache-2.0 | Sí | anthropics/skills (revisar cada carpeta), opensim-core, filament, Babylon.js, draco, astc-encoder, KTX-Software (con excepciones en `LICENSES/`), MaterialX, OpenImageIO, ikpy (`resources/human`: BSD 2 cláusulas), nerfstudio, perfetto | Licencia, NOTICE y marcar cambios |
| BSD | Sí | OpenColorIO, openexr, pytorch3d, tracy, nimblephysics | Aviso y texto |
| zlib | Sí | armorpaint | Marcar cambios |
| TOST 1.0 | Sí | OpenSubdiv | Como Apache, sin marcas |
| LGPL-2.1 | Sí con condiciones | SOFA (partes GPL) | Permitir sustituir la biblioteca; difícil en iOS |
| GPL-3.0 | Como herramienta sí; no enlazar en el juego | meshlab, ahujasid/blender-mcp | Publicar código si se distribuye |
