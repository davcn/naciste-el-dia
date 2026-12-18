const Stripe = require("stripe");
const { get } = require("@vercel/blob");
const { requireStripeKey, isCheckoutSessionId, isPaid, appOrigin } = require("../lib/config");
const { fulfillSession } = require("../lib/render");
const { sign, metaPath, DEFAULT_TTL_SEC } = require("../lib/token");

function bad(res, status, message, extra = {}) {
  res.status(status).json({ error: message, ...extra });
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return bad(res, 405, "Método no permitido.");
  const sessionId = String(req.query.session_id || "");
  if (!isCheckoutSessionId(sessionId)) {
    return bad(res, 400, "No reconocemos este enlace de pedido. Vuelve a abrirlo desde la confirmación del pago.");
  }
  let key;
  try {
    key = requireStripeKey();
  } catch (err) {
    return bad(res, 503, "Ahora mismo no podemos consultar tu pedido. Prueba de nuevo en unos minutos.");
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.error("config: falta BLOB_READ_WRITE_TOKEN");
    return bad(res, 503, "Ahora mismo no podemos preparar tu PDF. Tu pago está registrado: prueba de nuevo en unos minutos.");
  }

  try {
    const stripe = new Stripe(key);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!isPaid(session)) {
      return bad(res, 402, "El pago aún no está completado.", { status: "unpaid" });
    }

    async function readMeta() {
      const result = await get(metaPath(sessionId), { access: "private", useCache: false });
      if (!result || result.statusCode !== 200 || !result.stream) return null;
      return JSON.parse(await new Response(result.stream).text());
    }

    let meta = null;
    try {
      meta = await readMeta();
    } catch (err) {
      meta = null;
    }

    if (!meta) {
      try {
        await fulfillSession(session, req);
        meta = await readMeta();
      } catch (err) {
        console.error("order fulfill", err);
        return res.status(202).json({
          status: "preparing",
          message: "Estamos generando tu PDF. En unos segundos estará listo."
        });
      }
    }
    if (!meta) {
      return res.status(202).json({
        status: "preparing",
        message: "Estamos generando tu PDF. En unos segundos estará listo."
      });
    }

    const token = sign(sessionId, DEFAULT_TTL_SEC);
    const origin = appOrigin(req);
    const downloadUrl = `${origin}/api/download?token=${encodeURIComponent(token)}`;
    const emailSent = !!(meta.emailStatus && meta.emailStatus.sent);
    if (!emailSent) {
      console.warn("order email not sent", sessionId, (meta.emailStatus && meta.emailStatus.reason) || "unknown");
    }
    const emailNote = emailSent
      ? "También te hemos enviado el enlace por correo."
      : "Descarga y guarda el PDF ahora. Si lo necesitas más tarde, vuelve a abrir esta misma página.";

    res.status(200).json({
      status: "ready",
      downloadUrl,
      expiresInHours: 48,
      description: meta.description,
      amount: meta.amount,
      emailNote
    });
  } catch (err) {
    console.error("order", err);
    bad(res, 500, "No se ha podido consultar el pedido. Prueba de nuevo en unos minutos.");
  }
};
