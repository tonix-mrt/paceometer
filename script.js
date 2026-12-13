const speedSlider = document.getElementById("speedSlider");
const speedValue = document.getElementById("speedValue");
const distancePills = document.querySelectorAll("#distancePills .pill");
const distLabels = document.querySelectorAll(".dist-label");

const gaugeNeedle = document.getElementById("gaugeNeedle");
const paceReadout = document.getElementById("paceReadout");
const readoutSpeed = document.getElementById("readoutSpeed");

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
const STEP = 10; // +10 km/h comparison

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

function formatSaved(savedMins) {
  const totalSeconds = Math.round(savedMins * 60);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) {
    return `${secs} Sek.`;
  }
  return `${mins} Min. ${secs} Sek.`;
}

function updateUI() {
  const speedA = Number(speedSlider.value);
  const speedB = speedA + STEP;

  const timeA = minutesFor(currentDistance, speedA);
  const timeB = minutesFor(currentDistance, speedB);
  const saved = timeA - timeB;

  // Max possible saving for +10 km/h on this distance (at 30 -> 40 km/h)
  const maxSaved = minutesFor(currentDistance, 30) - minutesFor(currentDistance, 40);
  const ratio = Math.min(100, Math.max(2, (saved / maxSaved) * 100));

  // Text readouts
  speedValue.textContent = `${speedA} km/h`;
  distLabels.forEach((el) => (el.textContent = `${currentDistance} km`));
  paceReadout.textContent = formatMinutes(timeA);
  readoutSpeed.textContent = speedA;

  compSpeedA.textContent = `${speedA} km/h`;
  compTimeA.textContent = formatMinutes(timeA);
  compSpeedB.textContent = `${speedB} km/h`;
  compTimeB.textContent = formatMinutes(timeB);
  savedTimeEl.textContent = formatSaved(saved);

  // Gauge needle: map speed 30..220 km/h to -90..+90 deg
  const angle = -90 + ((speedA - 30) / (220 - 30)) * 180;
  gaugeNeedle.setAttribute("transform", `rotate(${angle.toFixed(1)}, 160, 170)`);

  // Effect badge & bar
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
      "Die Kurve flacht bereits deutlich ab: +10 km/h sparen nur noch einen Bruchteil der Zeit.";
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
  const maxV = 230;
  const maxT = minutesFor(currentDistance, minV); // highest time at 30 km/h

  const xOf = (v) => padL + ((v - minV) / (maxV - minV)) * plotW;
  const yOf = (t) => padT + plotH - (t / maxT) * plotH;

  // Build hyperbola path
  let pathD = "";
  for (let v = minV; v <= maxV; v += 2) {
    const x = xOf(v);
    const y = yOf(minutesFor(currentDistance, v));
    pathD += (v === minV ? `M ${x} ${y}` : ` L ${x} ${y}`);
  }

  const tA = minutesFor(currentDistance, speedA);
  const tB = minutesFor(currentDistance, speedB);
  const xA = xOf(speedA);
  const yA = yOf(tA);
  const xB = xOf(speedB);
  const yB = yOf(tB);

  // Horizontal grid lines (4 steps)
  let gridLines = "";
  for (let i = 0; i <= 4; i++) {
    const tVal = (maxT / 4) * i;
    const y = yOf(tVal);
    gridLines += `
      <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#1e293b" stroke-width="1" />
      <text x="${padL - 10}" y="${y + 4}" fill="#94a3b8" font-size="11" text-anchor="end">${Math.round(tVal)} m</text>
    `;
  }

  // Vertical X-axis ticks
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

    <!-- Axis titles -->
    <text x="${padL + plotW / 2}" y="${H - 4}" fill="#94a3b8" font-size="12" text-anchor="middle">Geschwindigkeit (km/h)</text>
    <text x="16" y="${padT + plotH / 2}" fill="#94a3b8" font-size="12" text-anchor="middle" transform="rotate(-90, 16, ${padT + plotH / 2})">Fahrzeit (Min.)</text>

    <!-- Highlighted +10 km/h band -->
    <rect x="${xA}" y="${padT}" width="${xB - xA}" height="${plotH}" fill="rgba(56, 189, 248, 0.12)" />

    <!-- Delta time bracket -->
    <line x1="${xA}" y1="${yA}" x2="${xB}" y2="${yA}" stroke="#34d399" stroke-width="1.5" stroke-dasharray="4 3" />
    <line x1="${xB}" y1="${yA}" x2="${xB}" y2="${yB}" stroke="#34d399" stroke-width="3" />

    <!-- Hyperbola curve -->
    <path d="${pathD}" fill="none" stroke="#38bdf8" stroke-width="3" stroke-linecap="round" />

    <!-- Points A and B -->
    <circle cx="${xA}" cy="${yA}" r="6" fill="#0f172a" stroke="#f8fafc" stroke-width="2.5" />
    <circle cx="${xB}" cy="${yB}" r="6" fill="#34d399" stroke="#0f172a" stroke-width="2" />
  `;
}

speedSlider.addEventListener("input", updateUI);

distancePills.forEach((btn) => {
  btn.addEventListener("click", () => {
    distancePills.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentDistance = Number(btn.dataset.distance);
    updateUI();
  });
});

// Initial render
updateUI();
