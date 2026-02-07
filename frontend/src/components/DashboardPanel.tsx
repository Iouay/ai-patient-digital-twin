import type { ScenarioKey, ScenarioResult } from "../sim/engine";

type Props = {
  hasData: boolean;
  scenario: ScenarioKey;
  result: ScenarioResult | null;
};

const COLORS = {
  // ✅ beige theme
  bg: "rgba(255,255,255,0.92)",
  panel: "rgba(17,24,39,0.03)",
  border: "rgba(17,24,39,0.12)",
  text: "#111827",
  muted: "rgba(17,24,39,0.62)",

  // accents
  blue: "#2563EB",
  green: "#16A34A",
  red: "#DC2626",
  amber: "#F59E0B",
  purple: "#7C3AED",
  cyan: "#06B6D4",

  // extra donut colors
  pink: "#EC4899",
  lime: "#84CC16",
};

function scenarioColor(s: ScenarioKey) {
  if (s === "A") return COLORS.blue;
  if (s === "B") return COLORS.green;
  return COLORS.red;
}

function riskColor(r: number) {
  if (r <= 33) return COLORS.green;
  if (r <= 66) return COLORS.amber;
  return COLORS.red;
}

function signColor(diff: number) {
  if (diff < 0) return COLORS.green;
  if (diff > 0) return COLORS.red;
  return COLORS.muted;
}

export default function DashboardPanel({ hasData, scenario, result }: Props) {
  if (!hasData || !result) {
    return (
      <div style={cardStyle()}>
        <div style={{ fontWeight: 950, marginBottom: 8, color: COLORS.text }}>Dashboard</div>
        <div style={{ opacity: 0.85, color: COLORS.muted }}>
          Generate scenarios, then select A/B/NONE to view results.
        </div>
      </div>
    );
  }

  const lastIdx = result.months.length - 1;

  const sbp0 = result.sbp_curve[0];
  const sbp1 = result.sbp_curve[lastIdx];

  const g0 = result.glucose_curve[0];
  const g1 = result.glucose_curve[lastIdx];

  const c0 = result.cholesterol_curve[0];
  const c1 = result.cholesterol_curve[lastIdx];

  const bmi0 = result.bmi_curve[0];
  const bmi1 = result.bmi_curve[lastIdx];

  const r0 = result.overall_risk_curve[0];
  const r1 = result.risk_score;

  const label = scenario === "A" ? "Treatment A" : scenario === "B" ? "Treatment B" : "No Treatment";
  const accent = scenarioColor(scenario);

  const cardioFinal = result.cardio_risk_curve[lastIdx];
  const diabFinal = result.diabetes_risk_curve[lastIdx];
  const total = Math.max(1, cardioFinal + diabFinal);
  const cardioPct = cardioFinal / total;
  const diabPct = diabFinal / total;

  return (
    <div style={cardStyle()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 10 }}>
        <div style={{ fontWeight: 950, color: COLORS.text, display: "flex", alignItems: "center", gap: 10 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: accent,
              boxShadow: `0 0 14px ${accent}55`,
              display: "inline-block",
            }}
          />
          {label}
        </div>

        <div style={{ color: COLORS.text, opacity: 0.9 }}>
          Final risk: <b style={{ color: riskColor(r1) }}>{r1}</b>/100
        </div>
      </div>

      {(result.plan_name || result.plain_summary || result.clinician_summary) && (
        <div
          style={{
            padding: 12,
            borderRadius: 14,
            background: "rgba(245,158,11,0.10)",
            border: `1px solid rgba(245,158,11,0.25)`,
            marginBottom: 12,
          }}
        >
          {result.plan_name && <div style={{ fontWeight: 950, color: COLORS.text, marginBottom: 6 }}>{result.plan_name}</div>}

          {result.plain_summary && (
            <div style={{ fontSize: 12, color: COLORS.text, opacity: 0.92, marginBottom: 6 }}>
              <b style={{ color: COLORS.cyan }}>Plain:</b> {result.plain_summary}
            </div>
          )}

          {result.clinician_summary && (
            <div style={{ fontSize: 12, color: COLORS.text, opacity: 0.92 }}>
              <b style={{ color: COLORS.purple }}>Clinician:</b> {result.clinician_summary}
            </div>
          )}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Metric title="SBP (mmHg)" a={sbp0} b={sbp1} accent={accent} curve={result.sbp_curve} />
        <Metric title="Glucose (mg/dL)" a={g0} b={g1} accent={accent} curve={result.glucose_curve} />
        <Metric title="Cholesterol (mg/dL)" a={c0} b={c1} accent={accent} curve={result.cholesterol_curve} />
        <Metric title="BMI" a={bmi0} b={bmi1} accent={accent} curve={result.bmi_curve} />
        <Metric title="Overall risk" a={r0} b={r1} accent={accent} curve={result.overall_risk_curve} suffix="/100" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "160px 1fr", gap: 12, marginTop: 12, alignItems: "center" }}>
        <div style={{ padding: 12, borderRadius: 16, background: COLORS.panel, border: `1px solid ${COLORS.border}` }}>
          <div style={{ fontSize: 12, opacity: 0.75, color: COLORS.muted, marginBottom: 8 }}>Risk split</div>

          <Donut
            cardioPct={cardioPct}
            diabPct={diabPct}
            cardioColor={COLORS.pink}   // ✅ plus visible
            diabColor={COLORS.lime}     // ✅ plus visible
            ringColor={accent}
            labelTop={`${Math.round(cardioPct * 100)}% cardio`}
            labelBot={`${Math.round(diabPct * 100)}% diabetes`}
          />
        </div>

        <div style={{ padding: 12, borderRadius: 16, background: COLORS.panel, border: `1px solid ${COLORS.border}` }}>
          <div style={{ fontWeight: 950, marginBottom: 6, color: COLORS.text }}>AI Insights</div>
          <ul style={{ margin: 0, paddingLeft: 18, color: COLORS.text, opacity: 0.92, fontSize: 13 }}>
            {result.insights.map((x, idx) => (
              <li key={idx} style={{ marginBottom: 4 }}>{x}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function cardStyle() {
  return {
    background: COLORS.bg,
    borderRadius: 18,
    padding: 14,
    border: `1px solid ${COLORS.border}`,
    color: COLORS.text,
    boxShadow: "0 14px 30px rgba(17,24,39,0.10)",
  } as const;
}

function Metric({
  title,
  a,
  b,
  suffix = "",
  accent,
  curve,
}: {
  title: string;
  a: number;
  b: number;
  suffix?: string;
  accent: string;
  curve: number[];
}) {
  const diff = b - a;
  const sign = diff > 0 ? "+" : "";
  const diffText = `${sign}${diff.toFixed(1)}`;
  const diffCol = signColor(diff);

  return (
    <div style={{ padding: 12, borderRadius: 14, background: COLORS.panel, border: `1px solid ${COLORS.border}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
        <div style={{ fontSize: 12, opacity: 0.85, color: COLORS.muted }}>{title}</div>
        <div style={{ fontSize: 12, opacity: 0.95, color: diffCol, fontWeight: 950 }}>{diffText}</div>
      </div>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: 6 }}>
        <div style={{ fontSize: 18, fontWeight: 950, color: COLORS.text }}>
          {fmt(b)}{suffix}
        </div>
        <div style={{ fontSize: 12, color: COLORS.muted }}>
          from {fmt(a)}{suffix}
        </div>
      </div>

      <div style={{ marginTop: 8 }}>
        <Sparkline data={curve} stroke={accent} />
      </div>
    </div>
  );
}

function fmt(x: number) {
  return Number.isFinite(x) ? (Math.round(x * 10) / 10).toString() : "—";
}

function Sparkline({ data, stroke }: { data: number[]; stroke: string }) {
  if (!data || data.length < 2) return null;

  const w = 220;
  const h = 42;
  const pad = 4;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = Math.max(1e-6, max - min);

  const pts = data.map((v, i) => {
    const x = pad + (i * (w - 2 * pad)) / (data.length - 1);
    const y = pad + (1 - (v - min) / range) * (h - 2 * pad);
    return [x, y] as const;
  });

  const d = pts
    .map((p, i) => (i === 0 ? `M ${p[0].toFixed(2)} ${p[1].toFixed(2)}` : `L ${p[0].toFixed(2)} ${p[1].toFixed(2)}`))
    .join(" ");

  const fillD = `${d} L ${w - pad} ${h - pad} L ${pad} ${h - pad} Z`;

  return (
    <svg width="100%" viewBox={`0 0 ${w} ${h}`} style={{ display: "block" }}>
      <path d={fillD} fill={`${stroke}22`} />
      <path d={d} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3.5" fill={stroke} />
    </svg>
  );
}

function Donut({
  cardioPct,
  diabPct,
  cardioColor,
  diabColor,
  ringColor,
  labelTop,
  labelBot,
}: {
  cardioPct: number;
  diabPct: number;
  cardioColor: string;
  diabColor: string;
  ringColor: string;
  labelTop: string;
  labelBot: string;
}) {
  const size = 110;
  const r = 42;
  const cx = size / 2;
  const cy = size / 2;
  const circ = 2 * Math.PI * r;

  const cardioDash = circ * cardioPct;
  const diabDash = circ * diabPct;
  const rotate = `rotate(-90 ${cx} ${cy})`;

  return (
    <div style={{ display: "grid", placeItems: "center" }}>
      <svg width={size} height={size}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(17,24,39,0.10)" strokeWidth="10" />
        <circle cx={cx} cy={cy} r={r + 8} fill="none" stroke={`${ringColor}22`} strokeWidth="2" />

        <circle cx={cx} cy={cy} r={r} fill="none" stroke={cardioColor} strokeWidth="10"
          strokeDasharray={`${cardioDash} ${circ - cardioDash}`} strokeLinecap="round" transform={rotate} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={diabColor} strokeWidth="10"
          strokeDasharray={`${diabDash} ${circ - diabDash}`} strokeDashoffset={-cardioDash} strokeLinecap="round" transform={rotate} />

        <text x={cx} y={cy - 2} textAnchor="middle" fill={COLORS.text} fontSize="13" fontWeight="900">Split</text>
        <text x={cx} y={cy + 16} textAnchor="middle" fill={COLORS.muted} fontSize="10">C vs D</text>
      </svg>

      <div style={{ marginTop: 6, fontSize: 12, color: COLORS.text, opacity: 0.9, textAlign: "center" }}>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center" }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: cardioColor, display: "inline-block" }} />
          <span>{labelTop}</span>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "center", alignItems: "center", marginTop: 4 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: diabColor, display: "inline-block" }} />
          <span>{labelBot}</span>
        </div>
      </div>
    </div>
  );
}
