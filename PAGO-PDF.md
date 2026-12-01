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
