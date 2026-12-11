"use client";

import { useCallback, useEffect, useState } from "react";
import type { CheckSummary, TaskStageProps } from "./types";

/**
 * Interactive Domain Sandboxes for Design, Security, AI & Data/Graphs:
 *  - TSK-DES-001-B: Live WCAG AA Contrast & Play Button Scale Tuner
 *  - TSK-DES-001-C: 8px Spatial Grid & Typography Token Sandbox
 *  - TSK-SEC-001-C: 3-Point Zero-Trust Link Verification Protocol Composer
 *  - TSK-AI-001-A:  6-Sample Campus Waste Ground-Truth Labeling Studio
 *  - TSK-AI-001-C:  Vision Augmentation & Model Retraining Pipeline
 *  - TSK-DAT-001-C: Interactive 4-Hostel Weighted Graph Tour
 */

export function DomainSandbox(props: TaskStageProps) {
  switch (props.task.task_id) {
    case "TSK-DES-001-B":
      return <ContrastSliderSandbox {...props} />;
    case "TSK-DES-001-C":
      return <GridTokensSandbox {...props} />;
    case "TSK-SEC-001-C":
      return <ZeroTrustComposer {...props} />;
    case "TSK-AI-001-A":
      return <WasteLabelingStudio {...props} />;
    case "TSK-AI-001-C":
      return <AugmentationRetrainer {...props} />;
    case "TSK-DAT-001-C":
      return <HostelGraphSandbox {...props} />;
    default:
      return null;
  }
}

/* ---------- 1. TSK-DES-001-B: WCAG AA Contrast & Scale Slider ---------- */
function luminance(r: number, g: number, b: number) {
  const toLin = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

function contrastRatio(rgb1: [number, number, number], rgb2: [number, number, number]) {
  const l1 = luminance(...rgb1);
  const l2 = luminance(...rgb2);
  const bright = Math.max(l1, l2);
  const dark = Math.min(l1, l2);
  return Math.round(((bright + 0.05) / (dark + 0.05)) * 100) / 100;
}

function ContrastSliderSandbox({ task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [scale, setScale] = useState(completed ? 1.4 : 1.0);
  // Darkness token 0..100 shifts the Play button background from washed-out gray (#e0e0e0) to deep vibrant violet (#4c1d95) against white text
  const [depth, setDepth] = useState(completed ? 85 : 18);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  // Interpolate RGB from (220, 215, 232) -> (65, 24, 155)
  const t = depth / 100;
  const rgb: [number, number, number] = [
    Math.round(220 - t * 155),
    Math.round(215 - t * 191),
    Math.round(232 - t * 77),
  ];
  const ratio = contrastRatio(rgb, [255, 255, 255]);
  const bgCss = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = [
      { label: `WCAG AA contrast ≥ 4.5:1 (currently ${ratio}:1)`, pass: ratio >= 4.5 },
      { label: `Primary Play button scale ≥ 1.3x (currently ${scale.toFixed(2)}x)`, pass: scale >= 1.3 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : "Keep tuning until contrast hits ≥ 4.5:1 AND Play button scale ≥ 1.3x.",
      logs: [`contrast=${ratio}:1, scale=${scale.toFixed(2)}x`],
    };
    onSnapshot(`PlayScale=${scale.toFixed(2)}x, ContrastRatio=${ratio}:1`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete();
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [ratio, scale, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`PlayScale=${scale.toFixed(2)}x, ContrastRatio=${ratio}:1`);
  }, [evaluate, registerChecker, onSnapshot, scale, ratio]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">LIVE ACCESSIBILITY &amp; HIERARCHY PREVIEW</div>
        <div
          style={{
            background: "#f8fafc",
            color: "#0f172a",
            borderRadius: 14,
            padding: 20,
            marginTop: 12,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 16,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: 17 }}>City Boys</div>
            <div style={{ fontSize: 13, color: "#475569" }}>Burna Boy · 01:24 / 03:10</div>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 12, color: "#64748b", padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: 8 }}>Prev</span>
            <span
              style={{
                background: bgCss,
                color: "#ffffff",
                fontWeight: 700,
                padding: "10px 18px",
                borderRadius: 999,
                transform: `scale(${scale})`,
                transition: "transform .12s, background .12s",
                display: "inline-block",
                margin: "0 10px",
              }}
            >
              ▶ Play
            </span>
            <span style={{ fontSize: 12, color: "#64748b", padding: "6px 10px", border: "1px solid #cbd5e1", borderRadius: 8 }}>Next</span>
          </div>
        </div>

        <div className="slider-group" style={{ marginTop: 16 }}>
          <label>
            <span>Play Button Scale (target ≥ 1.3x)</span>
            <b className="mono">{scale.toFixed(2)}x</b>
          </label>
          <input type="range" min={0.9} max={1.6} step={0.05} value={scale} onChange={(e) => setScale(Number(e.target.value))} />

          <label>
            <span>Accent Contrast Token (WCAG AA ≥ 4.5:1)</span>
            <b className="mono" style={{ color: ratio >= 4.5 ? "var(--mint)" : "var(--rose)" }}>
              {ratio}:1 {ratio >= 4.5 ? "✓ AA" : "✕ FAIL"}
            </b>
          </label>
          <input type="range" min={0} max={100} step={1} value={depth} onChange={(e) => setDepth(Number(e.target.value))} />
        </div>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        Verify WCAG AA Tokens
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 2. TSK-DES-001-C: 8px Spatial Grid Sandbox ---------- */
function GridTokensSandbox({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [gridUnit, setGridUnit] = useState<number>(completed ? 8 : 5);
  const [weights, setWeights] = useState<number>(completed ? 2 : 4);
  const [aligned, setAligned] = useState<boolean>(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const is8px = gridUnit === 8 && aligned;

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = [
      { label: "Spacing snapped to 8px spatial grid", pass: is8px },
      { label: `At most 2 font weights used (currently ${weights})`, pass: weights <= 2 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : "Set spacing to 8px multiples, snap alignment to the grid, and limit type weights to ≤ 2.",
      logs: [`grid=${gridUnit}px, aligned=${aligned}, weights=${weights}`],
    };
    onSnapshot(`GridUnit=${gridUnit}px, GridAligned=${aligned}, FontWeights=${weights}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Accessible Music Player UI Tokens",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: "Redesigned player screen with WCAG AA contrast, clear primary Play hierarchy, 8px spatial grid, and disciplined typography.",
        specs: ["Spatial Grid: 8px (padding 24px, gap 16px)", `Font Weights: ${weights} (Regular 400 + Bold 700)`, "WCAG AA Contrast Verified"],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [is8px, weights, gridUnit, aligned, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`GridUnit=${gridUnit}px, Aligned=${aligned}, FontWeights=${weights}`);
  }, [evaluate, registerChecker, onSnapshot, gridUnit, aligned, weights]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">8PX SPATIAL GRID &amp; TYPOGRAPHY TOKENS</div>

        <div
          style={{
            marginTop: 12,
            borderRadius: 14,
            padding: `${gridUnit * 3}px`,
            backgroundImage: aligned
              ? "linear-gradient(to right, rgba(95,200,255,.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(95,200,255,.08) 1px, transparent 1px)"
              : "none",
            backgroundSize: `${gridUnit}px ${gridUnit}px`,
            backgroundColor: "#111322",
            border: "1px solid var(--line)",
            display: "grid",
            gap: `${gridUnit * 2}px`,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 20 }}>Now Playing · Lagos Nights</div>
          <div style={{ fontWeight: weights > 2 ? 300 : 400, color: "var(--muted)", fontSize: 14 }}>
            Padding: {gridUnit * 3}px · Gap: {gridUnit * 2}px · {weights} font weight{weights === 1 ? "" : "s"}
          </div>
          <div style={{ display: "flex", gap: `${gridUnit}px` }}>
            <span className="btn path sm">▶ Play</span>
            <span className="btn ghost sm">Queue</span>
          </div>
        </div>

        <div className="toggle-grid" style={{ marginTop: 14 }}>
          <div className="toggle-card" style={{ cursor: "default" }}>
            <b>Spacing Base Unit</b>
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              {[5, 8, 13].map((u) => (
                <button key={u} className={`btn sm ${gridUnit === u ? "path" : "ghost"}`} onClick={() => setGridUnit(u)}>
                  {u}px
                </button>
              ))}
            </div>
          </div>
          <button className={`toggle-card ${aligned ? "on" : ""}`} onClick={() => setAligned((v) => !v)}>
            <b>📐 Snap Elements to Grid</b>
            <small>{aligned ? "Aligned to spatial grid" : "Off-grid manual margins"}</small>
          </button>
        </div>

        <div className="slider-group" style={{ marginTop: 12 }}>
          <label>
            <span>Typography Weights Used (max 2)</span>
            <b className="mono">{weights} weights</b>
          </label>
          <input type="range" min={1} max={5} step={1} value={weights} onChange={(e) => setWeights(Number(e.target.value))} />
        </div>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        Ship Design System Card
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 3. TSK-SEC-001-C: Zero-Trust Protocol Composer ---------- */
function ZeroTrustComposer({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [rules, setRules] = useState<string[]>(
    completed
      ? [
          "Inspect the root domain right before the first '/' before entering any password.",
          "Never trust a padlock (HTTPS) alone — attackers can get free TLS certificates.",
          "Verify urgent campus offers out-of-band on the official school website or notice board.",
        ]
      : ["", "", ""]
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const filled = rules.map((r) => r.trim()).filter((r) => r.length >= 12);
  const mentionsDomain = /domain|url|link|host|root|subdomain|address/i.test(filled.join(" "));

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = [
      { label: `At least 3 clear verification rules (${filled.length}/3)`, pass: filled.length >= 3 },
      { label: "Mentions inspecting the root domain / URL", pass: mentionsDomain },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass ? null : filled.length < 3 ? "Write all 3 verification rules (at least a short sentence each)." : "Make sure one of your rules specifically tells students to check the root domain or URL!",
      logs: filled,
    };
    onSnapshot(`Protocol rules:\n${filled.map((r, i) => `${i + 1}. ${r}`).join("\n")}`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Student Zero-Trust Link Protocol",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: "3-point campus anti-phishing verification guide published for student group chats.",
        specs: filled.map((r, i) => `Rule ${i + 1}: ${r}`),
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [filled, mentionsDomain, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Protocol draft (${filled.length}/3 rules): ${filled.join(" | ")}`);
  }, [evaluate, registerChecker, onSnapshot, filled]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">ZERO-TRUST CAMPUS LINK VERIFICATION PROTOCOL</div>
        <p className="muted" style={{ fontSize: 13, margin: "6px 0 14px" }}>
          Write 3 crisp rules any student can follow in 10 seconds before tapping a suspicious link.
        </p>
        <div style={{ display: "grid", gap: 10 }}>
          {rules.map((r, idx) => (
            <div key={idx} style={{ display: "grid", gap: 4 }}>
              <label className="mono muted" style={{ fontSize: 11 }}>
                RULE 0{idx + 1}
              </label>
              <input
                className="input"
                style={{ fontSize: 15, padding: "12px 14px" }}
                placeholder={
                  idx === 0
                    ? "e.g. Check the root domain right before the first '/'..."
                    : idx === 1
                    ? "e.g. Don't trust the HTTPS padlock alone..."
                    : "e.g. Confirm the offer on the official campus channel..."
                }
                value={r}
                onChange={(e) => {
                  const next = [...rules];
                  next[idx] = e.target.value;
                  setRules(next);
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        🛡️ Publish Security Protocol
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 4. TSK-AI-001-A: Waste Labeling Studio ---------- */
const WASTE_SAMPLES = [
  { id: "w1", emoji: "🧴", name: "Clear PET Water Bottle", truth: "Recyclable Plastic" },
  { id: "w2", emoji: "📄", name: "Lecture Handout Sheet", truth: "Paper" },
  { id: "w3", emoji: "🍌", name: "Plantain / Banana Peel", truth: "Organic" },
  { id: "w4", emoji: "🥤", name: "Crushed Soda Bottle", truth: "Recyclable Plastic" },
  { id: "w5", emoji: "📦", name: "Delivery Cardboard Box", truth: "Paper" },
  { id: "w6", emoji: "🍚", name: "Leftover Jollof Rice", truth: "Organic" },
] as const;

const WASTE_LABELS = ["Recyclable Plastic", "Paper", "Organic"] as const;

function WasteLabelingStudio({ task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [labels, setLabels] = useState<Record<string, string>>(
    completed ? Object.fromEntries(WASTE_SAMPLES.map((s) => [s.id, s.truth])) : {}
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const labeledCount = Object.keys(labels).length;
  const correctCount = WASTE_SAMPLES.filter((s) => labels[s.id] === s.truth).length;
  const accuracy = correctCount / WASTE_SAMPLES.length;

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = WASTE_SAMPLES.map((s) => ({
      label: `${s.name} → ${labels[s.id] ?? "unlabeled"}`,
      pass: labels[s.id] === s.truth,
    }));
    const pass = accuracy === 1;
    const summary: CheckSummary = {
      results,
      error: pass ? null : `Dataset accuracy is ${Math.round(accuracy * 100)}% (${correctCount}/6). Fix mislabeled items so the model learns clean ground truth!`,
      logs: [`labeled=${labeledCount}/6, accuracy=${Math.round(accuracy * 100)}%`],
    };
    onSnapshot(`Waste labels: ${correctCount}/6 correct (${Math.round(accuracy * 100)}%)`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete();
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [labels, accuracy, correctCount, labeledCount, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Waste labeling: ${labeledCount}/6 labeled`);
  }, [evaluate, registerChecker, onSnapshot, labeledCount]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div className="eyebrow">GROUND-TRUTH LABELING STUDIO ({labeledCount}/6)</div>
          <span className="tag">{Math.round((labeledCount / 6) * 100)}% labeled</span>
        </div>
        <div className="label-grid">
          {WASTE_SAMPLES.map((s) => (
            <div key={s.id} className="sample-card">
              <div style={{ fontSize: 30 }}>{s.emoji}</div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{s.name}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
                {WASTE_LABELS.map((lbl) => (
                  <button
                    key={lbl}
                    type="button"
                    className={`chip-btn ${labels[s.id] === lbl ? "on" : ""}`}
                    onClick={() => setLabels((cur) => ({ ...cur, [s.id]: lbl }))}
                  >
                    {lbl.replace("Recyclable ", "")}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()} disabled={labeledCount < 6}>
        ✓ Validate Dataset ({labeledCount}/6)
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 5. TSK-AI-001-C: Vision Augmentation & Retrainer ---------- */
function AugmentationRetrainer({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [lowLight, setLowLight] = useState(completed);
  const [deform, setDeform] = useState(completed);
  const [blur, setBlur] = useState(false);
  const [invert, setInvert] = useState(false);
  const [ran, setRan] = useState(completed);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  // Base accuracy 61%; lowLight +17%, deform +16%, blur +2%, invert -18% (destroys colour cues!)
  const acc = Math.max(0.35, Math.min(0.96, 0.61 + (lowLight ? 0.17 : 0) + (deform ? 0.16 : 0) + (blur ? 0.02 : 0) - (invert ? 0.18 : 0)));
  const accPct = Math.round(acc * 100);

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    setRan(true);
    const results = [
      { label: "Low-light / night augmentation enabled", pass: lowLight },
      { label: "Crushed & rotated deformation augmentation enabled", pass: deform },
      { label: `Validation accuracy ≥ 90% (achieved ${accPct}%)`, pass: acc >= 0.9 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass
        ? null
        : invert
        ? "Colour inversion confuses plastic vs organic cues — disable it!"
        : `Accuracy is ${accPct}% (need ≥ 90%). Add augmentations matching night-time and crushed bottles!`,
      logs: [`lowLight=${lowLight}, deform=${deform}, blur=${blur}, invert=${invert}, acc=${accPct}%`],
    };
    onSnapshot(`Augmentations: lowLight=${lowLight}, deform=${deform}, blur=${blur}, invert=${invert} -> Accuracy ${accPct}%`, summary);
    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Eco-Smart Bin Vision Pipeline",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: `Retrained campus waste classifier to ${accPct}% validation accuracy by fixing night-time and crushed-bottle distribution shift.`,
        specs: ["6/6 clean ground-truth training labels", "Augmentations: Low-light + Crushed/Rotated angles", `Production accuracy: ${accPct}%`],
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [lowLight, deform, blur, invert, acc, accPct, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Augmentations: lowLight=${lowLight}, deform=${deform}, invert=${invert}`);
  }, [evaluate, registerChecker, onSnapshot, lowLight, deform, invert]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div className="eyebrow">DATA AUGMENTATION &amp; RETRAINING PIPELINE</div>
        <div className="toggle-grid" style={{ marginTop: 12 }}>
          <button className={`toggle-card ${lowLight ? "on" : ""}`} onClick={() => setLowLight((v) => !v)}>
            <b>🌙 Low-Light / Night Filter</b>
            <small>Simulates dim campus walkways after 7 PM</small>
          </button>
          <button className={`toggle-card ${deform ? "on" : ""}`} onClick={() => setDeform((v) => !v)}>
            <b>🔄 Crushed &amp; Rotated Angles</b>
            <small>Warps &amp; rotates bottles so crushed shapes still match</small>
          </button>
          <button className={`toggle-card ${blur ? "on" : ""}`} onClick={() => setBlur((v) => !v)}>
            <b>📷 Mild Motion Blur</b>
            <small>Handles items dropped quickly past the camera</small>
          </button>
          <button className={`toggle-card ${invert ? "on" : ""}`} onClick={() => setInvert((v) => !v)}>
            <b>🎨 Invert All Colours</b>
            <small>Flips RGB channels completely</small>
          </button>
        </div>

        <div className="telemetry-grid" style={{ marginTop: 14 }}>
          <div className="tele-box">
            <span>Baseline Accuracy</span>
            <b>61%</b>
            <small>studio photos only</small>
          </div>
          <div className={`tele-box ${ran ? (acc >= 0.9 ? "ok" : "bad") : ""}`}>
            <span>Retrained Validation</span>
            <b>{ran ? `${accPct}%` : "—"}</b>
            <small>target ≥ 90%</small>
          </div>
        </div>
      </div>

      <button className="btn path sm" style={{ justifySelf: "start" }} onClick={() => void evaluate()}>
        🧠 Retrain Vision Model
      </button>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}

/* ---------- 6. TSK-DAT-001-C: 4-Hostel Weighted Graph Tour ---------- */
const GRAPH_NODES = [
  { id: "H1", label: "Moremi Hall", x: 55, y: 175 },
  { id: "H2", label: "Jaja Hall", x: 150, y: 55 },
  { id: "H3", label: "Fagunwa Hall", x: 270, y: 70 },
  { id: "H4", label: "New Hall", x: 265, y: 195 },
] as const;

const GRAPH_EDGES = [
  { id: "e1", a: "H1", b: "H2", minutes: 5, label: "Library Walk (5m)" },
  { id: "e2", a: "H2", b: "H3", minutes: 6, label: "Senate Shortcut (6m)" },
  { id: "e3", a: "H3", b: "H4", minutes: 6, label: "Sports Path (6m)" },
  { id: "e4", a: "H1", b: "H4", minutes: 14, label: "Main Gate — Congested! (14m)", trap: true },
  { id: "e5", a: "H1", b: "H3", minutes: 10, label: "Central Drive (10m)" },
  { id: "e6", a: "H2", b: "H4", minutes: 9, label: "Auditorium Lane (9m)" },
] as const;

function isConnectedAll4(edgeIds: string[]) {
  const adj: Record<string, string[]> = { H1: [], H2: [], H3: [], H4: [] };
  for (const id of edgeIds) {
    const e = GRAPH_EDGES.find((x) => x.id === id);
    if (!e) continue;
    adj[e.a].push(e.b);
    adj[e.b].push(e.a);
  }
  const visited = new Set<string>(["H1"]);
  const queue = ["H1"];
  while (queue.length) {
    const u = queue.shift()!;
    for (const v of adj[u]) {
      if (!visited.has(v)) {
        visited.add(v);
        queue.push(v);
      }
    }
  }
  return visited.size === 4;
}

function HostelGraphSandbox({ mission, task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const [picked, setPicked] = useState<string[]>(completed ? ["e1", "e2", "e3"] : []);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(
    completed ? { ok: true, text: task.success_feedback } : null
  );

  const totalMinutes = picked.reduce((sum, id) => sum + (GRAPH_EDGES.find((e) => e.id === id)?.minutes ?? 0), 0);
  const allConnected = isConnectedAll4(picked);

  const toggleEdge = (id: string) => {
    setFeedback(null);
    setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  };

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    const results = [
      { label: "All 4 campus hostels connected in one route", pass: allConnected },
      { label: `Total tour time ≤ 19 mins (currently ${totalMinutes} mins)`, pass: allConnected && totalMinutes <= 19 },
    ];
    const pass = results.every((r) => r.pass);
    const summary: CheckSummary = {
      results,
      error: pass
        ? null
        : !allConnected
        ? "Not all 4 hostels are connected yet — click roads to connect Moremi, Jaja, Fagunwa, and New Hall."
        : `Your tour takes ${totalMinutes} mins (target ≤ 19 mins). Drop the congested Main Gate edge!`,
      logs: [`edges=${picked.join(",")}, connected=${allConnected}, total=${totalMinutes}m`],
    };
    onSnapshot(`Hostel graph edges=${picked.join(",")}, connected=${allConnected}, total=${totalMinutes}min`, summary);
    if (pass) {
      setFeedback({ ok: true, text: `${totalMinutes}-minute route found! ${task.success_feedback}` });
      onComplete({
        id: mission.project_unlock_id,
        missionId: mission.mission_id,
        title: "Campus Delivery Shortest-Path Graph",
        track: mission.track,
        badge: mission.badge_unlocked,
        kind: "blueprint",
        summary: `Connected all 4 campus hostels in ${totalMinutes} minutes while bypassing the congested 14-minute Main Gate edge.`,
        specs: picked.map((id) => GRAPH_EDGES.find((e) => e.id === id)?.label ?? id),
      });
    } else {
      setFeedback({ ok: false, text: summary.error! });
    }
    return summary;
  }, [allConnected, totalMinutes, picked, mission, task.success_feedback, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Hostel graph: ${picked.length} edges, connected=${allConnected}, total=${totalMinutes}min`);
  }, [evaluate, registerChecker, onSnapshot, picked, allConnected, totalMinutes]);

  const nodeMap = Object.fromEntries(GRAPH_NODES.map((n) => [n.id, n]));

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div className="sim-panel">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
          <div className="eyebrow">CAMPUS HOSTEL WEIGHTED GRAPH · CLICK ROADS TO CONNECT</div>
          <span className={`tag ${allConnected && totalMinutes <= 19 ? "mint" : "amber"}`}>
            Total: {totalMinutes} min (target ≤ 19m)
          </span>
        </div>

        <svg viewBox="0 0 330 240" width="100%" style={{ maxWidth: 460, display: "block", margin: "12px auto" }}>
          {GRAPH_EDGES.map((e) => {
            const na = nodeMap[e.a];
            const nb = nodeMap[e.b];
            const on = picked.includes(e.id);
            const mx = (na.x + nb.x) / 2;
            const my = (na.y + nb.y) / 2;
            const stroke = on ? ("trap" in e && e.trap ? "#ff5f7e" : "#2ee6a6") : "#2e2e4a";
            return (
              <g key={e.id} style={{ cursor: "pointer" }} onClick={() => toggleEdge(e.id)}>
                <line x1={na.x} y1={na.y} x2={nb.x} y2={nb.y} stroke="transparent" strokeWidth={18} />
                <line x1={na.x} y1={na.y} x2={nb.x} y2={nb.y} stroke={stroke} strokeWidth={on ? 5 : 3} strokeDasharray={"trap" in e && e.trap && !on ? "6 4" : undefined} />
                <rect x={mx - 18} y={my - 11} width={36} height={22} rx={6} fill="#0e0e18" stroke={stroke} strokeWidth={1.5} />
                <text x={mx} y={my + 4} textAnchor="middle" fontSize="11" fontFamily="monospace" fill={on ? "#fff" : "#9a98a8"}>
                  {e.minutes}m
                </text>
              </g>
            );
          })}
          {GRAPH_NODES.map((n) => (
            <g key={n.id}>
              <circle cx={n.x} cy={n.y} r={14} fill="#161624" stroke="#7c8cff" strokeWidth={2.5} />
              <text x={n.x} y={n.y + 4} textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#fff">
                {n.id}
              </text>
              <text x={n.x} y={n.y + 28} textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#9a98a8">
                {n.label}
              </text>
            </g>
          ))}
        </svg>

        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
          {GRAPH_EDGES.map((e) => (
            <button key={e.id} type="button" className={`chip-btn ${picked.includes(e.id) ? "on" : ""}`} onClick={() => toggleEdge(e.id)}>
              {e.label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ display: "flex", gap: 10 }}>
        <button className="btn path sm" onClick={() => void evaluate()}>
          🗺️ Verify Tour ({totalMinutes} min)
        </button>
        <button className="btn ghost sm" onClick={() => setPicked([])}>
          Clear roads
        </button>
      </div>

      {feedback && (
        <div className={`feedback ${feedback.ok ? "ok" : "bad"}`}>
          <b>{feedback.ok ? "✓ " : "✕ "}</b>
          {feedback.text}
        </div>
      )}
    </div>
  );
}
