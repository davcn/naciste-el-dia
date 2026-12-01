const { put, head } = require("@vercel/blob");
const { PDFDocument } = require("pdf-lib");
const { SIZE_MM, SIZE_PX, uniqueStyles, uniqueSizes, describeOrder, priceCents, formatEurFromCents } = require("./pricing");
const { appOrigin } = require("./config");
const { blobPath, metaPath, sign, DEFAULT_TTL_SEC } = require("./token");

async function launchBrowser() {
  const chromiumMod = await import("@sparticuz/chromium");
  const chromium = chromiumMod.default || chromiumMod;
  const puppeteerMod = await import("puppeteer-core");
  const puppeteer = puppeteerMod.default || puppeteerMod;
  
  return puppeteer.launch({
    args: chromium.args,
    defaultViewport: { width: 800, height: 1000, deviceScaleFactor: 2 },
    executablePath: await chromium.executablePath(),
    headless: true
  });
}

function printUrl(origin, payload, style, size) {
  const q = new URLSearchParams({
    print: "1",
    date: payload.date,
    name: payload.name || "",
    city: payload.city || "",
    display: payload.display || payload.city || "",
    lat: String(payload.lat),
    lon: String(payload.lon),
    tz: payload.tz || "Europe/Madrid",
    style,
    size
  });
  return `${origin}/?${q.toString()}`;
}

async function renderOnePage(browser, url, sizeKey) {
  const px = SIZE_PX[sizeKey];
  const mm = SIZE_MM[sizeKey];
  const page = await browser.newPage();
  try {
    await page.setViewport({
      width: px.w,
      height: px.h,
      deviceScaleFactor: 2
    });
    const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    if (bypass) {
      await page.setExtraHTTPHeaders({ "x-vercel-protection-bypass": bypass });
    }
    await page.goto(url, { waitUntil: "networkidle0", timeout: 45000 });
    await page.waitForFunction(
      () => document.documentElement.dataset.posterReady === "1",
      { timeout: 45000 }
    );
    await new Promise((r) => setTimeout(r, 250));
    // Scale the 800px design poster to fill the physical page exactly.
    await page.evaluate((pageWmm) => {
      const poster = document.getElementById("poster");
      const pageWpx = (pageWmm * 96) / 25.4;
      const zoom = pageWpx / poster.offsetWidth;
      poster.style.zoom = String(zoom);
      document.body.style.margin = "0";
    }, mm.w);
    await new Promise((r) => setTimeout(r, 150));
    const pdf = await page.pdf({
      width: `${mm.w}mm`,
      height: `${mm.h}mm`,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: 0, right: 0, bottom: 0, left: 0 },
      pageRanges: "1"
    });
    return Buffer.from(pdf);
  } finally {
    await page.close().catch(() => {});
  }
}

async function renderOrderPdf(origin, payload) {
  const styles = uniqueStyles(payload.styles);
  const sizes = uniqueSizes(payload.sizes != null ? payload.sizes : payload.size);
  if (!styles.length) throw new Error("Sin estilos que renderizar.");
  if (!sizes.length) throw new Error("Sin tamaños que renderizar.");
  const browser = await launchBrowser();
  try {
    const pages = [];
    // Un PDF con páginas de distinto tamaño (pdf-lib conserva el MediaBox).
    // Agrupamos por tamaño para que las páginas del mismo formato vayan juntas.
    for (const size of sizes) {
      for (const style of styles) {
        pages.push(await renderOnePage(browser, printUrl(origin, payload, style, size), size));
      }
    }
    if (pages.length === 1) return pages[0];
    const merged = await PDFDocument.create();
    for (const buf of pages) {
      const doc = await PDFDocument.load(buf);
      const copied = await merged.copyPages(doc, doc.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    }
    return Buffer.from(await merged.save());
  } finally {
    await browser.close().catch(() => {});
  }
}

function payloadFromSession(session) {
  const m = session.metadata || {};
  return {
    date: m.date,
    name: m.name || "",
    city: m.city || "",
    display: m.display || m.city || "",
    lat: m.lat,
    lon: m.lon,
    tz: m.tz || "Europe/Madrid",
    styles: (m.styles || "").split(","),
    sizes: (m.sizes || m.size || "40x50").split(","),
    size: (m.sizes || m.size || "40x50").split(",")[0] || "40x50",
    email: (session.customer_details && session.customer_details.email) || session.customer_email || ""
  };
}

async function storePdf(sessionId, pdfBuffer, meta) {
  const pdf = await put(blobPath(sessionId), pdfBuffer, {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/pdf",
    allowOverwrite: true,
    cacheControlMaxAge: 0
  });
  const record = {
    ...meta,
    sessionId,
    blobUrl: pdf.url,
    pathname: pdf.pathname,
    createdAt: new Date().toISOString()
  };
  await put(metaPath(sessionId), JSON.stringify(record, null, 2), {
    access: "private",
    addRandomSuffix: false,
    contentType: "application/json",
    allowOverwrite: true,
    cacheControlMaxAge: 0
  });
  return record;
}

async function metaExists(sessionId) {
  try {
    await head(metaPath(sessionId), { access: "private" });
    return true;
  } catch (err) {
    return false;
  }
}

async function fulfillSession(session, req) {
  const sessionId = session.id;
  if (await metaExists(sessionId)) {
    return { skipped: true, sessionId };
  }
  const payload = payloadFromSession(session);
  const origin = appOrigin(req);
  const pdf = await renderOrderPdf(origin, payload);
  const styles = uniqueStyles(payload.styles);
  const sizes = uniqueSizes(payload.sizes != null ? payload.sizes : payload.size);
  const paid = Number(session.amount_total);
  const cents = Number.isFinite(paid) && paid > 0 ? paid : (priceCents(styles, sizes) || 0);
  const record = await storePdf(sessionId, pdf, {
    date: payload.date,
    name: payload.name,
    city: payload.display || payload.city,
    styles,
    sizes,
    size: sizes[0],
    pages: styles.length * sizes.length,
    email: payload.email,
    description: describeOrder(styles, sizes),
    amount: formatEurFromCents(cents)
  });
  const token = sign(sessionId, DEFAULT_TTL_SEC);
  const downloadUrl = `${origin}/api/download?token=${encodeURIComponent(token)}`;
  const emailResult = await maybeEmail(payload, downloadUrl, record);
  if (emailResult) {
    record.emailStatus = emailResult;
    await put(metaPath(sessionId), JSON.stringify(record, null, 2), {
      access: "private",
      addRandomSuffix: false,
      contentType: "application/json",
      allowOverwrite: true,
      cacheControlMaxAge: 0
    });
  }
  return { record, downloadUrl, emailResult };
}

async function maybeEmail(payload, downloadUrl, record) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    return { sent: false, reason: "missing_RESEND_API_KEY" };
  }
  if (!payload.email) {
    return { sent: false, reason: "no_customer_email" };
  }
  const from = process.env.RESEND_FROM;
  if (!from) {
    return { sent: false, reason: "missing_RESEND_FROM" };
  }
  try {
    const { Resend } = require("resend");
    const resend = new Resend(key);
    const { error } = await resend.emails.send({
      from,
      to: payload.email,
      subject: "Tu lámina «El día que naciste»",
      text:
        `Hola${payload.name ? ` ${payload.name}` : ""},\n\n` +
        `Ya está listo tu PDF digital (${record.description}, ${record.amount}).\n\n` +
        `Descárgalo aquí (el enlace caduca en 48 horas):\n${downloadUrl}\n\n` +
        `Si el enlace caduca, vuelve a la página de gracias con el mismo pago.\n`
    });
    if (error) return { sent: false, reason: error.message || "resend_error" };
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err.message || "resend_error" };
  }
}

module.exports = {
  renderOrderPdf,
  payloadFromSession,
  fulfillSession,
  metaExists,
  maybeEmail
};
