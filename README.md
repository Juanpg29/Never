# Servicios Psicológicos

Expedientes de pacientes, agenda y apoyo diagnóstico que aprende de los casos que el psicólogo confirma. Funciona en el navegador (computadora, tableta o teléfono). Solo necesita [Node.js](https://nodejs.org) 22.13 o más reciente; no instala nada más.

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
| `CEREBRO=0` | Apaga la lectura diaria de internet |
| `PROXY=1` | Solo si hay un proxy propio delante que fija `X-Forwarded-For` |

`npm run respaldo` crea una copia cifrada en `respaldos/`. **Guarde la clave en otro lugar seguro: sin ella los datos no se recuperan.**

## Cómo aprende

1. **Guía inicial** (`server/aprende/guia.js`): señales en español para 20 diagnósticos. Reconoce negaciones ("niega insomnio") y no trata las vivencias de fe como síntomas.
2. **Casos confirmados**: compara las palabras de las notas con los pacientes ya confirmados. Cada diagnóstico necesita 3 pacientes para activarse, y también aprende diagnósticos que no están en la guía.
3. **Descartes**: bajan la confianza de la guía en ese diagnóstico.

4. **Cerebro** (`server/aprende/cerebro.js`): cada 24 horas lee MedlinePlus en español y busca revisiones recientes en PubMed (ambos de los NIH). Guarda una biblioteca con enlaces y propone señales nuevas. Una señal solo influye cuando un psicólogo la aprueba, y nunca basta por sí sola para sugerir un diagnóstico.

Se recalcula al cambiar notas, diagnósticos o consentimientos; retirar el consentimiento saca al paciente del aprendizaje. La pantalla **Aprendizaje** mide el acierto ocultando cada caso antes de evaluarlo. Ninguna nota sale del servidor: a internet solo van nombres de diagnósticos.

**Límites.** Compara palabras; no comprende el contexto clínico. Puede fallar u omitir riesgos. Es un consejo para el profesional, nunca un diagnóstico.

## Antes de usar datos reales

- [ ] Un psicólogo licenciado revisa `guia.js` (señales, pesos, códigos y alertas de riesgo).
- [ ] Un asesor revisa HIPAA, la ley de Puerto Rico, la retención de expedientes y el texto de consentimiento.
- [ ] Alojamiento con HTTPS y contrato de asociado de negocio (BAA).
- [ ] Respaldos automáticos probados y clave guardada aparte.
- [ ] Revisión de seguridad independiente. No hay verificación en dos pasos todavía.

El servidor debe poder conectarse a `wsearch.nlm.nih.gov` y `eutils.ncbi.nlm.nih.gov`. El nombre, teléfono y horario se cambian en `marca.json`.

## Seguridad incluida

Datos de contacto, notas y diagnósticos cifrados en disco (AES-256-GCM); fechas de citas y cuentas del equipo no van cifradas. Contraseñas con scrypt, límite de intentos, bloqueo a los 20 minutos, permisos por rol, versiones de cada nota y registro de accesos.

    npm test
