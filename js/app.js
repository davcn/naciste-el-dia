const DATA = {
  presidents: [], kings: [], salaries: [], smi: [], housing: [],
  los40: [], music_historic: [], population: [], entertainment: [],
  buying_power: [], ipc: [], tv_shows: [],
  cesta: null, news: [], birthdays: [], milestones: {}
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

const STRIPE_PK = "pk_test_51TBNbBFdO3OA1pKFxKzAdIdd6oqF1So3htsqovmaB1BGX32Bd0pyY8cyR570G2XBPLLAvkyj6FZ9bCxbWvXib5qN00mjxOJFeL";
const STRIPE_PAYMENT_LINK = "https://buy.stripe.com/test_28EbJ1dcF6GK5m354k6Zy00";

const state = {
  style: "lamina",
  size: "40x50",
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
    "juan pablo", "benedicto xvi", "francisco de asis"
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
    milestones: "milestones"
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
      else if (json.population) DATA.population = json.population;
      else if (json.eras) DATA.entertainment = json.eras;
      else if (json.yearly_inflation) {
        DATA.ipc = Object.entries(json.yearly_inflation).map(([year, rate]) => ({
          year: parseInt(year, 10), rate
        }));
      } else if (json.comparisons) DATA.buying_power = json.comparisons;
      else if (json.shows_by_era) DATA.tv_shows = json.shows_by_era;
      else if (json.items && json.items.cafe) DATA.cesta = json;
      else if (json.events) DATA.news = json.events;
      else if (json.people) DATA.birthdays = json.people;
      else if (json.items && !json.items.cafe) DATA.milestones = json.items;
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

function getCesta(year) {
  const bag = DATA.cesta;
  if (!bag || !bag.items) return [];
  const out = [];
  for (const key of ["cafe", "pan", "cine", "super"]) {
    const item = bag.items[key];
    if (!item || !item.years) continue;
    const rec = item.years[String(year)];
    if (!rec) continue;
    let text = null;
    if (rec.pts != null) text = `${Number(rec.pts).toLocaleString("es-ES")} pts`;
    else if (rec.eur != null) {
      text = `${Number(rec.eur).toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 3 })} €`;
    }
    if (!text) continue;
    if (item.unit) text += item.unit;
    out.push({ key, label: item.label, text });
  }
  return out;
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
  const poster = document.getElementById("poster");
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

  [...grid.children].forEach((el) => {
    el.style.gridRow = "";
    el.style.gridColumn = "";
  });

  const visible = (el) => el && !el.hidden && getComputedStyle(el).display !== "none";
  const sky = document.getElementById("skyBox");
  const cesta = document.getElementById("cesta");
  const news = document.getElementById("tileNews");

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
    // Sky 2×2 on the right of the next free row
    let midRow = 0;
    if (visible(sky)) {
      let placed = false;
      for (let r = 0; r < 16 && !placed; r++) {
        if (!cells[r * cols + 2] && !cells[r * cols + 3] && !cells[(r + 1) * cols + 2] && !cells[(r + 1) * cols + 3]) {
          mark(r, 2, 2, 2, sky);
          midRow = r;
          placed = true;
        }
      }
      if (!placed) {
        const [r, c] = findSpot(2, 2);
        mark(r, c, 2, 2, sky);
        midRow = r;
      }
    }
    const rest = [
      document.getElementById("tileTv"),
      document.getElementById("tileCine"),
      news,
      document.getElementById("tileBorn"),
      document.getElementById("tileOlder"),
      document.getElementById("tileBuying"),
      document.getElementById("tileWar")
    ].filter(visible);
    for (const el of rest) {
      const span = (el === news) ? 1 : 1;
      // TV prefers span 2 on the left of the sky
      if (el.id === "tileTv") {
        const [r, c] = findSpot(1, 2);
        mark(r, c, 1, 2, el);
      } else {
        const [r, c] = findSpot(1, span);
        mark(r, c, 1, span, el);
      }
    }
    if (visible(cesta)) {
      const [r] = findSpot(1, 4);
      mark(r, 0, 1, 4, cesta);
    }
  } else {
    // Editorial / lámina / noche (noche hides skyBox)
    if (visible(sky)) {
      const col = style === "lamina" ? 2 : 0;
      mark(0, col, 2, 2, sky);
    }
    const order = (style === "noche"
      ? [
          document.getElementById("tileMoon"),
          document.getElementById("tileWeather"),
          document.getElementById("tileMusic"),
          document.getElementById("tileTv"),
          document.getElementById("tileCine"),
          news,
          document.getElementById("tileBuying"),
          document.getElementById("tileBorn"),
          document.getElementById("tileOlder"),
          document.getElementById("tileWar"),
          cesta
        ]
      : [
          document.getElementById("tileMoon"),
          document.getElementById("tileWeather"),
          document.getElementById("tileMusic"),
          document.getElementById("tileTv"),
          document.getElementById("tileCine"),
          document.getElementById("tileBorn"),
          document.getElementById("tileOlder"),
          document.getElementById("tileBuying"),
          document.getElementById("tileWar"),
          news,
          cesta
        ]
    ).filter(visible);
    for (const el of order) {
      if (el === cesta) {
        const [r] = findSpot(1, 4);
        mark(r, 0, 1, 4, el);
        continue;
      }
      const span = (el === news || (el.id === "tileBuying" && style === "noche")) ? 2 : 1;
      const [r, c] = findSpot(1, span);
      mark(r, c, 1, span, el);
    }
  }

  let maxRow = 0;
  [...grid.children].forEach((el) => {
    if (!visible(el)) return;
    const start = parseInt(el.style.gridRow, 10) || 1;
    const span = /span (\d+)/.test(el.style.gridRow) ? +RegExp.$1 : 1;
    maxRow = Math.max(maxRow, start + span - 1);
  });

  // Stretch one-row tiles so a hidden block never leaves a hole in its row.
  for (let r = 0; r < maxRow; r++) {
    const rowSpanOf = (el) => (/span (\d+)/.test(el.style.gridRow) ? +RegExp.$1 : 1);
    const startOf = (el) => parseInt(el.style.gridRow, 10) || (r + 1);
    for (let c = 0; c < cols; c++) {
      if (cells[r * cols + c]) continue;
      let donor = null;
      for (let j = c - 1; j >= 0; j--) {
        const el = cells[r * cols + j];
        if (el && rowSpanOf(el) === 1 && startOf(el) === r + 1) { donor = el; break; }
      }
      if (!donor) {
        for (let j = c + 1; j < cols; j++) {
          const el = cells[r * cols + j];
          if (el && rowSpanOf(el) === 1 && startOf(el) === r + 1) { donor = el; break; }
        }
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

  grid.style.setProperty("--rows", String(Math.max(maxRow, 1)));
}

function scalePosterToStage() {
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

  const items = getCesta(year);
  const cesta = document.getElementById("cesta");
  const cestaTiles = [...cesta.querySelectorAll(".tile")];
  cestaTiles.forEach((t) => setHidden(t, true));
  items.forEach((it, i) => {
    const tile = cestaTiles[i];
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

async function shareStory() {
  const poster = document.getElementById("poster");
  poster.classList.add("loading");
  enableTeaserMode();
  await new Promise((r) => setTimeout(r, 120));
  const prev = poster.style.transform;
  poster.style.transform = "";
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const canvas = await html2canvas(poster, {
      scale: 3,
      backgroundColor: posterBackground(),
      useCORS: true,
      width: poster.offsetWidth,
      height: poster.offsetHeight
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
    const link = document.createElement("a");
    link.download = "mi-dia-story.jpg";
    link.href = storyCanvas.toDataURL("image/jpeg", 0.95);
    link.click();
    alert("📱 Imagen descargada! Súbela a tu Instagram Story\n\n🔒 Modo teaser activado - los datos bloqueados generan curiosidad!");
  } catch (error) {
    console.error("Story generation failed:", error);
    alert("Error al generar la imagen");
    disableTeaserMode();
  }
  poster.style.transform = prev;
  scalePosterToStage();
  poster.classList.remove("loading");
}

function buyPDF() {
  const dateInput = document.getElementById("birthdate").value;
  if (!STRIPE_PAYMENT_LINK) {
    alert("⚠️ Configura tu Payment Link de Stripe.");
    return;
  }
  window.location.href = STRIPE_PAYMENT_LINK + "?client_reference_id=" + encodeURIComponent(dateInput || "");
}

async function downloadPDF() {
  const poster = document.getElementById("poster");
  const size = SIZE_CM[state.size];
  poster.classList.add("loading");
  const prev = poster.style.transform;
  poster.style.transform = "";
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await new Promise((r) => setTimeout(r, 80));
    const canvas = await html2canvas(poster, {
      scale: 5,
      backgroundColor: posterBackground(),
      useCORS: true,
      width: poster.offsetWidth,
      height: poster.offsetHeight
    });
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ orientation: "portrait", unit: "cm", format: [size.w, size.h] });
    const imgData = canvas.toDataURL("image/jpeg", 0.95);
    pdf.addImage(imgData, "JPEG", 0, 0, size.w, size.h);
    const dateInput = document.getElementById("birthdate").value;
    const city = (state.city.display || "ciudad").toLowerCase().replace(/\s+/g, "-");
    pdf.save(`el-dia-que-naciste-${dateInput}-${city}-${state.style}-${state.size}.pdf`);
  } catch (error) {
    console.error("PDF generation failed:", error);
    alert("Error al generar el PDF");
  }
  poster.style.transform = prev;
  scalePosterToStage();
  poster.classList.remove("loading");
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
      state.size = btn.dataset.size;
      document.querySelectorAll(".size-btn").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      generatePoster();
    });
  });
  window.addEventListener("resize", scalePosterToStage);
}

document.addEventListener("DOMContentLoaded", async () => {
  bindCityInput();
  bindPickers();
  document.getElementById("cityStatus").textContent = "Elche, Comunidad Valenciana, España";
  if (document.fonts && document.fonts.ready) {
    try { await document.fonts.ready; } catch (e) { /* continue */ }
  }
  await generatePoster();
});
