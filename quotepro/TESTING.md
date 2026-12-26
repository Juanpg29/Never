# Pruebas

Solo se listan pruebas ejecutadas de verdad.

## Resultados (26 de diciembre de 2026)

| Grupo | Dónde | Resultado |
| --- | --- | --- |
| Tipos | Local y GitHub | Sin errores |
| Unitarias: dinero, asesor, PDF, traducciones, migraciones | Local y GitHub | 34 de 34 |
| API contra el Worker y una base reales locales | Local y GitHub | 36 de 36 |
| Navegador: Chromium escritorio | GitHub | 18 de 18 |
| Navegador: Chromium móvil (Pixel 7) | GitHub | 5 de 5 |
| Navegador: Firefox | GitHub | 10 de 10 |
| Navegador: Safari (WebKit, iPhone 15 emulado) | GitHub | 9 de 9; 1 omitida (†) |
| Compilación Android sin firmar | GitHub | Correcta |
| Compilación iPhone sin firmar | GitHub | Correcta |
| Dependencias con fallas conocidas altas | `npm audit` | Ninguna |

† El modo «sin red» de Playwright en WebKit también corta el Service Worker, así que esa prueba no es válida ahí. Otra prueba corta la conexión de verdad y pasa en Chrome, Firefox y Safari.

## Qué cubren

| Mirada | Cobertura |
| --- | --- |
| Usuario nuevo | Registro, configuración, primera cotización, envío |
| Vendedor | Paquetes, opcionales, seguimiento, simulador |
| Cliente | Portal, firma, rechazo, cambios, PDF |
| Contador | Redondeos, impuestos, retenciones, descuentos, saldo, numeración, exportación |
| Dueño | Panel del CEO, planes, promociones, errores |
| Atacante | Datos ajenos por todas las rutas, sesiones, límites, fórmulas, archivos, firmas falsas |
| Diseñador | Desbordes y accesibilidad automática (axe) en claro y oscuro |
| Móvil sin señal | Editar, recargar, crear y sincronizar |

**Rendimiento local:** la página principal muestra su contenido en 0.73 s y la entrada en 1.3 s. Medido en un servidor de pruebas; en internet dependerá de la red.

## Sin probar

- Publicación real en internet y carga con muchos usuarios.
- Stripe, Resend, Apple y Google reales: las pruebas usan simuladores fieles a su documentación.
- Teléfonos físicos y lectores de pantalla con personas.
- El flujo `quotepro-release.yml` que firma y sube a las tiendas.
- Revisión externa de seguridad y legal.

## Ejecutarlas

```bash
npm run check
npx playwright install chromium   # una sola vez
npm run test:e2e
```

## Lista manual antes de cada lanzamiento

1. Crear una cuenta nueva desde un teléfono real y enviar una cotización en menos de 60 segundos.
2. Abrir el enlace en otro teléfono, firmar y descargar el PDF.
3. Convertir en factura y registrar un pago parcial.
4. Activar el modo avión, editar, volver a conectar y comprobar que se guardó.
5. Pagar y cancelar un plan en modo de prueba de Stripe.
6. Exportar los datos y eliminar la cuenta de prueba.

## Prueba en la página publicada

26 de diciembre de 2026, en Chrome con tamaño de iPhone: sitio, registro, cotización guardada, enlace al cliente, aceptación, PDF y eliminación de la cuenta de prueba. Todo correcto.
