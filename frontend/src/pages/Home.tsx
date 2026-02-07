import { useEffect, useMemo, useState } from "react";
import AvatarScene from "../components/AvatarScene";
import DashboardPanel from "../components/DashboardPanel";
import PatientForm from "../components/PatientForm";
import DashboardFocusModal from "../components/DashboardFocusModal";

import type { PatientInput, ScenarioKey, ScenarioResult, DiseaseMode } from "../sim/engine";
import { demoPatients, simulateCombo, findTopCombos, diabetesTreatments, cardioTreatments } from "../sim/engine";

type Slot = {
  key: ScenarioKey;
  diabetesTxId: string;
  cardioTxId: string;
};

export default function Home() {
  const [patient, setPatient] = useState<PatientInput>(demoPatients["Cardio risk (high BP)"]);
  const [mode, setMode] = useState<DiseaseMode>("cardio");

  const [slots, setSlots] = useState<Slot[]>([
    { key: "A", diabetesTxId: "metformin", cardioTxId: "ace" },
    { key: "B", diabetesTxId: "glp1", cardioTxId: "statin" },
    { key: "NONE", diabetesTxId: "none_d", cardioTxId: "none_c" },
  ]);

  const [selected, setSelected] = useState<ScenarioKey>("A");
  const [results, setResults] = useState<Record<ScenarioKey, ScenarioResult> | null>(null);
  const [finding, setFinding] = useState(false);

  // 🔍 dashboard focus modal
  const [focusedScenario, setFocusedScenario] = useState<ScenarioKey | null>(null);

  useEffect(() => {
    const rA = simulateCombo("A", patient, mode, slots[0].diabetesTxId, slots[0].cardioTxId);
    const rB = simulateCombo("B", patient, mode, slots[1].diabetesTxId, slots[1].cardioTxId);
    const rN = simulateCombo("NONE", patient, mode, slots[2].diabetesTxId, slots[2].cardioTxId);
    setResults({ A: rA, B: rB, NONE: rN });
  }, [patient, mode, slots]);

  const winner: ScenarioKey | undefined = useMemo(() => {
    if (!results) return undefined;
    return (["A", "B", "NONE"] as const)
      .map((k) => [k, results[k].risk_score] as const)
      .sort((a, b) => a[1] - b[1])[0][0];
  }, [results]);

  function updateSlot(key: ScenarioKey, patch: Partial<Slot>) {
    setSlots((prev) => prev.map((s) => (s.key === key ? { ...s, ...patch } : s)));
  }

  async function handleFindBest() {
    setFinding(true);
    try {
      // topK=3, search space limited by your engine implementation
      const top = findTopCombos(patient, mode, 3, 10, 10);

      setSlots([
        { key: "A", diabetesTxId: top[0]?.diabetesTxId ?? "metformin", cardioTxId: top[0]?.cardioTxId ?? "ace" },
        { key: "B", diabetesTxId: top[1]?.diabetesTxId ?? "glp1", cardioTxId: top[1]?.cardioTxId ?? "statin" },
        { key: "NONE", diabetesTxId: "none_d", cardioTxId: "none_c" },
      ]);

      setSelected("A");
    } finally {
      setFinding(false);
    }
  }

  // 🎨 theme
  const BG = "#F4EFE4";
  const PANEL = "rgba(255,255,255,0.85)";
  const BORDER = "rgba(17,24,39,0.12)";
  const TEXT = "#111827";
  const MUTED = "rgba(17,24,39,0.65)";

  return (
    <div style={{ minHeight: "100vh", background: BG, color: TEXT }}>
      {/* HEADER */}
      <div style={{ padding: 14, borderBottom: `1px solid ${BORDER}`, background: PANEL }}>
        <div style={{ maxWidth: 1400, margin: "0 auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", flexWrap: "wrap" }}>
            <div>
              <div style={{ fontWeight: 950, fontSize: 18, marginBottom: 6 }}>Patient Digital Twin</div>
              <div style={{ color: MUTED, fontSize: 12 }}>
                Compare treatments and visualize outcomes. Click a dashboard to explore deeply.
              </div>
            </div>

            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <ModeButton active={mode === "cardio"} onClick={() => setMode("cardio")} label="Heart focus" text={TEXT} />
              <ModeButton active={mode === "diabetes"} onClick={() => setMode("diabetes")} label="Diabetes focus" text={TEXT} />

              <button
                onClick={handleFindBest}
                disabled={finding}
                style={{
                  cursor: finding ? "not-allowed" : "pointer",
                  borderRadius: 999,
                  padding: "10px 12px",
                  border: `1px solid ${BORDER}`,
                  background: finding ? "rgba(17,24,39,0.06)" : "rgba(34,197,94,0.18)",
                  color: TEXT,
                  fontWeight: 900,
                }}
                title="Try combinations and pick the best 3"
              >
                {finding ? "Searching..." : "Find best combos"}
              </button>
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <PatientForm patient={patient} onChange={setPatient} onGenerate={() => {}} />
          </div>
        </div>
      </div>

      {/* BODY */}
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: 14, display: "grid", gap: 14 }}>
        <div style={{ background: PANEL, border: `1px solid ${BORDER}`, borderRadius: 18, padding: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 6px 10px 6px" }}>
            <div style={{ fontWeight: 900 }}>Three combinations</div>
            <div style={{ color: MUTED, fontSize: 12 }}>{winner ? `Best: ${winner}` : "—"}</div>
          </div>

          <AvatarScene
            winner={winner}
            selected={selected}
            onSelect={setSelected}
            onOpenMenu={(s) => {
              // keep it simple for now
              setSelected(s);
            }}
          />

          {/* SELECTORS */}
          <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
            {slots.map((s) => (
              <div
                key={s.key}
                style={{
                  padding: 12,
                  borderRadius: 16,
                  background: "rgba(17,24,39,0.03)",
                  border: s.key === selected ? "1px solid rgba(245,158,11,0.55)" : `1px solid ${BORDER}`,
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                  <button
                    onClick={() => setSelected(s.key)}
                    style={{ cursor: "pointer", border: "none", background: "transparent", color: TEXT, fontWeight: 900, padding: 0 }}
                    title="Select this combo"
                  >
                    {s.key}
                  </button>
                  <div style={{ fontSize: 12, color: MUTED }}>{results ? `Score: ${results[s.key].risk_score}` : "—"}</div>
                </div>

                <div style={{ display: "grid", gap: 8 }}>
                  <Select
                    label="Diabetes treatment"
                    value={s.diabetesTxId}
                    options={diabetesTreatments.map((t) => ({ value: t.id, label: t.name }))}
                    onChange={(v) => updateSlot(s.key, { diabetesTxId: v })}
                    text={TEXT}
                    border={BORDER}
                  />
                  <Select
                    label="Cardio treatment"
                    value={s.cardioTxId}
                    options={cardioTreatments.map((t) => ({ value: t.id, label: t.name }))}
                    onChange={(v) => updateSlot(s.key, { cardioTxId: v })}
                    text={TEXT}
                    border={BORDER}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* DASHBOARDS */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12 }}>
          {(["A", "B", "NONE"] as const).map((k) => (
            <div key={k} onClick={() => setFocusedScenario(k)} style={{ cursor: "zoom-in" }}>
              <DashboardPanel hasData={!!results} scenario={k} result={results ? results[k] : null} />
            </div>
          ))}
        </div>

        <div style={{ color: MUTED, fontSize: 12 }}>Disclaimer: Simulation and decision-support demo only. Not a medical diagnosis.</div>
      </div>

      {/* 🔍 FOCUS MODAL (always mounted style) */}
      <DashboardFocusModal
        open={focusedScenario !== null}
        onClose={() => setFocusedScenario(null)}
        scenario={focusedScenario ?? "A"}
        winner={winner}
        result={focusedScenario && results ? results[focusedScenario] : null}
      />
    </div>
  );
}

/* ----------------- UI helpers ----------------- */

function ModeButton({
  active,
  onClick,
  label,
  text,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  text: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        cursor: "pointer",
        borderRadius: 999,
        padding: "10px 12px",
        border: active ? "1px solid rgba(245,158,11,0.55)" : "1px solid rgba(17,24,39,0.12)",
        background: active ? "rgba(245,158,11,0.16)" : "rgba(17,24,39,0.03)",
        color: text,
        fontWeight: 800,
      }}
    >
      {label}
    </button>
  );
}

function Select({
  label,
  value,
  options,
  onChange,
  text,
  border,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  text: string;
  border: string;
}) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <span style={{ fontSize: 12, color: "rgba(17,24,39,0.65)" }}>{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          padding: 10,
          borderRadius: 12,
          border: `1px solid ${border}`,
          background: "#fff",
          color: text,
          outline: "none",
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}
