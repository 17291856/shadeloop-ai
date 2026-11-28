import { TAIWAN_SITES, simulateMicroclimate } from "./microclimate.js";
import { PRESET_PANELS, evaluatePanelSecondLife } from "./pvTriage.js";

const siteSelector = document.getElementById("site-selector");
const siteDesc = document.getElementById("site-desc");
const hourSlider = document.getElementById("hour-slider");
const tempSlider = document.getElementById("temp-slider");
const humiditySlider = document.getElementById("humidity-slider");
const panelCountSlider = document.getElementById("panel-count-slider");
const retentionSlider = document.getElementById("retention-slider");

const hourVal = document.getElementById("hour-val");
const tempVal = document.getElementById("temp-val");
const humidityVal = document.getElementById("humidity-val");
const panelCountVal = document.getElementById("panel-count-val");
const retentionVal = document.getElementById("retention-val");

const aiDecisionBox = document.getElementById("ai-decision-box");
const aiModeBadge = document.getElementById("ai-mode-badge");
const aiModeReason = document.getElementById("ai-mode-reason");

const svgSun = document.getElementById("svg-sun");
const svgRay1 = document.getElementById("svg-ray-1");
const svgRay2 = document.getElementById("svg-ray-2");
const svgShadow = document.getElementById("svg-shadow");
const svgMistGroup = document.getElementById("svg-mist-group");
const svgFanGroup = document.getElementById("svg-fan-group");
const svgTempOut = document.getElementById("svg-temp-out");
const svgTempIn = document.getElementById("svg-temp-in");
const svgFooterCaption = document.getElementById("svg-footer-caption");

const kpiDrop = document.getElementById("kpi-drop");
const kpiSurface = document.getElementById("kpi-surface");
const kpiPower = document.getElementById("kpi-power");
const kpiSelf = document.getElementById("kpi-self");
const kpiDaily = document.getElementById("kpi-daily");
const kpiAnnualCo2 = document.getElementById("kpi-annual-co2");
const kpiTenYear = document.getElementById("kpi-ten-year");
const kpiWaste = document.getElementById("kpi-waste");

// Section 2 elements
const panelPresetsWrap = document.getElementById("panel-presets");
const pvRetention = document.getElementById("pv-retention");
const pvCrack = document.getElementById("pv-crack");
const pvBacksheet = document.getElementById("pv-backsheet");
const pvFrame = document.getElementById("pv-frame");
const pvWatt = document.getElementById("pv-watt");
const pvWeight = document.getElementById("pv-weight");

const pvRetentionVal = document.getElementById("pv-retention-val");
const pvCrackVal = document.getElementById("pv-crack-val");
const pvBacksheetVal = document.getElementById("pv-backsheet-val");
const gradeBadge = document.getElementById("grade-badge");
const gradeTitle = document.getElementById("grade-title");
const gradeRoute = document.getElementById("grade-route");
const healthScoreText = document.getElementById("health-score-text");
const healthMeterFill = document.getElementById("health-meter-fill");
const triageReasons = document.getElementById("triage-reasons");
const pvYears = document.getElementById("pv-years");
const pvUsableWatt = document.getElementById("pv-usable-watt");
const pvWaste = document.getElementById("pv-waste");
const pvCo2 = document.getElementById("pv-co2");
const applyToSiteBtn = document.getElementById("apply-to-site-btn");
const resetAllBtn = document.getElementById("reset-all-btn");

// Section 3 elements
const lcaPanelCount = document.getElementById("lca-panel-count");
const lcaBarAText = document.getElementById("lca-bar-a-text");
const lcaBarBRect = document.getElementById("lca-bar-b-rect");
const lcaBarBText = document.getElementById("lca-bar-b-text");

let currentSiteId = TAIWAN_SITES[0].id;
let lastPanelEval = null;

function initSitePills() {
  siteSelector.innerHTML = "";
  for (const site of TAIWAN_SITES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-btn ${site.id === currentSiteId ? "active" : ""}`;
    btn.textContent = site.name.split("・")[0];
    btn.dataset.siteId = site.id;
    btn.addEventListener("click", () => {
      currentSiteId = site.id;
      for (const other of siteSelector.querySelectorAll(".pill-btn")) {
        other.classList.toggle("active", other.dataset.siteId === currentSiteId);
      }
      tempSlider.value = String(site.defaultTempC);
      humiditySlider.value = String(site.defaultHumidityPct);
      panelCountSlider.value = String(site.defaultPanels);
      renderMicroclimate();
    });
    siteSelector.appendChild(btn);
  }
}

function initPanelPresets() {
  panelPresetsWrap.innerHTML = "";
  for (const [idx, preset] of PRESET_PANELS.entries()) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `pill-btn ${idx === 0 ? "active" : ""}`;
    btn.textContent = preset.label;
    btn.dataset.presetId = preset.id;
    btn.addEventListener("click", () => {
      for (const other of panelPresetsWrap.querySelectorAll(".pill-btn")) {
        other.classList.toggle("active", other.dataset.presetId === preset.id);
      }
      pvRetention.value = String(preset.powerRetentionPct);
      pvCrack.value = String(preset.microCrackPct);
      pvBacksheet.value = String(preset.backsheetHealth);
      pvFrame.checked = preset.frameIntact;
      pvWatt.value = String(preset.ratedWatt);
      pvWeight.value = String(preset.weightKg);
      renderTriage();
    });
    panelPresetsWrap.appendChild(btn);
  }
}

function renderMicroclimate() {
  const hour = Number(hourSlider.value);
  const ambientTempC = Number(tempSlider.value);
  const humidityPct = Number(humiditySlider.value);
  const panelCount = Number(panelCountSlider.value);
  const gradeARetentionPct = Number(retentionSlider.value);

  hourVal.textContent = `${String(hour).padStart(2, "0")}:00`;
  tempVal.textContent = `${ambientTempC.toFixed(1)}°C`;
  humidityVal.textContent = `${humidityPct}%`;
  panelCountVal.textContent = `${panelCount} 片`;
  retentionVal.textContent = `${gradeARetentionPct}%`;

  const sim = simulateMicroclimate({
    siteId: currentSiteId,
    hour,
    ambientTempC,
    humidityPct,
    panelCount,
    gradeARetentionPct,
  });

  siteDesc.textContent = `${sim.site.district}｜${sim.site.description}`;
  aiModeBadge.textContent = `AI 決策：${sim.aiModeLabel}`;
  aiModeReason.textContent = sim.aiDecisionReason;
  aiDecisionBox.className = "ai-decision-box";
  if (sim.aiMode === "DRY_AIRFLOW_FAN") aiDecisionBox.classList.add("mode-dry");
  if (sim.aiMode === "STANDBY_SHADE") aiDecisionBox.classList.add("mode-standby");

  // Update SVG Sun & Shadow
  const sunX = 110 + sim.solar.azimuthNorm * 420;
  const sunY = 95 - (sim.solar.elevationDeg / 84) * 58;
  svgSun.setAttribute("cx", sunX.toFixed(0));
  svgSun.setAttribute("cy", sunY.toFixed(0));
  svgRay1.setAttribute("x1", sunX.toFixed(0));
  svgRay1.setAttribute("y1", sunY.toFixed(0));
  svgRay2.setAttribute("x1", sunX.toFixed(0));
  svgRay2.setAttribute("y1", sunY.toFixed(0));

  const shift = (0.5 - sim.solar.azimuthNorm) * 85;
  svgShadow.setAttribute(
    "points",
    `${165 + shift},255 ${475 + shift},255 ${495 + shift},269 ${145 + shift},269`
  );

  svgMistGroup.style.display = sim.mistActive ? "inline" : "none";
  svgFanGroup.style.display = sim.fanActive ? "inline" : "none";
  svgTempOut.textContent = `${sim.baselineHeatIndexC.toFixed(1)}°C`;
  svgTempIn.textContent = `${sim.cooledHeatIndexC.toFixed(1)}°C`;
  svgFooterCaption.textContent = `日照仰角 ${sim.solar.elevationDeg}° · 日射 ${sim.solar.irradianceWm2} W/m² · ${sim.activePvCount} 片 Grade A 主棚發電 / ${sim.passivePvCount} 片 Grade B 隔熱`;

  kpiDrop.textContent = `-${sim.tempDropC.toFixed(1)}°C`;
  kpiSurface.textContent = `鋪面輻射降溫 -${sim.surfaceTempDropC.toFixed(1)}°C`;
  kpiPower.textContent = `${sim.generatedW.toLocaleString()} W`;
  kpiSelf.textContent = sim.netSelfSufficient
    ? `耗電 ${sim.coolingLoadW} W · 100% 離網自足`
    : `耗電 ${sim.coolingLoadW} W · 自給 ${sim.selfSufficiencyPct}%（由儲能補足）`;
  kpiDaily.textContent = `${sim.dailyKwh} kWh`;
  kpiAnnualCo2.textContent = `年發電減碳 ${sim.annualCo2Kg} kg CO₂e`;
  kpiTenYear.textContent = `${sim.lca.shadeLoopAvoidedCo2Kg.toLocaleString()} kg`;
  kpiWaste.textContent = `延壽免廢棄 ${sim.lca.avoidedWasteKg} kg 光電板`;

  // Update LCA comparison bar
  lcaPanelCount.textContent = String(panelCount);
  lcaBarAText.textContent = `-${sim.lca.directRecycleCo2Kg.toLocaleString()} kg CO₂e（純耗能排碳）`;
  const ratioWidth = Math.min(440, Math.max(180, (sim.lca.shadeLoopAvoidedCo2Kg / 20000) * 420));
  lcaBarBRect.setAttribute("width", ratioWidth.toFixed(0));
  lcaBarBText.textContent = `+${sim.lca.shadeLoopAvoidedCo2Kg.toLocaleString()} kg CO₂e 避免排放`;
}

function renderTriage() {
  const retention = Number(pvRetention.value);
  const crack = Number(pvCrack.value);
  const backsheet = Number(pvBacksheet.value);
  const frameIntact = pvFrame.checked;
  const ratedWatt = Number(pvWatt.value);
  const weightKg = Number(pvWeight.value);

  pvRetentionVal.textContent = `${retention}%`;
  pvCrackVal.textContent = `${crack}%`;
  pvBacksheetVal.textContent = `${backsheet}%`;

  const result = evaluatePanelSecondLife({
    powerRetentionPct: retention,
    microCrackPct: crack,
    backsheetHealth: backsheet,
    frameIntact,
    ratedWatt,
    weightKg,
  });
  lastPanelEval = result;

  gradeBadge.textContent = result.grade;
  gradeBadge.className = "grade-badge";
  if (result.grade === "Grade A") gradeBadge.classList.add("grade-a");
  else if (result.grade === "Grade B") gradeBadge.classList.add("grade-b");
  else gradeBadge.classList.add("grade-c");

  gradeTitle.textContent = result.title;
  gradeRoute.textContent = result.routeDescription;
  healthScoreText.textContent = `${result.healthIndex} / 100`;
  healthMeterFill.style.width = `${result.healthIndex}%`;
  healthMeterFill.style.background =
    result.grade === "Grade A" ? "#1b5e4b" : result.grade === "Grade B" ? "#d47a16" : "#c8432b";

  triageReasons.innerHTML = "";
  for (const r of result.reasons) {
    const li = document.createElement("li");
    li.textContent = r;
    triageReasons.appendChild(li);
  }

  pvYears.textContent = result.extendedYears > 0 ? `+${result.extendedYears} 年` : "0 年（拆解）";
  pvUsableWatt.textContent = `${result.usableWatt} W`;
  pvWaste.textContent = `${result.avoidedWasteKg} kg`;
  pvCo2.textContent = `${result.lifetimeAvoidedCo2Kg.toLocaleString()} kg`;

  applyToSiteBtn.disabled = result.grade === "Grade C";
  applyToSiteBtn.textContent =
    result.grade === "Grade C"
      ? "Grade C 安全淘汰，不可套用至街區棚架"
      : "套用此板效率至上方街區模擬 ↑";
}

for (const el of [hourSlider, tempSlider, humiditySlider, panelCountSlider, retentionSlider]) {
  el.addEventListener("input", renderMicroclimate);
}

for (const el of [pvRetention, pvCrack, pvBacksheet, pvFrame, pvWatt, pvWeight]) {
  el.addEventListener("input", renderTriage);
  el.addEventListener("change", renderTriage);
}

applyToSiteBtn.addEventListener("click", () => {
  if (!lastPanelEval || lastPanelEval.grade === "Grade C") return;
  retentionSlider.value = String(
    Math.min(92, Math.max(50, lastPanelEval.inputs.powerRetentionPct))
  );
  renderMicroclimate();
  document.getElementById("sec-microclimate").scrollIntoView({ behavior: "smooth" });
});

resetAllBtn.addEventListener("click", () => {
  currentSiteId = TAIWAN_SITES[0].id;
  initSitePills();
  hourSlider.value = "13";
  tempSlider.value = String(TAIWAN_SITES[0].defaultTempC);
  humiditySlider.value = String(TAIWAN_SITES[0].defaultHumidityPct);
  panelCountSlider.value = String(TAIWAN_SITES[0].defaultPanels);
  retentionSlider.value = "78";

  const first = PRESET_PANELS[0];
  initPanelPresets();
  pvRetention.value = String(first.powerRetentionPct);
  pvCrack.value = String(first.microCrackPct);
  pvBacksheet.value = String(first.backsheetHealth);
  pvFrame.checked = first.frameIntact;
  pvWatt.value = String(first.ratedWatt);
  pvWeight.value = String(first.weightKg);

  renderMicroclimate();
  renderTriage();
});

initSitePills();
initPanelPresets();
renderMicroclimate();
renderTriage();
