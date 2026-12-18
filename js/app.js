[... earlier output omitted: 983 lines, 36695 characters dropped from the start ...]
  });
  if (blob) return blob;
  const res = await fetch(canvas.toDataURL("image/jpeg", quality));
  return res.blob();
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.download = filename;
  link.href = url;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

async function shareStoryImage(canvas, filename) {
  const blob = await canvasToJpegBlob(canvas, 0.95);
  const file = new File([blob], filename, { type: "image/jpeg" });
  const data = {
    files: [file],
    title: "El día que naciste",
    text: "Mi lámina tipográfica"
  };
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] }) && typeof navigator.share === "function") {
      await navigator.share(data);
      return "share";
    }
  } catch (err) {
    if (err && err.name === "AbortError") return "cancelled";
  }
  downloadBlob(blob, filename);
  return "download";
}

function setBusy(on, message) {
  state.busy = on;
  document.getElementById("poster").classList.toggle("loading", on);
  document.querySelectorAll(".sticky-buy button, #btnZoom").forEach((b) => { b.disabled = on; });
  setActionStatus(message || "");
}

let statusTimer = null;
function setActionStatus(message, autoHide) {
  const el = document.getElementById("actionStatus");
  if (!el) return;
  clearTimeout(statusTimer);
  el.textContent = message;
  if (autoHide) statusTimer = setTimeout(() => { el.textContent = ""; }, 6000);
}

async function buildStoryCanvas() {
  await posterFontsReady();
  const canvas = await capturePosterPage();
  const storyCanvas = document.createElement("canvas");
  storyCanvas.width = 1080;
  storyCanvas.height = 1920;
  const ctx = storyCanvas.getContext("2d");
  ctx.fillStyle = posterBackground();
  ctx.fillRect(0, 0, 1080, 1920);
  const scale = Math.min(1000 / canvas.width, 1600 / canvas.height);
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  ctx.drawImage(canvas, (1080 - w) / 2, (1920 - h) / 2 - 40, w, h);
  ctx.fillStyle = state.style === "noche" ? "#f3e6cc" : "#1D1A16";
  ctx.font = '600 30px "DM Sans", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("Descubre el tuyo en eldiaquenaciste.es", 540, 1850);
  return storyCanvas;
}

/* La lámina en pantalla nunca se altera: se captura, se restaura y solo después se abre el diálogo de compartir. */
async function shareStory() {
  if (state.busy || !(await ensureCity())) return;
  let storyCanvas = null;
  setBusy(true, "Preparando la imagen…");
  try {
    await loadScriptOnce(LIBS.html2canvas);
    await generatePoster();
    storyCanvas = await buildStoryCanvas();
  } catch (error) {
    console.error("Story generation failed:", error);
  } finally {
    document.documentElement.classList.remove("capturing-poster");
    setBusy(false);
    scalePosterToStage();
  }
  if (!storyCanvas) {
    setActionStatus("No se ha podido preparar la imagen. Comprueba tu conexión y vuelve a intentarlo.", true);
    return;
  }
  try {
    const result = await shareStoryImage(storyCanvas, "mi-dia-story.jpg");
    if (result === "download") setActionStatus("Imagen descargada. Ya puedes subirla a tus historias.", true);
  } catch (error) {
    console.error("Share failed:", error);
    setActionStatus("No se ha podido compartir la imagen. Vuelve a intentarlo.", true);
  }
}

function selectedFormSizes() {
  return ALL_SIZES.filter((s) => state.sizes.includes(s));
}

function checkoutPriceCents(styles, sizes) {
  const list = ALL_STYLES.filter((s) => styles.includes(s));
  const sizeList = ALL_SIZES.filter((s) => (sizes || []).includes(s));
  if (!list.length || !sizeList.length) return 0;
  const stylesCost = list.length >= 4 ? PRICE.pack4 : PRICE.base + PRICE.extra * (list.length - 1);
  const sizeCost = PRICE.sizeExtra * (sizeList.length - 1);
  return stylesCost + sizeCost;
}

function formatPrice(cents) {
  return (cents / 100).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
}

function selectedBuyStyles() {
  return [...document.querySelectorAll('input[name="buyStyle"]:checked')].map((el) => el.value);
}

function selectedBuySizes() {
  const checked = [...document.querySelectorAll('input[name="buySize"]:checked')].map((el) => el.value);
  const list = ALL_SIZES.filter((s) => checked.includes(s));
  return list.length ? list : selectedFormSizes();
}

function syncSizeChipLabels() {
  const sizes = selectedFormSizes();
  const included = sizes[0];
  document.querySelectorAll(".size-opt").forEach((opt) => {
    const input = opt.querySelector("input");
    const on = sizes.includes(input.value);
    input.checked = on;
    opt.querySelector(".size-extra").textContent = on && input.value === included ? "Incluido" : "+1 €";
  });
  const total = formatPrice(checkoutPriceCents([state.style], sizes));
  document.getElementById("sizeSummaryCount").textContent = sizes.length === 1 ? "1 lámina" : `${sizes.length} láminas`;
  document.getElementById("sizeSummaryDetail").textContent = sizes
    .map((s, i) => `${SIZE_CM[s].label} ${i === 0 ? "incluido" : "+1 €"}`)
    .join(" · ");
  document.getElementById("sizeSummaryTotal").textContent = total;
}

function syncCheckoutSizeLabels() {
  const sizes = selectedBuySizes();
  const included = sizes[0];
  document.querySelectorAll("[data-size-check-label]").forEach((el) => {
    const size = el.getAttribute("data-size-check-label");
    const label = SIZE_CM[size].label.replace(" cm", "");
    const on = sizes.includes(size);
    el.textContent = on && size === included ? `${label} · incluido` : `${label} · +1 €`;
  });
}

function updateCheckoutTotal() {
  const styles = selectedBuyStyles();
  const sizes = selectedBuySizes();
  const cents = checkoutPriceCents(styles, sizes);
  const el = document.getElementById("checkoutTotal");
  if (el) el.textContent = cents ? formatPrice(cents) : "Elige un estilo y un tamaño";
  const sum = document.getElementById("checkoutSummary");
  if (sum) {
    if (!styles.length || !sizes.length) {
      sum.textContent = "Elige al menos un estilo y un tamaño.";
    } else {
      const pages = styles.length * sizes.length;
      const styleWord = styles.length === 1 ? "1 estilo" : `${styles.length} estilos`;
      const sizeWord = sizes.length === 1 ? "1 lámina" : `${sizes.length} láminas`;
      const pageWord = pages === 1 ? "1 página" : `${pages} páginas`;
      const names = sizes.map((s) => SIZE_CM[s].label).join(", ");
      sum.textContent = `${styleWord} · ${sizeWord} (${names}) · ${pageWord}`;
    }
  }
  const sizeSum = document.getElementById("checkoutSizeSummary");
  if (sizeSum) {
    if (sizes.length <= 1) {
      sizeSum.textContent = sizes[0] ? `${SIZE_CM[sizes[0]].label} va incluido.` : "";
    } else {
      sizeSum.textContent = `${SIZE_CM[sizes[0]].label} va incluido. Cada tamaño más suma 1,00 € y otra lámina.`;
    }
  }
  syncCheckoutSizeLabels();
}

function updateFormPrice() {
  const text = formatPrice(checkoutPriceCents([state.style], selectedFormSizes()));
  document.querySelectorAll("#stickyPrice").forEach((el) => {
    el.textContent = text;
  });
  syncSizeChipLabels();
}

async function openCheckout() {
  if (state.busy || !(await ensureCity())) return;
  const modal = document.getElementById("checkoutModal");
  document.querySelectorAll('input[name="buyStyle"]').forEach((el) => {
    el.checked = el.value === state.style;
  });
  const current = selectedFormSizes();
  document.querySelectorAll('input[name="buySize"]').forEach((el) => {
    el.checked = current.includes(el.value);
  });
  document.getElementById("checkoutError").textContent = "";
  setLegalError(false);
  document.getElementById("btnCheckout").disabled = false;
  updateCheckoutTotal();
  openDialog(modal);
}

function closeCheckout() {
  closeDialog(document.getElementById("checkoutModal"));
}

/* ——— Diálogos ———
   <dialog>.showModal() deja inerte el resto de la página y cierra con Escape.
   Aquí se añade el ciclo de Tab, el foco inicial y su devolución al cerrar. */
const dialogOpeners = new WeakMap();

function openDialog(dialog) {
  if (dialog.open) return;
  dialogOpeners.set(dialog, document.activeElement);
  dialog.showModal();
  document.documentElement.classList.add("dialog-open");
  const first = dialog.querySelector("[data-autofocus]");
  if (first) first.focus({ preventScroll: true });
}

function closeDialog(dialog) {
  if (dialog.open) dialog.close();
}

function bindDialog(dialog) {
  dialog.addEventListener("close", () => {
    document.documentElement.classList.remove("dialog-open");
    const opener = dialogOpeners.get(dialog);
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  });
  dialog.addEventListener("click", (ev) => {
    if (ev.target === dialog || ev.target.closest("[data-close]")) closeDialog(dialog);
  });
  dialog.addEventListener("keydown", (ev) => {
    if (ev.key !== "Tab") return;
    const items = [...dialog.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]')]
      .filter((el) => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (ev.shiftKey && document.activeElement === first) {
      ev.preventDefault();
      last.focus();
    } else if (!ev.shiftKey && document.activeElement === last) {
      ev.preventDefault();
      first.focus();
    }
  });
}

/* ——— Ampliar lámina ——— */
const ZOOM_STEPS = [0.45, 0.65, 0.85, 1.1, 1.5, 2, 2.6];
let zoomIndex = 3;

function applyZoom(index, keepCenter) {
  const view = document.getElementById("zoomView");
  const sheet = document.getElementById("zoomSheet");
  const copy = sheet.firstElementChild;
  if (!copy) return;
  const cx = (view.scrollLeft + view.clientWidth / 2) / (view.scrollWidth || 1);
  const cy = (view.scrollTop + view.clientHeight / 2) / (view.scrollHeight || 1);
  zoomIndex = Math.max(0, Math.min(ZOOM_STEPS.length - 1, index));
  const s = ZOOM_STEPS[zoomIndex];
  copy.style.transform = `scale(${s})`;
  sheet.style.width = `${copy.offsetWidth * s}px`;
  sheet.style.height = `${copy.offsetHeight * s}px`;
  document.getElementById("zoomOut").disabled = zoomIndex === 0;
  document.getElementById("zoomIn").disabled = zoomIndex === ZOOM_STEPS.length - 1;
  document.getElementById("zoomLevel").textContent = `${Math.round(s * 100)} %`;
  if (keepCenter) {
    view.scrollLeft = cx * view.scrollWidth - view.clientWidth / 2;
    view.scrollTop = cy * view.scrollHeight - view.clientHeight / 2;
  }
}

function openZoom() {
  if (state.busy) return;
  const sheet = document.getElementById("zoomSheet");
  const copy = document.getElementById("poster").cloneNode(true);
  copy.style.transformOrigin = "top left";
  sheet.replaceChildren(copy);
  openDialog(document.getElementById("zoomModal"));
  applyZoom(3);
  const view = document.getElementById("zoomView");
  view.scrollTo(0, 0);
}

function setLegalError(on) {
  const box = document.getElementById("acceptLegal");
  const msg = document.getElementById("legalError");
  box.setAttribute("aria-invalid", String(on));
  box.closest(".legal-check").classList.toggle("has-error", on);
  msg.textContent = on ? "Marca esta casilla para poder continuar al pago." : "";
}

function selectPack() {
  document.querySelectorAll('input[name="buyStyle"]').forEach((el) => { el.checked = true; });
  updateCheckoutTotal();
}

async function startCheckout() {
  const err = document.getElementById("checkoutError");
  const btn = document.getElementById("btnCheckout");
  err.textContent = "";
  const dateInput = document.getElementById("birthdate").value;
  const styles = selectedBuyStyles();
  const sizes = selectedBuySizes();
  if (!dateInput) { err.textContent = "Elige una fecha."; return; }
  if (!styles.length) { err.textContent = "Elige al menos un estilo."; return; }
  if (!sizes.length) { err.textContent = "Elige al menos un tamaño."; return; }
  if (!state.city || state.city.lat == null) {
    err.textContent = "Elige una ciudad de la lista.";
    return;
  }
  const legal = document.getElementById("acceptLegal");
  if (!legal.checked) {
    setLegalError(true);
    legal.focus();
    return;
  }
  saveForm();
  btn.disabled = true;
  btn.textContent = "Abriendo el pago…";
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: dateInput,
        name: (document.getElementById("personName").value || "").trim(),
        city: state.city,
        styles,
        sizes,
        legalAccepted: true
      })
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      window.location.href = data.url;
      return;
    }
    err.textContent = data.error || "No se ha podido abrir el pago. Inténtalo de nuevo en unos minutos.";
  } catch (error) {
    console.error("checkout", error);
    err.textContent = "No hay conexión con el servidor. Comprueba tu internet y vuelve a intentarlo.";
  }
  resetCheckoutButton();
}

function resetCheckoutButton() {
  const btn = document.getElementById("btnCheckout");
  btn.disabled = false;
  btn.textContent = "Continuar al pago";
}

function stampWatermark(srcCanvas) {
  const canvas = document.createElement("canvas");
  canvas.width = srcCanvas.width;
  canvas.height = srcCanvas.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(srcCanvas, 0, 0);
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(-Math.PI / 5);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const night = state.style === "noche";
  ctx.fillStyle = night ? "rgba(243, 230, 204, 0.18)" : "rgba(22, 20, 16, 0.16)";
  ctx.font = `700 ${Math.round(canvas.width * 0.09)}px "DM Sans", sans-serif`;
  const stepY = Math.round(canvas.height * 0.18);
  for (let y = -canvas.height; y <= canvas.height; y += stepY) {
    ctx.fillText("VISTA PREVIA", 0, y);
  }
  ctx.restore();
  ctx.fillStyle = night ? "rgba(12, 10, 7, 0.72)" : "rgba(22, 20, 16, 0.78)";
  const bar = Math.round(canvas.height * 0.06);
  ctx.fillRect(0, canvas.height - bar, canvas.width, bar);
  ctx.fillStyle = "#f3e6cc";
  ctx.font = `600 ${Math.round(bar * 0.38)}px "DM Sans", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("PDF de muestra · la lámina sin marca se entrega tras la compra", canvas.width / 2, canvas.height - bar / 2);
  return canvas;
}

function normalizeCaptureCanvas(canvas, cssW, cssH, scale) {
  const expectedW = Math.round(cssW * scale);
  const expectedH = Math.round(cssH * scale);
  if (canvas.width === expectedW && canvas.height === expectedH) return canvas;
  const out = document.createElement("canvas");
  out.width = expectedW;
  out.height = expectedH;
  const ctx = out.getContext("2d");
  const ratioX = canvas.width / expectedW;
  const ratioY = canvas.height / expectedH;
  if (ratioX >= 1.6 && ratioY >= 1.6 && Math.abs(ratioX - ratioY) < 0.2) {
    ctx.drawImage(canvas, 0, 0, expectedW, expectedH, 0, 0, expectedW, expectedH);
    return out;
  }
  ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, expectedW, expectedH);
  return out;
}

async function capturePosterPage() {
  const poster = document.getElementById("poster");
  document.documentElement.classList.add("capturing-poster");
  unscalePosterForCapture();
  await posterFontsReady();
  await new Promise((r) => setTimeout(r, 80));
  unscalePosterForCapture();
  const w = poster.offsetWidth;
  const h = poster.offsetHeight;
  const scale = 3;
  try {
    const canvas = await html2canvas(poster, {
      scale,
      backgroundColor: posterBackground(),
      useCORS: true,
      onclone: unscaleClonedPoster
    });
    return normalizeCaptureCanvas(canvas, w, h, scale);
  } finally {
    document.documentElement.classList.remove("capturing-poster");
  }
}

async function downloadPDF() {
  if (state.busy || !(await ensureCity())) return;
  const sizes = selectedFormSizes();
  const previous = state.size;
  let failed = false;
  setBusy(true, "Preparando la vista previa…");
  try {
    await Promise.all([loadScriptOnce(LIBS.html2canvas), loadScriptOnce(LIBS.jspdf)]);
    const { jsPDF } = window.jspdf;
    let pdf = null;
    for (const sizeKey of sizes) {
      state.size = sizeKey;
      await generatePoster();
      const marked = stampWatermark(await capturePosterPage());
      const size = SIZE_CM[sizeKey];
      if (!pdf) {
        pdf = new jsPDF({ orientation: "portrait", unit: "cm", format: [size.w, size.h] });
      } else {
        pdf.addPage([size.w, size.h], "portrait");
      }
      pdf.addImage(marked.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, size.w, size.h);
    }
    const dateInput = document.getElementById("birthdate").value;
    const city = (state.city.display || "ciudad").toLowerCase().replace(/\s+/g, "-");
    pdf.save(`vista-previa-${dateInput}-${city}-${state.style}-${sizes.join("-")}.pdf`);
  } catch (error) {
    console.error("PDF generation failed:", error);
    failed = true;
  } finally {
    document.documentElement.classList.remove("capturing-poster");
    state.size = previous;
    await generatePoster();
    setBusy(false);
    scalePosterToStage();
  }
  setActionStatus(failed
    ? "No se ha podido generar la vista previa. Comprueba tu conexión y vuelve a intentarlo."
    : "Vista previa descargada.", true);
}

function applyPrintQuery() {
  const q = new URLSearchParams(location.search);
  if (q.get("print") !== "1") return false;
  document.documentElement.classList.add("print-mode");
  const date = q.get("date") || "";
  const name = q.get("name") || "";
  const city = q.get("city") || "";
  const display = q.get("display") || city;
  const lat = parseFloat(q.get("lat"));
  const lon = parseFloat(q.get("lon"));
  const tz = q.get("tz") || "Europe/Madrid";
  const style = ALL_STYLES.includes(q.get("style")) ? q.get("style") : "lamina";
  const size = SIZE_CM[q.get("size")] ? q.get("size") : "40x50";
  document.getElementById("birthdate").value = date;
  document.getElementById("personName").value = name;
  document.getElementById("cityInput").value = display;
  state.city = {
    name: city || display,
    display,
    lat: Number.isFinite(lat) ? lat : null,
    lon: Number.isFinite(lon) ? lon : null,
    timezone: tz
  };
  state.style = style;
  state.size = size;
  state.sizes = [size];
  document.documentElement.classList.add(`size-${size}`);
  const mm = { "40x50": [400, 500], "13x18": [130, 180], "30x40": [300, 400], "50x70": [500, 700] }[size];
  const pageStyle = document.createElement("style");
  pageStyle.textContent = `@page { size: ${mm[0]}mm ${mm[1]}mm; margin: 0; }`;
  document.head.appendChild(pageStyle);
  return true;
}


const DATE_MIN_YEAR = 1900;

function todayLocalParts() {
  const t = new Date();
  return { y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() };
}

function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function maxValidDateParts(year, month) {
  const today = todayLocalParts();
  let maxMonth = 12;
  let maxDay = daysInMonth(year, month);
  if (year > today.y) return { maxMonth: 0, maxDay: 0 };
  if (year === today.y) {
    maxMonth = today.m;
    if (month > today.m) maxDay = 0;
    else if (month === today.m) maxDay = today.d;
  }
  return { maxMonth, maxDay };
}

function isValidBirthISO(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return false;
  const [y, m, d] = iso.split("-").map(Number);
  if (y < DATE_MIN_YEAR) return false;
  if (m < 1 || m > 12 || d < 1) return false;
  if (d > daysInMonth(y, m)) return false;
  const today = todayLocalParts();
  if (y > today.y) return false;
  if (y === today.y && m > today.m) return false;
  if (y === today.y && m === today.m && d > today.d) return false;
  return true;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function writeBirthdateHidden(y, m, d) {
  const hidden = document.getElementById("birthdate");
  if (!hidden) return;
  if (!y || !m || !d) {
    hidden.value = "";
    return;
  }
  const iso = `${y}-${pad2(m)}-${pad2(d)}`;
  hidden.value = isValidBirthISO(iso) ? iso : "";
}

/* La fecha se puede elegir en el héroe y en el creador: los dos juegos de selectores van sincronizados. */
const DATE_GROUPS = [
  { day: "birthDay", month: "birthMonth", year: "birthYear" },
  { day: "heroDay", month: "heroMonth", year: "heroYear" }
].map((g) => ({
  get day() { return document.getElementById(g.day); },
  get month() { return document.getElementById(g.month); },
  get year() { return document.getElementById(g.year); }
}));

function fillSelect(sel, values, label, selected) {
  sel.replaceChildren(...values.map((v) => new Option(label(v), String(v))));
  sel.value = String(selected);
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

// Ajusta mes y día a lo que existe (29 de febrero, fechas futuras) y lo refleja en los dos juegos.
function setBirthdate(y, m, d) {
  const { maxMonth } = maxValidDateParts(y, 1);
  const month = Math.min(m, maxMonth);
  const { maxDay } = maxValidDateParts(y, month);
  const day = Math.min(d, maxDay);
  const thisYear = todayLocalParts().y;
  DATE_GROUPS.forEach((g) => {
    fillSelect(g.year, range(DATE_MIN_YEAR, thisYear).reverse(), String, y);
    fillSelect(g.month, range(1, maxMonth), (v) => months[v - 1], month);
    fillSelect(g.day, range(1, maxDay), String, day);
  });
  writeBirthdateHidden(y, month, day);
}

function initBirthdateParts() {
  const value = document.getElementById("birthdate").value;
  const iso = isValidBirthISO(value) ? value : "1985-03-15";
  setBirthdate(...iso.split("-").map(Number));
  DATE_GROUPS.forEach((g) => {
    [g.day, g.month, g.year].forEach((sel) => {
      sel.addEventListener("change", () => {
        setBirthdate(Number(g.year.value), Number(g.month.value), Number(g.day.value));
        formChanged();
      });
    });
  });
}

let posterRefreshTimer = null;
function schedulePosterRefresh() {
  clearTimeout(posterRefreshTimer);
  posterRefreshTimer = setTimeout(() => {
    if (state.busy || isPosterLockedSize()) return;
    generatePoster();
  }, 280);
}

function formChanged() {
  saveForm();
  schedulePosterRefresh();
}

/* ——— Datos del formulario en sessionStorage (para volver desde Stripe sin perderlos) ——— */
const FORM_KEY = "eldiaquenaciste:formulario";

function saveForm() {
  try {
    sessionStorage.setItem(FORM_KEY, JSON.stringify({
      name: document.getElementById("personName").value,
      date: document.getElementById("birthdate").value,
      city: state.city && state.city.lat != null ? state.city : null,
      style: state.style,
      size: state.size,
      sizes: state.sizes
    }));
  } catch (e) { /* almacenamiento bloqueado: el formulario sigue funcionando */ }
}

function restoreForm() {
  let saved = null;
  try {
    saved = JSON.parse(sessionStorage.getItem(FORM_KEY) || "null");
  } catch (e) { /* datos ilegibles: se empieza de cero */ }
  if (!saved || typeof saved !== "object") return;
  if (typeof saved.name === "string") document.getElementById("personName").value = saved.name.slice(0, 40);
  if (isValidBirthISO(saved.date)) document.getElementById("birthdate").value = saved.date;
  if (saved.city && Number.isFinite(saved.city.lat) && Number.isFinite(saved.city.lon)) state.city = saved.city;
  if (ALL_STYLES.includes(saved.style)) state.style = saved.style;
  const sizes = Array.isArray(saved.sizes) ? ALL_SIZES.filter((x) => saved.sizes.includes(x)) : [];
  if (sizes.length) {
    state.sizes = sizes;
    state.size = sizes.includes(saved.size) ? saved.size : sizes[0];
  }
}

/* ——— Ciudad ———
   El mismo buscador en el héroe y en el creador, sobre un único state.city. */
const CITY_FIELDS = [
  { input: "cityInput", list: "citySuggest", status: "cityStatus" },
  { input: "heroCity", list: "heroCitySuggest", status: "heroCityStatus" }
];

function cityPlace() {
  return [state.city.name, state.city.admin !== state.city.name && state.city.admin, state.city.country].filter(Boolean).join(", ");
}

function setCityStatus(message, isError) {
  CITY_FIELDS.forEach((f) => {
    const el = document.getElementById(f.status);
    el.textContent = message;
    el.classList.toggle("is-error", !!isError);
    document.getElementById(f.input).setAttribute("aria-invalid", String(!!isError));
  });
}

function closeCityLists() {
  CITY_FIELDS.forEach((f) => {
    document.getElementById(f.list).hidden = true;
    const input = document.getElementById(f.input);
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  });
}

function pickCity(r) {
  citySearch += 1;
  state.city = {
    name: r.name,
    display: r.name,
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone || "Europe/Madrid",
    admin: r.admin1 || "",
    country: r.country || ""
  };
  CITY_FIELDS.forEach((f) => { document.getElementById(f.input).value = r.name; });
  setCityStatus(formatPlace(r));
  closeCityLists();
  formChanged();
}

// Cada búsqueda invalida las anteriores, para que una respuesta lenta no pise a la última.
let citySearch = 0;
async function searchCity(q) {
  const id = ++citySearch;
  setCityStatus("Buscando…");
  try {
    const results = await geocode(q);
    if (id !== citySearch) return null;
    if (!results.length) {
      setCityStatus(`No encontramos «${q}». Revisa cómo está escrito o prueba con la localidad más cercana.`, true);
    }
    return results;
  } catch (e) {
    if (id === citySearch) {
      setCityStatus("Ahora mismo no podemos buscar ciudades. Comprueba tu conexión y vuelve a intentarlo.", true);
    }
    return null;
  }
}

// Si el texto escrito aún no es una ciudad de la lista, se toma el primer resultado.
async function resolveCity(q) {
  if (state.city.lat != null) return true;
  if (q.length < 2) {
    setCityStatus("Escribe la ciudad de nacimiento.", true);
    return false;
  }
  const results = await searchCity(q);
  if (state.city.lat != null) return true;
  if (!results || !results.length) return false;
  pickCity(results[0]);
  return true;
}

async function ensureCity(inputId = "cityInput") {
  const input = document.getElementById(inputId);
  if (await resolveCity(input.value.trim())) return true;
  input.focus({ preventScroll: true });
  input.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "center" });
  return false;
}

function bindCityField(field) {
  const input = document.getElementById(field.input);
  const list = document.getElementById(field.list);
  let timer = null;
  let active = -1;

  const setActive = (i) => {
    const items = [...list.children];
    active = items.length ? (i + items.length) % items.length : -1;
    items.forEach((li, n) => li.setAttribute("aria-selected", String(n === active)));
    if (active >= 0) {
      input.setAttribute("aria-activedescendant", items[active].id);
      items[active].scrollIntoView({ block: "nearest" });
    }
  };

  input.addEventListener("input", () => {
    CITY_FIELDS.forEach((f) => {
      if (f !== field) document.getElementById(f.input).value = input.value;
    });
    state.city = { ...state.city, lat: null, lon: null, name: input.value };
    citySearch += 1;
    closeCityLists();
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) {
      setCityStatus("Escribe al menos dos letras.");
      return;
    }
    setCityStatus("Buscando…");
    timer = setTimeout(async () => {
      const results = await searchCity(q);
      if (!results || !results.length || document.activeElement !== input) return;
      setCityStatus("Elige tu ciudad en la lista.");
      list.replaceChildren(...results.map((r, i) => {
        const li = document.createElement("li");
        li.id = `${field.list}-${i}`;
        li.textContent = formatPlace(r);
        li.setAttribute("role", "option");
        li.addEventListener("mousedown", (ev) => { ev.preventDefault(); pickCity(r); });
        li.addEventListener("pick", () => pickCity(r));
        return li;
      }));
      list.hidden = false;
      input.setAttribute("aria-expanded", "true");
      setActive(0);
    }, 280);
  });

  input.addEventListener("keydown", (ev) => {
    if (list.hidden) return;
    if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      ev.preventDefault();
      setActive(active + (ev.key === "ArrowDown" ? 1 : -1));
    } else if (ev.key === "Enter" && active >= 0) {
      ev.preventDefault();
      list.children[active].dispatchEvent(new Event("pick"));
    } else if (ev.key === "Escape") {
      closeCityLists();
    }
  });

  input.addEventListener("blur", () => {
    clearTimeout(timer);
    closeCityLists();
    if (state.city.lat == null && input.value.trim().length >= 2) resolveCity(input.value.trim());
  });
}

/* ——— Estilos y tamaños ——— */
const HERO_CAPTION = "Elche · 15 de marzo de 1985";

function syncStyleButtons() {
  document.querySelectorAll("[data-style]").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.style === state.style));
  });
  const img = document.getElementById("heroPoster");
  const src = `img/hero-${state.style}.webp`;
  if (img && img.getAttribute("src") !== src) {
    img.src = src;
    img.alt = `Lámina de ejemplo en estilo ${STYLE_NAMES[state.style]}: ${HERO_CAPTION}`;
    if (!reducedMotion() && img.animate) img.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 240, easing: "ease-out" });
  }
}

function setStyle(style) {
  if (state.busy || !ALL_STYLES.includes(style)) return;
  state.style = style;
  syncStyleButtons();
  updateFormPrice();
  saveForm();
  generatePoster();
}

function bindPickers() {
  document.querySelectorAll("button[data-style]").forEach((btn) => {
    btn.addEventListener("click", () => setStyle(btn.dataset.style));
  });
  document.querySelectorAll("a[data-pick-style]").forEach((a) => {
    a.addEventListener("click", () => setStyle(a.dataset.pickStyle));
  });
  const hint = document.getElementById("sizeHint");
  document.querySelectorAll('input[name="formSize"]').forEach((input) => {
    input.addEventListener("change", () => {
      hint.textContent = "";
      if (state.busy) { syncSizeChipLabels(); return; }
      const key = input.value;
      if (input.checked) {
        state.sizes = ALL_SIZES.filter((s) => s === key || state.sizes.includes(s));
        state.size = key;
      } else if (state.sizes.length === 1) {
        input.checked = true;
        hint.textContent = "Tu pedido necesita al menos un tamaño. Marca otro antes de quitar este.";
        return;
      } else {
        state.sizes = state.sizes.filter((s) => s !== key);
        if (!state.sizes.includes(state.size)) state.size = state.sizes[0];
      }
      updateFormPrice();
      saveForm();
      generatePoster();
    });
  });
  window.addEventListener("resize", scalePosterToStage);
}

function bindName() {
  const inputs = [document.getElementById("personName"), document.getElementById("heroName")];
  inputs[1].value = inputs[0].value;
  inputs.forEach((input) => {
    input.addEventListener("input", () => {
      inputs.forEach((other) => { if (other !== input) other.value = input.value; });
      formChanged();
    });
  });
}

function bindCheckout() {
  ["checkoutModal", "zoomModal"].forEach((id) => bindDialog(document.getElementById(id)));
  document.getElementById("btnShare").addEventListener("click", shareStory);
  document.getElementById("btnPreview").addEventListener("click", downloadPDF);
  document.getElementById("btnBuy").addEventListener("click", openCheckout);
  document.getElementById("btnPack").addEventListener("click", selectPack);
  document.getElementById("btnCheckout").addEventListener("click", startCheckout);
  document.getElementById("btnZoom").addEventListener("click", openZoom);
  document.getElementById("posterScale").addEventListener("click", openZoom);
  document.getElementById("zoomIn").addEventListener("click", () => applyZoom(zoomIndex + 1, true));
  document.getElementById("zoomOut").addEventListener("click", () => applyZoom(zoomIndex - 1, true));
  document.getElementById("zoomModal").addEventListener("close", () => document.getElementById("zoomSheet").replaceChildren());
  document.getElementById("acceptLegal").addEventListener("change", (ev) => {
    if (ev.target.checked) setLegalError(false);
  });
  document.querySelectorAll('input[name="buyStyle"]').forEach((el) => {
    el.addEventListener("change", updateCheckoutTotal);
  });
  document.querySelectorAll('input[name="buySize"]').forEach((el) => {
    el.addEventListener("change", (ev) => {
      if (!document.querySelector('input[name="buySize"]:checked')) ev.target.checked = true;
      updateCheckoutTotal();
    });
  });
  // Al volver atrás desde Stripe el navegador puede restaurar la página con el botón desactivado.
  window.addEventListener("pageshow", (ev) => { if (ev.persisted) resetCheckoutButton(); });
}

function goToFormulario(focusField) {
  const form = document.getElementById("formulario");
  form.scrollIntoView({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  history.replaceState(null, "", "#formulario");
  const target = document.getElementById(focusField ? "personName" : "creatorTitle");
  // En táctil no se abre el teclado sobre la lámina.
  const el = window.matchMedia("(pointer: coarse)").matches ? document.getElementById("creatorTitle") : target;
  el.focus({ preventScroll: true });
}

/* La barra fija solo aparece en el creador (Compartir / Vista previa / Comprar) y,
   en móvil, como «Hazte la tuya» cuando ya no hay otro botón de crear a la vista. */
function bindStickyBar() {
  const sticky = document.getElementById("stickyCta");
  const buy = sticky.querySelector(".sticky-buy");
  const create = document.getElementById("stickyCreate");
  const narrow = window.matchMedia("(max-width: 899px)");
  let inForm = false;
  let pastHero = false;
  const ctas = new Set();
  const update = () => {
    const showCreate = !inForm && narrow.matches && pastHero && ctas.size === 0;
    buy.hidden = !inForm;
    create.hidden = inForm;
    sticky.classList.toggle("is-visible", inForm || showCreate);
    sticky.inert = !(inForm || showCreate);
  };
  new IntersectionObserver((entries) => {
    inForm = entries[entries.length - 1].isIntersecting;
    update();
  }, { rootMargin: "-25% 0px -35% 0px" }).observe(document.getElementById("formulario"));
  const ctaObserver = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) ctas.add(e.target);
      else ctas.delete(e.target);
      if (e.target.id === "heroSubmit") pastHero = !e.isIntersecting && e.boundingClientRect.top < 0;
    });
    update();
  });
  document.querySelectorAll("[data-cta]").forEach((el) => ctaObserver.observe(el));
  narrow.addEventListener("change", update);
  update();
}

function bindLanding() {
  document.querySelectorAll('a[href="#formulario"]').forEach((a) => {
    a.addEventListener("click", (ev) => { ev.preventDefault(); goToFormulario(true); });
  });
  document.getElementById("heroForm").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const btn = document.getElementById("heroSubmit");
    btn.disabled = true;
    const ok = await ensureCity("heroCity");
    btn.disabled = false;
    if (!ok) return;
    generatePoster();
    goToFormulario(false);
  });
  bindStickyBar();
  if (new URLSearchParams(location.search).get("pago") === "cancelado") {
    history.replaceState(null, "", location.pathname + "#formulario");
    document.getElementById("formulario").scrollIntoView({ block: "start" });
    document.getElementById("creatorNotice").textContent = "No se ha hecho ningún cargo. Tus datos siguen aquí por si quieres continuar.";
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const isPrint = applyPrintQuery();
  if (isPrint) {
    generatePoster();
    return;
  }
  restoreForm();
  initBirthdateParts();
  bindName();
  CITY_FIELDS.forEach((f) => {
    bindCityField(f);
    document.getElementById(f.input).value = state.city.display;
  });
  setCityStatus(cityPlace());
  bindPickers();
  bindCheckout();
  syncStyleButtons();
  updateFormPrice();
  updatePosterCaption();
  scalePosterToStage();
  bindLanding();
  // Los datos, el tiempo y las fuentes de la lámina se piden después del primer pintado.
  const start = () => generatePoster();
  if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 1500 });
  else setTimeout(start, 200);
});
