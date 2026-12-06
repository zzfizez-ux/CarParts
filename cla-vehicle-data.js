// European CLA generations and the German EQ/48 V launch lineups.
// Sources: ADAC CLA (2013–2019), ADAC 118 facelift, and Mercedes-Benz Media.
// https://assets.adac.de/Autodatenbank/GWInfo/gw0215-mercedes-benz-cla-klasse-2013-2019-bericht.pdf
// https://www.adac.de/rund-ums-fahrzeug/autokatalog/marken-modelle/mercedes-benz/cla/
// https://media.mercedes-benz.com/article/2cbb1f31-888b-4912-b201-793d8eb2bb26
// https://media.mercedes-benz.com/article/3765ffb2-3dc7-4a5f-a2d5-ebc363e8d327
// https://www.mercedes-benz.de/passengercars/models/saloon/cla-electric/overview.html
export const claSeries = {
  CLA: "C117:2013-2019,C118:2019-2025,C174:2025-,C178:2025-",
  "CLA Shooting Brake": "X117:2015-2019,X118:2019-2025,X174:2025-,X178:2026-"
};

const bodyLabels = {
  C117: ["Coupé", "Coupé"], C118: ["Coupé", "Coupé"],
  X117: ["Shooting Brake", "Shooting Brake"], X118: ["Shooting Brake", "Shooting Brake"],
  C174: ["Elektro · Coupé", "Electric coupé"], X174: ["Elektro · Shooting Brake", "Electric Shooting Brake"],
  C178: ["48-V-Hybrid · Coupé", "48 V hybrid coupé"], X178: ["48-V-Hybrid · Shooting Brake", "48 V hybrid Shooting Brake"]
};

export function claBodyLabel(make, model, series) {
  return make === "Mercedes-Benz" && Object.hasOwn(claSeries,model) ? bodyLabels[series] : undefined;
}

export function savedClaSeries(make, model, value) {
  if (make !== "Mercedes-Benz" || !Object.hasOwn(claSeries,model)) return value;
  const phase = String(value).match(/^CLA(?:[- ](?:Klasse|Class)| Shooting Brake)? \((2013|2015|2016|2019|2023|2025)\)$/i)?.[1];
  if (!phase) return value;
  const first = Number(phase) < 2019;
  const body = model === "CLA" ? "C" : "X";
  return body+(first?"117":phase==="2025"?"174":"118");
}

export function newClaEngines(code, year) {
  if (code === "C174" || code === "X174") {
    const electric = [
      "CLA 250+ · 200 kW (272 PS) – Elektro",
      "CLA 350 4MATIC · 260 kW (354 PS) – Elektro"
    ];
    if (year >= 2026 || code === "C174") electric.unshift("CLA 200 · 165 kW (224 PS) – Elektro");
    if (year >= 2026) electric.splice(1,0,"CLA 250 · 200 kW (272 PS) – Elektro");
    return electric;
  }
  if (code === "C178" || code === "X178") return [
    "CLA 180 1,5 Mildhybrid · 100 kW (136 PS)",
    "CLA 200 1,5 Mildhybrid · 120 kW (163 PS)",
    "CLA 200 4MATIC 1,5 Mildhybrid · 120 kW (163 PS)",
    "CLA 220 1,5 Mildhybrid · 140 kW (190 PS)",
    "CLA 220 4MATIC 1,5 Mildhybrid · 140 kW (190 PS)"
  ];
  return null;
}

export function historicalClaEngines(code, year, entries) {
  const first = code.endsWith("117");
  const variants = entries.filter(label => {
    // The early entry listed the later petrol 220 4MATIC under its diesel output.
    if (/^220 4MATIC.*\(170 HP\)/i.test(label)) return false;
    if (first && year < 2016 && /^220 4MATIC/i.test(label)) return false;
    if (first && year < 2014 && /^200 CDI 4MATIC/i.test(label)) return false;
    if (first && year < 2015 && /^250 Sport/i.test(label)) return false;
    if (first && year === 2019 && /^(?:180d|220d|250 Sport)\b/i.test(label)) return false;
    if (!first && year < 2020 && /^250\s*e\b/i.test(label)) return false;
    return !/FWD.*4MATIC|4MATIC.*FWD/i.test(label);
  }).map(label => /^CLA\b/i.test(label) ? label : "CLA "+label.replace(/^(\d{3})([de])\b/i,"$1 $2"));

  if (first) {
    if (year <= 2015) variants.push("AMG CLA 45 4MATIC · 265 kW (360 PS)");
    if (year >= 2015) variants.push("AMG CLA 45 4MATIC · 280 kW (381 PS)");
    if (year >= 2018 && code === "C117") variants.push("CLA 200 1,6 Benzin · 110 kW (150 PS)");
  } else {
    variants.push("AMG CLA 35 4MATIC · 225 kW (306 PS)","AMG CLA 45 S 4MATIC+ · 310 kW (421 PS)");
    if (year <= 2023) variants.push("AMG CLA 45 4MATIC+ · 285 kW (387 PS)");
  }
  return [...new Set(variants)].sort((a,b)=>a.localeCompare(b,"de",{numeric:true}));
}
