/** Textos legales base. Son plantillas operativas que describen lo que el software hace; requieren revisión de un abogado antes de cobrar. */
export const legal = (kind: 'privacy' | 'terms' | 'cancel', lang: string, c: { company: string; email: string; address: string; jurisdiction: string }): [string, string][] => {
  const co = c.company || 'QuotePro', es = lang === 'es'
  const mail = c.email ? c.email : es ? 'el formulario de contacto' : 'the contact form'
  if (kind === 'privacy') return es ? [
    ['Quién es responsable', `${co}${c.address ? `, ${c.address}` : ''}. Contacto: ${mail}. Cuando una empresa usa QuotePro para gestionar datos de sus propios clientes, la empresa es responsable de esos datos y QuotePro actúa como encargado del tratamiento.`],
    ['Qué datos guardamos', 'De tu cuenta: nombre, correo, idioma, país aproximado (derivado de la conexión) y una huella de tu contraseña que no permite leerla. De tu empresa: lo que tú escribes, como clientes, cotizaciones, facturas, pagos y archivos. De seguridad: dirección IP y navegador en acciones sensibles.'],
    ['Qué queda registrado al aceptar una cotización', 'Nombre, firma si se dibuja, fecha y hora, versión aceptada, opciones elegidas, dirección IP, navegador y una huella SHA-256 del contenido. Sirve como evidencia para ambas partes.'],
    ['Para qué los usamos', 'Para prestar el servicio, protegerlo contra abusos, cobrar las suscripciones y mejorar el producto con cifras agregadas. No vendemos datos, no mostramos publicidad y no usamos tus cotizaciones para entrenar modelos.'],
    ['Cookies y analítica', 'Usamos una sola cookie, necesaria para mantener la sesión. Las estadísticas de la página cuentan visitas por día, página, sitio de origen y país, sin cookies ni identificadores personales.'],
    ['Proveedores', 'Cloudflare aloja la aplicación y la base de datos. Stripe procesa suscripciones cuando están activadas; los datos de tarjeta nunca pasan por QuotePro. Si se activa el envío de correos, los entrega Brevo o Resend. Estos proveedores pueden tratar datos fuera de tu país.'],
    ['Cuánto tiempo los conservamos', 'Mientras tengas la cuenta. Al eliminarla se borran tu usuario, tu empresa y su contenido de la base activa; las copias de recuperación del proveedor caducan en un máximo de 30 días. Conservamos los registros contables de pagos a QuotePro sin vincularlos a tu empresa.'],
    ['Tus derechos', 'Puedes consultar, corregir, exportar y eliminar tus datos desde Ajustes. Según tu país también puedes oponerte al tratamiento, limitarlo o reclamar ante la autoridad de protección de datos. Si eres cliente de una empresa que usa QuotePro, dirígete primero a ella.'],
  ] : [
    ['Who is responsible', `${co}${c.address ? `, ${c.address}` : ''}. Contact: ${mail}. When a business uses QuotePro to manage its own clients’ data, the business is the controller and QuotePro acts as processor.`],
    ['What we store', 'About your account: name, email, language, approximate country (derived from the connection) and a password hash that cannot be read back. About your business: what you enter, such as clients, quotes, invoices, payments and files. For security: IP address and browser on sensitive actions.'],
    ['What is recorded when a quote is accepted', 'Name, drawn signature if any, date and time, accepted version, chosen options, IP address, browser and a SHA-256 fingerprint of the content. It serves as evidence for both parties.'],
    ['What we use it for', 'To provide the service, protect it from abuse, charge subscriptions and improve the product using aggregate figures. We do not sell data, show ads or use your quotes to train models.'],
    ['Cookies and analytics', 'We use a single cookie, required to keep you signed in. Site statistics count visits per day, page, referring site and country, with no cookies or personal identifiers.'],
    ['Providers', 'Cloudflare hosts the application and database. Stripe processes subscriptions when enabled; card details never reach QuotePro. If email sending is enabled, Brevo or Resend delivers it. These providers may process data outside your country.'],
    ['How long we keep it', 'For as long as you have an account. Deleting it removes your user, your business and its content from the live database; the provider’s recovery copies expire within 30 days. We keep accounting records of payments to QuotePro without linking them to your business.'],
    ['Your rights', 'You can view, correct, export and delete your data from Settings. Depending on your country you may also object to processing, restrict it or complain to the data protection authority. If you are a client of a business using QuotePro, contact that business first.'],
  ]
  if (kind === 'terms') return es ? [
    ['El servicio', 'QuotePro permite crear, enviar y gestionar cotizaciones y facturas. Es una herramienta: no somos parte del acuerdo entre tu empresa y tus clientes, ni damos asesoría legal, fiscal o contable.'],
    ['Tu cuenta', 'Debes ser mayor de edad y dar información verdadera. Eres responsable de tu contraseña, de tu código de recuperación y de lo que hagan las personas que invites.'],
    ['Tu contenido', 'Es tuyo. Nos das permiso para almacenarlo y mostrarlo solo con el fin de prestar el servicio. Debes tener derecho a usar los datos y fotografías que subes.'],
    ['Uso permitido', 'No se permite usar QuotePro para fraude, suplantación, envíos no solicitados, contenido ilegal o para intentar acceder a datos ajenos. Podemos suspender cuentas que lo hagan.'],
    ['Planes y límites', 'Cada plan indica sus límites. «Cotizaciones ilimitadas» está sujeto a uso razonable: el tope técnico mensual de cada plan aparece en la página de precios. Avisaremos con al menos 30 días antes de subir el precio de una suscripción activa.'],
    ['Firma electrónica', 'QuotePro registra la voluntad de aceptar, la identidad declarada y la integridad del documento. Es una firma electrónica simple. Algunos documentos o países exigen otro tipo de firma; comprueba qué necesitas en tu caso.'],
    ['Facturas', 'Las facturas de QuotePro son documentos comerciales. En países con facturación electrónica obligatoria (por ejemplo CFDI en México o facturación DIAN en Colombia) no sustituyen al comprobante fiscal oficial.'],
    ['Cálculos', 'Los cálculos de rentabilidad dependen de los costos que introduces y son estimaciones para ayudarte a decidir.'],
    ['Disponibilidad y responsabilidad', 'Trabajamos para que el servicio esté disponible, pero se ofrece «tal cual». En la medida que la ley lo permita, nuestra responsabilidad se limita a lo que hayas pagado en los últimos 12 meses.'],
    ['Cambios y ley aplicable', `Publicaremos aquí los cambios importantes antes de aplicarlos.${c.jurisdiction ? ` Se aplica la ley de ${c.jurisdiction}, sin perjuicio de los derechos que te dé la ley de consumo de tu país.` : ' Se respetan los derechos que te dé la ley de consumo de tu país.'}`],
  ] : [
    ['The service', 'QuotePro lets you create, send and manage quotes and invoices. It is a tool: we are not a party to the agreement between your business and your clients, and we do not give legal, tax or accounting advice.'],
    ['Your account', 'You must be of legal age and give truthful information. You are responsible for your password, your recovery code and the actions of people you invite.'],
    ['Your content', 'It is yours. You allow us to store and display it only to provide the service. You must have the right to use the data and photos you upload.'],
    ['Acceptable use', 'You may not use QuotePro for fraud, impersonation, unsolicited messages, illegal content or attempts to access other people’s data. We may suspend accounts that do.'],
    ['Plans and limits', 'Each plan states its limits. “Unlimited quotes” is subject to fair use: each plan’s monthly technical cap is shown on the pricing page. We will give at least 30 days’ notice before raising the price of an active subscription.'],
    ['Electronic signature', 'QuotePro records intent to accept, stated identity and document integrity. This is a simple electronic signature. Some documents or countries require another type; check what you need.'],
    ['Invoices', 'QuotePro invoices are commercial documents. In countries with mandatory e-invoicing (for example CFDI in Mexico or DIAN in Colombia) they do not replace the official tax document.'],
    ['Calculations', 'Profitability figures depend on the costs you enter and are estimates to help you decide.'],
    ['Availability and liability', 'We work to keep the service available, but it is provided “as is”. To the extent allowed by law, our liability is limited to what you paid in the last 12 months.'],
    ['Changes and governing law', `We will publish important changes here before they apply.${c.jurisdiction ? ` The law of ${c.jurisdiction} applies, without affecting your local consumer rights.` : ' Your local consumer rights are respected.'}`],
  ]
  return es ? [
    ['Cancela cuando quieras', 'Entra en Ajustes, Plan y pagos, Cancelar suscripción. No hay llamadas ni penalizaciones.'],
    ['Qué pasa al cancelar', 'Conservas las funciones de pago hasta el final del período que ya pagaste. Después tu cuenta pasa al plan Free: tus cotizaciones, clientes y facturas siguen ahí y puedes exportarlos.'],
    ['Reembolsos', 'Si fue tu primer pago y lo pides dentro de los 14 días siguientes, te devolvemos el importe completo. Fuera de ese plazo no se reembolsan períodos empezados, salvo que la ley de tu país disponga otra cosa o que el servicio haya fallado de forma grave.'],
    ['Planes anuales', 'Se aplican las mismas reglas. La cancelación evita la renovación siguiente.'],
    ['Compras en tiendas móviles', 'Si algún día contratas desde una tienda de aplicaciones, la cancelación y los reembolsos se gestionan en esa tienda.'],
    ['Eliminar la cuenta', 'Puedes hacerlo en Ajustes, Seguridad. Es definitivo: exporta antes lo que quieras conservar.'],
  ] : [
    ['Cancel whenever you want', 'Go to Settings, Plan and billing, Cancel subscription. No calls and no penalties.'],
    ['What happens when you cancel', 'You keep paid features until the end of the period you already paid for. Your account then moves to Free: your quotes, clients and invoices stay there and you can export them.'],
    ['Refunds', 'If it was your first payment and you ask within 14 days, we refund it in full. After that, started periods are not refunded unless your local law says otherwise or the service failed seriously.'],
    ['Annual plans', 'The same rules apply. Cancelling stops the next renewal.'],
    ['Mobile store purchases', 'If you ever subscribe through an app store, cancellations and refunds are handled by that store.'],
    ['Deleting your account', 'You can do it in Settings, Security. It is permanent: export anything you want to keep first.'],
  ]
}
