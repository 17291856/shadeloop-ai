import {
  EMBODIED_PV_REPLACEMENT_CREDIT_KG,
  SHREDDING_RECYCLE_PROCESS_CO2_KG,
  TAIWAN_GRID_CO2_FACTOR,
} from "./pvTriage.js";

export const TAIWAN_SITES = [
  {
    id: "taipei-market",
    name: "台北雙連傳統市場・高齡步行廊道",
    district: "台北市大同區",
    description: "早市與午間採買高齡族群密集，缺乏連續樹蔭，柏油路面蓄熱顯著。",
    defaultTempC: 35.5,
    defaultHumidityPct: 72,
    defaultPanels: 12,
    shadeFactor: 0.92,
  },
  {
    id: "kaohsiung-bus",
    name: "高雄鳳山公車候車與通學熱點",
    district: "高雄市鳳山區",
    description: "午後西曬強烈、輻射熱高，通勤族與學生候車曝曬風險高。",
    defaultTempC: 36.8,
    defaultHumidityPct: 68,
    defaultPanels: 10,
    shadeFactor: 0.95,
  },
  {
    id: "taichung-park",
    name: "台中草悟道社區綠廊休憩節點",
    district: "台中市西區",
    description: "步道斷點處日照直射，結合社區休憩與單車補水休息站。",
    defaultTempC: 34.0,
    defaultHumidityPct: 64,
    defaultPanels: 8,
    shadeFactor: 0.9,
  },
];

function clamp(num, min, max) {
  const n = Number(num);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function round1(num) {
  return Math.round(num * 10) / 10;
}

/**
 * 計算台灣夏季晴日指定小時（07:00–18:00）的太陽高度角與日射量推估。
 */
export function computeSolarGeometry(hourInput) {
  const hour = clamp(hourInput ?? 13, 7, 18);
  // 近似台灣北緯 23.5–25° 夏季日間日照曲線（正午 12:30 接近天頂角高點）
  const solarNoon = 12.5;
  const distFromNoon = Math.abs(hour - solarNoon);
  const normalized = clamp(1 - distFromNoon / 6.0, 0, 1);
  const elevationDeg = round1(16 + Math.sin((normalized * Math.PI) / 2) * 68); // 16° ~ 84°
  const irradianceWm2 = Math.round(180 + Math.pow(Math.sin((normalized * Math.PI) / 2), 1.35) * 820);
  const azimuthNorm = round1((hour - 7) / 11); // 0 (東) -> 1 (西)
  const shadowOffsetFactor = round1(Math.cos((elevationDeg * Math.PI) / 180) * 1.4);

  return {
    hour,
    elevationDeg,
    irradianceWm2,
    azimuthNorm,
    shadowOffsetFactor,
  };
}

/**
 * 簡化體感熱指標推估（結合氣溫與相對濕度對人體散熱影響）。
 */
function estimateApparentTempC(tempC, humidityPct) {
  const rh = clamp(humidityPct, 30, 98);
  const t = clamp(tempC, 20, 45);
  if (t < 27) {
    return round1(t + (rh - 55) * 0.03);
  }
  const humidityPenalty = Math.max(0, (rh - 50) * 0.14) * ((t - 26) / 10);
  return round1(t + humidityPenalty);
}

/**
 * 執行 AI 街區微氣候降溫與能量自給模擬。
 */
export function simulateMicroclimate(params = {}) {
  const site =
    TAIWAN_SITES.find((s) => s.id === params.siteId) || TAIWAN_SITES[0];
  const hour = clamp(params.hour ?? 13, 7, 18);
  const ambientTempC = clamp(params.ambientTempC ?? site.defaultTempC, 24, 42);
  const humidityPct = clamp(params.humidityPct ?? site.defaultHumidityPct, 40, 95);
  const panelCount = Math.round(clamp(params.panelCount ?? site.defaultPanels, 4, 24));
  const gradeARetentionPct = clamp(params.gradeARetentionPct ?? 78, 45, 95);
  const ratedPanelWatt = clamp(params.ratedPanelWatt ?? 340, 200, 500);

  const solar = computeSolarGeometry(hour);
  const baselineHeatIndexC = estimateApparentTempC(ambientTempC, humidityPct);

  // AI 濕度感知調適決策（台灣高濕防悶熱關鍵邏輯）
  let aiMode;
  let aiModeLabel;
  let aiDecisionReason;
  let mistActive = false;
  let fanActive = false;
  let coolingLoadW = 12; // 基礎 IoT 微氣候感測＋控制器待機

  if (ambientTempC < 28) {
    aiMode = "STANDBY_SHADE";
    aiModeLabel = "節能純遮陰蓄電模式";
    aiDecisionReason = `目前氣溫 ${ambientTempC}°C 低於 28°C 啟動門檻，僅啟用純遮陰，餘電全數回充離網儲能電池。`;
    coolingLoadW = 12;
  } else if (humidityPct > 78) {
    aiMode = "DRY_AIRFLOW_FAN";
    aiModeLabel = "高濕停霧・純氣流對流模式";
    aiDecisionReason = `相對濕度達 ${humidityPct}%（> 78% 台灣高濕警戒線），AI 主動停用微霧避免濕悶黏膩，改啟低功耗無刷對流風扇加速體表排汗降溫。`;
    fanActive = true;
    coolingLoadW = 12 + panelCount * 11;
  } else {
    aiMode = "MIST_AND_AIRFLOW";
    aiModeLabel = "遮陰 + 脈衝微霧 + 氣流協同降溫";
    aiDecisionReason = `環境高溫 ${ambientTempC}°C 且濕度 ${humidityPct}%（<= 78%），AI 啟動遮陰、間歇超音波微霧蒸發吸熱與氣流導引。`;
    mistActive = true;
    fanActive = true;
    coolingLoadW = 12 + panelCount * 18;
  }

  // 遮陰＋主動調溫體感降幅估算（透明物理模型近似）
  const solarShadeCooling = (solar.irradianceWm2 / 1000) * 3.1 * site.shadeFactor;
  const activeCooling =
    aiMode === "MIST_AND_AIRFLOW"
      ? 2.8 * (1 - Math.max(0, humidityPct - 55) * 0.012)
      : aiMode === "DRY_AIRFLOW_FAN"
      ? 1.7
      : 0.2;
  const scaleBonus = clamp(panelCount / 12, 0.75, 1.15);
  const tempDropC = round1(clamp((solarShadeCooling + activeCooling) * scaleBonus, 0.6, 6.8));
  const cooledHeatIndexC = round1(baselineHeatIndexC - tempDropC);
  const surfaceTempDropC = round1(clamp(6.5 + (solar.irradianceWm2 / 1000) * 11.5 * site.shadeFactor, 4, 19));

  // 退役板發電量（假設 70% 片數為 Grade A 主棚發電、30% 為 Grade B 被動副棚，最少 2 片發電）
  const activePvCount = Math.max(2, Math.round(panelCount * 0.7));
  const passivePvCount = panelCount - activePvCount;
  const perPanelPeakW = ratedPanelWatt * (gradeARetentionPct / 100);
  const generatedW = Math.round(
    activePvCount * perPanelPeakW * (solar.irradianceWm2 / 1000) * 0.84
  );

  const netSurplusW = generatedW - coolingLoadW;
  const selfSufficiencyPct =
    coolingLoadW > 0 ? Math.min(100, Math.round((generatedW / coolingLoadW) * 100)) : 100;
  const netSelfSufficient = generatedW >= coolingLoadW;

  // 日／年／10 年生命週期（LCA）效益估算
  const dailyKwh = round1((activePvCount * perPanelPeakW * 3.4 * 0.82) / 1000);
  const annualKwh = round1(dailyKwh * 320);
  const annualElectricityCo2Kg = round1(annualKwh * TAIWAN_GRID_CO2_FACTOR);
  const tenYearElectricityCo2Kg = round1(annualElectricityCo2Kg * 9); // 以 9 年延壽期保守計算
  const tenYearMaterialCreditKg = round1(panelCount * (EMBODIED_PV_REPLACEMENT_CREDIT_KG + SHREDDING_RECYCLE_PROCESS_CO2_KG));
  const shadeLoopAvoidedCo2Kg = round1(tenYearElectricityCo2Kg + tenYearMaterialCreditKg);
  const directRecycleCo2Kg = round1(panelCount * SHREDDING_RECYCLE_PROCESS_CO2_KG);
  const avoidedWasteKg = round1(panelCount * 20.5);

  return {
    site,
    solar,
    inputs: {
      hour,
      ambientTempC,
      humidityPct,
      panelCount,
      gradeARetentionPct,
    },
    aiMode,
    aiModeLabel,
    aiDecisionReason,
    mistActive,
    fanActive,
    baselineHeatIndexC,
    cooledHeatIndexC,
    tempDropC,
    surfaceTempDropC,
    activePvCount,
    passivePvCount,
    generatedW,
    coolingLoadW,
    netSurplusW,
    selfSufficiencyPct,
    netSelfSufficient,
    dailyKwh,
    annualKwh,
    annualCo2Kg: annualElectricityCo2Kg,
    lca: {
      avoidedWasteKg,
      tenYearElectricityCo2Kg,
      tenYearMaterialCreditKg,
      shadeLoopAvoidedCo2Kg,
      directRecycleCo2Kg,
    },
  };
}
