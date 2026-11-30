const STYLES = ["lamina", "editorial", "noche", "retro"];
const SIZES = ["40x50", "13x18", "30x40", "50x70"];

const SIZE_MM = {
  "40x50": { w: 400, h: 500, label: "40 × 50 cm" },
  "13x18": { w: 130, h: 180, label: "13 × 18 cm" },
  "30x40": { w: 300, h: 400, label: "30 × 40 cm" },
  "50x70": { w: 500, h: 700, label: "50 × 70 cm" }
};

const SIZE_PX = {
  "40x50": { w: 800, h: 1000 },
  "13x18": { w: 780, h: 1080 },
  "30x40": { w: 800, h: Math.round((800 * 40) / 30) },
  "50x70": { w: 800, h: Math.round((800 * 70) / 50) }
};

const STYLE_LABEL = {
  lamina: "Lámina",
  editorial: "Editorial",
  noche: "Noche",
  retro: "Retro"
};

const BASE_CENTS = 999;
const EXTRA_STYLE_CENTS = 100;
const PACK4_CENTS = 1199;
const SIZE_UPSELL_CENTS = 100;
const BASE_SIZE = "40x50";

function uniqueStyles(styles) {
  const set = new Set((styles || []).filter((s) => STYLES.includes(s)));
  return STYLES.filter((s) => set.has(s));
}

function styleCents(styles) {
  const list = uniqueStyles(styles);
  if (!list.length) return null;
  if (list.length >= 4) return PACK4_CENTS;
  return BASE_CENTS + EXTRA_STYLE_CENTS * (list.length - 1);
}

function sizeUpsellCents(size) {
  return size && size !== BASE_SIZE && SIZES.includes(size) ? SIZE_UPSELL_CENTS : 0;
}

function priceCents(styles, size) {
  const stylesCost = styleCents(styles);
  if (stylesCost == null) return null;
  return stylesCost + sizeUpsellCents(size);
}

function formatEurFromCents(cents) {
  return (cents / 100).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR"
  });
}

function priceLabel(styles, size) {
  const list = uniqueStyles(styles);
  const cents = priceCents(list, size);
  if (cents == null) return "";
  if (list.length >= 4) return `Pack 4 estilos ${formatEurFromCents(cents)}`;
  if (list.length === 1) return `1 estilo ${formatEurFromCents(cents)}`;
  return `${list.length} estilos ${formatEurFromCents(cents)}`;
}

function describeOrder(styles, size) {
  const list = uniqueStyles(styles);
  const sizeMeta = SIZE_MM[size] || SIZE_MM["40x50"];
  const styleNames = list.map((s) => STYLE_LABEL[s]).join(", ");
  return `PDF digital ${sizeMeta.label} · ${styleNames}`;
}

module.exports = {
  STYLES,
  SIZES,
  SIZE_MM,
  SIZE_PX,
  STYLE_LABEL,
  BASE_CENTS,
  EXTRA_STYLE_CENTS,
  PACK4_CENTS,
  SIZE_UPSELL_CENTS,
  BASE_SIZE,
  uniqueStyles,
  styleCents,
  sizeUpsellCents,
  priceCents,
  formatEurFromCents,
  priceLabel,
  describeOrder
};
