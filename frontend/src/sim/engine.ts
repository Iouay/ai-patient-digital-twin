// src/sim/engine.ts
// Digital Twin Simulation Engine (Cardio + Diabetes)
// Hackathon-ready: simple, explainable, dynamic outputs.
// ⚠️ Not a medical device.

export type ScenarioKey = "A" | "B" | "NONE";
export type Sex = "M" | "F";
export type DiseaseMode = "diabetes" | "cardio";

export type PatientInput = {
  age: number;          // 18-90
  sex?: Sex;            // optional
  bmi: number;          // 16-45
  sbp: number;          // systolic BP, 90-200
  glucose: number;      // mg/dL, 70-250
  cholesterol: number;  // mg/dL, 120-320
  smoker: boolean;
};

export type Treatment = {
  id: string;
  name: string;
  timeToReach: number; // months
  // Effects (targets over time)
  dSbp?: number;       // mmHg
  dChol?: number;      // mg/dL
  dGlucose?: number;   // mg/dL
  dBmi?: number;       // BMI units
  adherence?: number;  // 0..1 (affects noise + realized effect)
  notes?: string;
};

export const diabetesTreatments: Treatment[] = [
  { id: "diet", name: "Lifestyle & diet", timeToReach: 6, dGlucose: -12, dBmi: -0.8, adherence: 0.85 },
  { id: "metformin", name: "Metformin", timeToReach: 3, dGlucose: -20, dBmi: -0.4, adherence: 0.8 },
  { id: "sglt2", name: "SGLT2 inhibitor", timeToReach: 3, dGlucose: -18, dBmi: -0.7, dSbp: -4, adherence: 0.75 },
  { id: "glp1", name: "GLP-1 agonist", timeToReach: 4, dGlucose: -26, dBmi: -1.4, dChol: -6, adherence: 0.7 },
  { id: "dpp4", name: "DPP-4 inhibitor", timeToReach: 3, dGlucose: -14, dBmi: -0.1, adherence: 0.8 },
  { id: "insulin", name: "Basal insulin", timeToReach: 2, dGlucose: -32, dBmi: +0.4, adherence: 0.7 },
  { id: "combo1", name: "Metformin + Lifestyle", timeToReach: 3, dGlucose: -26, dBmi: -1.0, adherence: 0.75 },
  { id: "combo2", name: "Metformin + SGLT2", timeToReach: 3, dGlucose: -30, dBmi: -1.2, dSbp: -5, adherence: 0.7 },
  { id: "intensive", name: "Intensive control", timeToReach: 2, dGlucose: -38, dBmi: -0.6, adherence: 0.6 },
  { id: "none_d", name: "No diabetes treatment", timeToReach: 12, dGlucose: +8, dBmi: +0.3, adherence: 1.0 },
];

export const cardioTreatments: Treatment[] = [
  { id: "lifestyle", name: "Lifestyle (salt/exercise)", timeToReach: 6, dSbp: -8, dChol: -10, dBmi: -0.6, adherence: 0.85 },
  { id: "ace", name: "ACE inhibitor", timeToReach: 3, dSbp: -14, adherence: 0.8 },
  { id: "arb", name: "ARB", timeToReach: 3, dSbp: -12, adherence: 0.8 },
  { id: "ccb", name: "Calcium channel blocker", timeToReach: 3, dSbp: -13, adherence: 0.75 },
  { id: "thiazide", name: "Thiazide diuretic", timeToReach: 3, dSbp: -11, dBmi: -0.2, adherence: 0.75 },
  { id: "statin", name: "Statin", timeToReach: 4, dChol: -22, adherence: 0.8 },
  { id: "combo_bp", name: "BP combo therapy", timeToReach: 2, dSbp: -18, adherence: 0.7 },
  { id: "combo_lipid", name: "Lipid intensive", timeToReach: 3, dChol: -30, adherence: 0.7 },
  { id: "cardio_protect", name: "Cardio-protect bundle", timeToReach: 3, dSbp: -16, dChol: -18, dBmi: -0.5, adherence: 0.7 },
  { id: "none_c", name: "No cardio treatment", timeToReach: 12, dSbp: +5, dChol: +6, adherence: 1.0 },
];

export type ScenarioResult = {
  scenario: ScenarioKey;

  // ✅ dynamic plan info
  plan_name: string;
  cardio_treatment: string[];
  diabetes_treatment: string[];

  clinician_summary: string;
  plain_summary: string;

  months: number[];              // [0..12]
  sbp_curve: number[];           // length 13
  glucose_curve: number[];
  cholesterol_curve: number[];
  bmi_curve: number[];

  cardio_risk_curve: number[];   // 0..100
  diabetes_risk_curve: number[]; // 0..100
  overall_risk_curve: number[];  // 0..100

  risk_score: number;            // final overall risk
  insights: string[];
};

export type SimulationOutput = {
  scenarios: Record<ScenarioKey, ScenarioResult>;
  winner: ScenarioKey;
};

// -------------------------
// Helpers
// -------------------------
function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}

function randn(): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
}

function linInterp(t: number, t0: number, t1: number, v0: number, v1: number) {
  if (t <= t0) return v0;
  if (t >= t1) return v1;
  const a = (t - t0) / (t1 - t0);
  return v0 + a * (v1 - v0);
}

function score01(x: number, lo: number, hi: number) {
  return clamp((x - lo) / (hi - lo), 0, 1);
}

// -------------------------
// Risk scoring (simple, explainable)
// -------------------------
function cardioRisk(p: {
  age: number;
  sbp: number;
  cholesterol: number;
  bmi: number;
  smoker: boolean;
  glucose: number;
}): number {
  const ageS = score01(p.age, 30, 80);
  const sbpS = score01(p.sbp, 110, 170);
  const cholS = score01(p.cholesterol, 160, 280);
  const bmiS = score01(p.bmi, 22, 38);
  const smokeS = p.smoker ? 1 : 0;
  const glucS = score01(p.glucose, 90, 200);

  const raw =
    0.25 * ageS +
    0.30 * sbpS +
    0.20 * cholS +
    0.10 * bmiS +
    0.10 * glucS +
    0.05 * smokeS;

  return Math.round(100 * clamp(raw, 0, 1));
}

function diabetesRisk(p: { age: number; glucose: number; bmi: number; sbp: number }): number {
  const ageS = score01(p.age, 25, 80);
  const glucS = score01(p.glucose, 95, 220);
  const bmiS = score01(p.bmi, 24, 40);
  const sbpS = score01(p.sbp, 110, 170);

  const raw = 0.15 * ageS + 0.55 * glucS + 0.20 * bmiS + 0.10 * sbpS;
  return Math.round(100 * clamp(raw, 0, 1));
}

// -------------------------
// Build “effective deltas” from chosen treatments
// -------------------------
function getTx(list: Treatment[], id: string): Treatment {
  return list.find((t) => t.id === id) ?? list[0];
}

function combineTreatments(cardioTxId: string, diabetesTxId: string) {
  const c = getTx(cardioTreatments, cardioTxId);
  const d = getTx(diabetesTreatments, diabetesTxId);

  // realized effect scaled by adherence
  const aC = c.adherence ?? 0.75;
  const aD = d.adherence ?? 0.75;

  const dSbp = (c.dSbp ?? 0) * aC + (d.dSbp ?? 0) * aD;
  const dChol = (c.dChol ?? 0) * aC + (d.dChol ?? 0) * aD;
  const dGlucose = (d.dGlucose ?? 0) * aD + (c.dGlucose ?? 0) * aC;
  const dBmi = (c.dBmi ?? 0) * aC + (d.dBmi ?? 0) * aD;

  const timeToReach = Math.max(
    2,
    Math.round(((c.timeToReach ?? 4) + (d.timeToReach ?? 4)) / 2)
  );

  // lower adherence -> more noise
  const noiseScale = clamp(1.15 - 0.35 * ((aC + aD) / 2), 0.85, 1.3);

  return {
    cardio: c,
    diabetes: d,
    deltas: { dSbp, dChol, dGlucose, dBmi, timeToReach, noiseScale },
  };
}

// -------------------------
// Core simulation with chosen plans
// -------------------------
export function simulateScenarioWithPlans(
  input: PatientInput,
  scenario: ScenarioKey,
  cardioTxId: string,
  diabetesTxId: string,
  monthsHorizon = 12
): ScenarioResult {
  const months = Array.from({ length: monthsHorizon + 1 }, (_, i) => i);

  // scenario NONE forces “no treatment”
  const cId = scenario === "NONE" ? "none_c" : cardioTxId;
  const dId = scenario === "NONE" ? "none_d" : diabetesTxId;

  const combo = combineTreatments(cId, dId);
  const { dSbp, dChol, dGlucose, dBmi, timeToReach, noiseScale } = combo.deltas;

  const sbp_curve: number[] = [];
  const glucose_curve: number[] = [];
  const cholesterol_curve: number[] = [];
  const bmi_curve: number[] = [];

  const cardio_risk_curve: number[] = [];
  const diabetes_risk_curve: number[] = [];
  const overall_risk_curve: number[] = [];

  // base noise
  const sbpNoise = 1.6 * noiseScale;
  const glucNoise = 3.0 * noiseScale;
  const cholNoise = 2.2 * noiseScale;
  const bmiNoise = 0.07 * noiseScale;

  for (const m of months) {
    const sbpT = linInterp(m, 0, timeToReach, input.sbp, input.sbp + dSbp);
    const glucT = linInterp(m, 0, timeToReach, input.glucose, input.glucose + dGlucose);
    const cholT = linInterp(m, 0, timeToReach, input.cholesterol, input.cholesterol + dChol);
    const bmiT = linInterp(m, 0, timeToReach, input.bmi, input.bmi + dBmi);

    const sbp = clamp(sbpT + sbpNoise * randn(), 85, 220);
    const gluc = clamp(glucT + glucNoise * randn(), 60, 300);
    const chol = clamp(cholT + cholNoise * randn(), 100, 360);
    const bmi = clamp(bmiT + bmiNoise * randn(), 14, 55);

    sbp_curve.push(Math.round(sbp));
    glucose_curve.push(Math.round(gluc));
    cholesterol_curve.push(Math.round(chol));
    bmi_curve.push(Math.round(bmi * 10) / 10);

    const cRisk = cardioRisk({
      age: input.age,
      sbp,
      cholesterol: chol,
      bmi,
      smoker: input.smoker,
      glucose: gluc,
    });
    const dRisk = diabetesRisk({ age: input.age, glucose: gluc, bmi, sbp });

    // default combined risk (can be overridden by mode later)
    const oRisk = Math.round(0.55 * cRisk + 0.45 * dRisk);

    cardio_risk_curve.push(cRisk);
    diabetes_risk_curve.push(dRisk);
    overall_risk_curve.push(oRisk);
  }

  const lastIdx = months.length - 1;
  const risk_score = overall_risk_curve[lastIdx];

  const plan_name =
    scenario === "NONE"
      ? "No treatment (baseline drift)"
      : `${combo.cardio.name} + ${combo.diabetes.name}`;

  const clinician_summary = buildClinicianSummary(input, scenario, combo.cardio, combo.diabetes, {
    sbp12: sbp_curve[lastIdx],
    glu12: glucose_curve[lastIdx],
    chol12: cholesterol_curve[lastIdx],
    bmi12: bmi_curve[lastIdx],
    cardio12: cardio_risk_curve[lastIdx],
    diab12: diabetes_risk_curve[lastIdx],
    overall12: risk_score,
  });

  const plain_summary = buildPlainSummary(input, scenario, combo.cardio, combo.diabetes, {
    sbp12: sbp_curve[lastIdx],
    glu12: glucose_curve[lastIdx],
    chol12: cholesterol_curve[lastIdx],
    bmi12: bmi_curve[lastIdx],
    overall12: risk_score,
  });

  const insights = buildInsights(input, scenario, {
    sbp0: input.sbp,
    sbp1: sbp_curve[lastIdx],
    gluc0: input.glucose,
    gluc1: glucose_curve[lastIdx],
    chol0: input.cholesterol,
    chol1: cholesterol_curve[lastIdx],
    bmi0: input.bmi,
    bmi1: bmi_curve[lastIdx],
    risk0: overall_risk_curve[0],
    risk1: risk_score,
  });

  return {
    scenario,
    plan_name,
    cardio_treatment: [combo.cardio.name],
    diabetes_treatment: [combo.diabetes.name],
    clinician_summary,
    plain_summary,
    months,
    sbp_curve,
    glucose_curve,
    cholesterol_curve,
    bmi_curve,
    cardio_risk_curve,
    diabetes_risk_curve,
    overall_risk_curve,
    risk_score,
    insights,
  };
}

// -------------------------
// Summaries (dynamic)
// -------------------------
function buildClinicianSummary(
  _p: PatientInput,
  scenario: ScenarioKey,
  cardioTx: Treatment,
  diabTx: Treatment,
  out: {
    sbp12: number;
    glu12: number;
    chol12: number;
    bmi12: number;
    cardio12: number;
    diab12: number;
    overall12: number;
  }
) {
  if (scenario === "NONE") {
    return `Baseline drift: SBP ${out.sbp12} mmHg, LDL proxy ${out.chol12} mg/dL, glucose ${out.glu12} mg/dL, BMI ${out.bmi12}. Overall risk ${out.overall12}/100.`;
  }
  return `Plan: ${cardioTx.name} + ${diabTx.name}. Month-12: SBP ${out.sbp12} mmHg, cholesterol ${out.chol12} mg/dL, glucose ${out.glu12} mg/dL, BMI ${out.bmi12}. Risk: cardio ${out.cardio12}/100, diabetes ${out.diab12}/100, overall ${out.overall12}/100.`;
}

function buildPlainSummary(
  _p: PatientInput,
  scenario: ScenarioKey,
  cardioTx: Treatment,
  diabTx: Treatment,
  out: { sbp12: number; glu12: number; chol12: number; bmi12: number; overall12: number }
) {
  if (scenario === "NONE") {
    return `Without treatment, the key health numbers slowly drift in the wrong direction, leading to a higher risk score (${out.overall12}/100) after 12 months.`;
  }
  return `With ${cardioTx.name} + ${diabTx.name}, the simulation shows improved trends over 12 months (risk score ${out.overall12}/100). Lower blood pressure / glucose generally means lower future complications risk (in this simplified model).`;
}

function buildInsights(
  _input: PatientInput,
  scenario: ScenarioKey,
  delta: {
    sbp0: number;
    sbp1: number;
    gluc0: number;
    gluc1: number;
    chol0: number;
    chol1: number;
    bmi0: number;
    bmi1: number;
    risk0: number;
    risk1: number;
  }
): string[] {
  const dsbp = delta.sbp1 - delta.sbp0;
  const dgluc = delta.gluc1 - delta.gluc0;
  const dchol = delta.chol1 - delta.chol0;
  const dbmi = delta.bmi1 - delta.bmi0;

  const lines: string[] = [];

  if (delta.risk1 < delta.risk0 - 5) lines.push("Overall risk decreases over 12 months.");
  else if (delta.risk1 > delta.risk0 + 5) lines.push("Overall risk increases over 12 months.");
  else lines.push("Overall risk remains relatively stable.");

  const drivers = [
    { k: "blood pressure", v: Math.abs(dsbp), sign: dsbp },
    { k: "glucose", v: Math.abs(dgluc), sign: dgluc },
    { k: "cholesterol", v: Math.abs(dchol), sign: dchol },
    { k: "BMI", v: Math.abs(dbmi), sign: dbmi },
  ].sort((a, b) => b.v - a.v);

  const top = drivers[0];
  const dir = top.sign < 0 ? "improves" : "worsens";
  lines.push(`Main driver: ${top.k} ${dir} compared to baseline.`);

  if (scenario === "NONE") lines.push("No-treatment scenario shows gradual drift in risk factors.");
  return lines.slice(0, 3);
}

// -------------------------
// Validation
// -------------------------
export function validatePatientInput(input: PatientInput): PatientInput {
  return {
    age: clamp(Math.round(input.age), 18, 90),
    sex: input.sex,
    bmi: clamp(Number(input.bmi), 16, 45),
    sbp: clamp(Math.round(input.sbp), 90, 200),
    glucose: clamp(Math.round(input.glucose), 70, 250),
    cholesterol: clamp(Math.round(input.cholesterol), 120, 320),
    smoker: Boolean(input.smoker),
  };
}

// For your UI: run A/B/NONE with chosen plans per slot
export function simulateAllWithPlans(
  input: PatientInput,
  plans: Record<ScenarioKey, { cardioTxId: string; diabetesTxId: string }>,
  monthsHorizon = 12
): SimulationOutput {
  const safe = validatePatientInput(input);

  const A = simulateScenarioWithPlans(safe, "A", plans.A.cardioTxId, plans.A.diabetesTxId, monthsHorizon);
  const B = simulateScenarioWithPlans(safe, "B", plans.B.cardioTxId, plans.B.diabetesTxId, monthsHorizon);
  const NONE = simulateScenarioWithPlans(safe, "NONE", plans.NONE.cardioTxId, plans.NONE.diabetesTxId, monthsHorizon);

  const winner: ScenarioKey =
    A.risk_score <= B.risk_score && A.risk_score <= NONE.risk_score
      ? "A"
      : B.risk_score <= A.risk_score && B.risk_score <= NONE.risk_score
      ? "B"
      : "NONE";

  return { scenarios: { A, B, NONE }, winner };
}

// Demo presets
export const demoPatients: Record<string, PatientInput> = {
  "Cardio risk (high BP)": { age: 52, sex: "M", bmi: 31, sbp: 165, glucose: 120, cholesterol: 255, smoker: true },
  "Diabetes risk (high glucose)": { age: 43, sex: "F", bmi: 33, sbp: 138, glucose: 205, cholesterol: 210, smoker: false },
  "Balanced risk (moderate)": { age: 35, sex: "M", bmi: 27, sbp: 128, glucose: 145, cholesterol: 195, smoker: false },
  "Healthy baseline": { age: 28, sex: "F", bmi: 22.5, sbp: 112, glucose: 92, cholesterol: 165, smoker: false },
};

// -------------------------
// Compatibility helpers for Home.tsx
// -------------------------
function overallRiskMode(cardio: number, diab: number, mode: DiseaseMode): number {
  const wC = mode === "cardio" ? 0.65 : 0.35;
  const wD = 1 - wC;
  return Math.round(wC * cardio + wD * diab);
}

export function simulateCombo(
  scenario: ScenarioKey,
  patient: PatientInput,
  mode: DiseaseMode,
  diabetesTxId: string,
  cardioTxId: string,
  monthsHorizon = 12
): ScenarioResult {
  const base = simulateScenarioWithPlans(patient, scenario, cardioTxId, diabetesTxId, monthsHorizon);

  // recompute overall curve + final score based on chosen focus (mode)
  const overall = base.cardio_risk_curve.map((c, i) =>
    overallRiskMode(c, base.diabetes_risk_curve[i], mode)
  );

  return {
    ...base,
    overall_risk_curve: overall,
    risk_score: overall[overall.length - 1],
  };
}

// ✅ FIXED: proper signature + limits (10×10) + matches your Home.tsx call
export function findTopCombos(
  patient: PatientInput,
  mode: DiseaseMode,
  topK = 3,
  diabetesLimit = 10,
  cardioLimit = 10,
  monthsHorizon = 12
): Array<{ diabetesTxId: string; cardioTxId: string; score: number }> {
  const scored: Array<{ diabetesTxId: string; cardioTxId: string; score: number }> = [];

  const dList = diabetesTreatments.slice(0, Math.max(1, diabetesLimit));
  const cList = cardioTreatments.slice(0, Math.max(1, cardioLimit));

  for (const d of dList) {
    for (const c of cList) {
      const r = simulateCombo("A", patient, mode, d.id, c.id, monthsHorizon);
      scored.push({ diabetesTxId: d.id, cardioTxId: c.id, score: r.risk_score });
    }
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, Math.max(1, topK));
}
