# PDF de pago en el servidor (rama `pago-pdf-servidor`)

Vista previa de Vercel y Stripe en modo test. No toca `main`, GitHub Pages, el dominio de producción ni las claves live de Stripe.

## Qué hace

- El botón «Vista previa PDF» descarga un PDF con marca de agua «VISTA PREVIA».
- «Comprar lámina» abre Checkout (API): 9,99 € un estilo, +1,00 € por estilo extra, pack de 4 estilos 11,99 €. El 40×50 cm va incluido; 13×18, 30×40 o 50×70 suman 1,00 € (línea aparte en Stripe, calculada en el servidor). Solo PDF digital.
- El webhook `checkout.session.completed` verifica la firma, renderiza el cartel con Puppeteer (`puppeteer-core` + `@sparticuz/chromium`) al tamaño exacto, sin marca, lo guarda en Vercel Blob (privado) y deja un enlace firmado de 48 h en `gracias.html`.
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
| `APP_URL` | URL estable de la vista previa, sin barra final, p. ej. `https://naciste-el-dia-git-pago-pdf-servidor-….vercel.app` | Recomendado cuando la URL de preview no sea estable |
| `DOWNLOAD_SECRET` | Cadena aleatoria para firmar el enlace de descarga | No (si falta, se deriva de la clave de Stripe) |

La app se niega a usar una clave `sk_live_`.

## Webhook

Después de cada despliegue de preview, el endpoint es `https://<deployment>/api/webhook`. Si la URL cambia, hay que actualizar el webhook de test (o fijar `APP_URL` y un alias de rama). No configures un webhook de producción.
