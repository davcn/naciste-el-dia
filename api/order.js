const Stripe = require("stripe");
const { get } = require("@vercel/blob");
const { requireTestStripeKey, isPaid, appOrigin } = require("../lib/config");
const { fulfillSession } = require("../lib/render");
const { sign, metaPath, DEFAULT_TTL_SEC } = require("../lib/token");

function bad(res, status, message, extra = {}) {
  res.status(status).json({ error: message, ...extra });
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return bad(res, 405, "Método no permitido.");
  const sessionId = String(req.query.session_id || "");
  if (!sessionId.startsWith("cs_test_")) {
    return bad(res, 400, "Sesión no válida (solo pagos de prueba).");
  }
  let key;
  try {
    key = requireTestStripeKey();
  } catch (err) {
    return bad(res, 503, err.message);
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return bad(res, 503, "Falta BLOB_READ_WRITE_TOKEN.");
  }

  try {
    const stripe = new Stripe(key);
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (!isPaid(session)) {
      return bad(res, 402, "El pago aún no está completado.", { status: session.payment_status });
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
    const emailNote = !process.env.RESEND_API_KEY
      ? "El correo no se envía porque no hay RESEND_API_KEY en este entorno."
      : (meta && meta.emailStatus && !meta.emailStatus.sent
        ? `El correo no se ha enviado: ${meta.emailStatus.reason}.`
        : (meta && meta.emailStatus && meta.emailStatus.sent
          ? "También te hemos enviado el enlace por correo."
          : null));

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
    bad(res, 500, "No se ha podido consultar el pedido.");
  }
};
