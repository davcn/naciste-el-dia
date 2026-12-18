const Stripe = require("stripe");
const {
  uniqueStyles,
  uniqueSizes,
  extraSizes,
  styleCents,
  priceCents,
  describeOrder,
  SIZE_MM,
  SIZE_UPSELL_CENTS
} = require("../lib/pricing");
const { appOrigin, requireStripeKey } = require("../lib/config");

function bad(res, status, message) {
  res.status(status).json({ error: message });
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return bad(res, 405, "Método no permitido.");
  let key;
  try {
    key = requireStripeKey();
  } catch (err) {
    return bad(res, 503, err.message);
  }

  const body = req.body || {};
  const date = String(body.date || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad(res, 400, "Fecha no válida.");
  const styles = uniqueStyles(body.styles);
  if (!styles.length) return bad(res, 400, "Elige al menos un estilo.");
  const sizes = uniqueSizes(body.sizes != null ? body.sizes : body.size);
  if (!sizes.length) return bad(res, 400, "Elige al menos un tamaño.");
  const city = body.city || {};
  const lat = Number(city.lat);
  const lon = Number(city.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return bad(res, 400, "Elige una ciudad de la lista.");
  }
  if (body.legalAccepted !== true) {
    return bad(res, 400, "Para continuar, acepta las condiciones de venta y la política de privacidad.");
  }
  // El precio lo calcula el servidor. Nunca se usa amount/price del cliente.
  const stylesCost = styleCents(styles);
  const extras = extraSizes(sizes);
  const cents = priceCents(styles, sizes);
  const name = String(body.name || "").slice(0, 40);
  const cityName = String(city.name || city.display || "").slice(0, 80);
  const display = String(city.display || city.name || "").slice(0, 80);
  const tz = String(city.timezone || "Europe/Madrid").slice(0, 80);

  try {
    const stripe = new Stripe(key);
    const origin = appOrigin(req);
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      locale: "es",
      success_url: `${origin}/gracias.html?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?pago=cancelado`,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: stylesCost,
            product_data: {
              name: "Lámina tipográfica en PDF — El día que naciste",
              description: describeOrder(styles, sizes)
            }
          }
        },
        ...extras.map((size) => ({
          quantity: 1,
          price_data: {
            currency: "eur",
            unit_amount: SIZE_UPSELL_CENTS,
            product_data: {
              name: `Lámina extra ${SIZE_MM[size].label}`,
              description: "Una lámina más en este formato. El primer tamaño de la lista va incluido."
            }
          }
        }))
      ],
      metadata: {
        date,
        name,
        city: cityName,
        display,
        lat: String(lat),
        lon: String(lon),
        tz,
        styles: styles.join(","),
        sizes: sizes.join(","),
        size: sizes[0],
        product: "pdf-digital",
        amount_cents: String(cents),
        // Constancia de la aceptación de condiciones y de la renuncia al desistimiento (art. 103.m TRLGDCU).
        legal_accepted_at: new Date().toISOString()
      }
    });
    res.status(200).json({ url: session.url, id: session.id, amount: cents });
  } catch (err) {
    console.error("checkout", err);
    bad(res, 500, "No se ha podido abrir el pago. Inténtalo de nuevo en unos minutos.");
  }
};
