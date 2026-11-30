const Stripe = require("stripe");
const { requireTestStripeKey } = require("../lib/config");
const { fulfillSession } = require("../lib/render");

const runtimeConfig = { api: { bodyParser: false } };

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Método no permitido." });
    return;
  }
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    res.status(503).json({ error: "Falta STRIPE_WEBHOOK_SECRET." });
    return;
  }
  let key;
  try {
    key = requireTestStripeKey();
  } catch (err) {
    res.status(503).json({ error: err.message });
    return;
  }

  const payload = await rawBody(req);
  const sig = req.headers["stripe-signature"];
  const stripe = new Stripe(key);
  let event;
  try {
    event = stripe.webhooks.constructEvent(payload, sig, secret);
  } catch (err) {
    res.status(400).json({ error: `Firma no válida: ${err.message}` });
    return;
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    try {
      const full = await stripe.checkout.sessions.retrieve(session.id);
      await fulfillSession(full, req);
    } catch (err) {
      console.error("webhook fulfill", err);
      res.status(500).json({ error: "No se ha podido generar el PDF." });
      return;
    }
  }

  res.status(200).json({ received: true });
};

module.exports = handler;
module.exports.config = runtimeConfig;
