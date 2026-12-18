# PDF de pago en el servidor (rama `pago-pdf-servidor`)

El modo (test o live) lo decide la clave de Stripe configurada en cada entorno de Vercel.

## Qué hace

- El botón «Vista previa lámina» descarga un PDF con marca de agua «VISTA PREVIA», con una página por cada tamaño marcado (el estilo que se está viendo). Cada página va al tamaño exacto en mm.
- «Comprar lámina» abre Checkout (API). El precio lo calcula **siempre el servidor** a partir de los estilos y la lista de tamaños; ignora cualquier importe que envíe el cliente.
  - Estilos (sin cambios): 9,99 € un estilo, +1,00 € por estilo extra, pack de 4 estilos 11,99 €.
  - Tamaños acumulativos: el primero marcado, según el orden de la lista (40×50, 13×18, 30×40, 50×70), va incluido. Cada tamaño adicional suma 1,00 € y entrega **otra lámina** en ese formato («por un euro más tienes dos láminas, por otro euro tres, y así»). Se puede desmarcar cualquiera mientras quede al menos un tamaño.
  - En Stripe cada concepto es una línea: el bloque de estilos y, aparte, una línea «Lámina extra 13 × 18 cm» (etc.) de 1,00 € por cada tamaño que no sea el incluido.
- El PDF pagado contiene una página por cada combinación estilo × tamaño, cada una al tamaño exacto en milímetros. Si hay varios tamaños, es **un solo PDF con páginas de distinto tamaño** (Puppeteer genera un PDF por página y `pdf-lib` los une conservando el MediaBox de cada una). No se empaqueta en ZIP.
- El webhook `checkout.session.completed` verifica la firma, renderiza el cartel con Puppeteer (`puppeteer-core` + `@sparticuz/chromium`) sin marca, lo guarda en Vercel Blob (privado) y deja un enlace firmado de 48 h en `gracias.html`.
- El correo por Resend solo se envía si existen `RESEND_API_KEY` y `RESEND_FROM`. Si faltan, el enlace sigue disponible en la página de gracias.

## Variables que hay que poner

No las subas al repositorio. Créalas en el proyecto de Vercel: claves de test en Preview y claves live en Production.

| Variable | Dónde se obtiene | Obligatorio |
| --- | --- | --- |
| `STRIPE_SECRET_KEY` | Stripe → Developers → API keys, clave secreta: `sk_test_…` en Preview, `sk_live_…` en Production. | Sí |
| `STRIPE_WEBHOOK_SECRET` | Stripe (mismo modo que la clave) → Developers → Webhooks → endpoint `https://<url-de-preview>/api/webhook`, eventos `checkout.session.completed`. El secreto es `whsec_…`. | Sí |
| `BLOB_READ_WRITE_TOKEN` | Vercel → Storage → Blob (almacén **privado**) conectado a este proyecto. | Sí |
| `RESEND_API_KEY` | Resend → API Keys | No |
| `RESEND_FROM` | Remitente verificado en Resend, p. ej. `El día que naciste <hola@tu-dominio>` | Solo si hay clave de Resend |
| `APP_URL` | URL estable de la vista previa, sin barra final, p. ej. `https://naciste-el-dia-pdf-pago-preview.vercel.app` | Recomendado cuando la URL de preview no sea estable |
| `DOWNLOAD_SECRET` | Cadena aleatoria para firmar el enlace de descarga | No (si falta, se deriva de la clave de Stripe) |

La app acepta `sk_test_` y `sk_live_`. Si falta una variable, el detalle se registra en el servidor y el cliente solo ve un aviso neutro.

## Webhook

Después de cada despliegue de preview, el endpoint es `https://<deployment>/api/webhook`. Si la URL cambia, hay que actualizar el webhook de test (o fijar `APP_URL` y un alias de rama). Producción necesita su propio webhook en modo live.


## Despliegues de preview (para revertir)

Alias estable: `https://naciste-el-dia-pdf-pago-preview.vercel.app` (proyecto `naciste-el-dia-pdf`, solo Preview).

- Vista previa anterior a la landing (rama `pago-pdf-servidor`, commit `813cc4c4`, selector de fecha día/mes/año): `https://naciste-el-dia-fj6lfmn5n-davcns-projects.vercel.app`. Para volver a ella, apuntar el alias a ese deployment.
- Vista previa anterior al selector de fecha (tamaños acumulativos): `https://naciste-el-dia-m98yrtmzs-davcns-projects.vercel.app`.
- Vista previa anterior a los textos del héroe de diciembre de 2026 (rama `landing-formulario`, commit `bf696def`, botón «Crear la tuya» en cabecera): `https://naciste-el-dia-p14keoxn2-davcns-projects.vercel.app`. Para volver a ella, apuntar el alias a ese deployment.
- Vista previa del ajuste intermedio de textos (commit `39866ae5`, «Resultado al instante» / «PDF al instante» / «Pago seguro»): `https://naciste-el-dia-3ue75m26c-davcns-projects.vercel.app`.
- Vista previa anterior al logotipo de cabecera (commit `3c683e95`, avisos «Lámina personalizada al instante» / «Resultado al instante» / «Pago seguro con Stripe», botón «Crear la tuya» en cabecera y héroe): `https://naciste-el-dia-bme5wqllx-davcns-projects.vercel.app`.

## Web (rama `feat/galeria-lamina-y-auditoria`)

- Diseño «Galería de lámina»: `css/ui.css`. La web usa solo Instrument Serif y DM Sans; las fuentes de cada estilo de lámina se cargan desde `STYLE_FONTS` en `js/app.js` cuando hacen falta, y en `?print=1` se esperan antes de marcar `posterReady`.
- La lámina es atemporal: no lleva edad ni año actual. `layoutGrid()` reparte cada fila en 1, 2, 3 o 4 casillas sobre 12 columnas, sin huecos.
- Las imágenes de `img/` (héroe, miniaturas, ejemplos y `og.jpg`) se generan en el `postinstall` desde `data/hero-b64.json` y `data/ejemplos-b64.json`. Si cambia el diseño de la lámina, hay que regenerarlas.
- El pago exige aceptar las condiciones (`legalAccepted`); la fecha de aceptación queda en los metadatos de la sesión de Stripe (`legal_accepted_at`).
- Al cancelar en Stripe se vuelve a `/?pago=cancelado` y el formulario se recupera de `sessionStorage`. Solo funciona si `APP_URL` es el mismo dominio desde el que se inició la compra.

## Antes de salir a producción

- Sustituir los marcadores `[COMPLETAR: …]` de `index.html`, `gracias.html`, `aviso-legal.html`, `privacidad.html` y `condiciones.html`, y hacer revisar los textos legales.
- Configurar en Production la clave live, su webhook, Blob y, si se quiere correo, Resend. `APP_URL=https://eldiaquenaciste.es`.
- Hacer una compra real de prueba de principio a fin.
