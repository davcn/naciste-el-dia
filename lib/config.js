function appOrigin(req) {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const host = process.env.VERCEL_URL;
  if (host) return `https://${host.replace(/^https?:\/\//, "")}`;
  if (req && req.headers) {
    const proto = req.headers["x-forwarded-proto"] || "https";
    const h = req.headers["x-forwarded-host"] || req.headers.host;
    if (h) return `${proto}://${h}`;
  }
  return "http://localhost:3000";
}

const SERVICE_UNAVAILABLE = "El pago no está disponible en este momento. Inténtalo de nuevo en unos minutos.";

// Los errores de configuración se registran en el servidor; al cliente solo le llega un aviso neutro.
function configError(detail) {
  console.error("config:", detail);
  const err = new Error(SERVICE_UNAVAILABLE);
  err.code = "CONFIG";
  return err;
}

// Admite claves de test y live: el entorno decide el modo.
function requireStripeKey() {
  const key = (process.env.STRIPE_SECRET_KEY || "").trim();
  if (!key) throw configError("falta STRIPE_SECRET_KEY");
  if (!/^sk_(live|test)_/.test(key)) {
    throw configError("STRIPE_SECRET_KEY no empieza por sk_live_ ni sk_test_");
  }
  return key;
}

function isCheckoutSessionId(id) {
  return /^cs_(live|test)_[A-Za-z0-9]+$/.test(String(id || ""));
}

function downloadSecret() {
  return process.env.DOWNLOAD_SECRET || `${requireStripeKey()}::download`;
}

function isPaid(session) {
  return session && (session.payment_status === "paid" || session.status === "complete");
}

module.exports = { appOrigin, requireStripeKey, isCheckoutSessionId, downloadSecret, isPaid };
