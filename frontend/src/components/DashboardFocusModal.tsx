import React, { useEffect, useMemo, useState } from "react";
import AvatarScene from "./AvatarScene";
import DashboardPanel from "./DashboardPanel";
import type { ScenarioKey, ScenarioResult } from "../sim/engine";

type ExplainPayload = {
  scenario: ScenarioKey;
  winner?: ScenarioKey;
  result: ScenarioResult | null;
};

export default function DashboardFocusModal({
  open,
  onClose,
  scenario,
  winner,
  result,
}: {
  open: boolean;
  onClose: () => void;
  scenario: ScenarioKey;
  winner?: ScenarioKey;
  result: ScenarioResult | null;
}) {
  const [aiText, setAiText] = useState<string>("");
  const [loadingAi, setLoadingAi] = useState(false);

  // Voice
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceId, setVoiceId] = useState<string>("");
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState(1.0);

  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

  // Load available voices
  useEffect(() => {
    if (!open) return;
    if (!canSpeak) return;

    const load = () => {
      const v = window.speechSynthesis.getVoices();
      setVoices(v);
      // pick a French voice if possible
      const fr = v.find((x) => x.lang?.toLowerCase().startsWith("fr"));
      setVoiceId((prev) => prev || fr?.voiceURI || v[0]?.voiceURI || "");
    };

    load();
    // some browsers populate voices async
    window.speechSynthesis.onvoiceschanged = load;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [open, canSpeak]);

  // Stop voice when modal closes
  useEffect(() => {
    if (!open && canSpeak) window.speechSynthesis.cancel();
    if (!open) setSpeaking(false);
  }, [open, canSpeak]);

  const selectedVoice = useMemo(() => {
    if (!voices.length) return undefined;
    return voices.find((v) => v.voiceURI === voiceId) || voices[0];
  }, [voices, voiceId]);

  if (!open) return null;

  async function fetchAiExplanation(payload: ExplainPayload): Promise<string> {
    // ✅ Option A (recommended): you create a backend route that calls OpenAI safely
    // Replace "/api/explain" with your endpoint when ready.
    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("API not ready");
      const data = (await res.json()) as { text?: string };
      if (!data?.text) throw new Error("Bad response");
      return data.text;
    } catch {
      // ✅ Fallback (no backend yet): use plain_summary / clinician_summary
      const base =
        payload.result?.plain_summary ||
        payload.result?.clinician_summary ||
        "Pas assez de données. Lance une simulation, puis rouvre le dashboard.";
      return [
        "Ok, je t’explique simplement :",
        base,
        "",
        "En gros : plus la courbe de risque descend, mieux c’est. Si elle monte, c’est moins bon.",
      ].join("\n");
    }
  }

  function speak(text: string) {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();

    const utt = new SpeechSynthesisUtterance(text);
    if (selectedVoice) utt.voice = selectedVoice;
    utt.rate = rate;
    utt.lang = selectedVoice?.lang || "fr-FR";

    utt.onstart = () => setSpeaking(true);
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);

    window.speechSynthesis.speak(utt);
  }

  function stopSpeak() {
    if (!canSpeak) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }

  return (
    <div style={overlay} onClick={onClose}>
      <div style={modal} onClick={(e) => e.stopPropagation()}>
        {/* Top bar */}
        <div style={topbar}>
          <div style={{ fontWeight: 950 }}>Dashboard • {scenario}</div>
          <button style={closeBtn} onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Body */}
        <div style={body}>
          {/* LEFT */}
          <div style={left}>
            <AvatarScene winner={winner} selected={scenario} onSelect={() => {}} onOpenMenu={() => {}} />
            <div style={{ fontSize: 12, opacity: 0.6, marginTop: 10 }}>
              Le scenario focus est: <b>{scenario}</b>
            </div>
          </div>

          {/* RIGHT */}
          <div style={right}>
            <div style={dashWrap}>
              <DashboardPanel hasData={!!result} scenario={scenario} result={result} />
            </div>

            {/* AI + Voice */}
            <div style={aiBox}>
              <div style={{ fontWeight: 900, marginBottom: 8 }}>
                IA • explication en mots simples (texte + voix)
              </div>

              <div style={{ opacity: 0.82, fontSize: 13 }}>
                Objectif : expliquer le dashboard comme si tu le racontais à un ami non-tech.
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 12, flexWrap: "wrap" }}>
                <button
                  style={aiBtn}
                  type="button"
                  disabled={loadingAi}
                  onClick={async () => {
                    setLoadingAi(true);
                    try {
                      const text = await fetchAiExplanation({ scenario, winner, result });
                      setAiText(text);
                    } finally {
                      setLoadingAi(false);
                    }
                  }}
                >
                  {loadingAi ? "Génération..." : "🧠 Générer l’explication"}
                </button>

                <button
                  style={aiBtn}
                  type="button"
                  disabled={!aiText || !canSpeak}
                  onClick={() => speak(aiText)}
                  title={!canSpeak ? "Ton navigateur ne supporte pas la synthèse vocale" : ""}
                >
                  🎙️ Expliquer à l’oral
                </button>

                <button
                  style={aiBtnGhost}
                  type="button"
                  disabled={!speaking}
                  onClick={stopSpeak}
                >
                  ⏹️ Stop
                </button>

                <button
                  style={aiBtnGhost}
                  type="button"
                  disabled={!aiText}
                  onClick={() => {
                    if (!aiText) return;
                    navigator.clipboard?.writeText(aiText);
                  }}
                >
                  Copier
                </button>
              </div>

              {/* Voice settings */}
              <div style={voiceRow}>
                <div style={{ display: "grid", gap: 6 }}>
                  <div style={smallLabel}>Voix</div>
                  <select
                    value={voiceId}
                    onChange={(e) => setVoiceId(e.target.value)}
                    style={select}
                    disabled={!canSpeak}
                  >
                    {voices.length ? (
                      voices
                        .filter((v) => v.lang?.toLowerCase().startsWith("fr") || v.lang?.toLowerCase().startsWith("en"))
                        .map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))
                    ) : (
                      <option value="">Default</option>
                    )}
                  </select>
                </div>

                <div style={{ display: "grid", gap: 6 }}>
                  <div style={smallLabel}>Vitesse</div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.25}
                    step={0.05}
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    style={{ width: 220 }}
                  />
                  <div style={{ fontSize: 12, opacity: 0.7 }}>{rate.toFixed(2)}×</div>
                </div>
              </div>

              {aiText ? (
                <div style={aiResult}>
                  {aiText.split("\n").map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              ) : null}
            </div>

            <div style={{ fontSize: 12, opacity: 0.6, marginTop: 10 }}>
              Demo only — not medical advice.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- styles ---------------- */

const overlay: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.55)",
  backdropFilter: "blur(8px)",
  display: "grid",
  placeItems: "center",
  zIndex: 9999,
};

const modal: React.CSSProperties = {
  width: "min(1400px, 96vw)",
  height: "min(860px, 92vh)",
  background: "rgba(245,239,228,0.98)",
  borderRadius: 18,
  border: "1px solid rgba(17,24,39,0.10)",
  overflow: "hidden",
  display: "grid",
  gridTemplateRows: "54px 1fr",
};

const topbar: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "0 14px",
  borderBottom: "1px solid rgba(17,24,39,0.10)",
};

const closeBtn: React.CSSProperties = {
  cursor: "pointer",
  borderRadius: 10,
  padding: "8px 10px",
  border: "1px solid rgba(17,24,39,0.15)",
  background: "rgba(255,255,255,0.7)",
  fontWeight: 900,
};

const body: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "520px 1fr",
  height: "100%",
};

const left: React.CSSProperties = {
  borderRight: "1px solid rgba(17,24,39,0.10)",
  padding: 12,
};

const right: React.CSSProperties = {
  padding: 14,
  overflow: "auto",
};

const dashWrap: React.CSSProperties = {
  width: "100%",
  minHeight: 440,
};

const aiBox: React.CSSProperties = {
  marginTop: 14,
  padding: 14,
  borderRadius: 16,
  border: "1px solid rgba(17,24,39,0.10)",
  background: "rgba(255,255,255,0.75)",
};

const aiBtn: React.CSSProperties = {
  cursor: "pointer",
  borderRadius: 12,
  padding: "10px 12px",
  border: "1px solid rgba(17,24,39,0.12)",
  background: "rgba(59,130,246,0.18)",
  fontWeight: 900,
};

const aiBtnGhost: React.CSSProperties = {
  cursor: "pointer",
  borderRadius: 12,
  padding: "10px 12px",
  border: "1px solid rgba(17,24,39,0.12)",
  background: "rgba(17,24,39,0.03)",
  fontWeight: 900,
};

const aiResult: React.CSSProperties = {
  marginTop: 12,
  padding: 12,
  borderRadius: 14,
  border: "1px solid rgba(17,24,39,0.10)",
  background: "rgba(255,255,255,0.85)",
  fontSize: 13,
  lineHeight: 1.35,
  whiteSpace: "pre-wrap",
};

const voiceRow: React.CSSProperties = {
  marginTop: 12,
  display: "flex",
  gap: 14,
  alignItems: "center",
  flexWrap: "wrap",
};

const smallLabel: React.CSSProperties = {
  fontSize: 12,
  opacity: 0.7,
};

const select: React.CSSProperties = {
  padding: "10px 10px",
  borderRadius: 12,
  border: "1px solid rgba(17,24,39,0.12)",
  background: "rgba(255,255,255,0.9)",
  minWidth: 260,
};
