"use client";

import { useCallback, useEffect, useState } from "react";
import { GameIcon } from "@/components/GameIcon";
import { renderBackticks, type CheckSummary, type TaskStageProps } from "./types";

/**
 * Interactive single-select & multi-select tasks, paired with bespoke
 * live visual contexts (telemetry, intersection, bad UI mockup, URL anatomy,
 * network fault injector, flamegraph benchmark, route comparison).
 */
export function ChoiceTask({ task, completed, onComplete, onSnapshot, registerChecker }: TaskStageProps) {
  const isMulti = task.expected_input_type === "multi_select" || Array.isArray(task.correct_answer);
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [simRan, setSimRan] = useState(false);

  // Reset local selection when switching steps
  useEffect(() => {
    setSelected([]);
    setFeedback(completed ? { ok: true, text: task.success_feedback } : null);
    setSimRan(false);
  }, [task.task_id, completed, task.success_feedback]);

  const toggle = (opt: string) => {
    setFeedback(null);
    if (isMulti) {
      setSelected((cur) => (cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt]));
    } else {
      setSelected([opt]);
    }
  };

  const evaluate = useCallback(async (): Promise<CheckSummary> => {
    if (!selected.length) {
      const msg = isMulti ? "Pick all options that apply first." : "Pick an option first.";
      setFeedback({ ok: false, text: msg });
      return { results: [{ label: "Answer selected", pass: false }], error: msg, logs: [] };
    }
    let pass = false;
    if (Array.isArray(task.correct_answer)) {
      const expected = [...task.correct_answer].sort();
      const got = [...selected].sort();
      pass = expected.length === got.length && expected.every((v, i) => v === got[i]);
    } else {
      pass = selected[0] === task.correct_answer;
    }

    const summary: CheckSummary = {
      results: [{ label: task.loop_phase + " check", pass }],
      error: pass ? null : "Not quite — look closely at the clues above or ask VERSE for a hint.",
      logs: [`Selected: ${selected.join(", ")}`],
    };
    onSnapshot(`Selected: ${selected.join(", ")}`, summary);

    if (pass) {
      setFeedback({ ok: true, text: task.success_feedback });
      onComplete();
    } else {
      setFeedback({ ok: false, text: "Not quite yet — try again or tap Hint / ask VERSE!" });
    }
    return summary;
  }, [selected, isMulti, task, onComplete, onSnapshot]);

  useEffect(() => {
    registerChecker(evaluate);
    onSnapshot(`Selected: ${selected.join(", ") || "(nothing yet)"}`);
  }, [evaluate, registerChecker, onSnapshot, selected]);

  return (
    <div style={{ display: "grid", gap: 16 }}>
      {/* Bespoke visual context per task */}
      {task.task_id === "TSK-SWE-001-A" && (
        <div className="sim-panel">
          <div className="eyebrow">UNIT-04 LIVE TELEMETRY</div>
          <div className="telemetry-grid">
            <div className="tele-box bad">
              <span>speed</span>
              <b>0</b>
              <small>m/s · stuck</small>
            </div>
            <div className="tele-box bad">
              <span>destination</span>
              <b>None</b>
              <small>no target</small>
            </div>
            <div className="tele-box ok">
              <span>battery</span>
              <b>85%</b>
              <small>healthy</small>
            </div>
          </div>
        </div>
      )}

      {task.task_id === "TSK-SWE-002-A" && (
        <div className="sim-panel">
          <div className="eyebrow">INTERSECTION SIGNAL RELAYS</div>
          <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            <div className="signal-box">
              <span className="eyebrow">NORTH – SOUTH</span>
              <div className="light-pill green">● GREEN (MOVING)</div>
            </div>
            <span className="mono muted">⊥</span>
            <div className="signal-box">
              <span className="eyebrow">EAST – WEST</span>
              <div className={`light-pill ${selected[0] ? selected[0].toLowerCase() : "unknown"}`}>
                ● {selected[0] || "???"}
              </div>
            </div>
          </div>
        </div>
      )}

      {task.task_id === "TSK-DES-001-A" && (
        <div className="sim-panel">
          <div className="eyebrow">CLUTTERED PROTOTYPE SCREEN</div>
          <div className="bad-ui-preview">
            <div style={{ fontSize: 13, color: "#c9c9c9" }}>Now Playing — Burna Boy · City Boys</div>
            <div style={{ fontSize: 11, color: "#d5d5d5", marginBottom: 12 }}>01:24 / 03:10</div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {["Shuffle", "Prev", "Play", "Next", "Queue"].map((b) => (
                <span key={b} className="bad-ui-btn">
                  {b}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {task.task_id === "TSK-SEC-001-A" && (
        <div className="sim-panel">
          <div className="eyebrow">INTERCEPTED LINK ANATOMY</div>
          <div className="url-bar">
            <span className="url-part proto">https://</span>
            <span className="url-part sub">uniosun-portal.</span>
            <span className="url-part root">free-data-claim.xyz</span>
            <span className="url-part path">/login</span>
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 8 }}>
            Hint: look at where the domain ends right before the first single <code>/</code>.
          </div>
        </div>
      )}

      {task.task_id === "TSK-SYS-002-A" && (
        <div className="sim-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div className="eyebrow">FLAKY 3G FAULT INJECTOR</div>
            <button className="btn ghost sm" onClick={() => setSimRan(true)}>
              {simRan ? "↻ Re-simulate retry" : "▶ Simulate dropped response"}
            </button>
          </div>
          {simRan ? (
            <div className="terminal" style={{ marginTop: 10 }}>
              <div>
                <span>
                  1. Phone <GameIcon name="fa-arrow-right" /> POST /pay ₦1,500 (no key)
                </span>
                <span className="denied">Server debited ₦1,500</span>
              </div>
              <div>
                <span>
                  2. Response 200 OK <GameIcon name="fa-arrow-right" /> Phone
                </span>
                <span className="granted">✕ DROPPED on 3G!</span>
              </div>
              <div>
                <span>
                  3. User taps Pay again <GameIcon name="fa-arrow-right" /> POST /pay ₦1,500
                </span>
                <span className="granted">⚠ Debited AGAIN! Total: ₦3,000</span>
              </div>
            </div>
          ) : (
            <p className="muted" style={{ margin: "10px 0 0", fontSize: 13 }}>
              Tap “Simulate dropped response” to watch the packet trace, then answer below.
            </p>
          )}
        </div>
      )}

      {task.task_id === "TSK-ENG-001-A" && (
        <div className="sim-panel">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
            <div className="eyebrow">ROOKIE ALLOCATION: ₦45k COMPUTE · ₦5k UNINDEXED DB</div>
            <button className="btn ghost sm" onClick={() => setSimRan(true)}>
              {simRan ? "↻ Re-run benchmark" : "▶ Run Flamegraph"}
            </button>
          </div>
          {simRan && (
            <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
              <div className="flame-row">
                <span className="mono">Web Server (16-CPU)</span>
                <div className="flame-bar">
                  <i style={{ width: "5%", background: "var(--mint)" }} />
                </div>
                <span className="mono muted">5% CPU · 12ms</span>
              </div>
              <div className="flame-row">
                <span className="mono">Unindexed DB Scan</span>
                <div className="flame-bar">
                  <i style={{ width: "96%", background: "var(--rose)" }} />
                </div>
                <span className="mono" style={{ color: "var(--rose)" }}>
                  2,400ms!
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {task.task_id === "TSK-DAT-001-A" && (
        <div className="sim-panel">
          <div className="eyebrow">LIVE CAMPUS TRAFFIC WEIGHTS</div>
          <div className="grid-2" style={{ gap: 10, marginTop: 10 }}>
            <div className="tele-box bad">
              <span>Route A · Main Gate</span>
              <b>14 min</b>
              <small>2.0 km · Heavy congestion</small>
            </div>
            <div className="tele-box ok">
              <span>Route B · Back Road</span>
              <b>8 min</b>
              <small>3.5 km · Clear traffic</small>
            </div>
          </div>
        </div>
      )}

      {/* Options */}
      <div className="options">
        {(task.options ?? []).map((opt, idx) => {
          const active = selected.includes(opt);
          return (
            <button
              key={opt}
              type="button"
              className={`option ${active ? "selected" : ""}`}
              onClick={() => toggle(opt)}
            >
              <kbd>{isMulti ? (active ? "✓" : "○") : idx + 1}</kbd>
              <span>{renderBackticks(opt)}</span>
            </button>
          );
        })}
      </div>

      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <button className="btn path sm" onClick={() => void evaluate()}>
          Check answer
        </button>
        {isMulti && <span className="muted" style={{ fontSize: 13 }}>Select all that apply</span>}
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
