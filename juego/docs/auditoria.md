# Auditoría inicial

**Resultado: el proyecto empieza de cero.** No se encontró código, arte, sonido, documentos ni configuración de un juego anterior en ninguna rama del repositorio.

| Se buscó | Resultado |
|---|---|
| Código o escenas de Project Reality | No existe |
| Human Reality Engine, Living World Engine, Mobile AAA Optimization Engine | No existen aquí. Si hay documentos de esos sistemas, hay que aportarlos |
| Requisitos anteriores | No hay copia en el repositorio |
| Contenido actual del repositorio | Una aplicación web de otra área. No se modificó: el juego vive solo en `juego/` |

## Decisiones derivadas

1. **Prototipo web primero.** Permite probar la idea en un teléfono sin instalar nada. No sustituye a la versión final para iOS y Android.
2. **Reglas separadas del motor.** Salud, misión y decisiones se pueden trasladar a Unity o Unreal con sus pruebas.
3. **Todo generado por código.** Sin modelos, texturas ni sonidos de terceros, así que no hay licencias de arte pendientes. Única biblioteca del juego: three.js (MIT). La tipografía llega de Google Fonts.
4. **Repositorio público.** Conviene mover el juego a uno privado antes de añadir material comercial.
