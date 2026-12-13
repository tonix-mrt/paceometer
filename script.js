const speedSlider = document.getElementById("speedSlider");
const speedValue = document.getElementById("speedValue");
const deltaSlider = document.getElementById("deltaSlider");
const deltaValue = document.getElementById("deltaValue");
const deltaLabels = document.querySelectorAll(".delta-label");
const distancePills = document.querySelectorAll("#distancePills .pill");
const distLabels = document.querySelectorAll(".dist-label");
const modeButtons = document.querySelectorAll("#dialModeToggle .mode-btn");

const paceGauge = document.getElementById("paceGauge");

const compSpeedA = document.getElementById("compSpeedA");
const compTimeA = document.getElementById("compTimeA");
const compSpeedB = document.getElementById("compSpeedB");
const compTimeB = document.getElementById("compTimeB");
const savedTimeEl = document.getElementById("savedTime");

const effectBadge = document.getElementById("effectBadge");
const effectBar = document.getElementById("effectBar");
const effectCaption = document.getElementById("effectCaption");
const chartSvg = document.getElementById("hyperbolaChart");

let currentDistance = 100; // km
let dialMode = "speed"; // "speed" (km/h linear) | "pace" (Min/dist linear)
const MIN_V = 30;
const MAX_V = 220;

// Classic car dial sweep: -135 deg (bottom-left) to +135 deg (bottom-right)
const START_ANGLE = -135;
const END_ANGLE = 135;

function minutesFor(distanceKm, speedKmh) {
  return (distanceKm / speedKmh) * 60;
}

function formatMinutes(mins) {
  if (mins >= 120) {
    const h = Math.floor(mins / 60);
    const m = Math.round(mins % 60);
    return `${h} Std. ${m} Min.`;
  }
  return `${mins.toFixed(1).replace(".", ",")} Min.`;
}

function formatShortPace(mins) {
  if (mins >= 100) return `${Math.round(mins)}`;
  if (mins >= 20) return `${Math.round(mins)}`;
  return mins.toFixed(1).replace(".", ",");
}

function formatSaved(savedMins) {
  const totalSeconds = Math.round(savedMins * 60);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) {
    return `${secs} Sek.`;
  }
  return `${mins} Min. ${secs} Sek.`;
}

function speedToAngle(v) {
  if (dialMode === "speed") {
    // Linear km/h scale
    const ratio = (v - MIN_V) / (MAX_V - MIN_V);
    return START_ANGLE + ratio * (END_ANGLE - START_ANGLE);
  } else {
    // Linear Pace (minutes) scale: high minutes on left, low minutes on right
    const maxT = minutesFor(currentDistance, MIN_V);
    const minT = minutesFor(currentDistance, MAX_V);
    const t = minutesFor(currentDistance, v);
    const ratio = (maxT - t) / (maxT - minT);
    return START_ANGLE + ratio * (END_ANGLE - START_ANGLE);
  }
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx, cy, r, startAngle, endAngle) {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function renderDial(speedA, speedB) {
  const cx = 180;
  const cy = 165;
  const rOuter = 132;
  const rInner = 88;

  const angleA = speedToAngle(speedA);
  const angleB = speedToAngle(Math.min(MAX_V, speedB));

  // Major speed ticks
  const majorSpeeds = [30, 40, 50, 60, 80, 100, 120, 140, 160, 180, 200, 220];
  let outerTicksSvg = "";
  let innerTicksSvg = "";

  // Minor ticks every 10 km/h
  for (let v = MIN_V; v <= MAX_V; v += 10) {
    const ang = speedToAngle(v);
    const isMajor = majorSpeeds.includes(v);
    const p1 = polarToCartesian(cx, cy, rOuter, ang);
    const p2 = polarToCartesian(cx, cy, isMajor ? rOuter - 12 : rOuter - 6, ang);
    outerTicksSvg += `<line x1="${p1.x.toFixed(1)}" y1="${p1.y.toFixed(1)}" x2="${p2.x.toFixed(1)}" y2="${p2.y.toFixed(1)}" stroke="${isMajor ? "#f8fafc" : "#64748b"}" stroke-width="${isMajor ? 2.2 : 1.2}" />`;

    if (isMajor) {
      // Avoid crowding labels at the right end in pace mode
      const showOuterLabel = dialMode === "speed" || [30, 40, 50, 60, 80, 100, 140, 220].includes(v);
      if (showOuterLabel) {
        const lbl = polarToCartesian(cx, cy, rOuter - 24, ang);
        outerTicksSvg += `<text x="${lbl.x.toFixed(1)}" y="${(lbl.y + 4).toFixed(1)}" fill="#f8fafc" font-size="11.5" font-weight="700" text-anchor="middle">${v}</text>`;
      }

      // Inner pace scale (amber)
      const pi1 = polarToCartesian(cx, cy, rInner + 4, ang);
      const pi2 = polarToCartesian(cx, cy, rInner - 5, ang);
      innerTicksSvg += `<line x1="${pi1.x.toFixed(1)}" y1="${pi1.y.toFixed(1)}" x2="${pi2.x.toFixed(1)}" y2="${pi2.y.toFixed(1)}" stroke="#f59e0b" stroke-width="1.6" />`;

      const showInnerLabel = dialMode === "speed" || [30, 40, 50, 60, 80, 100, 140, 220].includes(v);
      if (showInnerLabel) {
        const pLbl = polarToCartesian(cx, cy, rInner - 17, ang);
        const paceVal = formatShortPace(minutesFor(currentDistance, v));
        innerTicksSvg += `<text x="${pLbl.x.toFixed(1)}" y="${(pLbl.y + 3.5).toFixed(1)}" fill="#fbbf24" font-size="10" font-weight="600" text-anchor="middle">${paceVal}</text>`;
      }
    }
  }

  // Highlight +10 km/h arc on outer ring
  const deltaArc = describeArc(cx, cy, rOuter - 3, angleA, angleB);

  const timeA = minutesFor(currentDistance, speedA);

  paceGauge.innerHTML = `
    <defs>
      <radialGradient id="dialBg" cx="50%" cy="45%" r="55%">
        <stop offset="0%" stop-color="#1e293b" />
        <stop offset="85%" stop-color="#0b1120" />
        <stop offset="100%" stop-color="#020617" />
      </radialGradient>
      <linearGradient id="bezelGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#64748b" />
        <stop offset="50%" stop-color="#1e293b" />
        <stop offset="100%" stop-color="#475569" />
      </linearGradient>
    </defs>

    <!-- Metallic outer bezel -->
    <circle cx="${cx}" cy="${cy}" r="146" fill="url(#bezelGrad)" />
    <circle cx="${cx}" cy="${cy}" r="140" fill="url(#dialBg)" stroke="#334155" stroke-width="1.5" />

    <!-- Inner pace ring track -->
    <path d="${describeArc(cx, cy, rInner, START_ANGLE, END_ANGLE)}" fill="none" stroke="rgba(245, 158, 11, 0.22)" stroke-width="2" />

    <!-- Highlight +10 km/h step arc -->
    <path d="${deltaArc}" fill="none" stroke="#34d399" stroke-width="6" stroke-linecap="round" opacity="0.85" />

    <!-- Ticks & labels -->
    ${outerTicksSvg}
    ${innerTicksSvg}

    <!-- Unit labels -->
    <text x="${cx}" y="${cy - 34}" fill="#94a3b8" font-size="10" font-weight="700" letter-spacing="1" text-anchor="middle">KM/H</text>
    <text x="${cx}" y="${cy - 20}" fill="#f59e0b" font-size="9" font-weight="600" text-anchor="middle">MIN / ${currentDistance} KM</text>

    <!-- Digital Odometer / Pace Readout -->
    <rect x="${cx - 64}" y="${cy + 46}" width="128" height="44" rx="8" fill="#020617" stroke="#334155" stroke-width="1.5" />
    <text x="${cx}" y="${cy + 65}" fill="#f8fafc" font-size="15" font-weight="800" font-family="ui-monospace, monospace" text-anchor="middle">${speedA} km/h</text>
    <text x="${cx}" y="${cy + 82}" fill="#fbbf24" font-size="12" font-weight="700" font-family="ui-monospace, monospace" text-anchor="middle">${formatMinutes(timeA)}</text>

    <!-- Classic Red Speedometer Needle -->
    <g transform="rotate(${angleA.toFixed(1)}, ${cx}, ${cy})">
      <polygon points="${cx - 3.5},${cy + 16} ${cx + 3.5},${cy + 16} ${cx + 1.2},${cy - 114} ${cx - 1.2},${cy - 114}" fill="#ef4444" />
      <circle cx="${cx}" cy="${cy}" r="11" fill="#334155" stroke="#94a3b8" stroke-width="2" />
      <circle cx="${cx}" cy="${cy}" r="4.5" fill="#0f172a" />
    </g>
  `;
}

function updateUI() {
  const speedA = Number(speedSlider.value);
  const deltaSpeed = Number(deltaSlider.value);
  const speedB = speedA + deltaSpeed;

  const timeA = minutesFor(currentDistance, speedA);
  const timeB = minutesFor(currentDistance, speedB);
  const saved = timeA - timeB;

  const maxSaved = minutesFor(currentDistance, 30) - minutesFor(currentDistance, 30 + deltaSpeed);
  const ratio = Math.min(100, Math.max(2, (saved / maxSaved) * 100));

  speedValue.textContent = `${speedA} km/h`;
  deltaValue.textContent = `+${deltaSpeed} km/h`;
  deltaLabels.forEach((el) => (el.textContent = `${deltaSpeed}`));
  distLabels.forEach((el) => (el.textContent = `${currentDistance} km`));

  compSpeedA.textContent = `${speedA} km/h`;
  compTimeA.textContent = formatMinutes(timeA);
  compSpeedB.textContent = `${speedB} km/h`;
  compTimeB.textContent = formatMinutes(timeB);
  savedTimeEl.textContent = formatSaved(saved);

  effectBar.style.width = `${ratio.toFixed(1)}%`;
  if (ratio >= 50) {
    effectBadge.textContent = "Sehr hoch";
    effectBadge.style.background = "rgba(16, 185, 129, 0.18)";
    effectBadge.style.color = "#34d399";
    effectCaption.textContent =
      "Bei niedrigem Tempo bringt jede Geschwindigkeitssteigerung eine spürbare Zeitersparnis.";
  } else if (ratio >= 20) {
    effectBadge.textContent = "Mittel";
    effectBadge.style.background = "rgba(56, 189, 248, 0.18)";
    effectBadge.style.color = "#38bdf8";
    effectCaption.textContent =
      `Die Kurve flacht bereits deutlich ab: +${deltaSpeed} km/h sparen nur noch einen Bruchteil der Zeit.`;
  } else if (ratio >= 8) {
    effectBadge.textContent = "Gering";
    effectBadge.style.background = "rgba(245, 158, 11, 0.18)";
    effectBadge.style.color = "#fbbf24";
    effectCaption.textContent =
      "Bei hohem Tempo ist der Zeitgewinn minimal – oft weniger als eine kurze Pause.";
  } else {
    effectBadge.textContent = "Minimal";
    effectBadge.style.background = "rgba(239, 68, 68, 0.18)";
    effectBadge.style.color = "#f87171";
    effectCaption.textContent =
      "Fast kein Zeitgewinn mehr, während Luftwiderstand, Verbrauch und Risiko stark steigen.";
  }

  renderDial(speedA, speedB);
  renderChart(speedA, speedB);
}

function renderChart(speedA, speedB) {
  const W = 760;
  const H = 280;
  const padL = 62;
  const padR = 24;
  const padT = 22;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minV = 30;
  const maxV = Math.max(230, speedB + 10);
  const maxT = minutesFor(currentDistance, minV);

  const xOf = (v) => padL + ((v - minV) / (maxV - minV)) * plotW;
  const yOf = (t) => padT + plotH - (t / maxT) * plotH;

  let pathD = "";
  for (let v = minV; v <= maxV; v += 2) {
    const x = xOf(v);
    const y = yOf(minutesFor(currentDistance, v));
    pathD += v === minV ? `M ${x} ${y}` : ` L ${x} ${y}`;
  }

  const tA = minutesFor(currentDistance, speedA);
  const tB = minutesFor(currentDistance, speedB);
  const xA = xOf(speedA);
  const yA = yOf(tA);
  const xB = xOf(speedB);
  const yB = yOf(tB);

  let gridLines = "";
  for (let i = 0; i <= 4; i++) {
    const tVal = (maxT / 4) * i;
    const y = yOf(tVal);
    gridLines += `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b" stroke-width="1" />
      <text x="${padL - 10}" y="${y + 4}" fill="#94a3b8" font-size="11" text-anchor="end">${Math.round(tVal)} m</text>
    `;
  }

  let xTicks = "";
  for (let v = 40; v <= 220; v += 20) {
    const x = xOf(v);
    xTicks += `
      <line x1="${x}" y1="${padT + plotH}" x2="${x}" y2="${padT + plotH + 5}" stroke="#475569" stroke-width="1" />
      <text x="${x}" y="${padT + plotH + 20}" fill="#94a3b8" font-size="11" text-anchor="middle">${v}</text>
    `;
  }

  chartSvg.innerHTML = `
    ${gridLines}
    <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + plotH}" stroke="#475569" stroke-width="1.5" />
    <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#475569" stroke-width="1.5" />
    ${xTicks}

    <text x="${padL + plotW / 2}" y="${H - 4}" fill="#94a3b8" font-size="12" text-anchor="middle">Geschwindigkeit (km/h)</text>
    <text x="16" y="${padT + plotH / 2}" fill="#94a3b8" font-size="12" text-anchor="middle" transform="rotate(-90, 16, ${padT + plotH / 2})">Fahrzeit (Min.)</text>

    <rect x="${xA}" y="${padT}" width="${xB - xA}" height="${plotH}" fill="rgba(56, 189, 248, 0.12)" />

    <line x1="${xA}" y1="${yA}" x2="${xB}" y2="${yA}" stroke="#34d399" stroke-width="1.5" stroke-dasharray="4 3" />
    <line x1="${xB}" y1="${yA}" x2="${xB}" y2="${yB}" stroke="#34d399" stroke-width="3" />

    <path d="${pathD}" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" />

    <circle cx="${xA}" cy="${yA}" r="6" fill="#0f172a" stroke="#f8fafc" stroke-width="2.5" />
    <circle cx="${xB}" cy="${yB}" r="6" fill="#34d399" stroke="#0f172a" stroke-width="2" />
  `;
}

speedSlider.addEventListener("input", updateUI);
speedSlider.addEventListener("change", updateUI);
deltaSlider.addEventListener("input", updateUI);
deltaSlider.addEventListener("change", updateUI);

distancePills.forEach((btn) => {
  btn.addEventListener("click", () => {
    distancePills.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentDistance = Number(btn.dataset.distance);
    updateUI();
  });
});

modeButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    modeButtons.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    dialMode = btn.dataset.mode;
    updateUI();
  });
});

updateUI();
