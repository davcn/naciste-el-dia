const DATA = {
  presidents: [], kings: [], salaries: [], smi: [], housing: [],
  los40: [], music_historic: [], population: [], entertainment: [],
  buying_power: [], ipc: [], tv_shows: [],
  cesta: null, news: [], birthdays: [], milestones: {}, world_population: []
};

const PESETAS_TO_EUR = 166.386;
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
const ALL_SIZES = ["40x50", "13x18", "30x40", "50x70"];
const PRICE = { base: 999, extra: 100, pack4: 1199, sizeExtra: 100, baseSize: "40x50" };

const state = {
  style: "lamina",
  size: "40x50",
  sizes: ["40x50"],
  city: { name: "Elche", display: "Elche", lat: 38.26218, lon: -0.70107, timezone: "Europe/Madrid", admin: "Comunidad Valenciana", country: "España" },
  dataLoaded: false,
  teaser: false
};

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

async function loadData() {
  if (state.dataLoaded) return;
  const files = {
    presidents: "presidents",
    kings: "kings",
    salaries: "salaries",
    smi: "smi",
    housing: "housing",
    los40: "los40",
    music_historic: "music_historic",
    population: "population",
    entertainment: "entertainment",
    ipc: "ipc",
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
      if (json.presidents) DATA.presidents = json.presidents;
      else if (json.kings) DATA.kings = json.kings;
      else if (json.salaries) DATA.salaries = json.salaries;
      else if (json.smi) DATA.smi = json.smi;
      else if (json.prices) DATA.housing = json.prices;
      else if (json.number_ones) DATA.los40 = json.number_ones;
      else if (json.songs) DATA.music_historic = json.songs;
      else if (json.population) {
        DATA.population = json.population;
        DATA.world_population = json.world || [];
      }
      else if (json.eras) DATA.entertainment = json.eras;
      else if (json.yearly_inflation) {
        DATA.ipc = Object.entries(json.yearly_inflation).map(([year, rate]) => ({
          year: parseInt(year, 10), rate
        }));
      } else if (json.comparisons) DATA.buying_power = json.comparisons;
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
  state.dataLoaded = true;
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

const REF_YEAR = 2026;
const REF_DATE = parseLocalDate("2026-11-30");

function getAgeInRefYear(birthDate) {
  const b = parseLocalDate(birthDate);
  if (Number.isNaN(b.getTime())) return null;
  let years = REF_YEAR - b.getFullYear();
  const refMD = (REF_DATE.getMonth() + 1) * 100 + REF_DATE.getDate();
  const birthMD = (b.getMonth() + 1) * 100 + b.getDate();
  if (birthMD > refMD) years -= 1;
  if (years < 0) return null;
  return { years, refYear: REF_YEAR };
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

function pickCity(r) {
  state.city = {
    name: r.name,
    display: r.name,
    lat: r.latitude,
    lon: r.longitude,
    timezone: r.timezone || "Europe/Madrid",
    admin: r.admin1 || "",
    country: r.country || ""
  };
  document.getElementById("cityInput").value = r.name;
  document.getElementById("cityStatus").textContent = formatPlace(r);
  document.getElementById("citySuggest").hidden = true;
  schedulePosterRefresh();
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

function layoutGrid() {
  const style = state.style;
  const grid = document.getElementById("grid");
  const cols = 4;
  const cells = [];
  function mark(r, c, rs, cs, el) {
    el.style.gridRow = `${r + 1} / span ${rs}`;
    el.style.gridColumn = `${c + 1} / span ${cs}`;
    for (let i = 0; i < rs; i++) {
      for (let j = 0; j < cs; j++) cells[(r + i) * cols + (c + j)] = el;
    }
  }
  function findSpot(rs, cs, fromRow = 0) {
    for (let r = fromRow; r < 24; r++) {
      for (let c = 0; c <= cols - cs; c++) {
        let ok = true;
        for (let i = 0; i < rs && ok; i++) {
          for (let j = 0; j < cs && ok; j++) {
            if (cells[(r + i) * cols + (c + j)]) ok = false;
          }
        }
        if (ok) return [r, c];
      }
    }
    return [0, 0];
  }
  function countFree(rows) {
    let n = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) if (!cells[r * cols + c]) n++;
    }
    return n;
  }

  [...grid.children].forEach((el) => {
    el.style.gridRow = "";
    el.style.gridColumn = "";
  });

  const visible = (el) => el && !el.hidden && getComputedStyle(el).display !== "none";
  const sky = document.getElementById("skyBox");
  const cesta = document.getElementById("cesta");
  const news = document.getElementById("tileNews");

  const coreIds = new Set([
    "skyBox", "cesta", "tileMoon", "tileWeather", "tileMusic", "tileTv", "tileCine",
    "tileYearSong", "tileYearFilm",
    "tileNews", "tileBorn", "tileOlder", "tileBuying", "tileWar"
  ]);
  // Fallbacks that always (or almost always) exist, used to fill the grid.
  const fallbackOrder = [
    document.getElementById("tileAge"),
    document.getElementById("tilePopES"),
    document.getElementById("tilePopWorld"),
    document.getElementById("tileSalary"),
    document.getElementById("tileWeatherDetail"),
    document.getElementById("tileWeekday"),
    document.getElementById("tileDayNum"),
    document.getElementById("tileSeason")
  ];

  const targetRows = style === "retro" ? 6 : 4;

  if (style === "retro") {
    const daybox = grid.querySelector(".daybox");
    const moybox = grid.querySelector(".moybox");
    const namebox = grid.querySelector(".namebox");
    if (visible(daybox)) mark(0, 0, 1, 2, daybox);
    if (visible(moybox)) mark(0, 2, 1, 2, moybox);
    if (visible(namebox)) mark(1, 0, 1, 2, namebox);
    const luna = document.getElementById("tileMoon");
    const temp = document.getElementById("tileWeather");
    if (visible(luna)) mark(1, 2, 1, 1, luna);
    if (visible(temp)) mark(1, 3, 1, 1, temp);
    const music = document.getElementById("tileMusic");
    if (visible(music)) {
      const [r] = findSpot(1, 4);
      mark(r, 0, 1, 4, music);
    }
    if (visible(sky)) {
      let placed = false;
      for (let r = 0; r < 16 && !placed; r++) {
        if (!cells[r * cols + 2] && !cells[r * cols + 3] && !cells[(r + 1) * cols + 2] && !cells[(r + 1) * cols + 3]) {
          mark(r, 2, 2, 2, sky);
          placed = true;
        }
      }
      if (!placed) {
        const [r, c] = findSpot(2, 2);
        mark(r, c, 2, 2, sky);
      }
    }
  } else if (visible(sky)) {
    const col = style === "lamina" ? 2 : 0;
    mark(0, col, 2, 2, sky);
  }

  const preferredSpan = (el) => {
    if (!el) return 1;
    if (el === cesta) return 4;
    if (el === news) return 2;
    if (el.id === "tileBuying" && style === "noche") return 2;
    if (el.id === "tileTv" && style === "retro") return 2;
    if (el.id === "tileAge") return 2;
    if (el.id === "tileMusic" && style === "retro") return 4;
    return 1;
  };

  const primary = (
    style === "noche"
      ? [
          document.getElementById("tileMoon"),
          document.getElementById("tileWeather"),
          document.getElementById("tileMusic"),
          document.getElementById("tileTv"),
          document.getElementById("tileCine"),
          news,
          document.getElementById("tileYearSong"),
          document.getElementById("tileYearFilm"),
          document.getElementById("tileBuying"),
          document.getElementById("tileBorn"),
          document.getElementById("tileOlder"),
          document.getElementById("tileWar"),
          cesta
        ]
      : style === "retro"
        ? [
            document.getElementById("tileTv"),
            document.getElementById("tileCine"),
            news,
            document.getElementById("tileYearSong"),
            document.getElementById("tileYearFilm"),
            document.getElementById("tileBorn"),
            document.getElementById("tileOlder"),
            document.getElementById("tileBuying"),
            document.getElementById("tileWar"),
            cesta
          ]
        : [
            document.getElementById("tileMoon"),
            document.getElementById("tileWeather"),
            document.getElementById("tileMusic"),
            document.getElementById("tileTv"),
            document.getElementById("tileCine"),
            document.getElementById("tileYearSong"),
            document.getElementById("tileYearFilm"),
            document.getElementById("tileBorn"),
            document.getElementById("tileOlder"),
            document.getElementById("tileBuying"),
            document.getElementById("tileWar"),
            news,
            cesta
          ]
  ).filter(visible);

  // Hide leftovers first, then reveal just enough to fill targetRows with no empty band.
  fallbackOrder.forEach((el) => { if (el) setHidden(el, true); });

  function placeList(list) {
    for (const el of list) {
      if (!visible(el)) continue;
      const span = preferredSpan(el);
      if (span === 4) {
        const [r] = findSpot(1, 4);
        mark(r, 0, 1, 4, el);
      } else {
        const [r, c] = findSpot(1, span);
        mark(r, c, 1, span, el);
      }
    }
  }

  placeList(primary);

  let usedRows = 0;
  const rowOf = (el) => {
    const start = parseInt(el.style.gridRow, 10) || 0;
    const span = /span (\d+)/.test(el.style.gridRow) ? +RegExp.$1 : 1;
    return start + span - 1;
  };
  [...grid.children].forEach((el) => {
    if (visible(el) && el.style.gridRow) usedRows = Math.max(usedRows, rowOf(el));
  });

  let rows = Math.max(usedRows, targetRows);
  let free = countFree(rows);
  for (const el of fallbackOrder) {
    if (!el) continue;
    // Only candidates that have content already filled and were marked hidden above.
    if (el.dataset.ready !== "1") continue;
    const span = Math.min(preferredSpan(el), 2);
    if (free < span) {
      // Need another row? Only if we still have a partial last row we cannot fill.
      if (free === 0) break;
      // Try span 1 if 1 cell remains
      if (free === 1 && span !== 1) {
        setHidden(el, false);
        const [r, c] = findSpot(1, 1);
        mark(r, c, 1, 1, el);
        free -= 1;
      }
      continue;
    }
    setHidden(el, false);
    const [r, c] = findSpot(1, span);
    mark(r, c, 1, span, el);
    // If this placement spilled past `rows`, expand.
    const end = rowOf(el);
    if (end > rows) {
      rows = end;
      free = countFree(rows);
    } else {
      free -= span;
    }
    if (free === 0 && rows >= targetRows) break;
  }

  // If a last row still has 1–2 empty cells, add remaining span-1 fallbacks.
  free = countFree(Math.max(rows, targetRows));
  rows = Math.max(rows, targetRows);
  if (free > 0) {
    for (const el of fallbackOrder) {
      if (!el || visible(el) || el.dataset.ready !== "1") continue;
      if (free < 1) break;
      setHidden(el, false);
      const [r, c] = findSpot(1, 1);
      mark(r, c, 1, 1, el);
      free -= 1;
    }
  }

  let maxRow = 0;
  [...grid.children].forEach((el) => {
    if (!visible(el)) return;
    maxRow = Math.max(maxRow, rowOf(el));
  });
  maxRow = Math.max(maxRow, targetRows);

  // Limited horizontal stretch: fill a 1-cell hole by extending a same-row neighbour by at most +1.
  // Never stretch a lone tile across a whole empty row (that left the 1960 empty band).
  for (let r = 0; r < maxRow; r++) {
    const rowSpanOf = (el) => (/span (\d+)/.test(el.style.gridRow) ? +RegExp.$1 : 1);
    const startOf = (el) => parseInt(el.style.gridRow, 10) || (r + 1);
    const occupants = [];
    for (let c = 0; c < cols; c++) {
      const el = cells[r * cols + c];
      if (el && rowSpanOf(el) === 1 && startOf(el) === r + 1 && !occupants.includes(el)) occupants.push(el);
    }
    const holes = [];
    for (let c = 0; c < cols; c++) if (!cells[r * cols + c]) holes.push(c);
    if (!holes.length) continue;
    if (occupants.length === 0) continue; // empty row shouldn't happen; don't invent a stretch
    if (occupants.length === 1 && holes.length >= 2) {
      // Lone tile + big hole: do not stretch it into a sparse band. Leave packing as-is
      // only if we couldn't add more tiles; prefer leaving unused trailing rows out.
      continue;
    }
    // Fill isolated single holes by +1 on a neighbour.
    for (const c of holes) {
      let donor = null;
      if (c > 0) {
        const el = cells[r * cols + (c - 1)];
        if (el && rowSpanOf(el) === 1 && startOf(el) === r + 1) donor = el;
      }
      if (!donor && c < cols - 1) {
        const el = cells[r * cols + (c + 1)];
        if (el && rowSpanOf(el) === 1 && startOf(el) === r + 1) donor = el;
      }
      if (donor) cells[r * cols + c] = donor;
    }
    const ranges = new Map();
    for (let c = 0; c < cols; c++) {
      const el = cells[r * cols + c];
      if (!el || rowSpanOf(el) !== 1 || startOf(el) !== r + 1) continue;
      if (!ranges.has(el)) ranges.set(el, { min: c, max: c });
      else ranges.get(el).max = c;
    }
    for (const [el, { min, max }] of ranges) {
      el.style.gridColumn = `${min + 1} / span ${max - min + 1}`;
    }
  }

  // Drop trailing completely empty rows from the row count.
  let lastUsed = 0;
  [...grid.children].forEach((el) => {
    if (!visible(el)) return;
    lastUsed = Math.max(lastUsed, rowOf(el));
  });
  grid.style.setProperty("--rows", String(Math.max(lastUsed, 1)));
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
  const avail = Math.max(280, stage.clientWidth);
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

async function generatePoster() {
  disableTeaserMode();
  const err = document.getElementById("formError");
  err.textContent = "";
  await loadData();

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

  let weather = null;
  try {
    weather = await fetchWeather(dateInput, state.city);
  } catch (e) {
    weather = null;
  }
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

  const age = getAgeInRefYear(dateInput);
  const tileAge = document.getElementById("tileAge");
  if (age) {
    document.getElementById("ageLabel").textContent = `En ${age.refYear}`;
    document.getElementById("ageValue").textContent = `${age.years} ${age.years === 1 ? "año" : "años"}`;
    document.getElementById("ageSub").textContent = "desde aquel día";
    tileAge.dataset.ready = "1";
    setHidden(tileAge, true);
  } else {
    ready("tileAge", false);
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
  // Second pass after fonts/layout
  requestAnimationFrame(() => {
    layoutGrid();
    scalePosterToStage();
    requestAnimationFrame(async () => {
      if (document.fonts && document.fonts.ready) {
        try { await document.fonts.ready; } catch (e) { /* continue */ }
      }
      if (document.documentElement.classList.contains("print-mode")) {
        document.documentElement.dataset.posterReady = "1";
      }
    });
  });
}

function enableTeaserMode() {
  ["tileMusic", "cesta", "tileOlder", "tileBuying"].forEach((id) => {
    const el = document.getElementById(id);
    if (el && !el.hidden) el.classList.add("locked");
  });
  state.teaser = true;
}

function disableTeaserMode() {
  document.querySelectorAll(".locked").forEach((el) => el.classList.remove("locked"));
  state.teaser = false;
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
  alert("Imagen descargada. Ya puedes subirla a tus historias.");
  return "download";
}

async function shareStory() {
  const poster = document.getElementById("poster");
  poster.classList.add("loading");
  enableTeaserMode();
  await new Promise((r) => setTimeout(r, 120));
  const prev = poster.style.transform;
  document.documentElement.classList.add("capturing-poster");
  unscalePosterForCapture();
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = await html2canvas(poster, {
      scale: 3,
      backgroundColor: posterBackground(),
      useCORS: true,
      onclone: unscaleClonedPoster
    });
    const storyCanvas = document.createElement("canvas");
    storyCanvas.width = 1080;
    storyCanvas.height = 1920;
    const ctx = storyCanvas.getContext("2d");
    ctx.fillStyle = posterBackground();
    ctx.fillRect(0, 0, 1080, 1920);
    const scale = Math.min(1000 / canvas.width, 1600 / canvas.height);
    const w = canvas.width * scale;
    const h = canvas.height * scale;
    const x = (1080 - w) / 2;
    const y = (1920 - h) / 2 - 40;
    ctx.drawImage(canvas, x, y, w, h);
    ctx.fillStyle = state.style === "noche" ? "#f3e6cc" : "#000";
    ctx.font = "600 28px Outfit, Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("🎁 Descubre el tuyo en eldiaquenaciste.es", 540, 1850);
    await shareStoryImage(storyCanvas, "mi-dia-story.jpg");
  } catch (error) {
    console.error("Story generation failed:", error);
    alert("Error al generar la imagen");
    disableTeaserMode();
  }
  document.documentElement.classList.remove("capturing-poster");
  poster.style.transform = prev;
  scalePosterToStage();
  poster.classList.remove("loading");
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
  document.querySelectorAll(".size-btn").forEach((b) => {
    const on = sizes.includes(b.dataset.size);
    b.setAttribute("aria-pressed", String(on));
    const extra = b.querySelector(".chip-extra");
    if (extra) extra.textContent = on && b.dataset.size === included ? "incluido" : "+1 €";
  });
  const sum = document.getElementById("sizeSummary");
  if (sum) {
    const names = sizes.map((s) => SIZE_CM[s].label);
    if (sizes.length === 1) {
      sum.textContent = `${names[0]} incluido. Marca más tamaños: cada uno suma 1 € y otra lámina.`;
    } else {
      sum.textContent = `${sizes.length} láminas (${names.join(", ")}). La primera va incluida; el resto, +1 € cada una.`;
    }
  }
}

function syncCheckoutSizeLabels() {
  const sizes = selectedBuySizes();
  const included = sizes[0];
  document.querySelectorAll("[data-size-check-label]").forEach((el) => {
    const size = el.getAttribute("data-size-check-label");
    const label = SIZE_CM[size] ? SIZE_CM[size].label : size;
    const on = sizes.includes(size);
    el.textContent = on && size === included ? `${label} · incluido` : `${label} · +1,00 €`;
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
  document.querySelectorAll("#formPrice, #stickyPrice").forEach((el) => {
    el.textContent = text;
  });
  syncSizeChipLabels();
}

function openCheckout() {
  const modal = document.getElementById("checkoutModal");
  document.querySelectorAll('input[name="buyStyle"]').forEach((el) => {
    el.checked = el.value === state.style;
  });
  const current = selectedFormSizes();
  document.querySelectorAll('input[name="buySize"]').forEach((el) => {
    el.checked = current.includes(el.value);
  });
  document.getElementById("checkoutError").textContent = "";
  updateCheckoutTotal();
  modal.hidden = false;
}

function closeCheckout() {
  document.getElementById("checkoutModal").hidden = true;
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
  btn.disabled = true;
  try {
    const res = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        date: dateInput,
        name: (document.getElementById("personName").value || "").trim(),
        city: state.city,
        styles,
        sizes
      })
    });
    const data = await res.json();
    if (!res.ok || !data.url) {
      throw new Error(data.error || "No se ha podido abrir el pago.");
    }
    window.location.href = data.url;
  } catch (error) {
    err.textContent = error.message;
    btn.disabled = false;
  }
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
  ctx.font = `700 ${Math.round(canvas.width * 0.09)}px Outfit, Inter, sans-serif`;
  const stepY = Math.round(canvas.height * 0.18);
  for (let y = -canvas.height; y <= canvas.height; y += stepY) {
    ctx.fillText("VISTA PREVIA", 0, y);
  }
  ctx.restore();
  ctx.fillStyle = night ? "rgba(12, 10, 7, 0.72)" : "rgba(22, 20, 16, 0.78)";
  const bar = Math.round(canvas.height * 0.06);
  ctx.fillRect(0, canvas.height - bar, canvas.width, bar);
  ctx.fillStyle = "#f3e6cc";
  ctx.font = `600 ${Math.round(bar * 0.38)}px Outfit, Inter, sans-serif`;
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
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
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
  const poster = document.getElementById("poster");
  const sizes = selectedFormSizes();
  const previous = state.size;
  poster.classList.add("loading");
  document.documentElement.classList.add("capturing-poster");
  unscalePosterForCapture();
  try {
    const { jsPDF } = window.jspdf;
    let pdf = null;
    for (const sizeKey of sizes) {
      state.size = sizeKey;
      await generatePoster();
      unscalePosterForCapture();
      const canvas = await capturePosterPage();
      document.documentElement.classList.add("capturing-poster");
      unscalePosterForCapture();
      const marked = stampWatermark(canvas);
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
    const sizeSlug = sizes.join("-");
    pdf.save(`vista-previa-${dateInput}-${city}-${state.style}-${sizeSlug}.pdf`);
  } catch (error) {
    console.error("PDF generation failed:", error);
    alert("Error al generar la vista previa");
  }
  document.documentElement.classList.remove("capturing-poster");
  state.size = previous;
  await generatePoster();
  scalePosterToStage();
  poster.classList.remove("loading");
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
  document.querySelectorAll(".style-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.style === style));
  });
  document.querySelectorAll(".size-btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.size === size));
  });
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

function fillBirthYearOptions() {
  const sel = document.getElementById("birthYear");
  if (!sel) return;
  const keep = sel.value;
  const today = todayLocalParts();
  sel.innerHTML = "";
  for (let y = today.y; y >= DATE_MIN_YEAR; y--) {
    const opt = document.createElement("option");
    opt.value = String(y);
    opt.textContent = String(y);
    sel.appendChild(opt);
  }
  if (keep && [...sel.options].some((o) => o.value === keep)) sel.value = keep;
}

function fillBirthMonthOptions() {
  const yearSel = document.getElementById("birthYear");
  const monthSel = document.getElementById("birthMonth");
  if (!yearSel || !monthSel) return;
  const year = Number(yearSel.value) || todayLocalParts().y;
  const keep = Number(monthSel.value);
  const { maxMonth } = maxValidDateParts(year, 1);
  monthSel.innerHTML = "";
  for (let m = 1; m <= maxMonth; m++) {
    const opt = document.createElement("option");
    opt.value = String(m);
    opt.textContent = months[m - 1];
    monthSel.appendChild(opt);
  }
  if (keep && keep <= maxMonth) monthSel.value = String(keep);
  else if (keep > maxMonth && maxMonth) monthSel.value = String(maxMonth);
}

function fillBirthDayOptions() {
  const yearSel = document.getElementById("birthYear");
  const monthSel = document.getElementById("birthMonth");
  const daySel = document.getElementById("birthDay");
  if (!yearSel || !monthSel || !daySel) return;
  const year = Number(yearSel.value);
  const month = Number(monthSel.value);
  const keep = Number(daySel.value);
  const { maxDay } = maxValidDateParts(year, month);
  daySel.innerHTML = "";
  for (let d = 1; d <= maxDay; d++) {
    const opt = document.createElement("option");
    opt.value = String(d);
    opt.textContent = String(d);
    daySel.appendChild(opt);
  }
  if (keep && keep <= maxDay) daySel.value = String(keep);
  else if (keep > maxDay && maxDay) daySel.value = String(maxDay);
}

function syncBirthdateHiddenFromParts() {
  const y = Number(document.getElementById("birthYear")?.value);
  const m = Number(document.getElementById("birthMonth")?.value);
  const d = Number(document.getElementById("birthDay")?.value);
  writeBirthdateHidden(y, m, d);
}

let posterRefreshTimer = null;
function schedulePosterRefresh() {
  clearTimeout(posterRefreshTimer);
  posterRefreshTimer = setTimeout(() => {
    if (isPosterLockedSize()) return;
    generatePoster();
  }, 280);
}

function setBirthdatePartsFromISO(iso) {
  const fallback = isValidBirthISO(iso) ? iso : "1985-03-15";
  const [y, m, d] = fallback.split("-").map(Number);
  fillBirthYearOptions();
  const yearSel = document.getElementById("birthYear");
  if (yearSel) yearSel.value = String(y);
  fillBirthMonthOptions();
  const monthSel = document.getElementById("birthMonth");
  if (monthSel) monthSel.value = String(m);
  fillBirthDayOptions();
  const daySel = document.getElementById("birthDay");
  if (daySel) daySel.value = String(d);
  syncBirthdateHiddenFromParts();
}

function bindBirthdateParts() {
  const yearSel = document.getElementById("birthYear");
  const monthSel = document.getElementById("birthMonth");
  const daySel = document.getElementById("birthDay");
  if (!yearSel || !monthSel || !daySel) return;
  yearSel.addEventListener("change", () => {
    fillBirthMonthOptions();
    fillBirthDayOptions();
    syncBirthdateHiddenFromParts();
    schedulePosterRefresh();
  });
  monthSel.addEventListener("change", () => {
    fillBirthDayOptions();
    syncBirthdateHiddenFromParts();
    schedulePosterRefresh();
  });
  daySel.addEventListener("change", () => {
    syncBirthdateHiddenFromParts();
    schedulePosterRefresh();
  });
}

function initBirthdateParts() {
  const hidden = document.getElementById("birthdate");
  setBirthdatePartsFromISO(hidden ? hidden.value : "1985-03-15");
  bindBirthdateParts();
}

/* City autocomplete */
let geocodeTimer = null;
function bindCityInput() {
  const input = document.getElementById("cityInput");
  const list = document.getElementById("citySuggest");
  input.addEventListener("input", () => {
    state.city = { ...state.city, lat: null, lon: null, name: input.value };
    document.getElementById("cityStatus").textContent = "Elige una ciudad de la lista";
    clearTimeout(geocodeTimer);
    const q = input.value.trim();
    if (q.length < 2) { list.hidden = true; return; }
    geocodeTimer = setTimeout(async () => {
      try {
        const results = await geocode(q);
        list.innerHTML = "";
        if (!results.length) { list.hidden = true; return; }
        results.forEach((r, i) => {
          const li = document.createElement("li");
          li.textContent = formatPlace(r);
          li.setAttribute("role", "option");
          if (i === 0) li.setAttribute("aria-selected", "true");
          li.addEventListener("mousedown", (ev) => { ev.preventDefault(); pickCity(r); });
          list.appendChild(li);
        });
        list.hidden = false;
      } catch (e) {
        list.hidden = true;
      }
    }, 280);
  });
  input.addEventListener("blur", async () => {
    setTimeout(() => { list.hidden = true; }, 180);
    if (state.city.lat != null) return;
    const q = input.value.trim();
    if (q.length < 2) return;
    try {
      const results = await geocode(q);
      if (results[0]) pickCity(results[0]);
    } catch (e) { /* keep status */ }
  });
}

function bindPickers() {
  document.querySelectorAll(".style-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.style = btn.dataset.style;
      document.querySelectorAll(".style-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      generatePoster();
    });
  });
  document.querySelectorAll(".size-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sizeKey = btn.dataset.size;
      const on = state.sizes.includes(sizeKey);
      if (on) {
        if (state.sizes.length === 1) return;
        state.sizes = ALL_SIZES.filter((s) => s !== sizeKey && state.sizes.includes(s));
        if (!state.sizes.includes(state.size)) state.size = state.sizes[0];
      } else {
        state.sizes = ALL_SIZES.filter((s) => s === sizeKey || state.sizes.includes(s));
        state.size = sizeKey;
      }
      updateFormPrice();
      generatePoster();
    });
  });
  window.addEventListener("resize", scalePosterToStage);
}

document.addEventListener("DOMContentLoaded", async () => {
  bindCityInput();
  bindPickers();
  const nameInput = document.getElementById("personName");
  if (nameInput) {
    nameInput.addEventListener("input", schedulePosterRefresh);
    nameInput.addEventListener("change", schedulePosterRefresh);
  }
  const isPrint = applyPrintQuery();
  initBirthdateParts();
  document.querySelectorAll('input[name="buyStyle"]').forEach((el) => {
    el.addEventListener("change", updateCheckoutTotal);
  });
  document.querySelectorAll('input[name="buySize"]').forEach((el) => {
    el.addEventListener("change", (ev) => {
      const checked = [...document.querySelectorAll('input[name="buySize"]:checked')];
      if (!checked.length) {
        ev.target.checked = true;
      }
      updateCheckoutTotal();
    });
  });
  if (!isPrint) {
    if (!SIZE_CM[state.size]) state.size = PRICE.baseSize;
    if (!state.sizes.length) state.sizes = [PRICE.baseSize];
    state.sizes = ALL_SIZES.filter((s) => state.sizes.includes(s));
    if (!state.sizes.includes(state.size)) state.size = state.sizes[0] || PRICE.baseSize;
    updateFormPrice();
  }
  document.getElementById("checkoutModal")?.addEventListener("click", (ev) => {
    if (ev.target.id === "checkoutModal") closeCheckout();
  });
  document.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") closeCheckout();
  });
  if (!isPrint) {
    document.getElementById("cityStatus").textContent = "Elche, Comunidad Valenciana, España";
  }
  if (!isPrint) bindLanding();
  if (document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch (e) { /* continue */ }
  }
  await generatePoster();
});

function goToFormulario(ev) {
  if (ev) ev.preventDefault();
  const form = document.getElementById("formulario");
  if (!form) return;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
  if (history.replaceState) history.replaceState(null, "", "#formulario");
  else location.hash = "formulario";
  const first = document.getElementById("personName") || document.getElementById("birthDay");
  window.setTimeout(() => first && first.focus({ preventScroll: true }), 450);
}

function setStickyMode(inForm) {
  const sticky = document.getElementById("stickyCta");
  const buy = sticky && sticky.querySelector(".sticky-buy");
  if (!sticky) return;
  sticky.classList.toggle("mode-create", !inForm);
  sticky.classList.toggle("mode-buy", inForm);
  if (buy) buy.hidden = !inForm;
}

function starIcons(n) {
  const filled = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.6l2.7 6.4 7 .6-5.3 4.5 1.6 6.8L12 17.8 6 20.9l1.6-6.8L2.3 9.6l7-.6z"/></svg>';
  const empty = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 2.6l2.7 6.4 7 .6-5.3 4.5 1.6 6.8L12 17.8 6 20.9l1.6-6.8L2.3 9.6l7-.6z"/></svg>';
  const count = Math.max(0, Math.min(5, Number(n) || 0));
  let html = "";
  for (let i = 1; i <= 5; i++) html += i <= count ? filled : empty;
  return html;
}

function renderOpiniones() {
  const section = document.getElementById("opiniones");
  const list = document.getElementById("opiniones-lista");
  const note = document.getElementById("opiniones-note");
  if (!section || !list) return;
  const items = typeof OPINIONES !== "undefined" && Array.isArray(OPINIONES) ? OPINIONES : [];
  if (!items.length) {
    section.hidden = true;
    return;
  }
  const esMaqueta = typeof OPINIONES_DE_EJEMPLO !== "undefined" && OPINIONES_DE_EJEMPLO === true;
  if (note) {
    note.hidden = !esMaqueta;
  }
  if (esMaqueta) {
    section.setAttribute("data-opiniones-ejemplo", "true");
  }
  list.innerHTML = "";
  items.forEach((op) => {
    const art = document.createElement("article");
    art.className = "opinion-card";
    if (esMaqueta) art.setAttribute("data-ejemplo", "true");
    const stars = document.createElement("div");
    stars.className = "opinion-stars";
    const n = Math.max(0, Math.min(5, Number(op.estrellas) || 0));
    stars.setAttribute("aria-label", n === 1 ? "1 estrella" : `${n} estrellas`);
    stars.innerHTML = starIcons(n);
    const texto = document.createElement("p");
    texto.className = "opinion-text";
    texto.textContent = op.texto || "";
    const meta = document.createElement("p");
    meta.className = "opinion-meta";
    const nombre = op.nombre || "";
    const ciudad = op.ciudad || "";
    meta.textContent = [nombre, ciudad].filter(Boolean).join(", ");
    art.append(stars, texto, meta);
    list.appendChild(art);
  });
}

function bindLanding() {
  renderOpiniones();
  document.querySelectorAll('a[href="#formulario"]').forEach((a) => {
    a.addEventListener("click", goToFormulario);
  });
  const form = document.getElementById("formulario");
  const sticky = document.getElementById("stickyCta");
  const landing = document.querySelector(".landing");
  if (form) {
    const io = new IntersectionObserver((entries) => {
      setStickyMode(entries[0].isIntersecting);
    }, { threshold: 0.16, rootMargin: "-8% 0px -28% 0px" });
    io.observe(form);
  }
  if (sticky && landing) {
    const ho = new IntersectionObserver((entries) => {
      sticky.classList.toggle("hero-visible", entries[0].isIntersecting);
    }, { threshold: 0.35 });
    ho.observe(landing);
    sticky.classList.add("hero-visible");
  }
}
