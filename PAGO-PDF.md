# PDF de pago en el servidor (rama `pago-pdf-servidor`)

Vista previa de Vercel y Stripe en modo test. No toca `main`, GitHub Pages, el dominio de producción ni las claves live de Stripe.

## Qué hace

- El botón «Vista previa lámina» descarga un PDF con marca de agua «VISTA PREVIA», con una página por cada tamaño marcado (el estilo que se está viendo). Cada página va al tamaño exacto en mm.
- «Comprar lámina» abre Checkout (API). El precio lo calcula **siempre el servidor** a partir de los estilos y la lista de tamaños; ignora cualquier importe que envíe el cliente.
  - Estilos (sin cambios): 9,99 € un estilo, +1,00 € por estilo extra, pack de 4 estilos 11,99 €.
  - Tamaños acumulativos: el primero marcado, según el orden de la lista (40×50, 13×18, 30×40, 50×70), va incluido. Cada tamaño adicional suma 1,00 € y entrega **otra lámina** en ese formato («por un euro más tienes dos láminas, por otro euro tres, y así»). Se puede desmarcar cualquiera mientras quede al menos un tamaño.
  - En Stripe cada concepto es una línea: el bloque de estilos y, aparte, una línea «Lámina extra 13 × 18 cm» (etc.) de 1,00 € por cada tamaño que no sea el incluido.
- El PDF pagado contiene una página por cada combinación estilo × tamaño, cada una al tamaño exacto en milímetros. Si hay varios tamaños, es **un solo PDF con páginas de distinto tamaño** (Puppeteer genera un PDF por página y `pdf-lib` los une conservando el MediaBox de cada una). No se empaqueta en ZIP.
- El webhook `checkout.session.completed` verifica la firma, renderiza el cartel con Puppeteer (`puppeteer-core` + `@sparticuz/chromium`) sin marca, lo guarda en Vercel Blob (privado) y deja un enlace firmado de 48 h en `gracias.html`.
- El correo por Resend solo se envía si existen `RESEND_API_KEY` y `RESEND_FROM`. Si faltan, la página de gracias lo indica y el enlace sigue disponible.

## Variables que hay que poner (entorno Preview, no Production)

No las subas al repositorio. Créalas en el proyecto de Vercel, solo para Preview:

| Variable | Dónde se obtiene | Obligatorio |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys, clave secreta de **test** (`sk_test_…`). Nunca `sk_live_`. | Sí |
| `STRIPE_WEBHOOK_SECRET` | Stripe (modo test) → Developers → Webhooks → endpoint `https://<url-de-preview>/api/webhook`, eventos `checkout.session.completed`. El secreto es `whsec_…`. | Sí |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Storage → Blob (almacén **privado**) conectado a este proyecto. | Sí |
| `RESEND_API_KEY` | Resend → API Keys | No |
| `RESEND_FROM` | Remitente verificado en Resend, p. ej. `El día que naciste <hola@tu-dominio>` | Solo si hay clave de Resend |
| `APP_URL` | URL estable de la vista previa, sin barra final, p. ej. `https://naciste-el-dia-pdf-pago-preview.vercel.app` | Recomendado cuando la URL de preview no sea estable |
| `DOWNLOAD_SECRET` | Cadena aleatoria para firmar el enlace de descarga | No (si falta, se deriva de la clave de Stripe) |

La app se niega a usar una clave `sk_live_`.

## Webhook

Después de cada despliegue de preview, el endpoint es `https://<deployment>/api/webhook`. Si la URL cambia, hay que actualizar el webhook de test (o fijar `APP_URL` y un alias de rama). No configures un webhook de producción.


## Despliegues de preview (para revertir)

Alias estable: `https://naciste-el-dia-pdf-pago-preview.vercel.app` (proyecto `naciste-el-dia-pdf`, solo Preview).

- Vista previa anterior a la landing (rama `pago-pdf-servidor`, commit `813cc4c4`, selector de fecha día/mes/año): `https://naciste-el-dia-fj6lfmn5n-davcns-projects.vercel.app`. Para volver a ella, apuntar el alias a ese deployment.
- Vista previa anterior al selector de fecha (tamaños acumulativos): `https://naciste-el-dia-m98yrtmzs-davcns-projects.vercel.app`.
- Vista previa anterior a los textos del héroe de diciembre de 2026 (rama `landing-formulario`, commit `bf696def`, botón «Crear la tuya» en cabecera): `https://naciste-el-dia-p14keoxn2-davcns-projects.vercel.app`. Para volver a ella, apuntar el alias a ese deployment.
- Vista previa del ajuste intermedio de textos (commit `39866ae5`, «Resultado al instante» / «PDF al instante» / «Pago seguro»): `https://naciste-el-dia-3ue75m26c-davcns-projects.vercel.app`.
- Vista previa anterior al logotipo de cabecera (commit `3c683e95`, avisos «Lámina personalizada al instante» / «Resultado al instante» / «Pago seguro con Stripe», botón «Crear la tuya» en cabecera y héroe): `https://naciste-el-dia-bme5wqllx-davcns-projects.vercel.app`.

## Landing y formulario (rama `landing-formulario`)

Una sola página: portada con el título «Tu día, en una lámina.» (en una sola línea), el subtítulo «Un cartel del día en que llegaste al mundo.», los avisos «Lámina personalizada», «Resultado al instante» y «Pago seguro con Stripe», y el botón «Hazte la tuya». La marca de la cabecera es el logotipo SVG `assets/logo-el-dia-que-naciste.svg` (también usado como favicon). Tira horizontal fija de láminas de ejemplo (sin autoplay; en el móvil se puede desplazar a mano), tres pasos de «Cómo funciona» y, más abajo, el formulario con previa en vivo. El clic en «Hazte la tuya» (cabecera y héroe) no cambia de página: hace scroll hasta `#formulario` y pone el foco en el primer campo. La barra fija muestra «Hazte la tuya» hasta que el formulario entra en vista; entonces pasa a «Comprar» con el precio (y «Vista previa»), para que no se solapen dos barras. La lógica de precio, fecha, estilos, tamaños y PDF de pago no cambia.


## Antes de salir a producción

- **Opiniones de la landing.** El bloque `#opiniones` se alimenta de `js/opiniones.js`. Ahora mismo `OPINIONES_DE_EJEMPLO = true` y las tres fichas son maquetas inventadas, solo para ver el diseño. En la página se lee con claridad que no son reseñas de clientes. Presentar reseñas falsas como si fueran reales es ilegal en la UE: antes de publicar en producción hay que **sustituir el array `OPINIONES` por reseñas reales** (y poner `OPINIONES_DE_EJEMPLO = false`, con lo que desaparece el aviso de maqueta) **o quitar por completo la sección**. El comentario `PLACEHOLDER: sustituir por reseñas reales o quitar antes de publicar en producción` está en ese archivo.
