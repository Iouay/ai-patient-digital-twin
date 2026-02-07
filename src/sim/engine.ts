// src/sim/engine.ts
// Digital Twin Simulation Engine (Cardio + Diabetes)
// Hackathon-ready: simple, explainable, consistent outputs.
// DISCLAIMER: Educational demo only. Not medical advice.

export type ScenarioKey = "A" | "B" | "NONE";
export type Sex = "M" | "F";

export type DiseaseMode = "cardio" | "diabetes";

export type PatientInput = {
  age: number; // 18-90
  sex?: Sex; // optional
  bmi: number; // 16-45
  sbp: number; // systolic BP, 90-200
  glucose: number; // mg/dL, 70-250
  cholesterol: number; // mg/dL, 120-320
  smoker: boolean;
};

export type ScenarioResult = {
  scenario: ScenarioKey;

  // scenario metadata (for UI + narration)
  plan_name: string;
  cardio_treatment: string[];
  diabetes_treatment: string[];
  clinician_summary: string; // more technical
  plain_summary: string; // easy english

  months: number[]; // [0..12]
  sbp_curve: number[]; // length 13
  glucose_curve: number[];
  cholesterol_curve: number[];
  bmi_curve: number[];
  cardio_risk_curve: number[]; // 0..100
  diabetes_risk_curve: number[]; // 0..100
  overall_risk_curve: number[]; // 0..100
  risk_score: number; // final overall risk (month 12)
  insights: string[]; // 2-3 lines
};

export type SimulationOutput = {
  scenarios: Record<ScenarioKey, ScenarioResult>;
  winner: ScenarioKey; // scenario with lowest final risk_score
};

export type Treatment = {
  id: string;
  name: string;
  // Targets are changes after "monthsToReach" (negative = improves)
  sbpDeltaTarget?: number;
  glucoseDeltaTarget?: number;
  cholDeltaTarget?: number;
  bmiDeltaTarget?: number;
  monthsToReach?: number;
};

export const cardioTreatments: Treatment[] = [
  { id: "none_c", name: "No cardio meds", sbpDeltaTarget: +6, cholDeltaTarget: +6, monthsToReach: 12 },
  { id: "ace", name: "ACE inhibitor (BP control)", sbpDeltaTarget: -12, monthsToReach: 3 },
  { id: "arb", name: "ARB (BP control)", sbpDeltaTarget: -10, monthsToReach: 3 },
  { id: "ccb", name: "Calcium channel blocker", sbpDeltaTarget: -9, monthsToReach: 3 },
  { id: "thiazide", name: "Thiazide diuretic", sbpDeltaTarget: -8, monthsToReach: 3 },
  { id: "beta", name: "Beta blocker", sbpDeltaTarget: -7, monthsToReach: 4 },
  { id: "statin", name: "Statin (cholesterol control)", cholDeltaTarget: -22, monthsToReach: 4 },
  { id: "ezetimibe", name: "Ezetimibe (LDL support)", cholDeltaTarget: -14, monthsToReach: 4 },
  { id: "lifestyle_c", name: "Cardio lifestyle program", sbpDeltaTarget: -6, cholDeltaTarget: -8, bmiDeltaTarget: -0.5, monthsToReach: 6 },
  { id: "combo_c", name: "BP + cholesterol combo", sbpDeltaTarget: -10, cholDeltaTarget: -16, monthsToReach: 4 },
];

export const diabetesTreatments: Treatment[] = [
  { id: "none_d", name: "No diabetes meds", glucoseDeltaTarget: +10, bmiDeltaTarget: +0.6, monthsToReach: 12 },
  { id: "metformin", name: "Metformin (first-line)", glucoseDeltaTarget: -14, bmiDeltaTarget: -0.4, monthsToReach: 4 },
  { id: "glp1", name: "GLP-1 agonist (glucose + weight)", glucoseDeltaTarget: -24, bmiDeltaTarget: -1.2, monthsToReach: 4 },
  { id: "sglt2", name: "SGLT2 inhibitor (glucose + cardio)", glucoseDeltaTarget: -16, bmiDeltaTarget: -0.6, sbpDeltaTarget: -3, monthsToReach: 4 },
  { id: "dpp4", name: "DPP-4 inhibitor (mild glucose)", glucoseDeltaTarget: -10, monthsToReach: 4 },
  { id: "insulin", name: "Basal insulin (strong glucose)", glucoseDeltaTarget: -28, bmiDeltaTarget: +0.4, monthsToReach: 3 },
  { id: "sulfonylurea", name: "Sulfonylurea (glucose, weight risk)", glucoseDeltaTarget: -18, bmiDeltaTarget: +0.5, monthsToReach: 4 },
  { id: "lifestyle_d", name: "Nutrition + activity program", glucoseDeltaTarget: -12, bmiDeltaTarget: -1.0, monthsToReach: 6 },
  { id: "combo_d", name: "Metformin + GLP-1 combo", glucoseDeltaTarget: -26, bmiDeltaTarget: -1.5, monthsToReach: 4 },
  { id: "intensive_d", name: "Intensive diabetes management", glucoseDeltaTarget: -22, bmiDeltaTarget: -0.8, monthsToReach: 3 },
];

// -------------------------
// Helpers
// -------------------------
function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}

function randn(): number {
  let u = 0,
    v = 0;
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
// Risk scoring (simple + explainable, not clinical)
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

  const raw = 0.25 * ageS + 0.30 * sbpS + 0.20 * cholS + 0.10 * bmiS + 0.10 * glucS + 0.05 * smokeS;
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

function overallRisk(cardio: number, diab: number): number {
  return Math.round(0.55 * cardio + 0.45 * diab);
}

// -------------------------
// Base drift (no meds) + apply treatments
// -------------------------
type EffectParams = {
  sbpDeltaTarget: number;
  sbpMonthsToReach: number;
  glucoseDeltaTarget: number;
  glucoseMonthsToReach: number;
  cholDeltaTarget: number;
  cholMonthsToReach: number;
  bmiDeltaTarget: number;
  bmiMonthsToReach: number;
  sbpNoise: number;
  glucoseNoise: number;
  cholNoise: number;
  bmiNoise: number;
};

function baseDrift(): EffectParams {
  // neutral-ish baseline drift, meds will override
  return {
    sbpDeltaTarget: +4,
    sbpMonthsToReach: 12,
    glucoseDeltaTarget: +6,
    glucoseMonthsToReach: 12,
    cholDeltaTarget: +5,
    cholMonthsToReach: 12,
    bmiDeltaTarget: +0.4,
    bmiMonthsToReach: 12,
    sbpNoise: 1.8,
    glucoseNoise: 3.2,
    cholNoise: 2.4,
    bmiNoise: 0.08,
  };
}

function getTx(list: Treatment[], id: string): Treatment {
  const t = list.find((x) => x.id === id);
  return t ?? list[0];
}

function applyTreatment(par: EffectParams, tx: Treatment): EffectParams {
  const m = clamp(tx.monthsToReach ?? 4, 2, 12);

  const out = { ...par };

  if (typeof tx.sbpDeltaTarget === "number") {
    out.sbpDeltaTarget += tx.sbpDeltaTarget;
    out.sbpMonthsToReach = Math.min(out.sbpMonthsToReach, m);
  }
  if (typeof tx.glucoseDeltaTarget === "number") {
    out.glucoseDeltaTarget += tx.glucoseDeltaTarget;
    out.glucoseMonthsToReach = Math.min(out.glucoseMonthsToReach, m);
  }
  if (typeof tx.cholDeltaTarget === "number") {
    out.cholDeltaTarget += tx.cholDeltaTarget;
    out.cholMonthsToReach = Math.min(out.cholMonthsToReach, m);
  }
  if (typeof tx.bmiDeltaTarget === "number") {
    out.bmiDeltaTarget += tx.bmiDeltaTarget;
    out.bmiMonthsToReach = Math.min(out.bmiMonthsToReach, m);
  }

  return out;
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

// -------------------------
// Narrative + insights
// -------------------------
function buildInsights(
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
  else lines.push("Overall risk stays relatively stable.");

  const drivers = [
    { k: "blood pressure", v: Math.abs(dsbp), sign: dsbp },
    { k: "glucose", v: Math.abs(dgluc), sign: dgluc },
    { k: "cholesterol", v: Math.abs(dchol), sign: dchol },
    { k: "BMI", v: Math.abs(dbmi), sign: dbmi },
  ].sort((a, b) => b.v - a.v);

  const top = drivers[0];
  const dir = top.sign < 0 ? "improves" : "worsens";
  lines.push(`Main driver: ${top.k} ${dir} compared to baseline.`);

  if (scenario === "NONE") lines.push("No-treatment path shows natural risk factor drift.");
  else lines.push("Treatment path actively improves at least one major risk factor.");

  return lines.slice(0, 3);
}

function buildSummaries(args: {
  mode: DiseaseMode;
  planName: string;
  cardioNames: string[];
  diabetesNames: string[];
  delta: { sbp0: number; sbp1: number; gluc0: number; gluc1: number; chol0: number; chol1: number; bmi0: number; bmi1: number; risk0: number; risk1: number };
}) {
  const dsbp = Math.round(args.delta.sbp1 - args.delta.sbp0);
  const dgluc = Math.round(args.delta.gluc1 - args.delta.gluc0);
  const dchol = Math.round(args.delta.chol1 - args.delta.chol0);
  const dbmi = Math.round((args.delta.bmi1 - args.delta.bmi0) * 10) / 10;
  const drisk = Math.round(args.delta.risk1 - args.delta.risk0);

  const clinician_summary = [
    `${args.planName}.`,
    `Cardio tx: ${args.cardioNames.join(", ")}.`,
    `Diabetes tx: ${args.diabetesNames.join(", ")}.`,
    `12-month deltas → SBP ${dsbp >= 0 ? "+" : ""}${dsbp} mmHg, Glucose ${dgluc >= 0 ? "+" : ""}${dgluc} mg/dL, Chol ${dchol >= 0 ? "+" : ""}${dchol} mg/dL, BMI ${dbmi >= 0 ? "+" : ""}${dbmi}.`,
    `Overall risk change: ${drisk >= 0 ? "+" : ""}${drisk} points.`,
  ].join(" ");

  const focus =
    args.mode === "cardio"
      ? "heart disease risk"
      : "diabetes/metabolic risk";

  const plain_summary =
    `This option is optimized for ${focus}. ` +
    `Over 12 months, the model projects changes in blood pressure, glucose, cholesterol and BMI, ` +
    `which shifts the combined risk score.`;

  return { clinician_summary, plain_summary };
}

// -------------------------
// Core simulation (generic, driven by EffectParams)
// -------------------------
function simulateWithParams(input: PatientInput, scenario: ScenarioKey, par: EffectParams, monthsHorizon = 12) {
  const months = Array.from({ length: monthsHorizon + 1 }, (_, i) => i);

  const sbp_curve: number[] = [];
  const glucose_curve: number[] = [];
  const cholesterol_curve: number[] = [];
  const bmi_curve: number[] = [];

  const cardio_risk_curve: number[] = [];
  const diabetes_risk_curve: number[] = [];
  const overall_risk_curve: number[] = [];

  for (const m of months) {
    const sbpT = linInterp(m, 0, par.sbpMonthsToReach, input.sbp, input.sbp + par.sbpDeltaTarget);
    const glucT = linInterp(m, 0, par.glucoseMonthsToReach, input.glucose, input.glucose + par.glucoseDeltaTarget);
    const cholT = linInterp(m, 0, par.cholMonthsToReach, input.cholesterol, input.cholesterol + par.cholDeltaTarget);
    const bmiT = linInterp(m, 0, par.bmiMonthsToReach, input.bmi, input.bmi + par.bmiDeltaTarget);

    const sbp = clamp(sbpT + par.sbpNoise * randn(), 85, 220);
    const gluc = clamp(glucT + par.glucoseNoise * randn(), 60, 300);
    const chol = clamp(cholT + par.cholNoise * randn(), 100, 360);
    const bmi = clamp(bmiT + par.bmiNoise * randn(), 14, 55);

    sbp_curve.push(Math.round(sbp));
    glucose_curve.push(Math.round(gluc));
    cholesterol_curve.push(Math.round(chol));
    bmi_curve.push(Math.round(bmi * 10) / 10);

    const cRisk = cardioRisk({ age: input.age, sbp, cholesterol: chol, bmi, smoker: input.smoker, glucose: gluc });
    const dRisk = diabetesRisk({ age: input.age, glucose: gluc, bmi, sbp });
    const oRisk = overallRisk(cRisk, dRisk);

    cardio_risk_curve.push(cRisk);
    diabetes_risk_curve.push(dRisk);
    overall_risk_curve.push(oRisk);
  }

  const risk_score = overall_risk_curve[overall_risk_curve.length - 1];

  return {
    months,
    sbp_curve,
    glucose_curve,
    cholesterol_curve,
    bmi_curve,
    cardio_risk_curve,
    diabetes_risk_curve,
    overall_risk_curve,
    risk_score,
  };
}

// -------------------------
// Public API for your UI: simulate a combo (cardioTx + diabetesTx)
// -------------------------
export function simulateCombo(
  scenario: ScenarioKey,
  patient: PatientInput,
  mode: DiseaseMode,
  diabetesTxId: string,
  cardioTxId: string,
  monthsHorizon = 12
): ScenarioResult {
  const input = validatePatientInput(patient);

  const dTx = getTx(diabetesTreatments, diabetesTxId);
  const cTx = getTx(cardioTreatments, cardioTxId);

  // Build params
  let par = baseDrift();

  // Mode determines how strongly we "care" about each domain:
  // we apply both treatments always (since doctor selects both),
  // but we slightly amplify the focused domain to make dashboards clearly different.
  const cardioAmpl = mode === "cardio" ? 1.15 : 1.0;
  const diabAmpl = mode === "diabetes" ? 1.15 : 1.0;

  // Apply cardio treatment
  par = applyTreatment(par, {
    ...cTx,
    sbpDeltaTarget: typeof cTx.sbpDeltaTarget === "number" ? cTx.sbpDeltaTarget * cardioAmpl : undefined,
    cholDeltaTarget: typeof cTx.cholDeltaTarget === "number" ? cTx.cholDeltaTarget * cardioAmpl : undefined,
    bmiDeltaTarget: typeof cTx.bmiDeltaTarget === "number" ? cTx.bmiDeltaTarget * cardioAmpl : undefined,
  });

  // Apply diabetes treatment
  par = applyTreatment(par, {
    ...dTx,
    glucoseDeltaTarget: typeof dTx.glucoseDeltaTarget === "number" ? dTx.glucoseDeltaTarget * diabAmpl : undefined,
    bmiDeltaTarget: typeof dTx.bmiDeltaTarget === "number" ? dTx.bmiDeltaTarget * diabAmpl : undefined,
    sbpDeltaTarget: typeof dTx.sbpDeltaTarget === "number" ? dTx.sbpDeltaTarget * diabAmpl : undefined,
  });

  // ScenarioKey NONE means "no active meds": override by using the "no meds" ids if user forced NONE
  if (scenario === "NONE") {
    const dNone = getTx(diabetesTreatments, "none_d");
    const cNone = getTx(cardioTreatments, "none_c");
    par = baseDrift();
    par = applyTreatment(par, dNone);
    par = applyTreatment(par, cNone);
  }

  const sim = simulateWithParams(input, scenario, par, monthsHorizon);

  const insights = buildInsights(scenario, {
    sbp0: input.sbp,
    sbp1: sim.sbp_curve[sim.sbp_curve.length - 1],
    gluc0: input.glucose,
    gluc1: sim.glucose_curve[sim.glucose_curve.length - 1],
    chol0: input.cholesterol,
    chol1: sim.cholesterol_curve[sim.cholesterol_curve.length - 1],
    bmi0: input.bmi,
    bmi1: sim.bmi_curve[sim.bmi_curve.length - 1],
    risk0: sim.overall_risk_curve[0],
    risk1: sim.risk_score,
  });

  const plan_name =
    scenario === "NONE"
      ? "No treatment (natural progression)"
      : `${mode === "cardio" ? "Heart-focused" : "Diabetes-focused"} plan`;

  const cardioNames = [cTx.name];
  const diabetesNames = [dTx.name];

  const { clinician_summary, plain_summary } = buildSummaries({
    mode,
    planName: plan_name,
    cardioNames,
    diabetesNames,
    delta: {
      sbp0: input.sbp,
      sbp1: sim.sbp_curve[sim.sbp_curve.length - 1],
      gluc0: input.glucose,
      gluc1: sim.glucose_curve[sim.glucose_curve.length - 1],
      chol0: input.cholesterol,
      chol1: sim.cholesterol_curve[sim.cholesterol_curve.length - 1],
      bmi0: input.bmi,
      bmi1: sim.bmi_curve[sim.bmi_curve.length - 1],
      risk0: sim.overall_risk_curve[0],
      risk1: sim.risk_score,
    },
  });

  return {
    scenario,
    plan_name,
    cardio_treatment: cardioNames,
    diabetes_treatment: diabetesNames,
    clinician_summary,
    plain_summary,
    months: sim.months,
    sbp_curve: sim.sbp_curve,
    glucose_curve: sim.glucose_curve,
    cholesterol_curve: sim.cholesterol_curve,
    bmi_curve: sim.bmi_curve,
    cardio_risk_curve: sim.cardio_risk_curve,
    diabetes_risk_curve: sim.diabetes_risk_curve,
    overall_risk_curve: sim.overall_risk_curve,
    risk_score: sim.risk_score,
    insights,
  };
}

// -------------------------
// Auto-search best combos (10x10 by default)
// Returns top N combos by lowest risk_score
// -------------------------
export function findTopCombos(
  patient: PatientInput,
  mode: DiseaseMode,
  topN = 3,
  maxDiabetes = 10,
  maxCardio = 10
): Array<{ diabetesTxId: string; cardioTxId: string; score: number }> {
  const dList = diabetesTreatments.slice(0, clamp(maxDiabetes, 1, diabetesTreatments.length));
  const cList = cardioTreatments.slice(0, clamp(maxCardio, 1, cardioTreatments.length));

  const scored: Array<{ diabetesTxId: string; cardioTxId: string; score: number }> = [];

  for (const d of dList) {
    for (const c of cList) {
      const r = simulateCombo("A", patient, mode, d.id, c.id);
      scored.push({ diabetesTxId: d.id, cardioTxId: c.id, score: r.risk_score });
    }
  }

  scored.sort((a, b) => a.score - b.score);
  return scored.slice(0, topN);
}

// Kept for backward compatibility (if you still call it somewhere)
export function simulateAll(input: PatientInput, monthsHorizon = 12): SimulationOutput {
  const safe = validatePatientInput(input);

  const A = simulateCombo("A", safe, "cardio", "metformin", "ace", monthsHorizon);
  const B = simulateCombo("B", safe, "diabetes", "glp1", "statin", monthsHorizon);
  const NONE = simulateCombo("NONE", safe, "cardio", "none_d", "none_c", monthsHorizon);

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
