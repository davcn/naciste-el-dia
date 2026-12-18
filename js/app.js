const DATA = {
  salaries: [], los40: [], music_historic: [], population: [], entertainment: [],
  buying_power: [], tv_shows: [],
  cesta: null, news: [], birthdays: [], milestones: {}, world_population: []
};

const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const weekdays = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const SIZE_CM = {
  "40x50": { w: 40, h: 50, label: "40 × 50 cm" },
  "13x18": { w: 13, h: 18, label: "13 × 18 cm" },
  "30x40": { w: 30, h: 40, label: "30 × 40 cm" },
  "50x70": { w: 50, h: 70, label: "50 × 70 cm" }
};
const LONG_MONTHS = new Set(["septiembre", "noviembre", "diciembre"]);

const ALL_STYLES = ["lamina", "editorial", "noche", "retro"];
const STYLE_NAMES = { lamina: "Lámina", editorial: "Editorial", noche: "Noche", retro: "Retro" };
const ALL_SIZES = ["40x50", "13x18", "30x40", "50x70"];
const PRICE = { base: 999, extra: 100, pack4: 1199, sizeExtra: 100, baseSize: "40x50" };

const state = {
  style: "lamina",
  size: "40x50",
  sizes: ["40x50"],
  city: { name: "Elche", display: "Elche", lat: 38.26218, lon: -0.70107, timezone: "Europe/Madrid", admin: "Comunidad Valenciana", country: "España" },
  busy: false
};

/* ——— Recursos bajo demanda ——— */

const LIBS = {
  html2canvas: "https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js",
  jspdf: "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js"
};
const scriptPromises = new Map();

function loadScriptOnce(src) {
  if (!scriptPromises.has(src)) {
    scriptPromises.set(src, new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.onload = () => resolve();
      el.onerror = () => {
        scriptPromises.delete(src);
        el.remove();
        reject(new Error(`No se ha podido cargar ${src}`));
      };
      document.head.appendChild(el);
    }));
  }
  return scriptPromises.get(src);
}

/* Fuentes de cada estilo de lámina: se piden solo al necesitar ese estilo.
   `faces` son las variantes que usa poster.css, para esperarlas antes de capturar o imprimir. */
const STYLE_FONTS = {
  lamina: {
    css: "family=Cormorant+Garamond:ital,wght@0,500;1,400;1,500&family=Outfit:wght@400;500",
    faces: ['500 20px "Cormorant Garamond"', 'italic 400 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"', '400 20px "Outfit"', '500 20px "Outfit"']
  },
  editorial: {
    css: "family=Inter:wght@500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Playfair+Display:wght@400;700",
    faces: ['500 20px "Inter"', '600 20px "Inter"', '400 20px "Newsreader"', '500 20px "Newsreader"', 'italic 400 20px "Newsreader"', '400 20px "Playfair Display"', '700 20px "Playfair Display"']
  },
  noche: {
    css: "family=Cormorant+Garamond:ital,wght@0,500;1,400;1,500&family=Josefin+Sans:wght@400",
    faces: ['500 20px "Cormorant Garamond"', 'italic 400 20px "Cormorant Garamond"', 'italic 500 20px "Cormorant Garamond"', '400 20px "Josefin Sans"']
  },
  retro: {
    css: "family=Archivo:wght@500;600;700&family=Bebas+Neue&family=IBM+Plex+Mono:wght@400",
    faces: ['500 20px "Archivo"', '400 20px "Bebas Neue"', '700 20px "Bebas Neue"', '400 20px "IBM Plex Mono"']
  }
};
const FONT_SAMPLE = "Aáéíóúñ «0123456789» ° × · €";
const fontPromises = new Map();

function loadStyleFonts(style) {
  const spec = STYLE_FONTS[style];
  if (!spec) return Promise.resolve();
  if (!fontPromises.has(style)) {
    fontPromises.set(style, new Promise((resolve) => {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://fonts.googleapis.com/css2?${spec.css}&display=swap`;
      link.onload = () => {
        Promise.all(spec.faces.map((f) => document.fonts.load(f, FONT_SAMPLE).catch(() => []))).then(() => resolve());
      };
      // Sin fuentes la lámina sale con las de reserva; se podrá reintentar.
      link.onerror = () => { fontPromises.delete(style); link.remove(); resolve(); };
      document.head.appendChild(link);
    }));
  }
  return fontPromises.get(style);
}

async function posterFontsReady() {
  await loadStyleFonts(state.style);
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function parseLocalDate(dateStr) {
  if (!dateStr) return new Date(NaN);
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function isWarPeriod(dateStr) {
  const date = parseLocalDate(dateStr);
  return date >= parseLocalDate("1936-07-18") && date <= parseLocalDate("1939-04-01");
}

function findByDate(arr, dateStr) {
  const date = parseLocalDate(dateStr);
  return (arr || []).find((item) => {
    const start = parseLocalDate(item.start);
    const end = item.end ? parseLocalDate(item.end) : new Date();
    return date >= start && date <= end;
  });
}

function findByYear(arr, year) {
  let found = (arr || []).find((item) => item.year === year);
  if (!found) {
    const earlier = (arr || []).filter((item) => item.year < year);
    found = earlier.length ? earlier[earlier.length - 1] : null;
  }
  return found;
}

function normalizeText(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/* Religious filter: no santoral, pope, signs, or song titles like «Papa Don't Preach».
   Does not match «papel» / «La Casa de Papel». */
function isReligiousText(s) {
  const t = normalizeText(s);
  if (!t) return false;
  const banned = [
    "santoral", "virgen", "jesus", "cristo", "iglesia", "misa", "evangelio",
    "gospel", "hallelujah", "aleluya", "horoscopo", "zodiac", "zodíaco",
    "sagitario", "capricornio", "acuario", "piscis", "aries", "tauro",
    "geminis", "escorpio", "libra", "signo del", "el papa",
    "juan pablo", "benedicto xvi", "francisco de asis",
    "biblia", "ave maria", "ave maría", "jesucristo", "dios mio", "dios mío"
  ];
  if (banned.some((w) => t.includes(w))) return true;
  if (/\bpapa\b/.test(t) || /\bpope\b/.test(t) || /\bpapas\b/.test(t)) return true;
  if (/\bsanto\b/.test(t) || /\bsanta\b/.test(t) || /\bsan [a-z]/.test(t)) return true;
  if (t.includes("don't preach") || t.includes("dont preach")) return true;
  return false;
}

let dataPromise = null;
function loadData() {
  if (!dataPromise) dataPromise = fetchData();
  return dataPromise;
}

async function fetchData() {
  const files = {
    salaries: "salaries",
    los40: "los40",
    music_historic: "music_historic",
    population: "population",
    entertainment: "entertainment",
    buying_power: "buying_power",
    tv_shows: "tv_shows",
    cesta: "cesta",
    news: "news",
    birthdays: "birthdays",
    milestones: "milestones",
    cancion_pelicula: "cancion-pelicula-por-anio"
  };
  await Promise.all(Object.entries(files).map(async ([key, file]) => {
    try {
      const response = await fetch(`data/${file}.json`);
      const json = await response.json();
      if (json.salaries) DATA.salaries = json.salaries;
      else if (json.number_ones) DATA.los40 = json.number_ones;
      else if (json.songs) DATA.music_historic = json.songs;
      else if (json.population) {
        DATA.population = json.population;
        DATA.world_population = json.world || [];
      }
      else if (json.eras) DATA.entertainment = json.eras;
      else if (json.comparisons) DATA.buying_power = json.comparisons;
      else if (json.shows_by_era) DATA.tv_shows = json.shows_by_era;
      else if (json.items && (json.items.cafe || json.items.sello)) DATA.cesta = json;
      else if (json.events) DATA.news = json.events;
      else if (json.people) DATA.birthdays = json.people;
      else if (json.items && !json.items.cafe) DATA.milestones = json.items;
      else if (json.years) DATA.yearHits = json.years;
    } catch (e) {
      console.warn(`Could not load ${file}.json`, e);
    }
  }));
}

function getMusic(year, month) {
  const los40 = DATA.los40 || [];
  const candidates = [];
  const exact = los40.filter((s) => s.year === year && s.month === month);
  const earlier = los40.filter((s) => s.year === year && s.month <= month);
  const sameYear = los40.filter((s) => s.year === year);
  candidates.push(...exact, ...earlier.slice().reverse(), ...sameYear);
  const historic = DATA.music_historic || [];
  const histFound = historic.filter((s) => s.year === year)
    .concat(historic.filter((s) => s.year && s.year <= year).slice(-3))
    .concat(historic.filter((s) => s.start != null && year >= s.start && year <= s.end));
  for (const found of candidates) {
    if (!found) continue;
    if (isReligiousText(found.artist) || isReligiousText(found.song)) continue;
    const label = found.month != null ? "Sonaba" : "Sonaba";
    return { artist: found.artist, song: found.song, label };
  }
  for (const hist of histFound) {
    if (isReligiousText(hist.artist) || isReligiousText(hist.song)) continue;
    return { artist: hist.artist, song: hist.song, label: "Sonaba en la radio" };
  }
  return null;
}


function yearHitText(item) {
  if (!item) return "";
  return [item.titulo, item.artista].filter(Boolean).join(" ");
}

function firstCleanYearHit(node) {
  if (!node) return null;
  const list = [node, ...(node.alternativas || [])];
  for (const item of list) {
    if (!item || !item.titulo) continue;
    if (isReligiousText(yearHitText(item))) continue;
    return item;
  }
  return null;
}

function getYearHits(year) {
  const rec = (DATA.yearHits || {})[String(year)] || {};
  return {
    song: firstCleanYearHit(rec.cancion),
    film: firstCleanYearHit(rec.pelicula)
  };
}

function getEntertainment(year) {
  const tv = (DATA.tv_shows || []).find((e) => year >= e.start && year <= e.end);
  if (tv) {
    const value = tv.primary || (tv.shows && tv.shows[0]);
    if (value && !isReligiousText(value)) {
      return { value, label: "En la tele", kind: "tv" };
    }
  }
  const eras = DATA.entertainment || [];
  const found = eras.find((e) => year >= e.start && year <= e.end);
  if (!found) return null;
  const value = found.primary || (found.items && found.items[0]);
  if (!value || isReligiousText(value)) return null;
  const label = found.label || "En la tele";
  const isCine = /\bcine\b/i.test(label) && !/radio/i.test(label);
  return {
    value,
    label,
    kind: isCine ? "cine" : "tv"
  };
}

function formatPts(n, suffix) {
  const num = Number(n);
  const exact = Math.abs(num - Math.round(num)) < 1e-9;
  const opts = exact
    ? { maximumFractionDigits: 0 }
    : { minimumFractionDigits: 1, maximumFractionDigits: 2 };
  const unit = (exact && Math.round(num) === 1) ? "pta" : "pts";
  const extra = suffix ? `/${suffix}` : "";
  return `${num.toLocaleString("es-ES", opts)} ${unit}${extra}`;
}

function formatEur(n) {
  return `${Number(n).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} €`;
}

function getCesta(year) {
  const bag = DATA.cesta;
  if (!bag || !bag.items) return [];
  const out = [];
  for (const key of ["sello", "super", "pan", "cafe", "cine"]) {
    const item = bag.items[key];
    if (!item || !item.years) continue;
    const rec = item.years[String(year)];
    if (!rec) continue;
    let text = null;
    if (rec.pts != null) text = formatPts(rec.pts);
    else if (rec.eur != null) text = formatEur(rec.eur);
    if (!text) continue;
    if (item.unit) text += item.unit;
    if (rec.approx) text += " aprox.";
    out.push({
      key,
      label: rec.label || item.label,
      text
    });
  }
  return out;
}

function dayOfYear(date) {
  const start = new Date(date.getFullYear(), 0, 1);
  return Math.floor((date - start) / 86400000) + 1;
}

function meteorologicalSeason(monthIndex) {
  if (monthIndex === 11 || monthIndex <= 1) return "invierno";
  if (monthIndex <= 4) return "primavera";
  if (monthIndex <= 7) return "verano";
  return "otoño";
}

function formatSpainPop(millions) {
  const n = Number(millions);
  return `${n.toLocaleString("es-ES", { minimumFractionDigits: n < 10 ? 1 : 1, maximumFractionDigits: 1 })} millones`;
}

function formatWorldPop(people) {
  const n = Number(people);
  if (n >= 1e9) {
    const mil = n / 1e9;
    return `${mil.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} mil millones`;
  }
  return `${(n / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 0 })} millones`;
}

function getSpainPopulation(year) {
  const rec = (DATA.population || []).find((p) => p.year === year);
  if (!rec || rec.millions == null) return null;
  return { text: formatSpainPop(rec.millions), year };
}

function getWorldPopulation(year) {
  if (year < 1950) return null;
  const rec = (DATA.world_population || []).find((p) => p.year === year);
  if (!rec || rec.people == null) return null;
  return { text: formatWorldPop(rec.people), year };
}

function getSalary(year) {
  const arr = DATA.salaries || [];
  const exact = arr.find((s) => s.year === year);
  const rec = exact || findByYear(arr, year);
  if (!rec) return null;
  let text = null;
  if (rec.eur_monthly != null) text = `${Number(rec.eur_monthly).toLocaleString("es-ES")} €/mes`;
  else if (rec.pts_monthly != null) text = formatPts(rec.pts_monthly, "mes");
  else if (rec.eur_annual != null) text = `${Number(rec.eur_annual).toLocaleString("es-ES")} €/año`;
  if (!text) return null;
  const bits = [];
  if (rec.year !== year) bits.push(`dato de ${rec.year}`);
  if (rec.estimated || rec.year !== year) bits.push("aprox.");
  return { text, sub: bits.join(", "), year: rec.year };
}

function getNews(dateStr) {
  const date = parseLocalDate(dateStr);
  const year = date.getFullYear();
  const events = (DATA.news || []).filter((e) => {
    if (!e.date || !e.text || isReligiousText(e.text)) return false;
    const d = parseLocalDate(e.date);
    return d.getFullYear() === year && d <= date;
  });
  if (!events.length) return null;
  events.sort((a, b) => parseLocalDate(b.date) - parseLocalDate(a.date));
  const ev = events[0];
  const evDate = parseLocalDate(ev.date);
  const days = Math.round((date - evDate) / 86400000);
  let when = "Ese año";
  if (days <= 7) when = "Esa semana";
  else if (evDate.getMonth() === date.getMonth()) when = "Ese mes";
  return { when, text: ev.text };
}

function getBornOn(month, day) {
  const people = (DATA.birthdays || []).filter((p) => p.month === month && p.day === day && !isReligiousText(p.name));
  if (!people.length) return null;
  const names = [...new Set(people.map((p) => p.name))];
  return names.slice(0, 3).join(" · ");
}

function getOlderThan(birthDate) {
  const birthYear = parseLocalDate(birthDate).getFullYear();
  const items = DATA.milestones || {};
  const years = Object.keys(items).map(Number).sort((a, b) => a - b);
  for (const y of years) {
    if (y > birthYear && items[y] && !isReligiousText(items[y])) return items[y];
  }
  return null;
}

function getBuyingPower(year, style) {
  if (style !== "noche") return null;
  const bp = (DATA.buying_power || []).find((b) => year >= b.start && year <= b.end);
  if (!bp) return null;
  const bits = [bp.with_1_eur, bp.with_100_eur, bp.with_1000_eur].filter(Boolean);
  if (!bits.length) return null;
  const short = bits.map((s) => s.replace(/^Un /i, "").replace(/^Una /i, ""));
  return short.join(" · ");
}

function decadeBadge(year) {
  if (year >= 1980 && year <= 1989) return "Edición 80s · Movida";
  if (year >= 2020) return "Edición 2020s";
  if (year >= 2000) return `Edición ${year.toString().slice(0, 3)}0s`;
  if (year >= 1920) return `Edición ${year.toString().slice(2, 3)}0s`;
  return "Edición especial";
}

function weatherBlurb({ tmax, tmin, precip, sunshineHours }) {
  const dry = precip < 0.2;
  const wet = precip >= 5;
  const chilly = tmin <= 7 && tmax <= 18;
  const hot = tmax >= 28;
  const sunny = sunshineHours != null ? sunshineHours >= 7 : false;
  if (wet) return "Lluvioso";
  if (!dry && precip > 0.2) {
    if (chilly) return "Fresco, con algo de lluvia";
    return "Algo de lluvia";
  }
  if (sunny && chilly) return "Fresco y soleado";
  if (sunny && hot) return "Caluroso y soleado";
  if (sunny) return "Soleado";
  if (dry && chilly) return "Fresco y seco";
  if (dry && hot) return "Caluroso";
  if (dry) return "Seco";
  return "Variable";
}

function buildIntro({ weather, moon, music, tmin }) {
  const bits = [];
  if (weather) {
    if (weather.blurb === "Fresco y soleado" && tmin <= 7) {
      bits.push("Amaneció frío y el día fue seco y soleado.");
    } else if (weather.blurb === "Soleado" || (weather.sunshineHours || 0) >= 7 && weather.precip < 0.2) {
      bits.push("El día fue seco y soleado.");
    } else if ((weather.precip || 0) >= 5) {
      bits.push("Fue un día de lluvia.");
    } else if (weather.blurb) {
      bits.push(`El día fue ${weather.blurb.toLowerCase()}.`);
    }
  }
  if (moon) bits.push(`En el cielo, una luna ${moon.phase.toLowerCase()}.`);
  if (music) bits.push(`Sonaba ${music.artist}.`);
  return bits.join(" ");
}

function setHidden(el, hide) {
  if (!el) return;
  el.hidden = !!hide;
}

function fillAll(selector, text) {
  document.querySelectorAll(selector).forEach((el) => {
    el.textContent = text == null ? "" : text;
  });
}

async function geocode(name) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=6&language=es&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("geocode");
  const json = await res.json();
  return json.results || [];
}

function formatPlace(r) {
  const bits = [r.name];
  if (r.admin1 && r.admin1 !== r.name) bits.push(r.admin1);
  if (r.country) bits.push(r.country);
  return bits.join(", ");
}

const weatherCache = new Map();
async function getWeather(dateStr, city) {
  const key = `${dateStr}|${city.lat}|${city.lon}`;
  if (weatherCache.has(key)) return weatherCache.get(key);
  let weather = null;
  try {
    weather = await fetchWeather(dateStr, city);
  } catch (e) {
    weather = null;
  }
  if (weather) weatherCache.set(key, weather);
  return weather;
}

async function fetchWeather(dateStr, city) {
  const date = parseLocalDate(dateStr);
  if (date < parseLocalDate("1940-01-01")) return null;
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${city.lat}&longitude=${city.lon}`
    + `&start_date=${dateStr}&end_date=${dateStr}`
    + `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,sunshine_duration,weather_code`
    + `&timezone=${encodeURIComponent(city.timezone)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = await res.json();
  const d = json.daily;
  if (!d || !d.temperature_2m_max || d.temperature_2m_max[0] == null) return null;
  const tmax = d.temperature_2m_max[0];
  const tmin = d.temperature_2m_min[0];
  const precip = d.precipitation_sum ? d.precipitation_sum[0] : 0;
  const sunSec = d.sunshine_duration ? d.sunshine_duration[0] : null;
  const sunshineHours = sunSec != null ? sunSec / 3600 : null;
  const blurb = weatherBlurb({ tmax, tmin, precip, sunshineHours });
  return { tmax, tmin, precip, sunshineHours, blurb };
}

/* Rejilla de 12 columnas. Cada fila lleva 1, 2, 3 o 4 casillas que se reparten el ancho,
   así que nunca queda un hueco aunque falte algún dato. */
function layoutGrid() {
  const style = state.style;
  const grid = document.getElementById("grid");
  const byId = (id) => document.getElementById(id);
  const visible = (el) => el && !el.hidden && getComputedStyle(el).display !== "none";

  [...grid.children].forEach((el) => {
    el.style.gridRow = "";
    el.style.gridColumn = "";
    el.classList.remove("is-wide");
    delete el.dataset.tone;
  });

  // Casillas de relleno: se esconden todas y se destapan solo las necesarias.
  const spare = [
    "tilePopES", "tilePopWorld", "tileSalary", "tileWeatherDetail",
    "tileWeekday", "tileDayNum", "tileSeason"
  ].map(byId).filter((el) => el.dataset.ready === "1");
  spare.forEach((el) => setHidden(el, true));

  const rows = [];
  const place = (el, row, col, cols, rowSpan = 1) => {
    el.style.gridRow = `${row} / span ${rowSpan}`;
    el.style.gridColumn = `${col} / span ${cols}`;
  };
  const placeRow = (els, row, col = 1, width = 12) => {
    const span = width / els.length;
    els.forEach((el, i) => place(el, row, col + i * span, span));
  };

  const pool = [
    ...(style === "retro" ? [] : ["tileMoon", "tileWeather", "tileMusic", "tileTv", "tileCine"]),
    "tileYearSong", "tileYearFilm", "tileBorn", "tileOlder", "tileWar"
  ].map(byId).filter(visible);
  const take = (n) => {
    while (pool.length < n && spare.length) {
      const el = spare.shift();
      setHidden(el, false);
      pool.push(el);
    }
    return pool.splice(0, n);
  };

  const sky = byId("skyBox");
  const news = byId("tileNews");
  const buying = byId("tileBuying");
  const cesta = byId("cesta");
  const full = "minmax(0, 1fr)";
  const band = "minmax(0, 0.72fr)";

  if (style === "retro") {
    placeRow([grid.querySelector(".daybox"), grid.querySelector(".moybox")], rows.push(full));
    let row = rows.push(full);
    const namebox = grid.querySelector(".namebox");
    // Sin dato del tiempo (antes de 1940), otra casilla ocupa su sitio.
    const side = [byId("tileMoon"), visible(byId("tileWeather")) ? byId("tileWeather") : take(1)[0]].filter(Boolean);
    place(namebox, row, 1, 6);
    placeRow(side, row, 7, 6);
    const music = byId("tileMusic");
    if (visible(music)) place(music, rows.push(band), 1, 12);
    row = rows.push(full);
    rows.push(full);
    place(sky, row, 7, 6, 2);
    const screen = [byId("tileTv"), byId("tileCine")].filter(visible);
    placeRow(screen.length ? screen : take(2), row, 1, 6);
    placeRow(visible(news) ? [news] : take(2), row + 1, 1, 6);
    const last = take(4);
    if (last.length) placeRow(last, rows.push(full));
    grid.querySelectorAll(".tile").forEach((el) => {
      if (["tileMoon", "tileWeather", "tileMusic", "tileTv", "tileCine", "tileNews"].includes(el.id)) return;
      if (el.closest(".cesta") || !el.id) return;
      const col = parseInt(el.style.gridColumn, 10);
      el.dataset.tone = String(Math.floor((col - 1) / 3) % 4);
    });
  } else {
    if (style === "noche") {
      placeRow(take(4), rows.push(full));
    } else {
      const row = rows.push(full);
      rows.push(full);
      const left = style === "editorial";
      place(sky, row, left ? 1 : 7, 6, 2);
      placeRow(take(2), row, left ? 7 : 1, 6);
      placeRow(take(2), row + 1, left ? 7 : 1, 6);
    }
    const bands = [news, buying].filter(visible);
    const second = take(4);
    if (second.length) {
      placeRow(second, rows.push(second.length === 1 ? band : full));
      if (second.length === 1) second[0].classList.add("is-wide");
    }
    if (bands.length) {
      placeRow(bands, rows.push(bands.length === 1 ? band : full));
      if (bands.length === 1 && bands[0] === news) news.classList.add("is-wide");
    }
  }
  if (visible(cesta)) place(cesta, rows.push(full), 1, 12);
  grid.style.setProperty("--row-tpl", rows.join(" "));
}

function isPosterLockedSize() {
  const root = document.documentElement;
  return root.classList.contains("print-mode") || root.classList.contains("capturing-poster");
}

function unscalePosterForCapture() {
  const poster = document.getElementById("poster");
  const scaleBox = document.getElementById("posterScale");
  if (!poster) return;
  poster.style.transform = "none";
  if (scaleBox) {
    scaleBox.style.width = `${poster.offsetWidth}px`;
    scaleBox.style.height = `${poster.offsetHeight}px`;
  }
}

function unscaleClonedPoster(doc) {
  const poster = doc.getElementById("poster");
  const scaleBox = doc.getElementById("posterScale");
  if (!poster) return;
  // La copia que se captura va nítida: sin el velo de «cargando» ni transiciones.
  poster.classList.remove("loading");
  poster.style.transition = "none";
  poster.style.opacity = "1";
  poster.style.transform = "none";
  if (scaleBox) {
    scaleBox.style.width = `${poster.offsetWidth}px`;
    scaleBox.style.height = `${poster.offsetHeight}px`;
  }
}

function scalePosterToStage() {
  if (isPosterLockedSize()) {
    unscalePosterForCapture();
    return;
  }
  const stage = document.querySelector(".poster-stage");
  const scaleBox = document.getElementById("posterScale");
  const poster = document.getElementById("poster");
  const w = poster.offsetWidth;
  const h = poster.offsetHeight;
  const pad = getComputedStyle(stage);
  const avail = Math.max(240, stage.clientWidth - parseFloat(pad.paddingLeft) - parseFloat(pad.paddingRight));
  const s = Math.min(1, avail / w);
  scaleBox.style.width = `${w * s}px`;
  scaleBox.style.height = `${h * s}px`;
  poster.style.transformOrigin = "top left";
  poster.style.transform = s === 1 ? "" : `scale(${s})`;
}

function nightInstant(dateStr, city) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Astro.zonedTimeToUtc(y, m, d, 22, 0, city.timezone || "Europe/Madrid");
}

let posterRun = 0;
async function generatePoster() {
  const run = ++posterRun;
  const err = document.getElementById("formError");
  err.textContent = "";
  await loadData();
  if (run !== posterRun) return;

  const dateInput = document.getElementById("birthdate").value;
  if (!dateInput) {
    err.textContent = "Elige una fecha.";
    return;
  }
  const date = parseLocalDate(dateInput);
  if (Number.isNaN(date.getTime())) {
    err.textContent = "La fecha no es válida.";
    return;
  }
  if (!state.city || state.city.lat == null) {
    err.textContent = "Elige una ciudad de la lista.";
    return;
  }

  const day = date.getDate();
  const month = date.getMonth();
  const year = date.getFullYear();
  const rawName = (document.getElementById("personName").value || "").trim();
  const cityName = state.city.display || state.city.name;
  const moy = months[month];
  const weekday = weekdays[date.getDay()];
  const size = SIZE_CM[state.size];
  const fonts = posterFontsReady();

  // El tiempo se pide antes de tocar la lámina: si entretanto cambian los datos, esta pasada se descarta.
  const weather = await getWeather(dateInput, state.city);
  if (run !== posterRun) return;

  const poster = document.getElementById("poster");
  poster.classList.remove("style-editorial", "style-lamina", "style-noche", "style-retro");
  poster.classList.add(`style-${state.style}`);
  poster.classList.remove("size-40x50", "size-13x18", "size-30x40", "size-50x70");
  poster.classList.add(`size-${state.size}`);

  fillAll("[data-day]", String(day));
  fillAll("[data-moy]", moy);
  fillAll("[data-year]", String(year));
  fillAll("[data-name]", rawName);
  document.querySelectorAll("[data-name]").forEach((el) => {
    const wrap = el.closest("div");
    if (el.parentElement && el.parentElement.querySelector("label") && !rawName) {
      el.parentElement.style.display = "none";
    } else if (el.parentElement && el.parentElement.querySelector("label")) {
      el.parentElement.style.display = "";
    }
  });
  fillAll("[data-city]", cityName);
  fillAll("[data-weekday]", weekday);
  fillAll("[data-size-label]", size.label);

  document.querySelectorAll("[data-moy]").forEach((el) => {
    el.classList.toggle("long", LONG_MONTHS.has(moy));
  });
  document.getElementById("nocheMonthline").classList.toggle("long", LONG_MONTHS.has(moy));
  document.getElementById("retroMoybox").classList.toggle("long", LONG_MONTHS.has(moy));
  document.getElementById("retroBadge").textContent = decadeBadge(year);

  const night = nightInstant(dateInput, state.city);
  const moon = Astro.moonAt(night);
  document.getElementById("moonPhase").textContent = moon.phase;
  document.getElementById("moonPercent").textContent = `${moon.percent}%`;
  document.getElementById("heroMoon").innerHTML = Astro.moonSVG({ id: "moon-hero", fraction: moon.fraction, waxing: moon.waxing, className: "ico" });
  document.getElementById("tileMoonIcon").innerHTML = Astro.moonSVG({ id: "moon-tile", fraction: moon.fraction, waxing: moon.waxing, className: "ico" });
  document.getElementById("tileSunIcon").innerHTML = Astro.sunSVG({ className: "ico" });
  setHidden(document.getElementById("tileMoon"), false);

  const skyMode = "cover";
  const skyTarget = state.style === "noche"
    ? document.getElementById("skyNoche")
    : document.getElementById("skyGrid");
  Astro.renderSky(skyTarget, {
    lat: state.city.lat,
    lon: state.city.lon,
    date: night,
    fillMode: skyMode
  });
  setHidden(document.getElementById("skyBox"), state.style === "noche");

  const tileWeather = document.getElementById("tileWeather");
  if (weather) {
    const tmax = Math.round(weather.tmax);
    const tmin = Math.round(weather.tmin);
    document.getElementById("weatherTemp").textContent = `${tmax}° / ${tmin}°`;
    document.getElementById("weatherBlurb").textContent = weather.blurb;
    setHidden(tileWeather, false);
  } else {
    setHidden(tileWeather, true);
  }

  const music = getMusic(year, month + 1);
  const tileMusic = document.getElementById("tileMusic");
  if (music) {
    document.getElementById("songArtist").textContent = music.artist;
    document.getElementById("songTitle").textContent = `«${music.song.replace(/^["«]|["»]$/g, "")}»`;
    document.getElementById("songLabel").textContent = state.style === "retro" ? "Sonaba en todas partes" : (music.label || "Sonaba");
    setHidden(tileMusic, false);
  } else {
    setHidden(tileMusic, true);
  }

  const ent = getEntertainment(year);
  const tileTv = document.getElementById("tileTv");
  const tileCine = document.getElementById("tileCine");
  if (ent && ent.kind === "cine") {
    setHidden(tileTv, true);
    document.getElementById("cineValue").textContent = ent.value;
    setHidden(tileCine, false);
  } else if (ent) {
    document.getElementById("tvLabel").textContent = ent.label || "En la tele";
    document.getElementById("tvValue").textContent = ent.value;
    setHidden(tileTv, false);
    setHidden(tileCine, true);
  } else {
    setHidden(tileTv, true);
    setHidden(tileCine, true);
  }


  const yearHits = getYearHits(year);
  const tileYearSong = document.getElementById("tileYearSong");
  if (yearHits.song) {
    const song = yearHits.song;
    document.getElementById("yearSongLabel").textContent = song.aprox ? "Canción del año · aprox." : "Canción del año";
    document.getElementById("yearSongArtist").textContent = song.artista || song.titulo;
    const titleEl = document.getElementById("yearSongTitle");
    if (song.artista && song.titulo) {
      titleEl.textContent = `«${song.titulo.replace(/^["«]|["»]$/g, "")}»`;
      titleEl.hidden = false;
    } else {
      titleEl.textContent = "";
      titleEl.hidden = true;
    }
    setHidden(tileYearSong, false);
  } else {
    setHidden(tileYearSong, true);
  }
  const tileYearFilm = document.getElementById("tileYearFilm");
  if (yearHits.film) {
    document.getElementById("yearFilmLabel").textContent = yearHits.film.aprox ? "La más taquillera · aprox." : "La más taquillera";
    document.getElementById("yearFilmTitle").textContent = yearHits.film.titulo;
    const sub = document.getElementById("yearFilmSub");
    sub.textContent = "ese año en España";
    sub.hidden = false;
    setHidden(tileYearFilm, false);
  } else {
    setHidden(tileYearFilm, true);
  }

  const items = getCesta(year);
  const cesta = document.getElementById("cesta");
  const cestaTiles = [...cesta.querySelectorAll(".tile")];
  cestaTiles.forEach((tile) => setHidden(tile, true));
  items.forEach((it) => {
    const tile = cesta.querySelector(`[data-cesta="${it.key}"]`);
    if (!tile) return;
    tile.querySelector("label").textContent = it.label;
    tile.querySelector("b").textContent = it.text;
    setHidden(tile, false);
  });
  cesta.style.setProperty("--n", String(Math.max(items.length, 1)));
  setHidden(cesta, items.length === 0);

  const news = getNews(dateInput);
  const tileNews = document.getElementById("tileNews");
  if (news) {
    document.getElementById("newsLabel").textContent = `Noticia · ${news.when}`;
    document.getElementById("newsValue").textContent = news.text;
    setHidden(tileNews, false);
  } else setHidden(tileNews, true);

  const born = getBornOn(month + 1, day);
  const tileBorn = document.getElementById("tileBorn");
  if (born) {
    document.getElementById("bornLabel").textContent = `También nacieron un ${day} de ${moy}`;
    document.getElementById("bornValue").textContent = born;
    setHidden(tileBorn, false);
  } else setHidden(tileBorn, true);

  const older = getOlderThan(dateInput);
  const tileOlder = document.getElementById("tileOlder");
  if (older) {
    document.getElementById("olderThan").textContent = older;
    setHidden(tileOlder, false);
  } else setHidden(tileOlder, true);

  const buying = getBuyingPower(year, state.style);
  const tileBuying = document.getElementById("tileBuying");
  if (buying) {
    document.getElementById("buyingValue").textContent = buying;
    setHidden(tileBuying, false);
  } else setHidden(tileBuying, true);

  setHidden(document.getElementById("tileWar"), !isWarPeriod(dateInput));

  function ready(id, on) {
    const el = document.getElementById(id);
    if (!el) return;
    el.dataset.ready = on ? "1" : "0";
    // Hidden for now; layoutGrid reveals the ones needed to fill the grid.
    setHidden(el, true);
  }

  const popES = getSpainPopulation(year);
  if (popES) {
    document.getElementById("popESValue").textContent = popES.text;
    ready("tilePopES", true);
  } else ready("tilePopES", false);

  const popW = getWorldPopulation(year);
  if (popW) {
    document.getElementById("popWorldValue").textContent = popW.text;
    ready("tilePopWorld", true);
  } else ready("tilePopWorld", false);

  const salary = getSalary(year);
  if (salary) {
    document.getElementById("salaryValue").textContent = salary.text;
    const sub = document.getElementById("salarySub");
    sub.textContent = salary.sub || "";
    sub.hidden = !salary.sub;
    ready("tileSalary", true);
  } else ready("tileSalary", false);

  document.getElementById("weekdayValue").textContent = weekday;
  ready("tileWeekday", true);

  const doy = dayOfYear(date);
  document.getElementById("dayNumValue").textContent = String(doy);
  ready("tileDayNum", true);

  document.getElementById("seasonValue").textContent = meteorologicalSeason(month);
  ready("tileSeason", true);

  if (weather) {
    const bits = [];
    if (weather.sunshineHours != null) {
      bits.push(`${weather.sunshineHours.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} h de sol`);
    }
    if (weather.precip != null) {
      bits.push(`${Number(weather.precip).toLocaleString("es-ES", { maximumFractionDigits: 1 })} mm`);
    }
    if (bits.length) {
      document.getElementById("weatherDetailValue").textContent = bits.join(" · ");
      ready("tileWeatherDetail", true);
    } else ready("tileWeatherDetail", false);
  } else ready("tileWeatherDetail", false);

  const intro = document.getElementById("intro");
  const introText = buildIntro({ weather, moon, music, tmin: weather ? weather.tmin : null });
  intro.textContent = introText;
  setHidden(intro, !introText || state.style !== "lamina");

  layoutGrid();
  scalePosterToStage();
  updatePosterCaption();
  await fonts;
  if (run !== posterRun) return;
  // Segunda pasada, ya con las fuentes del estilo.
  await nextFrame();
  layoutGrid();
  scalePosterToStage();
  await nextFrame();
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
  if (document.documentElement.classList.contains("print-mode")) {
    document.documentElement.dataset.posterReady = "1";
  }
}

function nextFrame() {
  // El temporizador cubre las pestañas en segundo plano, donde requestAnimationFrame no avanza.
  return new Promise((resolve) => {
    const t = setTimeout(resolve, 120);
    requestAnimationFrame(() => { clearTimeout(t); resolve(); });
  });
}

function updatePosterCaption() {
  const el = document.getElementById("posterCaption");
  if (!el) return;
  el.textContent = `${STYLE_NAMES[state.style]} · ${SIZE_CM[state.size].label}`;
}

function posterBackground() {
  const map = { editorial: "#ffffff", lamina: "#f4eee3", noche: "#0c0a07", retro: "#f3e6cc" };
  return map[state.style] || "#ffffff";
}


async function canvasToJpegBlob(canvas, quality) {
  const blob = await new Promise((resolve) => {
    if (canvas.toBlob) canvas.toBlob(resolve, "image/jpeg", quality);
    else resolve(null);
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

