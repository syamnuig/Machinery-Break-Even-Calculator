// ---------- Formatters ----------
const fmtMoney = v =>
  isFinite(v)
    ? v.toLocaleString(undefined, {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      })
    : "—";

const fmtMoneyExact = v =>
  isFinite(v)
    ? v.toLocaleString(undefined, {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 2,
      })
    : "—";

const fmtUnits = v =>
  isFinite(v) ? Math.round(v).toLocaleString() : "—";

const fmtPercent = v =>
  isFinite(v) ? v.toFixed(1) + "%" : "—";

// ---------- Elements ----------
const els = {
  purchaseCost: document.getElementById("purchaseCost"),
  usefulLife: document.getElementById("usefulLife"),
  savingPerUnit: document.getElementById("savingPerUnit"),
  extraFixed: document.getElementById("extraFixed"),
  volumePerYear: document.getElementById("volumePerYear"),
  sellingPrice: document.getElementById("sellingPrice"),

  outUnits: document.getElementById("outUnits"),
  outTime: document.getElementById("outTime"),
  outAnnual: document.getElementById("outAnnual"),
  outROI: document.getElementById("outROI"),

  error: document.getElementById("error"),
  chart: document.getElementById("chart"),

  simulateBtn: document.getElementById("simulateBtn"),
  resetBtn: document.getElementById("resetBtn"),
};

// ---------- Input Parsing ----------
function parseInputs() {
  return {
    cost: parseFloat(els.purchaseCost.value),
    life: parseInt(els.usefulLife.value),
    saving: parseFloat(els.savingPerUnit.value),
    extra: parseFloat(els.extraFixed.value),
    volume: parseInt(els.volumePerYear.value),
    price: parseFloat(els.sellingPrice.value),
  };
}

// ---------- Validation ----------
function validate({ cost, life, saving, extra, volume }) {
  els.error.style.display = "none";
  const msgs = [];
  if (isNaN(cost) || cost <= 0) msgs.push("Purchase cost must be positive.");
  if (isNaN(life) || life <= 0) msgs.push("Useful life must be positive.");
  if (isNaN(saving) || saving < 0)
    msgs.push("Saving per unit must be zero or positive.");
  if (isNaN(extra) || extra < 0)
    msgs.push("Extra fixed costs must be zero or positive.");
  if (isNaN(volume) || volume <= 0)
    msgs.push("Production volume must be positive.");

  if (msgs.length) {
    els.error.textContent = msgs.join(" ");
    els.error.style.display = "block";
    return false;
  }
  return true;
}

// ---------- Core Computation ----------
function compute({ cost, life, saving, extra, volume, price }) {
  // Contribution per unit = saving per unit (+ margin if selling price given)
  let contribution = saving;
  if (!isNaN(price) && price > 0) {
    // If selling price is provided, assume contribution = price + saving
    contribution = price - saving > 0 ? price - saving : saving;
  }

  const annualContribution = contribution * volume - extra;
  const breakEvenUnits = contribution > 0 ? cost / contribution : Infinity;
  const breakEvenTime =
    annualContribution > 0 ? cost / annualContribution : Infinity;

  const totalSavings = annualContribution * life;
  const roi = ((totalSavings - cost) / cost) * 100;

  return {
    contribution,
    annualContribution,
    breakEvenUnits,
    breakEvenTime,
    totalSavings,
    roi,
    life,
    cost,
  };
}

// ---------- Render Outputs ----------
function renderOutputs(results) {
  const {
    breakEvenUnits,
    breakEvenTime,
    annualContribution,
    roi,
  } = results;

  els.outUnits.textContent = isFinite(breakEvenUnits)
    ? fmtUnits(breakEvenUnits)
    : "Not achievable";

  els.outTime.textContent = isFinite(breakEvenTime)
    ? breakEvenTime.toFixed(1) + " years"
    : "Not achievable";

  els.outAnnual.textContent = fmtMoneyExact(annualContribution);
  els.outROI.textContent = fmtPercent(roi);

  els.outROI.className =
    "value " + (roi > 0 ? "good" : roi === 0 ? "warn" : "bad");
}

// ---------- Chart Rendering ----------
function drawChart(results) {
  const { life, annualContribution, cost } = results;
  const svg = els.chart;
  const w = 600,
    h = 240,
    pad = 32;

  const years = Array.from({ length: life + 1 }, (_, i) => i);
  const cumSavings = years.map(y => annualContribution * y);
  const cumCosts = years.map(y => cost);

  const minY = Math.min(0, ...cumSavings, ...cumCosts);
  const maxY = Math.max(...cumSavings, ...cumCosts);

  const xMap = x => pad + (x / life) * (w - 2 * pad);
  const yMap = v =>
    h - pad - ((v - minY) / (maxY - minY || 1)) * (h - 2 * pad);

  const parts = [];
  // Axes
  parts.push(
    `<line x1="${pad}" y1="${yMap(0)}" x2="${w - pad}" y2="${yMap(
      0
    )}" stroke="#374151" stroke-width="1"/>`
  );
  parts.push(
    `<line x1="${pad}" y1="${pad}" x2="${pad}" y2="${
      h - pad
    }" stroke="#475569" stroke-width="1"/>`
  );

  // Savings line
  const savingsPath = cumSavings
    .map((v, i) => `${xMap(years[i])},${yMap(v)}`)
    .join(" ");
  parts.push(
    `<polyline points="${savingsPath}" fill="none" stroke="#22c55e" stroke-width="2"/>`
  );

  // Costs line
  const costPath = cumCosts
    .map((v, i) => `${xMap(years[i])},${yMap(v)}`)
    .join(" ");
  parts.push(
    `<polyline points="${costPath}" fill="none" stroke="#ef4444" stroke-width="2"/>`
  );

  // Points with tooltips
  cumSavings.forEach((v, i) => {
    parts.push(
      `<circle cx="${xMap(years[i])}" cy="${yMap(
        v
      )}" r="3" fill="#22c55e"><title>Year ${years[i]}: Savings ${fmtMoneyExact(
        v
      )}</title></circle>`
    );
  });
  cumCosts.forEach((v, i) => {
    parts.push(
      `<circle cx="${xMap(years[i])}" cy="${yMap(
        v
      )}" r="3" fill="#ef4444"><title>Year ${years[i]}: Cost ${fmtMoneyExact(
        v
      )}</title></circle>`
    );
  });

  svg.innerHTML = parts.join("");
}

// ---------- Update ----------
function update() {
  const inputs = parseInputs();
  if (!validate(inputs)) return;
  const results = compute(inputs);
  renderOutputs(results);
  drawChart(results);
}

// ---------- Event Listeners ----------
["purchaseCost", "usefulLife", "savingPerUnit", "extraFixed", "volumePerYear", "sellingPrice"].forEach(
  id => {
    els[id].addEventListener("input", update);
  }
);

els.simulateBtn.addEventListener("click", update);
els.resetBtn.addEventListener("click", () => {
  els.purchaseCost.value = 50000;
  els.usefulLife.value = 5;
  els.savingPerUnit.value = 2;
  els.extraFixed.value = 2000;
  els.volumePerYear.value = 20000;
  els.sellingPrice.value = "";
  update();
});

// ---------- Init ----------
update();