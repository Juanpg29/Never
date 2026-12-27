# Servicios Psicológicos

Expedientes de pacientes, agenda, cuentas, apoyo diagnóstico que aprende de los casos que el psicólogo confirma, y Alba, una asistente con inteligencia artificial. Funciona en el navegador (computadora, tableta o teléfono). Necesita [Node.js](https://nodejs.org) 22.13 o más reciente. La primera vez, y después de actualizar:

    npm install

## Probarlo con pacientes ficticios

    npm run demo

Abra http://127.0.0.1:3000. Usuario `psicologo@demo.pr`, contraseña `demostracion-2026`. La demostración se reinicia cada vez y no toca los datos reales.

`npm run demo-web` genera `demo-web.html`, la misma aplicación en un solo archivo con datos ficticios en memoria (requiere haber dejado leer las fuentes a la demostración una vez).

## Usarlo

    npm start

La primera vez, la ventana muestra un código de instalación para crear la cuenta principal. Luego añada psicólogos y recepción en **Ajustes**.

| Variable | Para qué |
|---|---|
| `DATOS` | Carpeta de la base de datos (por defecto `datos`) |
| `CLAVE_CIFRADO` | Clave de 64 caracteres hexadecimales; si falta se crea `datos/clave.key` |
| `HOST`, `PUERTO` | Dónde escucha (por defecto `127.0.0.1:3000`, solo esta computadora) |
| `HTTPS=1` | Obligatorio si se publica detrás de HTTPS: protege la cookie de sesión |
| `MODELOS` | Carpeta del modelo gratuito de Alba (por defecto `modelos`) |
| `IA_LOCAL=completo` | Modelo gratuito más grande y lento (5 GB; 16 GB de memoria) |
| `IA=nube` | Opcional y de pago: usa la API de Anthropic en lugar del modelo gratuito |
| `CEREBRO=0` | Apaga la lectura diaria de internet |
| `PROXY=1` | Solo si hay un proxy propio delante que fija `X-Forwarded-For` |

`npm run respaldo` crea una copia cifrada en `respaldos/`. **Guarde la clave en otro lugar seguro: sin ella los datos no se recuperan.**

## Sin pagar alojamiento

Instálela en una computadora del consultorio y ábrala ahí mismo en `http://127.0.0.1:3000`. No necesita dominio, nube ni certificado, y el micrófono funciona. Esa computadora debe estar encendida para usarla.

Para abrirla desde otros equipos hace falta HTTPS. Un proxy gratuito como [Caddy](https://caddyserver.com) con `tls internal` puede darlo dentro de la red del consultorio, instalando su certificado en cada equipo (use `HTTPS=1` y `PROXY=1`); esta parte no se ha probado. No abra el puerto a internet.

Lo que ningún programa puede hacer gratis: enviar SMS automáticos, las comisiones por cobro con tarjeta y las revisiones profesionales de la lista de abajo.

## Cómo aprende

1. **Guía inicial** (`server/aprende/guia.js`): señales en español para 20 diagnósticos. Reconoce negaciones ("niega insomnio") y no trata las vivencias de fe como síntomas.
2. **Casos confirmados**: compara las palabras de las notas con los pacientes ya confirmados. Cada diagnóstico necesita 3 pacientes para activarse, y también aprende diagnósticos que no están en la guía.
3. **Descartes**: bajan la confianza de la guía en ese diagnóstico.

4. **Cerebro** (`server/aprende/cerebro.js`): cada 24 horas lee MedlinePlus en español y busca revisiones recientes en PubMed (ambos de los NIH). Guarda una biblioteca con enlaces y propone señales nuevas. Una señal solo influye cuando un psicólogo la aprueba, y nunca basta por sí sola para sugerir un diagnóstico.

Se recalcula al cambiar notas, diagnósticos o consentimientos; retirar el consentimiento saca al paciente del aprendizaje. La pantalla **Aprendizaje** mide el acierto ocultando cada caso antes de evaluarlo. Este aprendizaje no envía notas fuera del servidor: a internet solo van nombres de diagnósticos. Alba es aparte y requiere otro permiso.

**Límites.** Compara palabras; no comprende el contexto clínico. Puede fallar u omitir riesgos. Es un consejo para el profesional, nunca un diagnóstico.

## Alba

Conversa sobre los casos y la administración, prepara acciones, simula sesiones y recuerda lo que el profesional aprueba. El panel, las cuentas y el progreso clínico no necesitan inteligencia artificial.

**Es gratis.** El modelo de lenguaje (Gemma 4 E2B, licencia Apache 2.0) corre dentro de la computadora donde está la aplicación. No hay clave, cuenta ni cobro por uso, y lo que Alba lee no sale de ese equipo.

1. En **Ajustes, Alba**, un administrador pulsa **Instalar Alba**. Se descarga una vez (3,1 GB) y se comprueba su huella.
2. La enciende en **Configurar**.
3. En cada paciente que lo autorice por escrito, active el permiso de Alba en **Editar datos**.

Necesita 8 GB de memoria y 5 GB libres en disco. Usa la tarjeta gráfica si la hay. En un servidor de 4 núcleos sin tarjeta gráfica, una consulta tardó entre 10 y 70 segundos y el análisis de una simulación, unos 2 minutos. Atiende una petición a la vez.

Es un modelo pequeño: resume, busca y prepara acciones, pero razona peor que uno de pago y a veces entiende mal una petición, sobre todo si depende de la frase anterior. Por eso `local.js` no confía en él: solo puede usar pacientes y citas que encontró, la aplicación escribe el aviso de lo preparado y la alerta de riesgo activa aparece siempre primero.

**Opción de pago.** Con `IA=nube` y `ANTHROPIC_API_KEY` usa la API de Anthropic, con mejor criterio. Requiere aceptar antes el acuerdo HIPAA de la organización en `platform.claude.com/data-controls/privacy`; el modelo por defecto retiene los datos 30 días (`IA_MODELO` lo cambia). Un administrador declara el acuerdo y fija el límite mensual en **Ajustes**.

**Cómo está hecha** (`server/alba/`)

| Archivo | Qué hace |
|---|---|
| `textos.js` | Quién es Alba, sus límites y la forma del análisis |
| `herramientas.js` | Las 18 cosas que puede consultar o proponer |
| `nucleo.js` | Conversaciones, confirmaciones, memoria, simulador y gasto |
| `local.js` | Modelo gratuito: descarga, pasos y comprobaciones |
| `modelo.js` | Conexión con el servicio de pago; solo funciones estables, porque las de prueba no están cubiertas por el acuerdo HIPAA |
| `evidencia.js` | Búsqueda en PubMed |

**Límites que impone el programa, no solo las instrucciones**

- No existe ninguna herramienta para diagnosticar ni para cambiar un tratamiento.
- Toda acción queda pendiente hasta que la persona pulsa **Confirmar**. Entonces se ejecuta con los permisos de esa persona y vuelve a validarse.
- Un psicólogo solo alcanza a sus pacientes; recepción no recibe herramientas clínicas.
- Sin permiso del paciente no se lee su expediente. Al retirarlo, tampoco continúan las conversaciones donde se leyó.
- En una respuesta, una cita numerada que no salió de una búsqueda aparece como «sin verificar».
- En el simulador se quita el nombre del paciente, y cada frase «documentada» se busca en el expediente; si no aparece, pasa a hipótesis.
- A PubMed solo sale el tema. Se rechaza una búsqueda con el nombre completo de un paciente, aunque ningún filtro sustituye la revisión.

**«Hola Alba».** Se enciende en el botón del micrófono, en cada equipo. Desde cualquier pantalla se dice «Hola Alba» y la petición.

- El reconocimiento (Vosk, licencia Apache 2.0) corre dentro del navegador. El audio no se guarda ni se envía; a Alba le llega solo el texto de la petición.
- Mientras espera, el motor solo conoce «Hola Alba» y palabras parecidas, así que no transcribe conversaciones. Guarda en memoria los últimos 2,4 segundos para comprobar que de verdad la llamaron.
- La primera persona que lo enciende hace que el servidor descargue el modelo (40 MB) de `huggingface.co` y compruebe su huella. Después cada navegador lo conserva.
- El navegador exige HTTPS para usar el micrófono, salvo en `localhost`.
- El micrófono se cierra al ocultar la pantalla o bloquearse la sesión. Apáguelo durante las sesiones, salvo autorización del paciente.
- El mismo motor da dictado privado donde el navegador no lo tiene, como en iPhone.

**Lo que no está conectado.** Recordatorios automáticos (SMS, correo o WhatsApp Business), cobro con tarjeta o ATH Móvil, reclamaciones a planes médicos, videollamadas y calendarios externos. Los recordatorios se abren en WhatsApp y los envía la persona; los pagos solo se anotan. «Hola Alba» solo funciona con la aplicación abierta y a la vista: una página web no puede escuchar con el teléfono bloqueado.

## Antes de usar datos reales

- [ ] Un psicólogo licenciado revisa `guia.js` (señales, pesos, códigos y alertas de riesgo).
- [ ] Un asesor revisa HIPAA, la ley de Puerto Rico, la retención de expedientes y el texto de consentimiento.
- [ ] Disco cifrado (BitLocker o FileVault, incluidos en Windows Pro y macOS) y contraseña en la computadora del consultorio. Si se aloja fuera: HTTPS y contrato de asociado de negocio (BAA) con el proveedor.
- [ ] Consentimiento escrito de cada paciente para el uso de Alba. Referencias: [guía ética de la APA](https://www.apa.org/topics/artificial-intelligence-machine-learning/ethical-guidance-ai-professional-practice) y [Ley 408-2000](https://bvirtualogp.pr.gov/ogp/Bvirtual/leyesreferencia/PDF/Derechos%20Civiles/408-2000/408-2000.pdf).
- [ ] Un psicólogo prueba a Alba con casos ficticios y revisa sus respuestas.
- [ ] Respaldos automáticos probados y clave guardada aparte.
- [ ] Revisión de seguridad independiente. No hay verificación en dos pasos todavía.

El servidor debe poder conectarse a `wsearch.nlm.nih.gov` y `eutils.ncbi.nlm.nih.gov`, y, una sola vez, a `huggingface.co` y sus servidores de descarga para instalar a Alba y «Hola Alba». A `api.anthropic.com` solo con `IA=nube`. El nombre, teléfono y horario se cambian en `marca.json`.

## Seguridad incluida

Datos de contacto, notas, diagnósticos, cuentas, progreso y conversaciones con Alba cifrados en disco (AES-256-GCM); fechas de citas y usuarios del equipo no van cifradas. Contraseñas con scrypt, límite de intentos, bloqueo a los 20 minutos, permisos por rol, versiones de cada nota y registro de accesos.

    npm test

## Aparte: David, el juego

La carpeta [`juego-david`](juego-david/README.md) contiene un juego independiente sobre la vida de David. No comparte datos ni código con la aplicación de expedientes.
