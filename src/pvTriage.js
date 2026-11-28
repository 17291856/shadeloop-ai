/**
 * 循涼網 ShadeLoop AI — 退役光電板二壽命健康分級引擎 (PV Second-Life Triage Engine)
 * 純 ES Module、零外部依賴，提供透明可驗證之工程推估模型。
 */

export const TAIWAN_GRID_CO2_FACTOR = 0.494; // kg CO2e / kWh（台灣經濟部公告電力排碳係數參考值）
export const EMBODIED_PV_REPLACEMENT_CREDIT_KG = 115; // 估算每片再生遮陰板取代新製鋁複合遮陽棚材可避免之隱含碳排 (kg CO2e)
export const SHREDDING_RECYCLE_PROCESS_CO2_KG = 18; // 估算每片退役板直接破碎回收耗能與運輸碳排 (kg CO2e)

export const PRESET_PANELS = [
  {
    id: "fishery-typhoon",
    label: "1. 颱風邊角微裂 12 年漁電板",
    subtitle: "台南七股案場汰換 · 局部微裂但發電仍佳",
    powerRetentionPct: 78,
    microCrackPct: 14,
    backsheetHealth: 86,
    frameIntact: true,
    ratedWatt: 340,
    weightKg: 21.5,
  },
  {
    id: "community-roof",
    label: "2. 社區屋頂汰換 15 年單晶板",
    subtitle: "都市老舊屋頂升級拆下 · 功率降但結構完整",
    powerRetentionPct: 62,
    microCrackPct: 26,
    backsheetHealth: 74,
    frameIntact: true,
    ratedWatt: 280,
    weightKg: 19.0,
  },
  {
    id: "hotspot-damaged",
    label: "3. 嚴重熱斑破損受災板",
    subtitle: "強風撞擊導致鋁框變形與背板老化 · 安全閘門攔截",
    powerRetentionPct: 48,
    microCrackPct: 58,
    backsheetHealth: 36,
    frameIntact: false,
    ratedWatt: 320,
    weightKg: 20.0,
  },
  {
    id: "school-bifacial",
    label: "4. 學校操場換新降效雙面發電板",
    subtitle: "校園屋頂整修汰換 · 雙面透光性佳適合廊道主棚",
    powerRetentionPct: 83,
    microCrackPct: 8,
    backsheetHealth: 91,
    frameIntact: true,
    ratedWatt: 380,
    weightKg: 23.0,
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
 * 評估單片退役太陽能板之二壽命分級與 10 年 LCA 減碳／減廢估算。
 */
export function evaluatePanelSecondLife(input = {}) {
  const powerRetentionPct = clamp(input.powerRetentionPct ?? 75, 0, 100);
  const microCrackPct = clamp(input.microCrackPct ?? 15, 0, 100);
  const backsheetHealth = clamp(input.backsheetHealth ?? 85, 0, 100);
  const frameIntact = Boolean(input.frameIntact ?? true);
  const ratedWatt = clamp(input.ratedWatt ?? 320, 50, 700);
  const weightKg = clamp(input.weightKg ?? 20, 5, 50);

  // 加權 AI 健康指標（功率保持 45% + 低微裂紋 30% + 背板絕緣 25%）
  const crackScore = 100 - microCrackPct;
  const rawIndex =
    powerRetentionPct * 0.45 +
    crackScore * 0.30 +
    backsheetHealth * 0.25 -
    (frameIntact ? 0 : 25);
  const healthIndex = Math.round(clamp(rawIndex, 0, 100));

  const reasons = [];
  let safetyBlocked = false;

  if (!frameIntact) {
    safetyBlocked = true;
    reasons.push("鋁框結構變形或破損，不符街區高架遮陰棚承重安全規範。");
  }
  if (microCrackPct > 45) {
    safetyBlocked = true;
    reasons.push(`EL 電致發光微裂紋面積比達 ${microCrackPct}%（> 45% 安全上限），具熱斑漏電風險。`);
  }
  if (backsheetHealth < 40) {
    safetyBlocked = true;
    reasons.push(`背板絕緣健康度僅 ${backsheetHealth}%（< 40% 安全門檻），遇高濕易絕緣劣化。`);
  }

  let grade;
  let title;
  let routeDescription;
  let extendedYears;
  let usableWatt = 0;

  if (!safetyBlocked && powerRetentionPct >= 70 && healthIndex >= 72) {
    grade = "Grade A";
    title = "自供電微氣候主棚模組";
    routeDescription =
      "電氣絕緣良好且功率保持率 >= 70%，直接編入街區遮陰主棚並聯離網微儲能，供應風扇、超音波微霧與感測器用電。";
    extendedYears = 9;
    usableWatt = round1(ratedWatt * (powerRetentionPct / 100));
    reasons.push(`健康指數 ${healthIndex}/100，實測殘餘出力約 ${usableWatt} W，可穩定離網驅動降溫模組。`);
  } else if (!safetyBlocked && powerRetentionPct >= 45 && healthIndex >= 50) {
    grade = "Grade B";
    title = "被動隔熱遮陰副棚模組";
    routeDescription =
      "雖發電效率已衰減，但雙層鋼化玻璃與鋁框結構完整；改採斷路物理封裝，作為行人廊道抗 UV 與阻隔熱輻射副棚板材。";
    extendedYears = 7;
    usableWatt = 0;
    reasons.push(`健康指數 ${healthIndex}/100，停用高壓發電改作結構隔熱板材，避免浪費完整玻璃鋁框。`);
  } else {
    grade = "Grade C";
    title = "高值材料拆解回收";
    routeDescription =
      "由安全閘門強制攔截，轉送合法回收體系分離玻璃、鋁框、銀與高純度矽，絕不進入街區人流場域。";
    extendedYears = 0;
    usableWatt = 0;
    if (!safetyBlocked) {
      reasons.push(`綜合健康指數 ${healthIndex}/100 或功率保持率不足，不具二壽命上架效益。`);
    }
  }

  // 透明 10 年生命週期（LCA）估算（單片）
  // 假設街區平均等效日照 3.4 小時/天 × 320 天/年 × 系統效率 0.82（僅 Grade A 計入發電減碳）
  const annualCleanKwh =
    grade === "Grade A" ? round1((usableWatt * 3.4 * 320 * 0.82) / 1000) : 0;
  const avoidedWasteKg = grade === "Grade C" ? 0 : round1(weightKg);

  // 二壽命延長期間避免之新遮陽板材碳排 + 延後破碎碳排 + 清潔發電替代碳排
  const materialCredit = grade === "Grade C" ? 0 : EMBODIED_PV_REPLACEMENT_CREDIT_KG;
  const deferredRecycleCredit = grade === "Grade C" ? 0 : SHREDDING_RECYCLE_PROCESS_CO2_KG;
  const electricityCo2Kg = round1(annualCleanKwh * extendedYears * TAIWAN_GRID_CO2_FACTOR);
  const lifetimeAvoidedCo2Kg = round1(materialCredit + deferredRecycleCredit + electricityCo2Kg);

  return {
    grade,
    title,
    routeDescription,
    healthIndex,
    safetyBlocked,
    usableWatt,
    extendedYears,
    avoidedWasteKg,
    annualCleanKwh,
    lifetimeAvoidedCo2Kg,
    reasons,
    inputs: {
      powerRetentionPct,
      microCrackPct,
      backsheetHealth,
      frameIntact,
      ratedWatt,
      weightKg,
    },
  };
}
