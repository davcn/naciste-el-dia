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

function normalizeSizes(sizes) {
  if (sizes == null || sizes === "") return [];
  if (typeof sizes === "string") {
    sizes = sizes.split(/[,\s]+/).filter(Boolean);
  }
  if (!Array.isArray(sizes)) sizes = [sizes];
  return sizes;
}

function uniqueSizes(sizes) {
  const set = new Set(normalizeSizes(sizes).filter((s) => SIZES.includes(s)));
  return SIZES.filter((s) => set.has(s));
}

function includedSize(sizes) {
  return uniqueSizes(sizes)[0] || null;
}

function extraSizes(sizes) {
  return uniqueSizes(sizes).slice(1);
}

function styleCents(styles) {
  const list = uniqueStyles(styles);
  if (!list.length) return null;
  if (list.length >= 4) return PACK4_CENTS;
  return BASE_CENTS + EXTRA_STYLE_CENTS * (list.length - 1);
}

function sizeUpsellCents(sizes) {
  const list = uniqueSizes(sizes);
  if (!list.length) return null;
  return SIZE_UPSELL_CENTS * (list.length - 1);
}

function priceCents(styles, sizes) {
  const stylesCost = styleCents(styles);
  const sizeCost = sizeUpsellCents(sizes);
  if (stylesCost == null || sizeCost == null) return null;
  return stylesCost + sizeCost;
}

function formatEurFromCents(cents) {
  return (cents / 100).toLocaleString("es-ES", {
    style: "currency",
    currency: "EUR"
  });
}

function pageCount(styles, sizes) {
  return uniqueStyles(styles).length * uniqueSizes(sizes).length;
}

function describeOrder(styles, sizes) {
  const list = uniqueStyles(styles);
  const sizeList = uniqueSizes(sizes);
  const styleNames = list.map((s) => STYLE_LABEL[s]).join(", ");
  const sizeNames = sizeList.map((s) => SIZE_MM[s].label).join(", ");
  const pages = list.length * sizeList.length;
  const pageWord = pages === 1 ? "1 página" : `${pages} páginas`;
  return `PDF digital · ${styleNames} · ${sizeNames} (${pageWord})`;
}

function priceLabel(styles, sizes) {
  const list = uniqueStyles(styles);
  const sizeList = uniqueSizes(sizes);
  const cents = priceCents(list, sizeList);
  if (cents == null) return "";
  return `${describeOrder(list, sizeList)} · ${formatEurFromCents(cents)}`;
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
  uniqueSizes,
  includedSize,
  extraSizes,
  styleCents,
  sizeUpsellCents,
  priceCents,
  formatEurFromCents,
  priceLabel,
  describeOrder,
  pageCount
};
