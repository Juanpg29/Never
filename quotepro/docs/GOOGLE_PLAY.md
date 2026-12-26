# Publicar QuotePro en Google Play

Requisitos revisados en diciembre de 2026. Necesitas QuotePro publicado en internet.

## 1. Cuenta

1. Entra en <https://play.google.com/console/signup>. Cuesta **$25 una sola vez**; no aceptan tarjetas prepagadas.
2. Elige el tipo:
   - **Personal:** si se creó después del 13 de noviembre de 2023, Google exige una prueba cerrada con al menos **12 personas durante 14 días seguidos** antes de publicar.
   - **Organización:** requiere empresa y número D-U-N-S, sin esa prueba.
3. Verifica identidad, dirección y teléfono.

## 2. Clave de firma

Hazlo una vez, en una computadora con Java:

```bash
keytool -genkeypair -v -keystore quotepro.jks -alias quotepro -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 quotepro.jks > quotepro.b64     # en Mac: base64 -i quotepro.jks -o quotepro.b64
```

Guarda el archivo y la contraseña en dos lugares seguros. **Nunca los subas al repositorio.**

En GitHub, **Settings → Secrets and variables → Actions**: variables `QP_ANDROID` = `1` y `QP_PUBLIC_URL`; secretos `ANDROID_KEYSTORE_B64` y `ANDROID_KEYSTORE_PASSWORD`.

## 3. Compilar

Publica una etiqueta `quotepro-v1.0.0`. En **Actions → QuotePro tiendas** descarga `quotepro-android`; dentro está el archivo `.aab`.

La compilación sin firma está probada en GitHub. La firmada aún no se ha ejecutado.

## 4. Crear la app

1. **Create app**: nombre `QuotePro`, español, aplicación, gratis.
2. Completa **App content**: privacidad, acceso (cuenta de prueba), anuncios «No», clasificación, público mayor de 18, seguridad de los datos y eliminación de cuenta (`https://TU-DIRECCION/app/settings/account`).
3. Ficha: textos de [FICHA_TIENDAS.md](FICHA_TIENDAS.md), icono `public/icons/icon-512.png`, gráfico `brand/play-feature.png` y capturas de `store/es/android-telefono`.

## 5. Suscripciones

1. **Monetize → Subscriptions**: crea seis productos con los mismos identificadores que en Apple, por ejemplo `quotepro_professional_month`.
2. En cada uno, un solo plan base con renovación automática: ID `month` para los mensuales y `year` para los anuales.
3. En Google Cloud crea una **cuenta de servicio**, genera su clave JSON y activa **Google Play Android Developer API**.
4. En Play Console, **Users and permissions**, invita el correo de esa cuenta con permiso para ver datos financieros y gestionar pedidos y suscripciones.
5. En Cloudflare: `GOOGLE_SA` = todo el JSON; `GOOGLE_PACKAGE` = `app.quotepro.mobile`.
6. **Monetization setup → Real-time notifications**: tema de Pub/Sub con suscripción *push* a `https://TU-DIRECCION/api/store/google`.
7. En **Payments profile** agrega tu banco.

## 6. Prueba y lanzamiento

1. **Testing → Internal testing**: sube el `.aab` y agrégate.
2. En **License testing** agrega tu correo para comprar sin cobro.
3. Cuenta personal: abre una **Closed testing**, reúne 12 personas reales, mantenlas 14 días y solicita acceso a producción contando qué aprendiste.
4. **Production → Create release**, empezando con 20 % de los usuarios.

## Comisiones

Google aplica tarifas distintas según la región. En EE. UU., Reino Unido y el Espacio Económico Europeo, desde el 30 de junio de 2026: 10 % para suscripciones, más 5 % si usas su sistema de cobro. En otros países el cambio llega gradualmente hasta septiembre de 2027.

## Fuentes

[Registro](https://support.google.com/googleplay/android-developer/answer/6112435) · [Prueba con 12 personas](https://support.google.com/googleplay/android-developer/answer/14151465) · [Nivel de API](https://support.google.com/googleplay/android-developer/answer/11926878) · [Tarifas](https://support.google.com/googleplay/android-developer/answer/16954621)
