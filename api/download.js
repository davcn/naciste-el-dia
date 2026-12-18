const { get } = require("@vercel/blob");
const { verify, blobPath } = require("../lib/token");

// Este enlace se abre directamente en el navegador (y desde el correo): el error debe ser una página legible.
function fail(res, status, title, text) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.status(status).send(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${title} · El día que naciste</title>
  <link rel="stylesheet" href="/css/ui.css">
</head>
<body class="doc-body">
  <main class="thanks-page">
    <h1>${title}</h1>
    <p class="thanks-status">${text}</p>
    <p><a href="/">Volver a El día que naciste</a></p>
  </main>
</body>
</html>`);
}

const NOT_READY = ["Tu PDF aún no está listo", "Espera unos segundos y vuelve a abrir el enlace. Si sigue igual, entra en la página de gracias que se abrió al terminar el pago."];

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.status(405).json({ error: "Método no permitido." });
    return;
  }
  let checked;
  try {
    checked = verify(String(req.query.token || ""));
  } catch (err) {
    fail(res, 503, "Descarga no disponible", "Ahora mismo no podemos servir tu PDF. Prueba de nuevo en unos minutos.");
    return;
  }
  if (!checked.ok) {
    if (checked.error === "caducado") {
      fail(res, 403, "Este enlace ha caducado", "Por seguridad, cada enlace dura 48 horas. Vuelve a abrir la página de gracias de tu compra y tendrás uno nuevo.");
    } else {
      fail(res, 403, "Este enlace no es válido", "Comprueba que lo has copiado entero o vuelve a abrir la página de gracias de tu compra.");
    }
    return;
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("config: falta BLOB_READ_WRITE_TOKEN");
    fail(res, 503, "Descarga no disponible", "Ahora mismo no podemos servir tu PDF. Tu compra está registrada: prueba de nuevo en unos minutos.");
    return;
  }
  try {
    const result = await get(blobPath(checked.sessionId), { access: "private", useCache: false });
    if (!result || result.statusCode !== 200 || !result.stream) {
      fail(res, 404, ...NOT_READY);
      return;
    }
    const buf = Buffer.from(await new Response(result.stream).arrayBuffer());
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="el-dia-que-naciste.pdf"`
    );
    res.setHeader("Cache-Control", "private, no-store");
    res.status(200).send(buf);
  } catch (err) {
    console.error("download", err);
    fail(res, 404, ...NOT_READY);
  }
};
