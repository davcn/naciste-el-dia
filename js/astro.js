/* Client-side moon and sky chart. Standard hour is 22:00 local; the hour is never printed. */
(function (global) {
  const DEG = Math.PI / 180;
  const RAD = 180 / Math.PI;

  function norm360(x) {
    x = x % 360;
    return x < 0 ? x + 360 : x;
  }

  function toJD(date) {
    return date.getTime() / 86400000 + 2440587.5;
  }

  /**
   * Instant corresponding to a civil clock time in an IANA timezone.
   */
  function zonedTimeToUtc(year, month, day, hour, minute, timeZone) {
    const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0);
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    });

    function tzOffsetMs(ms) {
      const parts = {};
      for (const p of dtf.formatToParts(new Date(ms))) {
        if (p.type !== "literal") parts[p.type] = p.value;
      }
      const asUTC = Date.UTC(
        +parts.year,
        +parts.month - 1,
        +parts.day,
        +parts.hour,
        +parts.minute,
        +parts.second
      );
      return asUTC - ms;
    }

    const offset = tzOffsetMs(utcGuess);
    let utc = Date.UTC(year, month - 1, day, hour, minute, 0) - offset;
    const offset2 = tzOffsetMs(utc);
    if (offset2 !== offset) {
      utc = Date.UTC(year, month - 1, day, hour, minute, 0) - offset2;
    }
    return new Date(utc);
  }

  /* Meeus, Astronomical Algorithms, ch. 48 — illuminated fraction + waxing/waning. */
  function moonAt(date) {
    const jd = toJD(date);
    const T = (jd - 2451545.0) / 36525;
    const D = norm360(
      297.8501921 + 445267.1114034 * T - 0.0018819 * T * T + T * T * T / 545868 - T ** 4 / 113065000
    );
    const M = norm360(
      357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + T ** 3 / 24490000
    );
    const Mp = norm360(
      134.9633964 + 477198.8675055 * T + 0.0087414 * T * T + T ** 3 / 69699 - T ** 4 / 14712000
    );

    const i =
      Math.PI -
      D * DEG -
      6.289 * DEG * Math.sin(Mp * DEG) +
      2.1 * DEG * Math.sin(M * DEG) -
      1.274 * DEG * Math.sin((2 * D - Mp) * DEG) -
      0.658 * DEG * Math.sin((2 * D) * DEG) -
      0.214 * DEG * Math.sin((2 * Mp) * DEG) -
      0.11 * DEG * Math.sin(D * DEG);

    let k = (1 + Math.cos(i)) / 2;
    if (k < 0) k = 0;
    if (k > 1) k = 1;
    const waxing = D < 180;
    const percent = Math.round(k * 100);
    let phase;
    if (percent < 4) phase = "Nueva";
    else if (percent > 96) phase = "Llena";
    else if (waxing) phase = "Creciente";
    else phase = "Menguante";
    return { fraction: k, percent, waxing, phase };
  }


  function moonSVG({ id, fraction, waxing, className }) {
    const uid = String(id || "moon").replace(/[^a-zA-Z0-9_-]/g, "");
    const k = Math.max(0, Math.min(1, Number(fraction) || 0));
    const r = 48, cx = 50, cy = 50;
    /* Spherical phase disc, northern-hemisphere convention:
       waxing is lit on the right, waning on the left.
       Terminator: x(y) = cx - sign*(2k-1)*sqrt(r^2-(y-cy)^2), sign=+1 if waxing.
       The lit region is the area between the lit limb and the terminator. */
    let lit = "";
    if (k >= 0.985) {
      lit = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor"/>`;
    } else if (k > 0.015) {
      const sign = waxing ? 1 : -1;
      const c = 2 * k - 1;
      const N = 48;
      const limb = [];
      const term = [];
      for (let i = 0; i <= N; i++) {
        const y = cy - r + (2 * r * i) / N;
        const s = Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy)));
        limb.push([cx + sign * s, y]);
      }
      for (let i = 0; i <= N; i++) {
        const y = cy + r - (2 * r * i) / N;
        const s = Math.sqrt(Math.max(0, r * r - (y - cy) * (y - cy)));
        term.push([cx - sign * c * s, y]);
      }
      const pts = limb.concat(term);
      const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(2)} ${p[1].toFixed(2)}`).join(" ") + " Z";
      lit = `<path fill="currentColor" d="${d}"/>`;
    }
    return `<svg class="${className || "ico"}" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <clipPath id="${uid}-clip"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>
      </defs>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" opacity="0.18"/>
      <g clip-path="url(#${uid}-clip)">${lit}</g>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="currentColor" stroke-width="2"/>
    </svg>`;
  }

  function sunSVG({ className }) {
    return `<svg class="${className || "ico"}" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="18" fill="currentColor"/>
      <g stroke="currentColor" stroke-width="4" stroke-linecap="round">
        <line x1="50" y1="8" x2="50" y2="22"/>
        <line x1="50" y1="78" x2="50" y2="92"/>
        <line x1="8" y1="50" x2="22" y2="50"/>
        <line x1="78" y1="50" x2="92" y2="50"/>
        <line x1="20.4" y1="20.4" x2="30.3" y2="30.3"/>
        <line x1="69.7" y1="69.7" x2="79.6" y2="79.6"/>
        <line x1="79.6" y1="20.4" x2="69.7" y2="30.3"/>
        <line x1="30.3" y1="69.7" x2="20.4" y2="79.6"/>
      </g>
    </svg>`;
  }

  /* Bright-star catalog: RA hours, Dec degrees, visual mag, Spanish/common name (or null). */
  const STARS = [
    { n: "Sirio", ra: 6.7525, dec: -16.7161, mag: -1.46 },
    { n: "Canopus", ra: 6.3992, dec: -52.6956, mag: -0.74 },
    { n: "Arturo", ra: 14.2610, dec: 19.1822, mag: -0.05 },
    { n: "Rigil Kent", ra: 14.6608, dec: -60.8350, mag: -0.27 },
    { n: "Vega", ra: 18.6156, dec: 38.7836, mag: 0.03 },
    { n: "Capella", ra: 5.2782, dec: 45.9980, mag: 0.08 },
    { n: "Rigel", ra: 5.2423, dec: -8.2017, mag: 0.13 },
    { n: "Proción", ra: 7.6550, dec: 5.2250, mag: 0.34 },
    { n: "Achernar", ra: 1.6286, dec: -57.2368, mag: 0.46 },
    { n: "Betelgeuse", ra: 5.9195, dec: 7.4070, mag: 0.50 },
    { n: "Hadar", ra: 14.0637, dec: -60.3730, mag: 0.61 },
    { n: "Altair", ra: 19.8464, dec: 8.8683, mag: 0.77 },
    { n: "Acrux", ra: 12.4433, dec: -63.0991, mag: 0.77 },
    { n: "Aldebarán", ra: 4.5987, dec: 16.5093, mag: 0.85 },
    { n: "Antares", ra: 16.4901, dec: -26.4319, mag: 0.96 },
    { n: "Espiga", ra: 13.4199, dec: -11.1613, mag: 0.98 },
    { n: "Pólux", ra: 7.7553, dec: 28.0262, mag: 1.14 },
    { n: "Fomalhaut", ra: 22.9608, dec: -29.6222, mag: 1.16 },
    { n: "Deneb", ra: 20.6902, dec: 45.2803, mag: 1.25 },
    { n: "Mimosa", ra: 12.7954, dec: -59.6888, mag: 1.25 },
    { n: "Régulo", ra: 10.1395, dec: 11.9672, mag: 1.35 },
    { n: "Adhara", ra: 6.9771, dec: -28.9721, mag: 1.50 },
    { n: "Castor", ra: 7.5766, dec: 31.8883, mag: 1.58 },
    { n: "Shaula", ra: 17.5601, dec: -37.1038, mag: 1.62 },
    { n: "Bellatrix", ra: 5.4188, dec: 6.3497, mag: 1.64 },
    { n: "Elnath", ra: 5.4382, dec: 28.6075, mag: 1.65 },
    { n: "Alnilam", ra: 5.6036, dec: -1.2019, mag: 1.69 },
    { n: "Alnair", ra: 22.1372, dec: -46.9609, mag: 1.74 },
    { n: "Alnitak", ra: 5.6793, dec: -1.9426, mag: 1.74 },
    { n: "Regor", ra: 8.0753, dec: -47.3366, mag: 1.75 },
    { n: "Alioth", ra: 12.9000, dec: 55.9598, mag: 1.76 },
    { n: "Mirfak", ra: 3.4054, dec: 49.8612, mag: 1.79 },
    { n: "Dubhe", ra: 11.0621, dec: 61.7510, mag: 1.81 },
    { n: "Wezen", ra: 7.1398, dec: -26.3932, mag: 1.83 },
    { n: "Alkaid", ra: 13.7924, dec: 49.3133, mag: 1.85 },
    { n: "Sargas", ra: 17.6219, dec: -42.9978, mag: 1.86 },
    { n: "Avior", ra: 8.3752, dec: -59.5095, mag: 1.86 },
    { n: "Menkalinan", ra: 5.9900, dec: 44.9474, mag: 1.90 },
    { n: "Alhena", ra: 6.6285, dec: 16.3993, mag: 1.93 },
    { n: "Polaris", ra: 2.5303, dec: 89.2641, mag: 1.98 },
    { n: "Mirzam", ra: 6.3783, dec: -17.9559, mag: 1.98 },
    { n: "Alphard", ra: 9.4598, dec: -8.6586, mag: 1.98 },
    { n: "Hamal", ra: 2.1195, dec: 23.4628, mag: 2.00 },
    { n: "Diphda", ra: 0.7265, dec: -17.9866, mag: 2.04 },
    { n: "Nunki", ra: 18.9211, dec: -26.2967, mag: 2.05 },
    { n: "Saiph", ra: 5.7959, dec: -9.6696, mag: 2.07 },
    { n: "Alpheratz", ra: 0.1398, dec: 29.0904, mag: 2.07 },
    { n: "Mirach", ra: 1.1622, dec: 35.6206, mag: 2.07 },
    { n: "Algol", ra: 3.1361, dec: 40.9556, mag: 2.12 },
    { n: "Denebola", ra: 11.8177, dec: 14.5720, mag: 2.14 },
    { n: "Mintaka", ra: 5.5334, dec: -0.2991, mag: 2.23 },
    { n: "Caph", ra: 0.1529, dec: 59.1498, mag: 2.27 },
    { n: "Scheat", ra: 23.0629, dec: 28.0828, mag: 2.42 },
    { n: "Markab", ra: 23.0793, dec: 15.2053, mag: 2.49 },
    { n: "Merak", ra: 11.0307, dec: 56.3824, mag: 2.37 },
    { n: "Phecda", ra: 11.8972, dec: 53.6948, mag: 2.41 },
    { n: "Megrez", ra: 12.2570, dec: 57.0326, mag: 3.31 },
    { n: "Mizar", ra: 13.3987, dec: 54.9254, mag: 2.23 },
    { n: "Enif", ra: 21.7365, dec: 9.8750, mag: 2.38 }
  ];

  const LINES = [
    // Orion
    ["Betelgeuse", "Bellatrix"],
    ["Bellatrix", "Mintaka"],
    ["Mintaka", "Alnilam"],
    ["Alnilam", "Alnitak"],
    ["Alnitak", "Saiph"],
    ["Saiph", "Rigel"],
    ["Rigel", "Mintaka"],
    ["Betelgeuse", "Alnitak"],
    // Gemini
    ["Castor", "Pólux"],
    // Canis Major / Minor
    ["Sirio", "Mirzam"],
    ["Proción", "Pólux"],
    // Big Dipper
    ["Dubhe", "Merak"],
    ["Merak", "Phecda"],
    ["Phecda", "Megrez"],
    ["Megrez", "Alioth"],
    ["Alioth", "Mizar"],
    ["Mizar", "Alkaid"],
    ["Megrez", "Dubhe"],
    // Summer triangle
    ["Vega", "Deneb"],
    ["Deneb", "Altair"],
    ["Altair", "Vega"],
    // Pegasus square
    ["Markab", "Scheat"],
    ["Scheat", "Alpheratz"],
    // Taurus
    ["Aldebarán", "Elnath"]
  ];

  function gmstHours(date) {
    const jd = toJD(date);
    const T = (jd - 2451545.0) / 36525.0;
    let gmst =
      280.46061837 +
      360.98564736629 * (jd - 2451545.0) +
      0.000387933 * T * T -
      T * T * T / 38710000;
    return norm360(gmst) / 15;
  }

  function altaz(raHours, decDeg, lstHours, latDeg) {
    const ha = (lstHours - raHours) * 15 * DEG;
    const dec = decDeg * DEG;
    const lat = latDeg * DEG;
    const sinAlt = Math.sin(dec) * Math.sin(lat) + Math.cos(dec) * Math.cos(lat) * Math.cos(ha);
    const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt)));
    const cosAz = (Math.sin(dec) - Math.sin(alt) * Math.sin(lat)) / (Math.cos(alt) * Math.cos(lat) || 1e-9);
    let az = Math.acos(Math.max(-1, Math.min(1, cosAz)));
    if (Math.sin(ha) > 0) az = 2 * Math.PI - az;
    return { alt: alt * RAD, az: az * RAD };
  }

  function project(alt, az, cx, cy, rHorizon) {
    const z = (90 - alt) / 90;
    const r = z * rHorizon;
    // North up, east right (az from north, clockwise).
    const x = cx + r * Math.sin(az * DEG);
    const y = cy - r * Math.cos(az * DEG);
    return { x, y };
  }

  function starRadius(mag) {
    return Math.max(1.6, 10.6 - mag * 2.2);
  }

  /**
   * Render a zenithal sky chart into `el`.
   * fillMode: "meet" shows the full horizon circle; "cover" / "full" fills the box
   * (stars may continue into the corners). The date is never drawn here.
   */
  function renderSky(el, opts) {
    const lat = opts.lat;
    const lon = opts.lon;
    const date = opts.date;
    const mode = opts.fillMode || "meet";
    const lst = gmstHours(date) + lon / 15;
    const W = 1000, H = 1000;
    const cx = 500, cy = 500, R = 400;

    const placed = {};
    const visible = [];
    for (const s of STARS) {
      const { alt, az } = altaz(s.ra, s.dec, lst, lat);
      if (alt <= 0) continue;
      const p = project(alt, az, cx, cy, R);
      const item = { ...s, alt, az, x: p.x, y: p.y };
      visible.push(item);
      placed[s.n] = item;
    }

    let parts = [];
    parts.push(`<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="${mode === "cover" ? "xMidYMid slice" : "xMidYMid meet"}" role="img" aria-label="Mapa del cielo">`);
    parts.push(`<rect width="${W}" height="${H}" fill="none"/>`);

    // Horizon + altitude rings
    parts.push(`<g fill="none" stroke="currentColor" stroke-opacity="0.35">`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" stroke-width="2.2"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R * 2 / 3}" stroke-width="1" stroke-dasharray="4 8"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R / 3}" stroke-width="1" stroke-dasharray="4 8"/>`);
    parts.push(`<line x1="${cx}" y1="${cy - R}" x2="${cx}" y2="${cy + R}" stroke-width="0.8" stroke-opacity="0.4"/>`);
    parts.push(`<line x1="${cx - R}" y1="${cy}" x2="${cx + R}" y2="${cy}" stroke-width="0.8" stroke-opacity="0.4"/>`);
    parts.push(`</g>`);

    const labels = { N: [cx, cy - R + 28], E: [cx + R - 28, cy], S: [cx, cy + R - 28], O: [cx - R + 28, cy] };
    const anchors = { N: "middle", E: "end", S: "middle", O: "start" };
    const dy = { N: 22, E: 8, S: 0, O: 8 };
    for (const k of Object.keys(labels)) {
      const [x, y] = labels[k];
      parts.push(`<text x="${x}" y="${y + dy[k]}" text-anchor="${anchors[k]}" font-family="Georgia, serif" font-size="28" fill="currentColor" opacity="0.7">${k}</text>`);
    }

    parts.push(`<g stroke="currentColor" stroke-opacity="0.42" stroke-width="1.4" fill="none">`);
    for (const [a, b] of LINES) {
      const pa = placed[a], pb = placed[b];
      if (!pa || !pb) continue;
      parts.push(`<line x1="${pa.x.toFixed(1)}" y1="${pa.y.toFixed(1)}" x2="${pb.x.toFixed(1)}" y2="${pb.y.toFixed(1)}"/>`);
    }
    parts.push(`</g>`);

    for (const s of visible) {
      const r = starRadius(s.mag);
      parts.push(`<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${r.toFixed(2)}" fill="currentColor"/>`);
      if (s.mag <= 1.16 || s.n === "Betelgeuse" || s.n === "Régulo" || s.n === "Polaris") {
        const tx = s.x + r + 8;
        const ty = s.y - 2;
        // Keep labels inside the viewbox
        let lx = Math.min(960, Math.max(40, tx));
        let ly = Math.min(960, Math.max(50, ty));
        if (lx > 30 && lx < 970 && ly > 30 && ly < 980) {
          parts.push(`<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="start" font-family="Georgia, serif" font-size="26" fill="currentColor" opacity="0.92">${s.n}</text>`);
        }
      }
    }

    parts.push(`</svg>`);
    el.innerHTML = parts.join("");
    return { visible, placed };
  }

  global.Astro = {
    zonedTimeToUtc,
    moonAt,
    moonSVG,
    sunSVG,
    renderSky,
    STARS,
    gmstHours,
    altaz
  };
})(typeof window !== "undefined" ? window : global);
