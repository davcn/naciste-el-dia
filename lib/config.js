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

function requireTestStripeKey() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  if (!key) {
    const err = new Error("Falta STRIPE_SECRET_KEY (modo test, sk_test_…).");
    err.code = "MISSING_ENV";
    throw err;
  }
  if (!key.startsWith("sk_test_")) {
    const err = new Error("Solo se admite Stripe en modo test (sk_test_…). No se usará una clave live.");
    err.code = "LIVE_KEY_BLOCKED";
    throw err;
  }
  return key;
}

function downloadSecret() {
  return process.env.DOWNLOAD_SECRET || `${requireTestStripeKey()}::download`;
}

function isPaid(session) {
  return session && (session.payment_status === "paid" || session.status === "complete");
}

module.exports = { appOrigin, requireTestStripeKey, downloadSecret, isPaid };
