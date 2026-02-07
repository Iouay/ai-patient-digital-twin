import type { CSSProperties } from "react";
import type { PatientInput } from "../sim/engine";

type Props = {
  patient: PatientInput;
  onChange: (p: PatientInput) => void;
  onGenerate?: () => void;
};

export default function PatientForm({ patient, onChange, onGenerate }: Props) {
  function set<K extends keyof PatientInput>(key: K, value: PatientInput[K]) {
    onChange({ ...patient, [key]: value });
  }

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.88)",
        border: "1px solid rgba(17,24,39,0.12)",
        borderRadius: 18,
        padding: 14,
        display: "grid",
        gap: 10,
        boxShadow: "0 14px 30px rgba(17,24,39,0.10)",
        color: "#111827",
      }}
    >
      <div style={{ fontWeight: 950 }}>Patient data</div>

      <Row>
        <Field label="Age">
          <input type="number" value={patient.age} onChange={(e) => set("age", Number(e.target.value))} style={inputStyle} />
        </Field>

        <Field label="BMI">
          <input type="number" step="0.1" value={patient.bmi} onChange={(e) => set("bmi", Number(e.target.value))} style={inputStyle} />
        </Field>
      </Row>

      <Row>
        <Field label="SBP (mmHg)">
          <input type="number" value={patient.sbp} onChange={(e) => set("sbp", Number(e.target.value))} style={inputStyle} />
        </Field>

        <Field label="Glucose (mg/dL)">
          <input type="number" value={patient.glucose} onChange={(e) => set("glucose", Number(e.target.value))} style={inputStyle} />
        </Field>
      </Row>

      <Row>
        <Field label="Cholesterol (mg/dL)">
          <input type="number" value={patient.cholesterol} onChange={(e) => set("cholesterol", Number(e.target.value))} style={inputStyle} />
        </Field>

        <Field label="Smoker">
          <label style={{ display: "flex", alignItems: "center", gap: 10, height: 40 }}>
            <input type="checkbox" checked={patient.smoker} onChange={(e) => set("smoker", e.target.checked)} />
            <span style={{ opacity: 0.85 }}>Yes</span>
          </label>
        </Field>
      </Row>

      {onGenerate && (
        <button
          onClick={onGenerate}
          style={{
            marginTop: 4,
            padding: "10px 12px",
            borderRadius: 12,
            border: "1px solid rgba(17,24,39,0.12)",
            background: "rgba(245,158,11,0.20)",
            color: "#111827",
            fontWeight: 950,
            cursor: "pointer",
            boxShadow: "0 12px 24px rgba(17,24,39,0.10)",
          }}
        >
          Simulate
        </button>
      )}
    </div>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>{children}</div>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label style={{ display: "grid", gap: 6 }}>
      <div style={{ fontSize: 12, color: "rgba(17,24,39,0.65)", fontWeight: 700 }}>{label}</div>
      {children}
    </label>
  );
}

const inputStyle: CSSProperties = {
  height: 40,
  padding: "10px 10px",
  borderRadius: 12,
  background: "rgba(255,255,255,0.92)",
  color: "#111827",
  border: "1px solid rgba(17,24,39,0.12)",
  outline: "none",
};
