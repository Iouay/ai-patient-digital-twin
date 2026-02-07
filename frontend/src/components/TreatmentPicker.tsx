import type { DiseaseMode, ScenarioKey, Treatment } from "../sim/engine";
import { cardioTreatments, diabetesTreatments } from "../sim/engine";

export type SlotState = {
  key: ScenarioKey;
  diabetesTxId: string;
  cardioTxId: string;
};

export default function TreatmentPicker({
  mode,
  slot,
  slots,
  setSlots,
  onClose,
}: {
  mode: DiseaseMode;
  slot: ScenarioKey;
  slots: SlotState[];
  setSlots: (x: SlotState[]) => void;
  onClose: () => void;
}) {
  const list: Treatment[] = mode === "diabetes" ? diabetesTreatments : cardioTreatments;

  const current = slots.find((s) => s.key === slot)!;
  const currentId = mode === "diabetes" ? current.diabetesTxId : current.cardioTxId;

  function setChoice(id: string) {
    setSlots(
      slots.map((s) => {
        if (s.key !== slot) return s;
        return mode === "diabetes"
          ? { ...s, diabetesTxId: id }
          : { ...s, cardioTxId: id };
      })
    );
    onClose();
  }

  return (
    <div style={panel}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ fontWeight: 950 }}>
          Slot {slot} — Choose {mode === "diabetes" ? "Diabetes" : "Cardio"} treatment
        </div>
        <button onClick={onClose} style={xBtn}>✕</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginTop: 10 }}>
        {list.map((t) => (
          <button
            key={t.id}
            onClick={() => setChoice(t.id)}
            style={{
              ...card,
              border: t.id === currentId ? "1px solid rgba(59,130,246,0.6)" : card.border,
            }}
          >
            <div style={{ fontWeight: 950 }}>{t.name}</div>
            <div style={{ opacity: 0.75, fontSize: 12 }}>
              ID: {t.id} • Reach: {t.timeToReach}m
            </div>
            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.85 }}>
              {mode === "diabetes"
                ? `Glucose Δ ${t.dGlucose} • BMI Δ ${t.dBmi}`
                : `SBP Δ ${t.dSbp} • Chol Δ ${t.dChol}`}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

const panel: React.CSSProperties = {
  background: "rgba(18,24,38,0.75)",
  border: "1px solid rgba(255,255,255,0.10)",
  borderRadius: 18,
  padding: 12,
};

const card: React.CSSProperties = {
  textAlign: "left",
  padding: 12,
  borderRadius: 14,
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.08)",
  color: "#E5E7EB",
  cursor: "pointer",
};

const xBtn: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.03)",
  color: "#E5E7EB",
  borderRadius: 10,
  padding: "6px 10px",
  cursor: "pointer",
};
